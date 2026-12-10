import { all, one, run, type Db } from '../db/connection';
import type { Lang } from '../domain/languages';
import { newId } from '../lib/crypto';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  waId: string;
  lang: Lang;
}

const COLUMNS = 'id, name, phone, wa_id AS waId, lang';

export const getCustomer = (db: Db, businessId: string, id: string): Customer | undefined =>
  one<Customer>(
    db,
    `SELECT ${COLUMNS} FROM customers WHERE business_id = ? AND id = ?`,
    businessId,
    id,
  );

export const listCustomers = (db: Db, businessId: string): Customer[] =>
  all<Customer>(
    db,
    `SELECT ${COLUMNS} FROM customers WHERE business_id = ? ORDER BY name`,
    businessId,
  );

export interface CustomerInput {
  phone: string;
  waId?: string;
  name?: string;
  lang: Lang;
}

/** Cria o cliente na primeira mensagem; nas seguintes mantém o nome salvo e atualiza idioma e endereço de resposta. */
export function upsertCustomer(
  db: Db,
  businessId: string,
  input: CustomerInput,
  now: number,
): Customer {
  const existing = one<Customer>(
    db,
    `SELECT ${COLUMNS} FROM customers WHERE business_id = ? AND phone = ?`,
    businessId,
    input.phone,
  );
  if (!existing) {
    const id = newId();
    const name = input.name?.trim() || input.phone;
    run(
      db,
      'INSERT INTO customers (id, business_id, name, phone, wa_id, lang, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      businessId,
      name,
      input.phone,
      input.waId ?? '',
      input.lang,
      now,
    );
    return { id, name, phone: input.phone, waId: input.waId ?? '', lang: input.lang };
  }
  const name =
    existing.name === existing.phone && input.name?.trim() ? input.name.trim() : existing.name;
  const waId = input.waId || existing.waId;
  run(
    db,
    'UPDATE customers SET name = ?, wa_id = ?, lang = ? WHERE id = ?',
    name,
    waId,
    input.lang,
    existing.id,
  );
  return { ...existing, name, waId, lang: input.lang };
}
