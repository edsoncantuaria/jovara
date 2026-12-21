import { createHmac } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { SMTPServer } from 'smtp-server';
import { createOpenRouterClient } from '../src/ai/openrouter';
import { NO_ANSWER } from '../src/ai/types';
import { createApp } from '../src/app';
import { createClock } from '../src/clock';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/connection';
import { migrate } from '../src/db/migrate';
import { createSmtpMailer } from '../src/mail/mailer';
import { seedDemo } from '../src/seed/demo';

/** Dia fixo das capturas e dos testes: quinta-feira, 10 de dezembro de 2026, 14:30. */
export const FIXED_NOW = '2026-12-10T14:30:00-03:00';
export const DEMO_EMAIL = 'demo@jovara.test';
export const DEMO_PASSWORD = 'demo-jovara-2026';
export const MP_WEBHOOK_SECRET = 'e2e-webhook-secret';
export const WAHA_HMAC_KEY = 'e2e-waha-hmac';

export interface Stack {
  baseUrl: string;
  stubUrl: string;
  stop(): Promise<void>;
}

const readBody = (req: IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });

const json = (res: ServerResponse, body: unknown, status = 200) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

/** Quoted-printable do nodemailer: junta linhas quebradas e decodifica `=3D` para que o link do e-mail fique inteiro. */
const decodeQuotedPrintable = (raw: string): string =>
  raw
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));

/**
 * Dublê local dos serviços externos: Mercado Pago (preferência, consulta e aprovação que dispara o webhook assinado),
 * OpenRouter (tradução e resposta), WAHA (envio) e a caixa de e-mails recebidos pelo SMTP de teste.
 */
function createStub(appUrl: () => string, mails: Array<{ to: string; text: string }>): Server {
  const preferences = new Map<string, number>();
  const payments = new Map<
    string,
    { status: string; external_reference: string; transaction_amount: number }
  >();
  let nextPayment = 9000;
  let nextMessage = 0;

  return createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://stub');
    const body = req.method === 'POST' ? await readBody(req) : '';
    const path = url.pathname;

    if (req.method === 'POST' && path === '/checkout/preferences') {
      const data = JSON.parse(body) as {
        external_reference: string;
        items: Array<{ unit_price: number }>;
      };
      preferences.set(data.external_reference, data.items[0]?.unit_price ?? 0);
      return json(
        res,
        {
          id: `pref-${data.external_reference}`,
          init_point: `http://${req.headers.host}/pay/${data.external_reference}`,
        },
        201,
      );
    }
    if (req.method === 'GET' && path.startsWith('/pay/')) {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(
        '<!doctype html><title>Checkout (test double)</title><h1>Checkout (test double)</h1>',
      );
    }
    if (req.method === 'GET' && path.startsWith('/v1/payments/')) {
      const found = payments.get(decodeURIComponent(path.split('/').pop() ?? ''));
      return found ? json(res, { id: path.split('/').pop(), ...found }) : json(res, {}, 404);
    }
    if (req.method === 'POST' && path === '/__approve') {
      const { ref } = JSON.parse(body) as { ref: string };
      const amount = preferences.get(ref);
      if (amount === undefined) return json(res, { error: 'unknown_reference' }, 404);
      const id = String((nextPayment += 1));
      payments.set(id, { status: 'approved', external_reference: ref, transaction_amount: amount });
      const ts = '1796927000';
      const signature = `ts=${ts},v1=${createHmac('sha256', MP_WEBHOOK_SECRET).update(`id:${id};request-id:e2e;ts:${ts};`).digest('hex')}`;
      const hook = await fetch(`${appUrl()}/api/webhooks/mercadopago?data.id=${id}&type=payment`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-signature': signature,
          'x-request-id': 'e2e',
        },
        body: JSON.stringify({ type: 'payment', data: { id } }),
      });
      return json(res, { status: hook.status });
    }
    if (req.method === 'GET' && path === '/__mail') {
      const to = url.searchParams.get('to') ?? '';
      return json(res, { mails: mails.filter((m) => m.to === to) });
    }
    if (req.method === 'POST' && path === '/chat/completions') {
      const messages = (JSON.parse(body) as { messages: Array<{ content: string }> }).messages;
      const system = messages[0]?.content ?? '';
      if (system.startsWith('Translate each text')) {
        const texts = JSON.parse(messages[1]?.content ?? '[]') as string[];
        const target = /into (\w+)/.exec(system)?.[1] ?? '';
        return json(res, {
          choices: [{ message: { content: JSON.stringify(texts.map((t) => `[${target}] ${t}`)) } }],
          usage: { prompt_tokens: 120, completion_tokens: 40 },
        });
      }
      return json(res, {
        choices: [{ message: { content: NO_ANSWER } }],
        usage: { prompt_tokens: 300, completion_tokens: 5 },
      });
    }
    if (req.method === 'POST' && path === '/api/sendText')
      return json(res, { id: `true_sent_${(nextMessage += 1)}` }, 201);
    return json(res, { error: 'not_found' }, 404);
  });
}

