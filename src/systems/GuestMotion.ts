import type Phaser from 'phaser';
import type { Direction } from 'grid-engine';
import { movimento, tileSize } from '../config/movimento';
import { WalkAnimator } from './WalkAnimator';

interface Snapshot {
  x: number;
  y: number;
  direction: Direction;
  time: number;
}

export class GuestMotion {
  private readonly walk: WalkAnimator;
  private readonly samples: Snapshot[];

  constructor(readonly sprite: Phaser.GameObjects.Sprite, x: number, y: number, direction: Direction, time: number) {
    this.samples = [{ x, y, direction, time }];
    this.walk = new WalkAnimator(sprite);
  }

  receive(x: number, y: number, direction: Direction, time: number): void {
    const last = this.samples[this.samples.length - 1];
    if (last.x === x && last.y === y && last.direction === direction) return;
    const distance = Math.abs(last.x - x) + Math.abs(last.y - y);
    if (distance > tileSize * movimento.guestTeleportTiles) {
      this.sprite.setPosition(x, y);
      this.walk.reset();
      this.samples.length = 0;
    } else if (time - last.time > movimento.guestDelay) {
      // Ao voltar a andar depois de parado, limita a rampa ao tempo de um passo.
      last.time = time - Math.min(movimento.guestDelay, 1000 / movimento.walkSpeed);
    }
    this.samples.push({ x, y, direction, time });
  }

  update(time: number, delta: number): void {
    const target = time - movimento.guestDelay;
    while (this.samples.length > 1 && this.samples[1].time <= target) this.samples.shift();
    const from = this.samples[0];
    const to = this.samples[1];
    let direction = from.direction;
    let moving = false;
    if (to && target > from.time) {
      const fraction = (target - from.time) / (to.time - from.time);
      this.sprite.setPosition(from.x + (to.x - from.x) * fraction, from.y + (to.y - from.y) * fraction);
      direction = to.direction;
      moving = from.x !== to.x || from.y !== to.y;
    } else {
      this.sprite.setPosition(from.x, from.y);
    }
    this.walk.update(delta, moving, direction, 'cavaleiro', false);
  }
}
