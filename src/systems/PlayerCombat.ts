import type Phaser from 'phaser';
import { Direction } from 'grid-engine';
import { clearShot } from './lineOfSight';
import { areaUnitaria, distanciaAoChefe, tileMaisProximo, type AreaChefe } from './bossFootprint';
import type { CombatCue } from './CombatAudio';
import type { Monster } from '../entities/Monster';
import { ammunition, type AmmoId } from '../config/ranged';
import { visualWeapon, weaponArt, type WeaponArtId } from '../config/weaponArt';
import { movimento, tileSize } from '../config/movimento';
import type { Progress, Tile } from './progress';
import type { RangedWeapon } from '../config/ranged';

const attackInterval = 500;
const slashAngles: Partial<Record<Direction, number>> = {
  down: 90, up: -90, right: 0, left: 180
};
const animationComplete = 'animationcomplete';

export interface AttackInput {
  expires: number;
  aim?: Tile;
  clicked?: Monster;
}

export interface HeroAttack {
  direction: Direction;
  weapon?: WeaponArtId;
  art: WeaponArtId;
  start: number;
  phase: number;
  impact?: (art: WeaponArtId) => void;
}

export interface PlayerCombatHost {
  scene: Phaser.Scene;
  progress: Progress;
  player: Phaser.GameObjects.Sprite;
  playerTile(): Tile;
  facing(): Direction;
  turnTowards(direction: Direction): void;
  target(): Monster | undefined;
  monsters(): Iterable<Monster>;
  hasMonster(monster: Monster): boolean;
  tileOf(monster: Monster): Tile;
  /** Área em tiles do monstro (chefe grande); sem isso vale 1×1. */
  areaOf?(monster: Monster): AreaChefe;
  rangedWeapon(): RangedWeapon | undefined;
  selectedAmmo(): AmmoId | null;
  damage(): number;
  rollDamage?(): { dano: number; critico: boolean };
  basicDamage?(amount: number): number;
  now(): number;
  playing(): boolean;
  transitioning(): boolean;
  flying(): boolean;
  uiBlocksCombat(): boolean;
  invulnerableUntil(): number;
  heroMoving(): boolean;
  isBoss(monster?: Monster): boolean;
  isWalkable(tile: Tile): boolean;
  tileInDirection(direction: Direction): Tile | undefined;
  setMonsterSpeed(monster: Monster, speed: number): void;
  hand(player: Phaser.GameObjects.Sprite, weapon: WeaponArtId, direction: Direction, frame: number): { x: number; y: number };
  playCombat(cue: CombatCue): void;
  say(message: string): void;
  save(): void;
  damageMonster(monster: Monster, amount: number, cue?: CombatCue): number | void;
  hitSparks(sprite: Phaser.GameObjects.Sprite, color: number): void;
}

const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const faceTile = (from: Tile, to: Tile) => Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
  ? to.x >= from.x ? Direction.RIGHT : Direction.LEFT
  : to.y >= from.y ? Direction.DOWN : Direction.UP;

/** Controla a fila e execução dos ataques comuns do jogador. */
export class PlayerCombat {
  private pendingAttack?: AttackInput;
  private nextAttack = 0;
  private currentAttack?: HeroAttack;

  constructor(private readonly host: PlayerCombatHost) {}

  get attack(): HeroAttack | undefined { return this.currentAttack; }

  get attackCooldown(): { remaining: number; progress: number } {
    const remaining = Math.max(0, this.nextAttack - this.host.now());
    return { remaining, progress: remaining > 0 ? 1 - remaining / attackInterval : 1 };
  }

  hasReadyAttack(now: number): boolean {
    return Boolean(this.pendingAttack && this.pendingAttack.expires >= now && now >= this.nextAttack);
  }

  clearQueuedAttack(): void { this.pendingAttack = undefined; }

  queueAttack(aim?: Tile, clicked?: Monster): void {
    const now = this.host.now();
    if (this.host.flying() || now < this.nextAttack) return;
    this.pendingAttack = { expires: now + movimento.controlBuffer, aim, clicked };
  }

  processQueuedAttack(now: number): boolean {
    const attack = this.pendingAttack;
    this.pendingAttack = undefined;
    if (this.host.flying() || !attack || attack.expires < now || now < this.nextAttack) return false;
    this.basicAttack(attack);
    return true;
  }

  pointerAttack(pointer: Phaser.Input.Pointer, hits: Phaser.GameObjects.GameObject[]): void {
    const clicked = [...this.host.monsters()].find(monster => monster.sprite === hits[0]);
    if (hits.length && !clicked) return;
    const point = this.host.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    this.queueAttack({ x: Math.floor(point.x / tileSize), y: Math.floor(point.y / tileSize) }, clicked);
  }

