import type { Config } from '../config';

/** O que ainda falta configurar, em frases para quem opera o servidor. */
export function missingSettings(config: Config): string[] {
  const { mail, waha, meta, mercadopago, ai } = config;
  const checks: Array<[boolean, string]> = [
    [
      !mail.host || !mail.from,
      'SMTP_HOST and SMTP_FROM are not set: password recovery answers 503',
    ],
    [
      !(waha.url && waha.hmacKey) && !(meta.accessToken && meta.appSecret && meta.verifyToken),
      'no WhatsApp provider is fully set (WAHA_URL + WAHA_HMAC_KEY, or the META_* credentials)',
    ],
    [
      !mercadopago.accessToken || !mercadopago.webhookSecret,
      'MERCADOPAGO_ACCESS_TOKEN and MERCADOPAGO_WEBHOOK_SECRET are not set: payments answer 503',
    ],
    [!ai.apiKey, 'OPENROUTER_API_KEY is not set: only approved answers, no translation'],
    [!config.appUrl.startsWith('https://'), 'APP_URL is not https: providers cannot call webhooks'],
  ];
  return checks.filter(([missing]) => missing).map(([, message]) => message);
}
