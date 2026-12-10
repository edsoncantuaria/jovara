import { renderAnswer, type AnswerItem } from '../domain/answer-match';
import { BOT_TEXTS, type ServicePrice } from '../domain/bot-texts';
import { decide, type Decision, type EngineContext, type Offer } from '../domain/engine';
import { invents } from '../domain/guardrail';
import type { Lang } from '../domain/languages';
import type { Business } from '../data/businesses';
import { listAnswers, listServices } from '../data/catalog';
import { recordUsage } from '../data/usage';
import type { Deps } from '../deps';
import { nextOfferFor } from './booking';

export interface ReplyContext {
  engine: EngineContext;
  answers: AnswerItem[];
  services: ServicePrice[];
}

/** Monta o contexto do motor de regras a partir do que o negócio aprovou. */
export function buildContext(
  deps: Deps,
  business: Business,
  lang: Lang,
  pendingOffer: Offer | null,
): ReplyContext {
  const answers = listAnswers(deps.db, business.id);
  const services = listServices(deps.db, business.id).filter((s) => s.active);
  const prices: ServicePrice[] = services.map((s) => ({ name: s.name, priceCents: s.priceCents }));
  const engine: EngineContext = {
    lang,
    assistantName: business.assistantName,
    businessName: business.name,
    tone: business.assistantTone,
    answers,
    services: prices,
    pendingOffer,
    nextOffer: () => {
      const next = nextOfferFor(deps, business);
      return next
        ? {
            offer: { date: next.date, serviceId: next.service.id, hours: next.hours, people: 1 },
            serviceName: next.service.name,
          }
        : null;
    },
  };
  return { engine, answers, services: prices };
}

/** Pergunta aberta: o modelo só vê as respostas aprovadas e não pode citar valor que elas não tragam. */
async function askModel(
  deps: Deps,
  business: Business,
  question: string,
  ctx: ReplyContext,
): Promise<Decision> {
  const { lang } = ctx.engine;
  const noAnswer: Decision = {
    kind: 'handoff',
    reason: 'no-answer',
    text: BOT_TEXTS.fallback[lang],
  };
  if (!deps.ai.available) return noAnswer;
  const approved = ctx.answers
    .map((item) => renderAnswer(item, lang, ctx.services))
    .filter(Boolean);
  const result = await deps.ai.answer({
    question,
    lang,
    assistantName: business.assistantName,
    businessName: business.name,
    approvedAnswers: approved,
  });
  if (!result) return noAnswer;
  recordUsage(deps.db, business.id, 'open', result.usage, deps.clock.now());
  const approvedCents = ctx.services.map((s) => s.priceCents);
  if (invents(result.value, approved, approvedCents))
    return { kind: 'handoff', reason: 'price', text: BOT_TEXTS.noPrice[lang] };
  return { kind: 'reply', text: result.value, source: 'ai' };
}

export async function decideReply(
  deps: Deps,
  business: Business,
  text: string,
  lang: Lang,
  pendingOffer: Offer | null,
): Promise<Decision> {
  const ctx = buildContext(deps, business, lang, pendingOffer);
  const decision = decide(text, ctx.engine);
  return decision.kind === 'open-question' ? askModel(deps, business, text, ctx) : decision;
}
