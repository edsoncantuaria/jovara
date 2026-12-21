import { all, flag, one, run, type Db } from '../db/connection';
import type { HandoffReason } from '../domain/engine';
import type { Lang } from '../domain/languages';
import { newId } from '../lib/crypto';

export type ConversationStatus = 'alba' | 'waiting' | 'mine' | 'resolved';

export interface Conversation {
  id: string;
  customerId: string;
  status: ConversationStatus;
  handoffReason: HandoffReason | null;
  unread: number;
  isTest: number;
  lastMessageAt: number;
  lastCustomerAt: number | null;
  createdAt: number;
}

export interface ConversationListRow extends Conversation {
  customerName: string;
  customerPhone: string;
  customerLang: Lang;
}

const COLUMNS = `c.id, c.customer_id AS customerId, c.status, c.handoff_reason AS handoffReason, c.unread, c.is_test AS isTest,
  c.last_message_at AS lastMessageAt, c.last_customer_at AS lastCustomerAt, c.created_at AS createdAt`;

export const getConversation = (db: Db, businessId: string, id: string): Conversation | undefined =>
  one<Conversation>(
    db,
    `SELECT ${COLUMNS} FROM conversations c WHERE c.business_id = ? AND c.id = ?`,
    businessId,
    id,
  );

export const listConversationRows = (db: Db, businessId: string): ConversationListRow[] =>
  all<ConversationListRow>(
    db,
    `SELECT ${COLUMNS}, u.name AS customerName, u.phone AS customerPhone, u.lang AS customerLang
     FROM conversations c JOIN customers u ON u.id = c.customer_id
     WHERE c.business_id = ? AND c.is_test = 0 ORDER BY c.last_message_at DESC LIMIT 500`,
    businessId,
  );

/** Todas as conversas reais do negócio, sem o limite da lista da tela (exportação). */
export const listConversationsForExport = (db: Db, businessId: string): ConversationListRow[] =>
  all<ConversationListRow>(
    db,
    `SELECT ${COLUMNS}, u.name AS customerName, u.phone AS customerPhone, u.lang AS customerLang
     FROM conversations c JOIN customers u ON u.id = c.customer_id
     WHERE c.business_id = ? AND c.is_test = 0 ORDER BY c.created_at, c.id`,
    businessId,
  );

/** A conversa ainda aberta do cliente, se houver; senão cria uma nova. */
export function conversationFor(
  db: Db,
  businessId: string,
  customerId: string,
  now: number,
  isTest = false,
): Conversation {
  const open = one<Conversation>(
    db,
    `SELECT ${COLUMNS} FROM conversations c WHERE c.business_id = ? AND c.customer_id = ? AND c.is_test = ?
     ORDER BY c.last_message_at DESC LIMIT 1`,
    businessId,
    customerId,
    flag(isTest),
  );
  if (open) return open;
  const id = newId();
  run(
    db,
    `INSERT INTO conversations (id, business_id, customer_id, status, unread, is_test, last_message_at, created_at)
     VALUES (?, ?, ?, 'alba', 0, ?, ?, ?)`,
    id,
    businessId,
    customerId,
    flag(isTest),
    now,
    now,
  );
  return {
    id,
    customerId,
    status: 'alba',
    handoffReason: null,
    unread: 0,
    isTest: flag(isTest),
    lastMessageAt: now,
    lastCustomerAt: null,
    createdAt: now,
  };
}

export interface ConversationPatch {
  status?: ConversationStatus;
  handoffReason?: HandoffReason | null;
  unread?: number;
}

export function patchConversation(db: Db, id: string, patch: ConversationPatch): void {
  if (patch.status !== undefined)
    run(db, 'UPDATE conversations SET status = ? WHERE id = ?', patch.status, id);
  if (patch.handoffReason !== undefined)
    run(db, 'UPDATE conversations SET handoff_reason = ? WHERE id = ?', patch.handoffReason, id);
  if (patch.unread !== undefined)
    run(db, 'UPDATE conversations SET unread = ? WHERE id = ?', patch.unread, id);
}

export const touchConversation = (db: Db, id: string, at: number, fromCustomer: boolean): void =>
  run(
    db,
    `UPDATE conversations SET last_message_at = ?, last_customer_at = CASE WHEN ? = 1 THEN ? ELSE last_customer_at END,
     unread = CASE WHEN ? = 1 THEN unread + 1 ELSE unread END WHERE id = ?`,
    at,
    flag(fromCustomer),
    at,
    flag(fromCustomer),
    id,
  );

export interface Gap {
  id: string;
  conversationId: string;
  question: string;
  lang: Lang;
  createdAt: number;
}

export const insertGap = (
  db: Db,
  businessId: string,
  conversationId: string,
  question: string,
  lang: Lang,
  now: number,
): void =>
  run(
    db,
    'INSERT INTO gaps (id, business_id, conversation_id, question, lang, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    newId(),
    businessId,
    conversationId,
    question,
    lang,
    now,
  );

export const listOpenGaps = (db: Db, businessId: string): Gap[] =>
  all<Gap>(
    db,
    `SELECT id, conversation_id AS conversationId, question, lang, created_at AS createdAt FROM gaps
     WHERE business_id = ? AND status = 'open' ORDER BY created_at DESC`,
    businessId,
  );

export const closeGap = (db: Db, businessId: string, id: string): boolean => {
  const gap = one<{ id: string }>(
    db,
    "SELECT id FROM gaps WHERE business_id = ? AND id = ? AND status = 'open'",
    businessId,
    id,
  );
  if (gap) run(db, "UPDATE gaps SET status = 'answered' WHERE id = ?", id);
  return Boolean(gap);
};

export const latestConversationOf = (
  db: Db,
  businessId: string,
  customerId: string,
): string | undefined =>
  one<{ id: string }>(
    db,
    'SELECT id FROM conversations WHERE business_id = ? AND customer_id = ? AND is_test = 0 ORDER BY last_message_at DESC LIMIT 1',
    businessId,
    customerId,
  )?.id;