  updateAttack(now: number): void {
    const attack = this.currentAttack;
    if (!attack) return;
    const elapsed = now - attack.start;
    const times = weaponArt[attack.art].tempos;
    if (elapsed >= times[2] && attack.impact) {
      const impact = attack.impact;
      attack.impact = undefined;
      attack.phase = 2;
      if (!this.host.transitioning() && !this.host.flying() && now >= this.host.invulnerableUntil()) impact(attack.art);
      return;
    }
    if (elapsed >= times[4]) {
      this.currentAttack = undefined;
      return;
    }
    attack.phase = elapsed >= times[3] ? 3 : elapsed >= times[2] ? 2 : elapsed >= times[1] ? 1 : 0;
  }

  canStartTechnique(): boolean {
    const now = this.host.now();
    return this.host.playing() && !this.host.transitioning() && !this.host.flying() && !this.host.uiBlocksCombat() &&
      now >= this.host.invulnerableUntil() && now >= this.nextAttack && !this.host.heroMoving();
  }

  startTechnique(aim: Tile, impact: (tile: Tile, ammo?: AmmoId) => void, monster?: Monster, ammo?: AmmoId): void {
    const from = this.host.playerTile();
    const facing = distance(from, aim) ? faceTile(from, aim) : this.host.facing();
    this.startAttackCooldown();
    this.clearQueuedAttack();
    this.beginAttack(facing, art => {
      if (!ammo) return impact(aim);
      const origin = this.host.hand(this.host.player, art, facing, 8);
      this.releaseShot(from, aim, origin, 0, ammo, monster, () => impact(aim, ammo));
    });
  }

  useAbility(index: number): void {
    if (!this.host.playing() || this.host.transitioning() || this.host.uiBlocksCombat()) return;
    const skill = [
      { name: 'Golpe pesado', cost: 5, range: 1, power: 2 },
      { name: 'Lâmina de vento', cost: 8, range: 3, power: 1.5 },
      { name: 'Investida', cost: 10, range: 2, power: 2.5 },
      { name: 'Golpe final', cost: 14, range: 1, power: 3 }
    ][index];
    const weapon = this.host.rangedWeapon();
    const now = this.host.now();
    if (!skill || this.host.flying() || now < this.host.invulnerableUntil() || now < this.nextAttack ||
        (weapon && this.host.heroMoving())) return;
    const target = this.host.target();
    const range = weapon?.range ?? skill.range;
    if (!target || this.gapTo(target, this.host.playerTile()) > range) {
      this.host.say('Marque um alvo dentro do alcance.');
      return;
    }
    if (!weapon && !this.caminhoDoGolpe(target, this.host.playerTile(), this.aimTile(target))) {
      this.host.say('O caminho até o alvo está bloqueado.');
      return;
    }
    if (this.host.progress.mana < skill.cost) {
      this.host.say('Mana insuficiente.');
      return;
    }
    const ammo = this.host.selectedAmmo();
    if (ammo) {
      const problem = this.shotProblem(target, ammo);
      if (problem) {
        this.host.say(problem);
        return;
      }
    }
    this.host.progress.mana -= skill.cost;
    this.host.say(weapon ? `Disparo especial F${index + 1}.` : skill.name);
    this.startAttackCooldown();
    const golpe = this.rollDamage();
    const damage = Math.floor(golpe.dano * skill.power);
    const targetTile = this.aimTile(target);
    if (ammo) this.shoot(targetTile, damage, ammo, target, golpe.critico);
    else this.strike(faceTile(this.host.playerTile(), targetTile), damage, range, target, golpe.critico);
  }

  private shotProblem(monster: Monster, id: AmmoId): string | null {
    if (!(this.host.progress.municao[id] ?? 0)) return 'Sem munição. Use T para trocar.';
    if (!clearShot(this.host.playerTile(), this.aimTile(monster), tile => !this.host.isWalkable(tile))) {
      return 'A linha de tiro está bloqueada.';
    }
    return null;
  }

  private beginAttack(direction: Direction, impact: (art: WeaponArtId) => void): void {
    const weapon = visualWeapon(this.host.progress.equipamento.arma ?? undefined);
    this.host.turnTowards(direction);
    this.host.player.clearTint();
    this.currentAttack = { direction, weapon, art: weapon ?? 'espada', start: this.host.now(), phase: 0, impact };
  }

  private shoot(targetTile: Tile, amount: number, id: AmmoId, monster?: Monster, critico = false): void {
    const start = this.host.playerTile();
    const facing = faceTile(start, targetTile);
    this.beginAttack(facing, art => {
      const origin = this.host.hand(this.host.player, art, facing, 8);
      this.releaseShot(start, targetTile, origin, amount, id, monster, undefined, critico);
    });
  }

