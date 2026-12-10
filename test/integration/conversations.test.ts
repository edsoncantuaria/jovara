import { afterEach, describe, expect, it, vi } from 'vitest';
import { Client, harnessWithDemo, loginDemo, NOW, registerClient } from '../helpers';

interface MessageBody {
  id: string;
  author: string;
  text: string;
  original: string | null;
  source: string | null;
  delivery: string;
  offer: { hours: string[] } | null;
  bookingId: string | null;
}
interface ConversationBody {
  conversation: {
    id: string;
    status: string;
    handoffReason: string | null;
    needsTemplate: boolean;
    windowHoursLeft: number;
  };
  messages: MessageBody[];
  bookings: Array<{ origin: string; start: string }>;
}
interface ListBody {
  conversations: Array<{
    id: string;
    status: string;
    customer: { name: string; phone: string; lang: string };
    unread: number;
  }>;
}

afterEach(() => vi.unstubAllGlobals());

async function wahaSetup() {
  const h = await harnessWithDemo();
  const demo = await loginDemo(h);
  await demo.put('/api/business', { provider: 'waha' });
  const { connection } = (await demo.get<{ connection: { webhookUrl: string } }>('/api/bootstrap'))
    .body;
  const path = new URL(connection.webhookUrl).pathname;
  let seq = 0;
  const customerSays = (text: string, from = '5521999990000@c.us', id = `wamid-${(seq += 1)}`) =>
    h.app.request(`http://alba.test${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: 'message',
        payload: {
          id,
          from,
          body: text,
          timestamp: Date.parse(NOW) / 1000,
          _data: { pushName: 'Visitante' },
        },
      }),
    });
  const conversation = async (phone = '5521999990000') => {
    const list = (await demo.get<ListBody>('/api/conversations?lang=en')).body.conversations;
    const found = list.find((c) => c.customer.phone === phone);
    if (!found) throw new Error('conversation not found');
    return (await demo.get<ConversationBody>(`/api/conversations/${found.id}?lang=en`)).body;
  };
  return { h, demo, path, customerSays, conversation };
}

describe('inbound WhatsApp messages (WAHA webhook)', () => {
  it('answers from the approved list in the language the customer wrote', async () => {
    const { customerSays, conversation } = await wahaSetup();
    expect((await customerSays('Quanto custa uma aula?')).status).toBe(200);
    const { messages, conversation: c } = await conversation();
    expect(c.status).toBe('alba');
    const reply = messages.find((m) => m.author === 'alba');
    expect(reply?.source).toBe('faq');
    expect(reply?.original).toContain('R$ 180');
    expect(reply?.original).toContain('Por pessoa');
  });

  it('never invents: unknown questions go to a person and become a gap', async () => {
    const { demo, customerSays, conversation } = await wahaSetup();
    await customerSays('Do you rent the studio for weddings in the rain forest?');
    const { conversation: c } = await conversation();
    expect(c.status).toBe('waiting');
    expect(c.handoffReason).toBe('price');
    await customerSays('Is there a kiln workshop for teenagers on Sundays?', '5521999991111@c.us');
    const other = await conversation('5521999991111');
    expect(other.conversation).toMatchObject({ status: 'waiting', handoffReason: 'no-answer' });
    const gaps = (await demo.get<{ gaps: Array<{ question: string }> }>('/api/answers')).body.gaps;
    expect(gaps.some((g) => g.question.includes('kiln workshop'))).toBe(true);
  });

  it('hands refunds to the team by rule and stays quiet afterwards', async () => {
    const { customerSays, conversation } = await wahaSetup();
    await customerSays('I want a refund please');
    await customerSays('Hello? Anyone there?');
    const { conversation: c, messages } = await conversation();
    expect(c).toMatchObject({ status: 'waiting', handoffReason: 'refund' });
    expect(messages.filter((m) => m.author === 'alba')).toHaveLength(1);
    expect(messages.filter((m) => m.author === 'customer')).toHaveLength(2);
  });

  it('ignores a webhook delivered twice', async () => {
    const { customerSays, conversation } = await wahaSetup();
    await customerSays('Where is the studio?', '5521999990000@c.us', 'same-id');
    await customerSays('Where is the studio?', '5521999990000@c.us', 'same-id');
    expect((await conversation()).messages.filter((m) => m.author === 'customer')).toHaveLength(1);
  });

  it('offers free times on "2" and books the one the customer picks', async () => {
    const { demo, customerSays, conversation } = await wahaSetup();
    await customerSays('2');
    const offered = (await conversation()).messages.find((m) => m.offer);
    expect(offered?.offer?.hours).toEqual(['15:00', '16:00']);
    await customerSays('16:00');
    const after = await conversation();
    expect(after.bookings).toEqual([expect.objectContaining({ origin: 'alba', start: '16:00' })]);
    expect(after.messages.at(-1)?.source).toBe('schedule');
    const day = (
      await demo.get<{ bookings: Array<{ start: string; origin: string }> }>(
        '/api/bookings?from=2026-12-10&to=2026-12-10',
      )
    ).body.bookings;
    expect(day.filter((b) => b.origin === 'alba' && b.start === '16:00')).toHaveLength(1);
  });

  it('reopens a resolved conversation when the customer writes again', async () => {
    const { demo, customerSays, conversation } = await wahaSetup();
    await customerSays('Where is the studio?');
    const id = (await conversation()).conversation.id;
    await demo.post(`/api/conversations/${id}/resolve`);
    await customerSays('And what about parking?');
    expect((await conversation()).conversation.status).not.toBe('resolved');
  });

  it('rejects a webhook with the wrong key', async () => {
    const { h } = await wahaSetup();
    const response = await h.app.request('http://alba.test/api/webhooks/waha/not-the-key', {
      method: 'POST',
      body: '{}',
      headers: { 'content-type': 'application/json' },
    });
    expect(response.status).toBe(404);
  });
});

describe('open questions with the language model', () => {
  it('answers from approved texts and logs the cost', async () => {
    const { h, demo, customerSays, conversation } = await wahaSetup();
    h.ai.nextAnswer = 'Yes, children from 8 can join with an adult, per the approved list.';
    await customerSays(
      'Would my nephew who is eight enjoy it, or is it too young?',
      '5521999992222@c.us',
    );
    const { messages } = await conversation('5521999992222');
    expect(messages.at(-1)).toMatchObject({ author: 'alba', source: 'ai' });
    expect(h.ai.answerCalls[0]?.approvedAnswers.join(' ')).toContain('from age 8');
    const report = (
      await demo.get<{ current: { aiCalls: number; aiCostUsd: number } }>('/api/reports?days=10')
    ).body.current;
    expect(report.aiCalls).toBe(1);
    expect(report.aiCostUsd).toBeGreaterThan(0);
  });

  it('hands off instead of sending a price nobody approved', async () => {
    const { h, customerSays, conversation } = await wahaSetup();
    h.ai.nextAnswer = 'A weekend retreat costs R$ 2.500 per person.';
    await customerSays(
      'Tell me about the weekend retreat for ceramics lovers please',
      '5521999993333@c.us',
    );
    const { conversation: c, messages } = await conversation('5521999993333');
    expect(c).toMatchObject({ status: 'waiting', handoffReason: 'price' });
    expect(messages.map((m) => m.text).join(' ')).not.toContain('2.500');
  });
});

describe('the team side', () => {
  it('takes over, replies translated and returns the chat to Alba', async () => {
    const { demo, conversation, customerSays } = await wahaSetup();
    await customerSays('I want a refund please');
    const id = (await conversation()).conversation.id;
    expect((await demo.post(`/api/conversations/${id}/take-over`)).status).toBe(200);
    const sent = await demo.post(`/api/conversations/${id}/messages`, {
      text: 'I can move your class or refund it.',
      lang: 'en',
    });
    expect(sent.status).toBe(200);
    const mine = await conversation();
    expect(mine.conversation.status).toBe('mine');
    expect(mine.messages.at(-1)).toMatchObject({ author: 'team', delivery: 'demo' });
    expect((await demo.post(`/api/conversations/${id}/return`)).status).toBe(200);
    expect((await conversation()).conversation.status).toBe('alba');
    expect((await conversation()).messages.filter((m) => m.author === 'system')).toHaveLength(2);
  });

  it('only lets the team write after taking over, and only inside the window on the official API', async () => {
    const { demo } = await wahaSetup();
    const list = (await demo.get<ListBody>('/api/conversations?lang=en')).body.conversations;
    const waiting = list.find((c) => c.status === 'waiting') as ListBody['conversations'][number];
    expect(
      (await demo.post(`/api/conversations/${waiting.id}/messages`, { text: 'Hi', lang: 'en' }))
        .status,
    ).toBe(409);
    await demo.put('/api/business', { provider: 'meta' });
    await demo.post(`/api/conversations/${waiting.id}/take-over`);
    const old = list.find(
      (c) => c.customer.name === 'Tom Becker',
    ) as ListBody['conversations'][number];
    await demo.post(`/api/conversations/${old.id}/take-over`);
    const late = await demo.post(`/api/conversations/${old.id}/messages`, {
      text: 'Hi Tom',
      lang: 'en',
    });
    expect(late.status).toBe(422);
    expect(late.body.error).toBe('window_closed');
    expect(
      (
        await demo.post(`/api/conversations/${old.id}/template`, {
          text: 'Hello! May we continue?',
        })
      ).status,
    ).toBe(200);
  });

  it('previews a translation of the draft and keeps the edited text the customer receives', async () => {
    const { h, demo, conversation, customerSays } = await wahaSetup();
    await customerSays('Quero reembolso');
    const id = (await conversation()).conversation.id;
    await demo.post(`/api/conversations/${id}/take-over`);
    const preview = await demo.post<{ available: boolean; text: string }>(
      `/api/conversations/${id}/translate`,
      { text: 'We can refund you.', to: 'pt' },
    );
    expect(preview.body).toEqual({ available: true, text: '[pt] We can refund you.' });
    await demo.post(`/api/conversations/${id}/messages`, {
      text: 'Podemos devolver o valor, tudo bem?',
      lang: 'pt',
      authored: { lang: 'en', text: 'We can refund you.' },
    });
    const sent = (await conversation()).messages.find((m) => m.author === 'team');
    expect(sent?.text).toBe('We can refund you.');
    expect(sent?.original).toBe('Podemos devolver o valor, tudo bem?');
    h.ai.available = false;
    expect(
      (
        await demo.post<{ available: boolean }>(`/api/conversations/${id}/translate`, {
          text: 'x',
          to: 'pt',
        })
      ).body.available,
    ).toBe(false);
  });

  it('confirms an offered time from the team side and tells the customer in their language', async () => {
    const { demo } = await wahaSetup();
    const list = (await demo.get<ListBody>('/api/conversations?lang=en')).body.conversations;
    const camila = list.find((c) =>
      c.customer.name.startsWith('Camila'),
    ) as ListBody['conversations'][number];
    const detail = (await demo.get<ConversationBody>(`/api/conversations/${camila.id}?lang=en`))
      .body;
    const offer = detail.messages.find((m) => m.offer) as MessageBody;
    expect(
      (
        await demo.post(`/api/conversations/${camila.id}/book`, {
          messageId: offer.id,
          start: '17:00',
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await demo.post(`/api/conversations/${camila.id}/book`, {
          messageId: offer.id,
          start: '14:00',
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await demo.post(`/api/conversations/${camila.id}/book`, {
          messageId: offer.id,
          start: '16:00',
        })
      ).status,
    ).toBe(404);
    const after = (await demo.get<ConversationBody>(`/api/conversations/${camila.id}?lang=es`))
      .body;
    expect(after.messages.at(-1)?.text).toContain('Reservado');
  });

  it("keeps one business's conversations away from another", async () => {
    const { h, demo } = await wahaSetup();
    const stranger = await registerClient(h, 'stranger@example.com');
    const id =
      (await demo.get<ListBody>('/api/conversations?lang=en')).body.conversations[0]?.id ?? '';
    expect((await stranger.get(`/api/conversations/${id}`)).status).toBe(404);
    expect((await stranger.post(`/api/conversations/${id}/take-over`)).status).toBe(404);
    expect(
      (await stranger.get<ListBody>('/api/conversations?lang=en')).body.conversations,
    ).toHaveLength(0);
  });
});

describe('sending through the provider', () => {
  it('posts to WAHA with the API key and records delivery', async () => {
    const calls: Array<{ url: string; body: string; key: string | null }> = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body), key: new Headers(init.headers).get('x-api-key') });
      return new Response('{}', { status: 201 });
    });
    const h = await harnessWithDemo({ WAHA_URL: 'http://waha.local:3000', WAHA_API_KEY: 'k-test' });
    const owner = await registerClient(h, 'sender@example.com');
    await owner.put('/api/business', { provider: 'waha' });
    const key = new URL(
      (await owner.get<{ connection: { webhookUrl: string } }>('/api/bootstrap')).body.connection
        .webhookUrl,
    ).pathname;
    await h.app.request(`http://alba.test${key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: 'message',
        payload: { id: 'a1', from: '5511988887777@c.us', body: 'hi' },
      }),
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ url: 'http://waha.local:3000/api/sendText', key: 'k-test' });
    expect(JSON.parse(calls[0]?.body ?? '{}')).toMatchObject({ chatId: '5511988887777@c.us' });
    const list = (await owner.get<ListBody>('/api/conversations?lang=en')).body.conversations;
    const detail = (await owner.get<ConversationBody>(`/api/conversations/${list[0]?.id}?lang=en`))
      .body;
    expect(detail.messages.at(-1)?.delivery).toBe('sent');
  });

  it('marks the message as not delivered when the provider is down', async () => {
    vi.stubGlobal('fetch', async () => new Response('boom', { status: 500 }));
    const h = await harnessWithDemo({ WAHA_URL: 'http://waha.local:3000' });
    const owner = await registerClient(h, 'sender@example.com');
    await owner.put('/api/business', { provider: 'waha' });
    const key = new URL((await bootstrapConnection(owner)).webhookUrl).pathname;
    await h.app.request(`http://alba.test${key}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        event: 'message',
        payload: { id: 'a1', from: '5511988887777@c.us', body: 'hi' },
      }),
    });
    const list = (await owner.get<ListBody>('/api/conversations?lang=en')).body.conversations;
    const detail = (await owner.get<ConversationBody>(`/api/conversations/${list[0]?.id}?lang=en`))
      .body;
    expect(detail.messages.at(-1)?.delivery).toBe('failed');
  });
});

const bootstrapConnection = async (client: Client) =>
  (await client.get<{ connection: { webhookUrl: string } }>('/api/bootstrap')).body.connection;
