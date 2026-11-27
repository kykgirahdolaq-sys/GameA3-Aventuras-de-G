import { directionFromPos, type Direction } from 'grid-engine';
import type { Monster } from '../entities/Monster';
import type { Tile } from './progress';
import type { CombatCue } from './CombatAudio';
import { areaUnitaria, distanciaAoChefe, origensColadas, tilesDoChefe, type AreaChefe } from './bossFootprint';

export interface EnemyPath {
  path: unknown[];
  steps: number;
}

export interface EnemyCombatHost {
  playerTile(): Tile;
  tileOf(monster: Monster): Tile;
  isMoving(monster: Monster): boolean;
  isBlocked(tile: Tile): boolean;
  findPath(from: Tile, to: Tile, maxPathLength: number): EnemyPath;
  moveTo(monster: Monster, tile: Tile, maxPathLength: number): void;
  move(monster: Monster, direction: Direction): void;
  turnTowards(monster: Monster, direction: Direction): void;
  pose(monster: Monster, name: string, duration: number): void;
  hurtPlayer(damage: number): void;
  /** Opcional: chamado depois que o golpe do monstro acerta o herói (veneno etc.). */
  heroHit?(monster: Monster): void;
  playCombat(cue: CombatCue): void;
  hasMonster(monster: Monster): boolean;
  transitioning(): boolean;
  canAct?(monster: Monster): boolean;
  heroHidden?(monster: Monster): boolean;
  warning(tile: Tile): { destroy(): void };
  schedule(delay: number, callback: () => void): { remove(): void };
  randomDirection(): Direction;
  randomWanderDelay(): number;
  /** Área em tiles (chefe grande com cérebro básico); sem isso vale 1×1. */
  areaOf?(monster: Monster): AreaChefe;
  /** Multiplicadores da fase atual do chefe (dano e velocidade de ataque). */
  multOf?(monster: Monster): { dano: number; velocidade: number };
}

const neighbors = ({ x, y }: Tile): Tile[] => [
  { x, y: y - 1 }, { x: x - 1, y }, { x, y: y + 1 }, { x: x + 1, y }
];
const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

interface PendingAttack {
  timer: { remove(): void };
  warning: { destroy(): void };
}

/** Decide perseguição, caminhada e ataques dos inimigos comuns. */
export class EnemyCombat {
  private readonly pending = new Set<PendingAttack>();
  private generation = 0;
  private active = true;

  constructor(private readonly host: EnemyCombatHost) {}

  update(monsters: Iterable<Monster>, playerTile: Tile, now: number): void {
    if (!this.active || this.host.transitioning()) return;
    for (const monster of monsters) {
      if (this.host.canAct?.(monster) !== false && !this.host.heroHidden?.(monster)) this.think(monster, playerTile, now);
      if (this.host.transitioning()) break;
    }
  }

  clear(): void {
    this.active = false;
    this.generation++;
    for (const attack of this.pending) {
      attack.timer.remove();
      attack.warning.destroy();
    }
    this.pending.clear();
  }

  private think(monster: Monster, playerTile: Tile, now: number): void {
    const current = this.host.tileOf(monster);
    const area = this.host.areaOf?.(monster) ?? areaUnitaria;
    const gap = distanciaAoChefe(playerTile, current, area);
    if (gap === 1 && now >= monster.nextAttack && !this.host.isMoving(monster)) {
      this.attack(monster, current, playerTile, now);
      return;
    }
    if (gap === 1 || now < monster.nextAction || this.host.isMoving(monster)) return;
    if (gap <= monster.stats.sight) {
      const maxPathLength = monster.stats.sight + 4;
      let closest: Tile | undefined;
      let steps = Infinity;
      for (const tile of this.stopTiles(playerTile, current, area)) {
        const path = this.host.findPath(current, tile, maxPathLength);
        if (path.path.length === 0 || path.steps >= steps) continue;
        closest = tile;
        steps = path.steps;
      }
      if (closest) this.host.moveTo(monster, closest, maxPathLength);
      monster.nextAction = now + 500;
    } else {
      if (distance(current, monster.spawn) > 4) this.host.moveTo(monster, monster.spawn, 24);
      else this.host.move(monster, this.host.randomDirection());
      monster.nextAction = now + this.host.randomWanderDelay();
    }
  }

  /** Tiles onde o monstro pode parar para ficar colado no herói (no chefe grande, o canto superior esquerdo da área). */
  private stopTiles(playerTile: Tile, current: Tile, area: AreaChefe): Tile[] {
    if (area.largura * area.altura === 1) return neighbors(playerTile).filter(tile => !this.host.isBlocked(tile));
    const own = new Set(tilesDoChefe(current, area).map(cell => `${cell.x},${cell.y}`));
    const origins = origensColadas(playerTile, area).filter(origin =>
      tilesDoChefe(origin, area).every(cell => own.has(`${cell.x},${cell.y}`) || !this.host.isBlocked(cell)));
    return origins;
  }

  private attack(monster: Monster, current: Tile, playerTile: Tile, now: number): void {
    const mult = this.host.multOf?.(monster) ?? { dano: 1, velocidade: 1 };
    monster.nextAttack = now + 2300 / mult.velocidade;
    const direction = directionFromPos(current, playerTile);
    this.host.turnTowards(monster, direction);
    const warning = this.host.warning(playerTile);
    this.host.playCombat('aviso-inimigo');
    this.host.pose(monster, 'preparo', 285);
    const generation = this.generation;
    let pending!: PendingAttack;
    const timer = this.host.schedule(285, () => {
      this.pending.delete(pending);
      warning.destroy();
      if (!this.active || generation !== this.generation || this.host.transitioning() || !this.host.hasMonster(monster)) return;
      this.host.pose(monster, `slash-${direction}`, 360);
      this.host.playCombat('ataque-inimigo');
      if (!this.host.heroHidden?.(monster) && distance(this.host.playerTile(), playerTile) === 0) { this.host.hurtPlayer(Math.round(monster.stats.damage * mult.dano)); this.host.heroHit?.(monster); }
    });
    pending = { timer, warning };
    this.pending.add(pending);
  }
}
