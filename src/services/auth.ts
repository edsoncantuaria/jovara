import { z } from 'zod';
import {
  consumeReset,
  deleteSession,
  deleteSessionsOf,
  findSessionUser,
  findUsableReset,
  findUserByEmail,
  insertAccount,
  insertReset,
  insertSession,
  updatePassword,
} from '../data/accounts';
import { insertTeamMember } from '../data/catalog';
import { inTransaction } from '../db/connection';
import type { Deps } from '../deps';
import { hashPassword, randomToken, sha256Hex, verifyPassword } from '../lib/crypto';
import { clearAttempts, allowAttempt, type RateRule } from '../lib/rate-limit';
import { DAY, HOUR, MINUTE } from '../lib/time';

export const SESSION_TTL = 14 * DAY;
export const RESET_TTL = 30 * MINUTE;
const LOGIN_RULE: RateRule = { limit: 5, windowMs: 15 * MINUTE };
const REGISTER_RULE: RateRule = { limit: 10, windowMs: HOUR };
const FORGOT_RULE: RateRule = { limit: 5, windowMs: HOUR };

const password = z.string().min(8, 'password_too_short').max(200);
const email = z.string().trim().toLowerCase().email().max(120);

export const registerInput = z.object({
  business: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(60),
  email,
  password,
});
export const loginInput = z.object({ email, password: z.string().min(1).max(200) });
export const forgotInput = z.object({ email });
export const resetInput = z.object({ token: z.string().min(20).max(200), password });

export interface SessionUser {
  userId: string;
  businessId: string;
  name: string;
  email: string;
}

async function startSession(deps: Deps, userId: string): Promise<string> {
  const token = randomToken();
  const now = deps.clock.now();
  insertSession(deps.db, sha256Hex(token), userId, now + SESSION_TTL, now);
  return token;
}

export type RegisterResult = { token: string } | { error: 'email_in_use' | 'rate_limited' };

export async function register(
  deps: Deps,
  input: z.infer<typeof registerInput>,
  ip: string,
): Promise<RegisterResult> {
  const now = deps.clock.now();
  if (!allowAttempt(deps.db, `register:${ip}`, REGISTER_RULE, now))
    return { error: 'rate_limited' };
  if (findUserByEmail(deps.db, input.email)) return { error: 'email_in_use' };
  const passwordHash = await hashPassword(input.password);
  const { userId } = inTransaction(deps.db, () => {
    const account = insertAccount(
      deps.db,
      {
        businessName: input.business,
        userName: input.name,
        email: input.email,
        passwordHash,
        webhookKey: randomToken(16),
      },
      now,
    );
    insertTeamMember(deps.db, account.businessId, input.name, 'owner', 0);
    return account;
  });
  return { token: await startSession(deps, userId) };
}

export type LoginResult = { token: string } | { error: 'invalid_credentials' | 'rate_limited' };

export async function login(
  deps: Deps,
  input: z.infer<typeof loginInput>,
  ip: string,
): Promise<LoginResult> {
  const now = deps.clock.now();
  const key = `login:${ip}:${input.email}`;
  if (!allowAttempt(deps.db, key, LOGIN_RULE, now)) return { error: 'rate_limited' };
  const user = findUserByEmail(deps.db, input.email);
  const valid = user ? await verifyPassword(input.password, user.passwordHash) : false;
  if (!user || !valid) return { error: 'invalid_credentials' };
  clearAttempts(deps.db, key);
  return { token: await startSession(deps, user.id) };
}

export const logout = (deps: Deps, token: string): void => deleteSession(deps.db, sha256Hex(token));

export function sessionUser(deps: Deps, token: string): SessionUser | null {
  const user = findSessionUser(deps.db, sha256Hex(token), deps.clock.now());
  return user
    ? { userId: user.id, businessId: user.businessId, name: user.name, email: user.email }
    : null;
}

export type ForgotResult = 'sent' | 'rate_limited' | 'mail_unavailable';

/** Sempre responde igual para e-mail existente ou não; só avisa quando o servidor não consegue enviar e-mail. */
export async function requestReset(
  deps: Deps,
  rawEmail: string,
  ip: string,
): Promise<ForgotResult> {
  const now = deps.clock.now();
  if (!allowAttempt(deps.db, `forgot:${ip}:${rawEmail}`, FORGOT_RULE, now)) return 'rate_limited';
  if (!deps.mailer.configured) return 'mail_unavailable';
  const user = findUserByEmail(deps.db, rawEmail);
  if (!user) return 'sent';
  const token = randomToken();
  insertReset(deps.db, sha256Hex(token), user.id, now + RESET_TTL);
  const link = `${deps.config.appUrl}/entrar.html?reset=${token}`;
  const delivered = await deps.mailer.send({
    to: user.email,
    subject: 'Jovara · reset your password / redefinir sua senha / restablecer tu contraseña',
    text: [
      'Choose a new password (single use, valid for 30 minutes):',
      'Escolha uma nova senha (uso único, vale por 30 minutos):',
      'Elige una nueva contraseña (un solo uso, válido 30 minutos):',
      link,
    ].join('\n'),
  });
  return delivered ? 'sent' : 'mail_unavailable';
}

export async function resetPassword(
  deps: Deps,
  input: z.infer<typeof resetInput>,
): Promise<'ok' | 'invalid_token'> {
  const now = deps.clock.now();
  const tokenHash = sha256Hex(input.token);
  const reset = findUsableReset(deps.db, tokenHash, now);
  if (!reset) return 'invalid_token';
  const passwordHash = await hashPassword(input.password);
  inTransaction(deps.db, () => {
    consumeReset(deps.db, tokenHash, now);
    updatePassword(deps.db, reset.userId, passwordHash);
    deleteSessionsOf(deps.db, reset.userId);
  });
  return 'ok';
}
