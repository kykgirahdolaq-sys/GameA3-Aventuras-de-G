import Phaser from 'phaser';
import type { CombatCue } from './CombatAudio';
import type { Monster } from '../entities/Monster';
import type { Tile } from './progress';
import { VelakSpirit } from './VelakSpirit';
import { areaUnitaria, distanciaAoChefe, tilesAoRedor, type AreaChefe } from './bossFootprint';

const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// Cada fase tem a própria barra de vida: quando ela zera, Velak "morre", a barra enche de novo
// e a luta passa para a fase seguinte. Só a morte na fase 4 derrota Velak.
export const velakPhaseLife = [375, 375, 375, 375];
const key = ({ x, y }: Tile) => `${x},${y}`;

interface Arena {
  scene: Phaser.Scene;
  boss: Monster;
  playerTile: () => Tile;
  bossTile: () => Tile;
  walkable: (tile: Tile) => boolean;
  canTeleport: (tile: Tile) => boolean;
  teleport: (tile: Tile) => void;
  damage: (amount: number) => void;
  say: (message: string) => void;
  music: (phase: number) => void;
  sound: (cue: CombatCue) => void;
  /** Área do chefe em tiles (padrão 1×1). `bossTile` é o canto superior esquerdo. */
  area?: AreaChefe;
}

interface Attack {
  endsAt: number;
  tiles: Tile[];
  destination?: Tile;
  echo?: true;
}

/** Quanto o dragão pisca em pé antes de o espírito se erguer (a transição inteira dura 1150 ms). */
const dragonFallMs = 700;

export class VelakFight {
  phase = 1;
  active = false;
  private nextAttack = 0;
  private transitionUntil = 0;
  private turn = 0;
  private pending?: Attack;
  private clearAt = 0;
  private transitionStart = 0;
  private now = 0;
  private spirit?: VelakSpirit;
  private readonly warning: Phaser.GameObjects.Graphics;

  constructor(private readonly arena: Arena) {
    this.warning = arena.scene.add.graphics().setDepth(17);
    arena.boss.vida = velakPhaseLife[0];
    arena.boss.sprite.play('velak-corpo-idle');
  }

  /** Vida máxima da fase atual (a barra do HUD é relativa a ela). */
  get phaseTotal(): number {
    return velakPhaseLife[this.phase - 1];
  }

  /** Vida mostrada na barra: durante a troca de fase ela enche de 0 a 100%. */
  get displayLife(): number {
    if (!this.transitionUntil) return Math.max(0, this.arena.boss.vida);
    const span = this.transitionUntil - this.transitionStart;
    const progress = Phaser.Math.Clamp((this.now - this.transitionStart) / span, 0, 1);
    return Math.round(this.phaseTotal * Phaser.Math.Easing.Cubic.Out(progress));
  }

  limitDamage(amount: number): number {
    if (this.transitionUntil) return 0;
    return Math.min(amount, Math.max(0, this.arena.boss.vida));
  }

  onDamage(now: number): void {
    if (this.phase === 4 || this.arena.boss.vida > 0) return;
    this.phase++;
    this.arena.boss.vida = this.phaseTotal;
    this.arena.music(this.phase);
    this.arena.sound(this.phase === 2 ? 'morte-dragao-velak' : 'fase-velak');
    this.pending = undefined;
    this.clearAt = 0;
    this.warning.clear();
    this.turn = 0;
    this.transitionStart = now;
    this.transitionUntil = now + (this.phase === 2 ? 1150 : 950);
    const sprite = this.arena.boss.sprite;
    sprite.clearTint();
    if (this.phase === 2) this.dragonFalls(sprite);
    else sprite.play('velak-espirito-teleporte');
    this.arena.say(this.phase === 2
      ? 'O dragão morreu, mas o espírito de Velak se ergue do corpo com a Adaga do Sonho!'
      : this.phase === 3 ? 'Pesadelo! Os ataques de Velak agora deixam um eco.'
        : 'Abismo do Sonho! Velak libera a última chama espiritual.');
  }

