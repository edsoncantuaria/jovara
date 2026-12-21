import { all, type Db } from '../db/connection';
import type { Business } from '../data/businesses';
import { usageBetween } from '../data/usage';
import type { Lang } from '../domain/languages';
import { addDays, localParts, startOfLocalDay } from '../lib/time';
import type { Deps } from '../deps';

export type DayRow = Record<Lang, number> & { date: string; total: number };

export interface PeriodReport {
  from: string;
  to: string;
  conversations: number;
  messages: number;
  byLanguage: Record<Lang, number>;
  byDay: DayRow[];
  resolvedByAlba: number;
  handedOff: number;
  openWithAlba: number;
  bookings: number;
  /** Reservas do período já atendidas e faltas registradas pela equipe. */
  completed: number;
  noShows: number;
  bookingsViaAlba: number;
  valueViaAlbaCents: number;
  bookedAfter: number;
  reasons: Record<'price' | 'refund' | 'no-answer', number>;
  aiCalls: number;
  aiCostUsd: number;
}

interface CustomerMessage {
  conversationId: string;
  lang: Lang;
  createdAt: number;
}

const customerMessages = (
  db: Db,
  businessId: string,
  startMs: number,
  endMs: number,
): CustomerMessage[] =>
  all<CustomerMessage>(
    db,
    `SELECT m.conversation_id AS conversationId, m.lang, m.created_at AS createdAt FROM messages m
     JOIN conversations c ON c.id = m.conversation_id
     WHERE m.business_id = ? AND m.author = 'customer' AND c.is_test = 0 AND m.created_at >= ? AND m.created_at < ?`,
    businessId,
    startMs,
    endMs,
  );

interface ConversationFacts {
  id: string;
  status: string;
  reason: string | null;
  teamReplies: number;
}

const conversationFacts = (db: Db, ids: string[]): ConversationFacts[] => {
  if (!ids.length) return [];
  const marks = ids.map(() => '?').join(',');
  return all<ConversationFacts>(
    db,
    `SELECT c.id, c.status, c.handoff_reason AS reason,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.author = 'team') AS teamReplies
     FROM conversations c WHERE c.id IN (${marks})`,
    ...ids,
  );
};

function emptyDays(from: string, to: string): Map<string, DayRow> {
  const days = new Map<string, DayRow>();
  for (let d = from; d <= to; d = addDays(d, 1))
    days.set(d, { date: d, en: 0, pt: 0, es: 0, total: 0 });
  return days;
}

export function buildReport(
  deps: Deps,
  business: Business,
  from: string,
  to: string,
): PeriodReport {
  const { db } = deps;
  const startMs = startOfLocalDay(from, business.timezone);
  const endMs = startOfLocalDay(addDays(to, 1), business.timezone);
  const messages = customerMessages(db, business.id, startMs, endMs);
  const days = emptyDays(from, to);
  const byLanguage: Record<Lang, number> = { en: 0, pt: 0, es: 0 };
  for (const m of messages) {
    byLanguage[m.lang] += 1;
    const row = days.get(localParts(m.createdAt, business.timezone).date);
    if (row) {
      row[m.lang] += 1;
      row.total += 1;
    }
  }
  const facts = conversationFacts(db, [...new Set(messages.map((m) => m.conversationId))]);
  const handedOff = facts.filter((f) => f.reason !== null || f.teamReplies > 0);
  const resolvedByAlba = facts.filter(
    (f) => f.status === 'resolved' && f.reason === null && f.teamReplies === 0,
  );
  const reasons = { price: 0, refund: 0, 'no-answer': 0 };
  for (const f of handedOff)
    if (f.reason === 'price' || f.reason === 'refund' || f.reason === 'no-answer')
      reasons[f.reason] += 1;
  const bookings = all<{
    origin: string;
    people: number;
    priceCents: number;
    perClass: number;
    date: string;
    outcome: string | null;
  }>(
    db,
    `SELECT b.origin, b.people, s.price_cents AS priceCents, s.per_class AS perClass, b.date, b.outcome FROM bookings b
     JOIN services s ON s.id = b.service_id WHERE b.business_id = ? AND b.status = 'confirmed' AND b.date >= ?`,
    business.id,
    from,
  );
  const inPeriod = bookings.filter((b) => b.date <= to);
  const viaAlba = inPeriod.filter((b) => b.origin === 'alba');
  const usage = usageBetween(db, business.id, startMs, endMs);
  return {
    from,
    to,
    conversations: facts.length,
    messages: messages.length,
    byLanguage,
    byDay: [...days.values()],
    resolvedByAlba: resolvedByAlba.length,
    handedOff: handedOff.length,
    openWithAlba: facts.length - resolvedByAlba.length - handedOff.length,
    bookings: inPeriod.length,
    completed: inPeriod.filter((b) => b.outcome === 'completed').length,
    noShows: inPeriod.filter((b) => b.outcome === 'no_show').length,
    bookingsViaAlba: viaAlba.length,
    valueViaAlbaCents: viaAlba.reduce(
      (sum, b) => sum + b.priceCents * (b.perClass ? 1 : b.people),
      0,
    ),
    bookedAfter: bookings.filter((b) => b.date > to).length,
    reasons,
    aiCalls: usage.calls,
    aiCostUsd: usage.costUsd,
  };
}
