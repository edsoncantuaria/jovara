import { one, run, type Db, type Param } from '../db/connection';
import type { Tone } from '../domain/bot-texts';
import { isLang, type Lang } from '../domain/languages';
import type { ProviderId } from '../providers/types';

export interface Business {
  id: string;
  name: string;
  city: string;
  timezone: string;
  assistantName: string;
  assistantTone: Tone;
  languages: string;
  provider: ProviderId;
  phoneNumberId: string;
  webhookKey: string;
  opensHour: number;
  closesHour: number;
  closedWeekday: number | null;
  onboardingDone: number;
  isDemo: number;
  planId: string | null;
  planStatus: 'none' | 'balance_due' | 'active';
  createdAt: number;
}

const COLUMNS = `id, name, city, timezone, assistant_name AS assistantName, assistant_tone AS assistantTone,
  languages, provider, phone_number_id AS phoneNumberId, webhook_key AS webhookKey, opens_hour AS opensHour,
  closes_hour AS closesHour, closed_weekday AS closedWeekday, onboarding_done AS onboardingDone,
  is_demo AS isDemo, plan_id AS planId, plan_status AS planStatus, created_at AS createdAt`;

export const getBusiness = (db: Db, id: string): Business | undefined =>
  one<Business>(db, `SELECT ${COLUMNS} FROM businesses WHERE id = ?`, id);

export const findBusinessByWebhookKey = (db: Db, key: string): Business | undefined =>
  one<Business>(db, `SELECT ${COLUMNS} FROM businesses WHERE webhook_key = ?`, key);

export const findBusinessByPhoneNumberId = (db: Db, phoneNumberId: string): Business | undefined =>
  one<Business>(
    db,
    `SELECT ${COLUMNS} FROM businesses WHERE provider = 'meta' AND phone_number_id = ?`,
    phoneNumberId,
  );

/** Um número da Meta pertence a um só negócio: é ele que roteia as mensagens recebidas. */
export const phoneNumberTaken = (db: Db, phoneNumberId: string, exceptId: string): boolean =>
  Boolean(
    one(
      db,
      'SELECT 1 AS found FROM businesses WHERE phone_number_id = ? AND id != ?',
      phoneNumberId,
      exceptId,
    ),
  );

export const findDemoBusiness = (db: Db): Business | undefined =>
  one<Business>(
    db,
    `SELECT ${COLUMNS} FROM businesses WHERE is_demo = 1 ORDER BY created_at LIMIT 1`,
  );

export function servedLanguages(business: Pick<Business, 'languages'>): Lang[] {
  return business.languages.split(',').filter(isLang);
}

type Editable =
  | 'name'
  | 'city'
  | 'assistant_name'
  | 'assistant_tone'
  | 'languages'
  | 'provider'
  | 'phone_number_id'
  | 'onboarding_done'
  | 'plan_id'
  | 'plan_status'
  | 'opens_hour'
  | 'closes_hour'
  | 'closed_weekday';

/** Atualiza só as colunas informadas (nomes fixos no código, nunca vindos do cliente). */
export function updateBusiness(
  db: Db,
  id: string,
  changes: Partial<Record<Editable, Param>>,
): void {
  const entries = Object.entries(changes).filter(([, v]) => v !== undefined);
  if (!entries.length) return;
  const sets = entries.map(([column]) => `${column} = ?`).join(', ');
  run(db, `UPDATE businesses SET ${sets} WHERE id = ?`, ...entries.map(([, v]) => v as Param), id);
}
