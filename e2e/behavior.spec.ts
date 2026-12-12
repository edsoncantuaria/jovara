import { expect, test } from '@playwright/test';
import { loginAs } from './support';

interface ConversationSummary {
  id: string;
  status: string;
  handoffReason: string | null;
}

async function conversations(
  page: import('@playwright/test').Page,
): Promise<ConversationSummary[]> {
  return (
    (await (await page.request.get('/api/conversations')).json()) as {
      conversations: ConversationSummary[];
    }
  ).conversations;
}

test.beforeEach(async ({ page }) => loginAs(page));

test('inbox filters sit in two compact rows', async ({ page }) => {
  await page.goto('/conversas.html');
  const pills = page.locator('[data-pills] .pill');
  await expect(pills).toHaveCount(6);
  const tops = await pills.evaluateAll((els) => [
    ...new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))),
  ]);
  expect(tops).toHaveLength(2);
});

test('received and sent messages are visually distinct, and the footer has no orphan line', async ({
  page,
}) => {
  const list = await conversations(page);
  await page.goto(`/conversa.html?id=${list.find((c) => c.status === 'alba')?.id}`);
  const received = page.locator('.balao.customer').first();
  const sent = page.locator('.balao.alba').first();
  await expect(received).toBeVisible();
  await expect(sent).toBeVisible();
  const style = (locator: typeof received) =>
    locator.evaluate((el) => ({
      bg: getComputedStyle(el).backgroundColor,
      border: getComputedStyle(el).borderColor,
      left: el.getBoundingClientRect().left,
      right: el.getBoundingClientRect().right,
    }));
  const [r, s] = [await style(received), await style(sent)];
  expect(r.bg).not.toBe(s.bg);
  expect(s.left).toBeGreaterThan(r.left + 24);
  await expect(page.locator('.balao.customer .base')).toHaveCount(0);
  await expect(received.locator('.autor')).toContainText(/\b(EN|ES|PT)\b/);
  await expect(sent.locator('.autor')).toContainText('Trivon');
});

test('the 24h window label says "24h window" and the takeover bar clears the safe area', async ({
  page,
}) => {
  const list = await conversations(page);
  const open = list.find((c) => c.status === 'alba' || c.status === 'waiting');
  await page.goto(`/conversa.html?id=${open?.id}`);
  await expect(page.locator('.janela').first()).toContainText('24h window');
  await expect(page.locator('.janela').first()).not.toContainText('left');
  const padding = await page
    .locator('.comp')
    .evaluate((el) => Number.parseFloat(getComputedStyle(el).paddingBottom));
  expect(padding).toBeGreaterThanOrEqual(12);
});

test('a long client name is truncated safely in the header', async ({ page }) => {
  const list = (await (await page.request.get('/api/conversations')).json()) as {
    conversations: Array<{ id: string; customer: { name: string } }>;
  };
  const long = list.conversations.find((c) => c.customer.name.length > 28);
  await page.goto(`/conversa.html?id=${long?.id}`);
  const title = page.locator('.cab-conversa h2');
  await expect(title).toHaveAttribute('aria-label', long?.customer.name ?? '');
  await expect(title).not.toHaveAttribute('title', /.+/);
  const fits = await page
    .locator('.cab-conversa')
    .evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits).toBe(true);
});

test('the schedule highlights today and lets you reach the afternoon times', async ({ page }) => {
  await page.goto('/agenda.html');
  const today = page.locator('.semana [data-hoje]');
  await expect(today).toHaveAttribute('aria-current', 'date');
  await expect(today).toContainText('10');
  await page.goto('/agenda.html?d=2026-12-13');
  const painting = page.locator('.livre-serv', { hasText: 'Pottery painting' });
  await expect(painting.getByRole('button', { name: /^Book 17:00/ })).toHaveCount(0);
  await painting.getByRole('button', { name: /Show all/ }).click();
  await expect(painting.getByRole('button', { name: /^Book 17:00/ })).toBeVisible();
  await expect(page.getByText('free all day')).toHaveCount(0);
});

test('every booking can open its WhatsApp conversation', async ({ page }) => {
  await page.goto('/agenda.html?d=2026-12-10');
  const links = page.getByRole('link', { name: /Open WhatsApp conversation/ });
  await expect(links.first()).toBeVisible();
  await links.first().click();
  await expect(page).toHaveURL(/conversa\.html\?id=/);
});

test('report KPIs compare with the previous period and the handoff reasons open the inbox filtered', async ({
  page,
}) => {
  await page.goto('/relatorios.html');
  await expect(page.locator('.numeros .delta').first()).toContainText('vs previous period');
  await page.getByRole('link', { name: /Refund request: \d+/ }).click();
  await expect(page).toHaveURL(/conversas\.html\?motivo=refund/);
  await expect(page.getByRole('button', { name: /Remove filter/ })).toBeVisible();
  const items = page.locator('[data-lista] .item');
  expect(await items.count()).toBeGreaterThanOrEqual(1);
});

test('English and Portuguese bars in the chart use clearly different colors', async ({ page }) => {
  await page.goto('/relatorios.html');
  await page.locator('.legenda').waitFor();
  const colors = await page.evaluate(() =>
    ['en', 'es', 'pt'].map(
      (l) =>
        getComputedStyle(document.querySelector(`.legenda .c-${l}`) as Element).backgroundColor,
    ),
  );
  expect(new Set(colors).size).toBe(3);
});

test('reduced motion turns every animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('button', { name: /A las 14:00/ }).click();
  const animated = await page
    .locator('.hz-slot.novo, .hz-sobe')
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(animated).toBe('none');
});

test('confirmations use the product modal, never the browser dialogs', async ({ page }) => {
  const native: string[] = [];
  page.on('dialog', (dialog) => {
    native.push(dialog.type());
    void dialog.dismiss();
  });
  const list = await conversations(page);
  await page.goto(`/conversa.html?id=${list.find((c) => c.status === 'alba')?.id}`);
  await page
    .getByRole('button', { name: 'Open actions' })
    .or(page.locator('.cab-conversa [data-menu]'))
    .first()
    .click();
  await page.getByRole('button', { name: /Resolve conversation/ }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(native).toEqual([]);
});
