import { ehArmaDeChefe } from '../config/arenas';
import type Phaser from 'phaser';
import type { Item, SwordAura } from '../config/items';
import { garethDirecoes, garethEspada } from '../config/gareth';
import { nivelForjado, niveisForja } from '../config/forja';

/**
 * Aura animada das espadas lendárias, em pixel art.
 *
 * Os quadros nascem da silhueta de cada pose já desenhada na folha de mão (`mao-<id>`):
 * para cada pixel em volta da lâmina calculamos a distância até ela (esticada para cima,
 * para as chamas subirem), somamos um ruído que corre com o tempo e cortamos em faixas
 * de cor da paleta. Nada de blur ou brilho de shader: cada quadro é pixel inteiro.
 */
export const auraFrameCount = 8;
const poses = 40;
const columns = 20;

interface Style {
  /** Faixas de fora para dentro. */
  ramp: number[];
  spark: number[];
  reach: number;
  up: number;
  down: number;
  speed: number;
  wobble: number;
  sparks: number;
  rise: number;
  /** Duração de cada quadro em ms. */
  frameMs: number;
}

const styles: Record<SwordAura, Style> = {
  fogo: {
    ramp: [0x632633, 0xaa3935, 0xeb6940, 0xffad57, 0xffe28a],
    spark: [0xffe28a, 0xf7e3bc, 0xffad57],
    reach: 2.7, up: 0.5, down: 1.8, speed: 1.6, wobble: 0.95, sparks: 4, rise: 2.2, frameMs: 80
  },
  sombras: {
    ramp: [0x15132c, 0x292552, 0x423b77, 0x6257a9],
    spark: [0xd8c7ff, 0x9588e2, 0x6257a9],
    reach: 2.4, up: 0.7, down: 1.2, speed: 0.9, wobble: 1.05, sparks: 3, rise: 1.1, frameMs: 120
  }
};

const forja: Style = {
  ramp: [0x283b64, 0x5068ab, 0x87bbef, 0xd8ebff, 0xffe6af],
  spark: [0x87bbef, 0xd8ebff, 0xffe6af],
  reach: 1.2, up: 0.8, down: 1.3, speed: 1.1, wobble: 0.65, sparks: 1, rise: 1.4, frameMs: 90
};

