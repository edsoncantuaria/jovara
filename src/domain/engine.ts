import { matchAnswer, normalize, renderAnswer, type AnswerItem } from './answer-match';
import { BOT_TEXTS, fill, greeting, type ServicePrice, type Tone } from './bot-texts';
import type { Lang, Localized } from './languages';
import { longDate } from '../lib/format';

export type HandoffReason = 'price' | 'refund' | 'no-answer' | 'person';

export interface Offer {
  date: string;
  serviceId: string;
  hours: string[];
  people: number;
}

export interface OfferChoice {
  offer: Offer;
  serviceName: Localized;
}

export interface EngineContext {
  lang: Lang;
  assistantName: string;
  businessName: string;
  tone: Tone;
  answers: AnswerItem[];
  services: ServicePrice[];
  pendingOffer: Offer | null;
  nextOffer: () => OfferChoice | null;
}

export type Decision =
  | { kind: 'reply'; text: string; source: 'menu' | 'faq' | 'schedule' | 'ai'; offer?: Offer }
  | { kind: 'handoff'; reason: HandoffReason; text: string }
  | { kind: 'choose-time'; start: string }
  | { kind: 'open-question' };

const GREETING = /^(hi|hello|hey|hola|oi|ola|bom dia|boa tarde|buenos dias|buenas tardes)\b/;
const REFUND =
  /refund|reembols|devolv|devuelv|dinheiro de volta|money back|complain|reclam|queja|cancel/;
const GROUP = /group|grupo|discount|desconto|descuento|wedding|casamento|boda|evento|event\b/;
const HUMAN = /human|person|someone|atendente|pessoa|humano|persona|alguien/;

/** Horário citado pelo cliente que bate com um dos horários oferecidos ("14:00", "14h", "às 14"). */
function chosenStart(text: string, offer: Offer): string | null {
  const match = /(?:^|\D)(\d{1,2})\s*(?:[:h.]\s*(\d{2}))?\s*(?:h|hs|hrs)?(?:\D|$)/.exec(text);
  if (!match?.[1]) return null;
  const candidate = `${match[1].padStart(2, '0')}:${match[2] ?? '00'}`;
  return offer.hours.includes(candidate) ? candidate : null;
}

export function decide(rawText: string, ctx: EngineContext): Decision {
  const text = normalize(rawText.trim());
  const handoff = (
    reason: HandoffReason,
    key: 'person' | 'noPrice' | 'rule' | 'fallback',
  ): Decision => ({
    kind: 'handoff',
    reason,
    text: BOT_TEXTS[key][ctx.lang],
  });

  if (text === '1') return { kind: 'reply', text: BOT_TEXTS.ask[ctx.lang], source: 'menu' };
  if (text === '3') return handoff('person', 'person');
  if (text === '2') return timesReply(ctx);
  if (ctx.pendingOffer) {
    const start = chosenStart(text, ctx.pendingOffer);
    if (start) return { kind: 'choose-time', start };
  }
  if (GREETING.test(text) && text.length < 24) {
    const greet = greeting(ctx.lang, ctx.tone, ctx.assistantName, ctx.businessName);
    return { kind: 'reply', text: greet, source: 'menu' };
  }
  if (REFUND.test(text)) return handoff('refund', 'rule');
  if (GROUP.test(text)) return handoff('price', 'noPrice');
  if (HUMAN.test(text) && text.length < 40) return handoff('person', 'person');
  const answer = matchAnswer(rawText, ctx.answers, ctx.lang);
  if (answer)
    return { kind: 'reply', text: renderAnswer(answer, ctx.lang, ctx.services), source: 'faq' };
  return { kind: 'open-question' };
}

function timesReply(ctx: EngineContext): Decision {
  const choice = ctx.nextOffer();
  if (!choice) return { kind: 'handoff', reason: 'no-answer', text: BOT_TEXTS.noTimes[ctx.lang] };
  const text = fill(BOT_TEXTS.chooseTime[ctx.lang], {
    service: choice.serviceName[ctx.lang],
    date: longDate(choice.offer.date, ctx.lang),
    hours: choice.offer.hours.join(', '),
  });
  return { kind: 'reply', text, source: 'schedule', offer: choice.offer };
}
