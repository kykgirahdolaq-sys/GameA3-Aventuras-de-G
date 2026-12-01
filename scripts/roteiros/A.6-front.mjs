// Etapa A.6 (G-Front): Refino da Vila de Adriel.
// npm run testar -- scripts/roteiros/A.6-front.mjs            (tamanho padrão)
// npm run testar -- scripts/roteiros/A.6-front.mjs --tamanho 1920x1080
// Prova, com capturas: praça e caminho, 3 portais distintos (aberto/trancado/vencido), forja e mercado com placa e luz,
// NPCs na frente do próprio prédio. Casos difíceis: (a) casa e borda barram o herói, (b) save antigo mostra portal vencido
// e abre normal, (c) voltar da arena nasce em ponto livre.
const vila = (j, fn, ...args) => j.page.evaluate(([f, a]) => window.__devVila[f](...a), [fn, args]);
const esperaVila = (j) => j.ate(() => window.__devVila && window.__devMapa === 'cidade' && !!window.__devVila.posicao(), undefined, 30000);
const tentar = async (j, dir) => { await vila(j, 'tentar', dir); await j.esperar(550); return vila(j, 'posicao'); };
const igual = (a, b) => a.x === b.x && a.y === b.y;

export default async (j) => {
  await j.passo('Vila carregada com o gancho de teste', () => esperaVila(j));
  await j.foto('01-entrada');

  await j.passo('Praça: 3 portais com sinais próprios (aberto = anel; trancado = véu, cadeado e correntes)', async () => {
    const p = await vila(j, 'praca');
    j.checar(p.length === 3, `esperava 3 portais, veio ${p.length}`);
    j.checar(p[0].estado === 'aberta' && p[0].sinais.includes('anel') && p[0].sinais.includes('runas'), `Cripta inesperada: ${JSON.stringify(p[0])}`);
    for (const t of [p[1], p[2]]) j.checar(t.estado === 'trancada' && ['veu', 'cadeado', 'correntes'].every((s) => t.sinais.includes(s)), `portal trancado inesperado: ${JSON.stringify(t)}`);
    await vila(j, 'teleportar', 51, 11);
    await j.esperar(900);
    await j.foto('02-praca-trancados');
  });

  await j.passo('Forja de Bram: ferreiro junto à porta, luz e chispas', async () => {
    const n = await vila(j, 'npcs');
    j.checar(n.ferreiro.x === 22 && n.ferreiro.y === 22, `ferreiro fora da forja: ${JSON.stringify(n.ferreiro)}`);
    await vila(j, 'teleportar', 25, 22);
    await j.esperar(900);
    await j.foto('03-forja-de-bram');
  });

  await j.passo('Mercado e casa do guarda: mercador na barraca, guarda diante da porta, placas e janelas acesas', async () => {
    const n = await vila(j, 'npcs');
    j.checar(n.mercador.x === 33 && n.mercador.y === 20, `mercador fora da barraca: ${JSON.stringify(n.mercador)}`);
    j.checar(n.guarda.x === 38 && n.guarda.y === 22, `guarda fora da casa: ${JSON.stringify(n.guarda)}`);
    await vila(j, 'teleportar', 35, 22);
    await j.esperar(900);
    await j.foto('04-mercado-e-guarda');
  });

  await j.passo('Caminho: da entrada até a escada da praça sem passar por dentro de casa', async () => {
    await vila(j, 'teleportar', 14, 29);
    await j.esperar(700);
    await j.foto('05-entrada-caminho');
  });

  await j.passo('Caminho de verdade: do mercado, passando pelo guarda parado diante da casa, até o lado leste', async () => {
    await vila(j, 'teleportar', 34, 22);
    await j.esperar(200);
    await vila(j, 'andarPara', 41, 21);
    await j.ate(() => { const p = window.__devVila.posicao(); return p.x === 41 && p.y === 21; }, undefined, 12000);
    const n = await vila(j, 'npcs');
    j.checar(n.guarda.x === 38 && n.guarda.y === 22, 'o guarda saiu do lugar');
  });

  await j.passo('Caso difícil (a): casa barra o herói (porta da forja, casa do guarda e o corredor que atravessava a casa)', async () => {
    for (const [x, y, dir, lado] of [[21, 22, 'up', 'forja'], [37, 22, 'up', 'casa do guarda'], [35, 20, 'right', 'lado da casa do guarda']]) {
      await vila(j, 'teleportar', x, y);
      await j.esperar(200);
      const antes = await vila(j, 'posicao');
      const depois = await tentar(j, dir);
      j.checar(igual(antes, depois), `o herói entrou na ${lado}: de ${JSON.stringify(antes)} para ${JSON.stringify(depois)}`);
    }
    for (const [x, y] of [[36, 20], [37, 21], [22, 21], [9, 30]]) j.checar(await vila(j, 'colisao', x, y), `célula de casa livre: ${x},${y}`);
  });

  await j.passo('Caso difícil (a): borda do mapa barra o herói (fim da estrada e margem)', async () => {
    let x = 0;
    while (x < 12 && (await vila(j, 'colisao', x, 34))) x++;
    j.checar(x < 12, 'não achei o fim da estrada');
    await vila(j, 'teleportar', x, 34);
    await j.esperar(300);
    await j.foto('06-fim-da-estrada');
    const antes = await vila(j, 'posicao');
    const depois = await tentar(j, 'left');
    j.checar(igual(antes, depois), `o herói passou da borda: de ${JSON.stringify(antes)} para ${JSON.stringify(depois)}`);
    for (const [cx, cy] of [[0, 0], [64, 0], [0, 36], [64, 36], [0, 34], [1, 35], [2, 36]]) j.checar(await vila(j, 'colisao', cx, cy), `borda livre em ${cx},${cy}`);
  });

  await j.passo('Caso difícil (b): save antigo com arenas vencidas mostra portais vencidos', async () => {
    await vila(j, 'teleportar', 51, 11);
    const vencidas = await vila(j, 'aplicarSaveAntigo', { dragaoDerrotado: true, velakDerrotado: true, descobertos: ['cidade', 'ruinas', 'cume', 'sonho'] });
    j.checar(vencidas.join() === 'cripta,pico,covil', `migração inesperada: ${vencidas}`);
    const p = await vila(j, 'praca');
    for (const t of p) j.checar(t.estado === 'vencida' && t.sinais.includes('selo') && !t.sinais.includes('cadeado'), `portal não ficou vencido: ${JSON.stringify(t)}`);
    await j.esperar(900);
    await j.foto('07-praca-vencidos');
  });

  await j.passo('Caso difícil (b): portal vencido abre normal (Cripta)', async () => {
    await j.page.evaluate(() => { delete window.__devVila; });
    await j.page.evaluate(() => window.__devJogo.portalDaPraca(1));
    await j.ate(() => window.__devMapa === 'ruinas', undefined, 30000);
    await j.esperar(900);
    await j.foto('08-cripta-aberta');
  });

  await j.passo('Caso difícil (c): voltar da arena nasce em ponto livre da Vila', async () => {
    await j.page.evaluate(() => { delete window.__devVila; });
    await j.irPara('cidade', 397); // F8: volta da arena à Vila
    await esperaVila(j);
    const pos = await vila(j, 'posicao');
    j.checar(!(await vila(j, 'colisao', pos.x, pos.y)), `nasceu dentro de colisão: ${JSON.stringify(pos)}`);
    const n = await vila(j, 'npcs');
    for (const [nome, t] of Object.entries(n)) j.checar(!igual(pos, t), `nasceu em cima de ${nome}`);
    await j.esperar(600);
    await j.foto('09-volta-da-arena');
  });
};
