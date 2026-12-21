import { describe, expect, it } from 'vitest';
import { fixedClock } from '../../src/clock';
import { bootstrap, harnessWithDemo, loginDemo, registerClient, type Client } from '../helpers';

type Booking = { id: string; outcome: string | null; status: string };

async function setup() {
  const h = await harnessWithDemo();
  const demo = await loginDemo(h);
  const data = await bootstrap(demo);
  const wheel = data.services.find((s) => s.name.en.startsWith('Wheel'));
  const customer = data.customers[0];
  if (!wheel || !customer) throw new Error('demo data missing');
  const book = async (date: string, start: string) =>
    (
      await demo.post<{ booking: Booking }>('/api/bookings', {
        customerId: customer.id,
        serviceId: wheel.id,
        date,
        start,
        people: 1,
      })
    ).body.booking;
  return { h, demo, book, customer };
}

const events = async (client: Client, customerId: string) => {
  const list = await client.get<{ conversations: Array<{ id: string; customer: { id: string } }> }>(
    '/api/conversations',
  );
  const conversation = list.body.conversations.find((c) => c.customer.id === customerId);
  const detail = await client.get<{ messages: Array<{ author: string; text: string }> }>(
    `/api/conversations/${conversation?.id}`,
  );
  return detail.body.messages.filter((m) => m.author === 'system').map((m) => m.text);
};

describe('booking outcome', () => {
  it('refuses to close a booking before its time', async () => {
    const { demo, book } = await setup();
    const booking = await book('2026-12-16', '10:00');
    const early = await demo.post(`/api/bookings/${booking.id}/complete`);
    expect(early.status).toBe(409);
    expect(early.body).toMatchObject({ error: 'too_early' });
  });

  it('completes or records a no-show after the time, once, and logs it in the conversation', async () => {
    const { h, demo, book, customer } = await setup();
    const done = await book('2026-12-16', '10:00');
    const missed = await book('2026-12-16', '14:00');
    h.deps.clock = fixedClock('2026-12-16T16:00:00-03:00');
    const completed = await demo.post<{ booking: Booking }>(`/api/bookings/${done.id}/complete`);
    expect(completed.body.booking.outcome).toBe('completed');
    const absent = await demo.post<{ booking: Booking }>(`/api/bookings/${missed.id}/no-show`);
    expect(absent.body.booking.outcome).toBe('no_show');
    expect((await demo.post(`/api/bookings/${done.id}/no-show`)).status).toBe(409);
    const log = (await events(demo, customer.id)).join('\n');
    expect(log).toContain('booking_completed');
    expect(log).toContain('booking_no_show');
  });

  it('blocks moving or cancelling after the outcome, and closing a cancelled booking', async () => {
    const { h, demo, book } = await setup();
    const closed = await book('2026-12-16', '10:00');
    const cancelled = await book('2026-12-16', '14:00');
    await demo.post(`/api/bookings/${cancelled.id}/cancel`, { refundDue: false });
    h.deps.clock = fixedClock('2026-12-16T16:00:00-03:00');
    await demo.post(`/api/bookings/${closed.id}/complete`);
    const move = await demo.post(`/api/bookings/${closed.id}/reschedule`, {
      date: '2026-12-17',
      start: '10:00',
    });
    expect(move.body).toMatchObject({ error: 'already_closed' });
    expect(
      (await demo.post(`/api/bookings/${closed.id}/cancel`, { refundDue: false })).body,
    ).toMatchObject({ error: 'already_closed' });
    expect((await demo.post(`/api/bookings/${cancelled.id}/complete`)).body).toMatchObject({
      error: 'already_cancelled',
    });
  });

  it('counts completed and no-show bookings in the report', async () => {
    const { h, demo, book } = await setup();
    const a = await book('2026-12-10', '15:00');
    const b = await book('2026-12-11', '11:00');
    h.deps.clock = fixedClock('2026-12-11T14:00:00-03:00');
    await demo.post(`/api/bookings/${a.id}/complete`);
    await demo.post(`/api/bookings/${b.id}/no-show`);
    const report = await demo.get<{ current: { completed: number; noShows: number } }>(
      '/api/reports?days=7',
    );
    expect(report.body.current).toMatchObject({ completed: 1, noShows: 1 });
  });

  it("does not let another account close this account's booking", async () => {
    const { h, book } = await setup();
    const booking = await book('2026-12-10', '15:00');
    h.deps.clock = fixedClock('2026-12-10T17:30:00-03:00');
    const stranger = await registerClient(h, 'other@example.com');
    expect((await stranger.post(`/api/bookings/${booking.id}/complete`)).status).toBe(404);
  });
});
