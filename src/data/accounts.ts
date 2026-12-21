import { one, run, type Db } from '../db/connection';
import { newId } from '../lib/crypto';

export interface UserRow {
  id: string;
  businessId: string;
  email: string;
  name: string;
  passwordHash: string;
}

const COLUMNS = 'id, business_id AS businessId, email, name, password_hash AS passwordHash';

export const findUserByEmail = (db: Db, email: string): UserRow | undefined =>
  one<UserRow>(db, `SELECT ${COLUMNS} FROM users WHERE email = ?`, email);

export const findUserById = (db: Db, id: string): UserRow | undefined =>
  one<UserRow>(db, `SELECT ${COLUMNS} FROM users WHERE id = ?`, id);

/** A migration inicial ainda declara o nome antigo como padrão da coluna; a conta nova grava o atual. */
const DEFAULT_ASSISTANT_NAME = 'Jovara';

export interface NewAccount {
  businessName: string;
  userName: string;
  email: string;
  passwordHash: string;
  webhookKey: string;
  isDemo?: boolean;
}

export function insertAccount(
  db: Db,
  input: NewAccount,
  now: number,
): { businessId: string; userId: string } {
  const businessId = newId();
  const userId = newId();
  run(
    db,
    'INSERT INTO businesses (id, name, assistant_name, webhook_key, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    businessId,
    input.businessName,
    DEFAULT_ASSISTANT_NAME,
    input.webhookKey,
    input.isDemo ? 1 : 0,
    now,
  );
  run(
    db,
    'INSERT INTO users (id, business_id, email, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    userId,
    businessId,
    input.email,
    input.userName,
    input.passwordHash,
    now,
  );
  return { businessId, userId };
}

export const insertSession = (
  db: Db,
  tokenHash: string,
  userId: string,
  expiresAt: number,
  now: number,
): void =>
  run(
    db,
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    tokenHash,
    userId,
    expiresAt,
    now,
  );

export const deleteSession = (db: Db, tokenHash: string): void =>
  run(db, 'DELETE FROM sessions WHERE token_hash = ?', tokenHash);

export const deleteSessionsOf = (db: Db, userId: string): void =>
  run(db, 'DELETE FROM sessions WHERE user_id = ?', userId);

export const findSessionUser = (db: Db, tokenHash: string, now: number): UserRow | undefined =>
  one<UserRow>(
    db,
    `SELECT u.id, u.business_id AS businessId, u.email, u.name, u.password_hash AS passwordHash
     FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
    tokenHash,
    now,
  );

export const insertReset = (db: Db, tokenHash: string, userId: string, expiresAt: number): void =>
  run(
    db,
    'INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    tokenHash,
    userId,
    expiresAt,
  );

export const findUsableReset = (
  db: Db,
  tokenHash: string,
  now: number,
): { userId: string } | undefined =>
  one<{ userId: string }>(
    db,
    'SELECT user_id AS userId FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
    tokenHash,
    now,
  );

export const consumeReset = (db: Db, tokenHash: string, now: number): void =>
  run(db, 'UPDATE password_resets SET used_at = ? WHERE token_hash = ?', now, tokenHash);

export const updatePassword = (db: Db, userId: string, passwordHash: string): void =>
  run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, userId);
