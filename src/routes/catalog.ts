import { Hono } from 'hono';
import { z } from 'zod';
import {
  getAnswer,
  insertAnswer,
  insertService,
  listAnswers,
  listServices,
  listTeam,
  updateAnswer,
  updateService,
} from '../data/catalog';
import { closeGap, listOpenGaps } from '../data/conversations';
import type { Deps } from '../deps';
import { fail, readBody, type AppEnv } from './http';

const text = (max: number) => z.string().trim().max(max);
const localized = (max: number) => z.object({ en: text(max), pt: text(max), es: text(max) });

const answerInput = z
  .object({
    q: localized(140),
    a: localized(500),
    keywords: text(200).default(''),
    gapId: z.string().optional(),
  })
  .refine((v) => v.q.en.length > 0 && v.a.en.length > 0, {
    message: 'english_required',
    path: ['q'],
  });

const serviceInput = z.object({
  name: z.object({ en: text(60).min(2), pt: text(60), es: text(60) }),
  minutes: z.number().int().min(15).max(480),
  priceCents: z.number().int().min(100).max(500_000),
  capacity: z.number().int().min(1).max(30),
  perClass: z.boolean().default(false),
  staffId: z.string().min(1),
  photoUrl: z
    .string()
    .trim()
    .max(360_000)
    .refine(
      (v) => v === '' || /^https:\/\//.test(v) || /^data:image\/(png|jpeg|webp);base64,/.test(v),
    )
    .default(''),
});
const servicePatch = z.object({
  priceCents: serviceInput.shape.priceCents,
  capacity: serviceInput.shape.capacity,
  photoUrl: serviceInput.shape.photoUrl.optional(),
});

export function catalogRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();

  app.get('/services', (c) => c.json({ services: listServices(deps.db, c.get('business').id) }));

  app.post('/services', async (c) => {
    const body = await readBody(c, serviceInput);
    if ('response' in body) return body.response;
    const business = c.get('business');
    if (!listTeam(deps.db, business.id).some((p) => p.id === body.data.staffId))
      return fail(c, 400, 'staff_not_found');
    const { name } = body.data;
    const id = insertService(deps.db, business.id, {
      ...body.data,
      name: { en: name.en, pt: name.pt || name.en, es: name.es || name.en },
      active: true,
      sort: listServices(deps.db, business.id).length,
    });
    return c.json({ id }, 201);
  });

  app.put('/services/:id', async (c) => {
    const body = await readBody(c, servicePatch);
    if ('response' in body) return body.response;
    return updateService(deps.db, c.get('business').id, c.req.param('id'), body.data)
      ? c.json({ ok: true })
      : fail(c, 404, 'not_found');
  });

  app.get('/answers', (c) =>
    c.json({
      answers: listAnswers(deps.db, c.get('business').id),
      gaps: listOpenGaps(deps.db, c.get('business').id),
    }),
  );

  app.post('/answers', async (c) => {
    const body = await readBody(c, answerInput);
    if ('response' in body) return body.response;
    const businessId = c.get('business').id;
    const { gapId, ...input } = body.data;
    const id = insertAnswer(deps.db, businessId, input, deps.clock.now());
    if (gapId) closeGap(deps.db, businessId, gapId);
    return c.json({ id }, 201);
  });

  app.put('/answers/:id', async (c) => {
    const body = await readBody(c, answerInput);
    if ('response' in body) return body.response;
    const businessId = c.get('business').id;
    const id = c.req.param('id');
    if (!getAnswer(deps.db, businessId, id)) return fail(c, 404, 'not_found');
    updateAnswer(deps.db, businessId, id, body.data, deps.clock.now());
    return c.json({ ok: true });
  });

  return app;
}
