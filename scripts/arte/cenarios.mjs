import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { gravarIndexado, quantizar, rampas } from './paleta.mjs';
import { assets, lerMapa, mapas } from './mapas.mjs';

const tiles = [];
const classes = {};
const tamanho = 32;
const lugar = {
  cidade: { rampa: 'grama', pontos: [[8,10],[18,7],[24,8],[24,17],[30,18],[37,13]], alto: [[6,4],[19,4],[28,4],[35,7]], anim: 'planta' },
  ruinas: { rampa: 'pedra', pontos: [[8,5],[17,5],[25,5],[38,8],[4,10],[36,17]], alto: [[10,6],[17,4],[25,4],[32,5]], anim: 'tocha' },
  cume: { rampa: 'lava', pontos: [[12,11],[17,8],[24,7],[25,12],[30,10],[33,16]], alto: [[8,9],[13,5],[21,6],[34,12]], anim: 'lava' },
  sonho: { rampa: 'sonho', pontos: [[12,7],[14,10],[30,7],[32,12],[12,15],[31,17]], alto: [[11,8],[15,11],[29,8],[33,13]], anim: 'cristal' }
};

const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
function tile(desenhar) {
  const bytes = Buffer.alloc(tamanho * tamanho * 4);
  const bloco = (x, y, w, h, tom) => {
    for (let py = Math.max(y, 0); py < Math.min(y + h, tamanho); py++) {
      for (let px = Math.max(x, 0); px < Math.min(x + w, tamanho); px++) {
        bytes.set([...rgb(tom), 255], (py * tamanho + px) * 4);
      }
    }
  };
  desenhar(bloco);
  tiles.push(bytes);
  return tiles.length - 1;
}

for (const [nome, config] of Object.entries(lugar)) {
  const tons = rampas[config.rampa];
  const piso = Array.from({ length: 4 }, (_, i) => tile(p => {
    const x = 5 + i * 5;
    const y = 9 + i * 3;
    p(x, y, 5, 2, tons[0]);
    p(x, y - 1, 3, 2, tons[2]);
    p(x + 1, y - 1, 2, 1, tons[3]);
    p(25 - i * 3, 25 - i, 3, 1, tons[1]);
    p(23 - i * 3, 24 - i, 2, 1, tons[2]);
  }));
  const bordas = Array.from({ length: 4 }, (_, lado) => tile(p => {
    for (let i = 2; i < 30; i += 7) {
      const [x, y, w, h] = [[i, 1, 5, 2], [29, i, 2, 5], [i, 29, 5, 2], [1, i, 2, 5]][lado];
      p(x, y, w, h, tons[0]);
      p(x, y, w - 1, 1, tons[2]);
    }
  }));
  const alto = tile(p => {
    for (let i = 0; i < 5; i++) {
      const x = 5 + i * 4, y = 19 + (i % 3) * 2;
      p(x, y, 5, 3, tons[0]);
      p(x, y - 1, 4, 2, tons[1]);
      p(x + 1, y - 2, 3, 1, tons[2]);
    }
  });
  const quadros = Array.from({ length: 4 }, (_, i) => tile(p => {
    if (config.anim === 'planta') {
      p(9, 27, 14, 2, rampas.grama[0]);
      p(15, 18, 2, 9, tons[2]);
      p(11, 22, 5, 2, tons[3]);
      p(16, 20, 5, 2, tons[4]);
      p(13 + i % 3, 15, 6, 4, rampas.madeira[3]);
      p(14 + i % 3, 14, 3, 3, rampas.lava[5]);
    } else if (config.anim === 'tocha') {
      p(12, 25, 8, 3, rampas.metal[0]);
      p(15, 16, 2, 11, rampas.madeira[2]);
      p(12, 12, 7, 6, rampas.lava[1]);
      p(13 + i % 2, 7 + i % 3, 5, 8, rampas.lava[3]);
      p(14, 11, 2, 5, rampas.lava[5]);
    } else if (config.anim === 'lava') {
      p(4, 20, 22, 4, tons[0]);
      p(7, 17, 17, 5, tons[2]);
      p(9 + i, 16, 7, 4, tons[3]);
      p(11 + i, 16, 5, 1, tons[5]);
      p(17, 13 - i * 2, 2, 2, tons[4]);
    } else {
      p(8, 24, 15, 3, tons[0]);
      p(11, 12, 10, 13, tons[2]);
      p(13, 9, 5, 14, tons[3 + i % 2]);
      p(14, 8, 2, 9, tons[4]);
      p(14, 11, 1, 3, tons[5]);
      p(19, 14, 2, 9, tons[1]);
    }
  }));
  classes[nome] = { piso, bordas, alto, quadros };
}

