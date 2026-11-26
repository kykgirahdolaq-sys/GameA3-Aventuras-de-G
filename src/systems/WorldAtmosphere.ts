import Phaser from 'phaser';
import type { Visual } from '../config/visual';
import type { Tile } from './progress';
import type { Quality } from './settings';

const qualityScale: Record<Quality, number> = { Baixa: 0.36, Média: 0.72, Alta: 1 };
const wrap = (value: number, size: number) => ((value % size) + size) % size;

export class WorldAtmosphere {
  private readonly shadows = new Map<Phaser.GameObjects.Sprite, Phaser.GameObjects.Image>();
  private readonly motes: Phaser.GameObjects.Rectangle[];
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
        .setDepth(1301).setBlendMode(Phaser.BlendModes.ADD));
    });
    this.motes = Array.from({ length: 180 }, (_, index) => {
      const size = index % 13 === 0 ? 3 : index % 4 === 0 ? 2 : 1;
      return scene.add.rectangle(0, 0, size, size, config.color).setDepth(1451).setVisible(false);
    });
    this.mist = [0, 1, 2, 3].map(() => scene.add.image(0, 0, 'luz-pixel')
      .setDisplaySize(245, 38).setScrollFactor(0.04, 0.02).setDepth(1452));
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
      let shadow = this.shadows.get(actor);
      if (!shadow) {
        shadow = this.scene.add.image(0, 0, 'sombra-pixel').setDepth(-1);
        this.shadows.set(actor, shadow);
      }
      const x = Math.round(actor.x + actor.width * (0.5 - actor.originX));
      const y = Math.round(actor.y + actor.height * (1 - actor.originY) - 17);
      shadow.setPosition(x, y).setVisible(actor.visible).setAlpha(0.45 * actor.alpha)
        .setDisplaySize(actor.width > 80 ? 48 : 24, actor.width > 80 ? 12 : 8);
    }
    for (const [actor, shadow] of this.shadows) {
      if (!actor.active) {
        shadow.destroy();
        this.shadows.delete(actor);
      }
    }

    const t = time / 1000;
    const { color, drift, rise, density, light, lightColor, radius, haze } = this.config;
    const count = Math.round(density * qualityScale[quality]);
    for (const [index, mote] of this.motes.entries()) {
      if (index >= count) {
        mote.setVisible(false);
        continue;
      }
      const phase = index * 2.399963;
      const wave = Math.sin(t * 1.25 + phase);
      const x = Math.round(wrap((index * 0.61803398875 % 1) * this.width + t * drift + wave * 8, this.width));
      const y = Math.round(wrap((index * 0.75487766625 % 1) * this.height + t * rise + Math.cos(t * 1.5 + phase) * 6, this.height));
      const inside = x >= view.left && x < view.right && y >= view.top && y < view.bottom;
      mote.setVisible(inside);
      if (inside) mote.setPosition(x, y).setFillStyle(color).setAlpha(0.45 + 0.3 * wave);
    }
    for (const [index, glow] of this.lights.entries()) {
      const flicker = Math.sin(t * 5 + index * 2.6);
      glow.setVisible(quality !== 'Baixa').setTint(lightColor).setDisplaySize(radius, radius)
        .setAlpha(light * (0.86 + flicker * 0.14));
    }
    for (const [index, fog] of this.mist.entries()) {
      fog.setVisible(quality === 'Alta').setTint(color).setAlpha(haze)
        .setPosition(Math.round(wrap(index * 166 + t * 6, 680)) - 85, 95 + index * 40);
    }
    this.vignette.setVisible(quality !== 'Baixa');
  }
}
