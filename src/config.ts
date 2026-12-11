import { z } from 'zod';
import { PLANS } from './domain/payment-plan';

const flag = z
  .string()
  .optional()
  .transform((v) => v === '1' || v === 'true');

const planPrice = z.coerce.number().int().min(10_000).optional();

const schema = z.object({
  PORT: z.coerce.number().int().default(8788),
  HOST: z.string().default('127.0.0.1'),
  DATABASE_FILE: z.string().default('data/alba.sqlite'),
  APP_URL: z.string().url().default('http://127.0.0.1:8788'),
  /** Relógio fixo (ISO com fuso) para demonstração e capturas reproduzíveis. */
  ALBA_FIXED_NOW: z.string().optional(),
  COOKIE_SECURE: z.string().optional(),
  /** Ligue atrás de um proxy reverso: o IP do cliente vem dos cabeçalhos dele. */
  TRUST_PROXY: flag,
  PLAN_STUDIO_CENTS: planPrice,
  PLAN_TEAM_CENTS: planPrice,
  OPENROUTER_API_KEY: z.string().optional(),
  OPENROUTER_MODEL: z.string().default('deepseek/deepseek-v4.1-flash-1017'),
  OPENROUTER_FALLBACK_MODEL: z.string().default('inclusionai/ling-3.0-flash'),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_USD_PER_M_IN: z.coerce.number().default(0.02),
  OPENROUTER_USD_PER_M_OUT: z.coerce.number().default(0.2),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_SECURE: flag,
  MAIL_FROM: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  WAHA_URL: z.string().url().optional(),
  WAHA_API_KEY: z.string().optional(),
  WAHA_SESSION: z.string().default('default'),
  WAHA_HMAC_KEY: z.string().optional(),
  META_ACCESS_TOKEN: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  META_VERIFY_TOKEN: z.string().optional(),
  META_GRAPH_VERSION: z.string().default('v27.0'),
  META_API_BASE: z.string().url().default('https://graph.facebook.com'),
  META_TEMPLATE_NAME: z.string().default('resume_conversation'),
  MERCADOPAGO_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  MERCADOPAGO_API_BASE: z.string().url().default('https://api.mercadopago.com'),
});

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  /* `CHAVE=` num arquivo de ambiente significa "não definida". */
  const e = schema.parse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== '')));
  const prices = { studio: e.PLAN_STUDIO_CENTS, team: e.PLAN_TEAM_CENTS };
  return {
    port: e.PORT,
    host: e.HOST,
    databaseFile: e.DATABASE_FILE,
    appUrl: e.APP_URL.replace(/\/$/, ''),
    fixedNow: e.ALBA_FIXED_NOW,
    cookieSecure: e.COOKIE_SECURE
      ? e.COOKIE_SECURE === '1' || e.COOKIE_SECURE === 'true'
      : e.APP_URL.startsWith('https://'),
    trustProxy: e.TRUST_PROXY,
    plans: PLANS.map((plan) => ({ ...plan, cents: prices[plan.id] ?? plan.cents })),
    ai: {
      apiKey: e.OPENROUTER_API_KEY,
      model: e.OPENROUTER_MODEL,
      fallbackModel: e.OPENROUTER_FALLBACK_MODEL,
      baseUrl: e.OPENROUTER_BASE_URL.replace(/\/$/, ''),
      usdPerMillionIn: e.OPENROUTER_USD_PER_M_IN,
      usdPerMillionOut: e.OPENROUTER_USD_PER_M_OUT,
    },
    mail: {
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      user: e.SMTP_USER,
      pass: e.SMTP_PASS,
      secure: e.SMTP_SECURE,
      from: e.SMTP_FROM ?? e.MAIL_FROM,
    },
    waha: {
      url: e.WAHA_URL?.replace(/\/$/, ''),
      apiKey: e.WAHA_API_KEY,
      session: e.WAHA_SESSION,
      hmacKey: e.WAHA_HMAC_KEY,
    },
    meta: {
      accessToken: e.META_ACCESS_TOKEN,
      appSecret: e.META_APP_SECRET,
      verifyToken: e.META_VERIFY_TOKEN,
      graphVersion: e.META_GRAPH_VERSION,
      apiBase: e.META_API_BASE.replace(/\/$/, ''),
      templateName: e.META_TEMPLATE_NAME,
    },
    mercadopago: {
      accessToken: e.MERCADOPAGO_ACCESS_TOKEN,
      webhookSecret: e.MERCADOPAGO_WEBHOOK_SECRET,
      apiBase: e.MERCADOPAGO_API_BASE.replace(/\/$/, ''),
    },
  };
}
