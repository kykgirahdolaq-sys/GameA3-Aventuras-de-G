// Teste do andar do herói (etapa 1.1), chamado pelo smoke-jogo.mjs. Anda nas 4 direções no modo dev e confere,
// quadro a quadro, o que o herói mostra. Reprova se:
//  - aparecer quadro de outra direção (linha da folha diferente da direção do passo);
//  - a textura do herói trocar no meio do passo, ou o flipX mudar;
//  - a espada (mão da arma) trocar de camada (atrás/frente) entre quadros do mesmo passo, ou mostrar pose de outra direção.
// Não mexe no jogo: só lê pelo gancho `__devJogo.heroi` (src/systems/devHeroi.ts).

import { readFileSync } from 'node:fs';
import { conferirAndar } from './andar-visual.mjs';

const LINHA = { down: 0, left: 1, right: 2, up: 3 };
const NOME = { down: 'baixo', left: 'esquerda', right: 'direita', up: 'cima' };
const QUADROS_POR_LINHA = 6; // folha do cavaleiro-sem-arma: 6 quadros por direção
const MAO_POR_LINHA = 10; // a folha da mão tem 10 colunas por direção (linha * 10 + quadro)
const TEXTURA_HEROI = 'cavaleiro-sem-arma';

// A mão da espada não pode pular de lado no ciclo de andar (6 quadros): para cima, no máximo 3 px de variação em x.
function conferirPulosDaMao(erros) {
  const ficha = JSON.parse(readFileSync(new URL('../src/config/armas-visuais.json', import.meta.url), 'utf8'));
  for (const [id, arma] of Object.entries(ficha.armas)) {
    for (const [d, dir] of Object.keys(LINHA).entries()) {
      if (dir !== 'up') continue; // só cima: o defeito visto; em baixo a mão acompanha o balanço do corpo
      const xs = arma.poses[d].slice(0, QUADROS_POR_LINHA).map(p => p.x);
      if (Math.max(...xs) - Math.min(...xs) > 3) erros.push(`andar ${NOME[dir]}: a mão de ${id} pula de lado no passo (x ${xs.join(',')})`);
    }
  }
}

export async function testarAndarHeroi(page, erros) {
  conferirPulosDaMao(erros);
  conferirAndar(erros); // pixels das folhas: espada, capa, topo e tronco entre quadros vizinhos
  await page.evaluate(() => window.__devJogo.heroi.gravar(true));
  for (const dir of Object.keys(LINHA)) {
    let andou = 0;
    for (let i = 0; i < 3; i++) {
      const comecou = await page.evaluate(d => window.__devJogo.heroi.mover(d), dir);
      if (!comecou) break;
      andou++;
      await page.waitForFunction(() => !window.__devJogo.heroi.estado().andando, undefined, { timeout: 5000 }).catch(() => {});
    }
    if (andou === 0) erros.push(`andar: o herói não começou a andar para ${NOME[dir]} (o passo foi bloqueado)`);
  }
  await page.evaluate(() => window.__devJogo.heroi.gravar(false));
  const quadros = await page.evaluate(() => window.__devJogo.heroi.quadros());

  for (const dir of Object.keys(LINHA)) {
    const passo = quadros.filter(q => q.dir === dir && q.andando);
    if (!passo.length) { erros.push(`andar: nenhum quadro de passo gravado para ${NOME[dir]}`); continue; }
    const linhaOk = LINHA[dir];
    const seq = [];
    for (const q of passo) {
      const linha = Math.floor(q.quadro / QUADROS_POR_LINHA);
      if (linha !== linhaOk) erros.push(`andar ${NOME[dir]}: quadro ${q.quadro} do herói é da linha ${linha} (${Object.keys(LINHA)[linha]}), esperado a linha ${linhaOk}`);
      if (q.textura !== TEXTURA_HEROI) erros.push(`andar ${NOME[dir]}: textura ${q.textura} no meio do passo (esperado ${TEXTURA_HEROI})`);
      seq.push(q.quadro);
    }
    const flips = new Set(passo.map(q => q.flipX));
    if (flips.size > 1) erros.push(`andar ${NOME[dir]}: flipX mudou no meio do passo (${[...flips].join(' e ')})`);

    const maos = passo.flatMap(q => q.maos.map(m => ({ ...m, quadroHeroi: q.quadro })));
    const camadas = new Set(maos.map(m => m.camada));
    if (camadas.size > 1) {
      const lista = maos.map(m => `${m.camada === 'atras' ? 'A' : 'F'}${m.quadroHeroi % QUADROS_POR_LINHA + 1}`).join(' ');
      erros.push(`andar ${NOME[dir]}: a espada trocou de camada (atrás/frente) no passo: ${lista}`);
    }
    for (const m of maos) {
      const linhaMao = Math.floor(m.quadro / MAO_POR_LINHA);
      if (linhaMao !== linhaOk) erros.push(`andar ${NOME[dir]}: a espada mostra a pose da linha ${linhaMao}, esperado ${linhaOk}`);
    }
    console.log(`andar ${NOME[dir]}: quadros ${seq.map(s => s % QUADROS_POR_LINHA + 1).join(',')} · espada ${[...camadas].join('/') || 'sem'}`);
  }
}
