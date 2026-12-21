import { Hono } from 'hono';
import { z } from 'zod';
import { getConversation, listConversationRows } from '../data/conversations';
import { listBookings } from '../data/bookings';
import { isLang, type Lang } from '../domain/languages';
import type { Deps } from '../deps';
import {
  addNote,
  bookFromOffer,
  bookOfferInput,
  loadConversation,
  markRead,
  noteInput,
  sendInput,
  sendStaffMessage,
  sendTemplate,
  transition,
  type ActionError,
  type Transition,
} from '../services/conversation-actions';
import { conversationDetail, listConversationDtos } from '../services/conversation-view';
import { translateDraft } from '../services/translation';
import { fail, readBody, type AppEnv, type Ctx } from './http';

const STATUS_BY_ERROR: Record<ActionError, 404 | 409 | 422> = {
  not_found: 404,
  not_yours: 409,
  window_closed: 422,
  empty: 422,
  offer_not_found: 404,
  service_not_found: 404,
  customer_not_found: 404,
  booking_not_found: 404,
  slot_unavailable: 409,
  invalid_people: 422,
  already_cancelled: 409,
  already_closed: 409,
  too_early: 409,
};

const translateInput = z.object({
  text: z.string().trim().min(1).max(1000),
  to: z.string().refine(isLang),
});
const templateInput = z.object({ text: z.string().trim().min(1).max(300) });
const TRANSITIONS: Array<[string, Transition]> = [
  ['take-over', 'take_over'],
  ['return', 'return'],
  ['resolve', 'resolve'],
  ['reopen', 'reopen'],
];

const viewLang = (c: Ctx): Lang => {
  const lang = c.req.query('lang');
  return isLang(lang) ? lang : 'en';
};

export function conversationRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const answer = (c: Ctx, result: 'ok' | ActionError) =>
    result === 'ok' ? c.json({ ok: true }) : fail(c, STATUS_BY_ERROR[result], result);

  app.get('/', (c) => {
    const business = c.get('business');
    const rows = listConversationRows(deps.db, business.id);
    return c.json({ conversations: listConversationDtos(deps, business, rows, viewLang(c)) });
  });

  app.get('/:id', async (c) => {
    const business = c.get('business');
    const conversation = getConversation(deps.db, business.id, c.req.param('id'));
    const detail =
      conversation && (await conversationDetail(deps, business, conversation, viewLang(c)));
    if (!conversation || !detail) return fail(c, 404, 'not_found');
    const bookings = listBookings(deps.db, business.id, { customerId: conversation.customerId });
    return c.json({ ...detail, bookings });
  });

  for (const [path, action] of TRANSITIONS) {
    app.post(`/:id/${path}`, (c) =>
      answer(c, transition(deps, c.get('business'), c.req.param('id'), action)),
    );
  }

  app.post('/:id/read', (c) =>
    markRead(deps, c.get('business'), c.req.param('id'))
      ? c.json({ ok: true })
      : fail(c, 404, 'not_found'),
  );

  app.post('/:id/translate', async (c) => {
    const body = await readBody(c, translateInput);
    if ('response' in body) return body.response;
    if (!loadConversation(deps, c.get('business'), c.req.param('id')))
      return fail(c, 404, 'not_found');
    return c.json(
      await translateDraft(deps, c.get('business'), body.data.text, body.data.to as Lang),
    );
  });

  app.post('/:id/messages', async (c) => {
    const body = await readBody(c, sendInput);
    if ('response' in body) return body.response;
    return answer(c, await sendStaffMessage(deps, c.get('business'), c.req.param('id'), body.data));
  });

  app.post('/:id/notes', async (c) => {
    const body = await readBody(c, noteInput);
    if ('response' in body) return body.response;
    return answer(c, addNote(deps, c.get('business'), c.req.param('id'), body.data));
  });

  app.post('/:id/template', async (c) => {
    const body = await readBody(c, templateInput);
    if ('response' in body) return body.response;
    return answer(
      c,
      await sendTemplate(deps, c.get('business'), c.req.param('id'), body.data.text),
    );
  });

  app.post('/:id/book', async (c) => {
    const body = await readBody(c, bookOfferInput);
    if ('response' in body) return body.response;
    return answer(c, await bookFromOffer(deps, c.get('business'), c.req.param('id'), body.data));
  });

  return app;
}
