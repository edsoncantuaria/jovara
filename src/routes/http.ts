import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { ZodType, ZodTypeDef } from 'zod';
import { getBusiness, type Business } from '../data/businesses';
import type { Deps } from '../deps';
import { sessionUser, type SessionUser } from '../services/auth';

export const SESSION_COOKIE = 'jovara_session';

export type AppEnv = { Variables: { user: SessionUser; business: Business } };
export type Ctx = Context<AppEnv>;

export const fail = (
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 422 | 429 | 502 | 503,
  error: string,
) => c.json({ error }, status);

/** Lê e valida o corpo JSON; devolve a resposta 400 pronta quando inválido. */
export async function readBody<T>(
  c: Context,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<{ data: T } | { response: Response }> {
  const raw = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  const details = parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  return { response: c.json({ error: 'invalid_data', details }, 400) };
}

/**
 * IP do cliente. Os cabeçalhos são forjáveis, então só valem atrás de um proxy confiável: o
 * último item de `x-forwarded-for` é o que o próprio proxy acrescentou.
 */
export function clientIp(c: Context, trustProxy: boolean): string {
  if (trustProxy) {
    const forwarded =
      c.req.header('cf-connecting-ip') ||
      c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim();
    if (forwarded) return forwarded;
  }
  try {
    return getConnInfo(c).remote.address ?? 'local';
  } catch {
    return 'local';
  }
}

/** Barra escrita vinda de outra origem e exige JSON: um formulário de outro site não passa. */
export const sameOriginOnly: MiddlewareHandler = async (c, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) return next();
  const origin = c.req.header('origin');
  if (origin && new URL(origin).host !== new URL(c.req.url).host)
    return fail(c, 403, 'forbidden_origin');
  const type = c.req.header('content-type') ?? '';
  const hasBody = c.req.header('content-length') !== '0' && c.req.raw.body !== null;
  if (hasBody && !type.includes('application/json')) return fail(c, 403, 'json_required');
  return next();
};

export function requireSession(deps: Deps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const user = token ? sessionUser(deps, token) : null;
    const business = user ? getBusiness(deps.db, user.businessId) : undefined;
    if (!user || !business) return fail(c, 401, 'unauthenticated');
    c.set('user', user);
    c.set('business', business);
    return next();
  };
}
