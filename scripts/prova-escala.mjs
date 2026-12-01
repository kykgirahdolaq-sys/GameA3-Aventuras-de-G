// Prova da escala: canvas preenche a janela inteira (zero faixas) e o mouse converte certo.
// Uso: node scripts/prova-escala.mjs  (precisa do dev server em PROVA_PORT, padrão 5198)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = Number(process.env.PROVA_PORT || 5198);
const URL = `http://localhost:${PORT}/`;
const OUT = process.env.PROVA_OUT || '.capturas/teste-tela';
mkdirSync(OUT, { recursive: true });
const dev = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], { cwd: process.cwd(), stdio: 'ignore' });
let falhas = 0;
const ok = (c, m) => { if (!c) { falhas++; console.log('FALHA', m); } };
try {
  for (let i = 0; i < 120; i++) { try { if ((await fetch(URL)).ok) break; } catch {} await new Promise(r => setTimeout(r, 500)); }
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(URL);
  await page.waitForFunction(() => window.__jogoPronto === true, null, { timeout: 30000 });
  await page.waitForTimeout(800);
  // Botão "Modo dev" do menu: 555,505 legado (1280x720) → clique direto no viewport via conversão do jogo
  await page.mouse.click(Math.round((555 - 160) / 2 * 8 / 3), Math.round((505 - 90) / 2 * 8 / 3));
  await page.waitForFunction(() => window.__devMapa !== undefined, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  for (const [w, h] of [[1919, 1036], [1920, 1080], [1200, 700], [800, 600], [1919, 1036]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, iw: innerWidth, ih: innerHeight }; });
    ok(r.l === 0 && r.t === 0 && r.w === r.iw && r.h === r.ih, `${w}x${h} canvas ${JSON.stringify(r)}`);
    // cliques: minimapa (433,42) e primeiro slot da barra (351+2,180+2)
    for (const [nome, gx, gy, alvo] of [['minimapa', 433, 42, 'zone'], ['slot', 355, 184, 'rect']]) {
      const cx = Math.round(gx * w / 480), cy = Math.round(gy * h / 270);
      await page.mouse.move(cx, cy);
      await page.mouse.down(); await page.mouse.up();
      const p = await page.evaluate(() => { const g = window.__phaserGame; const pt = g.input.activePointer; const ui = g.scene.getScene('UI');
        return { x: pt.x, y: pt.y, tipos: ui.input.hitTestPointer(pt).map(o => o.type) }; });
      ok(Math.abs(p.x - gx) < 1.5 && Math.abs(p.y - gy) < 1.5, `${w}x${h} ${nome} ponteiro ${p.x},${p.y} esperado ${gx},${gy}`);
      ok(p.tipos.includes(alvo === 'zone' ? 'Zone' : 'Rectangle'), `${w}x${h} ${nome} não acertou o alvo: ${p.tipos}`);
      if (nome === 'minimapa') await page.keyboard.press('m');
    }
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/g-front-${w}x${h}.png` });
    console.log(w, h, JSON.stringify(r));
  }
  await browser.close();
} finally { dev.kill(); }
console.log(falhas ? `${falhas} falhas` : 'prova ok');
process.exit(falhas ? 1 : 0);
