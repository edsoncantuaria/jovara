import { z } from 'zod';
import {
  SEND_TIMEOUT_MS,
  sentAtMs,
  type Connection,
  type Delivery,
  type InboundMessage,
  type Recipient,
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
  if (!url) return 'not_configured';
  try {
    const response = await fetch(`${url}/api/sendText`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(apiKey ? { 'x-api-key': apiKey } : {}) },
      body: JSON.stringify({ session, chatId: wahaChatId(to), text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

export const waha: WhatsappProvider = {
  id: 'waha',
  enforces24hWindow: false,
  isConfigured: ({ config }) => Boolean(config.waha.url),
  parseInbound: parseWahaMessage,
  sendText,
};
