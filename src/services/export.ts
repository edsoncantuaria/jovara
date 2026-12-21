import { listBookings } from '../data/bookings';
import type { Business } from '../data/businesses';
import { listAnswers, listServices, listTeam } from '../data/catalog';
import { listConversationsForExport, listOpenGaps } from '../data/conversations';
import { listCustomers } from '../data/customers';
import { listBusinessMessages } from '../data/messages';
import { listInvoices } from '../data/billing';
import type { Lang } from '../domain/languages';
import type { Deps } from '../deps';
import { toCsv } from '../lib/csv';

const iso = (ms: number | null): string => (ms === null ? '' : new Date(ms).toISOString());

/**
 * Cópia completa da conta. Fica de fora tudo que dá acesso: senhas, sessões, chave do webhook e
 * credenciais de provedores (que moram só no ambiente do servidor).
 */
export function exportAccount(deps: Deps, business: Business) {
  const { db } = deps;
  const messages = listBusinessMessages(db, business.id);
  const conversations = listConversationsForExport(db, business.id).map((c) => ({
    ...c,
    messages: messages.filter((m) => m.conversationId === c.id),
  }));
  return {
    exportedAt: iso(deps.clock.now()),
    business: {
      name: business.name,
      city: business.city,
      timezone: business.timezone,
      assistantName: business.assistantName,
      assistantTone: business.assistantTone,
      languages: business.languages.split(','),
      provider: business.provider,
      opensHour: business.opensHour,
      closesHour: business.closesHour,
      closedWeekday: business.closedWeekday,
      plan: business.planId,
      planStatus: business.planStatus,
    },
    team: listTeam(db, business.id),
    services: listServices(db, business.id),
    answers: listAnswers(db, business.id),
    gaps: listOpenGaps(db, business.id),
    customers: listCustomers(db, business.id),
    conversations,
    bookings: listBookings(db, business.id),
    receipts: listInvoices(db, business.id),
  };
}

export function bookingsCsv(deps: Deps, business: Business, lang: Lang): string {
  const services = new Map(listServices(deps.db, business.id).map((s) => [s.id, s]));
  const customers = new Map(listCustomers(deps.db, business.id).map((c) => [c.id, c]));
  return toCsv([
    [
      'id',
      'date',
      'start',
      'service',
      'people',
      'customer',
      'phone',
      'status',
      'outcome',
      'refund',
      'origin',
      'created_at',
    ],
    ...listBookings(deps.db, business.id).map((b) => [
      b.id,
      b.date,
      b.start,
      services.get(b.serviceId)?.name[lang] ?? '',
      b.people,
      customers.get(b.customerId)?.name,
      customers.get(b.customerId)?.phone,
      b.status,
      b.outcome,
      b.refund,
      b.origin,
      iso(b.createdAt),
    ]),
  ]);
}

export function conversationsCsv(deps: Deps, business: Business): string {
  const counts = new Map<string, number>();
  for (const m of listBusinessMessages(deps.db, business.id))
    counts.set(m.conversationId, (counts.get(m.conversationId) ?? 0) + 1);
  return toCsv([
    [
      'id',
      'customer',
      'phone',
      'language',
      'status',
      'handoff_reason',
      'unread',
      'messages',
      'created_at',
      'last_message_at',
    ],
    ...listConversationsForExport(deps.db, business.id).map((c) => [
      c.id,
      c.customerName,
      c.customerPhone,
      c.customerLang,
      c.status,
      c.handoffReason,
      c.unread,
      counts.get(c.id) ?? 0,
      iso(c.createdAt),
      iso(c.lastMessageAt),
    ]),
  ]);
}
