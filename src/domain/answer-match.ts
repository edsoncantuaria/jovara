import { LANGS, type Lang, type Localized } from './languages';
import { pricesText, type ServicePrice } from './bot-texts';

export interface AnswerItem {
  id: string;
  topic: string;
  keywords: string;
  q: Localized;
  a: Localized;
}

export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Assuntos que o produto já sabe reconhecer nos três idiomas. */
const TOPIC_PATTERNS: Record<string, RegExp> = {
  price: /price|cost|how much|preco|quanto|valor|precio|cuanto|cuesta/,
  hours: /opening hours|open|horario de funcionamento|abre|abren|funciona|horario/,
  location: /where|address|onde|endereco|donde|direccion/,
  children: /child|kid|crianca|nino/,
  pickup: /pick ?up|ready|retir|pronta|recoj|recoger/,
  language: /english|spanish|ingles|espanhol|espanol|idioma/,
  payment: /\bpay|card|cash|pagar|cartao|tarjeta|pix/,
  voucher: /voucher|gift|vale|regalo|presente/,
};

export const TOPICS = Object.keys(TOPIC_PATTERNS);

const SHORT_WORDS = new Set(['a', 'o', 'de', 'do', 'da', 'em', 'no', 'na', 'se']);
const tokens = (text: string): string[] =>
  (normalize(text).match(/[a-z0-9]+/g) ?? []).filter((w) => w.length >= 5 && !SHORT_WORDS.has(w));

const MIN_SCORE = 3;

function score(message: string, item: AnswerItem): number {
  let total = 0;
  const pattern = TOPIC_PATTERNS[item.topic];
  if (pattern?.test(message)) total += 3;
  const keywords = item.keywords
    .split(',')
    .map((k) => normalize(k).trim())
    .filter(Boolean);
  total += keywords.filter((k) => message.includes(k)).length * 3;
  const words = new Set(tokens(message));
  const own = new Set(LANGS.flatMap((l) => tokens(item.q[l])));
  total += [...own].filter((w) => words.has(w)).length;
  return total;
}

/** A resposta aprovada que melhor cobre a mensagem, ou nada. Preço só sai de resposta salva. */
export function matchAnswer(text: string, items: AnswerItem[], lang: Lang): AnswerItem | null {
  const message = normalize(text);
  const best = items
    .filter((item) => item.a[lang].trim())
    .map((item) => ({ item, points: score(message, item) }))
    .sort((a, b) => b.points - a.points)[0];
  return best && best.points >= MIN_SCORE ? best.item : null;
}

export const renderAnswer = (item: AnswerItem, lang: Lang, services: ServicePrice[]): string =>
  (item.a[lang] || item.a.en).replace('{prices}', pricesText(services, lang));
