// Abre o jogo UMA vez para testes automáticos (usado por smoke-jogo.mjs e testar-jogo.mjs).
// Se já houver um servidor do jogo respondendo na porta, reaproveita (não sobe outro nem derruba no fim).
// Cada área de trabalho (`npm run area`) usa a própria porta: duas áreas testando juntas nunca usam o servidor uma da outra.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const git = (args) => (spawnSync('git', args, { encoding: 'utf8' }).stdout ?? '').trim();
/** nome da área (null na pasta principal) */
export const AREA = resolve(git(['rev-parse', '--git-dir'])) === resolve(git(['rev-parse', '--git-common-dir']))
  ? null : basename(git(['rev-parse', '--show-toplevel']));
const portaDaArea = (nome) => 5201 + [...nome].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 97, 7);
export const PORT = Number(process.env.SMOKE_PORT || (AREA ? portaDaArea(AREA) : 5199));
export const URL = process.env.SMOKE_URL || `http://localhost:${PORT}/`;

async function responde() {
  try { return (await fetch(URL)).ok; } catch { return false; }
}

async function esperarServidor(timeoutMs = 60000) {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    if (await responde()) return;
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`dev server não respondeu em ${timeoutMs} ms`);
}

async function abrirNavegador() {
  for (const channel of ['chromium', 'chrome', 'msedge']) {
    try {
      return await chromium.launch(channel === 'chromium' ? { headless: true } : { channel, headless: true });
    } catch { /* tenta o próximo */ }
  }
  const sistema = process.env.CHROMIUM_PATH || '/usr/bin/chromium';
  if (existsSync(sistema)) {
    try { return await chromium.launch({ executablePath: sistema, headless: true }); } catch { /* informar falha abaixo */ }
  }
  throw new Error('nenhum navegador disponível (instale com: npx playwright install chromium)');
}

// Coordenadas legadas (zoom 2x em 1280x720, com faixa) → ponto do jogo (480x270) → tela. O canvas estica a 100% da janela
// (largura e altura separadas), então o clique acompanha qualquer tamanho (--tamanho 1920x1080 também).
export const clicar = (page, x, y) => {
  const v = page.viewportSize() || { width: 1280, height: 720 };
  return page.mouse.click(Math.round((x - 160) / 2 * v.width / 480), Math.round((y - 90) / 2 * v.height / 270));
};
export const ate = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms });

/** troca de mapa pelo painel F8 (x = coluna do botão no painel) */
export async function irPara(page, mapa, x, prepararArma = true) {
  if (prepararArma) await page.evaluate(async destino => {
    const { arenaPorMapa } = await import('/src/config/arenas.ts');
    const arma = arenaPorMapa(destino)?.exige;
    if (arma) window.__phaserGame.scene.getScene('Game').devItem(arma, true);
  }, mapa);
  await page.keyboard.press('F8');
  await page.waitForTimeout(400);
  await clicar(page, x, 330);
  await ate(page, (m) => window.__devMapa === m, mapa);
  await page.waitForTimeout(700);
}

export async function salaDoChefe(page) {
  await page.keyboard.press('F8');
  await page.waitForTimeout(400);
  await clicar(page, 423, 435);
}

/**
 * Sobe (ou reaproveita) o servidor, abre o navegador, carrega o jogo e entra no modo dev.
 * Devolve { page, erros, shotDir, foto(nome), fechar(), devSaida() }.
 */
/**
 * Limite de tempo do teste inteiro: se passar, fecha o jogo e sai com código 3 (nada de teste travado por 17 min).
 */
let fecharAberto = null; // fecha o jogo/servidor aberto agora (usado pelo limite de tempo)
export function vigiar(segundos, rotulo) {
  const t = setTimeout(async () => {
    console.error(`${rotulo} TRAVOU: passou do limite de ${segundos} s (fechei o jogo).`);
    try { await fecharAberto?.(); } catch { /* fecha o que der */ }
    process.exit(3);
  }, segundos * 1000);
  t.unref();
  return t;
}

/** "1920x1080" → { width, height } (ou null) */
export function lerTamanho(txt) {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(txt || '');
  return m ? { width: Number(m[1]), height: Number(m[2]) } : null;
}

export async function abrirJogo({ modoDev = true, prefixo = 'teste-aventuras-', erros = [], tamanho = null } = {}) {
  const shotDir = mkdtempSync(join(tmpdir(), prefixo));
  let dev = null;
  let saida = '';
  if (!(await responde())) {
    // Área: cache do Vite próprio e acesso às bibliotecas da pasta principal (node_modules é um atalho para lá).
    const extra = AREA ? ['--config', 'scripts/vite-area.config.mjs'] : [];
    dev = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort', ...extra], {
      cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'],
    });
    dev.stdout.on('data', (d) => { saida += d; });
    dev.stderr.on('data', (d) => { saida += d; });
  }
  let browser = null;
  const fechar = async () => {
    if (browser) await browser.close().catch(() => {});
    if (dev) dev.kill();
  };
  fecharAberto = fechar;
  try {
    await esperarServidor();
    browser = await abrirNavegador();
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}${process.env.SMOKE_STACK ? ' ' + e.stack : ''}`));
    page.on('console', (m) => { if (m.type() === 'error') erros.push(`console.error: ${m.text()}`); });
    await page.goto(URL, { waitUntil: 'load' });
    await ate(page, () => window.__jogoPronto === true, undefined, 30000);
    if (modoDev) {
      await page.waitForTimeout(800);
      // Centro do botão Modo Dev na arte do menu.
      await clicar(page, 640, 570);
      await ate(page, () => window.__devMapa !== undefined, undefined, 30000);
      await page.waitForTimeout(1500);
    }
    // Tamanho de tela pedido (ex.: 1920x1080): o jogo entra em 1280x720 e depois a janela muda de tamanho.
    if (tamanho) {
      await page.setViewportSize(tamanho);
      await page.waitForTimeout(800);
    }
    const foto = (nome) => page.screenshot({ path: join(shotDir, `${nome}.png`) });
    return { page, erros, shotDir, foto, fechar, devSaida: () => saida };
  } catch (e) {
    await fechar();
    e.devSaida = saida;
    throw e;
  }
}
