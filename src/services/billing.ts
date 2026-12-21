import { z } from 'zod';
import { createPreference, isConfigured, type MpPayment } from '../billing/mercadopago';
import {
  cancelUnpaidParts,
  findInvoice,
  findPart,
  findPartForWebhook,
  insertInvoice,
  listInvoices,
  markPartPaid,
  paidInvoiceSummary,
  paymentKnown,
  reopenPart,
  setPartCheckout,
  unpaidPartsOf,
  type Invoice,
  type PartOwner,
} from '../data/billing';
import { updateBusiness, type Business } from '../data/businesses';
import { inTransaction } from '../db/connection';
import { splitPayment, type SplitError } from '../domain/payment-plan';
import type { Deps } from '../deps';
import { allowAttempt } from '../lib/rate-limit';
import { MINUTE } from '../lib/time';

export const purchaseInput = z.object({
  planId: z.enum(['studio', 'team']),
  mode: z.enum(['full', 'card', 'installments', 'half', 'partial']),
  installments: z.number().int().optional(),
  partialCents: z.number().int().optional(),
});

export type BillingError =
  | SplitError
  | 'not_configured'
  | 'checkout_unavailable'
  | 'part_not_found'
  | 'already_paid'
  | 'part_cancelled'
  | 'invoice_not_found'
  | 'nothing_to_cancel'
  | 'rate_limited';

const PAY_RULE = { limit: 20, windowMs: 10 * MINUTE };

export const listReceipts = (deps: Deps, business: Business): Invoice[] =>
  listInvoices(deps.db, business.id);

/** Gera a fatura em partes (sempre fecha o total) e abre o checkout da primeira. */
export async function purchase(
  deps: Deps,
  business: Business,
  input: z.infer<typeof purchaseInput>,
): Promise<{ checkoutUrl: string; invoiceId: string } | { error: BillingError }> {
  const plan = deps.config.plans.find((p) => p.id === input.planId);
  if (!plan) return { error: 'part_not_found' };
  const parts = splitPayment(plan.cents, input.mode, {
    installments: input.installments,
    partialCents: input.partialCents,
  });
  if ('error' in parts) return parts;
  if (!isConfigured(deps.config)) return { error: 'not_configured' };
  const invoiceId = insertInvoice(
    deps.db,
    business.id,
    plan.id,
    input.mode === 'card' ? 'full' : input.mode,
    parts,
    deps.clock.now(),
    input.mode === 'card' ? input.installments : 1,
  );
  const first = listInvoices(deps.db, business.id).find((i) => i.id === invoiceId)?.parts[0];
  if (!first) return { error: 'part_not_found' };
  const started = await startCheckout(deps, business, first.id);
  return 'error' in started ? started : { checkoutUrl: started.checkoutUrl, invoiceId };
}

export async function startCheckout(
  deps: Deps,
  business: Business,
  partId: string,
): Promise<{ checkoutUrl: string } | { error: BillingError }> {
  if (!allowAttempt(deps.db, `pay:${business.id}`, PAY_RULE, deps.clock.now()))
    return { error: 'rate_limited' };
  const part = findPart(deps.db, business.id, partId);
  if (!part) return { error: 'part_not_found' };
  if (part.status === 'paid') return { error: 'already_paid' };
  if (part.status === 'cancelled') return { error: 'part_cancelled' };
  if (!isConfigured(deps.config)) return { error: 'not_configured' };
  const preference = await createPreference(deps.config, {
    partId,
    title: `Jovara · ${part.planId} · ${part.seq}`,
    amountCents: part.amountCents,
    installments: part.installments,
  });
  if (!preference) return { error: 'checkout_unavailable' };
  setPartCheckout(deps.db, partId, preference.checkoutUrl);
  return { checkoutUrl: preference.checkoutUrl };
}

const REVERSED = new Set(['refunded', 'charged_back', 'cancelled']);

export type PaymentOutcome = 'applied' | 'reverted' | 'duplicate' | 'ignored';

/** Aplica o estado do pagamento relido no provedor (idempotente pelo id) e atualiza o plano. */
export function applyPayment(deps: Deps, payment: MpPayment): PaymentOutcome {
  const part = findPartForWebhook(deps.db, payment.externalReference);
  if (!part) return 'ignored';
  if (REVERSED.has(payment.status)) return revertPayment(deps, part, payment.id);
  if (payment.status !== 'approved' || part.amountCents !== payment.amountCents) return 'ignored';
  if (part.status === 'paid' || paymentKnown(deps.db, payment.id)) {
    if (part.providerPaymentId !== payment.id)
      console.error(`mercadopago: payment ${payment.id} charged an already paid part; refund it`);
    return 'duplicate';
  }
  if (part.status === 'cancelled') {
    console.error(`mercadopago: payment ${payment.id} charged a cancelled part; refund it`);
    return 'ignored';
  }
  inTransaction(deps.db, () => {
    markPartPaid(deps.db, part.partId, payment.id, deps.clock.now());
    const settled = unpaidPartsOf(deps.db, part.invoiceId) === 0;
    updateBusiness(deps.db, part.businessId, {
      plan_id: part.planId,
      plan_status: settled ? 'active' : 'balance_due',
    });
  });
  return 'applied';
}

function revertPayment(
  deps: Deps,
  part: PartOwner & { businessId: string },
  paymentId: string,
): PaymentOutcome {
  if (part.status !== 'paid' || part.providerPaymentId !== paymentId) return 'ignored';
  inTransaction(deps.db, () => {
    reopenPart(deps.db, part.partId);
    updateBusiness(deps.db, part.businessId, { plan_status: 'balance_due' });
  });
  return 'reverted';
}

/**
 * Cancela as parcelas ainda não pagas da fatura. O que já foi pago e o recibo ficam; o plano
 * volta a `none` se nada foi pago no negócio, vira `active` se alguma fatura foi quitada por
 * inteiro e fica em `balance_due` nos demais casos.
 */
export function cancelInvoice(
  deps: Deps,
  business: Business,
  invoiceId: string,
): { invoice: Invoice } | { error: BillingError } {
  const invoice = findInvoice(deps.db, business.id, invoiceId);
  if (!invoice) return { error: 'invoice_not_found' };
  if (!invoice.parts.some((p) => p.status === 'open' || p.status === 'pending'))
    return { error: 'nothing_to_cancel' };
  inTransaction(deps.db, () => {
    cancelUnpaidParts(deps.db, invoiceId);
    const { paid, settled } = paidInvoiceSummary(deps.db, business.id);
    if (paid === 0) updateBusiness(deps.db, business.id, { plan_id: null, plan_status: 'none' });
    else
      updateBusiness(deps.db, business.id, { plan_status: settled > 0 ? 'active' : 'balance_due' });
  });
  return { invoice: findInvoice(deps.db, business.id, invoiceId) as Invoice };
}
