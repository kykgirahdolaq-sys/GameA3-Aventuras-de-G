import Phaser from 'phaser';
import GridEngine from 'grid-engine';
import { Direction, NumberOfDirections } from 'grid-engine';
import type { Tile } from '../systems/progress';
import { areaUnitaria, origemDoChefe, origensColadas, tilesDoChefe, type AreaChefe } from './bossFootprint';
import { chefePorEspecie, chefes } from '../config/chefes';
import { resgatarPendentes } from './arenaProgress';
import { lerArena, type ArenaLayout } from './arenaLayout';
import { Monster } from '../entities/Monster';
import { isEnemy, isMap, type MapId } from '../config/world';
import { arenaPorId, arenaPorMapa, portaisDaPraca } from '../config/arenas';
import { items, type Item, type Shop } from '../config/items';
import { movimento, tileSize } from '../config/movimento';
import { visual } from '../config/visual';
import { registerAnimations } from '../entities/warrior';
import { WorldAtmosphere } from './WorldAtmosphere';
import { TileAnimation } from './TileAnimation';
import { DragonFight } from './DragonFight';
import { VelakFight } from './VelakFight';
import { VarkhazMusic } from './VarkhazMusic';
import { VelakMusic } from './VelakMusic';
import type { CombatCue } from './CombatAudio';
import { ancoraAdriel, texturaNpcAdriel, animarNpcAdriel } from './VilaAdriel';
import { prepararBonecoTreino } from '../entities/BonecoTreino';
import { HeroEquipment } from '../entities/HeroEquipment';
import { obterSkill } from '../config/skillTree';
import { mostrarImpacto } from './SkillEffects';

const hero = 'player';
const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const neighbors = ({ x, y }: Tile): Tile[] => [
  { x, y: y - 1 }, { x: x - 1, y }, { x, y: y + 1 }, { x: x + 1, y }
];
const { walkSpeed } = movimento;

interface Destination {
  tile: Tile;
  /** Sem destino = portal da praça ainda "em breve". */
  destination?: MapId;
  /** Número do portal na praça (1..12). */
  ordem?: number;
  arrival?: Tile;
}

export interface WorldPieces {
  board: Phaser.Tilemaps.Tilemap;
  tileAnimation: TileAnimation;
  atmosphere: WorldAtmosphere;
  player: Phaser.GameObjects.Sprite;
  heroEquipment: HeroEquipment;
  gridEngine: GridEngine;
  monsters: Map<string, Monster>;
  portals: Destination[];
  marker: Phaser.GameObjects.Image;
  /** Camada Tiled `arena`; ausente = mapa sem arena (comportamento antigo). */
  arenaLayout?: ArenaLayout;
  merchants: Map<Shop, Tile>;
  dragon?: Monster;
  dragonFight?: DragonFight;
  varkhazMusic?: VarkhazMusic;
  velak?: Monster;
  velakFight?: VelakFight;
  velakMusic?: VelakMusic;
}

export interface WorldSceneSetupHost {
  progress: import('../systems/progress').Progress;
  muted: boolean;
  devMode: boolean;
  playing: () => boolean;
  actor(id: string, skin?: string): Phaser.GameObjects.Sprite;
  gridEngine: GridEngine;
  hurtPlayer(amount: number): void;
  say(text: string): void;
  playCombat(cue: CombatCue): void;
  musicPhase(phase: number): void;
  awakenMusic(): void;
  interact(shop?: Shop): void;
  clearDrops(): void;
  drop(item: Item, tile: Tile): void;
  placeSign(tile: Tile, name: string, offset: number): void;
}

/** Monta o cenário do mundo: mapa, camadas, grid, herói, monstros, NPCs, portais e câmera. */
export class WorldSceneSetup {
  constructor(private readonly scene: Phaser.Scene, private readonly host: WorldSceneSetupHost) {}

