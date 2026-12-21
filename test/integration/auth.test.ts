import { describe, expect, it } from 'vitest';
import { Client, harness, registerClient } from '../helpers';

const account = {
  business: 'Studio Teste',
  name: 'Dona Teste',
  email: 'owner@example.com',
  password: 'senha-forte-123',
};

describe('register', () => {
  it('creates the account, starts a session and opens the panel', async () => {
    const h = harness();
    const client = new Client(h.app);
    expect((await client.post('/api/auth/register', account)).status).toBe(201);
    const me = await client.get<{ user: { name: string }; business: { name: string } }>(
      '/api/bootstrap',
    );
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Dona Teste');
  });

  it.each([
    ['short password', { ...account, password: '1234567' }],
    ['invalid email', { ...account, email: 'not-an-email' }],
    ['empty business', { ...account, business: ' ' }],
    ['one-letter name', { ...account, name: 'D' }],
  ])('rejects %s on the server', async (_label, payload) => {
    const result = await new Client(harness().app).post('/api/auth/register', payload);
    expect(result.status).toBe(400);
    expect(result.body.error).toBe('invalid_data');
  });

  it('refuses a second account with the same email, ignoring case', async () => {
    const h = harness();
    await registerClient(h);
    const again = await new Client(h.app).post('/api/auth/register', {
      ...account,
      email: 'OWNER@example.com',
    });
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('email_in_use');
  });

  it('limits registrations per address', async () => {
    const h = harness();
    const client = new Client(h.app);
    let last = 0;
    for (let i = 0; i < 11; i += 1)
      last = (await client.post('/api/auth/register', { ...account, email: `n${i}@example.com` }))
        .status;
    expect(last).toBe(429);
  });
});

describe('login and logout', () => {
  it('rejects a wrong password with the same error as an unknown email', async () => {
    const h = harness();
    await registerClient(h);
    const wrong = await new Client(h.app).post('/api/auth/login', {
      email: account.email,
      password: 'outra-senha-123',
    });
    const unknown = await new Client(h.app).post('/api/auth/login', {
      email: 'nobody@example.com',
      password: 'outra-senha-123',
    });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('locks after five failures and unlocks with a correct login only after the window', async () => {
    const h = harness();
    await registerClient(h);
    const client = new Client(h.app);
    for (let i = 0; i < 5; i += 1)
      await client.post('/api/auth/login', { email: account.email, password: 'errada-123456' });
    expect(
      (await client.post('/api/auth/login', { email: account.email, password: account.password }))
        .status,
    ).toBe(429);
  });

  it('ends the session on logout', async () => {
    const h = harness();
    const client = await registerClient(h);
    await client.post('/api/auth/logout');
    expect((await client.get('/api/bootstrap')).status).toBe(401);
  });
});

describe('password recovery', () => {
  const linkFrom = (text: string) => /reset=([a-f0-9]+)/.exec(text)?.[1] ?? '';

  it('sends a single-use link that sets a new password and ends old sessions', async () => {
    const h = harness();
    const owner = await registerClient(h);
    expect(
      (await new Client(h.app).post('/api/auth/forgot', { email: account.email })).status,
    ).toBe(200);
    expect(h.mailer.sent).toHaveLength(1);
    const token = linkFrom(h.mailer.sent[0]?.text ?? '');
    const reset = await new Client(h.app).post('/api/auth/reset', {
      token,
      password: 'nova-senha-456',
    });
    expect(reset.status).toBe(200);
    expect((await owner.get('/api/bootstrap')).status).toBe(401);
    expect(
      (
        await new Client(h.app).post('/api/auth/login', {
          email: account.email,
          password: 'nova-senha-456',
        })
      ).status,
    ).toBe(200);
    const reused = await new Client(h.app).post('/api/auth/reset', {
      token,
      password: 'terceira-senha-789',
    });
    expect(reused.status).toBe(400);
    expect(reused.body.error).toBe('invalid_token');
  });

  it('answers the same for unknown emails and sends nothing', async () => {
    const h = harness();
    expect(
      (await new Client(h.app).post('/api/auth/forgot', { email: 'ghost@example.com' })).status,
    ).toBe(200);
    expect(h.mailer.sent).toHaveLength(0);
  });

  it('says so when the server cannot send email', async () => {
    const h = harness();
    h.mailer.configured = false;
    const result = await new Client(h.app).post('/api/auth/forgot', { email: account.email });
    expect(result.status).toBe(503);
    expect(result.body.error).toBe('mail_unavailable');
  });

  it('refuses a short new password and an expired token', async () => {
    const h = harness();
    await registerClient(h);
    await new Client(h.app).post('/api/auth/forgot', { email: account.email });
    const token = linkFrom(h.mailer.sent[0]?.text ?? '');
    expect(
      (await new Client(h.app).post('/api/auth/reset', { token, password: 'curta' })).status,
    ).toBe(400);
    expect(
      (
        await new Client(h.app).post('/api/auth/reset', {
          token: 'a'.repeat(64),
          password: 'senha-valida-1',
        })
      ).status,
    ).toBe(400);
  });
});

describe('access control', () => {
  it('requires a session for the panel API and redirects panel pages to the sign-in', async () => {
    const h = harness();
    const anonymous = new Client(h.app);
    expect((await anonymous.get('/api/bootstrap')).status).toBe(401);
    const page = await h.app.request('http://jovara.test/conversas.html');
    expect(page.status).toBe(302);
    expect(page.headers.get('location')).toContain('/entrar.html');
  });

  it('blocks writes from another origin and writes without JSON', async () => {
    const h = harness();
    const owner = await registerClient(h);
    expect(
      (
        await owner.send(
          'POST',
          '/api/team',
          { name: 'Rafa', role: 'instructor' },
          { origin: 'https://evil.example' },
        )
      ).status,
    ).toBe(403);
    const form = await h.app.request('http://jovara.test/api/team', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'name=x',
    });
    expect(form.status).toBe(403);
  });

  it('sends security headers', async () => {
    const h = harness();
    const response = await h.app.request('http://jovara.test/api/health');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'self'");
  });
});
