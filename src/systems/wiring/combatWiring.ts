import Phaser from 'phaser';
import type { GameScene } from '../../scenes/GameScene';
import { directions } from '../../entities/warrior';
import { items, swordLoot } from '../../config/items';
import { tileSize } from '../../config/movimento';
import { visual } from '../../config/visual';
import type { DragonFight } from '../DragonFight';
import type { VelakFight } from '../VelakFight';
import type { VarkhazMusic } from '../VarkhazMusic';
import { chefePorEspecie } from '../../config/chefes';
import { areaUnitaria } from '../bossFootprint';
import type { CombatCue } from '../CombatAudio';
import type { Monster } from '../../entities/Monster';
import { EnemyCombat } from '../EnemyCombat';
import { PlayerCombat } from '../PlayerCombat';
import { SceneCombat } from '../SceneCombat';
import { heroiAtingido } from './consumablesWiring';
import { ClassCombat } from '../ClassCombat';
import { mostrarImpacto } from '../SkillEffects';
import { rolarDano } from '../stats';
import { obterSkill } from '../../config/skillTree';

// Os hosts abaixo leem o estado da cena na hora do uso (getters/funções), nunca cópias de valores.
const hero = 'player';

export function createSceneCombat(scene: GameScene): SceneCombat {
    return new SceneCombat({
      get progress() { return scene.state.progress; },
      gridEngine: {
        getPosition: id => scene.gridEngine.getPosition(id),
        removeCharacter: id => scene.gridEngine.removeCharacter(id)
      },
      get sprites() { return scene.state.sprites; },
      get walks() { return scene.state.walks; },
      get performing() { return scene.state.performing; },
      get monsters() { return scene.world.monsters; },
      get target() { return scene.target; },
      marker: { setVisible: visible => scene.world.marker.setVisible(visible) },
      get velak() { return scene.world.velak; },
      set velak(value) { scene.world.velak = value; },
      get velakFight() { return scene.world.velakFight; },
      set velakFight(value) { scene.world.velakFight = value as VelakFight | undefined; },
      get dragon() { return scene.world.dragon; },
      set dragon(value) { scene.world.dragon = value; },
      get dragonFight() { return scene.world.dragonFight; },
      set dragonFight(value) { scene.world.dragonFight = value as DragonFight | undefined; },
      get varkhazMusic() { return scene.world.varkhazMusic; },
      set varkhazMusic(value) { scene.world.varkhazMusic = value as VarkhazMusic | undefined; },
      get velakMusic() { return scene.world.velakMusic; },
      sceneAudio: {
        playCombat: (cue, detune, pan) => scene.sceneAudio.playCombat(cue, detune, pan),
        stopCue: cue => scene.sceneAudio.stopCue(cue)
      },
      hurtPlayer: amount => scene.hurtPlayer(amount),
      isBoss: monster => scene.isBoss(monster),
      selectTarget: monster => scene.sceneTarget.select(monster),
      startMusic: () => scene.sceneAudio.startMusic(),
      getMusic: () => scene.music,
      setMusic: music => { scene.music = music; },
      drop: (item, tile) => scene.sceneDrops.drop(item, tile),
      say: text => scene.say(text),
      pose: (id, key, duration) => scene.sceneVisuals.pose(id, key, duration),
      float: (sprite, text, color) => scene.sceneVisuals.float(sprite, text, color),
      hitSparks: (sprite, color) => scene.sceneVisuals.hitSparks(sprite, color),
      get playTime() { return scene.state.playTime; },
      shakeCamera: (duration, strength) => scene.cameras.main.shake(duration, strength),
      get tweens() { return scene.tweens; },
      time: { delayedCall: (delay, callback) => scene.time.delayedCall(delay, callback) },
      save: () => scene.save(),
      items,
      visual,
      swordLoot,
      get arena() { return scene.arena; }
    });
}

export function createPlayerCombat(scene: GameScene): PlayerCombat {
    return new PlayerCombat({
      scene,
      progress: scene.state.progress,
      player: scene.world.player,
      playerTile: () => scene.position,
      facing: () => scene.gridEngine.getFacingDirection(hero),
      turnTowards: direction => scene.gridEngine.turnTowards(hero, direction),
      target: () => scene.target,
      monsters: () => scene.world.monsters.values(),
      hasMonster: monster => scene.world.monsters.has(monster.id),
      tileOf: monster => scene.gridEngine.getPosition(monster.id),
      areaOf: monster => chefePorEspecie(monster.species)?.area ?? areaUnitaria,
      rangedWeapon: () => scene.rangedWeapon,
      selectedAmmo: () => scene.selectedAmmo,
      damage: () => scene.damage,
      rollDamage: () => rolarDano(scene.state.progress),
      now: () => scene.state.playTime,
      playing: () => scene.state.playing,
      transitioning: () => scene.state.transitioning,
      flying: () => scene.state.flying,
      uiBlocksCombat: () => scene.sceneTarget.uiBlocksMovement(),
      invulnerableUntil: () => scene.heroMovement?.invulnerableUntil ?? 0,
      heroMoving: () => scene.gridEngine.isMoving(hero),
      isBoss: monster => scene.isBoss(monster),
      isWalkable: tile => scene.sceneVisuals.isWalkable(tile),
      tileInDirection: direction => scene.sceneVisuals.stepInDirection(direction),
      setMonsterSpeed: (monster, speed) => scene.gridEngine.setSpeed(monster.id, speed),
      hand: (player, weapon, direction, frame) => scene.world.heroEquipment.hand(player, weapon, direction, frame),
      playCombat: (cue) => scene.sceneAudio.playCombat(cue),
      say: message => scene.say(message),
      save: () => scene.save(),
      damageMonster: (monster, amount, cue) => aplicarDano(scene, monster, amount, cue),
      basicDamage: amount => scene.classCombat.danoBasico(amount),
      hitSparks: (sprite, color) => scene.sceneVisuals.hitSparks(sprite, color)
    });
}

