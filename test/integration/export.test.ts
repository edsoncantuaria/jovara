import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from '../../src/lib/csv';
import { bootstrap, harness, harnessWithDemo, loginDemo, registerClient } from '../helpers';

describe('csv cells', () => {
  it.each(['=1+1', '+55 21 99999', '-2', '@cmd', '\tx'])(
    'neutralises the formula start of %j',
    (v) => {
      expect(csvCell(v).replace(/^"/, '')[0]).toBe("'");
    },
  );
  it('quotes commas, quotes and line breaks and leaves plain text alone', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('plain')).toBe('plain');
    expect(toCsv([['a', 1, null]])).toBe('a,1,\r\n');
  });
});

describe('account export', () => {
  it('downloads the full account as JSON without credentials', async () => {
    const h = await harnessWithDemo({ WAHA_HMAC_KEY: 'super-secret-hmac' });
    const demo = await loginDemo(h);
    const reply = await h.app.request('http://jovara.test/api/export/account.json', {
      headers: { cookie: await cookieOf(demo) },
    });
    expect(reply.headers.get('content-disposition')).toMatch(
      /^attachment; filename="jovara-backup-2026-12-10\.json"$/,
    );
    const text = await reply.text();
    const data = JSON.parse(text);
    expect(Object.keys(data)).toEqual(
      expect.arrayContaining([
        'business',
        'services',
        'answers',
        'customers',
        'conversations',
        'bookings',
        'receipts',
      ]),
    );
    expect(data.conversations.length).toBeGreaterThan(0);
    expect(data.conversations[0].messages.length).toBeGreaterThan(0);
    for (const secret of [
      'super-secret-hmac',
      'password',
      'token_hash',
      'webhookKey',
      'webhook_key',
    ])
      expect(text).not.toContain(secret);
  });

  it('exports bookings and conversations as CSV with injected formulas neutralised', async () => {
    const h = await harnessWithDemo();
    const demo = await loginDemo(h);
    const data = await bootstrap(demo);
    const wheel = data.services[0];
    const created = await demo.post('/api/bookings', {
      newCustomer: { name: '=HYPERLINK("http://evil")', phone: '5521999990000', lang: 'pt' },
      serviceId: wheel?.id,
      date: '2026-12-16',
      start: '10:00',
      people: 1,
    });
    expect(created.status).toBe(201);
    const bookings = (await demo.get<{ text: string }>('/api/export/bookings.csv?lang=pt')).body
      .text;
    expect(bookings.split('\r\n')[0]).toBe(
      'id,date,start,service,people,customer,phone,status,outcome,refund,origin,created_at',
    );
    expect(bookings).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(bookings).not.toMatch(/,=HYPERLINK/);
    const conversations = (await demo.get<{ text: string }>('/api/export/conversations.csv')).body
      .text;
    expect(conversations.split('\r\n')[0]).toContain('customer,phone,language,status');
    expect(conversations.trim().split('\r\n').length).toBeGreaterThan(1);
  });

  it('isolates accounts: a new account exports only its own empty data', async () => {
    const h = await harnessWithDemo();
    const owner = await registerClient(h);
    const json = (
      await owner.get<{ customers: unknown[]; bookings: unknown[]; conversations: unknown[] }>(
        '/api/export/account.json',
      )
    ).body;
    expect(json.customers).toHaveLength(0);
    expect(json.bookings).toHaveLength(0);
    expect(json.conversations).toHaveLength(0);
    const csv = (await owner.get<{ text: string }>('/api/export/bookings.csv')).body.text;
    expect(csv.trim().split('\r\n')).toHaveLength(1);
  });

  it('requires a session', async () => {
    const h = harness();
    for (const path of ['account.json', 'bookings.csv', 'conversations.csv'])
      expect((await h.app.request(`http://jovara.test/api/export/${path}`)).status).toBe(401);
  });
});

async function cookieOf(client: unknown): Promise<string> {
  return (client as { cookie: string }).cookie;
}
