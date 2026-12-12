import { expect, test } from '@playwright/test';
import {
  inboundWhatsapp,
  lastMailTo,
  loginAs,
  registerAccount,
  STUB,
  uniqueEmail,
} from './support';

const PASSWORD = 'correct-horse-battery';

test('sign up, set up, serve a client on WhatsApp, book, and pay the plan in parts', async ({
  page,
  request,
}) => {
  const email = uniqueEmail('flow');

  await test.step('sign up with the screen', async () => {
    await page.goto('/entrar.html?modo=criar');
    await page.getByLabel('Business name').fill('Casa da Argila');
    await page.getByLabel('Your name').fill('Marta Silva');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel(/^Password/).fill(PASSWORD);
    await page.getByRole('button', { name: /Create account/ }).click();
    await expect(page).toHaveURL(/comecar\.html/);
  });

  await test.step('finish onboarding', async () => {
    await page.getByLabel('City').fill('Paraty');
    for (let step = 0; step < 4; step += 1)
      await page.getByRole('button', { name: /Continue/ }).click();
    await page.getByRole('button', { name: /Finish and add my first service/ }).click();
    await expect(page).toHaveURL(/servicos\.html/);
  });

  await test.step('add a service', async () => {
    await page.getByRole('button', { name: /New service/ }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel('Name (EN)').fill('Clay workshop');
    await dialog.getByLabel('Price in reais').fill('120');
    await dialog.getByLabel('Capacity').fill('3');
    await dialog.getByRole('button', { name: 'Add service' }).click();
    await expect(page.getByRole('cell', { name: 'Clay workshop', exact: true })).toBeVisible();
    await expect(page.getByText(/R\$\s?120\.00/)).toBeVisible();
  });

  const bootstrap = (await (await page.request.get('/api/bootstrap')).json()) as {
    connection: { webhookUrl: string };
  };
  const webhook = bootstrap.connection.webhookUrl.replace(/^https?:\/\/[^/]+/, '');

  await test.step('a client asks for times on WhatsApp and Trivon offers them', async () => {
    await inboundWhatsapp(request, webhook, {
      phone: '5524999990001',
      name: 'Rosa Prado',
      text: 'Hi',
      id: 'wa-1',
    });
    await inboundWhatsapp(request, webhook, {
      phone: '5524999990001',
      name: 'Rosa Prado',
      text: '2',
      id: 'wa-2',
    });
    await page.goto('/conversas.html');
    await page
      .getByRole('link', { name: /Rosa Prado/ })
      .first()
      .click();
    await expect(page.getByText(/Free times: /).first()).toBeVisible();
  });

  await test.step('book from the offer, with confirmation in the product modal', async () => {
    await page
      .getByRole('button', { name: /^Book \d\d:00/ })
      .first()
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /^Confirm/ })
      .click();
    await expect(page.getByText(/Booked:/).first()).toBeVisible();
    await page.goto('/agenda.html');
    await page.getByRole('searchbox', { name: 'Search bookings' }).fill('Rosa');
    await expect(page.getByText('Booked via Trivon')).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Open WhatsApp conversation/ }).first(),
    ).toBeVisible();
  });

  await test.step('hand off to a person, take over and answer', async () => {
    await inboundWhatsapp(request, webhook, {
      phone: '5524999990001',
      name: 'Rosa Prado',
      text: '3',
      id: 'wa-3',
    });
    await page.goto('/conversas.html');
    await page
      .getByRole('link', { name: /Rosa Prado/ })
      .first()
      .click();
    await page.getByRole('button', { name: /Take over conversation/ }).click();
    await page.getByLabel(/Reply as Marta/).fill('See you tomorrow at the studio!');
    await page.getByRole('button', { name: /^Send/ }).click();
    await expect(
      page.locator('.balao.team', { hasText: 'See you tomorrow at the studio!' }),
    ).toBeVisible();
  });

  await test.step('buy the plan: half now, the rest later, through the payment double', async () => {
    await page.goto('/plano.html');
    await page.getByText('Half now, half later').click();
    await page.getByRole('button', { name: /Continue to payment/ }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /^Pay R\$/ })
      .click();
    await page.waitForURL(/\/pay\//);
    const first = page.url().split('/pay/')[1] ?? '';
    expect((await request.post(`${STUB}/__approve`, { data: { ref: first } })).ok()).toBeTruthy();

    await page.goto('/plano.html');
    await expect(page.getByText('Balance').first()).toBeVisible();
    await page.getByRole('button', { name: /Pay the remaining/ }).click();
    await page.waitForURL(/\/pay\//);
    const second = page.url().split('/pay/')[1] ?? '';
    expect((await request.post(`${STUB}/__approve`, { data: { ref: second } })).ok()).toBeTruthy();

    await page.goto('/plano.html');
    await expect(page.getByText('Paid in full')).toBeVisible();
    await expect(page.getByText('Receipt #1')).toBeVisible();
  });
});

