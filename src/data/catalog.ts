import { all, flag, one, run, type Db } from '../db/connection';
import type { AnswerItem } from '../domain/answer-match';
import type { Localized } from '../domain/languages';
import { newId } from '../lib/crypto';

export interface TeamMember {
  id: string;
  name: string;
  role: 'owner' | 'instructor' | 'staff';
}

export interface Service {
  id: string;
  name: Localized;
  minutes: number;
  priceCents: number;
  capacity: number;
  perClass: boolean;
  staffId: string;
  active: boolean;
  photoUrl: string;
}

interface ServiceRow {
  id: string;
  en: string;
  pt: string;
  es: string;
  minutes: number;
  priceCents: number;
  capacity: number;
  perClass: number;
  staffId: string;
  active: number;
  photoUrl: string;
}

const SERVICE_COLUMNS = `id, name_en AS en, name_pt AS pt, name_es AS es, minutes, price_cents AS priceCents,
  capacity, per_class AS perClass, staff_id AS staffId, active, photo_url AS photoUrl`;

const toService = (r: ServiceRow): Service => ({
  id: r.id,
  name: { en: r.en, pt: r.pt, es: r.es },
  minutes: r.minutes,
  priceCents: r.priceCents,
  capacity: r.capacity,
  perClass: Boolean(r.perClass),
  staffId: r.staffId,
  active: Boolean(r.active),
  photoUrl: r.photoUrl ?? '',
});

export const listTeam = (db: Db, businessId: string): TeamMember[] =>
  all<TeamMember>(
    db,
    'SELECT id, name, role FROM team_members WHERE business_id = ? ORDER BY sort, name',
    businessId,
  );

export const listServices = (db: Db, businessId: string): Service[] =>
  all<ServiceRow>(
    db,
    `SELECT ${SERVICE_COLUMNS} FROM services WHERE business_id = ? ORDER BY sort, name_en`,
    businessId,
  ).map(toService);

export function getService(db: Db, businessId: string, id: string): Service | undefined {
  const row = one<ServiceRow>(
    db,
    `SELECT ${SERVICE_COLUMNS} FROM services WHERE business_id = ? AND id = ?`,
    businessId,
    id,
  );
  return row ? toService(row) : undefined;
}

export interface ServicePatch {
  priceCents: number;
  capacity: number;
  photoUrl?: string;
}

export const updateService = (
  db: Db,
  businessId: string,
  id: string,
  patch: ServicePatch,
): boolean => {
  const before = getService(db, businessId, id);
  if (!before) return false;
  run(
    db,
    'UPDATE services SET price_cents = ?, capacity = ?, photo_url = ? WHERE id = ? AND business_id = ?',
    patch.priceCents,
    patch.capacity,
    patch.photoUrl ?? before.photoUrl,
    id,
    businessId,
  );
  return true;
};

export interface AnswerRow extends AnswerItem {
  createdAt: number;
}

interface RawAnswer {
  id: string;
  topic: string;
  keywords: string;
  q_en: string;
  q_pt: string;
  q_es: string;
  a_en: string;
  a_pt: string;
  a_es: string;
  created_at: number;
}

const toAnswer = (r: RawAnswer): AnswerRow => ({
  id: r.id,
  topic: r.topic,
  keywords: r.keywords,
  q: { en: r.q_en, pt: r.q_pt, es: r.q_es },
  a: { en: r.a_en, pt: r.a_pt, es: r.a_es },
  createdAt: r.created_at,
});

export const listAnswers = (db: Db, businessId: string): AnswerRow[] =>
  all<RawAnswer>(
    db,
    'SELECT * FROM answers WHERE business_id = ? ORDER BY created_at, id',
    businessId,
  ).map(toAnswer);

export const getAnswer = (db: Db, businessId: string, id: string): AnswerRow | undefined => {
  const row = one<RawAnswer>(
    db,
    'SELECT * FROM answers WHERE business_id = ? AND id = ?',
    businessId,
    id,
  );
  return row ? toAnswer(row) : undefined;
};

export interface AnswerInput {
  topic?: string;
  keywords?: string;
  q: Localized;
  a: Localized;
}

export function insertAnswer(db: Db, businessId: string, input: AnswerInput, now: number): string {
  const id = newId();
  run(
    db,
    `INSERT INTO answers (id, business_id, topic, keywords, q_en, q_pt, q_es, a_en, a_pt, a_es, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    businessId,
    input.topic ?? '',
    input.keywords ?? '',
    input.q.en,
    input.q.pt,
    input.q.es,
    input.a.en,
    input.a.pt,
    input.a.es,
    now,
    now,
  );
  return id;
}

export function updateAnswer(
  db: Db,
  businessId: string,
  id: string,
  input: AnswerInput,
  now: number,
): boolean {
  if (!getAnswer(db, businessId, id)) return false;
  run(
    db,
    `UPDATE answers SET keywords = ?, q_en = ?, q_pt = ?, q_es = ?, a_en = ?, a_pt = ?, a_es = ?, updated_at = ?
     WHERE id = ? AND business_id = ?`,
    input.keywords ?? '',
    input.q.en,
    input.q.pt,
    input.q.es,
    input.a.en,
    input.a.pt,
    input.a.es,
    now,
    id,
    businessId,
  );
  return true;
}

export interface NewService extends Omit<Service, 'id'> {
  sort: number;
}

export function insertService(db: Db, businessId: string, input: NewService): string {
  const id = newId();
  run(
    db,
    `INSERT INTO services (id, business_id, name_en, name_pt, name_es, minutes, price_cents, capacity, per_class, staff_id, active, sort, photo_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    businessId,
    input.name.en,
    input.name.pt,
    input.name.es,
    input.minutes,
    input.priceCents,
    input.capacity,
    flag(input.perClass),
    input.staffId,
    flag(input.active),
    input.sort,
    input.photoUrl ?? '',
  );
  return id;
}

export function insertTeamMember(
  db: Db,
  businessId: string,
  name: string,
  role: TeamMember['role'],
  sort: number,
): string {
  const id = newId();
  run(
    db,
    'INSERT INTO team_members (id, business_id, name, role, sort) VALUES (?, ?, ?, ?, ?)',
    id,
    businessId,
    name,
    role,
    sort,
  );
  return id;
}
