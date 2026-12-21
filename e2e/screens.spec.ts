import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginAs } from './support';

const PAGES = [
  'conversas.html',
  'agenda.html',
  'servicos.html',
  'faq.html',
  'fluxo.html',
  'testar.html',
  'relatorios.html',
  'ajustes.html',
  'plano.html',
  'estados.html',
];
const PUBLIC = ['index.html', 'entrar.html', 'entrar.html?modo=criar', '404.html'];

async function watch(page: Page): Promise<string[]> {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

async function expectHealthy(page: Page, problems: string[]) {
  await page.waitForLoadState('networkidle');
  expect(problems).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'no horizontal scroll').toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious.map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(' | ')}`,
    ),
  ).toEqual([]);
}

test.describe('signed-in screens', () => {
  test.beforeEach(async ({ page }) => loginAs(page));
  for (const path of PAGES) {
    test(`${path} is healthy`, async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`/${path}`);
      await page.locator('main :is(h1,h2)').first().waitFor();
      await expectHealthy(page, problems);
    });
  }
  test('a conversation opens in full screen', async ({ page }) => {
    const problems = await watch(page);
    const list = (await (await page.request.get('/api/conversations')).json()) as {
      conversations: Array<{ id: string }>;
    };
    await page.goto(`/conversa.html?id=${list.conversations[0]?.id}`);
    await page.locator('.balao').first().waitFor();
    await expectHealthy(page, problems);
  });
});

test.describe('public screens', () => {
  for (const path of PUBLIC) {
    test(`${path} is healthy`, async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`/${path}`);
      await page.locator('h1').first().waitFor();
      /* A landing revela cada capítulo ao rolar; o contraste vale para o texto já revelado. */
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
      await page.waitForTimeout(150);
      await expectHealthy(page, problems);
    });
  }
});
