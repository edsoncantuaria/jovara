import { findBusinessByPhoneNumberId, servedLanguages, type Business } from '../data/businesses';
import {
  conversationFor,
  insertGap,
  patchConversation,
  touchConversation,
  type Conversation,
} from '../data/conversations';
import { upsertCustomer, type Customer } from '../data/customers';
import { insertMessage, listMessages, messageExists, setMessageBooking } from '../data/messages';
import { listServices } from '../data/catalog';
import { BOT_TEXTS, fill, peopleLabel } from '../domain/bot-texts';
import type { Decision, Offer } from '../domain/engine';
import { detectLanguage, type Lang } from '../domain/languages';
import type { Deps } from '../deps';
import { longDate } from '../lib/format';
import { HOUR } from '../lib/time';
import type { InboundMessage } from '../providers/types';
import { createBooking } from './booking';
import { sendInConversation } from './messaging';
import { decideReply } from './reply';

export type InboundOutcome = 'processed' | 'duplicate' | 'unknown_business';

const OFFER_VALIDITY = 24 * HOUR;

/** A última oferta de horários do Jovara ainda sem reserva, se for recente. */
function pendingOfferOf(
  deps: Deps,
  conversation: Conversation,
): { offer: Offer; messageId: string } | null {
  const now = deps.clock.now();
  const messages = listMessages(deps.db, conversation.id);
  for (const m of [...messages].reverse()) {
    if (m.author === 'alba' && m.offer)
      return !m.bookingId && now - m.createdAt < OFFER_VALIDITY
        ? { offer: m.offer, messageId: m.id }
        : null;
  }
  return null;
}

/** Idioma de resposta: o que o cliente escreveu, se o negócio atende; senão o primeiro idioma atendido. */
function replyLanguage(business: Business, detected: Lang): Lang {
  const served = servedLanguages(business);
  return served.includes(detected) ? detected : (served[0] ?? 'en');
}

/** Rotas de entrada: resolve o negócio de uma mensagem da Meta pelo número que a recebeu. */
export const businessForMeta = (
  deps: Deps,
  message: Pick<InboundMessage, 'phoneNumberId'>,
): Business | undefined =>
  message.phoneNumberId ? findBusinessByPhoneNumberId(deps.db, message.phoneNumberId) : undefined;

export async function handleInbound(
  deps: Deps,
  business: Business,
  message: InboundMessage,
): Promise<InboundOutcome> {
  if (messageExists(deps.db, business.id, message.externalId)) return 'duplicate';
  const now = deps.clock.now();
  const known = deps.db
    .prepare('SELECT lang FROM customers WHERE business_id = ? AND phone = ?')
    .get(business.id, message.phone) as { lang: Lang } | undefined;
  const fallback = known?.lang ?? servedLanguages(business)[0] ?? 'en';
  const lang = detectLanguage(message.text, fallback);
  const customer = upsertCustomer(
    deps.db,
    business.id,
    { phone: message.phone, waId: message.waId, name: message.name, lang },
    now,
  );
  let conversation = conversationFor(deps.db, business.id, customer.id, now);
  const at = message.sentAt ?? now;
  insertMessage(deps.db, {
    businessId: business.id,
    conversationId: conversation.id,
    author: 'customer',
    lang,
    body: message.text,
    externalId: message.externalId,
    createdAt: at,
  });
  touchConversation(deps.db, conversation.id, at, true);
  if (conversation.status === 'resolved') {
    patchConversation(deps.db, conversation.id, { status: 'alba', handoffReason: null });
    conversation = { ...conversation, status: 'alba', handoffReason: null };
  }
  if (conversation.status !== 'alba') return 'processed';
  await answerCustomer(deps, business, conversation, customer, message.text);
  return 'processed';
}

export async function answerCustomer(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  text: string,
): Promise<void> {
  const lang = replyLanguage(business, customer.lang);
  const pending = pendingOfferOf(deps, conversation);
  const decision = await decideReply(deps, business, text, lang, pending?.offer ?? null);
  await applyDecision(deps, business, conversation, customer, { decision, lang, text, pending });
}

interface Applied {
  decision: Decision;
  lang: Lang;
  text: string;
  pending: { offer: Offer; messageId: string } | null;
}

async function applyDecision(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  applied: Applied,
): Promise<void> {
  const { decision, lang } = applied;
  if (decision.kind === 'reply') {
    await sendInConversation(deps, business, conversation, customer, {
      author: 'alba',
      text: decision.text,
      lang,
      source: decision.source,
      offer: decision.offer,
    });
  } else if (decision.kind === 'handoff') {
    await sendInConversation(deps, business, conversation, customer, {
      author: 'alba',
      text: decision.text,
      lang,
      source: 'handoff',
    });
    patchConversation(deps.db, conversation.id, {
      status: 'waiting',
      handoffReason: decision.reason,
    });
    if (decision.reason === 'no-answer')
      insertGap(deps.db, business.id, conversation.id, applied.text, lang, deps.clock.now());
  } else if (decision.kind === 'choose-time' && applied.pending) {
    await confirmChosenTime(deps, business, conversation, customer, {
      ...applied,
      start: decision.start,
      pending: applied.pending,
    });
  }
}

interface Chosen extends Applied {
  start: string;
  pending: { offer: Offer; messageId: string };
}

async function confirmChosenTime(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  chosen: Chosen,
): Promise<void> {
  const { offer } = chosen.pending;
  const booking = createBooking(deps, business, {
    customerId: customer.id,
    serviceId: offer.serviceId,
    date: offer.date,
    start: chosen.start,
    people: offer.people,
    conversationId: conversation.id,
    origin: 'alba',
  });
  if ('error' in booking) {
    await sendInConversation(deps, business, conversation, customer, {
      author: 'alba',
      text: BOT_TEXTS.timeTaken[chosen.lang],
      lang: chosen.lang,
      source: 'handoff',
    });
    patchConversation(deps.db, conversation.id, { status: 'waiting', handoffReason: 'person' });
    return;
  }
  setMessageBooking(deps.db, chosen.pending.messageId, booking.id);
  const text = bookingConfirmation(
    deps,
    business,
    booking.serviceId,
    booking.date,
    booking.start,
    booking.people,
    chosen.lang,
  );
  await sendInConversation(deps, business, conversation, customer, {
    author: 'alba',
    text,
    lang: chosen.lang,
    source: 'schedule',
    bookingId: booking.id,
  });
}

export function bookingConfirmation(
  deps: Deps,
  business: Business,
  serviceId: string,
  date: string,
  time: string,
  people: number,
  lang: Lang,
): string {
  const service = listServices(deps.db, business.id).find((s) => s.id === serviceId);
  return fill(BOT_TEXTS.closing[lang], {
    service: service?.name[lang] ?? '',
    date: longDate(date, lang),
    time,
    people: peopleLabel(people, lang),
  });
}
