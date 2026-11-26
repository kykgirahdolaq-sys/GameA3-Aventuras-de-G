import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.env.GAME_URL ?? 'http://127.0.0.1:5173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 },
    ...(process.env.MOVIMENTO_VIDEO && { recordVideo: { dir: process.env.MOVIMENTO_VIDEO, size: { width: 640, height: 360 } } }) });
  await page.route('**/src/main.ts*', async route => {
    const code = await fetch(route.request().url()).then(response => response.text());
    await route.fulfill({ contentType: 'application/javascript',
      body: code.replace('new Phaser.Game({', 'window.__arte = new Phaser.Game({') });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__arte?.scene.isActive('UI'));
  await page.evaluate(() => window.__arte.scene.getScene('Game').startDev());
  await page.waitForFunction(() => window.__arte.scene.getScene('Game').devMode);
  if (process.env.MOVIMENTO_VIDEO) {
    await page.evaluate(() => {
      const w = window.__arte.scene.getScene('Game');
      const free = (x, y) => w.sceneVisuals.isLandingTile({ x, y }) && !w.gridEngine.isBlocked({ x, y });
      for (let y = 1; y < w.world.board.height - 5; y++) for (let x = 1; x < w.world.board.width - 5; x++) {
        const run = [0, 1, 2, 3, 4];
        if (!run.every(i => free(x + i, y) && free(x + i, y + 4) && free(x, y + i) && free(x + 4, y + i))) continue;
        w.gridEngine.setPosition('player', { x, y });
        return;
      }
      throw new Error('Nenhum quadrado livre');
    });
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.down(key);
      await page.waitForTimeout(700);
      await page.keyboard.up(key);
    }
    await page.close();
  } else {
    const resultados = [];
    for (const [key, dx, dy] of [['ArrowRight', 1, 0], ['ArrowDown', 0, 1], ['ArrowLeft', -1, 0], ['ArrowUp', 0, -1]]) {
      const length = await page.evaluate(({ dx, dy }) => {
        const w = window.__arte.scene.getScene('Game');
        // Mede um corredor real sem portal ou NPC, usando a colisão do mapa.
        let best = 0;
        let start = w.position;
        for (let y = 1; y < w.world.board.height - 1; y++) for (let x = 1; x < w.world.board.width - 1; x++) {
          const free = (x, y) => w.sceneVisuals.isLandingTile({ x, y }) && !w.gridEngine.isBlocked({ x, y });
          if (!free(x, y)) continue;
          let n = 0;
          while (n < 16 && free(x + (n + 1) * dx, y + (n + 1) * dy)) n++;
          if (n > best) { best = n; start = { x, y }; }
        }
        w.gridEngine.setPosition('player', start);
        window.movimento = [];
        window.amostra = (_renderer, _time, delta) => {
          const cam = w.cameras.main;
          const x = cam.clampX(Math.floor(w.world.player.x) - 208);
          const y = cam.clampY(Math.floor(w.world.player.y) - 103);
          window.movimento.push([w.world.player.x, w.world.player.y, Number(w.world.player.frame.name),
            w.gridEngine.isMoving('player'), cam.scrollX, cam.scrollY, delta, cam.zoom,
            Math.abs(cam.scrollX - x) + Math.abs(cam.scrollY - y)]);
        };
        w.game.events.on('postrender', window.amostra);
        return best;
      }, { dx, dy });
      assert.ok(length >= 3, 'Corredor insuficiente');
      await page.keyboard.down(key);
      await page.waitForTimeout(3000);
      await page.keyboard.up(key);
      const samples = await page.evaluate(() => {
        window.__arte.events.off('postrender', window.amostra);
        return window.movimento;
      });
      const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
      const deslocamentos = samples.slice(1).map((sample, i) => dist(sample, samples[i]));
      const first = deslocamentos.findIndex(d => d > 0);
      const last = deslocamentos.findLastIndex(d => d > 0);
      assert.ok(last > first, `Sem movimento em ${key}`);
      const interior = deslocamentos.slice(first + 1, last);
      const erros = interior.map((d, i) => Math.abs(d - samples[first + i + 1][6] * 0.16));
      resultados.push({ key, tiles: length, quadros: interior.length,
        parados: interior.filter(d => d === 0).length, erroPx: Math.max(...erros).toFixed(2),
        zoom: samples[0][7].toFixed(3),
        cameraPx: Math.max(...samples.slice(first + 1, last).map(sample => sample[8])) });
    }
    console.table(resultados);
    assert.ok(resultados.every(r => r.parados === 0 && Number(r.erroPx) <= 1.45 && r.cameraPx === 0),
      'A caminhada contínua apresentou pausas ou velocidade irregular');
    for (const [width, height, scale] of [[1280, 720, 2], [1366, 768, 2], [1920, 1080, 4]]) {
      await page.setViewportSize({ width, height });
      await page.waitForFunction(scale => document.querySelector('canvas').getBoundingClientRect().width === 480 * scale, scale);
      assert.equal(await page.evaluate(() => window.__arte.scene.getScene('Game').cameras.main.zoom), 1);
    }
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.textContent = 'Ativar tela cheia no teste';
      button.style.cssText = 'position: fixed; z-index: 9999; top: 0; left: 0';
      button.onclick = () => { void document.querySelector('canvas').requestFullscreen(); };
      document.body.append(button);
    });
    await page.getByRole('button', { name: 'Ativar tela cheia no teste' }).click();
    await page.waitForFunction(() => Boolean(document.fullscreenElement));
    await page.evaluate(() => document.exitFullscreen());
    await page.getByRole('button', { name: 'Ativar tela cheia no teste' }).evaluate(button => button.remove());

    // O adaptador Phaser aplica a posição do passo lógico anterior.
    const simulacoes = await page.evaluate(() => {
      const game = window.__arte;
      const w = game.scene.getScene('Game');
      const grid = w.gridEngine;
      game.loop.sleep();
      const free = (x, y) => w.sceneVisuals.isLandingTile({ x, y }) && !grid.isBlocked({ x, y });
      let start;
      for (let y = 2; y < w.world.board.height - 8 && !start; y++) for (let x = 2; x < w.world.board.width - 4; x++) {
        if ([0, 1, 2, 3].every(i => free(x + i, y)) &&
            [1, 2, 3, 4, 5, 6, 7].every(i => free(x + 2, y + i))) {
          start = { x, y };
          break;
        }
      }
      if (!start) throw new Error('Não encontrou corredor com curva');
      const results = [];
      let time = w.time.now;
      const key = (name, event) => w.heroMovement.keys[name].emit(event);
      for (const fps of [30, 60, 120, 144]) {
        const dt = 1000 / fps;
        const step = (delta = dt) => w.sys.step(time += delta, delta);
        const ticks = ms => { for (let t = 0; t < ms; t += dt) step(); };
        grid.setPosition('player', start);
        w.state.walks.get('player').reset();
        key('RIGHT', 'down');
        // O down real também marca isDown, usado pela prioridade de teclas.
        w.heroMovement.keys.RIGHT.isDown = true;
        ticks(285);
        key('DOWN', 'down');
        w.heroMovement.keys.DOWN.isDown = true;
        let turned = false;
        let stopped = 0;
        let maxError = 0;
        let phaseErrors = 0;
        let previousDelta = dt;
        for (let i = 0; i < Math.round(fps * 0.9); i++) {
          const x = w.world.player.x;
          const y = w.world.player.y;
          const delta = i === 7 ? 67 : dt;
          step(delta);
          const moved = Math.abs(x - w.world.player.x) + Math.abs(y - w.world.player.y);
          stopped += Number(moved === 0);
          maxError = Math.max(maxError, Math.abs(moved - previousDelta * 0.16));
          previousDelta = delta;
          turned ||= w.world.player.y > y;
          const walk = w.state.walks.get('player');
          const faseCorreta = Number(w.world.player.frame.name) % 6 === walk.frames[Math.floor(walk.traveled * walk.frames.length / walk.cycle)];
          phaseErrors += Number(walk.idleFor > 0 || !faseCorreta);
        }
        // Soltar a tecla mais antiga não deve alterar a direção enquanto a atual está pressionada.
        w.heroMovement.keys.RIGHT.isDown = false;
        key('RIGHT', 'up');
        const y = w.world.player.y;
        ticks(80);
        const priority = w.world.player.y > y;
        w.heroMovement.keys.DOWN.isDown = false;
        key('DOWN', 'up');
        ticks(300);
        const stoppedAfterRelease = !grid.isMoving('player');
        grid.setPosition('player', start);
        key('RIGHT', 'down');
        key('RIGHT', 'up');
        ticks(300);
        const shortTap = w.position.x === start.x + 1 && !grid.isMoving('player');
        grid.setPosition('player', start);
        grid.turnTowards('player', 'right');
        step();
        const launchX = w.world.player.x;
        key('RIGHT', 'down');
        w.heroMovement.keys.RIGHT.isDown = true;
        key('SHIFT', 'down');
        ticks(90);
        const dodge = grid.getSpeed('player') === 10 && w.world.player.x > launchX;
        let afterDodgeStops = 0;
        for (let t = 0; t < 200; t += dt) {
          const x = w.world.player.x;
          step();
          afterDodgeStops += Number(w.world.player.x === x);
        }
        const recovered = grid.getSpeed('player') === 5 && afterDodgeStops === 0;
        w.heroMovement.keys.RIGHT.isDown = true;
        ticks(70);
        window.dispatchEvent(new Event('blur'));
        ticks(300);
        const blur = !grid.isMoving('player') && !w.heroMovement.heldMovement.length;
        results.push({ fps, turned, stopped, maxError, phaseErrors, priority, stoppedAfterRelease, shortTap, dodge, recovered, blur });
        ticks(700);
      }
      return results;
    });
    console.table(simulacoes);
    for (const { fps, stopped, maxError, phaseErrors, ...flags } of simulacoes) {
      assert.deepEqual({ stopped, phaseErrors }, { stopped: 0, phaseErrors: 0 }, `${fps} FPS`);
      assert.ok(maxError <= 1.45 && Object.values(flags).every(Boolean), JSON.stringify({ fps, maxError, ...flags }));
    }
    await page.close();
  }
} finally {
  await browser.close();
}
