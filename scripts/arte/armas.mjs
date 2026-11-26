import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { cores } from './paleta.mjs';
import { assets } from './mapas.mjs';

const [fase = 'depois', url = 'http://127.0.0.1:5173'] = process.argv.slice(2);
assert.ok(['antes', 'depois'].includes(fase));
const depois = fase === 'depois';
const ids = ['espada','lanca','alabarda','brasa','arco','besta','azagaia','adaga-sonho'];
// Espadas recortadas da prancha (scripts/arte/espadas.mjs): golpeiam com o corpo da Espada de ferro.
const espadas = ['espada-enferrujada','espada-madeira','gladio-bronze','espada-longa','espada-cavaleiro',
  'cimitarra','espada-dentada','flamberge','lamina-runica','espada-sombras','espada-fogo-dourado'];
const out = new URL(`../../docs/arte/antes-depois/armas-${fase}/`, import.meta.url);
await mkdir(out, { recursive: true });
const ficha = depois && JSON.parse(await readFile(new URL('../../src/config/armas-visuais.json', import.meta.url), 'utf8'));

if (depois) {
  const paleta = new Set(cores.map(cor => parseInt(cor, 16)));
  assert.deepEqual(ficha.ordem, ids);
  for (const id of [...ids, ...espadas]) {
    const png = PNG.sync.read(await readFile(new URL(`arte/equipamento/${id}.png`, assets)));
    assert.deepEqual([png.width, png.height], [640, 256]);
    const arma = ficha.armas[id];
    assert.equal(arma.tempos.length, 5);
    assert.ok(arma.tempos[4] < 500);
    for (let i = 0; i < png.data.length; i += 4) {
      const [r,g,b,a] = png.data.subarray(i, i + 4);
      if (a !== 0) assert.ok(a === 255 && paleta.has(r << 16 | g << 8 | b), `Pixel fora da paleta em ${id}`);
    }
    for (const [d, poses] of arma.poses.entries()) {
      for (const [f, {x,y}] of poses.entries()) {
        if (id === 'azagaia' && f === 8) continue;
        const alpha = (x, y) => png.data[((d*64 + y)*640 + f*64 + x)*4 + 3];
        assert.equal(alpha(x, y), 255, `Pega vazia em ${id}/${d}/${f}`);
        const cortado = Array.from({ length: 64 }, (_, i) => i)
          .some(i => alpha(0, i) || alpha(63, i) || alpha(i, 0) || alpha(i, 63));
        assert.ok(!cortado, `Arte toca a borda em ${id}/${d}/${f}`);
      }
    }
  }
}

