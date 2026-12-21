import { afterEach, describe, expect, it, vi } from 'vitest';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { Client, harness, registerClient, type Harness } from '../helpers';

const SECRET = 'mp-secret';
const env = {
  MERCADOPAGO_ACCESS_TOKEN: 'mp-token',
  MERCADOPAGO_WEBHOOK_SECRET: SECRET,
  MERCADOPAGO_API_BASE: 'http://mp.local',
};

interface Receipt {
  id: string;
  number: number;
  totalCents: number;
  parts: Array<{ id: string; seq: number; amountCents: number; status: string }>;
}

/** Dublê do Mercado Pago: preferência de checkout e consulta de pagamento. */
function stubMercadoPago() {
  const payments = new Map<
    string,
    { status: string; external_reference: string; transaction_amount: number }
  >();
  const preferences: Array<{ external_reference: string; items: Array<{ unit_price: number }> }> =
    [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url.endsWith('/checkout/preferences')) {
      const body = JSON.parse(String(init?.body));
      preferences.push(body);
      return Response.json(
        {
          id: `pref-${body.external_reference}`,
          init_point: `http://mp.local/checkout/${body.external_reference}`,
        },
        { status: 201 },
      );
    }
    const payment = /\/v1\/payments\/(.+)$/.exec(url)?.[1];
    const found = payment ? payments.get(payment) : undefined;
    return found ? Response.json({ id: payment, ...found }) : new Response('{}', { status: 404 });
  });
  return { payments, preferences };
}

const webhook = (h: Harness, paymentId: string, secret = SECRET) => {
  const ts = '1796927000';
  const signature = `ts=${ts},v1=${hmacSha256Hex(secret, `id:${paymentId};request-id:req-1;ts:${ts};`)}`;
  return h.app.request(
    `http://jovara.test/api/webhooks/mercadopago?data.id=${paymentId}&type=payment`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-signature': signature,
        'x-request-id': 'req-1',
      },
      body: JSON.stringify({ type: 'payment', data: { id: paymentId } }),
    },
  );
};

const receipts = async (client: Client) =>
  (await client.get<{ receipts: Receipt[] }>('/api/billing/receipts')).body.receipts;

afterEach(() => vi.unstubAllGlobals());

