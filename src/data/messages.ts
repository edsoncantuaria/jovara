import { all, one, run, type Db } from '../db/connection';
import type { Offer } from '../domain/engine';
import type { Lang } from '../domain/languages';
import { newId } from '../lib/crypto';

export type Author = 'customer' | 'alba' | 'team' | 'note' | 'system';
export type Source = 'faq' | 'schedule' | 'menu' | 'handoff' | 'ai';
export type DeliveryState = 'none' | 'sent' | 'failed' | 'not_configured';

export interface Message {
  id: string;
  conversationId: string;
  author: Author;
  lang: Lang;
  body: string;
  source: Source | null;
  offer: Offer | null;
  bookingId: string | null;
  externalId: string | null;
  delivery: DeliveryState;
  createdAt: number;
}

interface MessageRow extends Omit<Message, 'offer'> {
  offer: string | null;
}

const COLUMNS = `id, conversation_id AS conversationId, author, lang, body, source, offer, booking_id AS bookingId,
  external_id AS externalId, delivery, created_at AS createdAt`;

const toMessage = (row: MessageRow): Message => ({
  ...row,
  offer: row.offer ? (JSON.parse(row.offer) as Offer) : null,
});

export interface NewMessage {
  businessId: string;
  conversationId: string;
  author: Author;
  lang: Lang;
  body: string;
  source?: Source;
  offer?: Offer;
  bookingId?: string;
  externalId?: string;
  delivery?: DeliveryState;
  createdAt: number;
}

export function insertMessage(db: Db, input: NewMessage): string {
  const id = newId();
  run(
    db,
    `INSERT INTO messages (id, business_id, conversation_id, author, lang, body, source, offer, booking_id, external_id, delivery, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.businessId,
    input.conversationId,
    input.author,
    input.lang,
    input.body,
    input.source ?? null,
    input.offer ? JSON.stringify(input.offer) : null,
    input.bookingId ?? null,
    input.externalId ?? null,
    input.delivery ?? 'none',
    input.createdAt,
  );
  return id;
}

export const listMessages = (db: Db, conversationId: string): Message[] =>
  all<MessageRow>(
    db,
    `SELECT ${COLUMNS} FROM messages WHERE conversation_id = ? ORDER BY created_at, rowid`,
    conversationId,
  ).map(toMessage);

export const lastMessage = (db: Db, conversationId: string): Message | undefined => {
  const row = one<MessageRow>(
    db,
    `SELECT ${COLUMNS} FROM messages WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    conversationId,
  );
  return row ? toMessage(row) : undefined;
};

export const messageExists = (db: Db, businessId: string, externalId: string): boolean =>
  Boolean(
    one(
      db,
      'SELECT 1 AS found FROM messages WHERE business_id = ? AND external_id = ?',
      businessId,
      externalId,
    ),
  );

export const setMessageBooking = (db: Db, id: string, bookingId: string): void =>
  run(db, 'UPDATE messages SET booking_id = ? WHERE id = ?', bookingId, id);

export function translationsFor(
  db: Db,
  messageIds: string[],
): Map<string, Partial<Record<Lang, string>>> {
  const map = new Map<string, Partial<Record<Lang, string>>>();
  if (!messageIds.length) return map;
  const marks = messageIds.map(() => '?').join(',');
  const rows = all<{ messageId: string; lang: Lang; body: string }>(
    db,
    `SELECT message_id AS messageId, lang, body FROM message_translations WHERE message_id IN (${marks})`,
    ...messageIds,
  );
  for (const row of rows)
    map.set(row.messageId, { ...map.get(row.messageId), [row.lang]: row.body });
  return map;
}

export const saveTranslation = (db: Db, messageId: string, lang: Lang, body: string): void =>
  run(
    db,
    'INSERT OR REPLACE INTO message_translations (message_id, lang, body) VALUES (?, ?, ?)',
    messageId,
    lang,
    body,
  );

export const getMessageOwner = (
  db: Db,
  id: string,
): { conversationId: string; offer: Offer | null; bookingId: string | null } | undefined => {
  const row = one<{ conversationId: string; offer: string | null; bookingId: string | null }>(
    db,
    'SELECT conversation_id AS conversationId, offer, booking_id AS bookingId FROM messages WHERE id = ?',
    id,
  );
  return (
    row && {
      conversationId: row.conversationId,
      offer: row.offer ? (JSON.parse(row.offer) as Offer) : null,
      bookingId: row.bookingId,
    }
  );
};

const RECEIPT_SQL = {
  delivered: 'delivered_at = COALESCE(delivered_at, :now)',
  read: 'delivered_at = COALESCE(delivered_at, :now), read_at = COALESCE(read_at, :now)',
  failed: "delivery = 'failed', failed_at = :now",
} as const;

/** Aplica o recibo do provedor à mensagem enviada; devolve `false` se ela não é deste negócio. */
export function applyReceipt(
  db: Db,
  businessId: string,
  externalId: string,
  status: keyof typeof RECEIPT_SQL,
  now: number,
): boolean {
  const result = db
    .prepare(
      `UPDATE messages SET ${RECEIPT_SQL[status]}
       WHERE business_id = :businessId AND external_id = :externalId AND author != 'customer'`,
    )
    .run({ now, businessId, externalId });
  return result.changes > 0;
}

/** Todas as mensagens do negócio, para exportação; as conversas de teste ficam de fora. */
export const listBusinessMessages = (db: Db, businessId: string): Message[] =>
  all<MessageRow>(
    db,
    `SELECT ${COLUMNS} FROM messages
     WHERE business_id = ? AND conversation_id IN (SELECT id FROM conversations WHERE business_id = ? AND is_test = 0)
     ORDER BY conversation_id, created_at, id`,
    businessId,
    businessId,
  ).map(toMessage);
