import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { distance, utils } from 'image-q';
import UPNG from 'upng-js';
import { assets, mapas } from './mapas.mjs';

export const rampas = {
  pele: ['3b202d','663341','a15754','da8a6c','ffbe91'],
  metal: ['151b2b','29364c','536a80','91a9b7','dce6e9'],
  couro: ['251923','47262d','754236','a66c48','dca76b'],
  madeira: ['291e21','51382b','80603d','b68c56','ebc779'],
  pedra: ['161827','2a2a3c','454454','686475','aaa0a1'],
  grama: ['131f24','253b2d','416044','67834c','a5ad60'],
  agua: ['122633','224452','336a73','50a0a0','91d5c1'],
  lava: ['321928','632633','aa3935','eb6940','ffad57','ffe28a'],
  osso: ['40323d','675458','968078','cbbaa4','f7e3bc'],
  sonho: ['15132c','292552','423b77','6257a9','9588e2','d8c7ff'],
  ceu: ['141e34','253557','394d78','5878aa','80afd2','b9eff4']
};
export const cores = Object.values(rampas).flat();
const hex = valor => [0, 2, 4].map(inicio => parseInt(valor.slice(inicio, inicio + 2), 16));
const cor = valor => utils.Point.createByRGBA(...hex(valor), 255);
const arquivos = ['pacotes/', 'velak/'];
const nomesFundos = { cidade: 'pacotes/cidade.jpg', ruinas: 'pacotes/ruinas.jpg', cume: 'pacotes/cume.jpg', sonho: 'velak/arena.jpg' };
const remapeamento = {
  cidade: [1.12, 1.16, 1.03], ruinas: [1.04, 1.16, 1.17],
  cume: [1.13, 1.04, 1.02], sonho: [1.05, 1.07, 1.17]
};
const sprites = /^(cavaleiro(?:-sem-arma)?|rato|lobo|goblin|esqueleto|orc|troll|ferreiro|guarda|dragao)\.png$/;

export async function gravarIndexado(destino, data, width, height) {
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  const png = Buffer.from(UPNG.encode([buffer], width, height, 0));
  if (png[25] !== 3) throw new Error(`PNG sem paleta: ${destino}`);
  await writeFile(destino, png);
}

export function quantizar(data, multiplicador, limpar = false) {
  const metric = new distance.EuclideanBT709();
  const mestre = new utils.Palette();
  for (const valor of cores) mestre.add(cor(valor));
  const soltos = limpar ? Buffer.from(data) : data;
  const cache = new Map();
  return (largura, altura) => {
    for (let y = 0; y < altura; y++) {
      for (let x = 0; x < largura; x++) {
        const i = (y * largura + x) * 4;
        const frameX = x % (largura === 1280 ? 160 : 64);
        const vizinho = !limpar || [-1, 0, 1].some(dy => y + dy >= 0 && y + dy < altura &&
          [-1, 0, 1].some(dx => (dx || dy) && frameX + dx >= 0 && frameX + dx < (largura === 1280 ? 160 : 64) &&
            soltos[((y + dy) * largura + x + dx) * 4 + 3] >= 128));
        if (data[i + 3] < 128 || !vizinho) {
          data.fill(0, i, i + 4);
          continue;
        }
        const rgb = [0, 1, 2].map(channel => Math.min(255, Math.round(data[i + channel] * (multiplicador?.[channel] ?? 1))));
        const chave = rgb[0] << 16 | rgb[1] << 8 | rgb[2];
        let nova = cache.get(chave);
        if (!nova) {
          nova = mestre.getNearestColor(metric, utils.Point.createByRGBA(...rgb, 255));
          cache.set(chave, nova);
        }
        data.set([nova.r, nova.g, nova.b, 255], i);
      }
    }
  };
}

async function converter(origem, destino, multiplicador, limpar = false, tamanho) {
  const imagem = sharp(await readFile(origem)).ensureAlpha();
  if (tamanho) imagem.resize(...tamanho, { kernel: 'nearest', fit: 'fill' });
  const { data, info } = await imagem.raw().toBuffer({ resolveWithObject: true });
  quantizar(data, multiplicador, limpar)(info.width, info.height);
  await gravarIndexado(destino, data, info.width, info.height);
}

export async function gerarPaleta() {
  const gpl = 'GIMP Palette\nName: Aventuras de G\nColumns: 8\n#\n';
  await writeFile(new URL('paleta.hex', assets), cores.map(c => `#${c}`).join('\n') + '\n');
  await writeFile(new URL('paleta.gpl', assets), gpl + Object.entries(rampas).flatMap(([nome, tons]) =>
    tons.map((tom, i) => `${hex(tom).join(' ')}\t${nome} ${i + 1}`)).join('\n') + '\n');
  const amostra = Buffer.alloc(128 * 112 * 4);
  for (let y = 0; y < 112; y++) {
    for (let x = 0; x < 128; x++) {
      const tom = cores[Math.floor(y / 16) * 8 + Math.floor(x / 16)];
      if (tom) amostra.set([...hex(tom), 255], (y * 128 + x) * 4);
    }
  }
  await gravarIndexado(new URL('paleta.png', assets), amostra, 128, 112);
  for (const pasta of arquivos) {
    await mkdir(new URL(`arte/${pasta}`, assets), { recursive: true });
    for (const nome of (await readdir(new URL(pasta, assets))).filter(nome => nome.endsWith('.png'))) {
      await converter(new URL(pasta + nome, assets), new URL(`arte/${pasta}${nome}`, assets), undefined, sprites.test(nome));
    }
  }
  for (const mapa of mapas) {
    const origem = new URL(nomesFundos[mapa], assets);
    const fundo = new URL(`arte/${mapa}.png`, assets);
    await converter(origem, fundo, remapeamento[mapa]);
    await converter(fundo, new URL(`arte/${mapa}-mini.png`, assets), undefined, false, [129, 72]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await gerarPaleta();
