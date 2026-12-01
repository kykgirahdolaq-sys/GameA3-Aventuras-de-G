import type Phaser from 'phaser';
import { Direction } from 'grid-engine';
import { garethParado } from '../config/gareth';
import { weaponArt } from '../config/weaponArt';

// Poses da folha do Gareth, reutilizadas na preparação, no corte e na recuperação.
const quadros = [0, 1, 4, 5, 7, 0, 0];
const angulos: Partial<Record<Direction, number[]>> = {
  [Direction.LEFT]: [12, 48, -74, -96, -50, -19, 0],
  [Direction.RIGHT]: [-12, -48, 74, 96, 50, 19, 0],
  [Direction.UP]: [-18, -82, 12, 35, 27, 12, 0],
  [Direction.DOWN]: [-20, -54, 115, 143, 64, 24, 0]
};
const balanco = [0, -8, -16, -8, 0, 8, 16, 8, 0];

export function anguloCorrida(direcao: number, quadro: number): number {
  const lado = direcao >= 1 && direcao <= 3 ? -1 : 1;
  return balanco[quadro] * lado;
}

export function poseGolpe(direction: Direction, phase: number, elapsed: number) {
  const [, , impacto, recuperar, fim] = weaponArt.espada.tempos;
  const quadro = phase < 2 ? phase :
    phase === 2 ? elapsed < (impacto + recuperar) / 2 ? 2 : 3 :
    elapsed < recuperar + (fim - recuperar) * 0.35 ? 4 :
    elapsed < recuperar + (fim - recuperar) * 0.66 ? 5 : 6;
  return {
    frame: garethParado(direction) + quadros[quadro],
    angulo: (angulos[direction] ?? angulos[Direction.DOWN]!)[quadro]
  };
}

const lado = 96;
export const centroGolpe = lado / 2;

/** Prepara uma pose de pixel art na escala original, girada em torno do cabo. */
export function texturaDoGolpe(scene: Phaser.Scene, origem: string, quadro: number,
  punhoX: number, punhoY: number, angulo: number): string {
  const key = `${origem}-pose-${quadro}-${angulo}`;
  if (scene.textures.exists(key)) return key;
  const frame = scene.textures.getFrame(origem, quadro);
  const textura = scene.textures.createCanvas(key, lado, lado)!;
  const ctx = textura.context;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(centroGolpe, centroGolpe);
  ctx.rotate(angulo * Math.PI / 180);
  ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
    -punhoX, -punhoY, frame.cutWidth, frame.cutHeight);
  textura.refresh();
  return key;
}
