import {
  createHash,
  createHmac,
  pbkdf2,
  randomBytes,
  randomUUID,
  timingSafeEqual as nodeTimingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2Async = promisify(pbkdf2);
const ITERATIONS = 210_000;
const KEY_LENGTH = 32;

/** PBKDF2-SHA256 no formato `pbkdf2$iterações$salt$hash`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await pbkdf2Async(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
  return `pbkdf2$${ITERATIONS}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = stored.split('$');
  if (scheme !== 'pbkdf2' || !iterations || !salt || !hash) return false;
  const candidate = await pbkdf2Async(
    password,
    Buffer.from(salt, 'hex'),
    Number(iterations),
    KEY_LENGTH,
    'sha256',
  );
  return timingSafeEqual(candidate.toString('hex'), hash);
}

export function timingSafeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && nodeTimingSafeEqual(left, right);
}

export const sha256Hex = (value: string): string =>
  createHash('sha256').update(value).digest('hex');
export const hmacSha256Hex = (secret: string, data: string): string =>
  createHmac('sha256', secret).update(data).digest('hex');
export const randomToken = (bytes = 32): string => randomBytes(bytes).toString('hex');
export const newId = (): string => randomUUID();

export const hmacSha512Hex = (secret: string, data: string): string =>
  createHmac('sha512', secret).update(data).digest('hex');
