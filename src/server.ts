import { serve } from '@hono/node-server';
import { createOpenRouterClient } from './ai/openrouter';
import { createApp } from './app';
import { createClock } from './clock';
import { loadConfig } from './config';
import { openDatabase } from './db/connection';
import { migrate } from './db/migrate';
import { missingSettings } from './lib/readiness';
import { createSmtpMailer } from './mail/mailer';

const config = loadConfig();
const db = openDatabase(config.databaseFile);
const applied = migrate(db);
if (applied.length) console.info(`migrations applied: ${applied.join(', ')}`);

const app = createApp({
  config,
  db,
  // O relógio fixo existe só para testes e capturas: o servidor usa sempre o do sistema.
  clock: createClock({ fixedNow: undefined }),
  ai: createOpenRouterClient(config),
  mailer: createSmtpMailer(config),
});
for (const message of missingSettings(config)) console.warn(`config: ${message}`);
const server = serve(
  { fetch: app.fetch, hostname: config.host, port: config.port },
  ({ address, port }) => console.info(`trivon listening on http://${address}:${port}`),
);

for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5_000).unref();
  });
