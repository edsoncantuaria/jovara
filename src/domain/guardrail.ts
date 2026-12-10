const AMOUNT =
  /(?:R\$|US\$|\$|€)\s?(\d[\d.,]*)|(\d[\d.,]*)\s?(?:reais|dollars|euros|pesos|usd|brl)/gi;

/** "180", "180,50", "1.200,50" ou "1,200.50" em centavos. */
function toCents(raw: string): number | null {
  const clean = raw.replace(/[.,]+$/, '');
  const decimal = /^(.*?)[.,](\d{1,2})$/.exec(clean);
  const whole = Number((decimal?.[1] ?? clean).replace(/[.,]/g, ''));
  if (Number.isNaN(whole)) return null;
  return whole * 100 + Number((decimal?.[2] ?? '0').padEnd(2, '0'));
}

/** Todos os valores em dinheiro citados num texto, em centavos. */
export function amountsIn(text: string): number[] {
  return [...text.matchAll(AMOUNT)]
    .map((m) => toCents(m[1] ?? m[2] ?? ''))
    .filter((v): v is number => v !== null);
}

/** Verdadeiro se a resposta do modelo cita um valor que não está nos textos aprovados (nunca inventar preço). */
export function invents(answer: string, approvedTexts: string[], approvedCents: number[]): boolean {
  const allowed = new Set([...approvedCents, ...approvedTexts.flatMap(amountsIn)]);
  return amountsIn(answer).some((cents) => !allowed.has(cents));
}