const largura = tiles.length * tamanho;
const atlas = Buffer.alloc(largura * tamanho * 4);
for (const [id, dados] of tiles.entries()) {
  for (let y = 0; y < tamanho; y++) {
    dados.copy(atlas, (y * largura + id * tamanho) * 4, y * tamanho * 4, (y + 1) * tamanho * 4);
  }
}
await mkdir(new URL('tiles/', assets), { recursive: true });
await gravarIndexado(new URL('tiles/cenarios.png', assets), atlas, largura, tamanho);
const peças = await Promise.all(tiles.map(bytes => sharp(bytes, { raw: { width: 32, height: 32, channels: 4 } }).png().toBuffer()));


// As arenas (ruinas, cume, sonho) são geradas por `arte:arenas`: aqui só a cidade e o atlas de tiles.
for (const nome of mapas.filter(m => m === 'cidade')) {
  const mapa = lerMapa(nome);
  const { piso, bordas, alto, quadros } = classes[nome];
  const [chao, objetos, acima] = mapa.layers.filter(camada => camada.type === 'tilelayer');
  const firstgid = 22;
  mapa.tilesets = [mapa.tilesets[0], {
    firstgid, name: 'cenarios', image: '../tiles/cenarios.png', imagewidth: largura, imageheight: 32,
    tilewidth: 32, tileheight: 32, tilecount: tiles.length, columns: tiles.length, margin: 0, spacing: 0,
    tiles: [{ id: quadros[0], animation: quadros.map(tileid => ({ tileid, duration: 155 })) }]
  }];
  const ocupado = new Set(mapa.layers.filter(camada => camada.type === 'objectgroup')
    .flatMap(camada => camada.objects.map(obj => Math.floor(obj.y / 32) * mapa.width + Math.floor(obj.x / 32))));
  chao.data = objetos.data.map((gid, i) => {
    const x = i % mapa.width, y = Math.floor(i / mapa.width);
    if (gid || ocupado.has(i) || x === 0 || y === 0 || x === mapa.width - 1 || y === mapa.height - 1) return 0;
    const vizinhos = [i - mapa.width, i + 1, i + mapa.width, i - 1];
    const lado = vizinhos.findIndex(i => objetos.data[i] === 5);
    if (lado >= 0 && (x + y * 3) % 4 === 0) return firstgid + bordas[lado];
    return (x * 13 + y * 23 + x * y * 11) % 13 < 2 ? firstgid + piso[(x + y) % piso.length] : 0;
  });
  acima.data.fill(0);
  for (const [x, y] of lugar[nome].alto) acima.data[y * mapa.width + x] = firstgid + alto;
  for (const [x, y] of lugar[nome].pontos) acima.data[y * mapa.width + x] = firstgid + quadros[0];
  objetos.visible = false;
  mapa.layers = mapa.layers.filter(camada => camada.name !== 'paisagem');
  mapa.layers.unshift({
    id: 8, name: 'paisagem', type: 'imagelayer', image: `../arte/${nome}.png`,
    opacity: 1, visible: true, x: 0, y: 0
  });
  mapa.nextlayerid = Math.max(9, mapa.nextlayerid);
  await writeFile(new URL(`maps/${nome}.json`, assets), JSON.stringify(mapa) + '\n');
  const camadas = [chao, acima].flatMap(camada => camada.data.flatMap((gid, i) => gid >= firstgid ? [{
    input: peças[gid - firstgid], left: i % mapa.width * 32, top: Math.floor(i / mapa.width) * 32
  }] : []));
  const paisagem = await readFile(new URL(`arte/${nome}.png`, assets));
  const composto = await sharp(paisagem).composite(camadas).png().toBuffer();
  const mini = await sharp(composto).resize(129, 72, { kernel: 'nearest', fit: 'fill' }).ensureAlpha().raw().toBuffer();
  quantizar(mini)(129, 72);
  await gravarIndexado(new URL(`arte/${nome}-mini.png`, assets), mini, 129, 72);
}
