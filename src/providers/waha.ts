import { z } from 'zod';
import { hmacSha512Hex, timingSafeEqual } from '../lib/crypto';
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
 * WAHA (devlikeapro/waha), conexão não oficial via WhatsApp Web. Entrada: webhook do evento `message`.
 * Saída: `POST /api/sendText`. Formato: https://waha.devlike.pro/docs/how-to/events/
 */
const messageEvent = z.object({
  event: z.literal('message'),
  payload: z.object({
    id: z.string().min(1),
    timestamp: z.number().optional(),
    from: z.string(),
    fromMe: z.boolean().optional(),
    body: z.string().nullish(),
    _data: z
      .object({ pushName: z.string().optional(), notifyName: z.string().optional() })
      .passthrough()
      .optional(),
  }),
});

const ackEvent = z.object({
  event: z.literal('message.ack'),
  payload: z.object({ id: z.string().min(1), ack: z.number(), fromMe: z.boolean().optional() }),
});

const sentId = z.object({
  id: z.union([z.string(), z.object({ _serialized: z.string() })]),
});

/** Níveis de `ack` do WAHA: -1 erro, 1 servidor, 2 aparelho, 3 lida, 4 ouvida. */
export function parseWahaAck(payload: unknown): StatusUpdate[] {
  const parsed = ackEvent.safeParse(payload);
  if (!parsed.success) return [];
  const { id, ack } = parsed.data.payload;
  if (ack === -1) return [{ externalId: id, status: 'failed' }];
  if (ack === 2) return [{ externalId: id, status: 'delivered' }];
  return ack >= 3 ? [{ externalId: id, status: 'read' }] : [];
}

/** `X-Webhook-Hmac`: HMAC-SHA512 (hex) do corpo cru com a chave configurada no WAHA. */
export const verifyWahaSignature = (
  key: string,
  rawBody: string,
  header: string | undefined,
): boolean => Boolean(header) && timingSafeEqual(header ?? '', hmacSha512Hex(key, rawBody));

/** Conversa direta: `@c.us` (telefone) ou `@lid` (ID oculto). Grupos, status e canais ficam de fora. */
const DIRECT_CHAT = /^(\d+)@(c\.us|lid)$/;

export function parseWahaMessage(payload: unknown): InboundMessage[] {
  const parsed = messageEvent.safeParse(payload);
  if (!parsed.success) return [];
  const { id, from, fromMe, body, timestamp, _data } = parsed.data.payload;
  const chat = DIRECT_CHAT.exec(from);
  const text = body?.trim() ?? '';
  if (fromMe || !chat?.[1] || !text) return [];
  return [
    {
      phone: chat[1],
      waId: from,
      name: _data?.pushName ?? _data?.notifyName ?? '',
      text,
      externalId: id,
      sentAt: sentAtMs(timestamp),
    },
  ];
}

export const wahaChatId = (to: Recipient): string => to.waId || `${to.phone}@c.us`;

async function sendText({ config }: Connection, to: Recipient, text: string): Promise<Delivery> {
  const { url, apiKey, session } = config.waha;
  if (!url) return { state: 'not_configured' };
  try {
    const response = await fetch(`${url}/api/sendText`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(apiKey ? { 'x-api-key': apiKey } : {}) },
      body: JSON.stringify({ session, chatId: wahaChatId(to), text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) return { state: 'failed' };
    const body = sentId.safeParse(await response.json().catch(() => null));
    if (!body.success) return { state: 'sent' };
    const { id } = body.data;
    return { state: 'sent', externalId: typeof id === 'string' ? id : id._serialized };
  } catch {
    return { state: 'failed' };
  }
}

export const waha: WhatsappProvider = {
  id: 'waha',
  enforces24hWindow: false,
  isConfigured: ({ config }) => Boolean(config.waha.url),
  parseInbound: parseWahaMessage,
  parseStatuses: parseWahaAck,
  sendText,
};