// Space só vira golpe se o buffer de ataque pegar o quadro certo: repete até o golpe começar.
async function golpear(page, condição, arg) {
  for (let tentativa = 0; ; tentativa++) {
    await page.keyboard.press('Space');
    try { await page.waitForFunction(condição, arg, { timeout: 2500 }); return; }
    catch (erro) { if (tentativa >= 3) throw erro; }
    await page.waitForFunction(() => window.__arte.scene.getScene('Game').attackCooldown.remaining === 0);
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage({ viewport: {width:960,height:540} });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/main.ts*', async route => {
    const code = await fetch(route.request().url()).then(response => response.text());
    await route.fulfill({ contentType: 'application/javascript',
      body: code.replace('new Phaser.Game({', 'window.__arte = new Phaser.Game({') });
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__arte?.scene.isActive('UI'));
  await page.evaluate(() => window.__arte.scene.getScene('Game').startDev());
  // Após a refatoração do GameScene as peças moram em world/state/playerCombat: expõe os nomes antigos só para este teste.
  await page.evaluate(() => {
    const g = window.__arte.scene.getScene('Game');
    Object.defineProperties(g, {
      player: { get: () => g.world.player, configurable: true },
      heroEquipment: { get: () => g.world.heroEquipment, configurable: true },
      merchants: { get: () => g.world.merchants, configurable: true },
      velak: { get: () => g.world.velak, configurable: true },
      heroAttack: { get: () => g.playerCombat.attack, set: v => { g.playerCombat.currentAttack = v; }, configurable: true },
      playTime: { get: () => g.state.playTime, set: v => { g.state.playTime = v; }, configurable: true },
      nextAttack: { get: () => g.playerCombat.nextAttack, configurable: true },
      attackCooldown: { get: () => g.playerCombat.attackCooldown, configurable: true },
      beginHeroAttack: { value: (d, f) => g.playerCombat.beginAttack(d, f), configurable: true },
      updateHeroAttack: { value: () => g.playerCombat.updateAttack(g.state.playTime), configurable: true },
      applyHeroAttackBody: { value: () => g.sceneVisuals.applyHeroAttackBody(), configurable: true },
      selectTarget: { value: m => g.sceneTarget.select(m), configurable: true },
      stand: { value: (id, d) => g.sceneVisuals.stand(id, d), configurable: true }
    });
  });
  await page.waitForFunction(() => {
    const world = window.__arte.scene.getScene('Game');
    return world.devMode && !world.transitioning && world.scene.isActive('UI');
  });

  const pranchas = await page.evaluate(({ ids, ficha, depois }) => {
    const world = window.__arte.scene.getScene('Game');
    const player = world.player;
    const equipment = world.heroEquipment;
    const direcoes = ['down','left','right','up'];
    const assert = (teste, mensagem) => { if (!teste) throw new Error(mensagem); };
    const quadros = [];
    world.muted = true;
    const progress = world.progress;
    function pintar(ctx, sprite) {
      if (!sprite.visible) return;
      const f = sprite.frame;
      ctx.save();
      ctx.translate(sprite.x - player.x + player.displayOriginX, sprite.y - player.y + player.displayOriginY);
      ctx.rotate(sprite.rotation);
      ctx.scale(sprite.scaleX * (sprite.flipX ? -1 : 1), sprite.scaleY);
      ctx.drawImage(f.source.image, f.cutX, f.cutY, f.cutWidth, f.cutHeight,
        -sprite.displayOriginX, -sprite.displayOriginY, f.cutWidth, f.cutHeight);
      ctx.restore();
    }
    for (const id of ids) {
      world.devItem(id, true);
      assert(progress.equipamento.arma === id, `Catálogo dev não equipou ${id}`);
      const sheet = document.createElement('canvas');
      const zoom = 4;
      const cell = 64 * zoom;
      sheet.width = 8 * cell;
      sheet.height = 4 * cell;
      const ctx = sheet.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      const at = world.playTime;
      for (const [d,direction] of direcoes.entries()) {
        world.heroAttack = undefined;
        world.gridEngine.turnTowards('player', direction);
        const stand = () => {
          if (depois) player.setTexture('cavaleiro-sem-arma', d * 6).setOrigin(0);
          else world.stand('player', direction);
        };
        stand();
        const draw = (j, pose) => {
          equipment.update(player, progress.equipamento, direction, world.heroAttack);
          if (depois) {
            const weapon = equipment.weapon;
            if (weapon.visible) {
              assert(weapon.scaleX === 1 && weapon.scaleY === 1 && weapon.rotation === 0, `Escala ou rotação em ${id}`);
              assert(weapon.x === (Math.floor(player.x) - player.displayOriginX) &&
                weapon.y === (Math.floor(player.y) - player.displayOriginY), `Camada fora da grade em ${id}`);
              assert((weapon.depth < player.depth) === pose.atras, `Profundidade em ${id}`);
            }
            const shields = world.children.list.filter(obj => obj.texture?.key === 'mao-escudo' && obj.visible);
            assert(shields.length === (progress.equipamento.escudo ? 1 : 0), 'Quantidade incorreta de escudos');
          }
          ctx.save();
          ctx.translate(j*cell, d*cell);
          ctx.fillStyle = (d + j) % 2 ? '#263348' : '#1d2739';
          ctx.fillRect(0,0,cell,cell);
          ctx.scale(zoom,zoom);
          for (const obj of [equipment.weapon, equipment.shield, player].sort((a,b) => a.depth-b.depth)) pintar(ctx,obj);
          ctx.restore();
        };
        for (const [j, passo] of [0,1,4].entries()) {
          player.setFrame(d*6+passo);
          draw(j, depois && ficha.armas[id].poses[d][passo]);
        }
        if (depois) {
          world.playTime = at;
          world.beginHeroAttack(direction, () => {});
          for (let fase = 0; fase < 4; fase++) {
            world.playTime = at + ficha.armas[id].tempos[fase] + 1;
            world.updateHeroAttack();
            world.applyHeroAttackBody();
            assert(player.texture.key === 'cavaleiro-ataques' &&
              Number(player.frame.name) === ids.indexOf(id)*16+d*4+fase, `Corpo de ataque em ${id}`);
            draw(fase + 3, ficha.armas[id].poses[d][6 + fase]);
          }
          world.heroAttack = undefined;
        } else {
          world.sceneVisuals.pose('player', `slash-${direction}`, 400);
          const animation = player.anims.currentAnim;
          for (let fase = 0; fase < 4; fase++) {
            player.anims.setCurrentFrame(animation.frames[Math.min(fase,animation.frames.length-1)]);
            draw(fase + 3);
          }
          player.stop();
        }
        world.playTime = at;
        stand();
        world.devItem('escudo',true);
        draw(7, depois && ficha.armas[id].poses[d][0]);
        delete progress.equipamento.escudo;
      }
      quadros.push([id,sheet.toDataURL('image/png').split(',')[1]]);
    }
    delete progress.equipamento.arma;
    equipment.update(player, progress.equipamento, 'down');
    assert(!equipment.weapon.visible && !equipment.shield.visible, 'Equipamento ficou visível após desequipar');
    world.devItem('espada', true);
    return quadros;
  }, {ids,ficha,depois});

  if (depois) {
    await page.evaluate(() => {
      const world = window.__arte.scene.getScene('Game');
      const add = world.add.sprite.bind(world.add);
      window.__disparos = [];
      world.add.sprite = (x, y, key, frame) => {
        if (key === 'projeteis-voo') {
          const ataque = world.heroAttack;
          const mão = world.heroEquipment.hand(world.player, ataque.art, ataque.direction, 8);
          window.__disparos.push({
            x, y, mão, frame, fase: ataque.phase, tempo: world.playTime - ataque.start,
            recarga: world.nextAttack - ataque.start
          });
        }
        return add(x, y, key, frame);
      };
    });
    for (const [i, [id, munição]] of [
      ['arco','ferro'],['arco','fogo'],['arco','gelo'],['arco','veneno'],['besta','virote'],['azagaia','dardo']
    ].entries()) {
      const initial = await page.evaluate(({ id, munição, i }) => {
        const world = window.__arte.scene.getScene('Game');
        world.devItem(id, true);
        world.selectAmmo(munição);
        world.gridEngine.turnTowards('player', ['down','left','right','up'][i % 4]);
        return world.progress.municao[munição];
      }, {id,munição,i});
      await page.keyboard.press('Space');
      await page.waitForFunction(i => window.__disparos.length === i + 1, i);
      const result = await page.evaluate(({ i, munição }) =>
        [window.__disparos[i], window.__arte.scene.getScene('Game').progress.municao[munição]], {i,munição});
      const [{x,y,mão,frame,fase,tempo,recarga}, restante] = result;
      assert.deepEqual({x,y}, mão, `Disparo fora da mão em ${id}`);
      assert.equal(Math.floor(frame / 8), i);
      assert.equal(fase, 2);
      assert.ok(tempo >= ficha.armas[id].tempos[2]);
      assert.ok(Math.abs(recarga - 500) < 0.000001);
      assert.equal(restante, initial - 1);
      await page.waitForFunction(() => window.__arte.scene.getScene('Game').attackCooldown.remaining === 0);
    }
    for (const id of ['espada','lanca','alabarda','brasa','adaga-sonho']) {
      for (const direction of ['down','left','right','up']) {
        await page.evaluate(({ id, direction }) => {
          const world = window.__arte.scene.getScene('Game');
          world.devItem(id, true);
          world.gridEngine.turnTowards('player', direction);
        }, { id, direction });
        await golpear(page, ({id,direction}) => {
          const world = window.__arte.scene.getScene('Game');
          return world.heroAttack?.weapon === id && world.heroAttack.direction === direction &&
            world.player.texture.key === 'cavaleiro-ataques';
        }, {id,direction});
        await page.waitForFunction(() => window.__arte.scene.getScene('Game').attackCooldown.remaining === 0);
      }
    }
    await page.evaluate(() => {
      const world = window.__arte.scene.getScene('Game');
      world.devItem('lanca', true);
    });
    await page.keyboard.down('ArrowLeft');
    try {
      await page.waitForFunction(() => window.__arte.scene.getScene('Game').gridEngine.isMoving('player'));
      await page.keyboard.press('Space');
      await page.waitForFunction(() => {
        const world = window.__arte.scene.getScene('Game');
        return world.heroAttack?.weapon === 'lanca' && world.gridEngine.isMoving('player');
      });
    } finally {
      await page.keyboard.up('ArrowLeft');
    }
    await page.waitForFunction(() => {
      const world = window.__arte.scene.getScene('Game');
      return !world.heroAttack && world.player.texture.key === 'cavaleiro-sem-arma';
    });
    await page.keyboard.press('KeyI');
    await page.waitForFunction(() => window.__arte.scene.getScene('UI').mode === 'bag');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__arte.scene.getScene('UI').mode === null);
    await page.evaluate(() => {
      const world = window.__arte.scene.getScene('Game');
      const {x,y} = world.merchants.get('ferreiro');
      const cell = [{x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1}].find(tile => !world.gridEngine.isBlocked(tile));
      world.gridEngine.stopMovement('player');
      world.gridEngine.setPosition('player',cell);
      if (!world.canTrade('ferreiro')) throw new Error('O cavaleiro ficou longe da forja.');
      world.interact('ferreiro');
    });
    await page.waitForFunction(() => window.__arte.scene.getScene('UI').mode === 'trade');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__arte.scene.getScene('UI').mode === null);
    await page.evaluate(() => window.__arte.scene.getScene('Game').devTravel('sonho'));
    await page.waitForFunction(() => {
      const world = window.__arte.scene.getScene('Game');
      return world.progress.mapa === 'sonho' && !world.transitioning && Boolean(world.velak);
    });
    // A entrada do chefe é invulnerável até a cinemática acabar. Vai à sala do chefe para despertá-lo (F8).
    await page.evaluate(() => window.__arte.scene.getScene('Game').devSalaDoChefe());
    await page.waitForFunction(() => !window.__arte.scene.getScene('Game').arena.chefeInvulneravel, null, { timeout: 30000 });
    const life = await page.evaluate(() => {
      const world = window.__arte.scene.getScene('Game');
      world.devItem('adaga-sonho',true);
      const boss = world.velak;
      const {x,y} = world.gridEngine.getPosition(boss.id);
      // Velak ocupa 4×4 (origem no canto superior esquerdo): o herói fica colado em um dos lados.
      const candidatos = [
        [{x:x+1,y:y+4},'up'],[{x:x+4,y:y+1},'left'],[{x:x-1,y:y+1},'right'],[{x:x+1,y:y-1},'down']
      ];
      const [tile,direction] = candidatos.find(([tile]) => !world.gridEngine.isBlocked(tile));
      world.gridEngine.setPosition('player',tile);
      world.gridEngine.turnTowards('player',direction);
      world.selectTarget(boss);
      return boss.vida;
    });
    await page.keyboard.press('Space');
    await page.waitForFunction(life => window.__arte.scene.getScene('Game').velak.vida < life, life);
    const ataque = await page.evaluate(() => {
      const world = window.__arte.scene.getScene('Game');
      return [world.player.texture.key, world.heroAttack?.weapon];
    });
    assert.deepEqual(ataque, ['cavaleiro-ataques','adaga-sonho']);
    await page.evaluate(() => window.__arte.scene.getScene('Game').devTravel('cidade'));
    await page.waitForFunction(() => {
      const world = window.__arte.scene.getScene('Game');
      return world.progress.mapa === 'cidade' && !world.transitioning;
    });
    for (const [i, id] of espadas.entries()) {
      await page.evaluate(({ id, i }) => {
        const world = window.__arte.scene.getScene('Game');
        world.devItem(id, true);
        world.gridEngine.turnTowards('player', ['down','left','right','up'][i % 4]);
      }, { id, i });
      await golpear(page, id => {
        const world = window.__arte.scene.getScene('Game');
        return world.heroAttack?.weapon === id && world.player.texture.key === 'cavaleiro-ataques' &&
          world.heroEquipment.weapon.texture.key === `mao-${id}`;
      }, id);
      await page.waitForFunction(() => window.__arte.scene.getScene('Game').attackCooldown.remaining === 0);
    }
    for (const id of ['espada-sombras', 'espada-fogo-dourado']) {
      const quadros = await page.evaluate(async id => {
        const world = window.__arte.scene.getScene('Game');
        world.devItem(id, true);
        const aura = world.heroEquipment.aura;
        const vistos = new Set();
        for (let n = 0; n < 12; n++) {
          await new Promise(resolve => setTimeout(resolve, 60));
          if (!aura.visible || aura.texture.key !== `aura-${id}`) throw new Error(`Aura ausente em ${id}`);
          if (aura.depth >= world.heroEquipment.weapon.depth) throw new Error(`Aura na frente da lâmina em ${id}`);
          vistos.add(aura.frame.name);
        }
        if (!world.textures.exists(`icone-${id}`)) throw new Error(`Ícone animado ausente em ${id}`);
        return vistos.size;
      }, id);
      assert.ok(quadros >= 3, `A aura de ${id} não animou`);
    }
    await page.evaluate(() => window.__arte.scene.getScene('Game').devItem('espada', true));
    // A aura some no próximo quadro depois de trocar para a espada simples.
    await page.waitForFunction(() => !window.__arte.scene.getScene('Game').heroEquipment.aura.visible);
    console.log('Onze espadas novas golpearam; auras das sombras e do fogo dourado animam atrás da lâmina.');
    console.log('Cinco armas corpo a corpo nas quatro direções. Seis munições soltaram da mão e consumiram uma unidade. Inventário, ferreiro e golpe onírico contra Velak conferidos.');
  }

  for (const [id, png] of pranchas) await writeFile(new URL(`${id}.png`, out), Buffer.from(png,'base64'));
  assert.deepEqual(errors, []);
  console.log(`8 pranchas de ${fase}. Linhas: frente, esquerda, direita, costas.`);
} finally {
  await browser.close();
}
