import type { Business } from '../data/businesses';
import { touchConversation, type Conversation } from '../data/conversations';
import type { Customer } from '../data/customers';
import {
  insertMessage,
  saveTranslation,
  type DeliveryState,
  type NewMessage,
} from '../data/messages';
import type { Offer } from '../domain/engine';
import type { Lang } from '../domain/languages';
import type { Deps } from '../deps';
import { HOUR } from '../lib/time';
import { providerFor } from '../providers';

export const WINDOW_HOURS = 24;

/** Horas que ainda restam para responder livremente (<= 0: só modelo aprovado). */
export function windowHoursLeft(
  conversation: Pick<Conversation, 'lastCustomerAt'>,
  now: number,
): number {
  if (conversation.lastCustomerAt === null) return 0;
  return Math.floor((WINDOW_HOURS * HOUR - (now - conversation.lastCustomerAt)) / HOUR);
}

export const needsTemplate = (
  business: Business,
  conversation: Pick<Conversation, 'lastCustomerAt'>,
  now: number,
): boolean =>
  providerFor(business.provider).enforces24hWindow && windowHoursLeft(conversation, now) <= 0;

/** Envia pelo provedor do negócio; negócio de demonstração nunca fala com o WhatsApp de verdade. */
async function deliver(
  deps: Deps,
  business: Business,
  customer: Customer,
  run: (to: { phone: string; waId: string }) => Promise<DeliveryState>,
): Promise<DeliveryState> {
  if (business.isDemo) return 'demo';
  return run({ phone: customer.phone, waId: customer.waId });
}

export interface Outgoing {
  author: 'alba' | 'team';
  text: string;
  lang: Lang;
  source?: NewMessage['source'];
  offer?: Offer;
  bookingId?: string;
  /** Texto original de quem escreveu, quando a mensagem foi traduzida antes do envio. */
  authored?: { lang: Lang; text: string };
}

export async function sendInConversation(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  out: Outgoing,
): Promise<string> {
  const provider = providerFor(business.provider);
  const conn = { config: deps.config, phoneNumberId: business.phoneNumberId };
  const delivery = await deliver(deps, business, customer, (to) =>
    provider.sendText(conn, to, out.text),
  );
  return recordOutgoing(deps, business, conversation, out, delivery);
}

export async function sendTemplateInConversation(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  shownText: string,
): Promise<string> {
  const provider = providerFor(business.provider);
  const conn = { config: deps.config, phoneNumberId: business.phoneNumberId };
  const language = customer.lang === 'pt' ? 'pt_BR' : customer.lang;
  const delivery = await deliver(deps, business, customer, async (to) =>
    provider.sendTemplate
      ? provider.sendTemplate(conn, to, deps.config.meta.templateName, language)
      : 'not_configured',
  );
  return recordOutgoing(
    deps,
    business,
    conversation,
    { author: 'team', text: shownText, lang: customer.lang },
    delivery,
  );
}

function recordOutgoing(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  out: Outgoing,
  delivery: DeliveryState,
): string {
  const now = deps.clock.now();
  const id = insertMessage(deps.db, {
    businessId: business.id,
    conversationId: conversation.id,
    author: out.author,
    lang: out.lang,
    body: out.text,
    source: out.source,
    offer: out.offer,
    bookingId: out.bookingId,
    delivery,
    createdAt: now,
  });
  if (out.authored && out.authored.lang !== out.lang)
    saveTranslation(deps.db, id, out.authored.lang, out.authored.text);
  touchConversation(deps.db, conversation.id, now, false);
  return id;
}
