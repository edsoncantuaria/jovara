import { expect, test } from '@playwright/test';
import { loginAs, registerAccount } from './support';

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

test('inbox filters use search + status combobox and removable chips', async ({ page }) => {
  await page.goto('/conversas.html');
  const combo = page.getByRole('button', { name: 'Filter by status' });
  await expect(combo).toBeVisible();
  await expect(page.locator('[data-chips]')).toBeHidden();
  await combo.click();
  const options = page.getByRole('listbox', { name: 'Filter by status' }).getByRole('option');
  await expect(options).toHaveCount(6);
  await options.filter({ hasText: 'Waiting' }).click();
  const chip = page.getByRole('button', { name: /Remove filter: Waiting/ });
  await expect(chip).toBeVisible();
  await chip.click();
  await expect(page.locator('[data-chips]')).toBeHidden();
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
  await expect(sent.locator('.autor')).toContainText('Jovara');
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

test('the schedule highlights today and opens free times on demand in a modal', async ({
  page,
}) => {
  await page.goto('/agenda.html');
  const today = page.locator('.semana [data-hoje]');
  await expect(today).toHaveAttribute('aria-current', 'date');
  await expect(today).toContainText('10');
  await page.goto('/agenda.html?d=2026-12-13');
  await expect(page.locator('.livre-serv')).toHaveCount(0);
  await page.getByRole('button', { name: /^Free times/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Free times' });
  await expect(dialog).toBeVisible();
  const painting = dialog.locator('.livre-serv', { hasText: 'Pottery painting' });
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

test('reduced motion leaves the landing static and readable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const state = await page.evaluate(() => {
    const names = ['.dobra', '.carimbo', '.canhoto', '.revela'].map((q) => {
      const el = document.querySelector(q) as Element;
      const style = getComputedStyle(el);
      return [style.animationName, style.opacity];
    });
    return names;
  });
  for (const [animation, opacity] of state) {
    expect(animation).toBe('none');
    expect(opacity).toBe('1');
  }
});

test('landing question opens in a modal and answers from the approved list', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Try a question/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.locator('.pill[data-q="es"]').click();
  await expect(page.locator('[data-resposta] .fala.alba')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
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

test('client & bookings opens on demand as a drawer without duplicate offered times', async ({
  page,
}) => {
  await page.goto('/conversas.html');
  await page.getByRole('button', { name: 'Filter by status' }).click();
  await expect(
    page.getByRole('listbox', { name: 'Filter by status' }).getByRole('option', {
      name: /With the team/,
    }),
  ).toBeVisible();
  await page.keyboard.press('Escape');

  await page.locator('[data-lista] .item').first().click();
  await expect(page.locator('.ficha-drawer')).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Client & bookings' });
  await expect(trigger).toBeVisible();
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: 'Client & bookings' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Times offered')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
});

test('custom comboboxes replace native selects in pages and modals', async ({ page }) => {
  await page.goto('/relatorios.html');
  await expect(page.locator('select:visible')).toHaveCount(0);
  const period = page.getByRole('combobox', { name: 'Period' });
  await expect(period).toBeVisible();
  await period.click();
  await page
    .getByRole('listbox', { name: 'Period' })
    .getByRole('option', { name: 'Last 30 days' })
    .click();
  await expect(period).toContainText('Last 30 days');

  await page.goto('/agenda.html');
  await page.getByRole('button', { name: /New booking/ }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.locator('select:visible')).toHaveCount(0);
  const serviceCombo = dialog.getByRole('combobox', { name: 'Service' });
  await expect(serviceCombo).toBeVisible();
  await serviceCombo.click();
  const serviceList = dialog.getByRole('listbox', { name: 'Service' });
  await expect(serviceList).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(serviceList).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('demo badge is discreet, settings drops permanent demo card, plan uses info popover, and report KPIs navigate', async ({
  page,
}) => {
  await page.goto('/ajustes.html');
  const badge = page.locator('.topo .demo-tag');
  await expect(badge).toHaveText('Demo');
  await expect(page.getByRole('heading', { name: 'Demo data' })).toHaveCount(0);

  await page.goto('/plano.html');
  const aiSection = page.locator('section', { hasText: 'AI usage cost' });
  await expect(aiSection).toBeVisible();
  await expect(aiSection.getByText('WhatsApp fees, server and taxes')).toHaveCount(0);
  await aiSection.getByRole('button', { name: 'More information' }).click();
  await expect(page.getByRole('note')).toContainText('WhatsApp fees, server and taxes');

  await page.goto('/relatorios.html');
  await page.locator('.numeros a', { hasText: 'handed to the team' }).click();
  await expect(page).toHaveURL(/conversas\.html\?status=waiting/);
  await expect(page.getByRole('button', { name: /Remove filter: Waiting/ })).toBeVisible();
});

test('non-demo accounts hide the demo badge and screen states menu item', async ({ page }) => {
  await page.request.post('/api/auth/logout');
  await registerAccount(page, 'clean-nondemo');
  await page.goto('/conversas.html');
  await expect(page.locator('.topo .demo-tag')).toHaveCount(0);
  await page.locator('.topo .conta').click();
  await expect(
    page.locator('.menu-caixa').getByRole('link', { name: 'Screen states' }),
  ).toHaveCount(0);
});

test('menu has no stop numbers or counters; a dot shows only for an actionable pending item', async ({
  page,
}) => {
  await page.goto('/conversas.html');
  const menu = page.locator('.nav:visible, .barra:visible');
  await expect(menu.getByRole('link')).toHaveCount(5);
  for (const text of await menu.getByRole('link').allInnerTexts()) expect(text).not.toMatch(/\d/);
  await expect(page.locator('.conta-n')).toHaveCount(0);
  await expect(menu.locator('.ponto')).toHaveCount(2);
  await expect(menu.getByRole('link', { name: /Inbox/ }).locator('.ponto')).toHaveCount(1);
  await expect(menu.getByRole('link', { name: /Automation/ }).locator('.ponto')).toHaveCount(1);
  await expect(menu.getByRole('link', { name: /Schedule/ }).locator('.ponto')).toHaveCount(0);

  /* Sem pendência (contagens zeradas na resposta de bootstrap): nenhum ponto. */
  await page.route('**/api/bootstrap', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { counts: Record<string, number> };
    for (const key of Object.keys(body.counts)) body.counts[key] = 0;
    await route.fulfill({ response, json: body });
  });
  await page.goto('/agenda.html');
  await expect(menu.getByRole('link')).toHaveCount(5);
  await expect(menu.locator('.ponto')).toHaveCount(0);
});

test('status filter shows no counts in label, options or chip; list groups keep theirs', async ({
  page,
}) => {
  await page.goto('/conversas.html');
  const combo = page.getByRole('button', { name: 'Filter by status' });
  await expect(combo).toHaveText('All');
  await expect(page.locator('.grupo span').first()).toHaveText(/^\d+$/);
  await combo.click();
  for (const text of await page.getByRole('option').allInnerTexts()) expect(text).not.toMatch(/\d/);
  await page.getByRole('option', { name: /Waiting/ }).click();
  await expect(combo).toHaveText('Waiting');
  await expect(page.getByRole('button', { name: /Remove filter: Waiting/ })).not.toContainText(
    /\d/,
  );
});

test('time zones collapse into one control: live São Paulo clock opens a popover with three zones', async ({
  page,
}) => {
  await page.goto('/agenda.html');
  const trigger = page.getByRole('button', { name: /World clocks/ });
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger.locator('time[data-fuso="America/Sao_Paulo"]')).toHaveText(/^\d{2}:\d{2}$/);
  const popover = page.getByRole('dialog', { name: 'World clocks' });
  await expect(popover).toBeHidden();
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(popover.locator('time')).toHaveCount(3);
  await expect(popover).toContainText('Madrid');
  await expect(popover).toContainText('New York');
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.locator('main').click({ position: { x: 4, y: 4 } });
  await expect(popover).toBeHidden();
});

test('checkbox and radio are drawn by the system (appearance none, mark on check)', async ({
  page,
}) => {
  await page.goto('/ajustes.html');
  const box = page.locator('input[type="checkbox"]').first();
  const radio = page.locator('input[type="radio"]').first();
  await expect(box).toBeVisible();
  await expect(radio).toBeVisible();
  const look = (el: typeof box) =>
    el.evaluate((n) => ({
      appearance: getComputedStyle(n).appearance,
      mark: getComputedStyle(n, '::after').opacity + '/' + getComputedStyle(n, '::after').transform,
      checked: (n as HTMLInputElement).checked,
    }));
  expect((await look(box)).appearance).toBe('none');
  expect((await look(radio)).appearance).toBe('none');
  await box.setChecked(!(await box.isChecked()), { force: true });
  const after = await look(box);
  const wanted = after.checked ? '1/' : '0/';
  await expect
    .poll(async () => (await look(box)).mark.startsWith(wanted), { message: 'mark follows state' })
    .toBe(true);
});

test('original/translation toggle swaps in place: keeps focus, animates, instant under reduced motion', async ({
  page,
}) => {
  /* Conversa que já está com a equipe: não muda aguardando (menu) nem as conversas com Jovara das outras telas. */
  const id = (await conversations(page)).find((c) => c.status === 'mine')?.id;
  expect(id).toBeTruthy();
  const sent = await page.request.post(`/api/conversations/${id}/messages`, {
    data: { text: 'Hasta pronto.', lang: 'es', authored: { lang: 'en', text: 'See you soon.' } },
  });
  expect(sent.ok()).toBeTruthy();
  await page.goto(`/conversa.html?id=${id}`);
  const toggle = page.locator('[data-acao="original"]').first();
  await expect(toggle).toHaveText(/^See original/);
  await toggle.focus();
  await toggle.click();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(toggle).toHaveText(/Hide original/);
  const original = toggle.locator(
    'xpath=ancestor::div[contains(@class,"balao")]//p[@class="orig troca-entra"]',
  );
  await expect(original).toHaveCount(1);
  const motion = await original.evaluate((n) => {
    const s = getComputedStyle(n);
    return `${s.animationName}/${s.animationDuration}`;
  });
  expect(motion).toBe('troca-entra/0.18s');
  await toggle.click();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.orig')).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toggle.click();
  const instant = page.locator('.orig').first();
  await expect(instant).toHaveCount(1);
  expect(await instant.evaluate((n) => getComputedStyle(n).animationName)).toBe('none');
  await toggle.click();
  await expect(page.locator('.orig')).toHaveCount(0);
});
