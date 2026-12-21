import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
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
 * `docs/assets/preview.gif` (ffmpeg, se instalado) — o GIF só é reescrito quando o conteúdo
 * muda de verdade (compare por decode/PSNR), porque o raster do Chromium oscila ±1 em bordas
 * subpixel e bytes nunca batem entre execuções.
 */
const WIDTHS = [390, 768, 1366, 1440] as const;
const DEMO = { email: 'demo@jovara.test', password: 'demo-jovara-2026' };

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

/* A landing desdobra o bilhete ao carregar e revela as seções ao rolar: espera e percorre antes da captura. */
async function settleLanding(page: Page, name: string): Promise<void> {
  if (name !== 'landing') return;
  await sleep(2900);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await sleep(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(500);
}

/** Limiar de PSNR (dB) para considerar o GIF novo visualmente igual ao commitado. */
const PSNR_MINIMO = 40;

/* MD5 do vídeo decodificado: se os pixels decodificados forem iguais, é o mesmo conteúdo. */
const md5Decodificado = (file: string): string | null => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v', '-f', 'md5', '-']);
  const hash = r.stdout.toString().match(/MD5=([0-9a-f]+)/)?.[1];
  return r.status === 0 && hash ? hash : null;
};

/* PSNR médio entre dois GIFs; null se o ffmpeg não conseguir comparar. */
const psnr = (novo: string, atual: string): number | null => {
  const r = spawnSync('ffmpeg', [
    '-i',
    novo,
    '-i',
    atual,
    '-lavfi',
    '[0:v][1:v]psnr',
    '-f',
    'null',
    '-',
  ]);
  const m = r.stderr.toString().match(/average:(inf|[\d.]+)/);
  return m ? (m[1] === 'inf' ? Number.POSITIVE_INFINITY : Number(m[1])) : null;
};

/* Verdadeiro quando o candidato pode manter o arquivo commitado: mesmo decode (mudança só de
   bytes/quantização) ou diferença dentro do ruído de raster (PSNR alto), sem mudança visual. */
function conteudoEquivalente(candidato: string, atual: string): boolean {
  if (!existsSync(atual)) return false;
  const a = md5Decodificado(candidato);
  if (a !== null && a === md5Decodificado(atual)) return true;
  const p = psnr(candidato, atual);
  if (p === null) return false;
  console.info(
    `preview.gif candidate PSNR vs committed asset: ${p.toFixed(1)} dB (threshold ${PSNR_MINIMO})`,
  );
  return p >= PSNR_MINIMO;
}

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
      await settleLanding(page, screen.name);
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
      await settleLanding(page, name);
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
  /* Assinatura da landing (o bilhete que se desdobra) em GIF: quadros da rolagem real + ffmpeg. */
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
      /* animations: 'disabled' adianta transições e animações CSS ao estado final, então o
         quadro não depende do timing real (sem isso, a transição de escala das marcas de
         hora podia ser capturada no meio e o GIF nunca saía igual entre execuções). */
      await page.screenshot({
        path: join(frames, `f${String(i).padStart(3, '0')}.png`),
        animations: 'disabled',
      });
    }
    await context.close();
    mkdirSync(join(process.cwd(), 'docs', 'assets'), { recursive: true });
    const gif = join(process.cwd(), 'docs', 'assets', 'preview.gif');
    const candidato = join(process.cwd(), 'docs', 'assets', 'preview.new.gif');
    const encode = spawnSync('ffmpeg', [
      '-y',
      '-framerate',
      String(GIF_FPS),
      '-i',
      join(frames, 'f%03d.png'),
      '-vf',
      /* A quantização em passos de 4 por canal vem antes do palettegen: o anti-aliasing de
         bordas em posição subpixel oscila ±1 entre execuções e, sem ela, o palettegen escolhe
         cores levemente diferentes e a paleta global muda a cada rebuild. Valores quantizados
         são exatos dentro do seu degrau, então a paleta escolhida é estável; o dithering bayer
         mascara o passo, e o GIF já é 256 cores. */
      "fps=12,format=rgb24,lutrgb=r='trunc(val/4)*4':g='trunc(val/4)*4':b='trunc(val/4)*4'," +
        'split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4',
      candidato,
    ]);
    rmSync(frames, { recursive: true, force: true });
    if (encode.status !== 0) {
      console.error('ffmpeg failed to encode preview.gif');
      rmSync(candidato, { force: true });
      failures += 1;
    } else if (conteudoEquivalente(candidato, gif)) {
      /* O rasterizador do Chromium não é bit-reproduzível em bordas subpixel (±1 em uns poucos
         pixels de anti-aliasing por execução), então reencodar sempre produz bytes diferentes
         sem mudança visual. Substituir o asset commitado nessa condição sujaria a árvore a cada
         validação: o candidato só vira o arquivo oficial quando o conteúdo muda de verdade. */
      rmSync(candidato, { force: true });
      console.info('preview.gif content is equivalent to the committed asset; keeping it');
    } else {
      rmSync(gif, { force: true });
      cpSync(candidato, gif);
      rmSync(candidato, { force: true });
      const mb = statSync(gif).size / (1024 * 1024);
      if (mb > 8) {
        console.error(`preview.gif is ${mb.toFixed(1)} MB (limit 8 MB)`);
        failures += 1;
      } else {
        console.info(`docs/assets/preview.gif updated (${mb.toFixed(1)} MB)`);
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
