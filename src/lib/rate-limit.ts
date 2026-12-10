import { one, run, type Db } from '../db/connection';

export interface RateRule {
  /** Máximo de tentativas dentro da janela. */
  limit: number;
  windowMs: number;
}

/** Conta uma tentativa para `key`; `false` quando o limite da janela já foi atingido. */
export function allowAttempt(db: Db, key: string, rule: RateRule, now: number): boolean {
  const row = one<{ count: number; windowStart: number }>(
    db,
    'SELECT count, window_start AS windowStart FROM rate_limits WHERE key = ?',
    key,
  );
  if (!row || now - row.windowStart >= rule.windowMs) {
    run(
      db,
      'INSERT OR REPLACE INTO rate_limits (key, count, window_start) VALUES (?, 1, ?)',
      key,
      now,
    );
    return true;
  }
  if (row.count >= rule.limit) return false;
  run(db, 'UPDATE rate_limits SET count = count + 1 WHERE key = ?', key);
  return true;
}

export const clearAttempts = (db: Db, key: string): void =>
  run(db, 'DELETE FROM rate_limits WHERE key = ?', key);
