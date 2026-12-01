import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const [fase, url = 'http://127.0.0.1:5177'] = process.argv.slice(2);
assert.ok(fase === 'antes' || fase === 'depois', 'Indique antes ou depois.');
const destino = new URL(`../../docs/arte/adriel-terreno/${fase}/`, import.meta.url);
await mkdir(destino, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({ viewport: { width: 1093, height: 687 } });
  const erros = [];
  page.on('pageerror', error => erros.push(error.message));
  page.on('console', message => { if (message.type() === 'error') erros.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) erros.push(response.url()); });
  await page.route('**/src/main.ts*', async route => {
    const resposta = await route.fetch();
    const codigo = (await resposta.text()).replace('new Phaser.Game({', 'window.__arte = new Phaser.Game({');
    await route.fulfill({ response: resposta, body: codigo });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__arte?.scene.isActive('UI'));
  await page.evaluate(() => window.__arte.scene.getScene('Game').startDev());
  await page.waitForFunction(() => window.__devVila && window.__arte.scene.getScene('Game').playing);
  if (fase === 'depois') {
    const chegada = async ([x, y]) => {
      await page.evaluate(([x, y]) => window.__devVila.andarPara(x, y), [x,y]);
      await page.waitForFunction(([x,y]) => {
        const atual = window.__devVila.posicao();
        return atual.x === x && atual.y === y && !window.__devVila.andando();
      }, [x,y], { timeout: 30000 });
    };
    for (const destino of [[18,24],[21,15],[26,17],[7,15],[37,15],[39,23],
      [14,7],[25,7],[36,7],[17,15],[14,15]]) {
      await chegada(destino);
      console.log(`Chegou a ${destino.join(',')}.`);
    }
    assert.equal(await page.evaluate(() => window.__devVila.bloqueado(14,14)),true);
    await page.evaluate(() => window.__devVila.tentar('up'));
    await page.waitForFunction(() => !window.__devVila.andando());
    assert.deepEqual(await page.evaluate(() => window.__devVila.posicao()), { x:14,y:15 });
  }
  for (const [nome,x,y,zoom] of [
    ['mapa-inteiro',25,15,.28],['lago-forja',17.8,13.6,.8],['estrada',13.4,21.5,.85],
    ['praca-alda',33.1,17.4,.76],['encosta-sul',24,26.5,.85],['escada-portais',25,8.5,.85]
  ]) {
    await page.evaluate(([x,y,zoom]) => {
      const jogo = window.__arte.scene.getScene('Game');
      jogo.scene.setVisible(false,'UI');
      jogo.cameras.main.stopFollow().removeBounds().setZoom(zoom).centerOn(x*32,y*32);
    }, [x,y,zoom]);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.locator('#game > canvas').screenshot({ path: fileURLToPath(new URL(`${nome}.png`,destino)) });
  }
  assert.deepEqual(erros, []);
  console.log(`Capturas ${fase} gravadas sem erros de console.`);
} finally {
  await browser.close();
}
