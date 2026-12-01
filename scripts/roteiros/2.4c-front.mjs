// Etapa 2.4c (G-Front): npm run testar -- scripts/roteiros/2.4c-front.mjs
// Confere, pelo gancho dev `__devAudio`, o que o teste consegue ver do áudio de chefes e da Vila:
// loop com pontos (loopStart/loopEnd) na Vila e na luta do Varkhaz, rugido/morte do Varkhaz, faixa do Velak por fase,
// som de morte do dragão do Velak e escala do dragão depois de "morrer" (sem encolher).
const audio = (j) => j.page.evaluate(() => window.__devAudio());
const perto = (a, b) => Math.abs(a - b) < 0.01;

export default async (j) => {
  await j.passo('Vila: música do Cântico em loop com pontos de volta', async () => {
    await j.ate(() => window.__devAudio?.().musica);
    const m = (await audio(j)).musica;
    j.checar(m.chave === 'tema-cidade' && m.loop && m.webAudio, `música da Vila inesperada: ${JSON.stringify(m)}`);
    j.checar(perto(m.loopStart, 1.943) && perto(m.loopEnd, 153.943), `pontos do loop da Vila: ${m.loopStart}..${m.loopEnd}`);
  });

  await j.passo('Pico: rugido na entrada e música da luta em loop só na arena', async () => {
    await j.irPara('cume', 713);
    j.checar(!(await audio(j)).varkhaz, 'a música do Varkhaz não podia tocar antes de acordar o chefe');
    await j.salaDoChefe();
    await j.ate(() => window.__devAudio().cues.includes('rugido-varkhaz'), undefined, 15000);
    await j.ate(() => window.__devAudio().varkhaz, undefined, 15000);
    const v = (await audio(j)).varkhaz;
    j.checar(v.chave === 'varkhaz-musica' && v.loop && v.webAudio, `música do Varkhaz inesperada: ${JSON.stringify(v)}`);
    j.checar(perto(v.loopStart, 2.0918) && perto(v.loopEnd, 121.2644), `pontos do loop do Varkhaz: ${v.loopStart}..${v.loopEnd}`);
    await j.ate(() => window.__devArena.estado().invulneravel === false, undefined, 20000);
    await j.foto('01-varkhaz-luta');
  });

  await j.passo('Varkhaz morre: som de morte e a música para', async () => {
    await j.page.evaluate(() => window.__devArena.matarChefe());
    await j.ate(() => window.__devAudio().cues.includes('morte-varkhaz'), undefined, 10000);
    await j.ate(() => !window.__devAudio().varkhaz, undefined, 10000);
  });

  await j.passo('Volta à Vila: música da Vila de novo, a do Varkhaz fora', async () => {
    await j.irPara('cidade', 397);
    await j.ate(() => window.__devAudio?.().musica?.chave === 'tema-cidade');
    j.checar(!(await audio(j)).varkhaz, 'a música do Varkhaz continuou tocando na Vila');
  });

  await j.passo('Velak: fase 1 usa o corpo; fase 2 em diante a música da fase 4', async () => {
    await j.irPara('sonho', 871);
    await j.salaDoChefe();
    await j.ate(() => window.__devAudio().velakFaixa === 'corpo', undefined, 20000);
    await j.ate(() => window.__devArena.estado().invulneravel === false, undefined, 20000);
    await j.page.evaluate(() => window.__devArena.matarChefe());
    await j.ate(() => window.__devAudio().cues.includes('morte-dragao-velak'), undefined, 10000);
    await j.ate(() => window.__devAudio().velakFaixa === 'final', undefined, 10000);
  });

  await j.passo('Dragão do Velak morre sem encolher (escala de luta)', async () => {
    await j.esperar(500);
    await j.foto('02-velak-morte-dragao');
    await j.esperar(1500);
    const e = (await audio(j)).escalaChefe;
    j.checar(e && e.x === 2 && e.y === 2, `escala do Velak depois de morrer: ${JSON.stringify(e)} (esperado 2x2)`);
    await j.foto('03-velak-espirito');
  });

  await j.passo('Velak fases 3 e 4 seguem na música da fase 4', async () => {
    for (const fase of [3, 4]) {
      await j.page.evaluate(() => window.__devArena.matarChefe());
      await j.ate((f) => window.__devArena.fase() && window.__devAudio().velakFaixa === 'final', fase, 10000);
      await j.esperar(1500);
    }
    j.checar((await audio(j)).velakFaixa === 'final', 'faixa da fase 4 inesperada');
  });
};
