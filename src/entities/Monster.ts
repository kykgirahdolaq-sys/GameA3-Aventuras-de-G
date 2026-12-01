import type Phaser from 'phaser';
import { enemies, type EnemyId } from '../config/world';
import type { Tile } from '../systems/progress';

export class Monster {
  readonly stats;
  vida: number;
  nextAction = 0;
  nextAttack = 0;
  slowedUntil = 0;

  constructor(
    readonly id: string,
    readonly species: EnemyId,
    readonly sprite: Phaser.GameObjects.Sprite,
    readonly spawn: Tile,
    readonly voandoForaDaArena = false
  ) {
    this.stats = enemies[species];
    this.vida = this.stats.health;
  }
}
