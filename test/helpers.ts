import type { Hono } from 'hono';
import type { AiClient, AiResult, OpenQuestion } from '../src/ai/types';
import { createApp } from '../src/app';
import { createHmac } from 'node:crypto';
import { fixedClock } from '../src/clock';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/connection';
import { migrate } from '../src/db/migrate';
import type { Deps } from '../src/deps';
import type { Lang } from '../src/domain/languages';
import type { Mail, Mailer } from '../src/mail/mailer';
import { seedDemo } from '../src/seed/demo';

export const NOW = '2026-12-10T14:30:00-03:00';
export const DEMO_EMAIL = 'demo@jovara.test';
export const DEMO_PASSWORD = 'demo-jovara-2026';
export const WAHA_HMAC_KEY = 'test-waha-hmac';

/** Entrega um evento do WAHA como o provedor faz: corpo cru assinado com HMAC-SHA512. */
export const wahaPost = (app: Hono, path: string, event: unknown, key = WAHA_HMAC_KEY) => {
  const body = JSON.stringify(event);
  return app.request(`http://jovara.test${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-webhook-hmac': createHmac('sha512', key).update(body).digest('hex'),
    },
    body,
  });
};

const usage = { model: 'test-model', tokensIn: 100, tokensOut: 20, costUsd: 0.000006 };

export class FakeAi implements AiClient {
  available = true;
  translateCalls: Array<{ texts: string[]; to: Lang }> = [];
  answerCalls: OpenQuestion[] = [];
  nextAnswer: string | null = null;

  async translate(texts: string[], to: Lang): Promise<AiResult<string[]> | null> {
    this.translateCalls.push({ texts, to });
    return this.available ? { value: texts.map((t) => `[${to}] ${t}`), usage } : null;
  }

  async answer(input: OpenQuestion): Promise<AiResult<string> | null> {
    this.answerCalls.push(input);
    return this.nextAnswer === null ? null : { value: this.nextAnswer, usage };
  }
}

export class FakeMailer implements Mailer {
  configured = true;
  sent: Mail[] = [];

  async send(mail: Mail): Promise<boolean> {
    this.sent.push(mail);
    return true;
  }
}

export interface Harness {
  app: Hono;
  deps: Deps;
  ai: FakeAi;
  mailer: FakeMailer;
}

export function harness(env: Record<string, string> = {}): Harness {
  const db = openDatabase(':memory:');
  migrate(db);
  const ai = new FakeAi();
  const mailer = new FakeMailer();
  const deps: Deps = {
    config: loadConfig({ APP_URL: 'http://jovara.test', ...env }),
    db,
    clock: fixedClock(NOW),
    ai,
    mailer,
  };
  return { app: createApp(deps, './public'), deps, ai, mailer };
}

export async function harnessWithDemo(env: Record<string, string> = {}): Promise<Harness> {
  const h = harness(env);
  await seedDemo(h.deps, { email: DEMO_EMAIL, password: DEMO_PASSWORD });
  return h;
}

export interface Reply<T = Record<string, unknown>> {
  status: number;
  body: T;
}

/** Cliente HTTP de teste com jar de cookies; fala direto com `app.request`, sem rede. */
export class Client {
  private cookie = '';
  constructor(private readonly app: Hono) {}

  async send<T = Record<string, unknown>>(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Reply<T>> {
    const response = await this.app.request(`http://jovara.test${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie)
      this.cookie = setCookie.includes('Max-Age=0') ? '' : (setCookie.split(';')[0] ?? '');
    const text = await response.text();
    return {
      status: response.status,
      body: (text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : { text }) as T,
    };
  }

  get = <T = Record<string, unknown>>(path: string) => this.send<T>('GET', path);
  post = <T = Record<string, unknown>>(path: string, body: unknown = {}) =>
    this.send<T>('POST', path, body);
  put = <T = Record<string, unknown>>(path: string, body: unknown) =>
    this.send<T>('PUT', path, body);
}

export async function loginDemo(h: Harness): Promise<Client> {
  const client = new Client(h.app);
  const result = await client.post('/api/auth/login', {
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
  if (result.status !== 200) throw new Error(`demo login failed: ${result.status}`);
  return client;
}

export async function registerClient(h: Harness, email = 'owner@example.com'): Promise<Client> {
  const client = new Client(h.app);
  const result = await client.post('/api/auth/register', {
    business: 'Studio Teste',
    name: 'Dona Teste',
    email,
    password: 'senha-forte-123',
  });
  if (result.status !== 201) throw new Error(`register failed: ${result.status}`);
  return client;
}

export const bootstrap = async (client: Client) =>
  (await client.get<Bootstrap>('/api/bootstrap')).body;

export interface Bootstrap {
  business: { demo: boolean; closedWeekday: number | null; provider: string };
  team: Array<{ id: string; name: string; role: string }>;
  services: Array<{
    id: string;
    name: { en: string };
    priceCents: number;
    staffId: string;
    minutes: number;
  }>;
  customers: Array<{ id: string; name: string; phone: string }>;
  today: string;
}
