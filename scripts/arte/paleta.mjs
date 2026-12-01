import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
const nomesFundos = { ruinas: 'pacotes/ruinas.jpg', cume: 'pacotes/cume.jpg', sonho: 'velak/arena.jpg' };
const remapeamento = {
  ruinas: [1.04, 1.16, 1.17],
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

export async function gravarAmostras() {
  const tonsClareiras = ['090714', '110c1e', '191326', '25192d', '342439', '44344b', '182329', '20352f', '304738', '536248', '271031', '431343', '651f72', '872ea5', 'b64cd4', 'e08df1', '132d29', '20533f', '388854', '50c46e', '7cf297', '37151a', '61231e', '8b2e21', 'bd4429', 'ee6031', 'ff8b37', 'ffd052'];
  const catalogo = {...rampas, clareiras: tonsClareiras};
  const todas = Object.values(catalogo).flat();
  const altura = Math.ceil(todas.length / 8) * 16;
  const gpl = 'GIMP Palette\nName: Aventuras de G\nColumns: 8\n#\n';
  await writeFile(new URL('paleta.hex', assets), todas.map(c => `#${c}`).join('\n') + '\n');
  await writeFile(new URL('paleta.gpl', assets), gpl + Object.entries(catalogo).flatMap(([nome, tons]) =>
    tons.map((tom, i) => `${hex(tom).join(' ')}\t${nome} ${i + 1}`)).join('\n') + '\n');
  const amostra = Buffer.alloc(128 * altura * 4);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < 128; x++) {
      const tom = todas[Math.floor(y / 16) * 8 + Math.floor(x / 16)];
      if (tom) amostra.set([...hex(tom), 255], (y * 128 + x) * 4);
    }
  }
  await gravarIndexado(new URL('paleta.png', assets), amostra, 128, altura);
}

export async function gerarPaleta() {
  await gravarAmostras();
  for (const pasta of arquivos) {
    await mkdir(new URL(`arte/${pasta}`, assets), { recursive: true });
    for (const nome of (await readdir(new URL(pasta, assets))).filter(nome => nome.endsWith('.png'))) {
      await converter(new URL(pasta + nome, assets), new URL(`arte/${pasta}${nome}`, assets), undefined, sprites.test(nome));
    }
  }
  for (const mapa of mapas) {
    const fundo = new URL(`arte/${mapa}.png`, assets);
    if (mapa === 'cidade') {
      // O panorama de Adriel tem paleta própria para o céu, a névoa e a luz dos três portais.
      await sharp(fileURLToPath(fundo)).resize(129, 72, { fit: 'fill' }).png({ palette: true })
        .toFile(fileURLToPath(new URL('arte/cidade-mini.png', assets)));
      continue;
    }
    const origem = new URL(nomesFundos[mapa], assets);
    await converter(origem, fundo, remapeamento[mapa]);
    await converter(fundo, new URL(`arte/${mapa}-mini.png`, assets), undefined, false, [129, 72]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await gerarPaleta();
