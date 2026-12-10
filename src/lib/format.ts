import type { Lang } from '../domain/languages';

const LOCALES: Record<Lang, string> = { en: 'en-GB', pt: 'pt-BR', es: 'es-ES' };

export const longDate = (isoDate: string, lang: Lang): string =>
  new Intl.DateTimeFormat(LOCALES[lang], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T12:00:00Z`));

/** Primeiro nome para tratar o cliente, sem quebrar nome composto vazio. */
export const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[0] ?? fullName;
