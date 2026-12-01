import { profundidadeAdriel } from './VilaAdriel';
import type Phaser from 'phaser';
import { Direction } from 'grid-engine';
import { idleFrame } from '../entities/warrior';
import { attackBodyFrame, localHeroSkin } from '../config/weaponArt';
import { tileSize } from '../config/movimento';
import type { Tile } from '../systems/progress';
import type { BossStatus } from './SceneGetters';
import type { CombatCue } from './CombatAudio';
import { poseGolpe } from './SwordSwing';

const hero = 'player';
const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const neighbors = ({ x, y }: Tile): Tile[] => [
  { x, y: y - 1 }, { x: x - 1, y }, { x, y: y + 1 }, { x: x + 1, y }
];

/**
 * ATENÇÃO: estado mutável do host (tempo, flags, alvo, música, chefes…) deve ser lido sempre vivo —
 * getter na implementação do host, nunca uma cópia tirada na criação. Copiar congela o valor
 * (foi a causa do crash de `invulnerableUntil` e do som mudo após trocar de mapa).
 */
export interface SceneVisualsHost {
  scene: Phaser.Scene;
  sprites: Map<string, Phaser.GameObjects.Sprite>;
  gridEngine: {
    getFacingDirection(id: string): Direction;
    isMoving(id: string): boolean;
    getPosition(id: string): Tile;
    isTileBlocked(tile: Tile): boolean;
    getCharactersAt(tile: Tile): string[];
  };
  board: { width: number; height: number };
  portals: { tile: Tile }[];
  position: Tile;
  bossStatus: BossStatus | undefined;
  velak: { sprite: Phaser.GameObjects.Sprite } | undefined;
  lastBossPhase: number;
  walks: Map<string, {
    update(delta: number, moving: boolean, direction: Direction, skin: string, performing: boolean): any;
    reset(): void;
  }>;
  performing: Map<string, number>;
  heroMovement: { invulnerableUntil: number; direcaoVisual?(direction: Direction, moving: boolean): Direction };
  playerCombat: { attack: any };
  player: Phaser.GameObjects.Sprite;
  progress: { mapa: string; equipamento: Record<string, string> };
  atmosphere: {
    footstep(scene: Phaser.Scene, tile: Tile): void;
    draw(time: number, worldView: any, sprites: Map<string, Phaser.GameObjects.Sprite>, quality: any): void;
  };
  cameras: { main: { worldView: any } };
  graphics: { quality: any };
  playTime: number;
  flying: boolean;
  transitioning: boolean;
  playing: boolean;
  walkingOnDirt: boolean;
  setWalkingOnDirt(value: boolean): void;
  heroEquipment: { update(player: Phaser.GameObjects.Sprite, equipamento: any, direction: Direction, attack: any): void };
  sceneAudio: { playCombat(cue: CombatCue, detune?: number, pan?: number): void };
  movimento: { footstepPan: number };
  guests: Map<string, { update(now: number, delta: number): void }>;
}

const floatBetween = (min: number, max: number) => min + Math.random() * (max - min);
const between = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1) + min);

/** Animação de sprites, profundidade, passos, ataques e atmosfera do mundo. */
export class SceneVisuals {
  constructor(private readonly host: SceneVisualsHost) {}

  updateMovementVisuals(time: number, delta: number): void {
    const { host } = this;
    for (const [id, sprite] of host.sprites) {
      const base = Math.round(sprite.y + sprite.height * (1 - sprite.originY));
      const depth = host.progress.mapa === 'cidade' ? profundidadeAdriel(base) : base;
      if (sprite.depth !== depth) sprite.setDepth(depth);
      const direction = host.gridEngine.getFacingDirection(id);
      const isHero = id === hero;
      const walk = host.walks.get(id);
      if (isHero && host.flying) walk?.reset();
      const moving = host.gridEngine.isMoving(id);
      const visualDirection = isHero ? host.heroMovement?.direcaoVisual?.(direction, moving) ?? direction : direction;
      const contact = walk?.update(delta, moving, visualDirection,
        isHero ? localHeroSkin : sprite.texture.key, host.performing.has(id) || (isHero && Boolean(host.playerCombat.attack)));
      if (isHero) this.applyHeroAttackBody();
      if (!isHero || !host.playing || host.transitioning || host.flying) continue;
      const ground = host.progress.mapa === 'cidade';
      if (ground && host.walkingOnDirt !== moving) {
        host.walkingOnDirt = moving;
        host.atmosphere.footstep(host.scene, host.gridEngine.getPosition(hero));
      }
      if (contact && host.playTime >= host.heroMovement.invulnerableUntil) {
        host.sceneAudio.playCombat(ground ? 'passo-terra' : 'passo-pedra', contact < 0 ? -65 : 35, contact * host.movimento.footstepPan);
      }
    }
    const now = performance.now();
    for (const guest of host.guests.values()) guest.update(now, delta);
    host.heroEquipment.update(host.player, host.progress.equipamento, host.gridEngine.getFacingDirection(hero), host.playerCombat.attack);
    host.atmosphere.draw(time, host.cameras.main.worldView, host.sprites, host.graphics.quality);
  }

