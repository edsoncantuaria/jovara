import { all, one, run, type Db } from '../db/connection';
import type { PayMode } from '../domain/payment-plan';
import { newId } from '../lib/crypto';

export interface InvoicePart {
  id: string;
  seq: number;
  amountCents: number;
  status: 'open' | 'pending' | 'paid' | 'cancelled';
  paidAt: number | null;
}

export interface Invoice {
  id: string;
  number: number;
  planId: string;
  totalCents: number;
  mode: PayMode;
  /** Parcelas no cartão (1 = sem parcelamento). */
  installments: number;
  createdAt: number;
  parts: InvoicePart[];
}

type InvoiceRow = Omit<Invoice, 'parts'>;

const INVOICE_COLUMNS =
  'id, number, plan_id AS planId, total_cents AS totalCents, mode, installments, created_at AS createdAt';
const PART_COLUMNS = 'id, seq, amount_cents AS amountCents, status, paid_at AS paidAt';

export function insertInvoice(
  db: Db,
  businessId: string,
  planId: string,
  mode: PayMode,
  parts: number[],
  now: number,
  installments = 1,
): string {
  const id = newId();
  const next =
    one<{ n: number }>(
      db,
      'SELECT COALESCE(MAX(number), 0) + 1 AS n FROM invoices WHERE business_id = ?',
      businessId,
    )?.n ?? 1;
  run(
    db,
    'INSERT INTO invoices (id, business_id, number, plan_id, total_cents, mode, created_at, installments) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id,
    businessId,
    next,
    planId,
    parts.reduce((a, b) => a + b, 0),
    mode,
    now,
    installments,
  );
  parts.forEach((amount, i) =>
    run(
      db,
      'INSERT INTO invoice_parts (id, invoice_id, seq, amount_cents) VALUES (?, ?, ?, ?)',
      newId(),
      id,
      i + 1,
      amount,
    ),
  );
  return id;
}

export function listInvoices(db: Db, businessId: string): Invoice[] {
  const rows = all<InvoiceRow>(
    db,
    `SELECT ${INVOICE_COLUMNS} FROM invoices WHERE business_id = ? ORDER BY number DESC`,
    businessId,
  );
  return rows.map((row) => ({
    ...row,
    parts: all<InvoicePart>(
      db,
      `SELECT ${PART_COLUMNS} FROM invoice_parts WHERE invoice_id = ? ORDER BY seq`,
      row.id,
    ),
  }));
}

export interface PartOwner {
  partId: string;
  invoiceId: string;
  planId: string;
  amountCents: number;
  status: InvoicePart['status'];
  seq: number;
  installments: number;
  providerPaymentId: string | null;
}

const OWNER_COLUMNS = `p.id AS partId, i.id AS invoiceId, i.plan_id AS planId, p.amount_cents AS amountCents,
  p.status, p.seq, i.installments, p.provider_payment_id AS providerPaymentId`;

/** A parcela só é achada se a fatura for do negócio (autorização por dono). */
export const findPart = (db: Db, businessId: string, partId: string): PartOwner | undefined =>
  one<PartOwner>(
    db,
    `SELECT ${OWNER_COLUMNS}
     FROM invoice_parts p JOIN invoices i ON i.id = p.invoice_id WHERE p.id = ? AND i.business_id = ?`,
    partId,
    businessId,
  );

export const findPartForWebhook = (
  db: Db,
  partId: string,
): (PartOwner & { businessId: string }) | undefined =>
  one<PartOwner & { businessId: string }>(
    db,
    `SELECT ${OWNER_COLUMNS}, i.business_id AS businessId
     FROM invoice_parts p JOIN invoices i ON i.id = p.invoice_id WHERE p.id = ?`,
    partId,
  );

export const setPartCheckout = (db: Db, partId: string, checkoutUrl: string): void =>
  run(
    db,
    "UPDATE invoice_parts SET status = 'pending', checkout_url = ? WHERE id = ? AND status NOT IN ('paid', 'cancelled')",
    checkoutUrl,
    partId,
  );

export const markPartPaid = (
  db: Db,
  partId: string,
  providerPaymentId: string,
  now: number,
): void =>
  run(
    db,
    "UPDATE invoice_parts SET status = 'paid', provider_payment_id = ?, paid_at = ? WHERE id = ?",
    providerPaymentId,
    now,
    partId,
  );

export const paymentKnown = (db: Db, providerPaymentId: string): boolean =>
  Boolean(
    one(
      db,
      'SELECT 1 AS found FROM invoice_parts WHERE provider_payment_id = ?',
      providerPaymentId,
    ),
  );

export const unpaidPartsOf = (db: Db, invoiceId: string): number =>
  one<{ n: number }>(
    db,
    "SELECT COUNT(*) AS n FROM invoice_parts WHERE invoice_id = ? AND status NOT IN ('paid', 'cancelled')",
    invoiceId,
  )?.n ?? 0;

/** Estorno ou contestação: a parcela volta a ficar em aberto. */
export const reopenPart = (db: Db, partId: string): void =>
  run(
    db,
    "UPDATE invoice_parts SET status = 'open', provider_payment_id = NULL, paid_at = NULL, checkout_url = NULL WHERE id = ?",
    partId,
  );

export const findInvoice = (db: Db, businessId: string, invoiceId: string): Invoice | undefined =>
  listInvoices(db, businessId).find((i) => i.id === invoiceId);

/** Cancela o que ainda não foi pago; a parcela paga e o recibo ficam como estão. */
export const cancelUnpaidParts = (db: Db, invoiceId: string): number => {
  const open = one<{ n: number }>(
    db,
    "SELECT COUNT(*) AS n FROM invoice_parts WHERE invoice_id = ? AND status IN ('open', 'pending')",
    invoiceId,
  )?.n;
  run(
    db,
    "UPDATE invoice_parts SET status = 'cancelled', checkout_url = NULL WHERE invoice_id = ? AND status IN ('open', 'pending')",
    invoiceId,
  );
  return open ?? 0;
};

/** Faturas do negócio com ao menos uma parcela paga, e quantas delas estão quitadas por inteiro. */
export const paidInvoiceSummary = (
  db: Db,
  businessId: string,
): { paid: number; settled: number } => {
  const rows = all<{ paid: number; total: number }>(
    db,
    `SELECT SUM(p.status = 'paid') AS paid, COUNT(*) AS total
     FROM invoices i JOIN invoice_parts p ON p.invoice_id = i.id
     WHERE i.business_id = ? GROUP BY i.id`,
    businessId,
  );
  return {
    paid: rows.filter((r) => r.paid > 0).length,
    settled: rows.filter((r) => r.paid > 0 && r.paid === r.total).length,
  };
};
