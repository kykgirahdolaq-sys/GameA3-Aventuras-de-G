import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PNG } from 'pngjs';
import { assets, mapas } from './mapas.mjs';
import { cores } from './paleta.mjs';
import { verificarMapas } from './verificar-mapas.mjs';

const texturas = JSON.parse(readFileSync(new URL('../../src/config/texturas.json', import.meta.url), 'utf8'));
const paleta = new Set(cores.map(hex => parseInt(hex, 16)));
const anatomia = /^(cavaleiro(?:-sem-arma)?|rato|lobo|goblin|esqueleto|orc|troll|troll-chefe|ferreiro|guarda)$/;
const erros = [];

function lerPng(url, paletaPropria = false) {
  const bytes = readFileSync(url);
  assert.equal(bytes[25], 3, `PNG não indexado: ${url.pathname}`);
  const png = PNG.sync.read(bytes);
  for (let i = 0; i < png.data.length; i += 4) {
    const [r, g, b, a] = png.data.subarray(i, i + 4);
    if (a !== 0 && (a !== 255 || (!paletaPropria && !paleta.has(r << 16 | g << 8 | b)))) {
      erros.push(`Fora da paleta ou alfa parcial em ${url.pathname}, pixel ${i / 4}`);
      break;
    }
  }
  return png;
}

for (const [key, [arquivo, largura, altura]] of Object.entries(texturas)) {
  const png = lerPng(new URL(`arte/${arquivo}`, assets));
  if (!largura || !altura) continue;
  assert.equal(png.width % largura + png.height % altura, 0, `Frames desalinhados: ${arquivo}`);
  if (!anatomia.test(key)) continue;
  const passos = key.startsWith('cavaleiro') ? 6 : 4;
  const pes = [];
  const opaco = (x, y) => png.data[(y * png.width + x) * 4 + 3] === 255;
  for (let inicio = 0; inicio < png.width; inicio += largura) {
    let pe = -1;
    for (let y = 0; y < altura; y++) {
      for (let x = inicio; x < inicio + largura; x++) {
        if (!opaco(x, y)) continue;
        const vizinho = [-1, 0, 1].some(dy => y + dy >= 0 && y + dy < altura &&
          [-1, 0, 1].some(dx => (dx || dy) && x + dx >= inicio && x + dx < inicio + largura && opaco(x + dx, y + dy)));
        if (!vizinho) erros.push(`Pixel solto em ${arquivo}, frame ${pes.length} (${x - inicio}, ${y})`);
        pe = y;
      }
    }
    if (pe < 0) erros.push(`Frame vazio em ${arquivo}, frame ${pes.length}`);
    pes.push(pe);
  }
  for (let i = 0; i < pes.length; i += passos) {
    const direcao = pes.slice(i, i + passos);
    if (Math.max(...direcao) - Math.min(...direcao) > 12) erros.push(`Pé deslocado em ${arquivo}, frames ${i}–${i + passos - 1}`);
  }
}

for (const nome of readdirSync(new URL('atlas/', assets)).filter(nome => nome.endsWith('.png'))) {
  lerPng(new URL(`atlas/${nome}`, assets));
}
lerPng(new URL('tiles/cenarios.png', assets));
lerPng(new URL('tiles/adriel.png', assets), true);
for (const regiao of mapas) {
  if (regiao !== 'cidade') lerPng(new URL(`arte/${regiao}.png`, assets));
  lerPng(new URL(`arte/${regiao}-mini.png`, assets), regiao === 'cidade');
}
verificarMapas();
if (erros.length) throw new Error(erros.join('\n'));
console.log('Paleta, alfa, dimensões, pés das animações, estruturas Tiled e colisões verificados.');
