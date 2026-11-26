import Phaser from 'phaser';
import GridEngine from 'grid-engine';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { GameEventBus } from './systems/GameEventBus';
import './style.css';

const width = 480;
const height = 270;
const parent = document.getElementById('game')!;
const eventBus = new GameEventBus();

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent,
  width,
  height,
  backgroundColor: '#17261f',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  plugins: { scene: [{ key: 'gridEngine', plugin: GridEngine, mapping: 'gridEngine' }] },
  scene: [BootScene, GameScene, UIScene]
});
game.registry.set('gameEventBus', eventBus);

const ajustar = () => game.scale.refresh();
window.addEventListener('resize', ajustar);
document.addEventListener('fullscreenchange', ajustar);
game.events.once(Phaser.Core.Events.DESTROY, () => {
  window.removeEventListener('resize', ajustar);
  document.removeEventListener('fullscreenchange', ajustar);
});

if (import.meta.env.DEV) {
  void import('./systems/debugVisual').then(({ enableVisualDebug }) => enableVisualDebug(game));
}
