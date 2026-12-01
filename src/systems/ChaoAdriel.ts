import type Phaser from 'phaser';

const oeste = 'adriel-chao-oeste';
const leste = 'adriel-chao-leste';
const agua = 'adriel-lago-anim';
const brilho = 'adriel-lago-brilho';
const profundidade = -90;

export function carregarChaoAdriel(load: Phaser.Loader.LoaderPlugin): void {
  load.image(oeste, `arte/${oeste}.png`);
  load.image(leste, `arte/${leste}.png`);
  load.spritesheet(agua, `arte/${agua}.png`, { frameWidth: 160, frameHeight: 160 });
}

export function desenharChaoAdriel(scene: Phaser.Scene, chao: Phaser.Tilemaps.TilemapLayer): void {
  chao.setVisible(false);
  const metade = scene.textures.getFrame(oeste).width;
  scene.add.image(0, 0, oeste).setOrigin(0).setDepth(profundidade);
  scene.add.image(metade, 0, leste).setOrigin(0).setDepth(profundidade);
  if (!scene.anims.exists(brilho)) {
    scene.anims.create({
      key: brilho,
      frames: scene.anims.generateFrameNumbers(agua, { start: 0, end: 3 }),
      frameRate: 5,
      repeat: -1
    });
  }
  scene.add.sprite(12 * 32, 10 * 32, agua).setOrigin(0).setDepth(profundidade + 1).play(brilho);
}