  isWalkable(tile: Tile): boolean {
    const { host } = this;
    return tile.x >= 0 && tile.x < host.board.width && tile.y >= 0 && tile.y < host.board.height
      && !host.gridEngine.isTileBlocked(tile);
  }

  isLandingTile(tile: Tile): boolean {
    const { host } = this;
    return this.isWalkable(tile) && host.gridEngine.getCharactersAt(tile).every(id => id === hero)
      && !host.portals.some(portal => distance(tile, portal.tile) === 0);
  }

  stepInDirection(direction: Direction): Tile | undefined {
    return neighbors(this.host.position)[[Direction.UP, Direction.LEFT, Direction.DOWN, Direction.RIGHT].indexOf(direction)];
  }

  placeSign(tile: Tile, name: string, offset: number): void {
    const { add } = this.host.scene;
    const x = tile.x * tileSize + 16;
    const y = tile.y * tileSize + offset;
    add.rectangle(x, y, name.length * 5 + 8, 13, 0x211713, 0.91)
      .setStrokeStyle(1, 0x9b6b41).setDepth(1510);
    add.bitmapText(x, y - 1, 'pixel-8', name, 8).setOrigin(0.5).setTint(0xffe1a5).setDepth(1511);
  }

  actor(id: string, skin = 'cavaleiro'): Phaser.GameObjects.Sprite {
    const sprite = this.host.scene.add.sprite(0, 0, skin, idleFrame(Direction.DOWN, skin));
    this.host.sprites.set(id, sprite);
    return sprite;
  }

  animate(id: string, action: string): void {
    const sprite = this.host.sprites.get(id);
    if (!sprite) return;
    const key = `${sprite.texture.key}-${action}`;
    if (this.host.scene.anims.exists(key)) sprite.play(key, true);
  }

  pose(id: string, key: string, duration: number): void {
    const { host } = this;
    const until = host.playTime + duration;
    const sprite = host.sprites.get(id);
    host.performing.set(id, until);
    if (key === 'hurt') {
      sprite?.setTintFill(0xffa586);
    } else if (key !== 'preparo') {
      sprite?.clearTint();
      this.animate(id, key);
    }
    host.scene.time.delayedCall(duration, () => {
      if (host.performing.get(id) !== until) return;
      host.performing.delete(id);
      if (key === 'hurt') sprite?.clearTint();
    });
  }

  float(sprite: Phaser.GameObjects.Sprite, text: string, color: number): void {
    const { scene } = this.host;
    const x = Math.round(sprite.x + sprite.width / 2);
    const y = Math.round(sprite.y + 5);
    const labels = [[0, 1], [-1, 0], [1, 0], [0, -1], [0, 0]].map(([dx, dy], index) =>
      scene.add.bitmapText(x + dx, y + dy, 'pixel', text, 12)
        .setOrigin(0.5).setTint(index === 4 ? color : 0x151b2b).setDepth(1600));
    scene.tweens.add({ targets: labels, y: '-=24', alpha: 0, duration: 880,
      onComplete: () => labels.forEach(label => label.destroy()) });
  }

  hitSparks(sprite: Phaser.GameObjects.Sprite, color: number): void {
    const { scene } = this.host;
    const x = sprite.x + sprite.width / 2;
    const y = sprite.y + sprite.height - (sprite.width > 80 ? 38 : 27);
    const angleOffset = floatBetween(0, Math.PI);
    for (let index = 0; index < 7; index++) {
      const angle = angleOffset + index * Math.PI * 2 / 7;
      const reach = between(9, 21);
      const size = index % 3 === 0 ? 3 : 2;
      const spark = scene.add.rectangle(Math.round(x), Math.round(y), size, size, color)
        .setDepth(1530);
      scene.tweens.add({
        targets: spark,
        x: Math.round(x + reach * Math.cos(angle)),
        y: Math.round(y + reach * Math.sin(angle) * 0.75),
        alpha: 0,
        duration: between(150, 260),
        ease: 'Cubic.Out',
        onComplete: () => spark.destroy()
      });
    }
  }

  updateBossVisuals(): void {
    const { host } = this;
    const encounter = host.bossStatus;
    if (!encounter) return;
    const phase = encounter.phase;
    if (host.lastBossPhase === phase) return;
    const initial = host.lastBossPhase === 0;
    host.lastBossPhase = phase;
    // O véu e o nome de entrada são do BossCinematics; aqui fica só o aviso de troca de fase do Velak.
    if (!initial && encounter.id === 'velak' && host.velak) {
      host.scene.cameras.main.flash(200, 114, 91, 172);
      this.hitSparks(host.velak.sprite, 0xd8c7ff);
    }
  }

  private applyHeroAttackBody(): void {
    const { host } = this;
    const attack = host.playerCombat.attack;
    if (!attack) return;
    const usaGolpeLegado = attack.weapon && attack.weapon !== 'espada';
    const textura = usaGolpeLegado ? 'cavaleiro-ataques' : localHeroSkin;
    const frame = usaGolpeLegado ? attackBodyFrame(attack.art, attack.direction, attack.phase) :
      poseGolpe(attack.direction, attack.phase, host.playTime - attack.start).frame;
    if (host.player.texture.key !== textura) host.player.setTexture(textura, frame).setOrigin(0);
    else if (Number(host.player.frame.name) !== frame) host.player.setFrame(frame);
  }
}
