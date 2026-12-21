import { createOpenRouterClient } from '../src/ai/openrouter';
import { createClock } from '../src/clock';
import { loadConfig } from '../src/config';
import { openDatabase } from '../src/db/connection';
import { migrate } from '../src/db/migrate';
import { createSmtpMailer } from '../src/mail/mailer';
import { seedDemo } from '../src/seed/demo';
import { seedRefusal } from '../src/seed/guard';

const config = loadConfig();
const email = process.env.DEMO_EMAIL;
const password = process.env.DEMO_PASSWORD;
if (!email || !password || password.length < 8) {
  console.error('set DEMO_EMAIL and DEMO_PASSWORD (8 or more characters) to seed the example data');
  process.exit(1);
}
const refusal = seedRefusal(config);
if (refusal) {
  console.error(refusal);
  process.exit(1);
}
const db = openDatabase(config.databaseFile);
migrate(db);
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
    ? `example account created: ${email}`
    : 'that account already exists, nothing changed',
);
