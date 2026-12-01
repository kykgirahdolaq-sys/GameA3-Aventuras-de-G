import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { colisao, lerMapa, mapas } from './mapas.mjs';

const url = process.argv[2] ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({ viewport: { width: 1093, height: 687 } });
  page.on("pageerror", error => console.error(error.stack));
  page.on("response", response => { if (response.status() >= 400) console.error(response.status(), response.url()); });
  page.setDefaultTimeout(10000);
  await page.route('**/src/main.ts*', async route => {
    const code = await fetch(route.request().url()).then(response => response.text());
    await route.fulfill({ contentType: 'application/javascript',
      body: code.replace('new Phaser.Game({', 'window.__arte = new Phaser.Game({') });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__arte?.scene.isActive('UI'));
  await page.evaluate(() => window.__arte.scene.getScene('Game').startDev());
  await page.waitForFunction(() => window.__arte.scene.getScene('Game').devMode);
  const esperado = async (width, height) => {
    await page.waitForFunction(({ width, height }) => {
      const canvas = document.querySelector('canvas');
      const bounds = canvas.getBoundingClientRect();
      return canvas.width === 480 && canvas.height === 270 && bounds.width === width &&
        bounds.height === height && Number.isInteger(bounds.left) && Number.isInteger(bounds.top);
    }, { width, height });
  };
  await esperado(960, 540);
  await page.setViewportSize({ width: 811, height: 499 });
  await esperado(480, 270);
  await page.setViewportSize({ width: 1093, height: 687 });
  await esperado(960, 540);
  const canvas = await page.locator('#game > canvas').boundingBox();
  const botao = async (x, y) => {
    await page.mouse.move(canvas.x + x * 2, canvas.y + y * 2);
    await page.mouse.down();
    await page.evaluate(() => new Promise(requestAnimationFrame));
    await page.mouse.up();
  };
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__arte.scene.getScene('UI').mode === 'pause');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await botao(176, 146);
  await botao(299, 146);
  const settings = await page.evaluate(() => {
    const game = window.__arte;
    const ui = game.scene.getScene('UI');
    return {
      settings: JSON.parse(localStorage.getItem('aventuras-de-g:graficos')),
      mode: ui.mode, pointer: [game.input.activePointer.x, game.input.activePointer.y],
      camera: [ui.cameras.main.scrollX, ui.cameras.main.scrollY, ui.cameras.main.zoom]
    };
  });
  assert.deepEqual(settings.settings, { quality: 'Alta', shake: false }, JSON.stringify(settings));
  await botao(176, 146);
  await botao(176, 146);
  await botao(299, 146);
  await page.keyboard.press('Escape');
  console.log('Buffer 480×270 com zoom inteiro 1×/2×, opções gráficas persistidas.');
  for (const mapa of mapas) {
    await page.evaluate(mapa => {
      const world = window.__arte.scene.getScene('Game');
      if (world.progress.mapa !== mapa) world.devTravel(mapa);
    }, mapa);
    await page.waitForFunction(mapa => {
      const game = window.__arte;
      const world = game.scene.getScene('Game');
      return world.scene.isActive() && world.devMode && !world.transitioning &&
        world.progress.mapa === mapa && game.scene.getScene('UI').mode === null;
    }, mapa);
    const estrutura = lerMapa(mapa);
    const { width, height } = estrutura;
    const bloqueios = await page.evaluate(({ width, height }) => {
      const { gridEngine } = window.__arte.scene.getScene('Game');
      return Array.from({ length: width * height }, (_, i) =>
        gridEngine.isTileBlocked({ x: i % width, y: Math.floor(i / width) }));
    }, { width, height });
    assert.deepEqual(bloqueios, colisao(estrutura), `Colisão real fora da máscara em ${mapa}`);
    if (mapa === 'cidade') {
      for (const [key, x] of [['ArrowLeft', 21], ['KeyD', 22]]) {
        await page.keyboard.press(key);
        await page.waitForFunction(x => {
          const world = window.__arte.scene.getScene('Game');
          return world.position.x === x && world.position.y === 14 &&
            !world.gridEngine.isMoving('player');
        }, x);
      }
      console.log('Setas e WASD moveram o cavaleiro pela Vila.');
    }
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F10', key: 'F10' })));
    await page.locator('[data-arte-stats]').waitFor({ state: 'visible' });
    const resultado = await page.evaluate(async () => {
      const game = window.__arte;
      const world = game.scene.getScene('Game');
      const layer = world.board.getLayer('acima');
      const set = world.board.getTileset('cenarios');
      const indices = new Set(Object.values(set.tileData).flatMap(data => data.animation.map(frame => frame.tileid + set.firstgid)));
      const tile = layer.data.flat().find(tile => indices.has(tile.index));
      const indexes = new Set();
      const fps = [];
      for (let i = 0; i < 8; i++) {
        await new Promise(resolve => setTimeout(resolve, 241));
        fps.push(game.loop.actualFps);
        indexes.add(tile.index);
      }
      const average = fps.reduce((sum, f) => sum + f, 0) / fps.length;
      return { quality: world.graphics.quality, fps: average, min: Math.min(...fps), indexes: indexes.size };
    });
    assert.equal(resultado.quality, 'Média');
    assert.ok(resultado.indexes > 1, `Tile não animou em ${mapa}`);
    console.log(`${mapa}: ${resultado.fps.toFixed(1)} FPS, mínimo ${resultado.min.toFixed(1)} FPS`);
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F10', key: 'F10' })));
    await page.locator('[data-arte-stats]').waitFor({ state: 'detached' });
  }
} finally {
  await browser.close();
}