const listen = (server: Server, port: number): Promise<number> =>
  new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () => resolve((server.address() as { port: number }).port)),
  );

/** Sobe o app em porta livre, com banco temporário, relógio fixo e os dublês. `seed` cria a conta de demonstração. */
export async function startStack(options: {
  seed: boolean;
  port?: number;
  stubPort?: number;
}): Promise<Stack> {
  const mails: Array<{ to: string; text: string }> = [];
  let appUrl = '';
  const stub = createStub(() => appUrl, mails);
  const stubPort = await listen(stub, options.stubPort ?? 0);

  const smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    onData(stream, session, callback) {
      const chunks: Buffer[] = [];
      stream.on('data', (chunk: Buffer) => chunks.push(chunk));
      stream.on('end', () => {
        mails.push({
          to: session.envelope.rcptTo[0]?.address ?? '',
          text: decodeQuotedPrintable(Buffer.concat(chunks).toString('utf8')),
        });
        callback();
      });
    },
  });
  const smtpPort = await new Promise<number>((resolve) =>
    smtp.listen(0, '127.0.0.1', () => resolve((smtp.server.address() as { port: number }).port)),
  );

  const port = options.port ?? 0;
  const stubUrl = `http://127.0.0.1:${stubPort}`;
  const config = loadConfig({
    PORT: String(port || 8788),
    DATABASE_FILE: join(mkdtempSync(join(tmpdir(), 'alba-e2e-')), 'alba.sqlite'),
    APP_URL: `http://127.0.0.1:${port || 8788}`,
    ALBA_FIXED_NOW: FIXED_NOW,
    OPENROUTER_API_KEY: 'stub-key',
    OPENROUTER_BASE_URL: stubUrl,
    SMTP_HOST: '127.0.0.1',
    SMTP_PORT: String(smtpPort),
    SMTP_FROM: 'Jovara <no-reply@jovara.test>',
    WAHA_URL: stubUrl,
    WAHA_HMAC_KEY,
    MERCADOPAGO_ACCESS_TOKEN: 'stub-token',
    MERCADOPAGO_WEBHOOK_SECRET: MP_WEBHOOK_SECRET,
    MERCADOPAGO_API_BASE: stubUrl,
  });
  const db = openDatabase(config.databaseFile);
  migrate(db);
  const deps = {
    config,
    db,
    clock: createClock(config),
    ai: createOpenRouterClient(config),
    mailer: createSmtpMailer(config),
  };
  if (options.seed) await seedDemo(deps, { email: DEMO_EMAIL, password: DEMO_PASSWORD });

  const server = serve({ fetch: createApp(deps).fetch, hostname: '127.0.0.1', port });
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  appUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  // O app só conhece o próprio endereço depois de ouvir; a configuração precisa dele para os links dos e-mails.
  (config as { appUrl: string }).appUrl = appUrl;

  return {
    baseUrl: appUrl,
    stubUrl,
    stop: async () => {
      server.close();
      stub.close();
      smtp.close();
    },
  };
}
