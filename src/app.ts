import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { findDemoBusiness } from './data/businesses';
import { one } from './db/connection';
import type { Deps } from './deps';
import { accountRoutes } from './routes/account';
import { authRoutes } from './routes/auth';
import { billingRoutes } from './routes/billing';
import { bookingRoutes } from './routes/bookings';
import { catalogRoutes } from './routes/catalog';
import { conversationRoutes } from './routes/conversations';
import { requireSession, sameOriginOnly, SESSION_COOKIE } from './routes/http';
import { exportRoutes } from './routes/export';
import { demoRoutes, reportRoutes } from './routes/insights';
import { webhookRoutes } from './routes/webhooks';
import { sessionUser } from './services/auth';

/** Páginas do painel: sem sessão o visitante vai para o login antes de qualquer HTML sair. */
const PANEL_PAGES = new Set([
  'conversas',
  'conversa',
  'agenda',
  'servicos',
  'faq',
  'fluxo',
  'testar',
  'relatorios',
  'ajustes',
  'plano',
  'comecar',
  'estados',
]);

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'same-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'content-security-policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

export function createApp(deps: Deps, publicDir = './public'): Hono {
  const app = new Hono();

  app.use('*', async (c, next) => {
    await next();
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) c.header(name, value);
  });

  app.get('/api/health', (c) => {
    one(deps.db, 'SELECT 1 AS ok');
    return c.json({ ok: true });
  });
  /* Preços da página pública; `example` diz se há negócio de exemplo para ela perguntar. */
  app.get('/api/plans', (c) =>
    c.json({ plans: deps.config.plans, example: Boolean(findDemoBusiness(deps.db)) }),
  );
  app.use('/api/*', sameOriginOnly);
  app.route('/api/auth', authRoutes(deps));
  app.route('/api/demo', demoRoutes(deps));
  app.route('/api/webhooks', webhookRoutes(deps));

  app.use('/api/*', requireSession(deps));
  app.route('/api', accountRoutes(deps));
  app.route('/api', catalogRoutes(deps));
  app.route('/api', bookingRoutes(deps));
  app.route('/api', reportRoutes(deps));
  app.route('/api', exportRoutes(deps));
  app.route('/api/conversations', conversationRoutes(deps));
  app.route('/api/billing', billingRoutes(deps));
  app.notFound((c) =>
    c.req.path.startsWith('/api/') ? c.json({ error: 'not_found' }, 404) : c.redirect('/404.html'),
  );

  app.get('/:page{[a-z-]+\\.html}', async (c, next) => {
    const page = c.req.param('page').replace('.html', '');
    if (!PANEL_PAGES.has(page)) return next();
    const token = getCookie(c, SESSION_COOKIE);
    if (token && sessionUser(deps, token)) return next();
    return c.redirect(
      `/entrar.html?next=${encodeURIComponent(c.req.path + new URL(c.req.url).search)}`,
    );
  });
  app.use('/*', serveStatic({ root: publicDir }));

  app.onError((error, c) => {
    console.error('request failed', c.req.method, c.req.path, error);
    return c.json({ error: 'internal_error' }, 500);
  });
  return app;
}
