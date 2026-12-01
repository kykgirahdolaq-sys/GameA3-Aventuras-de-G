import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [heroi, espada] = process.argv.slice(2);
assert.ok(heroi && espada, 'Informe a pasta Idle do herói e a pasta rotations da espada.');
const destino = new URL('../../public/assets/arte/', import.meta.url);
const direcoes = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
// Pontos do punho marcados nos PNGs originais: posição parada, seguida pelos oito quadros da corrida.
const mao = [
  [[17,45],[27,46],[32,42],[28,46],[28,46],[27,47],[28,46],[31,43],[28,44]],
  [[21,42],[38,51],[24,41],[29,42],[37,48],[39,49],[28,42],[30,43],[37,48]],
  [[27,43],[37,46],[35,44],[32,49],[29,44],[32,46],[35,44],[33,49],[32,46]],
  [[35,45],[32,39],[34,40],[29,40],[23,37],[27,35],[30,40],[27,40],[29,40]],
  [[45,41],[58,42],[60,41],[57,41],[63,42],[60,40],[59,42],[57,43],[60,41]],
  [[41,41],[61,39],[61,43],[62,40],[63,35],[63,36],[59,40],[63,40],[62,41]],
  [[34,43],[53,48],[50,47],[53,46],[62,41],[52,46],[49,47],[52,44],[59,44]],
  [[45,42],[65,42],[64,41],[65,41],[58,47],[53,47],[57,44],[61,42],[57,46]]
];
// Centro do cabo, abaixo da guarda, na folha direcional fornecida.
const punhos = [[30,42],[30,42],[31,45],[31,43],[31,42],[31,42],[31,45],[31,42]];
const lado = 64;

async function ler(pasta, nome) {
  const data = await readFile(join(pasta, nome));
  const raw = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = raw.info;
  let left = width, right = 0, top = height, bottom = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!raw.data[(y * width + x) * 4 + 3]) continue;
    left = Math.min(left, x); right = Math.max(right, x + 1);
    top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  assert.ok(right > left && bottom > top, nome);
  return { ...raw, left, right, top, bottom };
}

function colocar(sheet, width, image, part, row, offsetX, offsetY) {
  const { width: sourceWidth } = image.info;
  for (let y = image.top; y < image.bottom; y++) for (let x = image.left; x < image.right; x++) {
    const dx = x - offsetX, dy = y - offsetY;
    const src = (y * sourceWidth + x) * 4;
    if (!image.data[src + 3]) continue;
    assert.ok(dx >= 0 && dy >= 0 && dx < lado && dy < lado, 'O recorte cortaria um pixel visível.');
    image.data.copy(sheet, ((row * lado + dy) * width + part * lado + dx) * 4, src, src + 4);
  }
}

const corpo = Buffer.alloc(9 * 8 * lado * lado * 4);
const lamina = Buffer.alloc(8 * lado * lado * 4);
const ancoras = [];
for (const [d, direcao] of direcoes.entries()) {
  const parado = await ler(join(heroi, 'rotations'), `${direcao}.png`);
  const corrida = await Promise.all(Array.from({ length: 8 }, (_, i) =>
    ler(join(heroi, 'animations', 'Full_Sprint', direcao), `frame_${String(i).padStart(3, '0')}.png`)));
  const xMin = Math.min(...corrida.map(frame => frame.left));
  const xMax = Math.max(...corrida.map(frame => frame.right));
  const dx = Math.max(xMax - lado, Math.min(xMin, Math.floor(corrida[0].info.width / 2) - lado / 2));
  const dy = Math.max(...corrida.map(frame => frame.bottom)) - 63;
  colocar(corpo, lado * 9, parado, 0, d, 0, 0);
  ancoras.push([mao[d][0], ...mao[d].slice(1).map(([x,y]) => [x-dx,y-dy])]);
  for (const [i, frame] of corrida.entries()) colocar(corpo, lado * 9, frame, i + 1, d, dx, dy);
  colocar(lamina, lado * 8, await ler(espada, `${direcao}.png`), d, 0, 0, 0);
}
await sharp(corpo, { raw: { width: 9 * lado, height: 8 * lado, channels: 4 } })
  .png().toFile(fileURLToPath(new URL('pacotes/cavaleiro-gareth.png', destino)));
await sharp(lamina, { raw: { width: 8 * lado, height: lado, channels: 4 } })
  .png().toFile(fileURLToPath(new URL('equipamento/espada-gareth.png', destino)));
await writeFile(new URL('../../src/config/gareth-mao.json', import.meta.url),
  JSON.stringify({ maos: ancoras, punhos }, null, 2) + '\n');
