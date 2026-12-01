// Exemplo de roteiro: npm run testar -- scripts/roteiros/exemplo.mjs
// Junte TUDO o que a tarefa precisa conferir num roteiro só: o jogo abre uma vez.
export default async (j) => {
  await j.passo('Vila carregada', () => j.ate(() => window.__devMapa === 'cidade' || window.__devMapa !== undefined));
  await j.foto('01-inicio');
  await j.passo('vai à Cripta pelo F8', () => j.irPara('ruinas', 555));
  await j.passo('arena da Cripta com monstros', async () => {
    const vivos = await j.page.evaluate(() => window.__devArena?.monstrosVivos());
    j.checar(vivos > 0, `esperava monstros vivos, veio ${vivos}`);
  });
  await j.foto('02-cripta');
  await j.passo('volta à Vila', () => j.irPara('cidade', 397));
};
