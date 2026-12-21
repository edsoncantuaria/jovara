import { z } from 'zod';
import {
  activeSlotsFor,
  cancelBooking,
  getBooking,
  insertBooking,
  markRefunded,
  moveBooking,
  setOutcome,
  type Booking,
  type BookingOutcome,
} from '../data/bookings';
import type { Business } from '../data/businesses';
import { getService, listServices, type Service } from '../data/catalog';
import { getCustomer } from '../data/customers';
import { inTransaction } from '../db/connection';
import { freeStarts, isClosedDay } from '../domain/schedule';
import type { Deps } from '../deps';
import { addDays, isValidDate, isValidTime, localParts, toMinutes } from '../lib/time';

export type BookingError =
  | 'service_not_found'
  | 'customer_not_found'
  | 'booking_not_found'
  | 'slot_unavailable'
  | 'invalid_people'
  | 'already_cancelled'
  | 'already_closed'
  | 'too_early';

export const bookingInput = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  date: z.string().refine(isValidDate, 'invalid_date'),
  start: z.string().refine(isValidTime, 'invalid_time'),
  people: z.number().int().min(1).max(30),
  conversationId: z.string().nullish(),
});
export const rescheduleInput = z.object({
  date: z.string().refine(isValidDate, 'invalid_date'),
  start: z.string().refine(isValidTime, 'invalid_time'),
});
export const cancelInput = z.object({ refundDue: z.boolean().default(false) });

export function freeTimes(
  deps: Deps,
  business: Business,
  service: Service,
  date: string,
  ignoreId?: string,
): string[] {
  const { date: today, time } = localParts(deps.clock.now(), business.timezone);
  return freeStarts({
    date,
    minutes: service.minutes,
    booked: activeSlotsFor(deps.db, business.id, service.staffId, date),
    rules: {
      opensHour: business.opensHour,
      closesHour: business.closesHour,
      closedWeekday: business.closedWeekday,
    },
    today,
    nowTime: time,
    ignoreId,
  });
}

export const dayIsClosed = (business: Business, date: string): boolean =>
  isClosedDay(date, {
    opensHour: business.opensHour,
    closesHour: business.closesHour,
    closedWeekday: business.closedWeekday,
  });

export interface NewBookingRequest {
  customerId: string;
  serviceId: string;
  date: string;
  start: string;
  people: number;
  conversationId?: string | null;
  origin: Booking['origin'];
}

/** Valida e grava dentro de uma transação: a checagem do horário e o insert não se separam. */
export function createBooking(
  deps: Deps,
  business: Business,
  req: NewBookingRequest,
): Booking | { error: BookingError } {
  const service = getService(deps.db, business.id, req.serviceId);
  if (!service?.active) return { error: 'service_not_found' };
  if (!getCustomer(deps.db, business.id, req.customerId)) return { error: 'customer_not_found' };
  if (req.people < 1 || req.people > service.capacity) return { error: 'invalid_people' };
  return inTransaction(deps.db, () => {
    if (!freeTimes(deps, business, service, req.date).includes(req.start))
      return { error: 'slot_unavailable' as const };
    const id = insertBooking(deps.db, business.id, {
      customerId: req.customerId,
      serviceId: req.serviceId,
      conversationId: req.conversationId ?? null,
      date: req.date,
      start: req.start,
      people: req.people,
      origin: req.origin,
      createdAt: deps.clock.now(),
    });
    return getBooking(deps.db, business.id, id) as Booking;
  });
}

export function rescheduleBooking(
  deps: Deps,
  business: Business,
  id: string,
  date: string,
  start: string,
): Booking | { error: BookingError } {
  const booking = getBooking(deps.db, business.id, id);
  const service = booking && getService(deps.db, business.id, booking.serviceId);
  if (!booking || !service) return { error: 'booking_not_found' };
  if (booking.status === 'cancelled') return { error: 'already_cancelled' };
  if (booking.outcome) return { error: 'already_closed' };
  return inTransaction(deps.db, () => {
    if (!freeTimes(deps, business, service, date, id).includes(start))
      return { error: 'slot_unavailable' as const };
    moveBooking(deps.db, id, date, start);
    return getBooking(deps.db, business.id, id) as Booking;
  });
}

export function cancelBookingFor(
  deps: Deps,
  business: Business,
  id: string,
  refundDue: boolean,
): Booking | { error: BookingError } {
  const booking = getBooking(deps.db, business.id, id);
  if (!booking) return { error: 'booking_not_found' };
  if (booking.status === 'cancelled') return { error: 'already_cancelled' };
  if (booking.outcome) return { error: 'already_closed' };
  cancelBooking(deps.db, id, refundDue);
  return getBooking(deps.db, business.id, id) as Booking;
}

/** Registra se o atendimento aconteceu ou o cliente faltou; só vale depois do horário marcado. */
export function closeBooking(
  deps: Deps,
  business: Business,
  id: string,
  outcome: BookingOutcome,
): Booking | { error: BookingError } {
  const booking = getBooking(deps.db, business.id, id);
  if (!booking) return { error: 'booking_not_found' };
  if (booking.status === 'cancelled') return { error: 'already_cancelled' };
  if (booking.outcome) return { error: 'already_closed' };
  const { date, time } = localParts(deps.clock.now(), business.timezone);
  const started =
    booking.date < date || (booking.date === date && toMinutes(booking.start) <= toMinutes(time));
  if (!started) return { error: 'too_early' };
  setOutcome(deps.db, id, outcome);
  return getBooking(deps.db, business.id, id) as Booking;
}

export function markBookingRefunded(
  deps: Deps,
  business: Business,
  id: string,
): Booking | { error: BookingError } {
  const booking = getBooking(deps.db, business.id, id);
  if (!booking) return { error: 'booking_not_found' };
  markRefunded(deps.db, id);
  return getBooking(deps.db, business.id, id) as Booking;
}

const OFFER_HORIZON_DAYS = 14;
const OFFER_MAX_HOURS = 3;

/** Primeiro dia aberto com horários livres para o primeiro serviço ativo (resposta ao menu "2"). */
export function nextOfferFor(
  deps: Deps,
  business: Business,
): { service: Service; date: string; hours: string[] } | null {
  const service = listServices(deps.db, business.id).find((s) => s.active);
  if (!service) return null;
  const today = localParts(deps.clock.now(), business.timezone).date;
  for (let i = 0; i <= OFFER_HORIZON_DAYS; i += 1) {
    const date = addDays(today, i);
    const hours = freeTimes(deps, business, service, date).slice(0, OFFER_MAX_HOURS);
    if (hours.length) return { service, date, hours };
  }
  return null;
}
