// Música das arenas: npm run testar -- scripts/roteiros/musica-arenas.mjs
// Cripta e Pico tocam a própria música em loop; ela para na sala do chefe, não volta com a vitória e volta ao sair da sala.
const audio = (j) => j.page.evaluate(() => window.__devAudio());
const mover = (j, x, y) => j.page.evaluate(([a, b]) => window.__devArena.moverHeroiPara(a, b), [x, y]);

export default async (j) => {
  for (const [mapa, x, inicio, fim] of [['ruinas', 555, 64.5521, 160.5119], ['cume', 713, 4.2131, 166.6746]]) {
    await j.passo(mapa + ': música própria em loop na arena', async () => {
      await j.irPara(mapa, x);
      await j.ate((m) => window.__devAudio?.().musica?.chave === 'tema-' + m, mapa);
      const m = (await audio(j)).musica;
      j.checar(m.loop && m.webAudio && Math.abs(m.loopStart - inicio) < 0.01 && Math.abs(m.loopEnd - fim) < 0.01, JSON.stringify(m));
    });
    await j.passo(mapa + ': para na sala do chefe', async () => {
      await j.salaDoChefe();
      await j.ate(() => !window.__devAudio().musica, undefined, 5000);
      await j.ate(() => window.__devArena.fase() === 'luta', undefined, 20000);
      j.checar(!(await audio(j)).musica, 'a música da arena voltou durante a luta');
      if (mapa === 'cume') await j.ate(() => window.__devAudio().varkhaz, undefined, 15000);
    });
    await j.passo(mapa + ': não volta com a vitória, só ao sair da sala', async () => {
      await j.page.evaluate(() => window.__devArena.matarChefe());
      await j.ate(() => window.__devArena.fase() === 'vitoria', undefined, 20000);
      await j.esperar(2500);
      j.checar(!(await audio(j)).musica, 'a música da arena tocou na sala depois da vitória');
      const entrada = await j.page.evaluate(() => window.__devArena.layout().entrada);
      await mover(j, entrada.x, entrada.y);
      await j.ate((m) => window.__devAudio().musica?.chave === 'tema-' + m, mapa, 5000);
    });
  }
  await j.passo('Templo dos Sonhos: a faixa da fase 1 começa na arena e continua na luta', async () => {
    await j.irPara('sonho', 871);
    await j.ate(() => window.__devAudio().velakFaixa === 'corpo' && window.__devArena.fase() === 'monstros');
    j.checar(!(await audio(j)).musica, 'o tema genérico tocou junto com a faixa do Velak');
    await j.salaDoChefe();
    await j.ate(() => window.__devArena.fase() === 'luta' && window.__devAudio().velakFaixa === 'corpo', undefined, 20000);
  });
  await j.passo('Vila: volta a música da Vila', async () => {
    await j.irPara('cidade', 397);
    await j.ate(() => window.__devAudio?.().musica?.chave === 'tema-cidade');
  });
};