describe('buying a plan', () => {
  it('splits into 2 to 12 installments and opens the checkout of the first one', async () => {
    const mp = stubMercadoPago();
    const h = harness(env);
    const owner = await registerClient(h);
    const result = await owner.post<{ checkoutUrl: string }>('/api/billing/purchase', {
      planId: 'studio',
      mode: 'installments',
      installments: 3,
    });
    expect(result.status).toBe(201);
    expect(result.body.checkoutUrl).toMatch(/^http:\/\/mp\.local\/checkout\//);
    const [receipt] = await receipts(owner);
    expect(receipt?.parts.map((p) => p.amountCents)).toEqual([29_667, 29_667, 29_666]);
    expect(receipt?.parts.map((p) => p.status)).toEqual(['pending', 'open', 'open']);
    expect(mp.preferences[0]?.items[0]?.unit_price).toBe(296.67);
  });

  it.each([
    ['one installment', { mode: 'installments', installments: 1 }],
    ['thirteen installments', { mode: 'installments', installments: 13 }],
    ['a partial amount equal to the total', { mode: 'partial', partialCents: 89_000 }],
    ['a partial amount below the minimum', { mode: 'partial', partialCents: 100 }],
  ])('refuses %s', async (_label, over) => {
    stubMercadoPago();
    const owner = await registerClient(harness(env));
    const result = await owner.post('/api/billing/purchase', { planId: 'studio', ...over });
    expect(result.status).toBe(400);
  });

  it('pays half now and the rest later, then marks the plan active only when everything is paid', async () => {
    const mp = stubMercadoPago();
    const h = harness(env);
    const owner = await registerClient(h);
    await owner.post('/api/billing/purchase', { planId: 'team', mode: 'half' });
    const [receipt] = await receipts(owner);
    const [first, second] = receipt?.parts ?? [];
    mp.payments.set('900', {
      status: 'approved',
      external_reference: first?.id ?? '',
      transaction_amount: 845,
    });
    expect((await webhook(h, '900')).status).toBe(200);
    expect(
      (await owner.get<{ business: { planStatus: string; plan: string } }>('/api/bootstrap')).body
        .business,
    ).toMatchObject({ planStatus: 'balance_due', plan: 'team' });
    const next = await owner.post<{ checkoutUrl: string }>(`/api/billing/parts/${second?.id}/pay`);
    expect(next.status).toBe(200);
    mp.payments.set('901', {
      status: 'approved',
      external_reference: second?.id ?? '',
      transaction_amount: 845,
    });
    await webhook(h, '901');
    expect(
      (await owner.get<{ business: { planStatus: string } }>('/api/bootstrap')).body.business
        .planStatus,
    ).toBe('active');
    expect((await receipts(owner))[0]?.parts.every((p) => p.status === 'paid')).toBe(true);
    expect((await owner.post(`/api/billing/parts/${second?.id}/pay`)).status).toBe(409);
  });

  it('says so when the payment provider is not configured, without creating a receipt', async () => {
    const owner = await registerClient(harness());
    const result = await owner.post('/api/billing/purchase', { planId: 'studio', mode: 'full' });
    expect(result.status).toBe(503);
    expect(await receipts(owner)).toHaveLength(0);
  });
});

describe('payment webhook', () => {
  async function pending() {
    const mp = stubMercadoPago();
    const h = harness(env);
    const owner = await registerClient(h);
    await owner.post('/api/billing/purchase', { planId: 'studio', mode: 'full' });
    const part = (await receipts(owner))[0]?.parts[0];
    return { mp, h, owner, partId: part?.id ?? '' };
  }

  it('rejects a bad signature and ignores an amount that does not match the part', async () => {
    const { mp, h, owner, partId } = await pending();
    mp.payments.set('1', {
      status: 'approved',
      external_reference: partId,
      transaction_amount: 890,
    });
    expect((await webhook(h, '1', 'wrong-secret')).status).toBe(401);
    mp.payments.set('2', { status: 'approved', external_reference: partId, transaction_amount: 1 });
    expect(await (await webhook(h, '2')).json()).toMatchObject({ result: 'ignored' });
    expect((await receipts(owner))[0]?.parts[0]?.status).toBe('pending');
  });

  it('applies an approved payment once, even if the provider retries the notification', async () => {
    const { mp, h, owner, partId } = await pending();
    mp.payments.set('3', {
      status: 'approved',
      external_reference: partId,
      transaction_amount: 890,
    });
    expect(await (await webhook(h, '3')).json()).toMatchObject({ result: 'applied' });
    expect(await (await webhook(h, '3')).json()).toMatchObject({ result: 'duplicate' });
    expect((await receipts(owner))[0]?.parts[0]?.status).toBe('paid');
  });

  it('reopens the part when the money is refunded or charged back', async () => {
    const { mp, h, owner, partId } = await pending();
    const approved = {
      status: 'approved',
      external_reference: partId,
      transaction_amount: 890,
    };
    mp.payments.set('5', approved);
    await webhook(h, '5');
    mp.payments.set('5', { ...approved, status: 'charged_back' });
    expect(await (await webhook(h, '5')).json()).toMatchObject({ result: 'reverted' });
    expect((await receipts(owner))[0]?.parts[0]?.status).toBe('open');
    expect(
      (await owner.get<{ business: { planStatus: string } }>('/api/bootstrap')).body.business
        .planStatus,
    ).toBe('balance_due');
  });

  it('does not accept a pending payment as paid', async () => {
    const { mp, h, owner, partId } = await pending();
    mp.payments.set('4', {
      status: 'pending',
      external_reference: partId,
      transaction_amount: 890,
    });
    expect(await (await webhook(h, '4')).json()).toMatchObject({ result: 'ignored' });
    expect((await receipts(owner))[0]?.parts[0]?.status).toBe('pending');
  });

  it("never lets one business pay or see another's installments", async () => {
    const { h, partId } = await pending();
    const stranger = await registerClient(h, 'stranger@example.com');
    expect((await stranger.post(`/api/billing/parts/${partId}/pay`)).status).toBe(404);
    expect(await receipts(stranger)).toHaveLength(0);
  });
});

describe('cancelling an open invoice', () => {
  async function installments(parts: number) {
    const mp = stubMercadoPago();
    const h = harness(env);
    const owner = await registerClient(h);
    await owner.post('/api/billing/purchase', {
      planId: 'studio',
      mode: 'installments',
      installments: parts,
    });
    const receipt = (await receipts(owner))[0] as Receipt;
    return { mp, h, owner, receipt };
  }
  const planOf = async (owner: Client) =>
    (await owner.get<{ business: { planStatus: string; plan: string | null } }>('/api/bootstrap'))
      .body.business;

  it('cancels everything when nothing was paid and the plan stays at none', async () => {
    const { owner, receipt } = await installments(3);
    const result = await owner.post(`/api/billing/invoices/${receipt.id}/cancel`);
    expect(result.status).toBe(200);
    expect((await receipts(owner))[0]?.parts.map((p) => p.status)).toEqual([
      'cancelled',
      'cancelled',
      'cancelled',
    ]);
    expect(await planOf(owner)).toMatchObject({ planStatus: 'none', plan: null });
    expect((await owner.post(`/api/billing/invoices/${receipt.id}/cancel`)).status).toBe(409);
  });

  it('keeps the paid part and its receipt, refuses checkout on the cancelled ones', async () => {
    const { mp, h, owner, receipt } = await installments(3);
    const [first, second] = receipt.parts;
    mp.payments.set('700', {
      status: 'approved',
      external_reference: first?.id ?? '',
      transaction_amount: 296.67,
    });
    await webhook(h, '700');
    await owner.post(`/api/billing/invoices/${receipt.id}/cancel`);
    expect((await receipts(owner))[0]?.parts.map((p) => p.status)).toEqual([
      'paid',
      'cancelled',
      'cancelled',
    ]);
    expect(await planOf(owner)).toMatchObject({ planStatus: 'balance_due', plan: 'studio' });
    expect((await owner.post(`/api/billing/parts/${second?.id}/pay`)).body).toMatchObject({
      error: 'part_cancelled',
    });
  });

  it('does not reopen a cancelled part when a late payment arrives', async () => {
    const { mp, h, owner, receipt } = await installments(2);
    const second = receipt.parts[1];
    await owner.post(`/api/billing/invoices/${receipt.id}/cancel`);
    mp.payments.set('701', {
      status: 'approved',
      external_reference: second?.id ?? '',
      transaction_amount: 445,
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await (await webhook(h, '701')).json()).toMatchObject({ result: 'ignored' });
    expect(error).toHaveBeenCalledWith(expect.stringContaining('refund it'));
    error.mockRestore();
    expect((await receipts(owner))[0]?.parts[1]?.status).toBe('cancelled');
    expect(await planOf(owner)).toMatchObject({ planStatus: 'none' });
  });

  it("never cancels another account's invoice", async () => {
    const { h, receipt } = await installments(2);
    const stranger = await registerClient(h, 'stranger@example.com');
    expect((await stranger.post(`/api/billing/invoices/${receipt.id}/cancel`)).status).toBe(404);
  });
});