  update(now: number): void {
    this.now = now;
    const arena = this.arena;
    if (!this.active) {
      if (distance(arena.playerTile(), arena.bossTile()) > arena.boss.stats.sight) return;
      this.active = true;
      arena.music(1);
      this.nextAttack = now + 900;
      arena.say('Velak despertou. Desvie das marcas espirituais.');
    }
    if (this.transitionUntil) {
      if (now < this.transitionUntil) return;
      this.transitionUntil = 0;
      this.nextAttack = now + 1100;
      this.idle();
      if (this.phase === 2) this.leaveBody();
    }

    if (this.pending && now >= this.pending.endsAt) {
      const attack = this.pending;
      this.pending = undefined;
      this.impact(attack, now);
      return;
    }
    if (this.clearAt && now >= this.clearAt) {
      this.clearAt = 0;
      this.warning.clear();
      if (!this.pending) this.idle();
    }
    if (this.pending || now < this.nextAttack) return;

    this.turn++;
    const player = arena.playerTile();
    if (this.phase === 1) {
      const wings = this.turn % 3 === 0;
      this.queue(now, wings ? 650 : 575, wings ? tilesAoRedor(arena.bossTile(), arena.area ?? areaUnitaria, 3) : this.diamond(player, 2));
      arena.say(wings ? 'Asas do Sonho: recue para fora do círculo.' : 'Sopro do Sonho: saia dos tiles marcados.');
      this.nextAttack = now + 2000;
      return;
    }

    const destination = this.teleportNear(player);
    if (destination) arena.boss.sprite.play('velak-espirito-teleporte');
    const center = destination ?? arena.bossTile();
    const tiles = this.turn % 2 === 0 ? tilesAoRedor(center, arena.area ?? areaUnitaria, this.phase >= 3 ? 3 : 2) : this.cross(player);
    this.queue(now, this.phase === 4 ? 460 : this.phase === 3 ? 525 : 575, tiles, destination, this.phase >= 3 ? true : undefined);
    arena.say(this.turn % 2 === 0 ? 'Adaga do Sonho: saia do corte circular.' : 'Sombras cruzadas: esquive na diagonal.');
    this.nextAttack = now + Math.max(800, 2000 / (1 + (this.phase - 1) * 0.5));
  }

  /**
   * Morte da forma de dragão: ele continua em pé, no tamanho normal de luta, piscando, e só então o espírito se ergue (último quadro
   * de `velak-transformacao`). Os quadros do dragão deitado não entram: eles eram menores e davam a impressão de o dragão encolher.
   */
  private dragonFalls(sprite: Phaser.GameObjects.Sprite): void {
    const scene = this.arena.scene;
    sprite.play('velak-corpo-idle');
    scene.tweens.add({ targets: sprite, alpha: 0.3, duration: 90, yoyo: true, repeat: 3 });
    scene.time.delayedCall(dragonFallMs, () => {
      if (sprite.active && this.phase === 2) sprite.play('velak-transformacao');
    });
  }

  defeat(): void {
    this.pending = undefined;
    this.active = false;
    this.warning.destroy();
    this.spirit?.release();
    this.spirit = undefined;
    this.arena.boss.sprite.clearTint().play('velak-morte');
  }

