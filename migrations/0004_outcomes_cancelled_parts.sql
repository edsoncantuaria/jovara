-- Desfecho da reserva (atendida ou falta) e parcela de fatura cancelada.
-- `outcome` fica nulo até a equipe registrar; reservas existentes não mudam.
ALTER TABLE bookings ADD COLUMN outcome TEXT CHECK (outcome IS NULL OR outcome IN ('completed', 'no_show'));

-- O SQLite não altera CHECK em tabela existente: recria `invoice_parts` com o estado 'cancelled'.
CREATE TABLE invoice_parts_next (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'paid', 'cancelled')),
  checkout_url TEXT,
  provider_payment_id TEXT UNIQUE,
  paid_at INTEGER,
  UNIQUE (invoice_id, seq)
);
INSERT INTO invoice_parts_next (id, invoice_id, seq, amount_cents, status, checkout_url, provider_payment_id, paid_at)
  SELECT id, invoice_id, seq, amount_cents, status, checkout_url, provider_payment_id, paid_at FROM invoice_parts;
DROP TABLE invoice_parts;
ALTER TABLE invoice_parts_next RENAME TO invoice_parts;
