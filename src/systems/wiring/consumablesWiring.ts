import type { GameScene } from '../../scenes/GameScene';
import { consumiveis } from '../../config/consumiveis';
import { Consumables } from '../Consumables';
import { efeitoPocao } from '../../ui/EfeitoPocao';

/** Liga as poções e o veneno à cena: relógio, mensagens, dano do veneno e o laço que o faz correr. */
export function createConsumables(scene: GameScene): Consumables {
  const consumables = new Consumables({
    get progress() { return scene.state.progress; },
    now: () => scene.state.playTime,
    playing: () => scene.state.playing && !scene.state.transitioning,
    say: text => scene.say(text),
    save: () => scene.save(),
    poisonTick: damage => {
      const { state } = scene;
      if (state.devMode || state.flying || state.transitioning || state.progress.vida <= 1) return;
      // O veneno ignora a defesa, mas nunca mata: deixa o herói com 1 de vida.
      state.progress.vida = Math.max(1, state.progress.vida - damage);
      scene.sceneVisuals.float(scene.world.player, `-${damage}`, 0x8fd06a);
    }
  });
  scene.time.addEvent({ delay: 250, loop: true, callback: () => consumables.tick() });
  // Som e efeito visual ao usar: cura em verde, mana em azul, antídoto em amarelo-limão.
  const parar = consumables.aoUsar(uso => {
    scene.sceneAudio.playSound('item');
    efeitoPocao(scene, scene.world.player, uso);
    if (uso.curado > 0) scene.sceneVisuals.float(scene.world.player, `+${uso.curado}`, 0x8fd06a);
    else if (uso.mana > 0) scene.sceneVisuals.float(scene.world.player, `+${uso.mana}`, 0x6d9fc6);
    else if (uso.efeito === 'antidoto') scene.sceneVisuals.float(scene.world.player, 'Curado', 0xe9f58a);
  });
  scene.events.once('shutdown', parar);
  return consumables;
}

/** Golpe de monstro que acerta o herói: pode envenenar, conforme a espécie. */
export function heroiAtingido(consumables: Consumables, species: string, roll = Math.random()): void {
  const chance = consumiveis.venenoDosMonstros[species] ?? 0;
  if (chance > 0 && roll < chance) consumables.envenenar();
}
