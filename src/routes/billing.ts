import { Hono } from 'hono';
import type { Deps } from '../deps';
import {
  cancelInvoice,
  listReceipts,
  purchase,
  purchaseInput,
  startCheckout,
  type BillingError,
} from '../services/billing';
import { fail, readBody, type AppEnv, type Ctx } from './http';

const STATUS: Record<BillingError, 400 | 404 | 409 | 429 | 502 | 503> = {
  invalid_installments: 400,
  invalid_partial: 400,
  not_configured: 503,
  checkout_unavailable: 502,
  part_not_found: 404,
  already_paid: 409,
  part_cancelled: 409,
  invoice_not_found: 404,
  nothing_to_cancel: 409,
  rate_limited: 429,
};

export function billingRoutes(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const failWith = (c: Ctx, error: BillingError) => fail(c, STATUS[error], error);

  app.get('/receipts', (c) => c.json({ receipts: listReceipts(deps, c.get('business')) }));

  app.post('/purchase', async (c) => {
    const body = await readBody(c, purchaseInput);
    if ('response' in body) return body.response;
    const result = await purchase(deps, c.get('business'), body.data);
    return 'error' in result ? failWith(c, result.error) : c.json(result, 201);
  });

  app.post('/parts/:id/pay', async (c) => {
    const result = await startCheckout(deps, c.get('business'), c.req.param('id'));
    return 'error' in result ? failWith(c, result.error) : c.json(result);
  });

  app.post('/invoices/:id/cancel', (c) => {
    const result = cancelInvoice(deps, c.get('business'), c.req.param('id'));
    return 'error' in result ? failWith(c, result.error) : c.json(result);
  });

  return app;
}
