import type Phaser from 'phaser';

const textura = 'boneco-treino';
const impacto = 'boneco-treino-impacto';

export function prepararBonecoTreino(sprite: Phaser.GameObjects.Sprite): void {
  const { anims } = sprite.scene;
  if (!anims.exists(impacto)) {
    anims.create({
      key: impacto,
      frames: anims.generateFrameNumbers(textura, { frames: [2, 3, 6, 7, 10, 11, 14, 15, 16, 0] }),
      frameRate: 24
    });
  }
  sprite.setInteractive({ useHandCursor: true });
}

export function reagirAoGolpe(sprite: Phaser.GameObjects.Sprite): void {
  sprite.play(impacto);
}
