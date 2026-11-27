import Phaser from 'phaser';
import type { Visual } from '../config/visual';
import type { Tile } from './progress';
import type { Quality } from './settings';

const qualityScale: Record<Quality, number> = { Baixa: 0.36, Média: 0.72, Alta: 1 };
const wrap = (value: number, size: number) => ((value % size) + size) % size;

export class WorldAtmosphere {
  private readonly shadows = new Map<Phaser.GameObjects.Sprite, Phaser.GameObjects.Image>();
  private readonly motes: { sprite: Phaser.GameObjects.Rectangle; x: number; y: number; phase: number }[];
  private quality?: Quality;
  private visibleMotes = 0;
  private readonly lights: Phaser.GameObjects.Image[];
  private readonly vignette: Phaser.GameObjects.Image;
  private readonly mist: Phaser.GameObjects.Image[];

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly config: Visual,
    private readonly width: number,
    private readonly height: number,
    layer: Phaser.Tilemaps.TilemapLayer,
    tileset: Phaser.Tilemaps.Tileset
  ) {
    this.lights = [];
    layer.forEachTile(tile => {
      const entry = (tileset.tileData as Record<number, object>)[tile.index - tileset.firstgid];
      if (!entry || !('animation' in entry)) return;
      this.lights.push(scene.add.image(tile.pixelX + 16, tile.pixelY + 17, 'luz-pixel')
        .setDepth(1301).setBlendMode(Phaser.BlendModes.ADD)
        .setTint(config.lightColor).setDisplaySize(config.radius, config.radius));
    });
    this.motes = Array.from({ length: config.density }, (_, index) => {
      const size = index % 13 === 0 ? 3 : index % 4 === 0 ? 2 : 1;
      const sprite = scene.add.rectangle(0, 0, size, size, config.color).setDepth(1451).setVisible(false);
      return { sprite, x: (index * 0.61803398875 % 1) * width, y: (index * 0.75487766625 % 1) * height,
        phase: index * 2.399963 };
    });
    this.mist = [0, 1, 2, 3].map(() => scene.add.image(0, 0, 'luz-pixel')
      .setDisplaySize(245, 38).setScrollFactor(0.04, 0.02).setDepth(1452).setTint(config.color).setAlpha(config.haze));
    this.vignette = scene.add.image(0, 0, 'vinheta-pixel')
      .setOrigin(0).setScrollFactor(0).setDepth(1490).setAlpha(0.35);
  }

  footstep(scene: Phaser.Scene, tile: Tile): void {
    for (const side of [-1, 1]) {
      const x = tile.x * 32 + 16 + side * 4;
      const y = tile.y * 32 + 25;
      const dust = scene.add.rectangle(x, y, 3, 2, this.config.color, 0.42).setDepth(-1);
      scene.tweens.add({
        targets: dust, x: x + side * 7, y: y - 5, alpha: 0,
        duration: 240, ease: 'Quad.Out',
        onComplete: () => dust.destroy()
      });
    }
  }

  draw(time: number, view: Phaser.Geom.Rectangle, actors: Map<string, Phaser.GameObjects.Sprite>, quality: Quality): void {
    for (const actor of actors.values()) {
      if (!actor.active) continue;
      let shadow = this.shadows.get(actor);
      if (!shadow) {
        shadow = this.scene.add.image(0, 0, 'sombra-pixel').setDepth(-1);
        this.shadows.set(actor, shadow);
      }
      const x = Math.round(actor.x + actor.width * (0.5 - actor.originX));
      const y = Math.round(actor.y + actor.height * (1 - actor.originY) - 17);
      shadow.setPosition(x, y).setVisible(actor.visible).setAlpha(0.45 * actor.alpha);
      const width = actor.width > 80 ? 48 : 24;
      if (shadow.displayWidth !== width) shadow.setDisplaySize(width, width === 48 ? 12 : 8);
    }
    for (const [actor, shadow] of this.shadows) {
      if (!actor.active) {
        shadow.destroy();
        this.shadows.delete(actor);
      }
    }

    if (quality !== this.quality) this.applyQuality(quality);

    const t = time / 1000;
    const { drift, rise, light } = this.config;
    const dx = t * drift;
    const dy = t * rise;
    for (let i = 0; i < this.visibleMotes; i++) {
      const mote = this.motes[i];
      const wave = Math.sin(t * 1.25 + mote.phase);
      const x = Math.round(wrap(mote.x + dx + wave * 8, this.width));
      const y = Math.round(wrap(mote.y + dy + Math.cos(t * 1.5 + mote.phase) * 6, this.height));
      const inside = x >= view.left && x < view.right && y >= view.top && y < view.bottom;
      if (mote.sprite.visible !== inside) mote.sprite.setVisible(inside);
      if (inside) mote.sprite.setPosition(x, y).setAlpha(0.45 + 0.3 * wave);
    }
    if (quality !== 'Baixa') {
      for (let i = 0; i < this.lights.length; i++) {
        const flicker = Math.sin(t * 5 + i * 2.6);
        this.lights[i].setAlpha(light * (0.86 + flicker * 0.14));
      }
    }
    if (quality === 'Alta') {
      for (let i = 0; i < this.mist.length; i++) {
        this.mist[i].setPosition(Math.round(wrap(i * 166 + t * 6, 680)) - 85, 95 + i * 40);
      }
    }
  }

  private applyQuality(quality: Quality): void {
    this.quality = quality;
    const count = Math.round(this.motes.length * qualityScale[quality]);
    for (let i = count; i < this.visibleMotes; i++) this.motes[i].sprite.setVisible(false);
    this.visibleMotes = count;
    for (const glow of this.lights) glow.setVisible(quality !== 'Baixa');
    for (const fog of this.mist) fog.setVisible(quality === 'Alta');
    this.vignette.setVisible(quality !== 'Baixa');
  }
}
