import type Phaser from 'phaser';
import { tileSize } from '../config/movimento';
import dados from '../config/vilaAdriel.json';

const atoresDaVila: Record<string, number[]> = dados.atores;
const folhas: Record<string, number[]> = dados.folhas;

export function carregarVilaAdriel(scene: Phaser.Scene): void {
  for (const nome of Object.keys(dados.pecas)) scene.load.image(`adriel-${nome}`, `pacotes/adriel/${nome}.png`);
  for (const [nome, [frameWidth, frameHeight]] of Object.entries(folhas)) {
    scene.load.spritesheet(nome, `pacotes/adriel/${nome}.png`, { frameWidth, frameHeight });
  }
}

const contornos: Partial<Record<string, string>> = dados.contornos;

function texturaDaPeca(scene: Phaser.Scene, nome: string): string {
  const original = `adriel-${nome}`;
  const chave = `${original}-recorte`;
  if (scene.textures.exists(chave)) return chave;

  const fonte = scene.textures.get(original).getSourceImage() as HTMLImageElement;
  const largura = fonte.width;
  const altura = fonte.height;
  const recorte = scene.textures.createCanvas(chave, largura, altura)!;
  const ctx = recorte.context;
  const contorno = contornos[nome];
  if (contorno) ctx.clip(new Path2D(contorno));
  ctx.drawImage(fonte, 0, 0);

  if (nome === 'treino') {
    // O fundo cinza-claro entre os objetos está opaco no PNG da área de treino.
    const pixels = ctx.getImageData(0, 0, largura, altura);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const r = pixels.data[i], g = pixels.data[i + 1], b = pixels.data[i + 2];
      const claro = Math.max(r, g, b), escuro = Math.min(r, g, b);
      if (escuro >= 135 && claro - escuro <= 12) pixels.data[i + 3] = 0;
    }
    ctx.putImageData(pixels, 0, 0);
  }
  recorte.refresh();
  return chave;
}

export function desenharVilaAdriel(scene: Phaser.Scene): void {
  for (const [nome, [x, y, base]] of Object.entries(dados.pecas)) {
    scene.add.image(x, y, texturaDaPeca(scene, nome))
      .setOrigin(0).setScale(dados.escalaPecas).setDepth(profundidadeAdriel(base));
  }
}

/** Mantém os atores e os cenários abaixo das placas e efeitos com profundidade fixa. */
export const profundidadeAdriel = (y: number): number => y / 8;

/** Folhas animadas da vila (NPCs e boneco de treino): o andar não deve trocar o quadro delas. */
export const folhaDaVila = (textura: string): boolean => textura in folhas;

export function texturaNpcAdriel(id: string): string | undefined {
  return id !== 'boneco-treino' && folhas[id] ? id : undefined;
}

export function animarNpcAdriel(sprite: Phaser.GameObjects.Sprite, textura: string): void {
  const key = `${textura}-vila`;
  const { anims } = sprite.scene;
  if (!anims.exists(key)) {
    anims.create({ key, frames: anims.generateFrameNumbers(textura, { start: 0, end: folhas[textura][2] - 1 }), frameRate: 6, repeat: -1 });
  }
  sprite.play(key);
}

/**
 * A grade ancora o sprite no fundo da célula. Recoloca esse ponto nos pés da referência.
 * As folhas da vila já vêm recortadas até os pés; o Bram usa a arte original do jogo, com 14 px de sobra embaixo.
 */
export function ancoraAdriel(id: string): { offsetX: number; offsetY: number } {
  const ponto = atoresDaVila[id];
  if (!ponto) return { offsetX: 0, offsetY: 1 };
  const [x, y] = ponto;
  return {
    offsetX: x % tileSize - tileSize / 2,
    offsetY: y % tileSize - tileSize + (id === 'ferreiro' ? 14 : 0)
  };
}