  private releaseShot(start: Tile, targetTile: Tile, origin: { x: number; y: number }, amount: number,
    id: AmmoId, monster?: Monster, onLand?: () => void, critico = false): void {
    const ammo = ammunition[id];
    if (!(this.host.progress.municao[id] ?? 0)) return;
    this.host.playCombat(ammo.family === 'flecha' ? 'arco' : ammo.family === 'virote' ? 'besta' : 'arremesso');
    this.host.progress.municao[id] = (this.host.progress.municao[id] ?? 0) - 1;
    this.host.save();

    const { scene } = this.host;
    const { x, y } = origin;
    const endX = monster ? monster.sprite.x + monster.sprite.displayWidth / 2 : targetTile.x * tileSize + 16;
    const endY = monster
      ? monster.sprite.y + monster.sprite.displayHeight - (this.host.isBoss(monster) ? 37 : 28) * monster.sprite.scaleY
      : targetTile.y * tileSize + 4;
    let trailAt = -Infinity;
    const angle = Math.atan2(endY - y, endX - x);
    const octant = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    const projectile = scene.add.sprite(x, y, 'projeteis-voo', ammo.frame * 8 + octant).setDepth(1520);
    scene.tweens.add({
      targets: projectile,
      x: endX,
      y: endY,
      duration: 75 + distance(start, targetTile) * 23,
      onUpdate: () => {
        if (scene.time.now - trailAt < 28) return;
        trailAt = scene.time.now;
        const trail = scene.add.rectangle(Math.round(projectile.x), Math.round(projectile.y), 3, 2, 0xffe28a, 0.65)
          .setDepth(1519);
        scene.tweens.add({ targets: trail, alpha: 0, duration: 130, onComplete: () => trail.destroy() });
      },
      onComplete: () => {
        projectile.destroy();
        if (this.host.transitioning()) return;
        if (onLand) return onLand();
        if (!monster || !this.host.hasMonster(monster)) return;
        if (this.gapTo(monster, targetTile) !== 0) {
          this.host.say('O alvo desviou do projétil.');
          return;
        }
        const impact = id === 'fogo' ? 'impacto-fogo' : id === 'gelo' ? 'impacto-gelo' :
          id === 'veneno' ? 'impacto-veneno' : 'impacto-flecha';
        this.host.damageMonster(monster, amount + ammo.bonus, critico ? 'impacto-critico' : impact);
        if (!this.host.hasMonster(monster)) return;
        if (id === 'veneno') {
          scene.time.delayedCall(650, () => {
            if (!this.host.transitioning() && this.host.hasMonster(monster)) this.host.damageMonster(monster, 6, 'impacto-veneno');
          });
        }
        if (id === 'gelo' && !this.host.isBoss(monster)) this.slowMonster(monster);
      }
    });
  }

  slowMonster(monster: Monster, duration = 1800): void {
    const until = this.host.now() + duration;
    if (monster.slowedUntil > until) return;
    monster.slowedUntil = until;
    this.host.setMonsterSpeed(monster, monster.stats.speed * 0.60);
    this.host.scene.time.delayedCall(duration, () => {
      if (!this.host.transitioning() && this.host.hasMonster(monster) && monster.slowedUntil === until) {
        this.host.setMonsterSpeed(monster, monster.stats.speed);
      }
    });
  }

  private strike(direction: Direction, amount: number, reach: number, monster?: Monster, critico = false): void {
    const weapon = this.host.progress.equipamento.arma;
    this.beginAttack(direction, () => {
      const targetTile = monster && this.host.hasMonster(monster) ? this.aimTile(monster) : undefined;
      const from = this.host.playerTile();
      const hit = monster && targetTile && distance(from, targetTile) <= reach &&
        this.caminhoDoGolpe(monster, from, targetTile);
      const tileCenter = hit ? targetTile : this.freeShotTile(undefined, direction, reach) ?? from;
      const angle = slashAngles[direction] ?? 0;
      const slash = this.host.scene.add.sprite(tileCenter.x * tileSize + 16, tileCenter.y * tileSize + 4, 'efeito-golpe')
        .setScale(0.8).setAngle(angle).setDepth(1510);
      slash.once(animationComplete, () => slash.destroy());
      slash.play('efeito-golpe');
      if (weapon === 'adaga-sonho') {
        slash.setTint(0xb7a2ff);
        this.host.hitSparks(slash, 0xd8c7ff);
      }
      if (hit && monster) {
        const cue = critico ? 'impacto-critico' :
          monster.species === 'esqueleto' || monster.species === 'boneco-treino' ? 'ataque-jogador-normal' : 'ataque-jogador-acerto';
        const dano = this.host.damageMonster(monster, amount, cue);
        if (dano === 0) this.host.playCombat('ataque-jogador-normal');
      } else this.host.playCombat('ataque-jogador-normal');
    });
  }

