import Phaser from 'phaser';
import type { PocaoUsada } from '../systems/Consumables';

/** Cor do efeito de cada tipo de poção: cura em verde, mana em azul, antídoto em amarelo-limão. */
export const corDaPocao: Record<PocaoUsada['efeito'], number> = { vida: 0x8fd06a, mana: 0x6d9fc6, antidoto: 0xe9f58a };

/** Anel que se abre e faíscas que sobem em volta do herói quando ele usa uma poção. */
export function efeitoPocao(scene: Phaser.Scene, alvo: Phaser.GameObjects.Sprite, uso: PocaoUsada): void {
  const cor = corDaPocao[uso.efeito];
  const cx = alvo.x + alvo.displayWidth / 2;
  const cy = alvo.y + alvo.displayHeight / 2;
  const depth = alvo.depth + 1;
  const anel = scene.add.ellipse(cx, cy + 6, 10, 5).setStrokeStyle(1, cor).setDepth(depth);
  scene.tweens.add({ targets: anel, scaleX: 3.2, scaleY: 3.2, alpha: 0, duration: 420, onComplete: () => anel.destroy() });
  for (let i = 0; i < 7; i++) {
    const faisca = scene.add.rectangle(cx + (i - 3) * 3, cy + 6 - (i % 2) * 3, 2, 2, cor).setDepth(depth + 1);
    scene.tweens.add({
      targets: faisca, y: faisca.y - 14 - (i % 3) * 5, alpha: 0, delay: i * 35, duration: 480,
      onComplete: () => faisca.destroy()
    });
  }
}
