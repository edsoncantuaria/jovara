import { Hono } from 'hono';
import { z } from 'zod';
import { getBooking, listBookings, type Booking, type BookingOutcome } from '../data/bookings';
import { getService, listServices } from '../data/catalog';
import { latestConversationOf } from '../data/conversations';
import { upsertCustomer } from '../data/customers';
import { isLang } from '../domain/languages';
import type { Deps } from '../deps';
import { addDays, isValidDate, isValidTime } from '../lib/time';
import { recordSystemEvent, type SystemEvent } from '../services/conversation-actions';
import {
  cancelBookingFor,
  cancelInput,
  closeBooking,
  createBooking,
  dayIsClosed,
  freeTimes,
  markBookingRefunded,
  rescheduleBooking,
  rescheduleInput,
  type BookingError,
} from '../services/booking';
import { fail, readBody, type AppEnv, type Ctx } from './http';

const MAX_RANGE_DAYS = 366;
const STATUS: Record<BookingError, 404 | 409 | 422> = {
  already_closed: 409,
  too_early: 409,
  service_not_found: 404,
  customer_not_found: 404,
  booking_not_found: 404,
  slot_unavailable: 409,
  invalid_people: 422,
  already_cancelled: 409,
};

const date = z.string().refine(isValidDate, 'invalid_date');
const newBooking = z
  .object({
    customerId: z.string().min(1).optional(),
    newCustomer: z
      .object({
        name: z.string().trim().min(2).max(60),
        phone: z
          .string()
          .transform((v) => v.replace(/\D/g, ''))
          .refine((v) => v.length >= 8 && v.length <= 15, 'invalid_phone'),
        lang: z.string().refine(isLang),
      })
      .optional(),
    serviceId: z.string().min(1),
    date,
    start: z.string().refine(isValidTime, 'invalid_time'),
    people: z.number().int().min(1).max(30),
  })
  .refine((v) => Boolean(v.customerId) !== Boolean(v.newCustomer), {
    message: 'customer_required',
    path: ['customerId'],
  });

export function bookingRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  const respond = (c: Ctx, result: Booking | { error: BookingError }) =>
    'error' in result ? fail(c, STATUS[result.error], result.error) : c.json({ booking: result });
  const logEvent = (c: Ctx, booking: Booking, event: SystemEvent) => {
    const conversation =
      booking.conversationId ??
      latestConversationOf(deps.db, c.get('business').id, booking.customerId);
    if (conversation) recordSystemEvent(deps, c.get('business'), conversation, event);
  };

  app.get('/bookings', (c) => {
    const from = c.req.query('from');
    const to = c.req.query('to');
    const valid =
      from &&
      to &&
      isValidDate(from) &&
      isValidDate(to) &&
      from <= to &&
      to <= addDays(from, MAX_RANGE_DAYS);
    if (!valid) return fail(c, 400, 'invalid_range');
    const businessId = c.get('business').id;
    const bookings = listBookings(deps.db, businessId, { from, to }).map((b) => ({
      ...b,
      conversationId:
        b.conversationId ?? latestConversationOf(deps.db, businessId, b.customerId) ?? null,
    }));
    return c.json({ bookings });
  });

  app.get('/availability', (c) => {
    const day = c.req.query('date') ?? '';
    if (!isValidDate(day)) return fail(c, 400, 'invalid_date');
    const business = c.get('business');
    const ignore = c.req.query('ignore') || undefined;
    const services = listServices(deps.db, business.id).filter((s) => s.active);
    return c.json({
      date: day,
      closed: dayIsClosed(business, day),
      services: services.map((s) => ({
        serviceId: s.id,
        times: freeTimes(deps, business, s, day, ignore),
      })),
    });
  });

  app.post('/bookings', async (c) => {
    const body = await readBody(c, newBooking);
    if ('response' in body) return body.response;
    const business = c.get('business');
    const { newCustomer, ...rest } = body.data;
    const customerId = newCustomer
      ? upsertCustomer(
          deps.db,
          business.id,
          { phone: newCustomer.phone, name: newCustomer.name, lang: newCustomer.lang as 'en' },
          deps.clock.now(),
        ).id
      : (rest.customerId as string);
    const result = createBooking(deps, business, { ...rest, customerId, origin: 'counter' });
    return 'error' in result ? respond(c, result) : c.json({ booking: result }, 201);
  });

  app.post('/bookings/:id/reschedule', async (c) => {
    const body = await readBody(c, rescheduleInput);
    if ('response' in body) return body.response;
    const result = rescheduleBooking(
      deps,
      c.get('business'),
      c.req.param('id'),
      body.data.date,
      body.data.start,
    );
    if (!('error' in result))
      logEvent(c, result, { event: 'booking_moved', date: result.date, time: result.start });
    return respond(c, result);
  });

  app.post('/bookings/:id/cancel', async (c) => {
    const body = await readBody(c, cancelInput);
    if ('response' in body) return body.response;
    const result = cancelBookingFor(
      deps,
      c.get('business'),
      c.req.param('id'),
      body.data.refundDue,
    );
    if (!('error' in result))
      logEvent(c, result, {
        event: 'booking_cancelled',
        date: result.date,
        refundDue: body.data.refundDue,
      });
    return respond(c, result);
  });

  const closeRoute = (path: string, outcome: BookingOutcome, event: SystemEvent['event']) =>
    app.post(`/bookings/:id/${path}`, (c) => {
      const result = closeBooking(deps, c.get('business'), c.req.param('id'), outcome);
      if (!('error' in result)) logEvent(c, result, { event, date: result.date } as SystemEvent);
      return respond(c, result);
    });
  closeRoute('complete', 'completed', 'booking_completed');
  closeRoute('no-show', 'no_show', 'booking_no_show');

  app.post('/bookings/:id/refunded', (c) =>
    respond(c, markBookingRefunded(deps, c.get('business'), c.req.param('id'))),
  );

  app.get('/bookings/:id', (c) => {
    const booking = getBooking(deps.db, c.get('business').id, c.req.param('id'));
    const service = booking && getService(deps.db, c.get('business').id, booking.serviceId);
    return booking && service ? c.json({ booking }) : fail(c, 404, 'not_found');
  });

  return app;
}
