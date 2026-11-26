// Smoke automático: sobe o dev server, entra no modo dev, troca de mapa pelo painel F8
// e falha (exit 1) em qualquer erro de página ou console.error.
// Uso: npm run smoke   (porta: SMOKE_PORT, padrão 5199)
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { testarAndarHeroi } from './smoke-andar-heroi.mjs';

const PORT = Number(process.env.SMOKE_PORT || 5199);
const URL = `http://localhost:${PORT}/`;
const shotDir = mkdtempSync(join(tmpdir(), 'smoke-aventuras-'));

async function esperarServidor(timeoutMs = 60000) {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    try {
      const r = await fetch(URL);
      if (r.ok) return;
    } catch { /* ainda subindo */ }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`dev server não respondeu em ${timeoutMs} ms`);
}

async function abrirNavegador() {
  for (const channel of ['chromium', 'chrome', 'msedge']) {
    try {
      return await chromium.launch(channel === 'chromium' ? { headless: true } : { channel, headless: true });
    } catch { /* tenta o próximo */ }
  }
  throw new Error('nenhum navegador disponível (instale com: npx playwright install chromium)');
}

const erros = [];
// Esperas por condição (a máquina ocupada faz os sleeps fixos falharem).
// Coordenadas legadas (zoom 2x em 1280x720, com faixa); o jogo agora preenche com FIT (2,667x, sem faixa).
const clicar = (page, x, y) => page.mouse.click(Math.round((x - 160) / 2 * 8 / 3), Math.round((y - 90) / 2 * 8 / 3));
const ate = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms });
async function irPara(page, mapa, x) {
  await page.keyboard.press('F8');
  await page.waitForTimeout(800);
  await clicar(page, x, 330);
  await ate(page, m => window.__devMapa === m, mapa);
  await page.waitForTimeout(1500);
}
async function salaDoChefe(page) {
  await page.keyboard.press('F8');
  await page.waitForTimeout(800);
  await clicar(page, 423, 435);
}

const dev = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], {
  cwd: process.cwd(), stdio: ['ignore', 'pipe', 'pipe'],
});
let devSaida = '';
dev.stdout.on('data', d => { devSaida += d; });
dev.stderr.on('data', d => { devSaida += d; });

