import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config';
import { missingSettings } from '../../src/lib/readiness';
import { createSmtpMailer } from '../../src/mail/mailer';
import { Client, harness, harnessWithDemo, registerClient } from '../helpers';

afterEach(() => vi.unstubAllGlobals());

describe('configuration', () => {
  it('treats empty variables as unset, as an env file leaves them', () => {
    const config = loadConfig({ WAHA_URL: '', SMTP_PORT: '', APP_URL: '', COOKIE_SECURE: '' });
    expect(config.waha.url).toBeUndefined();
    expect(config.mail.port).toBe(587);
  });

  it('marks the session cookie secure on https unless told otherwise', () => {
    expect(loadConfig({ APP_URL: 'https://alba.example' }).cookieSecure).toBe(true);
    expect(loadConfig({ APP_URL: 'http://localhost:8788' }).cookieSecure).toBe(false);
  });

  it('needs a sender as well as a host to send mail', () => {
    expect(createSmtpMailer(loadConfig({ SMTP_HOST: 'smtp.example' })).configured).toBe(false);
    const full = loadConfig({ SMTP_HOST: 'smtp.example', SMTP_FROM: 'a@example.com' });
    expect(createSmtpMailer(full).configured).toBe(true);
  });

  it('tells the operator what is missing', () => {
    expect(missingSettings(loadConfig({})).join('\n')).toMatch(/SMTP[\s\S]*WhatsApp[\s\S]*MERCADO/);
  });

  it('takes plan prices from the environment, for the page and the charge', async () => {
    const h = harness({ PLAN_STUDIO_CENTS: '120000' });
    const body = (await new Client(h.app).get<{ plans: unknown[]; example: boolean }>('/api/plans'))
      .body;
    expect(body.plans[0]).toMatchObject({ id: 'studio', cents: 120_000 });
    expect(body.example).toBe(false);
    const seeded = new Client((await harnessWithDemo()).app);
    expect((await seeded.get('/api/plans')).body).toMatchObject({ example: true });
  });
});

describe('client address for rate limits', () => {
  const attempts = async (env: Record<string, string>) => {
    const h = harness(env);
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const reply = await new Client(h.app).send(
        'POST',
        '/api/auth/login',
        { email: 'x@example.com', password: 'wrong-password' },
        { 'x-forwarded-for': `10.0.0.${i}` },
      );
      statuses.push(reply.status);
    }
    return statuses.at(-1);
  };

  it('ignores a forged forwarding header unless a proxy is trusted', async () => {
    expect(await attempts({})).toBe(429);
    expect(await attempts({ TRUST_PROXY: '1' })).toBe(401);
  });
});

describe('card installments and reversals', () => {
  const env = {
    MERCADOPAGO_ACCESS_TOKEN: 'token',
    MERCADOPAGO_WEBHOOK_SECRET: 'secret',
    MERCADOPAGO_API_BASE: 'http://mp.local',
  };

  async function buy(body: Record<string, unknown>, settings: Record<string, string> = env) {
    const preferences: Array<Record<string, unknown>> = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      preferences.push(JSON.parse(String(init.body)));
      return Response.json({ id: 'p', init_point: 'http://mp.local/c' });
    });
    const h = harness(settings);
    const owner = await registerClient(h);
    const reply = await owner.post('/api/billing/purchase', { planId: 'studio', ...body });
    return { h, owner, reply, preferences };
  }

  it('charges the whole plan once, on a credit card in up to the chosen installments', async () => {
    const { owner, reply, preferences } = await buy({ mode: 'card', installments: 10 });
    expect(reply.status).toBe(201);
    expect(preferences[0]).toMatchObject({
      items: [{ unit_price: 890 }],
      payment_methods: { installments: 10, default_installments: 10 },
    });
    const receipts = (await owner.get<{ receipts: unknown[] }>('/api/billing/receipts')).body;
    expect(receipts.receipts[0]).toMatchObject({ installments: 10, parts: [{ seq: 1 }] });
  });

  it.each([1, 13])('refuses %i card installments', async (installments) => {
    expect((await buy({ mode: 'card', installments })).reply.status).toBe(400);
  });

  it('does not charge when the webhook secret is missing', async () => {
    const { reply, preferences } = await buy(
      { mode: 'full' },
      { MERCADOPAGO_ACCESS_TOKEN: 'token' },
    );
    expect(reply.status).toBe(503);
    expect(preferences).toHaveLength(0);
  });
});
