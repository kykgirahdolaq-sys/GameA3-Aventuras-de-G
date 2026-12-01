import Phaser from 'phaser';
import type { CombatCue } from './CombatAudio';
import type { Monster } from '../entities/Monster';
import type { Tile } from './progress';
import { areaUnitaria, distanciaAoChefe, tilesAoRedor, type AreaChefe } from './bossFootprint';

const key = (tile: Tile) => `${tile.x},${tile.y}`;
const gap = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

interface DragonArena {
  scene: Phaser.Scene;
  dragon: Monster;
  playerTile: () => Tile;
  damage: (amount: number) => void;
  announce: (message: string) => void;
  sound: (cue: CombatCue) => void;
  bossTile: () => Tile;
  moving: () => boolean;
  /** Caminha até perto do tile indicado, na velocidade pedida (tiles por segundo). */
  approach: (target: Tile, speed: number) => void;
  halt: () => void;
  awaken: () => void;
  skillImpact?: (origem: Tile, alvo: Tile) => void;
  /** Área do chefe em tiles (padrão 1×1). `bossTile` é o canto superior esquerdo. */
  area?: AreaChefe;
}

const chaseSpeed = { 1: 1.4, 2: 2.1 } as const;
// Distância que ele tenta manter antes de atacar: na fúria ele cola no herói.
const reach = { 1: 2, 2: 1 } as const;

export class DragonFight {
  private nextAttack = 0;
  private impactAt = 0;
  private clearAt = 0;
  private tiles: Tile[] = [];
  private hitTiles = new Set<string>();
  private readonly effect: Phaser.GameObjects.Graphics;
  private turn = 0;
  private attackPhase = 1;
  private nextStep = 0;
  private alturaDoVoo?: number;
  private alvo?: Tile;
  phase = 1;
  active = false;

  constructor(private readonly arena: DragonArena) {
    this.effect = arena.scene.add.graphics().setDepth(15);
  }

  update(now: number): void {
    const { dragon, playerTile, damage, announce, sound, bossTile, moving, halt } = this.arena;
    const tile = playerTile();
    if (!this.active) {
      if (gap(tile, dragon.spawn) > dragon.stats.sight) return;
      this.active = true;
      this.nextAttack = now + 800;
      this.nextStep = now + 600;
      this.arena.awaken();
      announce('Varkhaz despertou. Saia dos tiles marcados!');
    }
    if (dragon.voandoForaDaArena) {
      this.alturaDoVoo ??= dragon.sprite.y;
      dragon.sprite.y = this.alturaDoVoo - Math.round(4 + 4 * Math.sin(now / 250));
    }
    this.onDamage();
    if (this.impactAt && now >= this.impactAt) {
      this.impactAt = 0;
      this.paint(true);
      this.clearAt = now + 165;
      sound('fogo-varkhaz');
      if (this.alvo) this.arena.skillImpact?.(bossTile(), this.alvo);
      if (this.hitTiles.has(key(tile))) damage(this.attackPhase === 2 ? dragon.stats.damage + 5 : dragon.stats.damage);
      return;
    }
    if (this.clearAt && now >= this.clearAt) {
      this.clearAt = 0;
      this.effect.clear();
      if (dragon.vida > 0) dragon.sprite.play('dragao-idle');
    }
    // Durante o aviso e o sopro ele fica plantado no lugar.
    if (this.impactAt || this.clearAt) return;
    const boss = bossTile();
    if (now < this.nextAttack) {
      if (!dragon.voandoForaDaArena) this.chase(now, tile, boss);
      return;
    }
    // Termina o passo atual antes de anunciar o golpe, para a área marcada não andar junto.
    if (moving()) {
      halt();
      return;
    }

    this.alvo = { ...tile };
    this.turn++;
    this.attackPhase = this.phase;
    const ring = this.phase === 2 && this.turn % 2 === 0;
    const area = this.arena.area ?? areaUnitaria;
    const claw = !ring && distanciaAoChefe(tile, boss, area) <= 1;
    const radius = ring ? 3 : claw ? 1 : this.phase === 2 ? 2 : 1;
    // Anel e garras saem da área do chefe; o sopro cai em volta do herói.
    this.tiles = ring || claw ? tilesAoRedor(boss, area, radius) : tilesAoRedor(tile, areaUnitaria, radius);
    this.hitTiles.clear();
    for (const target of this.tiles) this.hitTiles.add(key(target));
    const aceleracao = Math.min(1.35, 1 + (1 - dragon.vida / dragon.stats.health) * 0.35);
    this.impactAt = now + Math.max(425, 575 / aceleracao);
    this.nextAttack = now + Math.max(1150, 1600 / aceleracao);
    announce(ring ? 'Onda de brasas: afaste-se do dragão!'
      : claw ? 'Garras de Varkhaz: recue!' : 'Sopro de fogo: saia da área marcada!');
    this.paint(false);
    sound('aviso-varkhaz');
  }

  /** Uma transição não pode ser pulada por um único golpe. */
  limitDamage(amount: number): number {
    return this.phase === 1 ? Math.min(amount, Math.max(0, this.arena.dragon.vida - this.arena.dragon.stats.health / 2)) : amount;
  }

  onDamage(): void {
    const { dragon, announce } = this.arena;
    if (this.phase !== 1 || dragon.vida > dragon.stats.health / 2) return;
    this.phase = 2;
    dragon.vida += dragon.stats.health * 0.3;
    announce('Fase 2: Varkhaz entrou em fúria!');
  }

  private chase(now: number, player: Tile, boss: Tile): void {
    if (now < this.nextStep) return;
    this.nextStep = now + 350;
    const phase = this.phase === 2 ? 2 : 1;
    const { approach, halt, moving, dragon } = this.arena;
    // Varkhaz não persegue o herói para fora do covil (o mesmo raio em que ele desperta).
    if (gap(player, dragon.spawn) > dragon.stats.sight) {
      // O herói fugiu do covil: Varkhaz volta para o ponto de guarda.
      if (gap(boss, dragon.spawn) > 0 && !moving()) approach(dragon.spawn, chaseSpeed[1]);
      return;
    }
    if (distanciaAoChefe(player, boss, this.arena.area ?? areaUnitaria) <= reach[phase]) {
      if (moving()) halt();
      return;
    }
    approach(player, chaseSpeed[phase]);
  }

  clear(): void {
    this.effect.destroy();
    this.active = false;
  }

  private paint(impact: boolean): void {
    this.effect.clear();
    for (const tile of this.tiles) {
      const x = tile.x * 32;
      const y = tile.y * 32;
      this.effect.fillStyle(impact ? 0xffa238 : 0xb91f12, impact ? 0.8 : 0.42)
        .fillRect(x + 1, y + 1, 30, 30);
      this.effect.lineStyle(2, impact ? 0xffe3aa : 0xff874d, 1)
        .strokeRect(x + 1, y + 1, 30, 30);
      if (impact) {
        const ember = this.arena.scene.add.image(x + 16, y + 16, 'arte-impacto')
          .setDisplaySize(29, 20).setDepth(16).setBlendMode(Phaser.BlendModes.ADD);
        this.arena.scene.tweens.add({ targets: ember, alpha: 0, duration: 320, onComplete: () => ember.destroy() });
      }
    }
  }
}
