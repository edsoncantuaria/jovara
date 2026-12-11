import { Hono } from 'hono';
import { z } from 'zod';
import type { AiClient } from '../ai/types';
import { findDemoBusiness } from '../data/businesses';
import { BOT_TEXTS, greeting } from '../domain/bot-texts';
import { isLang, LANGS, type Lang } from '../domain/languages';
import type { Offer } from '../domain/engine';
import type { Deps } from '../deps';
import { allowAttempt } from '../lib/rate-limit';
import { addDays, localParts, MINUTE } from '../lib/time';
import { decideReply } from '../services/reply';
import { buildReport } from '../services/reports';
import { fail, readBody, clientIp, type AppEnv } from './http';

const PERIODS = [7, 10, 30] as const;
const DEMO_RULE = { limit: 40, windowMs: 10 * MINUTE };

const askInput = z.object({
  text: z.string().trim().min(1).max(300),
  lang: z.string().refine(isLang),
  offer: z
    .object({
      date: z.string(),
      serviceId: z.string(),
      hours: z.array(z.string()).max(6),
      people: z.number().int().min(1).max(30),
    })
    .nullish(),
});

const NO_AI: AiClient = { available: false, translate: async () => null, answer: async () => null };

export interface Assumption {
  openPer100: number;
  translationsPer100: number;
  openTokens: [number, number];
  translateTokens: [number, number];
  usdPerMillion: [number, number];
  usdPer100: number;
}

/** Premissa de custo mostrada ao lado do gasto medido: é suposição, não medição. */
export function costAssumption(deps: Deps): Assumption {
  const { usdPerMillionIn, usdPerMillionOut } = deps.config.ai;
  const open: [number, number] = [2000, 200];
  const translate: [number, number] = [600, 200];
  const perCall = ([i, o]: [number, number]) => (i * usdPerMillionIn + o * usdPerMillionOut) / 1e6;
  return {
    openPer100: 40,
    translationsPer100: 20,
    openTokens: open,
    translateTokens: translate,
    usdPerMillion: [usdPerMillionIn, usdPerMillionOut],
    usdPer100: 40 * perCall(open) + 20 * perCall(translate),
  };
}

export function reportRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/reports', (c) => {
    const days = Number(c.req.query('days') ?? 10);
    if (!PERIODS.includes(days as (typeof PERIODS)[number])) return fail(c, 400, 'invalid_period');
    const business = c.get('business');
    const today = localParts(deps.clock.now(), business.timezone).date;
    const from = addDays(today, -(days - 1));
    return c.json({
      current: buildReport(deps, business, from, today),
      previous: buildReport(deps, business, addDays(from, -days), addDays(from, -1)),
      assumption: costAssumption(deps),
    });
  });

  /** Textos fixos do menu, por idioma, para a tela de fluxo mostrar exatamente o que o cliente recebe. */
  app.get('/bot-texts', (c) => {
    const business = c.get('business');
    const tone = business.assistantTone as Parameters<typeof greeting>[1];
    return c.json({
      texts: Object.fromEntries(
        LANGS.map((lang) => [
          lang,
          {
            welcome: greeting(lang, tone, business.assistantName, business.name),
            person: BOT_TEXTS.person[lang],
            fallback: BOT_TEXTS.fallback[lang],
          },
        ]),
      ),
    });
  });

  app.post('/test-chat', async (c) => {
    const body = await readBody(c, askInput);
    if ('response' in body) return body.response;
    return c.json(
      await rehearse(
        deps,
        c.get('business'),
        body.data.text,
        body.data.lang as Lang,
        (body.data.offer ?? null) as Offer | null,
      ),
    );
  });

  return app;
}

async function rehearse(
  deps: Deps,
  business: Parameters<typeof decideReply>[1],
  text: string,
  lang: Lang,
  offer: Offer | null,
) {
  const decision = await decideReply(deps, business, text, lang, offer);
  if (decision.kind === 'reply')
    return {
      text: decision.text,
      source: decision.source,
      handoff: null,
      offer: decision.offer ?? null,
    };
  if (decision.kind === 'handoff')
    return { text: decision.text, source: 'handoff', handoff: decision.reason, offer: null };
  return { text: '', source: 'handoff', handoff: 'no-answer', offer: null };
}

/** Pergunta pública da landing: só regras e respostas aprovadas do negócio de demonstração, sem modelo (sem custo). */
export function demoRoutes(deps: Deps): Hono {
  const app = new Hono();
  app.post('/ask', async (c) => {
    if (
      !allowAttempt(
        deps.db,
        `demo:${clientIp(c, deps.config.trustProxy)}`,
        DEMO_RULE,
        deps.clock.now(),
      )
    )
      return fail(c, 429, 'rate_limited');
    const body = await readBody(c, askInput);
    if ('response' in body) return body.response;
    const demo = findDemoBusiness(deps.db);
    if (!demo) return fail(c, 404, 'demo_unavailable');
    const result = await rehearse(
      { ...deps, ai: NO_AI },
      demo,
      body.data.text,
      body.data.lang as Lang,
      null,
    );
    return c.json({ text: result.text, source: result.source, handoff: result.handoff });
  });
  return app;
}
