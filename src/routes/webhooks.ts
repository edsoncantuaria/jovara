import { Hono } from 'hono';
import { fetchPayment, verifyWebhookSignature } from '../billing/mercadopago';
import { findBusinessByWebhookKey } from '../data/businesses';
import { applyReceipt } from '../data/messages';
import type { Deps } from '../deps';
import { providerFor } from '../providers';
import { answerMetaChallenge, verifyMetaSignature } from '../providers/meta';
import { verifyWahaSignature } from '../providers/waha';
import { applyPayment } from '../services/billing';
import { businessForMeta, handleInbound } from '../services/inbound';
import { fail } from './http';

/** Entrada de mensagens (WAHA, Meta) e confirmação de pagamento: nunca usam a sessão do painel. */
export function webhookRoutes(deps: Deps): Hono {
  const app = new Hono();

  app.post('/waha/:key', async (c) => {
    const business = findBusinessByWebhookKey(deps.db, c.req.param('key'));
    if (!business || business.provider !== 'waha') return fail(c, 404, 'not_found');
    const { hmacKey } = deps.config.waha;
    if (!hmacKey) {
      console.error('waha webhook refused: WAHA_HMAC_KEY is not set');
      return fail(c, 503, 'not_configured');
    }
    const raw = await c.req.text();
    if (!verifyWahaSignature(hmacKey, raw, c.req.header('x-webhook-hmac')))
      return fail(c, 401, 'invalid_signature');
    const payload = safeJson(raw);
    for (const receipt of providerFor('waha').parseStatuses(payload))
      applyReceipt(deps.db, business.id, receipt.externalId, receipt.status, deps.clock.now());
    const messages = providerFor('waha').parseInbound(payload);
    for (const message of messages) await handleInbound(deps, business, message);
    return c.json({ ok: true, received: messages.length });
  });

  app.get('/meta', (c) => {
    const challenge = answerMetaChallenge(deps.config, (name) => c.req.query(name));
    return challenge === null ? fail(c, 403, 'forbidden') : c.text(challenge);
  });

  app.post('/meta', async (c) => {
    const raw = await c.req.text();
    if (!verifyMetaSignature(deps.config.meta.appSecret, raw, c.req.header('x-hub-signature-256')))
      return fail(c, 401, 'invalid_signature');
    const payload = safeJson(raw);
    for (const receipt of providerFor('meta').parseStatuses(payload)) {
      const business = businessForMeta(deps, receipt);
      if (business)
        applyReceipt(deps.db, business.id, receipt.externalId, receipt.status, deps.clock.now());
    }
    const messages = providerFor('meta').parseInbound(payload);
    for (const message of messages) {
      const business = businessForMeta(deps, message);
      if (business) await handleInbound(deps, business, message);
    }
    return c.json({ ok: true, received: messages.length });
  });

  app.post('/mercadopago', async (c) => {
    const { webhookSecret, accessToken } = deps.config.mercadopago;
    if (!webhookSecret || !accessToken) return fail(c, 503, 'not_configured');
    const payload = (await c.req.json().catch(() => null)) as {
      type?: string;
      data?: { id?: string | number };
    } | null;
    const dataId = String(c.req.query('data.id') ?? payload?.data?.id ?? '');
    const signature = c.req.header('x-signature') ?? null;
    const valid =
      Boolean(dataId) &&
      verifyWebhookSignature(webhookSecret, {
        signature,
        requestId: c.req.header('x-request-id') ?? null,
        dataId,
      });
    if (!valid) return fail(c, 401, 'invalid_signature');
    if ((payload?.type ?? c.req.query('type')) !== 'payment')
      return c.json({ ok: true, ignored: true });
    const payment = await fetchPayment(deps.config, dataId);
    if (!payment) return fail(c, 502, 'payment_not_found');
    return c.json({ ok: true, result: applyPayment(deps, payment) });
  });

  return app;
}

const safeJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};
