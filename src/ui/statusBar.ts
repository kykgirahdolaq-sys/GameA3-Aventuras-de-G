import type Phaser from 'phaser';
import LineProgress from 'phaser3-rex-plugins/plugins/lineprogress.js';

export function createStatusBar(scene: Phaser.Scene, x: number, y: number, color: number, width = 52): LineProgress {
  const bar = new LineProgress(scene, {
    x, y, width, height: 5, trackColor: 0x35453c, barColor: color, valuechangeCallback: () => {}
  });
  scene.add.existing(bar);
  return bar;
}
