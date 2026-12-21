import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixedClock } from '../../src/clock';
import { hmacSha256Hex } from '../../src/lib/crypto';
import {
  bootstrap,
  Client,
  harness,
  NOW,
  registerClient,
  WAHA_HMAC_KEY,
  wahaPost,
  type Harness,
} from '../helpers';

const MP = {
  MERCADOPAGO_ACCESS_TOKEN: 'mp',
  MERCADOPAGO_WEBHOOK_SECRET: 'sec',
  MERCADOPAGO_API_BASE: 'http://mp.local',
};
const PHOTO = 'data:image/png;base64,iVBORw0KGgo=';

afterEach(() => vi.unstubAllGlobals());

/** Mercado Pago de teste: aceita preferências e devolve o pagamento combinado. */
function stubPayments() {
  const payments = new Map<
    string,
    { status: string; external_reference: string; transaction_amount: number }
  >();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('/checkout/preferences')) {
      const body = JSON.parse(String(init?.body));
      return Response.json(
        { id: 'p', init_point: `http://mp.local/c/${body.external_reference}` },
        { status: 201 },
      );
    }
    const found = payments.get(/\/v1\/payments\/(.+)$/.exec(url)?.[1] ?? '');
    return found ? Response.json({ id: 1, ...found }) : new Response('{}', { status: 404 });
  });
  return payments;
}

const payWebhook = (h: Harness, id: string) => {
  const ts = '1796927000';
  const v1 = hmacSha256Hex('sec', `id:${id};request-id:r;ts:${ts};`);
  return h.app.request(`http://jovara.test/api/webhooks/mercadopago?data.id=${id}&type=payment`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-signature': `ts=${ts},v1=${v1}`,
      'x-request-id': 'r',
    },
    body: JSON.stringify({ type: 'payment', data: { id } }),
  });
};

type Booking = { id: string; date: string; start: string; outcome: string | null };

