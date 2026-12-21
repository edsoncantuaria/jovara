import { Hono } from 'hono';
import { isLang } from '../domain/languages';
import type { Deps } from '../deps';
import { localParts } from '../lib/time';
import { bookingsCsv, conversationsCsv, exportAccount } from '../services/export';
import type { AppEnv, Ctx } from './http';

export function exportRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  const download = (c: Ctx, base: string, ext: 'json' | 'csv', body: string) => {
    const day = localParts(deps.clock.now(), c.get('business').timezone).date;
    c.header('content-type', `${ext === 'json' ? 'application/json' : 'text/csv'}; charset=utf-8`);
    c.header('content-disposition', `attachment; filename="jovara-${base}-${day}.${ext}"`);
    c.header('cache-control', 'no-store');
    return c.body(body);
  };

  app.get('/export/account.json', (c) =>
    download(c, 'backup', 'json', JSON.stringify(exportAccount(deps, c.get('business')), null, 2)),
  );
  app.get('/export/bookings.csv', (c) => {
    const lang = c.req.query('lang') ?? 'en';
    return download(
      c,
      'bookings',
      'csv',
      bookingsCsv(deps, c.get('business'), isLang(lang) ? lang : 'en'),
    );
  });
  app.get('/export/conversations.csv', (c) =>
    download(c, 'conversations', 'csv', conversationsCsv(deps, c.get('business'))),
  );

  return app;
}
