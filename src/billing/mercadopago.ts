import type { Config } from '../config';
import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto';

const TIMEOUT_MS = 10_000;

export interface Preference {
  id: string;
  checkoutUrl: string;
}

export interface MpPayment {
  id: string;
  status: string;
  externalReference: string;
  amountCents: number;
}

/** Sem o segredo do webhook o pagamento seria cobrado e nunca confirmado: os dois são exigidos. */
export const isConfigured = (config: Config): boolean =>
  Boolean(config.mercadopago.accessToken && config.mercadopago.webhookSecret);

/** Cobrança parcelada: só cartão de crédito, com até `installments` parcelas. */
const cardOnly = (installments: number) => ({
  installments,
  default_installments: installments,
  excluded_payment_types: ['debit_card', 'ticket', 'bank_transfer', 'atm'].map((id) => ({ id })),
});

/** Cria a preferência do Checkout Pro para uma parcela; `external_reference` é o id da parcela. */
export async function createPreference(
  config: Config,
  input: { partId: string; title: string; amountCents: number; installments: number },
): Promise<Preference | null> {
  const { accessToken, apiBase } = config.mercadopago;
  const response = await fetch(`${apiBase}/checkout/preferences`, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      items: [
        {
          title: input.title,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: input.amountCents / 100,
        },
      ],
      external_reference: input.partId,
      ...(input.installments > 1 ? { payment_methods: cardOnly(input.installments) } : {}),
      notification_url: `${config.appUrl}/api/webhooks/mercadopago`,
      back_urls: {
        success: `${config.appUrl}/plano.html?pagamento=ok`,
        failure: `${config.appUrl}/plano.html?pagamento=falhou`,
        pending: `${config.appUrl}/plano.html?pagamento=pendente`,
      },
      auto_return: 'approved',
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) return null;
  const data = (await response.json().catch(() => null)) as {
    id?: string;
    init_point?: string;
  } | null;
  return data?.id && data.init_point ? { id: data.id, checkoutUrl: data.init_point } : null;
}

/** Relê o pagamento no Mercado Pago: o corpo do webhook nunca é confiado sozinho. */
export async function fetchPayment(config: Config, paymentId: string): Promise<MpPayment | null> {
  const { accessToken, apiBase } = config.mercadopago;
  const response = await fetch(`${apiBase}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!response?.ok) return null;
  const data = (await response.json().catch(() => null)) as {
    id?: number | string;
    status?: string;
    external_reference?: string;
    transaction_amount?: number;
  } | null;
  if (data?.id === undefined || !data.status || !data.external_reference) return null;
  return {
    id: String(data.id),
    status: data.status,
    externalReference: data.external_reference,
    amountCents: Math.round((data.transaction_amount ?? 0) * 100),
  };
}

/** Valida `x-signature` (ts=…,v1=…): HMAC-SHA256 de `id:<data.id>;request-id:<id>;ts:<ts>;`. */
export function verifyWebhookSignature(
  secret: string,
  input: { signature: string | null; requestId: string | null; dataId: string },
): boolean {
  if (!input.signature) return false;
  const parts = Object.fromEntries(
    input.signature.split(',').map((p) => p.trim().split('=') as [string, string]),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${input.dataId.toLowerCase()};request-id:${input.requestId ?? ''};ts:${parts.ts};`;
  return timingSafeEqual(hmacSha256Hex(secret, manifest), parts.v1);
}
