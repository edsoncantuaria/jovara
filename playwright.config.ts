import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 4173);
const WIDTHS = [390, 768, 1366, 1440];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    locale: 'en-GB',
    timezoneId: 'America/Sao_Paulo',
  },
  webServer: {
    command: 'npx tsx scripts/e2e-server.ts',
    url: `http://127.0.0.1:${port}/api/health`,
    timeout: 60_000,
    reuseExistingServer: false,
    env: { E2E_PORT: String(port), E2E_STUB_PORT: String(process.env.E2E_STUB_PORT ?? 4174) },
  },
  /* Os fluxos completos rodam uma vez, em 1440; as telas e o acesso rodam nas quatro larguras. */
  projects: WIDTHS.map((width) => ({
    name: `w${width}`,
    use: { viewport: { width, height: width < 768 ? 844 : 900 } },
    testIgnore: width === 1440 ? [] : /flows\.spec\.ts/,
  })),
});
