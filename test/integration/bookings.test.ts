import { describe, expect, it } from 'vitest';
import {
  bootstrap,
  Client,
  harnessWithDemo,
  loginDemo,
  registerClient,
  type Harness,
} from '../helpers';

interface Slot {
  serviceId: string;
  times: string[];
}

async function setup() {
  const h = await harnessWithDemo();
  const demo = await loginDemo(h);
  const data = await bootstrap(demo);
  const wheel = data.services.find((s) =>
    s.name.en.startsWith('Wheel'),
  ) as Bootstrap['services'][number];
  return { h, demo, data, wheel, customer: data.customers[0] as Bootstrap['customers'][number] };
}
type Bootstrap = Awaited<ReturnType<typeof bootstrap>>;

const timesFor = async (client: Client, date: string, serviceId: string, ignore = '') => {
  const result = await client.get<{ closed: boolean; services: Slot[] }>(
    `/api/availability?date=${date}${ignore ? `&ignore=${ignore}` : ''}`,
  );
  return {
    closed: result.body.closed,
    times: result.body.services.find((s) => s.serviceId === serviceId)?.times ?? [],
  };
};

describe('availability', () => {
  it('lists free whole hours for the person who runs the service and hides the booked ones', async () => {
    const { demo, wheel } = await setup();
    const day = await timesFor(demo, '2026-12-11', wheel.id);
    // the demo has a wheel class on the 11th from 09:00 to 11:00 with Rafa
    expect(day.times).not.toContain('09:00');
    expect(day.times).not.toContain('10:00');
    expect(day.times).toContain('11:00');
    expect(day.times).not.toContain('09:30');
  });

  it('reports the closed weekday and rejects bad dates', async () => {
    const { demo, wheel } = await setup();
    expect(await timesFor(demo, '2026-12-14', wheel.id)).toEqual({ closed: true, times: [] });
    expect((await demo.get('/api/availability?date=2026-13-40')).status).toBe(400);
  });
});

describe('creating bookings', () => {
  const book = (
    client: Client,
    wheelId: string,
    customerId: string,
    over: Record<string, unknown> = {},
  ) =>
    client.post<{ booking: { id: string }; error?: string }>('/api/bookings', {
      customerId,
      serviceId: wheelId,
      date: '2026-12-16',
      start: '10:00',
      people: 2,
      ...over,
    });

  it('books a free slot, and the same slot is then refused (no double booking)', async () => {
    const { demo, wheel, customer } = await setup();
    expect((await book(demo, wheel.id, customer.id)).status).toBe(201);
    const second = await book(demo, wheel.id, customer.id, { start: '11:00' });
    expect(second.status).toBe(409);
    expect(second.body.error).toBe('slot_unavailable');
    expect((await timesFor(demo, '2026-12-16', wheel.id)).times).not.toContain('10:00');
  });

  it.each([
    ['more people than seats', { people: 5 }, 422],
    ['zero people', { people: 0 }, 400],
    ['a closed day', { date: '2026-12-14' }, 409],
    ['the past', { date: '2026-12-09' }, 409],
    ['a time off the grid', { start: '10:30' }, 409],
    ['a malformed time', { start: '25:00' }, 400],
  ])('refuses %s', async (_label, over, status) => {
    const { demo, wheel, customer } = await setup();
    expect((await book(demo, wheel.id, customer.id, over)).status).toBe(status);
  });

  it('creates a new customer from the counter with a validated phone', async () => {
    const { demo, wheel } = await setup();
    const bad = await demo.post('/api/bookings', {
      newCustomer: { name: 'Ana', phone: '123', lang: 'pt' },
      serviceId: wheel.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    expect(bad.status).toBe(400);
    const good = await demo.post('/api/bookings', {
      newCustomer: { name: 'Ana Souza', phone: '+55 21 99999-0000', lang: 'pt' },
      serviceId: wheel.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    expect(good.status).toBe(201);
    expect((await bootstrap(demo)).customers.some((c) => c.phone === '5521999990000')).toBe(true);
  });

  it('needs exactly one of customerId or newCustomer', async () => {
    const { demo, wheel } = await setup();
    expect(
      (
        await demo.post('/api/bookings', {
          serviceId: wheel.id,
          date: '2026-12-16',
          start: '10:00',
          people: 1,
        })
      ).status,
    ).toBe(400);
  });
});

describe('moving and cancelling', () => {
  it('moves to a free slot, frees the old one and refuses a taken one', async () => {
    const { demo, wheel, customer } = await setup();
    const created = await demo.post<{ booking: { id: string } }>('/api/bookings', {
      customerId: customer.id,
      serviceId: wheel.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    const id = created.body.booking.id;
    expect(
      (await demo.post(`/api/bookings/${id}/reschedule`, { date: '2026-12-16', start: '12:00' }))
        .status,
    ).toBe(200);
    expect((await timesFor(demo, '2026-12-16', wheel.id)).times).toContain('10:00');
    await demo.post('/api/bookings', {
      customerId: customer.id,
      serviceId: wheel.id,
      date: '2026-12-17',
      start: '14:00',
      people: 1,
    });
    expect(
      (await demo.post(`/api/bookings/${id}/reschedule`, { date: '2026-12-17', start: '14:00' }))
        .status,
    ).toBe(409);
  });

  it('cancels, optionally records a refund, and then marks it as refunded', async () => {
    const { demo, wheel, customer } = await setup();
    const created = await demo.post<{ booking: { id: string } }>('/api/bookings', {
      customerId: customer.id,
      serviceId: wheel.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    const id = created.body.booking.id;
    const cancelled = await demo.post<{ booking: { status: string; refund: string } }>(
      `/api/bookings/${id}/cancel`,
      { refundDue: true },
    );
    expect(cancelled.body.booking).toMatchObject({ status: 'cancelled', refund: 'due' });
    expect((await demo.post(`/api/bookings/${id}/cancel`, { refundDue: false })).status).toBe(409);
    expect(
      (await demo.post<{ booking: { refund: string } }>(`/api/bookings/${id}/refunded`)).body
        .booking.refund,
    ).toBe('done');
    expect((await timesFor(demo, '2026-12-16', wheel.id)).times).toContain('10:00');
  });
});

describe('ownership', () => {
  it("never shows or changes another business's data", async () => {
    const { h, demo, wheel, customer } = await setup();
    const created = await demo.post<{ booking: { id: string } }>('/api/bookings', {
      customerId: customer.id,
      serviceId: wheel.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    const stranger = await registerClient(h as Harness, 'other@example.com');
    const id = created.body.booking.id;
    expect((await stranger.post(`/api/bookings/${id}/cancel`, { refundDue: false })).status).toBe(
      404,
    );
    expect(
      (
        await stranger.post(`/api/bookings/${id}/reschedule`, {
          date: '2026-12-17',
          start: '10:00',
        })
      ).status,
    ).toBe(404);
    expect((await stranger.get(`/api/bookings/${id}`)).status).toBe(404);
    expect(
      (await stranger.get<{ bookings: unknown[] }>('/api/bookings?from=2026-12-01&to=2026-12-31'))
        .body.bookings,
    ).toHaveLength(0);
    expect(
      (
        await stranger.post('/api/bookings', {
          customerId: customer.id,
          serviceId: wheel.id,
          date: '2026-12-18',
          start: '10:00',
          people: 1,
        })
      ).status,
    ).toBe(404);
  });
});
