// API: `ArenaExitPortal.show(scene, x, y)` desenha o portal de volta em `saida` (px do centro) e devolve o objeto; chame depois da vitória (arenaWiring).
import Phaser from 'phaser';

const depth = 12;

/** Portal de volta à Vila: anel pulsante igual ao da praça, em tom de vitória, com o texto "VOLTAR". */
export const ArenaExitPortal = {
  show(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
    const glow = scene.add.ellipse(0, 0, 40, 20, 0x91d5c1, 0.22).setStrokeStyle(1, 0xdff5ee);
    const ring = scene.add.ellipse(0, 0, 27, 13, 0x91d5c1, 0.4).setStrokeStyle(1, 0xdff5ee);
    const label = scene.add.bitmapText(0, 12, 'pixel-8', 'VOLTAR', 8).setOrigin(0.5, 0).setTint(0xf3e5c3);
    const portal = scene.add.container(x, y, [glow, ring, label]).setDepth(depth);
    scene.tweens.add({ targets: [glow, ring], scaleX: 1.16, scaleY: 1.16, alpha: 0.55, duration: 900, ease: 'Sine.InOut', yoyo: true, repeat: -1 });
    portal.once(Phaser.GameObjects.Events.DESTROY, () => scene.tweens.killTweensOf([glow, ring]));
    return portal;
  }
};
