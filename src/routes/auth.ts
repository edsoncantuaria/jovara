import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Deps } from '../deps';
import {
  forgotInput,
  login,
  loginInput,
  logout,
  register,
  registerInput,
  requestReset,
  resetInput,
  resetPassword,
  SESSION_TTL,
} from '../services/auth';
import { clientIp, fail, readBody, SESSION_COOKIE } from './http';

export function authRoutes(deps: Deps): Hono {
  const app = new Hono();

  const startSession = (c: Parameters<typeof setCookie>[0], token: string) =>
    setCookie(c, SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: deps.config.cookieSecure,
      path: '/',
      maxAge: SESSION_TTL / 1000,
    });

  app.post('/register', async (c) => {
    const body = await readBody(c, registerInput);
    if ('response' in body) return body.response;
    const result = await register(deps, body.data, clientIp(c, deps.config.trustProxy));
    if ('error' in result)
      return fail(c, result.error === 'rate_limited' ? 429 : 409, result.error);
    startSession(c, result.token);
    return c.json({ ok: true }, 201);
  });

  app.post('/login', async (c) => {
    const body = await readBody(c, loginInput);
    if ('response' in body) return body.response;
    const result = await login(deps, body.data, clientIp(c, deps.config.trustProxy));
    if ('error' in result)
      return fail(c, result.error === 'rate_limited' ? 429 : 401, result.error);
    startSession(c, result.token);
    return c.json({ ok: true });
  });

  app.post('/logout', (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) logout(deps, token);
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  app.post('/forgot', async (c) => {
    const body = await readBody(c, forgotInput);
    if ('response' in body) return body.response;
    const result = await requestReset(deps, body.data.email, clientIp(c, deps.config.trustProxy));
    if (result === 'rate_limited') return fail(c, 429, result);
    if (result === 'mail_unavailable') return fail(c, 503, result);
    return c.json({ ok: true });
  });

  app.post('/reset', async (c) => {
    const body = await readBody(c, resetInput);
    if ('response' in body) return body.response;
    const result = await resetPassword(deps, body.data);
    return result === 'ok' ? c.json({ ok: true }) : fail(c, 400, result);
  });

  return app;
}
