import type { Business } from '../data/businesses';
import type { Conversation, ConversationListRow } from '../data/conversations';
import { getCustomer, type Customer } from '../data/customers';
import { lastMessage, listMessages, translationsFor, type Message } from '../data/messages';
import type { Offer } from '../domain/engine';
import type { Lang } from '../domain/languages';
import { providerFor } from '../providers';
import { localParts } from '../lib/time';
import type { Deps } from '../deps';
import { needsTemplate, windowHoursLeft } from './messaging';
import { ensureTranslations, type Translations } from './translation';

export interface MessageDto {
  id: string;
  author: Message['author'];
  at: number;
  date: string;
  time: string;
  lang: Lang;
  /** Texto na língua de leitura da equipe, quando existe; senão o original. */
  text: string;
  /** O que o cliente realmente recebeu ou escreveu, quando a leitura é uma tradução. */
  original: string | null;
  source: Message['source'];
  offer: Offer | null;
  bookingId: string | null;
  delivery: Message['delivery'];
}

export interface ConversationDto {
  id: string;
  customer: Customer;
  status: Conversation['status'];
  handoffReason: Conversation['handoffReason'];
  unread: number;
  lastAt: number;
  lastDate: string;
  lastTime: string;
  preview: { text: string; author: Message['author'] } | null;
  windowHoursLeft: number;
  windowRule: boolean;
  needsTemplate: boolean;
}

export function toMessageDto(
  message: Message,
  translations: Translations,
  viewLang: Lang,
  timeZone: string,
): MessageDto {
  const translated =
    message.author === 'note' || message.author === 'system'
      ? undefined
      : translations.get(message.id)?.[viewLang];
  const showsTranslation = Boolean(translated) && message.lang !== viewLang;
  const { date, time } = localParts(message.createdAt, timeZone);
  return {
    id: message.id,
    author: message.author,
    at: message.createdAt,
    date,
    time,
    lang: message.lang,
    text: showsTranslation ? (translated as string) : message.body,
    original: showsTranslation ? message.body : null,
    source: message.source,
    offer: message.offer,
    bookingId: message.bookingId,
    delivery: message.delivery,
  };
}

function summary(
  deps: Deps,
  business: Business,
  row: Pick<
    Conversation,
    'id' | 'status' | 'handoffReason' | 'unread' | 'lastMessageAt' | 'lastCustomerAt'
  >,
  customer: Customer,
  viewLang: Lang,
): ConversationDto {
  const last = lastMessage(deps.db, row.id);
  const now = deps.clock.now();
  const preview = last
    ? toMessageDto(last, translationsFor(deps.db, [last.id]), viewLang, business.timezone)
    : null;
  const { date, time } = localParts(row.lastMessageAt, business.timezone);
  return {
    id: row.id,
    customer,
    status: row.status,
    handoffReason: row.handoffReason,
    unread: row.unread,
    lastAt: row.lastMessageAt,
    lastDate: date,
    lastTime: time,
    preview: preview ? { text: preview.text, author: preview.author } : null,
    windowHoursLeft: windowHoursLeft(row, now),
    windowRule: providerFor(business.provider).enforces24hWindow,
    needsTemplate: needsTemplate(business, row, now),
  };
}

export function listConversationDtos(
  deps: Deps,
  business: Business,
  rows: ConversationListRow[],
  viewLang: Lang,
): ConversationDto[] {
  return rows.map((row) =>
    summary(
      deps,
      business,
      row,
      {
        id: row.customerId,
        name: row.customerName,
        phone: row.customerPhone,
        waId: '',
        lang: row.customerLang,
      },
      viewLang,
    ),
  );
}

export interface ConversationDetail {
  conversation: ConversationDto;
  messages: MessageDto[];
  translationAvailable: boolean;
}

export async function conversationDetail(
  deps: Deps,
  business: Business,
  conversation: Conversation,
  viewLang: Lang,
): Promise<ConversationDetail | null> {
  const customer = getCustomer(deps.db, business.id, conversation.customerId);
  if (!customer) return null;
  const messages = listMessages(deps.db, conversation.id);
  const translations = await ensureTranslations(deps, business, messages, viewLang);
  return {
    conversation: summary(deps, business, conversation, customer, viewLang),
    messages: messages.map((m) => toMessageDto(m, translations, viewLang, business.timezone)),
    translationAvailable: deps.ai.available,
  };
}