  setup(): WorldPieces {
    const { host, scene } = this;
    const mapa = host.progress.mapa;
    const aspecto = visual[mapa];
    document.documentElement.style.setProperty('--cor-borda', aspecto.border);

    registerAnimations(scene);
    const map = scene.make.tilemap({ key: mapa });
    if (mapa !== 'cidade') scene.add.image(0, 0, `fundo-${mapa}`).setOrigin(0).setDepth(-100);
    const vale = map.addTilesetImage('vale')!;
    const cenarios = map.addTilesetImage('cenarios')!;
    // O Grid Engine bloqueia posições sem tile. A base invisível cobre as lacunas da decoração.
    if (mapa !== 'cidade') map.createBlankLayer('base-logica', vale)!.fill(vale.firstgid).setVisible(false);
    const adriel = mapa === 'cidade' ? map.addTilesetImage('adriel') : null;
    const chao = map.createLayer('chao', adriel ? [vale, adriel] : [vale, cenarios])!.setDepth(-90);
    if (adriel) {
      desenharChaoAdriel(scene, chao);
      map.createLayer('vila', adriel)!.setDepth(1);
    }
    map.createLayer('objetos', vale)!.setVisible(false);
    const acima = map.createLayer('acima', cenarios)!.setDepth(1300);
    const tileAnimation = new TileAnimation(cenarios, [chao, acima]);
    const atmosphere = new WorldAtmosphere(scene, aspecto, map.widthInPixels, map.heightInPixels, acima, cenarios);

    const arenaLayout = arenaPorMapa(mapa) ? lerArena(map.getObjectLayer('arena')?.objects ?? [], tileSize) : undefined;
    if (arenaLayout) {
      const sala = arenaLayout.salaChefe;
      scene.add.image(0, 0, `sala-${mapa}`).setOrigin(0).setDepth(-99)
        .setDisplaySize(map.widthInPixels, (sala.y1 + 1) * tileSize);
    }
    const spawn = arenaLayout?.entrada ?? this.objectTile(map.findObject('spawns', obj => obj.name === hero)!);
    const saved = host.progress.posicao;
    const occupied = (layer: string, position: Tile) => map.getObjectLayer(layer)?.objects
      .some(object => distance(position, this.objectTile(object)) === 0);
    // A arena não é retomada no meio: sempre nasce na `entrada`.
    const canResume = !arenaLayout && saved && saved.x >= 0 && saved.y >= 0 && saved.x < map.width && saved.y < map.height
      && !map.getTileAt(saved.x, saved.y, false, 'objetos')?.properties.ge_collide
      && !occupied('npcs', saved) && !occupied('monstros', saved) && !occupied('portais', saved);

    const player = host.actor(hero);
    const heroEquipment = new HeroEquipment(scene);
    const gridEngine = host.gridEngine;
    gridEngine.create(map, {
      numberOfDirections: NumberOfDirections.FOUR,
      characters: [{ id: hero, sprite: player, startPosition: canResume ? saved : spawn, speed: walkSpeed, offsetY: 1 }]
    });
    gridEngine.turnTowards(hero, Direction.DOWN);

    const monsters = new Map<string, Monster>();
    const portals: Destination[] = [];
    const merchants = new Map<Shop, Tile>();
    let dragon: Monster | undefined;
    let dragonFight: DragonFight | undefined;
    let varkhazMusic: VarkhazMusic | undefined;
    let velak: Monster | undefined;
    let velakFight: VelakFight | undefined;
    let velakMusic: VelakMusic | undefined;

    // Com a camada `arena` o chefe vem só do objeto `chefe` (nunca da camada `monstros`): nunca dois chefes.
    const arenaCfg = arenaPorMapa(mapa);
    const aparicoes = (map.getObjectLayer('monstros')?.objects ?? [])
      .filter(object => !(arenaLayout && isEnemy(object.name) && chefePorEspecie(object.name)))
      .map(object => ({ id: object.id as number | string, name: object.name, tile: () => this.objectTile(object) }));
    if (arenaLayout && arenaCfg) {
      aparicoes.push({ id: 'chefe', name: chefes[arenaCfg.chefe].especie, tile: () => arenaLayout.chefe });
    }

    for (const object of aparicoes) {
      const species = object.name;
      if (!isEnemy(species)) continue;
      const chefeCfg = chefePorEspecie(species);
      const voando = species === 'dragao' && !!arenaLayout;
      const tile = chefeCfg && arenaLayout
        ? origemDoChefe(arenaLayout.chefe, chefeCfg.area, arenaLayout.salaChefe) : object.tile();
      // A última fileira da área do dragão encosta na borda norte caminhável.
      if (voando && chefeCfg && arenaLayout) tile.y = arenaLayout.salaChefe.y0 - chefeCfg.area.altura;
      // Com a camada `arena` o chefe renasce a cada entrada (arena repetível); sem ela, vale o comportamento antigo.
      if (species === 'dragao' && host.progress.dragaoDerrotado && !arenaLayout) continue;
      if (species === 'velak' && host.progress.velakDerrotado && !arenaLayout) continue;
      const id = `monstro-${object.id}`;
      const cfg = chefePorEspecie(species);
      const area = cfg?.area ?? areaUnitaria;
      const sprite = host.actor(id, cfg?.textura ?? species);
      if (cfg) sprite.setScale(cfg.escala);
      const monster = new Monster(id, species, sprite, tile, voando);
      monsters.set(id, monster);
      gridEngine.addCharacter({
        id, sprite, startPosition: tile, speed: monster.stats.speed, // O grid-engine alinha o sprite ao tile de origem: o chefe grande é centrado e apoiado na área toda.
        offsetX: species === 'boneco-treino' ? ancoraAdriel(species).offsetX : (area.largura - 1) * tileSize / 2, offsetY: species === 'boneco-treino' ? ancoraAdriel(species).offsetY : (voando ? 10 : cfg?.offsetY ?? 1) + (area.altura - 1) * tileSize,
        tileWidth: area.largura, tileHeight: area.altura
      });
      gridEngine.turnTowards(id, Direction.DOWN);
      if (species === 'dragao') {
        sprite.play('dragao-idle');
        dragon = monster;
        varkhazMusic = new VarkhazMusic(scene, host.muted);
        dragonFight = new DragonFight({
          scene,
          dragon: monster,
          playerTile: () => gridEngine.getPosition(hero),
          damage: amount => host.hurtPlayer(amount),
          announce: message => host.say(message),
          sound: cue => host.playCombat(cue),
          bossTile: () => gridEngine.getPosition(id),
          moving: () => gridEngine.isMoving(id),
          approach: (target, speed) => this.approachTile(id, target, speed, gridEngine, area),
          halt: () => gridEngine.stopMovement(id),
          awaken: host.awakenMusic,
          skillImpact: (origem, centro) => {
            const skill = obterSkill('mago/base/2');
            if (skill && 'efeito' in skill && skill.efeito) {
              mostrarImpacto(scene, { skill, efeito: skill.efeito, origem, centro, espadaEmChamas: false });
            }
          },
          area
        });
      }
      if (species === 'velak') {
        velak = monster;
        velakMusic = new VelakMusic(scene, host.muted);
        velakFight = new VelakFight({
          scene,
          boss: monster,
          playerTile: () => gridEngine.getPosition(hero),
          bossTile: () => gridEngine.getPosition(id),
          walkable: tile => this.isWalkable(tile, gridEngine, map),
          canTeleport: tile => this.canTeleport(tile, gridEngine, map, portals, id, area),
          teleport: tile => gridEngine.setPosition(id, tile),
          damage: amount => host.hurtPlayer(amount),
          say: message => host.say(message),
          music: phase => host.musicPhase(phase),
          sound: cue => host.playCombat(cue),
          area
        });
      }
      if (species === 'boneco-treino') prepararBonecoTreino(sprite);
      else sprite.setInteractive(cfg
        ? new Phaser.Geom.Rectangle(cfg.clique.x, cfg.clique.y, cfg.clique.largura, sprite.height - cfg.clique.recuoBaixo)
        : new Phaser.Geom.Rectangle(9, 4, 46, 48), Phaser.Geom.Rectangle.Contains);
    }

    for (const object of map.getObjectLayer('npcs')?.objects ?? []) {
      const tile = this.objectTile(object);
      const id = object.name;
      const shop = id === 'ferreiro' || id === 'mercador' ? id : undefined;
      if (shop) merchants.set(shop, tile);
      const name = id === 'ferreiro' ? 'BRAM - F: FORJA' : id === 'mercador' ? 'ALDA - ITENS' : 'GUARDA';
      const texturaVila = mapa === 'cidade' ? texturaNpcAdriel(id) : undefined;
      const sprite = host.actor(id, texturaVila ?? (id === 'ferreiro' ? 'ferreiro' : 'guarda'));
      gridEngine.addCharacter({ id, sprite, startPosition: tile, ...ancoraAdriel(id) });
      if (texturaVila) animarNpcAdriel(sprite, texturaVila);
      else sprite.play(id === 'ferreiro' ? 'ferreiro-idle' : 'guarda-idle');
      if (texturaVila && !shop) continue;
      host.placeSign(tile, name, -39);
      sprite.setInteractive({ useHandCursor: true }).on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (host.playing() && pointer.leftButtonDown()) {
          if (shop) host.interact(shop);
          else if (distance(gridEngine.getPosition(hero), tile) === 1) host.say('Guarda: o portal verde leva à Cripta. Suba as escadas à direita do largo.');
        }
      });
    }

    for (const stairs of map.getObjectLayer('portais')?.objects ?? []) {
      const properties = new Map<string, unknown>(
        (stairs.properties ?? []).map((prop: { name: string; value: unknown }) => [prop.name, prop.value]));
      // Portal da praça: o destino vem da config pela ordem (`praca-N`), não do mapa.
      const ordem = properties.get('ordem');
      const slot = typeof ordem === 'number' ? portaisDaPraca.find(item => item.ordem === ordem) : undefined;
      const destination = slot ? (slot.arena ? arenaPorId(slot.arena).mapa : undefined) : properties.get('destino');
      // Sem troca de mapa pelas bordas: portal sem ordem só vale se tiver destino válido e sem trilha.
      if (!slot && (!isMap(destination) || properties.has('trilhaInicio'))) continue;
      const tile = this.objectTile(stairs);
      const x = properties.get('chegadaX');
      const y = properties.get('chegadaY');
      const arrival = typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined;
      portals.push({ tile, destination: isMap(destination) ? destination : undefined, ordem: slot?.ordem, arrival });
      // Os portais da praça são desenhados pelo PortalPlaza; os demais ganham anel e placa.
      if (!slot) {
        const ring = scene.add.ellipse(tile.x * tileSize + 16, tile.y * tileSize + 16, 27, 13, 0xe29d42, 0.32)
          .setStrokeStyle(1, 0xf0cd89).setDepth(12);
        scene.tweens.add({
          targets: ring, scaleX: 1.16, scaleY: 1.16, alpha: 0.55,
          duration: 900, ease: 'Sine.InOut', yoyo: true, repeat: -1
        });
        host.placeSign(tile, stairs.name.toUpperCase(), 17);
      }
    }

    // Itens únicos que ficaram pendentes: mochila primeiro; o que não couber cai na vila, ao lado do primeiro portal.
    if (mapa === 'cidade') {
      const base = portals.find(portal => portal.ordem === 1)?.tile ?? spawn;
      resgatarPendentes(host.progress).forEach((id, i) => host.drop(items[id], { x: base.x - 1 - i, y: base.y + 1 }));
    }

    const marker = scene.add.image(0, 0, 'alvo-marcado').setVisible(false);
    const camera = scene.cameras.main;
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
    camera.startFollow(player, true, 1, 1, -32, -32);
    const fitWorld = ({ width, height }: Phaser.Structs.Size) => {
      const view = Math.min(width / 540, height / 304);
      const cover = Math.max(width / map.widthInPixels, height / map.heightInPixels);
      camera.setZoom(Math.max(1, Math.floor(view), Math.ceil(cover)));
    };
    fitWorld(scene.scale.gameSize);
    scene.scale.on(Phaser.Scale.Events.RESIZE, fitWorld);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fitWorld));

    return { board: map, tileAnimation, atmosphere, player, heroEquipment, gridEngine, monsters, portals, marker, arenaLayout, merchants, dragon, dragonFight, varkhazMusic, velak, velakFight, velakMusic };
  }

  private objectTile(object: Phaser.Types.Tilemaps.TiledObject): Tile {
    return { x: Math.floor((object.x ?? 0) / tileSize), y: Math.floor((object.y ?? 0) / tileSize) };
  }

  private isWalkable(tile: Tile, gridEngine: GridEngine, map: Phaser.Tilemaps.Tilemap): boolean {
    return tile.x >= 0 && tile.x < map.width && tile.y >= 0 && tile.y < map.height
      && !gridEngine.isTileBlocked(tile);
  }

  /** O chefe (área inteira a partir de `tile`) cabe ali: sem parede, herói, outro ator ou portal. */
  private canTeleport(tile: Tile, gridEngine: GridEngine, map: Phaser.Tilemaps.Tilemap, portals: Destination[],
    self: string, area: AreaChefe): boolean {
    const position = gridEngine.getPosition(hero);
    return tilesDoChefe(tile, area).every(cell => this.isWalkable(cell, gridEngine, map)
      && distance(cell, position) > 0
      && gridEngine.getCharactersAt(cell).every(id => id === self)
      && !portals.some(portal => distance(cell, portal.tile) === 0));
  }

  private approachTile(id: string, target: Tile, speed: number, gridEngine: GridEngine, area: AreaChefe): void {
    const current = gridEngine.getPosition(id);
    const limit = { maxPathLength: 24 };
    const route = (tile: Tile) => gridEngine.findShortestPath(
      { position: current, charLayer: undefined }, { position: tile, charLayer: undefined }, limit);
    const grande = area.largura * area.altura > 1;
    const own = new Set(tilesDoChefe(current, area).map(cell => `${cell.x},${cell.y}`));
    // Chefe grande: o destino é um canto de área colado no alvo, e a área toda precisa caber.
    const alvoEhHeroi = distance(target, gridEngine.getPosition(hero)) === 0;
    const options = (grande ? (alvoEhHeroi ? origensColadas(target, area) : [target])
      : gridEngine.isTileBlocked(target) ? neighbors(target) : [target])
      .filter(tile => distance(tile, current) === 0 || tilesDoChefe(tile, area).every(cell =>
        own.has(`${cell.x},${cell.y}`) || !gridEngine.isTileBlocked(cell)))
      .map(tile => ({ tile, path: route(tile) }))
      .filter(option => option.path.path.length > 0)
      .sort((a, b) => a.path.steps - b.path.steps);
    const best = options[0];
    if (!best || distance(best.tile, current) === 0) return;
    gridEngine.setSpeed(id, speed);
    gridEngine.moveTo(id, best.tile, limit);
  }
}
import { desenharChaoAdriel } from './ChaoAdriel';