const hash = (x: number, y: number, seed: number) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Ruído de valor suave (interpolação bilinear em grade de 3 px). */
function noise(x: number, y: number, seed: number): number {
  const gx = x / 3, gy = y / 3;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/**
 * Desenha os `auraFrameCount` quadros de aura de uma silhueta em `out`.
 * `alpha` é o canal alfa da silhueta (w×h); cada quadro sai em (ox + k*w, oy).
 */
function paintAura(alpha: Uint8ClampedArray, w: number, h: number, style: Style, out: ImageData,
  ox: number, oy: number, seed: number, boost: number, reachScale: number): void {
  const solid: number[] = [];
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (alpha[y * w + x] < 128) continue;
    solid.push(x, y);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  if (!solid.length) return;
  const reach = style.reach * reachScale + boost;
  const pad = Math.ceil(reach / style.up) + 2;
  const x0 = Math.max(0, minX - pad), x1 = Math.min(w - 1, maxX + pad);
  const y0 = Math.max(0, minY - pad), y1 = Math.min(h - 1, maxY + pad);
  // Distância anisotrópica: as labaredas alcançam mais para cima do que para baixo.
  const field = new Float32Array(w * h).fill(Infinity);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (alpha[y * w + x] >= 128) continue;
    let best = Infinity;
    for (let i = 0; i < solid.length; i += 2) {
      const dx = x - solid[i], dy = y - solid[i + 1];
      const sy = dy < 0 ? style.up : style.down;
      const dist = dx * dx + dy * dy * sy * sy;
      if (dist < best) best = dist;
    }
    field[y * w + x] = Math.sqrt(best);
  }
  const put = (x: number, y: number, color: number, k: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h || alpha[y * w + x] >= 128) return;
    const i = ((oy + y) * out.width + ox + k * w + x) * 4;
    out.data[i] = color >> 16; out.data[i + 1] = color >> 8 & 255; out.data[i + 2] = color & 255; out.data[i + 3] = 255;
  };
  const bands = style.ramp.length;
  for (let k = 0; k < auraFrameCount; k++) {
    const t = k / auraFrameCount;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = field[y * w + x];
      if (!Number.isFinite(d) || d > reach + 1.5) continue;
      // Dois ruídos que correm para cima, misturados para o ciclo fechar sem salto.
      const step = style.speed * 3 * auraFrameCount;
      const flicker = noise(x, y + t * step, seed) * (1 - t) + noise(x, y + (t - 1) * step, seed) * t;
      const heat = 1 - d / reach + (flicker - 0.5) * style.wobble * 2 + boost * 0.12;
      // Abaixo do corte o pixel fica vazio: é isso que abre as falhas que fazem a aura tremular.
      if (heat <= 0.34) continue;
      const band = Math.min(bands - 1, Math.floor((heat - 0.34) / 0.66 * bands));
      put(x, y, style.ramp[band], k);
    }
    // Fagulhas (fogo) ou fiapos de sombra que se soltam da lâmina e sobem.
    for (let s = 0; s < style.sparks + (boost ? 2 : 0); s++) {
      const pick = Math.floor(hash(s, seed, 77) * (solid.length / 2)) * 2;
      const life = (t + hash(s, seed, 91)) % 1;
      const sx = solid[pick] + Math.round(Math.sin((life + s) * Math.PI * 2) * 1.2);
      const sy = solid[pick + 1] - 2 - Math.round(life * style.rise * auraFrameCount * 0.6);
      const color = style.spark[Math.min(style.spark.length - 1, Math.floor(life * style.spark.length))];
      put(sx, sy, color, k);
      if (life < 0.35) put(sx, sy + 1, style.spark[style.spark.length - 1], k);
    }
  }
}

function readCanvas(scene: Phaser.Scene, key: string): CanvasRenderingContext2D {
  const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
  return source.getContext('2d', { willReadFrequently: true })!;
}

/** Reutiliza a aura de silhueta e gera cada faixa só quando é equipada pela primeira vez. */
export function auraDaForja(scene: Phaser.Scene, nivel: number | undefined, direcao: number, impacto: boolean) {
  const faixa = niveisForja[nivelForjado(nivel) - 1].aura;
  const pulso = faixa === 5 && impacto ? 1.3 : 0;
  const key = `aura-forja-${faixa}${pulso ? '-impacto' : ''}`;
  if (!scene.textures.exists(key)) {
    const hand = readCanvas(scene, garethEspada);
    const sheet = document.createElement('canvas');
    sheet.width = auraFrameCount * 64;
    sheet.height = garethDirecoes.length * 64;
    const out = new ImageData(sheet.width, sheet.height);
    const style = { ...forja, reach: forja.reach + (faixa - 1) * 0.7, sparks: faixa * 2 - 1 };
    for (let d = 0; d < garethDirecoes.length; d++) {
      const pixels = hand.getImageData(d * 64, 0, 64, 64).data;
      const alpha = Uint8ClampedArray.from({ length: 64 * 64 }, (_, i) => pixels[i * 4 + 3]);
      paintAura(alpha, 64, 64, style, out, 0, d * 64, 41 + d, pulso, 1);
    }
    sheet.getContext('2d')!.putImageData(out, 0, 0);
    const texture = scene.textures.addCanvas(key, sheet)!;
    scene.textures.addSpriteSheet('', texture, { frameWidth: 64, frameHeight: 64 });
  }
  return { key, frame: direcao * auraFrameCount + Math.floor(scene.time.now / forja.frameMs) % auraFrameCount };
}