  private basicAttack(input: AttackInput): void {
    const from = this.host.playerTile();
    const weapon = this.host.rangedWeapon();
    const facing = input.aim && distance(from, input.aim) > 0 ? faceTile(from, input.aim) : this.host.facing();
    const monster = this.manualTarget(input, facing, weapon?.range);
    const targetTile = monster ? this.aimTile(monster) : undefined;
    if (!weapon) {
      this.startAttackCooldown();
      const golpe = this.basicDamage();
      this.strike(targetTile ? faceTile(from, targetTile) : facing, golpe.dano, 1, monster, golpe.critico);
      return;
    }

    const ammo = this.host.selectedAmmo();
    if (!ammo || !(this.host.progress.municao[ammo] ?? 0)) {
      this.host.say('Sem munição. Use T para trocar.');
      return;
    }
    const destination = targetTile ?? this.freeShotTile(input.aim, facing, weapon.range);
    if (!destination) {
      this.host.say('A linha de tiro está bloqueada.');
      return;
    }
    this.startAttackCooldown();
    const golpe = this.basicDamage();
    this.shoot(destination, golpe.dano, ammo, monster, golpe.critico);
  }

  private rollDamage(): { dano: number; critico: boolean } {
    return this.host.rollDamage?.() ?? { dano: this.host.damage(), critico: false };
  }

  private basicDamage(): { dano: number; critico: boolean } {
    const golpe = this.rollDamage();
    return { ...golpe, dano: Math.ceil((this.host.basicDamage?.(golpe.dano) ?? golpe.dano) * 1.1) };
  }

  private freeShotTile(aim: Tile | undefined, facing: Direction, range: number): Tile | undefined {
    const from = this.host.playerTile();
    const step = this.host.tileInDirection(facing);
    if (!step) return undefined;
    const point = aim && distance(from, aim) > 0 ? aim :
      { x: from.x + (step.x - from.x) * range, y: from.y + (step.y - from.y) * range };
    const total = distance(from, point);
    for (let length = Math.min(total, range); length > 0; length--) {
      const end = {
        x: Math.round(from.x + (point.x - from.x) * length / total),
        y: Math.round(from.y + (point.y - from.y) * length / total)
      };
      if (distance(from, end) > range || distance(from, end) === 0) continue;
      if (clearShot(from, end, tile => !this.host.isWalkable(tile))) return end;
    }
    return undefined;
  }

  private manualTarget(input: AttackInput, facing: Direction, range?: number): Monster | undefined {
    const from = this.host.playerTile();
    const reachable = (monster: Monster) => {
      if (!this.host.hasMonster(monster)) return false;
      const tile = this.aimTile(monster);
      return distance(from, tile) <= (range ?? 1) &&
        (range === undefined ? this.caminhoDoGolpe(monster, from, tile)
          : clearShot(from, tile, cell => !this.host.isWalkable(cell)));
    };
    if (input.clicked) return reachable(input.clicked) ? input.clicked : undefined;
    const directionMatches = (monster: Monster) => !input.aim ||
      faceTile(from, this.aimTile(monster)) === facing;
    const target = this.host.target();
    if (target && directionMatches(target) && reachable(target)) return target;
    return [...this.host.monsters()].filter(monster => directionMatches(monster) && reachable(monster))
      .sort((a, b) => {
        const score = (monster: Monster) => {
          const tile = this.aimTile(monster);
          return distance(from, tile) + (faceTile(from, tile) === facing ? 0 : 1);
        };
        return score(a) - score(b);
      })[0];
  }

  private caminhoDoGolpe(monster: Monster, origem: Tile, alvo: Tile): boolean {
    // Na borda do Pico, um golpe de perto alcança o dragão sobre o abismo.
    if (monster.voandoForaDaArena && distance(origem, alvo) === 1) return true;
    return clearShot(origem, alvo, tile => !this.host.isWalkable(tile));
  }

  private areaDe(monster: Monster): AreaChefe { return this.host.areaOf?.(monster) ?? areaUnitaria; }

  /** Distância em tiles de `tile` até a área do monstro (0 = dentro). */
  private gapTo(monster: Monster, tile: Tile): number {
    return distanciaAoChefe(tile, this.host.tileOf(monster), this.areaDe(monster));
  }

  /** Tile do monstro mais perto do herói: o ponto de mira (chefe grande tem vários tiles). */
  private aimTile(monster: Monster): Tile {
    return tileMaisProximo(this.host.playerTile(), this.host.tileOf(monster), this.areaDe(monster));
  }

  private startAttackCooldown(): void {
    this.nextAttack = this.host.now() + attackInterval;
    this.pendingAttack = undefined;
  }
}
