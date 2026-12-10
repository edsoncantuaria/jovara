import { serve } from '@hono/node-server';
import { createOpenRouterClient } from './ai/openrouter';
import { createApp } from './app';
import { createClock } from './clock';
import { loadConfig } from './config';
import { openDatabase } from './db/connection';
import { migrate } from './db/migrate';
import { createSmtpMailer } from './mail/mailer';

const config = loadConfig();
const db = openDatabase(config.databaseFile);
const applied = migrate(db);
if (applied.length) console.info(`migrations applied: ${applied.join(', ')}`);

const app = createApp({
  config,
  db,
  clock: createClock(config),
  ai: createOpenRouterClient(config),
  mailer: createSmtpMailer(config),
});
serve({ fetch: app.fetch, hostname: config.host, port: config.port }, ({ address, port }) => {
  console.info(`alba listening on http://${address}:${port}`);
});