let browser;
try {
  await esperarServidor();
  browser = await abrirNavegador();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => erros.push(`pageerror: ${e.message}${process.env.SMOKE_STACK ? ' ' + e.stack : ''}`));
  page.on('console', m => { if (m.type() === 'error') erros.push(`console.error: ${m.text()}`); });

  await page.goto(URL, { waitUntil: 'load' });
  await ate(page, () => window.__jogoPronto === true, undefined, 30000);
  await page.waitForTimeout(800);
  // Menu (canvas): botão "Modo dev" fica em (555, 505) no viewport 1280x720
  await clicar(page, 555, 505);
  await ate(page, () => window.__devMapa !== undefined, undefined, 30000);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(shotDir, '01-modo-dev.png') });

  // F8 abre o painel; "Cripta" fica em (555, 330)
  await page.keyboard.press('F8');
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(shotDir, '02-painel-f8.png') });
  await clicar(page, 555, 330);
  await ate(page, () => window.__devMapa === 'ruinas');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(shotDir, '03-cripta.png') });
  // Arenas com a camada `arena`: Pico, Covil e volta à Vila pelo F8.
  for (const [nome, x, mapa] of [['pico', 713, 'cume'], ['covil', 871, 'sonho'], ['vila', 397, 'cidade']]) {
    await irPara(page, mapa, x);
    await page.screenshot({ path: join(shotDir, `04-${nome}.png`) });
  }
  // Andar do herói na Vila: 4 direções, quadro a quadro (scripts/smoke-andar-heroi.mjs).
  await testarAndarHeroi(page, erros);
  // Sala do chefe (F8): entrada do chefe enorme (BossEncounter) em Varkhaz e em Velak, sem erro.
  for (const [nome, x, mapa] of [['varkhaz', 713, 'cume'], ['velak', 871, 'sonho']]) {
    await irPara(page, mapa, x);
    await salaDoChefe(page);
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(shotDir, `05-${nome}-entrada.png`) });
    await page.waitForTimeout(3200);
    await page.screenshot({ path: join(shotDir, `06-${nome}-luta.png`) });
  }
  // Fluxo completo da Cripta (Grakkar): sala do chefe → entrada → matar o chefe (gancho dev) → vitória → portal → Vila.
  await irPara(page, 'ruinas', 555);
  await ate(page, () => window.__devArena?.mapa === 'ruinas');
  const espera = (rotulo, fn, arg, ms) => ate(page, fn, arg, ms).then(() => true, () => { erros.push(`Cripta ${rotulo}: tempo esgotado`); return false; });
  // (b) passagem bloqueada com monstros vivos; abre ao matar o último.
  const ini = await page.evaluate(() => ({ vivos: window.__devArena.monstrosVivos(), aberta: window.__devArena.passagemAberta(), fase: window.__devArena.fase() }));
  if (ini.vivos <= 0 || ini.aberta || ini.fase !== 'monstros') erros.push(`Cripta (b): esperava monstros vivos e passagem fechada, veio ${JSON.stringify(ini)}`);
  await page.evaluate(() => window.__devArena.matarMonstros());
  await espera('(b) passagem abre', () => window.__devArena.passagemAberta() && window.__devArena.fase() === 'passagem-aberta');
  const vivosDepois = await page.evaluate(() => window.__devArena.monstrosVivos());
  if (vivosDepois !== 0) erros.push(`Cripta (b): sobraram ${vivosDepois} monstros`);
  // (a) pelo portal real: o herói caminha da entrada, atravessa a passagem e entra na sala; câmera vai ao chefe e volta.
  const alvo = await page.evaluate(() => { const l = window.__devArena.layout(); return { x: l.chefe.x, y: l.chefe.y + 4 }; });
  await page.evaluate(a => window.__devArena.andarPara(a.x, a.y), alvo);
  await espera('(a) chefe entrando', () => ['chefe-entrando', 'luta'].includes(window.__devArena.fase()), undefined, 60000);
  await espera('(a) câmera mostra o chefe', () => window.__devArena.estado().sprite?.naTela === true, undefined, 15000);
  await espera('(a) luta e câmera de volta ao herói', () => window.__devArena.fase() === 'luta' && window.__devArena.cameraSegueHeroi(), undefined, 20000);
  await espera('(a) herói chegou', a => { const p = window.__devArena.posicaoHeroi(); return p.x === a.x && p.y === a.y; }, alvo, 30000);
  await espera('(a) Grakkar visível (>=50% na tela)', () => window.__devArena.estado().sprite?.fracao >= 0.5, undefined, 20000);
  await page.screenshot({ path: join(shotDir, '07a-cripta-portal-real.png') });
  // (c) morrer na luta (mesmo no DEV IMORTAL) → Vila; reentrar pelo portal 1 reinicia a arena.
  await page.evaluate(() => window.__devArena.matarHeroi());
  await espera('(c) volta à Vila', () => window.__devMapa === 'cidade');
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__devJogo.portalDaPraca(1));
  await espera('(c) reentra na Cripta', () => window.__devMapa === 'ruinas' && window.__devArena?.mapa === 'ruinas');
  const re = await page.evaluate(() => ({ vivos: window.__devArena.monstrosVivos(), aberta: window.__devArena.passagemAberta(), fase: window.__devArena.fase(), chefe: window.__devArena.estado().chefeVivo }));
  if (re.vivos <= 0 || re.aberta || re.fase !== 'monstros' || !re.chefe) erros.push(`Cripta (c): arena não reiniciou, veio ${JSON.stringify(re)}`);
  await page.waitForTimeout(1500);
  await salaDoChefe(page);
  await ate(page, () => { const e = window.__devArena?.estado(); return e?.fase === 'luta' && e.chefeVivo && !e.invulneravel && e.sprite; }).catch(() => {});
  const antes = await page.evaluate(() => window.__devArena?.estado());
  if (!antes || antes.fase !== 'luta' || !antes.chefeVivo) erros.push(`Cripta: esperava luta com chefe vivo, veio ${JSON.stringify(antes)}`);
  const sg = antes?.sprite;
  if (!sg || sg.textura !== 'troll-chefe' || !sg.visivel || sg.alpha < 0.9 || !sg.naTela) erros.push(`Cripta: Grakkar deveria aparecer com a textura troll-chefe, veio ${JSON.stringify(sg)}`);
  await page.screenshot({ path: join(shotDir, '07-cripta-grakkar.png') });
  await page.evaluate(() => window.__devArena?.matarChefe());
  await ate(page, () => window.__devArena?.estado().fase === 'vitoria').catch(() => {});
  await page.waitForTimeout(500);
  const depois = await page.evaluate(() => window.__devArena?.estado());
  if (!depois || depois.fase !== 'vitoria' || depois.chefeVivo || !depois.vencidas.includes('cripta')) {
    erros.push(`Cripta: esperava vitória com a Cripta vencida, veio ${JSON.stringify(depois)}`);
  }
  await page.screenshot({ path: join(shotDir, '08-cripta-vitoria.png') });
  await page.evaluate(() => window.__devArena?.irAoPortal());
  await page.waitForTimeout(3500);
  await page.screenshot({ path: join(shotDir, '09-volta-vila.png') });
  await page.keyboard.press('F8');
  await page.waitForTimeout(400);
  await page.keyboard.press('F1');
  await page.waitForTimeout(400);
} catch (e) {
  erros.push(`falha no smoke: ${e.message}`);
} finally {
  if (browser) await browser.close();
  dev.kill();
}

console.log(`capturas: ${shotDir}`);
if (erros.length) {
  console.error(`SMOKE FALHOU (${erros.length} erro(s)):`);
  for (const e of erros) console.error(' - ' + e);
  if (devSaida.trim()) console.error('--- saída do dev server ---\n' + devSaida.slice(-1500));
  process.exit(1);
}
console.log('SMOKE OK: modo dev, painel F8, Cripta, Pico, Covil e Vila, sala do chefe de Varkhaz e Velak, fluxo completo da Cripta (Grakkar, vitória, volta à Vila) e F1 sem erro de página ou console.');
process.exit(0);
