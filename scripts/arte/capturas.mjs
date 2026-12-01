import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { colisao, imagemColisao, mapas } from './mapas.mjs';

const [fase = 'depois', url = 'http://127.0.0.1:5173', filtro] = process.argv.slice(2);
if (!['antes', 'depois'].includes(fase)) throw new Error('Use antes ou depois.');
const pasta = new URL(`../../docs/arte/antes-depois/${fase}/`, import.meta.url);
await mkdir(pasta, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const erros = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', error => erros.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) erros.push(`${response.status()} ${response.url()}`);
  });
  await page.route('**/src/main.ts*', async route => {
    const response = await fetch(route.request().url());
    const código = (await response.text()).replace("new Phaser.Game({", "window.__arte = new Phaser.Game({ seed: ['aventuras'],");
    await route.fulfill({ contentType: 'application/javascript', body: código });
  });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(url);
  const esperar = async (regiao, playing) => {
    await page.waitForFunction(({ regiao, playing }) => {
      const world = window.__arte?.scene.getScene('Game');
      return world?.scene.isActive() && world.playing === playing && world.progress.mapa === regiao &&
        world.scene.isActive('UI');
    }, { regiao, playing });
  };
  const foto = async (nome, ms = 300) => {
    await page.clock.runFor(ms);
    if (filtro && !filtro.split(',').includes(nome)) return;
    await page.locator('#game > canvas').screenshot({ path: fileURLToPath(new URL(`${nome}.png`, pasta)) });
  };
  const rodar = (method, ...args) => page.evaluate(({ method, args }) => {
    const [scene, ...caminho] = method.split('.');
    let alvo = window.__arte.scene.getScene(scene);
    for (const parte of caminho.slice(0, -1)) alvo = alvo[parte];
    alvo[caminho.at(-1)](...args);
  }, { method, args });

  await esperar('cidade', false);
  await foto('menu');
  await rodar('Game.startDev');
  await esperar('cidade', true);
  for (const regiao of mapas) {
    if (regiao !== 'cidade') {
      await rodar('Game.devTravel', regiao);
      await esperar(regiao, true);
    }
    await foto(regiao);
    const mapa = await page.request.get(`${url}/assets/maps/${regiao}.json`).then(res => res.json());
    await writeFile(new URL(`colisao-${regiao}.png`, pasta), imagemColisao(mapa));
    await writeFile(new URL(`estrutura-${regiao}.json`, pasta), JSON.stringify({
      width: mapa.width, height: mapa.height, tilewidth: mapa.tilewidth, tileheight: mapa.tileheight,
      colisao: colisao(mapa).map(Number).join(''),
      objetos: mapa.layers.filter(camada => camada.type === 'objectgroup')
    }));
    if (regiao === 'cidade') {
      await rodar('UI.toggleBag');
      await foto('mochila-e-equipamento');
      await rodar('UI.closeModal');
      await rodar('UI.inventoryPanel.openTrade', 'ferreiro');
      await foto('loja');
      await rodar('UI.closeModal');
      await rodar('UI.toggleLog');
      await foto('registro-e-status');
      await rodar('UI.toggleLog');
      await rodar('UI.pauseMenu');
      await foto('pausa');
      await rodar('UI.closeModal');
    }
    if (regiao === 'ruinas') {
      await page.evaluate(() => {
        const world = window.__arte.scene.getScene('Game');
        const alvo = [...world.world.monsters.values()][0];
        world.gridEngine.setPosition('player', {
          x: world.gridEngine.getPosition(alvo.id).x + 1, y: world.gridEngine.getPosition(alvo.id).y
        });
        world.sceneTarget.select(alvo);
        world.sceneCombat.damageMonster(alvo, 1);
      });
      await foto('combate', 128);
    }
    if (regiao === 'cume' || regiao === 'sonho') {
      await page.evaluate(() => {
        const world = window.__arte.scene.getScene('Game');
        const boss = world.world.dragon ?? world.world.velak;
        const sprite = boss.sprite;
        world.cameras.main.stopFollow().centerOn(sprite.x + sprite.width / 2, sprite.y + sprite.height / 2);
      });
      await foto(regiao === 'cume' ? 'varkhaz' : 'velak', 650);
    }
  }
  if (erros.length) throw new Error(erros.join('\n'));
  console.log(`Capturas e quatro máscaras de colisão gravadas em ${fase}.`);
} catch (error) {
  if (erros.length) console.error(erros.join('\n'));
  throw error;
} finally {
  await browser.close();
}
