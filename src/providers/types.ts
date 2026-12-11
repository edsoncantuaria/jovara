import type { Config } from '../config';

export type ProviderId = 'waha' | 'meta';
export interface Delivery {
  state: 'sent' | 'failed' | 'not_configured';
  /** Id da mensagem no provedor, usado para casar os recibos de entrega. */
  externalId?: string;
}

/** Recibo de entrega que o provedor devolve sobre uma mensagem enviada. */
export interface StatusUpdate {
  externalId: string;
  status: 'delivered' | 'read' | 'failed';
  phoneNumberId?: string;
}

/** Mensagem de cliente já normalizada, igual para qualquer provedor. */
export interface InboundMessage {
  /** Identidade estável do cliente (dígitos internacionais ou BSUID). */
  phone: string;
  /** Endereço de resposta no provedor (chatId do WAHA); vazio = usar o telefone. */
  waId: string;
  name: string;
  text: string;
  externalId: string;
  /** Quando o cliente enviou (ms): a janela de 24h conta daqui, não da chegada do webhook. */
  sentAt?: number;
  /** Meta: número que recebeu a mensagem; roteia para o negócio. */
  phoneNumberId?: string;
}

export interface Recipient {
  phone: string;
  waId: string;
}

export interface Connection {
  config: Config;
  phoneNumberId: string;
}

export interface RawRequest {
  body: string;
  header: (name: string) => string | undefined;
}

export interface WhatsappProvider {
  id: ProviderId;
  /** A janela de 24h é regra da própria plataforma (só a Cloud API oficial). */
  enforces24hWindow: boolean;
  isConfigured(conn: Connection): boolean;
  parseInbound(payload: unknown): InboundMessage[];
  parseStatuses(payload: unknown): StatusUpdate[];
  sendText(conn: Connection, to: Recipient, text: string): Promise<Delivery>;
  sendTemplate?(conn: Connection, to: Recipient, name: string, language: string): Promise<Delivery>;
}

/** Timestamp em segundos (WAHA e Meta) para ms; ausente ou inválido fica `undefined`. */
export const sentAtMs = (seconds: number | string | undefined): number | undefined =>
  Number(seconds) * 1000 || undefined;

export const SEND_TIMEOUT_MS = 8_000;
