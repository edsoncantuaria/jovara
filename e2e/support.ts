import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const DEMO_EMAIL = 'demo@jovara.test';
export const DEMO_PASSWORD = 'demo-jovara-2026';
export const STUB = `http://127.0.0.1:${process.env.E2E_STUB_PORT ?? 4174}`;

/** Entra pela API (a tela de entrada tem teste próprio) e deixa o cookie de sessão no contexto do navegador. */
export async function loginAs(
  page: Page,
  email = DEMO_EMAIL,
  password = DEMO_PASSWORD,
): Promise<void> {
  const response = await page.request.post('/api/auth/login', { data: { email, password } });
  expect(response.ok()).toBeTruthy();
}

let counter = 0;
export const uniqueEmail = (label: string): string =>
  `${label}-${Date.now().toString(36)}-${(counter += 1)}@example.test`;

/** Cria uma conta nova pela API e devolve o e-mail; o cookie fica no contexto. */
export async function registerAccount(
  page: Page,
  label: string,
): Promise<{ email: string; password: string }> {
  const email = uniqueEmail(label);
  const password = 'correct-horse-battery';
  const response = await page.request.post('/api/auth/register', {
    data: { business: `Ateliê ${label}`, name: 'Marta', email, password },
  });
  expect(response.status()).toBe(201);
  return { email, password };
}

export async function lastMailTo(request: APIRequestContext, to: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const { mails } = (await (
      await request.get(`${STUB}/__mail?to=${encodeURIComponent(to)}`)
    ).json()) as { mails: Array<{ text: string }> };
    const last = mails.at(-1);
    if (last) return last.text;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`no mail for ${to}`);
}

/** Mensagem de WhatsApp recebida pelo webhook do WAHA, como o provedor entrega. */
export async function inboundWhatsapp(
  request: APIRequestContext,
  webhookUrl: string,
  input: { phone: string; name: string; text: string; id: string },
): Promise<void> {
  const data = JSON.stringify({
    event: 'message',
    payload: {
      id: input.id,
      timestamp: Math.floor(Date.parse('2026-12-10T14:30:00-03:00') / 1000),
      from: `${input.phone}@c.us`,
      fromMe: false,
      body: input.text,
      _data: { pushName: input.name },
    },
  });
  const response = await request.post(webhookUrl, {
    headers: {
      'content-type': 'application/json',
      'x-webhook-hmac': createHmac('sha512', 'e2e-waha-hmac').update(data).digest('hex'),
    },
    data,
  });
  expect(response.ok()).toBeTruthy();
}
