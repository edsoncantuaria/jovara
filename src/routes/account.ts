import { Hono } from 'hono';
import { z } from 'zod';
import { isConfigured as paymentsConfigured } from '../billing/mercadopago';
import { phoneNumberTaken, updateBusiness } from '../data/businesses';
import { insertTeamMember, listServices, listTeam } from '../data/catalog';
import { listCustomers } from '../data/customers';
import { inTransaction } from '../db/connection';
import { LANGS } from '../domain/languages';
import type { Deps } from '../deps';
import { localParts } from '../lib/time';
import { providerFor } from '../providers';
import { listConversationRows, listOpenGaps } from '../data/conversations';
import { listBookings } from '../data/bookings';
import { fail, readBody, type AppEnv } from './http';

const businessInput = z
  .object({
    name: z.string().trim().min(2).max(80),
    city: z.string().trim().max(60),
    assistantName: z.string().trim().min(2).max(24),
    assistantTone: z.enum(['warm', 'direct', 'formal']),
    languages: z.array(z.enum(LANGS)).min(1).max(3),
    provider: z.enum(['waha', 'meta']),
    phoneNumberId: z
      .string()
      .trim()
      .regex(/^\d{0,30}$/),
    opensHour: z.number().int().min(0).max(23),
    closesHour: z.number().int().min(1).max(24),
    closedWeekday: z.number().int().min(0).max(6).nullable(),
    onboardingDone: z.boolean(),
  })
  .partial();

const teamInput = z.object({
  name: z.string().trim().min(2).max(60),
  role: z.enum(['instructor', 'staff']),
});

export function accountRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/bootstrap', (c) => {
    const { business, user } = { business: c.get('business'), user: c.get('user') };
    const { date, time } = localParts(deps.clock.now(), business.timezone);
    const provider = providerFor(business.provider);
    const waitingCount = listConversationRows(deps.db, business.id).filter(
      (row) => row.status === 'waiting' || row.unread > 0,
    ).length;
    const bookingsToday = listBookings(deps.db, business.id, { from: date, to: date }).filter(
      (b) => b.status === 'confirmed',
    ).length;
    return c.json({
      user: { name: user.name, email: user.email },
      business: {
        name: business.name,
        city: business.city,
        timezone: business.timezone,
        demo: Boolean(business.isDemo),
        provider: business.provider,
        phoneNumberId: business.phoneNumberId,
        opensHour: business.opensHour,
        closesHour: business.closesHour,
        closedWeekday: business.closedWeekday,
        onboardingDone: Boolean(business.onboardingDone),
        plan: business.planId,
        planStatus: business.planStatus,
        languages: business.languages.split(','),
      },
      assistant: { name: business.assistantName, tone: business.assistantTone },
      connection: {
        webhookUrl:
          business.provider === 'waha'
            ? `${deps.config.appUrl}/api/webhooks/waha/${business.webhookKey}`
            : `${deps.config.appUrl}/api/webhooks/meta`,
        configured: provider.isConfigured({
          config: deps.config,
          phoneNumberId: business.phoneNumberId,
        }),
        windowRule: provider.enforces24hWindow,
      },
      team: listTeam(deps.db, business.id),
      services: listServices(deps.db, business.id),
      customers: listCustomers(deps.db, business.id),
      today: date,
      now: time,
      attention: waitingCount,
      counts: {
        attention: waitingCount,
        bookingsToday,
        gaps: listOpenGaps(deps.db, business.id).length,
      },
      features: {
        translation: deps.ai.available,
        payments: paymentsConfigured(deps.config),
        mail: deps.mailer.configured,
      },
      plans: deps.config.plans,
    });
  });

  app.put('/business', async (c) => {
    const body = await readBody(c, businessInput);
    if ('response' in body) return body.response;
    const d = body.data;
    const business = c.get('business');
    if ((d.opensHour ?? business.opensHour) >= (d.closesHour ?? business.closesHour))
      return fail(c, 400, 'invalid_hours');
    if (d.phoneNumberId && phoneNumberTaken(deps.db, d.phoneNumberId, business.id))
      return fail(c, 409, 'phone_number_taken');
    updateBusiness(deps.db, business.id, {
      name: d.name,
      city: d.city,
      assistant_name: d.assistantName,
      assistant_tone: d.assistantTone,
      languages: d.languages?.join(','),
      provider: d.provider,
      phone_number_id: d.phoneNumberId,
      onboarding_done: d.onboardingDone === undefined ? undefined : Number(d.onboardingDone),
      opens_hour: d.opensHour,
      closes_hour: d.closesHour,
      closed_weekday: d.closedWeekday,
    });
    return c.json({ ok: true });
  });

  app.post('/team', async (c) => {
    const body = await readBody(c, teamInput);
    if ('response' in body) return body.response;
    const id = inTransaction(deps.db, () =>
      insertTeamMember(
        deps.db,
        c.get('business').id,
        body.data.name,
        body.data.role,
        listTeam(deps.db, c.get('business').id).length,
      ),
    );
    return c.json({ id }, 201);
  });

  return app;
}
