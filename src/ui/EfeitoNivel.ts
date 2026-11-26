import type Phaser from 'phaser';
import { atributos } from '../config/atributos';
import { aoSubirDeNivel } from '../systems/stats';
import type { GameScene } from '../scenes/GameScene';

/** Som, anel dourado e textos "NÍVEL N!" / "+3 pontos" quando o herói sobe de nível. */
export function ligarEfeitoNivel(scene: GameScene): void {
  const parar = aoSubirDeNivel(({ nivel }) => {
    const alvo = scene.world.player;
    scene.sceneAudio.playSound('item');
    scene.sceneVisuals.float(alvo, `NÍVEL ${nivel}!`, 0xffe28a);
    scene.time.delayedCall(350, () => scene.sceneVisuals.float(alvo, `+${atributos.pontosPorNivel} pontos`, 0x8fd06a));
    anel(scene, alvo);
  });
  scene.events.once('shutdown', parar);
}

function anel(scene: Phaser.Scene, alvo: Phaser.GameObjects.Sprite): void {
  const cx = alvo.x + alvo.displayWidth / 2;
  const cy = alvo.y + alvo.displayHeight / 2;
  const a = scene.add.ellipse(cx, cy + 6, 10, 5).setStrokeStyle(1, 0xffe28a).setDepth(alvo.depth + 1);
  scene.tweens.add({ targets: a, scaleX: 4, scaleY: 4, alpha: 0, duration: 600, onComplete: () => a.destroy() });
  for (let i = 0; i < 10; i++) {
    const f = scene.add.rectangle(cx + (i - 5) * 3, cy + 6, 2, 2, 0xffe28a).setDepth(alvo.depth + 2);
    scene.tweens.add({ targets: f, y: f.y - 18 - (i % 3) * 6, alpha: 0, delay: i * 30, duration: 560, onComplete: () => f.destroy() });
  }
}
