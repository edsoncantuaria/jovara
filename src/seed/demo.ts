import { findUserByEmail, insertAccount } from '../data/accounts';
import { insertBooking } from '../data/bookings';
import { updateBusiness } from '../data/businesses';
import { insertAnswer, insertService, insertTeamMember } from '../data/catalog';
import { upsertCustomer, type Customer } from '../data/customers';
import { insertMessage, saveTranslation } from '../data/messages';
import { inTransaction, run } from '../db/connection';
import { renderAnswer } from '../domain/answer-match';
import type { ServicePrice } from '../domain/bot-texts';
import { BOT_TEXTS, fill, peopleLabel } from '../domain/bot-texts';
import { LANGS, type Lang, type Localized } from '../domain/languages';
import type { Deps } from '../deps';
import { hashPassword, newId, randomToken } from '../lib/crypto';
import { longDate } from '../lib/format';
import { addDays, localParts, startOfLocalDay, toMinutes, MINUTE } from '../lib/time';
import {
  DEMO_ANSWERS,
  DEMO_BOOKINGS,
  DEMO_CONVERSATIONS,
  DEMO_CUSTOMERS,
  DEMO_GAPS,
  DEMO_SERVICES,
  DEMO_SUMMARIES,
  DONT_KNOW,
  THANKS,
  type DemoConversation,
  type DemoMessage,
  type DemoStatus,
} from './demo-data';

export interface DemoOptions {
  email: string;
  password: string;
}

interface Ctx {
  deps: Deps;
  businessId: string;
  today: string;
  timezone: string;
  customers: Map<string, Customer>;
  serviceIds: Map<string, string>;
  prices: ServicePrice[];
}

const dayDate = (ctx: Ctx, day: number): string => addDays(ctx.today, day - 10);
const at = (ctx: Ctx, date: string, time: string): number =>
  startOfLocalDay(date, ctx.timezone) + toMinutes(time) * MINUTE;

