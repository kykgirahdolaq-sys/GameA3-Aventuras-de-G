// Percorre as oito direções com o teclado e compara corpo, mão e lâmina no jogo.
import { readFileSync } from 'node:fs';
import { conferirAndar } from './andar-visual.mjs';

const { maos, punhos } = JSON.parse(readFileSync(new URL('../src/config/gareth-mao.json', import.meta.url), 'utf8'));
const direcoes = [
  ['sul', 'ArrowDown'], ['sudoeste', 'ArrowDown', 'ArrowLeft'],
  ['oeste', 'ArrowLeft'], ['noroeste', 'ArrowUp', 'ArrowLeft'],
  ['norte', 'ArrowUp'], ['nordeste', 'ArrowUp', 'ArrowRight'],
  ['leste', 'ArrowRight'], ['sudeste', 'ArrowDown', 'ArrowRight']
];
const quadrosPorDirecao = 9;

export async function testarAndarHeroi(page, erros) {
  await page.evaluate(() => {
    const jogo = window.__phaserGame.scene.getScene('Game');
    const indice = jogo.progress.mochila.indexOf('espada');
    if (indice >= 0) jogo.equip(indice, 'arma');
  });
  conferirAndar(erros); // Preserva a verificação do atlas e das folhas legadas.
  for (const [linha, [nome, ...teclas]] of direcoes.entries()) {
    await page.evaluate(() => {
      window.__devVila.teleportar(28, 10);
      window.__devJogo.heroi.gravar(true);
    });
    try {
      for (const tecla of teclas) await page.keyboard.down(tecla);
      await page.waitForFunction(linha => new Set(window.__devJogo.heroi.quadros()
        .filter(q => q.andando && Math.floor(q.quadro / 9) === linha && q.quadro % 9)
        .map(q => q.quadro)).size === 8, linha, { timeout: 5500 });
    } catch {
      erros.push(`andar ${nome}: o jogo não exibiu os oito quadros da corrida`);
    } finally {
      await Promise.all(teclas.map(tecla => page.keyboard.up(tecla)));
    }
    await page.waitForFunction(() => {
      const { andando, quadro } = window.__devJogo.heroi.estado();
      return !andando && quadro % 9 === 0;
    });
    const { passo, parado } = await page.evaluate(linha => {
      const { heroi } = window.__devJogo;
      heroi.gravar(false);
      return {
        passo: heroi.quadros().filter(q => q.andando && Math.floor(q.quadro / 9) === linha && q.quadro % 9),
        parado: heroi.estado()
      };
    }, linha);
    const validos = passo.every(q => {
      const i = q.quadro % quadrosPorDirecao;
      const espada = q.maos.find(m => m.textura.startsWith('mao-espada-gareth'));
      const [x, y] = maos[linha][i];
      const [px, py] = punhos[linha];
      const girada = i !== 4 && i !== 8;
      const camadaCerta = girada ? espada?.textura.startsWith(`mao-espada-gareth-pose-${linha}-`) :
        espada?.textura === 'mao-espada-gareth' && espada.quadro === linha;
      return q.textura === 'cavaleiro-gareth' && !q.flipX && espada && camadaCerta &&
        espada.camada === (linha >= 3 && linha <= 5 ? 'atras' : 'frente') &&
        espada.x === x - (girada ? 48 : px) && espada.y === y - (girada ? 48 : py);
    });
    if (!passo.length || !validos) erros.push(`andar ${nome}: desalinhamento do corpo ou da espada`);
    if (parado.quadro !== linha * quadrosPorDirecao) erros.push(`andar ${nome}: não manteve a direção na pose parada`);
    console.log(`andar ${nome}: ${new Set(passo.map(q => q.quadro)).size}/8 quadros`);
  }
  await page.evaluate(() => {
    window.__devVila.teleportar(12, 20);
    window.__devJogo.heroi.gravar(true);
  });
  await page.keyboard.press('Space');
  const estadoGolpe = await page.waitForFunction(() => {
    const jogo = window.__phaserGame.scene.getScene('Game');
    const pose = window.__devJogo.heroi.estado();
    return jogo.playerCombat.attack && pose.textura === 'cavaleiro-gareth' &&
      pose.maos.some(m => m.textura.startsWith('mao-espada-gareth-pose-'));
  });
  await estadoGolpe.dispose();
  await page.waitForFunction(() => !window.__phaserGame.scene.getScene('Game').playerCombat.attack);
  const golpe = await page.evaluate(() => {
    const { heroi } = window.__devJogo;
    heroi.gravar(false);
    return heroi.quadros();
  });
  const corpo = new Set(golpe.map(q => q.quadro));
  const espada = new Set(golpe.flatMap(q => q.maos.filter(m => m.textura.startsWith('mao-espada-gareth')).map(m => m.textura)));
  if (corpo.size < 3 || espada.size < 3) erros.push('golpe: o corpo ou a espada ficou preso à mesma pose');
}
