export const PLANS = [
  { id: 'studio', cents: 89_000, people: 2 },
  { id: 'team', cents: 169_000, people: 8 },
] as const;

export type PlanId = (typeof PLANS)[number]['id'];
/** `card`: uma cobrança só, parcelada no cartão. As demais dividem o total em cobranças separadas. */
export type PayMode = 'full' | 'card' | 'installments' | 'half' | 'partial';

export const MIN_PART_CENTS = 5_000;
export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 12;

export type SplitError = 'invalid_installments' | 'invalid_partial';

export interface SplitOptions {
  installments?: number;
  partialCents?: number;
}

/** Divide `total` em `n` partes inteiras que sempre somam o total (a sobra vai para as primeiras). */
function divide(total: number, n: number): number[] {
  const base = Math.floor(total / n);
  const remainder = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

/** Parcelas de um plano: à vista, 2–12x, metade agora ou uma parte agora e o resto depois. */
export function splitPayment(
  total: number,
  mode: PayMode,
  options: SplitOptions = {},
): number[] | { error: SplitError } {
  if (mode === 'full') return [total];
  if (mode === 'half') return divide(total, 2);
  if (mode === 'installments' || mode === 'card') {
    const n = options.installments;
    const valid =
      Number.isInteger(n) && (n as number) >= MIN_INSTALLMENTS && (n as number) <= MAX_INSTALLMENTS;
    if (!valid) return { error: 'invalid_installments' };
    return mode === 'card' ? [total] : divide(total, n as number);
  }
  const part = options.partialCents;
  const valid =
    Number.isInteger(part) && (part as number) >= MIN_PART_CENTS && (part as number) < total;
  return valid ? [part as number, total - (part as number)] : { error: 'invalid_partial' };
}