function insertConversation(
  ctx: Ctx,
  customer: Customer,
  status: DemoStatus,
  reason: string | null,
  unread: number,
  firstAt: number,
): string {
  const id = newId();
  run(
    ctx.deps.db,
    `INSERT INTO conversations (id, business_id, customer_id, status, handoff_reason, unread, is_test, last_message_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    id,
    ctx.businessId,
    customer.id,
    status,
    reason,
    unread,
    firstAt,
    firstAt,
  );
  return id;
}

function addMessage(
  ctx: Ctx,
  conversationId: string,
  customer: Customer,
  date: string,
  message: DemoMessage,
): void {
  const createdAt = at(ctx, date, message.at);
  const lang = customer.lang;
  const offer = message.offer && {
    date: addDays(ctx.today, message.offer.dayOffset),
    serviceId: ctx.serviceIds.get(message.offer.service) ?? '',
    hours: message.offer.hours,
    people: message.offer.people,
  };
  const id = insertMessage(ctx.deps.db, {
    businessId: ctx.businessId,
    conversationId,
    author: message.from,
    lang,
    body: message.text[lang],
    source: message.source,
    offer,
    delivery: message.from === 'customer' ? 'none' : 'demo',
    createdAt,
  });
  for (const other of LANGS)
    if (other !== lang && message.text[other])
      saveTranslation(ctx.deps.db, id, other, message.text[other]);
  run(
    ctx.deps.db,
    'UPDATE conversations SET last_message_at = ? WHERE id = ?',
    createdAt,
    conversationId,
  );
  if (message.from === 'customer')
    run(
      ctx.deps.db,
      'UPDATE conversations SET last_customer_at = ? WHERE id = ?',
      createdAt,
      conversationId,
    );
}

function addConversation(ctx: Ctx, spec: DemoConversation): string {
  const customer = ctx.customers.get(spec.customer) as Customer;
  const date = dayDate(ctx, spec.day);
  const first = at(ctx, date, spec.messages[0]?.at ?? '09:00');
  const id = insertConversation(
    ctx,
    customer,
    spec.status,
    spec.reason ?? null,
    spec.unread ?? 0,
    first,
  );
  spec.messages.forEach((message) => addMessage(ctx, id, customer, date, message));
  return id;
}

const later = (time: string, minutes: number): string => {
  const total = toMinutes(time) + minutes;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

function summaryConversation(
  ctx: Ctx,
  [day, time, customerKey, subject]: [number, string, string, string],
): void {
  const answer = DEMO_ANSWERS.find((a) => a.key === subject);
  const gap = DEMO_GAPS[subject];
  const customer = ctx.customers.get(customerKey) as Customer;
  const question = answer?.q ?? gap?.question;
  if (!question) return;
  const messages: DemoMessage[] = [{ from: 'customer', at: time, text: question }];
  if (answer) {
    const item = { id: answer.key, topic: answer.topic, keywords: '', q: answer.q, a: answer.a };
    const reply = Object.fromEntries(
      LANGS.map((l) => [l, renderAnswer(item, l, ctx.prices)]),
    ) as Localized;
    messages.push({ from: 'alba', at: time, text: reply, source: 'faq' });
  } else {
    messages.push(
      { from: 'alba', at: time, text: DONT_KNOW, source: 'handoff' },
      { from: 'team', at: later(time, 14), text: gap?.team ?? DONT_KNOW },
    );
  }
  messages.push({ from: 'customer', at: later(time, 20), text: THANKS });
  const id = addConversation(ctx, {
    customer: customerKey,
    day,
    status: 'resolved',
    reason: answer ? undefined : 'no-answer',
    messages,
  });
  if (gap)
    run(
      ctx.deps.db,
      'INSERT INTO gaps (id, business_id, conversation_id, question, lang, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      newId(),
      ctx.businessId,
      id,
      question[customer.lang],
      customer.lang,
      at(ctx, dayDate(ctx, day), time),
    );
}

function bookingConversation(
  ctx: Ctx,
  index: number,
  spec: (typeof DEMO_BOOKINGS)[number],
  bookingId: string,
): void {
  const [, day, start, serviceKey, customerKey, people, , bookedDay] = spec;
  const service = DEMO_SERVICES.find((s) => s.key === serviceKey);
  if (!service) return;
  const time = `${String(9 + (index % 9)).padStart(2, '0')}:${String((index * 7) % 60).padStart(2, '0')}`;
  const date = dayDate(ctx, day);
  const spoken = (l: Lang) => longDate(date, l);
  const confirmation = Object.fromEntries(
    LANGS.map((l) => [
      l,
      fill(BOT_TEXTS.closing[l], {
        service: service.name[l],
        date: spoken(l),
        time: start,
        people: peopleLabel(people, l),
      }),
    ]),
  ) as Localized;
  const text = (en: string, pt: string, es: string): Localized => ({ en, pt, es });
  const messages: DemoMessage[] = [
    {
      from: 'customer',
      at: time,
      text: text(
        `Hi! Can I book ${service.name.en.toLowerCase()} on ${spoken('en')}?`,
        `Oi! Dá para marcar ${service.name.pt.toLowerCase()} na ${spoken('pt')}?`,
        `¡Hola! ¿Puedo reservar ${service.name.es.toLowerCase()} el ${spoken('es')}?`,
      ),
    },
    {
      from: 'alba',
      at: time,
      text: text(
        `Yes. ${start} is free. Shall I book it?`,
        `Dá, sim. Às ${start} está livre. Posso marcar?`,
        `Sí. A las ${start} está libre. ¿Lo reservo?`,
      ),
      source: 'schedule',
    },
    {
      from: 'customer',
      at: later(time, 4),
      text: text('Yes, please.', 'Pode marcar.', 'Sí, por favor.'),
    },
    { from: 'alba', at: later(time, 4), text: confirmation, source: 'schedule' },
  ];
  const id = addConversation(ctx, {
    customer: customerKey,
    day: bookedDay,
    status: 'resolved',
    messages,
  });
  run(ctx.deps.db, 'UPDATE bookings SET conversation_id = ? WHERE id = ?', id, bookingId);
}

function seedCatalog(ctx: Ctx, ownerName: string): Map<string, string> {
  const { db, clock } = ctx.deps;
  const staff = new Map([
    ['lucia', insertTeamMember(db, ctx.businessId, ownerName, 'owner', 0)],
    ['rafa', insertTeamMember(db, ctx.businessId, 'Rafa', 'instructor', 1)],
  ]);
  DEMO_SERVICES.forEach((s, i) => {
    const id = insertService(db, ctx.businessId, {
      name: s.name,
      minutes: s.minutes,
      priceCents: s.priceCents,
      capacity: s.capacity,
      perClass: s.perClass,
      staffId: staff.get(s.staff) as string,
      active: true,
      sort: i,
    });
    ctx.serviceIds.set(s.key, id);
    ctx.prices.push({ name: s.name, priceCents: s.priceCents });
  });
  DEMO_ANSWERS.forEach((a) =>
    insertAnswer(db, ctx.businessId, { topic: a.topic, q: a.q, a: a.a }, clock.now()),
  );
  return staff;
}

/** Cria o negócio de demonstração (Ateliê Horizonte) com 10 dias de histórico, relativos ao relógio da aplicação. */
export async function seedDemo(deps: Deps, options: DemoOptions): Promise<'created' | 'exists'> {
  if (findUserByEmail(deps.db, options.email)) return 'exists';
  const now = deps.clock.now();
  const passwordHash = await hashPassword(options.password);
  inTransaction(deps.db, () => {
    const { businessId } = insertAccount(
      deps.db,
      {
        businessName: 'Ateliê Horizonte',
        userName: 'Lúcia',
        email: options.email,
        passwordHash,
        webhookKey: randomToken(16),
        isDemo: true,
      },
      now,
    );
    updateBusiness(deps.db, businessId, {
      city: 'Paraty (RJ)',
      provider: 'meta',
      onboarding_done: 1,
      closed_weekday: 1,
    });
    const ctx: Ctx = {
      deps,
      businessId,
      today: localParts(now).date,
      timezone: 'America/Sao_Paulo',
      customers: new Map(),
      serviceIds: new Map(),
      prices: [],
    };
    seedCatalog(ctx, 'Lúcia');
    for (const [key, c] of Object.entries(DEMO_CUSTOMERS))
      ctx.customers.set(
        key,
        upsertCustomer(deps.db, businessId, { phone: c.phone, name: c.name, lang: c.lang }, now),
      );
    DEMO_CONVERSATIONS.forEach((spec) => addConversation(ctx, spec));
    DEMO_SUMMARIES.forEach((row) => summaryConversation(ctx, row));
    DEMO_BOOKINGS.forEach((spec, index) => {
      const [, day, start, serviceKey, customerKey, people, origin, bookedDay] = spec;
      const bookingId = insertBooking(deps.db, businessId, {
        customerId: (ctx.customers.get(customerKey) as Customer).id,
        serviceId: ctx.serviceIds.get(serviceKey) as string,
        conversationId: null,
        date: dayDate(ctx, day),
        start,
        people,
        origin,
        createdAt: at(ctx, dayDate(ctx, bookedDay), '08:00'),
      });
      if (origin === 'alba') bookingConversation(ctx, index, spec, bookingId);
    });
  });
  return 'created';
}
