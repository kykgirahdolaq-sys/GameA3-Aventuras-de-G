import Phaser from 'phaser';
import { Pane } from 'tweakpane';
import Stats from 'stats.js';
import { visual } from '../config/visual';
import type { GameScene } from '../scenes/GameScene';

export function enableVisualDebug(game: Phaser.Game): void {
  let dispose: (() => void) | undefined;
  const key = (event: KeyboardEvent) => {
    if (event.code !== 'F10' || event.repeat) return;
    const world = game.scene.getScene('Game') as GameScene | undefined;
    if (!world?.devMode || !world.scene.isActive()) return;
    event.preventDefault();
    if (dispose) {
      dispose();
      return;
    }
    const map = world.progress.mapa;
    const config = visual[map];
    const pane = new Pane({ title: `Ajustes · ${world.location}` });
    const stats = new Stats();
    stats.showPanel(0);
    stats.dom.dataset.arteStats = 'true';
    document.body.appendChild(stats.dom);
    pane.addBinding(config, 'light', { label: 'Luz ambiente', min: 0, max: 0.6 });
    pane.addBinding(config, 'radius', { label: 'Raio', min: 48, max: 190, step: 1 });
    pane.addBinding(config, 'lightColor', { label: 'Cor da luz', view: 'color', color: { type: 'int' } });
    pane.addBinding(config, 'density', { label: 'Partículas', min: 0, max: 180, step: 1 });
    pane.addBinding(config, 'color', { label: 'Cor das partículas', view: 'color', color: { type: 'int' } });
    pane.addBinding(config, 'border', { label: 'Cor das bordas' }).on('change', event => {
      document.documentElement.style.setProperty('--cor-borda', event.value);
    });
    pane.addBinding(config, 'haze', { label: 'Neblina', min: 0, max: 0.3 });
    pane.addBinding(config, 'shake', { label: 'Tremor', min: 0, max: 0.012, step: 0.001 });
    const tick = () => { stats.update(); };
    game.events.on(Phaser.Core.Events.POST_RENDER, tick);
    const close = () => {
      game.events.off(Phaser.Core.Events.POST_RENDER, tick);
      world.events.off(Phaser.Scenes.Events.SHUTDOWN, close);
      stats.dom.remove();
      pane.dispose();
      dispose = undefined;
    };
    world.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
    dispose = close;
  };
  window.addEventListener('keydown', key);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    window.removeEventListener('keydown', key);
    dispose?.();
  });
}
