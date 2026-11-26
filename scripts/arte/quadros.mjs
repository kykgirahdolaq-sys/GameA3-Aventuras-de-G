// Utilitários comuns de quadros de personagem andando (usados por folha.mjs e alarme-quadros.mjs).
import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';

const raiz = new URL('../../', import.meta.url);
export const direcoes = ['baixo', 'esquerda', 'direita', 'cima']; // ordem de src/entities/warrior.ts
export const quadrosPorDirecao = (textura) => (textura.startsWith('cavaleiro') ? 6 : 4);

export async function texturasAndando() {
  const texturas = JSON.parse(await readFile(new URL('src/config/texturas.json', raiz), 'utf8'));
  const mundo = await readFile(new URL('src/config/world.ts', raiz), 'utf8');
  const bloco = mundo.slice(mundo.indexOf('export const enemies'));
  const monstros = [...bloco.matchAll(/^\s+'?([\w-]+)'?:\s*\{\s*name:/gm)].map(m => m[1])
    .filter(id => id !== 'dragao' && id !== 'velak' && texturas[id]); // mesma regra de registerAnimations
  return ['cavaleiro', 'cavaleiro-sem-arma', ...monstros].map(nome => ({ nome, arquivo: texturas[nome][0], tam: texturas[nome][1] }));
}

export async function lerTextura({ arquivo, tam }, nome) {
  const png = PNG.sync.read(await readFile(new URL(`public/assets/arte/${arquivo}`, raiz)));
  const n = quadrosPorDirecao(nome);
  const quadros = [];
  for (let d = 0; d < 4; d++) {
    quadros.push([]);
    for (let q = 0; q < n; q++) {
      const i = d * n + q;
      const x0 = (i * tam) % png.width, y0 = Math.floor((i * tam) / png.width) * tam;
      const pixels = new Uint8Array(tam * tam * 4);
      for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
        const o = ((y0 + y) * png.width + x0 + x) * 4;
        pixels.set(png.data.subarray(o, o + 4), (y * tam + x) * 4);
      }
      quadros[d].push(pixels);
    }
  }
  return { quadros, tam };
}

export function medidas(pixels, tam) {
  let minX = tam, maxX = -1, minY = tam, maxY = -1;
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    if (pixels[(y * tam + x) * 4 + 3] > 40) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  return maxX < 0 ? { w: 0, h: 0, pes: 0 } : { w: maxX - minX + 1, h: maxY - minY + 1, pes: maxY };
}
