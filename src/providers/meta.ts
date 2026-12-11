import { z } from 'zod';
import type { Config } from '../config';
import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto';
import {
  SEND_TIMEOUT_MS,
  sentAtMs,
  type Connection,
  type Delivery,
  type InboundMessage,
  type Recipient,
  type StatusUpdate,
  type WhatsappProvider,
} from './types';

/**
 * WhatsApp Cloud API oficial da Meta. Formatos:
 * https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components
 * https://developers.facebook.com/docs/whatsapp/cloud-api/messages/text-messages
 */
const webhook = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }),
            contacts: z
              .array(
                z.object({
                  wa_id: z.string().optional(),
                  profile: z.object({ name: z.string().optional() }).optional(),
                }),
              )
              .optional(),
            messages: z
              .array(
                z.object({
                  id: z.string(),
                  timestamp: z.string().optional(),
                  from: z.string().optional(),
                  type: z.string(),
                  text: z.object({ body: z.string() }).optional(),
                }),
              )
              .optional(),
            statuses: z.array(z.object({ id: z.string(), status: z.string() })).optional(),
          }),
        }),
      ),
    }),
  ),
});

const sent = z.object({ messages: z.array(z.object({ id: z.string() })).min(1) });

/** Só `messages[]` de texto; os recibos (`statuses[]`) saem por `parseMetaStatuses`. */
export function parseMetaWebhook(payload: unknown): InboundMessage[] {
  const parsed = webhook.safeParse(payload);
  if (!parsed.success) return [];
  const out: InboundMessage[] = [];
  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue;
      const { metadata, contacts = [], messages = [] } = change.value;
      for (const m of messages) {
        const text = m.type === 'text' ? m.text?.body.trim() : '';
        if (!text || !m.from) continue;
        const contact = contacts.find((c) => c.wa_id === m.from);
        out.push({
          phone: m.from,
          waId: '',
          name: contact?.profile?.name ?? '',
          text,
          externalId: m.id,
          sentAt: sentAtMs(m.timestamp),
          phoneNumberId: metadata.phone_number_id,
        });
      }
    }
  }
  return out;
}

/** Recibos `delivered`, `read` e `failed`; `sent` já é o estado gravado no envio. */
export function parseMetaStatuses(payload: unknown): StatusUpdate[] {
  const parsed = webhook.safeParse(payload);
  if (!parsed.success) return [];
  return parsed.data.entry.flatMap((entry) =>
    entry.changes.flatMap(({ value }) =>
      (value.statuses ?? []).flatMap((s) =>
        s.status === 'delivered' || s.status === 'read' || s.status === 'failed'
          ? [{ externalId: s.id, status: s.status, phoneNumberId: value.metadata.phone_number_id }]
          : [],
      ),
    ),
  );
}

/** `X-Hub-Signature-256: sha256=<HMAC-SHA256 do corpo cru com o app secret>`, em tempo constante. */
export function verifyMetaSignature(
  appSecret: string | undefined,
  rawBody: string,
  header: string | undefined,
): boolean {
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  return timingSafeEqual(header.slice('sha256='.length), hmacSha256Hex(appSecret, rawBody));
}

/** GET de verificação: `hub.mode=subscribe` e `hub.verify_token` certo devolvem `hub.challenge`. */
export function answerMetaChallenge(
  config: Config,
  query: (name: string) => string | undefined,
): string | null {
  const token = config.meta.verifyToken;
  const challenge = query('hub.challenge');
  if (!token || query('hub.mode') !== 'subscribe' || !challenge) return null;
  return timingSafeEqual(query('hub.verify_token') ?? '', token) ? challenge : null;
}

async function postMessage(conn: Connection, message: Record<string, unknown>): Promise<Delivery> {
  const { accessToken, apiBase, graphVersion } = conn.config.meta;
  if (!accessToken || !conn.phoneNumberId) return { state: 'not_configured' };
  try {
    const response = await fetch(`${apiBase}/${graphVersion}/${conn.phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        ...message,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) return { state: 'failed' };
    const body = sent.safeParse(await response.json().catch(() => null));
    return { state: 'sent', externalId: body.success ? body.data.messages[0]?.id : undefined };
  } catch {
    return { state: 'failed' };
  }
}

export const meta: WhatsappProvider = {
  id: 'meta',
  enforces24hWindow: true,
  isConfigured: ({ config, phoneNumberId }) =>
    Boolean(
      config.meta.accessToken && config.meta.appSecret && config.meta.verifyToken && phoneNumberId,
    ),
  parseInbound: parseMetaWebhook,
  parseStatuses: parseMetaStatuses,
  sendText: (conn, to: Recipient, text) =>
    postMessage(conn, { to: to.phone, type: 'text', text: { preview_url: false, body: text } }),
  sendTemplate: (conn, to: Recipient, name, language) =>
    postMessage(conn, {
      to: to.phone,
      type: 'template',
      template: { name, language: { code: language } },
    }),
};
