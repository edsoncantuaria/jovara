-- Alba: esquema inicial. Valores monetários em centavos; instantes em ms (epoch);
-- datas e horários de agenda como texto no fuso do negócio (YYYY-MM-DD e HH:MM).

CREATE TABLE businesses (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  assistant_name TEXT NOT NULL DEFAULT 'Alba',
  assistant_tone TEXT NOT NULL DEFAULT 'warm' CHECK (assistant_tone IN ('warm', 'direct', 'formal')),
  languages TEXT NOT NULL DEFAULT 'en,pt,es',
  provider TEXT NOT NULL DEFAULT 'waha' CHECK (provider IN ('waha', 'meta')),
  phone_number_id TEXT NOT NULL DEFAULT '',
  waha_chat_prefix TEXT NOT NULL DEFAULT '',
  webhook_key TEXT NOT NULL UNIQUE,
  opens_hour INTEGER NOT NULL DEFAULT 9 CHECK (opens_hour BETWEEN 0 AND 23),
  closes_hour INTEGER NOT NULL DEFAULT 18 CHECK (closes_hour BETWEEN 1 AND 24),
  closed_weekday INTEGER CHECK (closed_weekday IS NULL OR closed_weekday BETWEEN 0 AND 6),
  onboarding_done INTEGER NOT NULL DEFAULT 0,
  is_demo INTEGER NOT NULL DEFAULT 0,
  plan_id TEXT,
  plan_status TEXT NOT NULL DEFAULT 'none' CHECK (plan_status IN ('none', 'balance_due', 'active')),
  created_at INTEGER NOT NULL
);

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);

CREATE TABLE team_members (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'instructor', 'staff')),
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE services (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  name_en TEXT NOT NULL,
  name_pt TEXT NOT NULL,
  name_es TEXT NOT NULL,
  minutes INTEGER NOT NULL CHECK (minutes BETWEEN 15 AND 480),
  price_cents INTEGER NOT NULL CHECK (price_cents BETWEEN 100 AND 500000),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 30),
  per_class INTEGER NOT NULL DEFAULT 0,
  staff_id TEXT NOT NULL REFERENCES team_members (id),
  active INTEGER NOT NULL DEFAULT 1,
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE answers (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  topic TEXT NOT NULL DEFAULT '',
  keywords TEXT NOT NULL DEFAULT '',
  q_en TEXT NOT NULL DEFAULT '',
  q_pt TEXT NOT NULL DEFAULT '',
  q_es TEXT NOT NULL DEFAULT '',
  a_en TEXT NOT NULL DEFAULT '',
  a_pt TEXT NOT NULL DEFAULT '',
  a_es TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE customers (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  wa_id TEXT NOT NULL DEFAULT '',
  lang TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'pt', 'es')),
  created_at INTEGER NOT NULL,
  UNIQUE (business_id, phone)
);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'alba' CHECK (status IN ('alba', 'waiting', 'mine', 'resolved')),
  handoff_reason TEXT CHECK (handoff_reason IS NULL OR handoff_reason IN ('price', 'refund', 'no-answer', 'person')),
  unread INTEGER NOT NULL DEFAULT 0,
  is_test INTEGER NOT NULL DEFAULT 0,
  last_message_at INTEGER NOT NULL,
  last_customer_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX conversations_business ON conversations (business_id, last_message_at DESC);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  author TEXT NOT NULL CHECK (author IN ('customer', 'alba', 'team', 'note', 'system')),
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt', 'es')),
  body TEXT NOT NULL,
  source TEXT CHECK (source IS NULL OR source IN ('faq', 'schedule', 'menu', 'handoff', 'ai')),
  offer TEXT,
  booking_id TEXT,
  external_id TEXT,
  delivery TEXT NOT NULL DEFAULT 'none' CHECK (delivery IN ('none', 'sent', 'failed', 'not_configured', 'demo')),
  created_at INTEGER NOT NULL
);
CREATE INDEX messages_conversation ON messages (conversation_id, created_at);
CREATE UNIQUE INDEX messages_external ON messages (business_id, external_id) WHERE external_id IS NOT NULL;

CREATE TABLE message_translations (
  message_id TEXT NOT NULL REFERENCES messages (id) ON DELETE CASCADE,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt', 'es')),
  body TEXT NOT NULL,
  PRIMARY KEY (message_id, lang)
);

CREATE TABLE gaps (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  conversation_id TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'pt', 'es')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered')),
  created_at INTEGER NOT NULL
);

CREATE TABLE bookings (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
  service_id TEXT NOT NULL REFERENCES services (id),
  conversation_id TEXT REFERENCES conversations (id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  start TEXT NOT NULL,
  people INTEGER NOT NULL CHECK (people >= 1),
  origin TEXT NOT NULL CHECK (origin IN ('alba', 'counter')),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  refund TEXT NOT NULL DEFAULT 'none' CHECK (refund IN ('none', 'due', 'done')),
  created_at INTEGER NOT NULL
);
CREATE INDEX bookings_business_date ON bookings (business_id, date);

CREATE TABLE ai_usage (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('open', 'translate')),
  model TEXT NOT NULL,
  tokens_in INTEGER NOT NULL,
  tokens_out INTEGER NOT NULL,
  cost_usd REAL NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  plan_id TEXT NOT NULL,
  total_cents INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('full', 'installments', 'half', 'partial')),
  created_at INTEGER NOT NULL,
  UNIQUE (business_id, number)
);

CREATE TABLE invoice_parts (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES invoices (id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'pending', 'paid')),
  checkout_url TEXT,
  provider_payment_id TEXT UNIQUE,
  paid_at INTEGER,
  UNIQUE (invoice_id, seq)
);
