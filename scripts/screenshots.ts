import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { startStack } from './stack';

/**
 * Capturas determinísticas para o README: sobe o app com banco temporário, relógio fixo e
 * dublês locais, entra na conta de demonstração e grava cada tela nas quatro larguras
 * (390, 768, 1366 e 1440) em `capturas/<tela>-<largura>.png`. O conjunto do README vai
 * para `docs/screenshots/` (EN, pt e es) e a assinatura da landing vira
 * `docs/assets/preview.gif` (ffmpeg, se instalado).
 */
const WIDTHS = [390, 768, 1366, 1440] as const;
const DEMO = { email: 'demo@alba.test', password: 'demo-alba-2026' };

type Lang = 'en' | 'pt' | 'es';

/** Tela pública ou autenticada, com o seletor que indica que a tela terminou de montar. */
const SCREENS: Array<{ name: string; path: string; ready: string; signedIn: boolean }> = [
  { name: 'landing', path: '/index.html', ready: 'main h1', signedIn: false },
  { name: 'entrar', path: '/entrar.html', ready: 'main h1', signedIn: false },
  { name: 'conversas', path: '/conversas.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'conversa', path: '', ready: '.balao', signedIn: true },
  { name: 'agenda', path: '/agenda.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'servicos', path: '/servicos.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'fluxo', path: '/fluxo.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'relatorios', path: '/relatorios.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'ajustes', path: '/ajustes.html', ready: 'main :is(h1,h2)', signedIn: true },
  { name: 'plano', path: '/plano.html', ready: 'main :is(h1,h2)', signedIn: true },
];

/** Variantes de idioma capturadas em 1440 para a matriz de capturas do README. */
const LANGUAGE_SCREENS = [
  'landing',
  'conversas',
  'conversa',
  'agenda',
  'relatorios',
  'plano',
] as const;

/** Conjunto do README: captura (com idioma e largura) e o nome estável do arquivo. */
const CURATED: Array<{ capture: string; lang: Lang; width: number; file: string }> = [
  { capture: 'landing', lang: 'en', width: 1440, file: 'landing.png' },
  { capture: 'landing', lang: 'en', width: 390, file: 'landing-mobile.png' },
  { capture: 'conversas', lang: 'en', width: 1440, file: 'inbox.png' },
  { capture: 'conversa', lang: 'en', width: 1440, file: 'conversation.png' },
  { capture: 'agenda', lang: 'en', width: 1440, file: 'schedule.png' },
  { capture: 'relatorios', lang: 'en', width: 1440, file: 'reports.png' },
  { capture: 'plano', lang: 'en', width: 1440, file: 'plan.png' },
  { capture: 'conversas', lang: 'en', width: 390, file: 'mobile-inbox.png' },
  { capture: 'landing', lang: 'pt', width: 1440, file: 'landing-pt.png' },
  { capture: 'conversas', lang: 'pt', width: 1440, file: 'inbox-pt.png' },
  { capture: 'conversa', lang: 'pt', width: 1440, file: 'conversation-pt.png' },
  { capture: 'agenda', lang: 'pt', width: 1440, file: 'schedule-pt.png' },
  { capture: 'relatorios', lang: 'pt', width: 1440, file: 'reports-pt.png' },
  { capture: 'plano', lang: 'pt', width: 1440, file: 'plan-pt.png' },
  { capture: 'landing', lang: 'es', width: 1440, file: 'landing-es.png' },
  { capture: 'conversas', lang: 'es', width: 1440, file: 'inbox-es.png' },
  { capture: 'conversa', lang: 'es', width: 1440, file: 'conversation-es.png' },
  { capture: 'agenda', lang: 'es', width: 1440, file: 'schedule-es.png' },
  { capture: 'relatorios', lang: 'es', width: 1440, file: 'reports-es.png' },
  { capture: 'plano', lang: 'es', width: 1440, file: 'plan-es.png' },
];

const BAD_TEXT = /\bundefined\b|\bNaN\b|\[object Object\]|lorem ipsum/i;
const GIF_FRAMES = 84;
const GIF_FPS = 12;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function openConversationPath(page: Page): Promise<string | null> {
  const data = (await (await page.request.get(`${stack.baseUrl}/api/conversations`)).json()) as {
    conversations?: Array<{ id: string; status?: string }>;
  };
  const list = data.conversations ?? [];
  const open = list.find((c) => c.status === 'team') ?? list[0];
  return open ? `/conversa.html?id=${open.id}` : null;
}

const stack = await startStack({ seed: true });
const outputDir = join(process.cwd(), 'capturas');
const curatedDir = join(process.cwd(), 'docs', 'screenshots');
mkdirSync(outputDir, { recursive: true });
mkdirSync(curatedDir, { recursive: true });
let failures = 0;

try {
  const browser = await chromium.launch();
  for (const width of WIDTHS) {
    const context = await browser.newContext({
      viewport: { width, height: width < 768 ? 844 : 900 },
      deviceScaleFactor: 1,
      locale: 'en-GB',
      timezoneId: 'America/Sao_Paulo',
    });
    await context.addInitScript(`localStorage.setItem('alba:lang', 'en')`);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console: ${message.text()}`);
    });
    const login = await page.request.post(`${stack.baseUrl}/api/auth/login`, { data: DEMO });
    if (!login.ok()) throw new Error(`demo login failed with ${login.status()}`);
    for (const screen of SCREENS) {
      const path = screen.name === 'conversa' ? await openConversationPath(page) : screen.path;
      if (!path) continue;
      await page.goto(`${stack.baseUrl}${path}`);
      await page.locator(screen.ready).first().waitFor();
      await page.waitForLoadState('networkidle');
      await sleep(400);
      const text = await page.locator('body').innerText();
      if (BAD_TEXT.test(text)) {
        console.error(`${screen.name} @ ${width}: rendered text contains a broken value`);
        failures += 1;
      }
      if (errors.length > 0) {
        console.error(`${screen.name} @ ${width}: ${errors.join('; ')}`);
        failures += 1;
        errors.length = 0;
      }
      await page.screenshot({ path: join(outputDir, `${screen.name}-${width}.png`) });
    }
    await context.close();
  }

  /* Variantes pt e es das telas principais, em 1440 (o seletor de idioma é parte do produto). */
  for (const lang of ['pt', 'es'] as const) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      locale: lang === 'pt' ? 'pt-BR' : 'es-ES',
      timezoneId: 'America/Sao_Paulo',
    });
    await context.addInitScript(`localStorage.setItem('alba:lang', '${lang}')`);
    const page = await context.newPage();
    const login = await page.request.post(`${stack.baseUrl}/api/auth/login`, { data: DEMO });
    if (!login.ok()) throw new Error(`demo login (${lang}) failed with ${login.status()}`);
    for (const name of LANGUAGE_SCREENS) {
      const path = name === 'conversa' ? await openConversationPath(page) : undefined;
      const screen = SCREENS.find((s) => s.name === name);
      if (!screen) continue;
      await page.goto(`${stack.baseUrl}${path ?? screen.path}`);
      await page.locator(screen.ready).first().waitFor();
      await page.waitForLoadState('networkidle');
      await sleep(400);
      await page.screenshot({ path: join(outputDir, `${name}-${lang}-1440.png`) });
    }
    await context.close();
  }

  /* Conjunto do README: copia as capturas com nome estável. */
  for (const item of CURATED) {
    const source =
      item.lang === 'en'
        ? join(outputDir, `${item.capture}-${item.width}.png`)
        : join(outputDir, `${item.capture}-${item.lang}-${item.width}.png`);
    cpSync(source, join(curatedDir, item.file));
  }
  /* Assinatura da landing (o horizonte como relógio) em GIF: quadros da rolagem real + ffmpeg. */
  const ffmpeg = spawnSync('ffmpeg', ['-version']);
  if (ffmpeg.error) {
    console.info('ffmpeg not found: docs/assets/preview.gif was not regenerated');
  } else {
    const context = await browser.newContext({
      viewport: { width: 760, height: 560 },
      deviceScaleFactor: 1,
      locale: 'en-GB',
      timezoneId: 'America/Sao_Paulo',
    });
    await context.addInitScript(`localStorage.setItem('alba:lang', 'en')`);
    const page = await context.newPage();
    await page.goto(`${stack.baseUrl}/index.html`);
    await page.waitForLoadState('networkidle');
    const frames = mkdtempSync(join(tmpdir(), 'alba-gif-'));
    const distance = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    for (let i = 0; i < GIF_FRAMES; i += 1) {
      const progress = i / (GIF_FRAMES - 1);
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(distance * progress));
      await sleep(110);
      await page.screenshot({ path: join(frames, `f${String(i).padStart(3, '0')}.png`) });
    }
    await context.close();
    mkdirSync(join(process.cwd(), 'docs', 'assets'), { recursive: true });
    const gif = join(process.cwd(), 'docs', 'assets', 'preview.gif');
    const encode = spawnSync('ffmpeg', [
      '-y',
      '-framerate',
      String(GIF_FPS),
      '-i',
      join(frames, 'f%03d.png'),
      '-vf',
      'fps=12,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4',
      gif,
    ]);
    rmSync(frames, { recursive: true, force: true });
    if (encode.status !== 0) {
      console.error('ffmpeg failed to encode preview.gif');
      failures += 1;
    } else {
      const mb = statSync(gif).size / (1024 * 1024);
      if (mb > 8) {
        console.error(`preview.gif is ${mb.toFixed(1)} MB (limit 8 MB)`);
        failures += 1;
      } else {
        console.info(`docs/assets/preview.gif written (${mb.toFixed(1)} MB)`);
      }
    }
  }

  await browser.close();
  const files = readdirSync(outputDir).length;
  if (failures > 0) {
    console.error(`screenshots finished with ${failures} problem(s); ${files} files in capturas/`);
    process.exitCode = 1;
  } else {
    console.info(`${files} captures written to capturas/ (widths ${WIDTHS.join(', ')})`);
  }
} finally {
  await stack.stop();
}