describe('journey with data created in the flow', () => {
  it('runs from a new account to export, billing and isolation', async () => {
    const payments = stubPayments();
    const h = harness({ WAHA_HMAC_KEY, ...MP });
    const owner = await registerClient(h, 'journey@example.com');
    await owner.put('/api/business', { provider: 'waha' });

    /* Serviço com foto e resposta aprovada nascem no fluxo, não no seed. */
    const data = await bootstrap(owner);
    const staff = data.team[0];
    if (!staff) throw new Error('new account has no team member');
    const created = await owner.post<{ id: string }>('/api/services', {
      name: { en: 'Kiln visit', pt: 'Visita ao forno', es: 'Visita al horno' },
      minutes: 60,
      priceCents: 12_000,
      capacity: 4,
      staffId: staff.id,
      photoUrl: PHOTO,
    });
    expect(created.status).toBe(201);
    const serviceId = created.body.id;
    expect((await bootstrap(owner)).services.find((s) => s.id === serviceId)).toBeTruthy();
    expect(
      (
        await owner.post('/api/answers', {
          q: {
            en: 'Do you open on Sundays?',
            pt: 'Abrem aos domingos?',
            es: '¿Abren los domingos?',
          },
          a: {
            en: 'Yes, 10:00 to 14:00.',
            pt: 'Sim, das 10h às 14h.',
            es: 'Sí, de 10:00 a 14:00.',
          },
          keywords: 'domingos, sundays',
        })
      ).status,
    ).toBe(201);

    /* Cliente escreve em espanhol e recebe a resposta aprovada, com a fonte registrada. */
    const { connection } = (
      await owner.get<{ connection: { webhookUrl: string } }>('/api/bootstrap')
    ).body;
    const path = new URL(connection.webhookUrl).pathname;
    const said = await wahaPost(h.app, path, {
      event: 'message',
      payload: {
        id: 'm1',
        from: '5521988887777@c.us',
        body: '¿Abren los domingos?',
        timestamp: Date.parse(NOW) / 1000,
        _data: { pushName: 'Lucía' },
      },
    });
    expect(said.status).toBe(200);
    const list = (
      await owner.get<{ conversations: Array<{ id: string; customer: { id: string } }> }>(
        '/api/conversations',
      )
    ).body.conversations;
    expect(list).toHaveLength(1);
    const detail = (
      await owner.get<{
        messages: Array<{ author: string; original: string | null; source: string | null }>;
      }>(`/api/conversations/${list[0]?.id}`)
    ).body;
    const reply = detail.messages.find((m) => m.author === 'alba');
    expect(reply?.source).toBe('faq');
    expect(reply?.original).toContain('10:00 a 14:00');

    /* Reserva criada para o cliente da conversa aparece na agenda; remarcar; concluir e faltar. */
    const customerId = list[0]?.customer.id ?? '';
    const book = async (date: string, start: string) => {
      const r = await owner.post<{ booking: Booking }>('/api/bookings', {
        customerId,
        serviceId,
        date,
        start,
        people: 1,
      });
      expect(r.status).toBe(201);
      return r.body.booking;
    };
    const first = await book('2026-12-16', '10:00');
    const second = await book('2026-12-16', '14:00');
    const agenda = async () =>
      (await owner.get<{ bookings: Booking[] }>('/api/bookings?from=2026-12-01&to=2026-12-31')).body
        .bookings;
    expect((await agenda()).map((b) => b.id)).toEqual(
      expect.arrayContaining([first.id, second.id]),
    );
    expect(
      (
        await owner.post(`/api/bookings/${first.id}/reschedule`, {
          date: '2026-12-17',
          start: '11:00',
        })
      ).status,
    ).toBe(200);
    h.deps.clock = fixedClock('2026-12-17T18:00:00-03:00');
    expect((await owner.post(`/api/bookings/${first.id}/complete`)).status).toBe(200);
    expect((await owner.post(`/api/bookings/${second.id}/no-show`)).status).toBe(200);
    expect((await agenda()).map((b) => b.outcome).sort()).toEqual(['completed', 'no_show']);
    expect(
      (
        await owner.post(`/api/bookings/${first.id}/reschedule`, {
          date: '2026-12-18',
          start: '11:00',
        })
      ).status,
    ).toBe(409);

    /* Cobrança em 3 partes: paga a primeira, cancela o restante e o recibo pago continua. */
    const purchase = await owner.post('/api/billing/purchase', {
      planId: 'studio',
      mode: 'installments',
      installments: 3,
    });
    expect(purchase.status).toBe(201);
    type Receipt = { id: string; parts: Array<{ id: string; status: string }> };
    const receipts = async () =>
      (await owner.get<{ receipts: Receipt[] }>('/api/billing/receipts')).body.receipts;
    const receipt = (await receipts())[0];
    payments.set('900', {
      status: 'approved',
      external_reference: receipt?.parts[0]?.id ?? '',
      transaction_amount: 296.67,
    });
    expect((await payWebhook(h, '900')).status).toBe(200);
    expect((await owner.post(`/api/billing/invoices/${receipt?.id}/cancel`)).status).toBe(200);
    expect((await receipts())[0]?.parts.map((p) => p.status)).toEqual([
      'paid',
      'cancelled',
      'cancelled',
    ]);

    /* Exportação reflete o que foi criado no fluxo. */
    const cookie = await cookieOf(owner);
    const exported = JSON.parse(
      await (
        await h.app.request('http://jovara.test/api/export/account.json', { headers: { cookie } })
      ).text(),
    );
    expect(JSON.stringify(exported.services)).toContain('Kiln visit');
    expect(JSON.stringify(exported.answers)).toContain('domingos');
    expect(exported.bookings).toHaveLength(2);
    expect(exported.receipts).toHaveLength(1);
    const csv = await (
      await h.app.request('http://jovara.test/api/export/bookings.csv', { headers: { cookie } })
    ).text();
    expect(csv).toContain('no_show');

    /* Relogar persiste tudo; outra conta não enxerga nada. */
    await owner.post('/api/auth/logout');
    expect((await owner.get('/api/bootstrap')).status).toBe(401);
    expect(
      (
        await owner.post('/api/auth/login', {
          email: 'journey@example.com',
          password: 'senha-forte-123',
        })
      ).status,
    ).toBe(200);
    expect((await agenda()).length).toBe(2);
    const stranger = await registerClient(h, 'stranger@example.com');
    expect(
      (await stranger.get<{ bookings: Booking[] }>('/api/bookings?from=2026-12-01&to=2026-12-31'))
        .body.bookings,
    ).toHaveLength(0);
    expect((await stranger.get(`/api/conversations/${list[0]?.id}`)).status).toBe(404);
    expect(
      (await stranger.post(`/api/billing/invoices/${receipt?.id}/cancel`)).status,
    ).toBeGreaterThanOrEqual(400);
    expect(
      (
        await stranger.post(`/api/bookings/${second.id}/reschedule`, {
          date: '2026-12-20',
          start: '10:00',
        })
      ).status,
    ).toBe(404);
  });
});

async function cookieOf(client: Client): Promise<string> {
  return (client as unknown as { cookie: string }).cookie;
}