  /**
   * Fim da transformação: o corpo do dragão fica caído onde morreu, ligado ao espírito pelo
   * cordão, e o espírito se afasta dele. A partir daqui só o espírito recebe dano.
   */
  private leaveBody(): void {
    const arena = this.arena;
    this.spirit ??= new VelakSpirit(arena.scene, arena.boss.sprite);
    // A área de clique deixa de ser o dragão largo e passa a cobrir só o espírito.
    const hitArea = arena.boss.sprite.input?.hitArea;
    if (hitArea instanceof Phaser.Geom.Rectangle) hitArea.setTo(38, 2, 84, 110);
    const body = arena.bossTile();
    // Prefere subir um pouco acima do corpo, para o cordão ficar visível.
    const candidates = this.diamond(body, 3).filter(tile => distance(tile, body) >= 2 && arena.canTeleport(tile))
      .sort((a, b) => Math.abs(a.y - body.y + 2) - Math.abs(b.y - body.y + 2));
    const destination = candidates[0];
    if (!destination) return;
    arena.teleport(destination);
    arena.sound('teleporte-velak');
    arena.boss.sprite.play('velak-espirito-teleporte');
    arena.boss.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (arena.boss.sprite.active && this.active && !this.pending) this.idle();
    });
  }

  private impact(attack: Attack, now: number): void {
    const arena = this.arena;
    if (attack.destination && arena.canTeleport(attack.destination)) {
      arena.teleport(attack.destination);
      arena.sound('teleporte-velak');
    }
    arena.boss.sprite.play(this.phase === 1 ? 'velak-corpo-golpe' : 'velak-espirito-golpe');
    this.paint(attack.tiles, true);
    arena.sound('impacto-velak');
    this.clearAt = now + 165;
    const current = arena.playerTile();
    if (attack.tiles.some(tile => distance(tile, current) === 0)) {
      arena.damage(arena.boss.stats.damage + (this.phase - 1) * 4);
    }
    if (attack.echo) {
      this.queue(now, 445, this.diamond(current, 2));
      this.clearAt = 0;
      arena.say('Eco do pesadelo: continue em movimento.');
    }
  }

  private queue(now: number, delay: number, tiles: Tile[], destination?: Tile, echo?: true): void {
    const unique = new Map(tiles.filter(tile => this.arena.walkable(tile)).map(tile => [key(tile), tile]));
    const available = [...unique.values()];
    this.pending = { endsAt: now + delay, tiles: available, destination, echo };
    this.paint(available, false);
    this.arena.sound('aviso-velak');
  }

  private idle(): void {
    this.arena.boss.sprite.play(this.phase === 1 ? 'velak-corpo-idle' : 'velak-espirito-idle');
  }

  private diamond(center: Tile, radius: number): Tile[] {
    const result: Tile[] = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= radius) result.push({ x: center.x + dx, y: center.y + dy });
      }
    }
    return result;
  }

  private cross(center: Tile): Tile[] {
    const result: Tile[] = [center];
    for (let offset = 1; offset <= 4; offset++) {
      result.push({ x: center.x + offset, y: center.y }, { x: center.x - offset, y: center.y },
        { x: center.x, y: center.y + offset }, { x: center.x, y: center.y - offset });
    }
    return result;
  }

  private teleportNear(player: Tile): Tile | undefined {
    const candidates = this.diamond(player, 3).filter(tile =>
      distanciaAoChefe(player, tile, this.arena.area ?? areaUnitaria) >= 2 && this.arena.canTeleport(tile));
    if (!candidates.length) return undefined;
    return candidates[(this.turn * 7) % candidates.length];
  }

  private paint(tiles: Tile[], impact: boolean): void {
    this.warning.clear();
    for (const [index, tile] of tiles.entries()) {
      const x = tile.x * 32;
      const y = tile.y * 32;
      const fill = this.phase === 4 ? 0xed65fd : this.phase === 3 ? 0xab51e7 : 0x53cce7;
      this.warning.fillStyle(fill, impact ? 0.65 : 0.17).fillRect(x + 1, y + 1, 30, 30);
      this.warning.lineStyle(1, impact ? 0xf1ffff : 0xbbf1ff, impact ? 0.95 : 0.73).strokeRect(x + 1, y + 1, 30, 30);
      this.warning.lineBetween(x + 13, y + 16, x + 19, y + 16).lineBetween(x + 16, y + 13, x + 16, y + 19);
      if (!impact || index % 3 !== 0) continue;
      const scene = this.arena.scene;
      const spark = scene.add.sprite(x + 16, y + 13, 'velak-chamas', this.phase === 1 ? 3 : index % 3)
        .setScale(0.7).setDepth(1516).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({ targets: spark, y: spark.y - 12, alpha: 0, duration: 350, onComplete: () => spark.destroy() });
    }
  }
}
