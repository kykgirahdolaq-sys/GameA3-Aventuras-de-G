import type Phaser from 'phaser';

export function pixelFrame(scene: Phaser.Scene, x: number, y: number, w: number, h: number): Phaser.GameObjects.NineSlice {
  return scene.add.nineslice(x, y, 'arte-moldura', undefined, w, h, 5, 5, 5, 5).setOrigin(0);
}