test('recover a forgotten password with the emailed single-use link', async ({ page, request }) => {
  const { email } = await registerAccount(page, 'recover');
  await page.request.post('/api/auth/logout');

  await page.goto('/entrar.html');
  await page.getByRole('button', { name: 'I forgot my password' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /Send me the link/ }).click();
  await expect(page.getByText(/single-use link is on its way/)).toBeVisible();

  const mail = await lastMailTo(request, email);
  const link = /http:\/\/[^\s]+reset=[A-Za-z0-9_-]+/.exec(mail)?.[0];
  expect(link).toBeTruthy();
  await page.goto(link as string);
  await page.getByLabel(/^Password/).fill('a-brand-new-passphrase');
  await page.getByRole('button', { name: /Save new password/ }).click();
  await expect(page.getByText('Password changed')).toBeVisible();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill('a-brand-new-passphrase');
  await page.getByRole('button', { name: /^Sign in/ }).click();
  await expect(page).toHaveURL(/conversas\.html/);

  await page.goto(link as string);
  await page.getByLabel(/^Password/).fill('another-passphrase-123');
  await page.getByRole('button', { name: /Save new password/ }).click();
  await expect(page.getByText(/invalid or expired/)).toBeVisible();
});

test('another account never sees this business data', async ({ page }) => {
  await registerAccount(page, 'isolated');
  const conversations = (await (await page.request.get('/api/conversations')).json()) as {
    conversations: unknown[];
  };
  expect(conversations.conversations).toHaveLength(0);
  await loginAs(page);
  const demo = (await (await page.request.get('/api/conversations')).json()) as {
    conversations: Array<{ id: string }>;
  };
  expect(demo.conversations.length).toBeGreaterThan(10);
  await page.request.post('/api/auth/logout');
  await registerAccount(page, 'isolated-two');
  const peek = await page.request.get(`/api/conversations/${demo.conversations[0]?.id}`);
  expect(peek.status()).toBe(404);
});

test('reply to a Spanish client: edit the translated preview, or write directly in Spanish', async ({
  page,
  request,
}) => {
  await registerAccount(page, 'translate');
  const bootstrap = (await (await page.request.get('/api/bootstrap')).json()) as {
    connection: { webhookUrl: string };
  };
  const webhook = bootstrap.connection.webhookUrl.replace(/^https?:\/\/[^/]+/, '');
  await page.request.put('/api/business', { data: { languages: ['en', 'pt', 'es'] } });
  await inboundWhatsapp(request, webhook, {
    phone: '5491155550999',
    name: 'María Gómez',
    text: 'Hola, quiero hablar con una persona',
    id: 'wa-es-1',
  });
  await inboundWhatsapp(request, webhook, {
    phone: '5491155550999',
    name: 'María Gómez',
    text: '3',
    id: 'wa-es-2',
  });

  await page.goto('/conversas.html');
  await page
    .getByRole('link', { name: /María Gómez/ })
    .first()
    .click();
  await page.getByRole('button', { name: /Take over conversation/ }).click();

  const draft = page.getByLabel(/Reply as Marta/);
  await draft.fill('We can fire them on Tuesday.');
  const preview = page.getByLabel('Translated message, editable');
  await expect(preview).toHaveValue('[Spanish] We can fire them on Tuesday.');
  await preview.fill('Podemos hornearlas el martes.');
  await page.getByRole('button', { name: /^Send/ }).click();
  const sent = page.locator('.balao.team', { hasText: 'We can fire them on Tuesday.' });
  await expect(sent).toBeVisible();
  await sent.getByRole('button', { name: /See original \(ES\)/ }).click();
  await expect(sent.getByText('Podemos hornearlas el martes.')).toBeVisible();

  await page.getByLabel('Write directly in Spanish').check();
  await draft.fill('Hasta pronto.');
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: /^Send/ }).click();
  const direct = page.locator('.balao.team', { hasText: 'Hasta pronto.' });
  await expect(direct).toBeVisible();
  await direct.getByRole('button', { name: /See original \(ES\)/ }).click();
  await expect(direct.locator('.orig')).toHaveText('Hasta pronto.');
});
