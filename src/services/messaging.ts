import type { Business } from '../data/businesses';
import { touchConversation, type Conversation } from '../data/conversations';
import type { Customer } from '../data/customers';
import { insertMessage, messageExists, saveTranslation, type NewMessage } from '../data/messages';
import type { Offer } from '../domain/engine';
import type { Lang } from '../domain/languages';
import type { Deps } from '../deps';
import { HOUR } from '../lib/time';
import { providerFor } from '../providers';
import type { Delivery } from '../providers/types';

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

const recipient = (customer: Customer) => ({ phone: customer.phone, waId: customer.waId });

export async function sendInConversation(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  customer: Customer,
  out: Outgoing,
): Promise<string> {
  const provider = providerFor(business.provider);
  const conn = { config: deps.config, phoneNumberId: business.phoneNumberId };
  const delivery = await provider.sendText(conn, recipient(customer), out.text);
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
  const delivery: Delivery = provider.sendTemplate
    ? await provider.sendTemplate(
        conn,
        recipient(customer),
        deps.config.meta.templateName,
        language,
      )
    : { state: 'not_configured' };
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
  delivery: Delivery,
): string {
  const now = deps.clock.now();
  const { state, externalId } = delivery;
  const known = externalId ? messageExists(deps.db, business.id, externalId) : false;
  const id = insertMessage(deps.db, {
    businessId: business.id,
    conversationId: conversation.id,
    author: out.author,
    lang: out.lang,
    body: out.text,
    source: out.source,
    offer: out.offer,
    bookingId: out.bookingId,
    delivery: state,
    externalId: known ? undefined : externalId,
    createdAt: now,
  });
  if (out.authored && out.authored.lang !== out.lang)
    saveTranslation(deps.db, id, out.authored.lang, out.authored.text);
  touchConversation(deps.db, conversation.id, now, false);
  return id;
}
