import { afterEach, describe, expect, it, vi } from 'vitest';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { harness, registerClient, WAHA_HMAC_KEY, wahaPost, type Harness } from '../helpers';

afterEach(() => vi.unstubAllGlobals());

const META = {
  META_ACCESS_TOKEN: 'meta-token',
  META_APP_SECRET: 'app-secret',
  META_VERIFY_TOKEN: 'verify-me',
  META_API_BASE: 'http://graph.local',
};

const webhookPath = async (client: Awaited<ReturnType<typeof registerClient>>) =>
  new URL(
    (await client.get<{ connection: { webhookUrl: string } }>('/api/bootstrap')).body.connection
      .webhookUrl,
  ).pathname;

const row = (h: Harness) =>
  h.deps.db
    .prepare(
      "SELECT delivery, delivered_at AS delivered, read_at AS seen, failed_at AS failed FROM messages WHERE author = 'alba'",
    )
    .get() as {
    delivery: string;
    delivered: number | null;
    seen: number | null;
    failed: number | null;
  };

const hello = { event: 'message', payload: { id: 'in-1', from: '5511988887777@c.us', body: 'hi' } };

describe('WAHA webhook signature and receipts', () => {
  async function setup(env: Record<string, string>) {
    vi.stubGlobal('fetch', async () => Response.json({ id: 'true_out_1' }, { status: 201 }));
    const h = harness({ WAHA_URL: 'http://waha.local', ...env });
    const owner = await registerClient(h);
    await owner.put('/api/business', { provider: 'waha' });
    return { h, path: await webhookPath(owner) };
  }

  it('refuses unsigned or wrongly signed events and stores nothing', async () => {
    const { h, path } = await setup({ WAHA_HMAC_KEY });
    const unsigned = await h.app.request(`http://jovara.test${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(hello),
    });
    expect(unsigned.status).toBe(401);
    expect((await wahaPost(h.app, path, hello, 'other-key')).status).toBe(401);
    expect(h.deps.db.prepare('SELECT COUNT(*) AS n FROM messages').get()).toEqual({ n: 0 });
  });

  it('answers 503 while the signing key is not configured', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { h, path } = await setup({});
    expect((await wahaPost(h.app, path, hello)).status).toBe(503);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('records delivered and read receipts of an outgoing message', async () => {
    const { h, path } = await setup({ WAHA_HMAC_KEY });
    await wahaPost(h.app, path, hello);
    expect(row(h)).toMatchObject({ delivery: 'sent', delivered: null, seen: null });
    const ack = (level: number) =>
      wahaPost(h.app, path, { event: 'message.ack', payload: { id: 'true_out_1', ack: level } });
    await ack(2);
    expect(row(h).delivered).not.toBeNull();
    expect(row(h).seen).toBeNull();
    await ack(3);
    expect(row(h).seen).not.toBeNull();
    await ack(-1);
    expect(row(h).delivery).toBe('failed');
  });
});

describe('Meta Cloud API webhook', () => {
  const sign = (h: Harness, payload: unknown, secret = META.META_APP_SECRET) => {
    const body = JSON.stringify(payload);
    return h.app.request('http://jovara.test/api/webhooks/meta', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-hub-signature-256': `sha256=${hmacSha256Hex(secret, body)}`,
      },
      body,
    });
  };
  const envelope = (value: Record<string, unknown>) => ({
    object: 'whatsapp_business_account',
    entry: [
      {
        changes: [
          { field: 'messages', value: { metadata: { phone_number_id: '1055' }, ...value } },
        ],
      },
    ],
  });
  const text = envelope({
    messages: [{ id: 'wamid.in', from: '5511988887777', type: 'text', text: { body: 'hi' } }],
  });

  async function setup() {
    const sent: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      sent.push(url);
      return Response.json({ messages: [{ id: 'wamid.out' }] });
    });
    const h = harness(META);
    const owner = await registerClient(h);
    await owner.put('/api/business', { provider: 'meta', phoneNumberId: '1055' });
    return { h, sent };
  }

  it('echoes the challenge only for the right verify token', async () => {
    const h = harness(META);
    const get = (token: string) =>
      h.app.request(
        `http://jovara.test/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=42`,
      );
    expect(await (await get('verify-me')).text()).toBe('42');
    expect((await get('nope')).status).toBe(403);
  });

  it('rejects a bad signature and replies through the Cloud API when it is valid', async () => {
    const { h, sent } = await setup();
    expect((await sign(h, text, 'wrong')).status).toBe(401);
    expect(sent).toHaveLength(0);
    expect((await sign(h, text)).status).toBe(200);
    expect(sent).toEqual(['http://graph.local/v27.0/1055/messages']);
    expect(row(h).delivery).toBe('sent');
  });

  it('updates the message state from the status notifications', async () => {
    const { h } = await setup();
    await sign(h, text);
    await sign(h, envelope({ statuses: [{ id: 'wamid.out', status: 'read' }] }));
    expect(row(h).seen).not.toBeNull();
    await sign(h, envelope({ statuses: [{ id: 'wamid.out', status: 'failed' }] }));
    expect(row(h)).toMatchObject({ delivery: 'failed' });
    expect(row(h).failed).not.toBeNull();
  });

  it('does not let a second account claim the same phone number', async () => {
    const { h } = await setup();
    const other = await registerClient(h, 'other@example.com');
    const claim = await other.put('/api/business', { provider: 'meta', phoneNumberId: '1055' });
    expect(claim.status).toBe(409);
  });
});
