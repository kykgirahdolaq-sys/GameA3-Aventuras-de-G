// npm run testar -- scripts/roteiros/forja-bram.mjs --sem-dev
const espada = 'espada-cripta';
const custos = [20,35,55,80,110,150,200,260,340];
const ataques = [5,6,7,8,9,11,13,15,17,20];
const faixas = [1,1,1,2,2,3,3,4,4,5];

export default async (j) => {
  const { page, passo, checar, ate, clicar } = j;
  const mapaPronto = mapa => ate(mapa => {
    const game = window.__phaserGame;
    const world = game?.scene.getScene('Game');
    return world?.playing && !world.state.transitioning &&
      world.progress.mapa === mapa && game.scene.isActive('UI');
  }, mapa);

  await passo('Iniciar uma partida normal e entrar na Cripta', async () => {
    await page.evaluate(async () => {
      const { newProgress } = await import('/src/systems/progress.ts');
      const progresso = newProgress();
      progresso.ouro = 1250;
      window.__phaserGame.scene.getScene('Game').start(progresso);
    });
    await mapaPronto('cidade');
    await page.evaluate(() => window.__phaserGame.scene.getScene('Game').travel('ruinas'));
    await mapaPronto('ruinas');
  });

  await passo('Inimigo comum derruba uma espada de nível 1, sem duplicar o drop', async () => {
    const resultado = await page.evaluate(id => {
      const world = window.__phaserGame.scene.getScene('Game');
      const comuns = [...world.world.monsters.values()].filter(monstro => !world.isBoss(monstro));
      for (const alvo of comuns.slice(0,2)) world.sceneCombat.damageMonster(alvo, 10000);
      const caidas = [...world.sceneDrops.drops].filter(item => item.id === id);
      if (caidas.length !== 1) return { caidas: caidas.length };
      const drop = caidas[0];
      world.gridEngine.setPosition('player',drop.tile);
      drop.marker.emit('pointerdown', { leftButtonDown: () => true });
      return { caidas: 1, nivel: world.progress.forjaNivel, pegou: world.progress.mochila.includes(id) };
    }, espada);
    checar(resultado.caidas === 1 && resultado.pegou && resultado.nivel === 1, JSON.stringify(resultado));
  });

  let saldo;
  let danoBase;
  await passo('Voltar para Bram e abrir a Forja com F', async () => {
    await page.evaluate(() => window.__phaserGame.scene.getScene('Game').travel('cidade'));
    await mapaPronto('cidade');
    ({ saldo, danoBase } = await page.evaluate(id => {
      const world = window.__phaserGame.scene.getScene('Game');
      const p = world.progress;
      const { x, y } = world.world.merchants.get('ferreiro');
      const tile = [{x:x-1,y},{x:x+1,y},{x,y:y+1},{x,y:y-1}].find(tile => !world.gridEngine.isBlocked(tile));
      world.gridEngine.setPosition('player', tile);
      world.inventoryActions.equip(p.mochila.indexOf(id), 'arma');
      return { saldo: p.ouro, danoBase: world.damage };
    }, espada));
    await page.keyboard.press('f');
    await ate(() => window.__phaserGame.scene.getScene('UI').mode === 'forja');
    await j.foto('forja-nivel-1');
  });

  await passo('Confirmar os nove upgrades, com custo, ataque e aura corretos', async () => {
    for (const [i, custo] of custos.entries()) {
      const texto = await page.evaluate(() => window.__phaserGame.scene.getScene('UI').modal.list
        .filter(objeto => typeof objeto.text === 'string').map(objeto => objeto.text));
      checar(texto.some(t => t.includes(`Nível atual: ${i+1} `)), `nível atual ${i+1}`);
      checar(texto.some(t => t.includes(`Custo: ${custo} moedas`)), `custo ${custo}`);
      await clicar(546, 480);
      saldo -= custo;
      await ate(nivel => window.__phaserGame.scene.getScene('Game').progress.forjaNivel === nivel, i+2);
      await ate(faixa => window.__phaserGame.scene.getScene('Game').children.list
        .some(o => o.visible && o.texture?.key === `aura-forja-${faixa}`), faixas[i+1]);
      const atual = await page.evaluate(() => {
        const world = window.__phaserGame.scene.getScene('Game');
        return { ouro: world.progress.ouro, ataque: world.damage };
      });
      checar(atual.ouro === saldo && atual.ataque === danoBase + ataques[i+1] - ataques[0], JSON.stringify(atual));
    }
    const maximo = await page.evaluate(() => window.__phaserGame.scene.getScene('UI').modal.list
      .some(o => o.text === 'Nível máximo alcançado.'));
    checar(maximo,'aviso de nível máximo');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await j.foto('forja-nivel-10');
    await clicar(814, 480);
    await ate(() => window.__phaserGame.scene.getScene('UI').mode === null);
  });

  await passo('Trocar de arma, reabrir o jogo e recuperar o nível 10', async () => {
    const salvo = await page.evaluate(id => {
      const world = window.__phaserGame.scene.getScene('Game');
      const p = world.progress;
      world.inventoryActions.equip(p.mochila.indexOf('espada'), 'arma');
      return p.equipamento.arma === 'espada' && p.mochila.includes(id) && p.forjaNivel === 10;
    }, espada);
    checar(salvo, 'a espada de nível 10 voltou à mochila');
    await page.reload();
    await ate(() => window.__jogoPronto === true);
    await clicar(640, 518);
    await mapaPronto('cidade');
    const carregado = await page.evaluate(id => {
      const world = window.__phaserGame.scene.getScene('Game');
      world.inventoryActions.equip(world.progress.mochila.indexOf(id), 'arma');
      return world.progress.equipamento.arma === id && world.progress.forjaNivel === 10;
    }, espada);
    checar(carregado, 'a espada recarregou no nível 10');
    await ate(() => window.__phaserGame.scene.getScene('Game').children.list
      .some(o => o.visible && o.texture?.key === 'aura-forja-5'));
    await j.foto('espada-nivel-10-reaberta');
  });
};
