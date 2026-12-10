export const LANGS = ['en', 'pt', 'es'] as const;
export type Lang = (typeof LANGS)[number];
export type Localized = Record<Lang, string>;

export const isLang = (value: unknown): value is Lang => LANGS.includes(value as Lang);

export const LANGUAGE_NAMES: Record<Lang, string> = {
  en: 'English',
  pt: 'Brazilian Portuguese',
  es: 'Spanish',
};

const STOPWORDS: Record<Lang, string[]> = {
  en: [
    'the',
    'is',
    'are',
    'you',
    'we',
    'do',
    'does',
    'can',
    'how',
    'what',
    'where',
    'when',
    'for',
    'and',
    'with',
    'hi',
    'hello',
    'please',
    'thanks',
    'my',
    'your',
    'there',
    'have',
    'would',
    'like',
    'much',
  ],
  pt: [
    'o',
    'a',
    'os',
    'as',
    'um',
    'uma',
    'de',
    'do',
    'da',
    'que',
    'para',
    'por',
    'com',
    'em',
    'tem',
    'voces',
    'quanto',
    'qual',
    'onde',
    'quando',
    'oi',
    'ola',
    'obrigado',
    'obrigada',
    'nao',
    'sim',
    'eu',
    'minha',
    'meu',
    'posso',
    'dia',
    'aula',
  ],
  es: [
    'el',
    'la',
    'los',
    'las',
    'un',
    'una',
    'de',
    'del',
    'que',
    'para',
    'por',
    'con',
    'en',
    'hay',
    'ustedes',
    'cuanto',
    'cual',
    'donde',
    'cuando',
    'hola',
    'gracias',
    'no',
    'si',
    'yo',
    'mi',
    'puedo',
    'clase',
    'dia',
    'quiero',
    'cuesta',
    'tienen',
  ],
};

const strip = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Idioma provável de um texto curto; sem sinal suficiente devolve `fallback`. */
export function detectLanguage(text: string, fallback: Lang): Lang {
  const scores: Record<Lang, number> = { en: 0, pt: 0, es: 0 };
  if (/[¿¡ñ]/i.test(text)) scores.es += 3;
  if (/[ãõç]/i.test(text)) scores.pt += 3;
  const words = strip(text).match(/[a-z]+/g) ?? [];
  for (const lang of LANGS) {
    const known = new Set(STOPWORDS[lang]);
    scores[lang] += words.filter((w) => known.has(w)).length;
  }
  const ranked = LANGS.map((lang) => ({ lang, score: scores[lang] })).sort(
    (a, b) => b.score - a.score,
  );
  const [best, second] = ranked;
  if (!best || !second || best.score === 0 || best.score === second.score) return fallback;
  return best.lang;
}
