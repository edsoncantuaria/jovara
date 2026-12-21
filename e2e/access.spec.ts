import { expect, test } from '@playwright/test';
import { DEMO_EMAIL, DEMO_PASSWORD } from './support';

test('panel pages send a signed-out visitor to sign in', async ({ page }) => {
  await page.goto('/agenda.html');
  await expect(page).toHaveURL(/entrar\.html\?next=/);
});

test('the sign-in screen validates before sending and never shows test credentials', async ({
  page,
}) => {
  await page.goto('/entrar.html');
  await page.getByRole('button', { name: /^Sign in/ }).click();
  await expect(page.getByText('Type a valid email.')).toBeVisible();
  await expect(page.getByText('The password has at least 8 characters.')).toBeVisible();
  await page.getByLabel('Email').fill(DEMO_EMAIL);
  await page.getByLabel(/^Password/).fill('wrong-password-123');
  await page.getByRole('button', { name: /^Sign in/ }).click();
  await expect(page.getByText('Email or password is wrong.')).toBeVisible();
  const text = await page.locator('body').innerText();
  expect(text).not.toContain(DEMO_PASSWORD);
  expect(text).not.toContain(DEMO_EMAIL);
  expect(
    await page
      .locator('input')
      .evaluateAll((els) => els.map((el) => (el as HTMLInputElement).placeholder).join(' ')),
  ).not.toContain('@jovara.test');
});

test('the create-account screen checks every field', async ({ page }) => {
  await page.goto('/entrar.html?modo=criar');
  await page.getByRole('button', { name: /Create account/ }).click();
  for (const message of [
    'Type the business name.',
    'Type your name.',
    'Type a valid email.',
    'The password has at least 8 characters.',
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
});

test('the server refuses invalid data and cross-site writes even if the client is skipped', async ({
  request,
  baseURL,
}) => {
  const invalid = await request.post('/api/auth/register', {
    data: { business: 'x', name: 'y', email: 'nope', password: '123' },
  });
  expect(invalid.status()).toBe(400);
  const crossSite = await request.post('/api/auth/login', {
    data: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
    headers: { origin: 'https://evil.example' },
  });
  expect(crossSite.status()).toBe(403);
  expect((await request.get(`${baseURL}/api/bootstrap`)).status()).toBe(401);
});

test('too many wrong passwords are rate limited', async ({ request }) => {
  const statuses: number[] = [];
  const email = `nobody-${Date.now()}@example.test`;
  for (let attempt = 0; attempt < 7; attempt += 1) {
    statuses.push(
      (
        await request.post('/api/auth/login', { data: { email, password: 'wrong-password-123' } })
      ).status(),
    );
  }
  expect(statuses.slice(0, 5).every((s) => s === 401)).toBeTruthy();
  expect(statuses.at(-1)).toBe(429);
});
