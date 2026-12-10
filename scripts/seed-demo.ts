import { createOpenRouterClient } from '../src/ai/openrouter';
import { createClock } from '../src/clock';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/connection';
import { migrate } from '../src/db/migrate';
import { createSmtpMailer } from '../src/mail/mailer';
import { seedDemo } from '../src/seed/demo';

const config = loadConfig();
const db = openDatabase(config.databaseFile);
migrate(db);
const email = process.env.DEMO_EMAIL ?? 'demo@alba.test';
const password = process.env.DEMO_PASSWORD ?? 'demo-alba-2026';
const result = await seedDemo(
  {
    config,
    db,
    clock: createClock(config),
    ai: createOpenRouterClient(config),
    mailer: createSmtpMailer(config),
  },
  { email, password },
);
console.info(
  result === 'created'
    ? `demo account created: ${email} (password in the README)`
    : 'demo account already exists, nothing changed',
);
