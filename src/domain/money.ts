import type { Lang } from './languages';

const LOCALES: Record<Lang, string> = { en: 'en-GB', pt: 'pt-BR', es: 'es-ES' };

/** Reais com `R$`, sem centavos quando redondo ("R$ 180" ou "R$ 180,50"). */
export function formatBrl(cents: number, lang: Lang): string {
  const whole = cents % 100 === 0;
  const number = new Intl.NumberFormat(LOCALES[lang], {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
    useGrouping: 'always',
  }).format(cents / 100);
  return `R$ ${number}`;
}
