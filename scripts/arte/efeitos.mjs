import { gravarIndexado } from './paleta.mjs';
import { assets } from './mapas.mjs';

async function criar(nome, w, h, pixel) {
  const bytes = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const cor = pixel(x, y);
    if (cor) bytes.set([...cor, 255], (y * w + x) * 4);
  }
  await gravarIndexado(new URL(`arte/${nome}.png`, assets), bytes, w, h);
}

const claridade = [220, 230, 233];
const sombra = [21, 27, 43];
await criar('luz', 96, 96, (x, y) => {
  const raio = Math.hypot(x - 47.5, y - 47.5);
  if (raio < 15 || raio < 30 && (x + y) % 2 === 0 || raio < 46 && x % 3 === 0 && y % 3 === 0) return claridade;
});
await criar('sombra', 32, 12, (x, y) => {
  const raio = ((x - 15.5) / 15) ** 2 + ((y - 5.5) / 5) ** 2;
  if (raio < 0.66 || raio < 1 && (x + y) % 2 === 0) return sombra;
});
await criar('vinheta', 480, 270, (x, y) => {
  const borda = Math.min(x, y, 479 - x, 269 - y);
  if (borda < 4 || borda < 11 && (x + y) % 2 === 0 || borda < 24 && x % 3 === 0 && y % 3 === 0) return sombra;
});
await criar('moldura', 24, 24, (x, y) => {
  const borda = Math.min(x, y, 23 - x, 23 - y);
  if (borda < 2 && (x + y < 3 || x + (23 - y) < 3 || 23 - x + y < 3 || 46 - x - y < 3)) return;
  if (borda === 0) return [37, 25, 35];
  if (borda < 2 && (x < 2 || y < 2)) return [220, 167, 107];
  if (borda < 3) return [117, 66, 54];
  if (borda < 4) return [81, 56, 43];
  return [41, 30, 33];
});
