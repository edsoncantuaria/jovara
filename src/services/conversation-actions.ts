import { z } from 'zod';
import type { Business } from '../data/businesses';
import {
  getConversation,
  patchConversation,
  touchConversation,
  type Conversation,
} from '../data/conversations';
import { getCustomer, type Customer } from '../data/customers';
import { getMessageOwner, insertMessage, setMessageBooking } from '../data/messages';
import { isLang } from '../domain/languages';
import type { Deps } from '../deps';
import { createBooking, type BookingError } from './booking';
import { bookingConfirmation } from './inbound';
import { needsTemplate, sendInConversation, sendTemplateInConversation } from './messaging';

export type ActionError =
  'not_found' | 'not_yours' | 'window_closed' | 'empty' | 'offer_not_found' | BookingError;

export type SystemEvent =
  | { event: 'took_over' | 'returned' | 'reopened' | 'resolved' }
  | { event: 'booking_moved'; date: string; time: string }
  | { event: 'booking_cancelled'; date: string; refundDue: boolean }
  | { event: 'booking_completed' | 'booking_no_show'; date: string };

export const sendInput = z.object({
  text: z.string().trim().min(1).max(1000),
  lang: z.string().refine(isLang),
  authored: z
    .object({ lang: z.string().refine(isLang), text: z.string().trim().min(1).max(1000) })
    .optional(),
});
export const noteInput = z.object({
  text: z.string().trim().min(1).max(1000),
  lang: z.string().refine(isLang),
});
export const bookOfferInput = z.object({
  messageId: z.string().min(1),
  start: z.string().regex(/^\d{2}:\d{2}$/),
});

interface Loaded {
  conversation: Conversation;
  customer: Customer;
}

export function loadConversation(deps: Deps, business: Business, id: string): Loaded | null {
  const conversation = getConversation(deps.db, business.id, id);
  const customer = conversation && getCustomer(deps.db, business.id, conversation.customerId);
  return conversation && customer ? { conversation, customer } : null;
}

export function recordSystemEvent(
  deps: Deps,
  business: Business,
  conversationId: string,
  event: SystemEvent,
): void {
  const now = deps.clock.now();
  insertMessage(deps.db, {
    businessId: business.id,
    conversationId,
    author: 'system',
    lang: 'en',
    body: JSON.stringify(event),
    createdAt: now,
  });
  touchConversation(deps.db, conversationId, now, false);
}

export type Transition = 'take_over' | 'return' | 'resolve' | 'reopen';

const TRANSITIONS: Record<
  Transition,
  { from: Conversation['status'][]; to: Conversation['status']; event: SystemEvent['event'] }
> = {
  take_over: { from: ['alba', 'waiting', 'resolved'], to: 'mine', event: 'took_over' },
  return: { from: ['mine'], to: 'alba', event: 'returned' },
  resolve: { from: ['alba', 'waiting', 'mine'], to: 'resolved', event: 'resolved' },
  reopen: { from: ['resolved'], to: 'waiting', event: 'reopened' },
};

export function transition(
  deps: Deps,
  business: Business,
  id: string,
  action: Transition,
): 'ok' | ActionError {
  const loaded = loadConversation(deps, business, id);
  if (!loaded) return 'not_found';
  const rule = TRANSITIONS[action];
  if (!rule.from.includes(loaded.conversation.status)) return 'not_yours';
  patchConversation(deps.db, id, {
    status: rule.to,
    unread: 0,
    ...(action === 'return' ? { handoffReason: null } : {}),
  });
  recordSystemEvent(deps, business, id, { event: rule.event } as SystemEvent);
  return 'ok';
}

export const markRead = (deps: Deps, business: Business, id: string): boolean => {
  if (!getConversation(deps.db, business.id, id)) return false;
  patchConversation(deps.db, id, { unread: 0 });
  return true;
};

export async function sendStaffMessage(
  deps: Deps,
  business: Business,
  id: string,
  input: z.infer<typeof sendInput>,
): Promise<'ok' | ActionError> {
  const loaded = loadConversation(deps, business, id);
  if (!loaded) return 'not_found';
  if (loaded.conversation.status !== 'mine') return 'not_yours';
  if (needsTemplate(business, loaded.conversation, deps.clock.now())) return 'window_closed';
  const authored =
    input.authored && input.authored.lang !== input.lang
      ? { lang: input.authored.lang as 'en', text: input.authored.text }
      : undefined;
  await sendInConversation(deps, business, loaded.conversation, loaded.customer, {
    author: 'team',
    text: input.text,
    lang: input.lang as 'en',
    authored,
  });
  return 'ok';
}

export async function sendTemplate(
  deps: Deps,
  business: Business,
  id: string,
  shownText: string,
): Promise<'ok' | ActionError> {
  const loaded = loadConversation(deps, business, id);
  if (!loaded) return 'not_found';
  if (loaded.conversation.status !== 'mine') return 'not_yours';
  await sendTemplateInConversation(deps, business, loaded.conversation, loaded.customer, shownText);
  return 'ok';
}

export function addNote(
  deps: Deps,
  business: Business,
  id: string,
  input: z.infer<typeof noteInput>,
): 'ok' | ActionError {
  if (!loadConversation(deps, business, id)) return 'not_found';
  const now = deps.clock.now();
  insertMessage(deps.db, {
    businessId: business.id,
    conversationId: id,
    author: 'note',
    lang: input.lang as 'en',
    body: input.text,
    createdAt: now,
  });
  return 'ok';
}

/** A equipe confirma um dos horários oferecidos pelo Trivon: cria a reserva e avisa o cliente no idioma dele. */
export async function bookFromOffer(
  deps: Deps,
  business: Business,
  id: string,
  input: z.infer<typeof bookOfferInput>,
): Promise<'ok' | ActionError> {
  const loaded = loadConversation(deps, business, id);
  if (!loaded) return 'not_found';
  const owner = getMessageOwner(deps.db, input.messageId);
  const offer = owner?.conversationId === id ? owner.offer : null;
  if (!offer || owner?.bookingId || !offer.hours.includes(input.start)) return 'offer_not_found';
  const booking = createBooking(deps, business, {
    customerId: loaded.customer.id,
    serviceId: offer.serviceId,
    date: offer.date,
    start: input.start,
    people: offer.people,
    conversationId: id,
    origin: 'alba',
  });
  if ('error' in booking) return booking.error;
  setMessageBooking(deps.db, input.messageId, booking.id);
  const text = bookingConfirmation(
    deps,
    business,
    booking.serviceId,
    booking.date,
    booking.start,
    booking.people,
    loaded.customer.lang,
  );
  await sendInConversation(deps, business, loaded.conversation, loaded.customer, {
    author: 'alba',
    text,
    lang: loaded.customer.lang,
    source: 'schedule',
    bookingId: booking.id,
  });
  return 'ok';
}