/** Gera `aura-<id>` (40 poses × 8 quadros de 64×64) e `icone-<id>` (8 quadros de 16×16). */
export function createSwordAuras(scene: Phaser.Scene, swords: Item[]): void {
  for (const item of swords) {
    if (!item.aura) continue;
    const style = styles[item.aura];
    const seed = item.aura === 'fogo' ? 31 : 57;
    const hand = readCanvas(scene, `mao-${item.id}`);
    const sheet = document.createElement('canvas');
    sheet.width = columns * 64;
    sheet.height = Math.ceil(poses * auraFrameCount / columns) * 64;
    const out = new ImageData(sheet.width, sheet.height);
    for (let pose = 0; pose < poses; pose++) {
      const d = Math.floor(pose / 10), f = pose % 10;
      const pixels = hand.getImageData(f * 64, d * 64, 64, 64).data;
      const alpha = new Uint8ClampedArray(64 * 64);
      for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
      // Os 8 quadros de uma pose ficam lado a lado; o impacto do golpe (fase 2) pulsa mais forte.
      const first = pose * auraFrameCount;
      const ox = (first % columns) * 64, oy = Math.floor(first / columns) * 64;
      paintAura(alpha, 64, 64, style, out, ox, oy, seed + pose, f === 8 ? 1.6 : f === 9 ? 0.7 : 0, 1);
    }
    sheet.getContext('2d')!.putImageData(out, 0, 0);
    const texture = scene.textures.addCanvas(`aura-${item.id}`, sheet)!;
    scene.textures.addSpriteSheet('', texture, { frameWidth: 64, frameHeight: 64 });

    // Ícone: a aura fica atrás e a espada é redesenhada por cima em cada quadro.
    const frame = scene.textures.getFrame('items', item.icone);
    const icons = readCanvas(scene, 'items');
    const iconPixels = icons.getImageData(frame.cutX, frame.cutY, 16, 16);
    const alpha = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) alpha[i] = iconPixels.data[i * 4 + 3];
    const strip = document.createElement('canvas');
    strip.width = 16 * auraFrameCount;
    strip.height = 16;
    const iconOut = new ImageData(strip.width, 16);
    paintAura(alpha, 16, 16, style, iconOut, 0, 0, seed, 0, 0.6);
    for (let k = 0; k < auraFrameCount; k++) for (let i = 0; i < 256; i++) {
      if (alpha[i] < 128) continue;
      const o = ((Math.floor(i / 16)) * strip.width + k * 16 + i % 16) * 4;
      iconOut.data.set(iconPixels.data.subarray(i * 4, i * 4 + 4), o);
    }
    strip.getContext('2d')!.putImageData(iconOut, 0, 0);
    const iconTexture = scene.textures.addCanvas(`icone-${item.id}`, strip)!;
    scene.textures.addSpriteSheet('', iconTexture, { frameWidth: 16, frameHeight: 16 });
  }
}

const auraOf = (item?: Item) => item?.aura;

/** Quadro da animação da aura para o instante `time` (ms). */
export function auraFrame(aura: SwordAura, time: number): number {
  return Math.floor(time / styles[aura].frameMs) % auraFrameCount;
}

/** Ícones de item ativos que precisam trocar de quadro com o tempo. */
const animatedIcons = new Set<Phaser.GameObjects.Image>();

/**
 * Mostra o ícone de `item` em `image`. Espadas com aura usam a tira animada
 * e passam a ser atualizadas por `tickItemIcons`.
 */
export function showItemIcon(image: Phaser.GameObjects.Image, item?: Item): Phaser.GameObjects.Image {
  if (ehArmaDeChefe(item?.id)) {
    animatedIcons.delete(image);
    return image.setData('aura', undefined).setTexture(`reliquia-icone-${item.id}`);
  }
  const aura = auraOf(item);
  if (item && aura) {
    image.setTexture(`icone-${item.id}`, auraFrame(aura, image.scene.time.now)).setData('aura', aura);
    if (!animatedIcons.has(image)) {
      animatedIcons.add(image);
      image.once('destroy', () => animatedIcons.delete(image));
    }
  } else {
    animatedIcons.delete(image);
    image.setData('aura', undefined).setTexture('items', item?.icone ?? 0);
  }
  return image;
}

export function tickItemIcons(time: number): void {
  for (const image of animatedIcons) {
    const aura = image.getData('aura') as SwordAura | undefined;
    if (aura && image.active) image.setFrame(auraFrame(aura, time));
  }
}