function aplicarDano(scene: GameScene, monster: Monster, amount: number, cue?: CombatCue): number {
  const dano = scene.sceneCombat.damageMonster(monster, amount, cue);
  if (dano > 0) scene.classCombat.registrarCombate();
  return dano;
}

export function createClassCombat(scene: GameScene, player: PlayerCombat): ClassCombat {
  return new ClassCombat({
    progress: scene.progress,
    now: () => performance.now(),
    devMode: () => scene.state.devMode,
    canStart: () => player.canStartTechnique(),
    canImpact: () => scene.playing && !scene.state.transitioning && !scene.flying &&
      scene.state.playTime >= scene.heroMovement.invulnerableUntil,
    position: () => scene.position,
    target: () => scene.target,
    monsters: () => scene.world.monsters.values(),
    hasMonster: monster => scene.world.monsters.has(monster.id),
    tileOf: monster => scene.gridEngine.getPosition(monster.id),
    areaOf: monster => chefePorEspecie(monster.species)?.area ?? areaUnitaria,
    boss: monster => scene.isBoss(monster),
    blocked: tile => !scene.sceneVisuals.isWalkable(tile),
    damage: () => scene.damage,
    damageMonster: (monster, damage, cue) => aplicarDano(scene, monster, damage, cue),
    start: (aim, impact, monster, ammo) => player.startTechnique(aim, impact, monster, ammo),
    ammo: () => scene.rangedWeapon?.family !== 'dardo' ? scene.selectedAmmo : null,
    slow: (monster, ms) => player.slowMonster(monster, ms),
    visual: evento => mostrarImpacto(scene, evento),
    say: text => scene.say(text),
    save: () => scene.save()
  });
}

export function createEnemyCombat(scene: GameScene): EnemyCombat {
    return new EnemyCombat({
      playerTile: () => scene.gridEngine.getPosition(hero),
      tileOf: monster => scene.gridEngine.getPosition(monster.id),
      isMoving: monster => scene.gridEngine.isMoving(monster.id),
      areaOf: monster => chefePorEspecie(monster.species)?.area ?? areaUnitaria,
      multOf: monster => scene.arena.multiplicadores(monster),
      isBlocked: tile => scene.gridEngine.isBlocked(tile),
      findPath: (from, to, maxPathLength) => scene.gridEngine.findShortestPath(
        { position: from, charLayer: undefined }, { position: to, charLayer: undefined }, { maxPathLength }),
      moveTo: (monster, tile, maxPathLength) => scene.gridEngine.moveTo(monster.id, tile, { maxPathLength }),
      move: (monster, direction) => scene.gridEngine.move(monster.id, direction),
      turnTowards: (monster, direction) => scene.gridEngine.turnTowards(monster.id, direction),
      pose: (monster, name, duration) => scene.sceneVisuals.pose(monster.id, name, duration),
      habilidade: (_monster, origem, centro) => {
        const skill = obterSkill('guerreiro/base/2');
        if (skill && 'efeito' in skill && skill.efeito) {
          mostrarImpacto(scene, { skill, efeito: skill.efeito, origem, centro, espadaEmChamas: false });
        }
      },
      hurtPlayer: amount => scene.hurtPlayer(amount),
      heroHidden: monster => scene.classCombat.oculto && !scene.isBoss(monster),
      heroHit: monster => heroiAtingido(scene.consumables, monster.species),
      playCombat: cue => scene.sceneAudio.playCombat(cue),
      hasMonster: monster => scene.world.monsters.has(monster.id),
      transitioning: () => scene.state.transitioning,
      warning: tile => scene.add.rectangle(tile.x * tileSize + 16, tile.y * tileSize + 16, 27, 27, 0xb74c38, 0.28)
        .setStrokeStyle(1, 0xffa471).setDepth(15),
      schedule: (delay, callback) => {
        const timer = scene.time.delayedCall(delay, callback);
        return { remove: () => timer.remove(false) };
      },
      randomDirection: () => Phaser.Utils.Array.GetRandom(directions),
      randomWanderDelay: () => Phaser.Math.Between(1300, 2600)
    });
}
