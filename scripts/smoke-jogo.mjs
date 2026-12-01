// Smoke automático: abre o jogo UMA vez (scripts/jogo-teste.mjs), entra no modo dev, troca de mapa pelo painel F8
// e falha (exit 1) em qualquer erro de página ou console.error.
// Uso: npm run smoke   (porta: SMOKE_PORT, padrão 5199 na pasta principal e uma por área; servidor já ligado é reaproveitado)
// Limite: SMOKE_LIMITE_S (padrão 180 s; leva ~60 s). Passou do limite = fecha tudo e sai com código 3, sem travar.
// Nunca rode o smoke várias vezes seguidas "para ver se falha de novo": o `checar` já tenta uma 2ª vez sozinho.
import { join } from 'node:path';
import { abrirJogo, ate, clicar, irPara, salaDoChefe, vigiar } from './jogo-teste.mjs';
import { testarAndarHeroi } from './smoke-andar-heroi.mjs';

vigiar(Number(process.env.SMOKE_LIMITE_S || 180), 'SMOKE');

const erros = [];
let jogo;
let shotDir = '(sem capturas)';
let devSaida = '';
try {
  jogo = await abrirJogo({ prefixo: 'smoke-aventuras-', erros });
  const { page } = jogo;
  shotDir = jogo.shotDir;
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
  const ini = await page.evaluate(() => ({ vivos: window.__devArena.monstrosVivos(), aberta: window.__devArena.passagemAberta(), fogo: window.__devArena.paredeFogoVisivel(), fase: window.__devArena.fase() }));
  if (ini.vivos <= 0 || ini.aberta || !ini.fogo || ini.fase !== 'monstros') erros.push(`Cripta (b): esperava monstros vivos e passagem fechada, veio ${JSON.stringify(ini)}`);
  await page.evaluate(() => window.__devArena.matarMonstros());
  await espera('(b) passagem abre', () => window.__devArena.passagemAberta() && !window.__devArena.paredeFogoVisivel() && window.__devArena.fase() === 'passagem-aberta');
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
  const re = await page.evaluate(() => ({ vivos: window.__devArena.monstrosVivos(), aberta: window.__devArena.passagemAberta(), fogo: window.__devArena.paredeFogoVisivel(), fase: window.__devArena.fase(), chefe: window.__devArena.estado().chefeVivo }));
  if (re.vivos <= 0 || re.aberta || !re.fogo || re.fase !== 'monstros' || !re.chefe) erros.push(`Cripta (c): arena não reiniciou, veio ${JSON.stringify(re)}`);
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
  await espera('portal de volta exibe Vila de Adriel', () => {
    const entrada = window.__phaserGame.scene.getScene('UI').entrada;
    return window.__devMapa === 'cidade' && entrada?.texture.key === 'entrada-cidade' && entrada.alpha >= 0.85;
  });
  await page.screenshot({ path: join(shotDir, '09-volta-vila.png') });
  await page.keyboard.press('F8');
  await page.waitForTimeout(400);
  await page.keyboard.press('F1');
  await page.waitForTimeout(400);
} catch (e) {
  erros.push(`falha no smoke: ${e.message}`);
  devSaida = e.devSaida || '';
} finally {
  if (jogo) { devSaida = jogo.devSaida(); await jogo.fechar(); }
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
