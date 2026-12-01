import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { assets, colisao, imagemColisao, lerMapa } from './mapas.mjs';

const arquivo = url => fileURLToPath(url);
const folha = new URL('../../docs/arte/recebidos/adriel-terreno/folha-terreno.webp', import.meta.url);
const mapa = lerMapa('cidade');
const { width: colunas, height: linhas, tilewidth: tile } = mapa;
assert.deepEqual([colunas, linhas, tile, mapa.tileheight], [50, 30, 32, 32],
  'Os trajetos abaixo estão no layout compacto de Adriel.');
const largura = colunas * tile;
const altura = linhas * tile;
const grade = mapa.layers.find(camada => camada.name === 'objetos').data;
const indice = (x, y) => y * colunas + x;
const bloqueio = grade.find(Boolean);
const pixel = (x, y) => (y * largura + x) * 3;
const modulo = (n, m) => ((n % m) + m) % m;
const refletir = (n, m) => {
  const i = modulo(n, 2*m);
  return i < m ? i : 2*m - 1 - i;
};
const semente = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
const irregular = (x, y) => (semente(Math.floor(x / 3), Math.floor(y / 3)) % 7) - 3;
const formato = { width: largura, height: altura, channels: 3 };

// A folha é uma prancha de peças com alturas diferentes. O recorte exclui os vãos.
const col = [[11,114],[126,229],[241,343],[355,458],[467,571],[579,683],
  [692,796],[804,908],[917,1021],[1032,1135],[1146,1249],[1261,1364]];
const row = [[8,121],[146,255],[276,452],[478,609],[636,762]];
const folhas = await Promise.all(row.map(([topo, base], linha) => Promise.all(
  col.slice(0, linha === 4 ? 10 : 12).map(async ([esq, dir]) => {
    const w = dir - esq - 3;
    const h = base - topo - 3;
    const { data, info } = await sharp(arquivo(folha))
      .extract({ left: esq + 2, top: topo + 2, width: w, height: h })
      .resize(96, Math.round(h * 96 / w), { kernel: 'nearest' })
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, w: info.width, h: info.height };
  }))));

function cor(peca, x, y, fallback) {
  const i = (modulo(y, peca.h) * peca.w + modulo(x, peca.w)) * 4;
  const [r, g, b, a] = peca.data.subarray(i, i + 4);
  if (a < 225 || (Math.abs(r - 60) <= 4 && Math.abs(g - 64) <= 4 && Math.abs(b - 67) <= 4)) {
    return fallback;
  }
  return [r & 254, g & 254, b & 254];
}

// Referências dos caminhos em tiles do mapa compacto, entre entradas e portais reais.
const rotas = [
  [29, [[3,26],[11,26],[12,23],[12,20],[11,18],[11,16],[14,16],[18,16],[23,16],[26,17]]],
  [18, [[12,24],[15,25],[18,24]]],
  [18, [[11,16],[9,16],[8,15],[7,15]]],
  [19, [[18,16],[19,15],[21,15]]],
  [18, [[26,17],[27,17],[29,16],[34,16],[37,15]]],
  [19, [[34,16],[35,18],[35,22],[38,23],[39,23]]]
];
const pedraRotas = [
  [25, [[26,17],[26,13],[25,11],[25,8],[25,6]]],
  [21, [[25,8],[21,7],[17,7],[14,6]]],
  [21, [[25,8],[29,7],[33,7],[36,6]]]
];
const centro = ([x, y]) => [(x + .5) * tile, (y + .5) * tile];
const interpolar = (a, b, c, d, t) =>
  .5 * ((2 * b) + (-a + c) * t + (2*a - 5*b + 4*c - d) * t*t
    + (-a + 3*b - 3*c + d) * t*t*t);

// Rasteriza a distância ao eixo da estrada, sem degraus nos limites dos tiles.
function distancias(lista) {
  const campo = new Float32Array(largura * altura).fill(1000);
  for (const [raio, rota] of lista) {
    const pontos = rota.map(centro);
    for (let i = 0; i + 1 < pontos.length; i++) {
      const [a,b,c,d] = [pontos[i - 1] ?? pontos[i], pontos[i], pontos[i + 1], pontos[i + 2] ?? pontos[i + 1]];
      for (let passo = 0; passo <= 24; passo++) {
        const t = passo / 24;
        const cx = interpolar(a[0], b[0], c[0], d[0], t);
        const cy = interpolar(a[1], b[1], c[1], d[1], t);
        const limite = raio + 10;
        for (let y = Math.max(0, Math.floor(cy-limite)); y < Math.min(altura, cy+limite); y++) {
          for (let x = Math.max(0, Math.floor(cx-limite)); x < Math.min(largura, cx+limite); x++) {
            const k = y * largura + x;
            campo[k] = Math.min(campo[k], Math.hypot(x-cx, y-cy)-raio);
          }
        }
      }
    }
  }
  return campo;
}

const terra = distancias(rotas);
const pedra = distancias(pedraRotas);
const lagoTiles = [[12,11],[13,11],[14,11],[15,11],[12,12],[13,12],[14,12],[15,12],
  [16,12],[12,13],[13,13],[14,13],[15,13],[16,13],[13,14],[14,14],[15,14],[16,14]];
const lago = new Set(lagoTiles.map(([x,y]) => indice(x,y)));
const { objects: npcs } = mapa.layers.find(camada => camada.name === 'npcs');
assert.ok(npcs.every(({ x,y }) => !lago.has(indice(Math.floor(x/tile),Math.floor(y/tile)))));

// Reconstrói a ilha pelo envelope da camada de colisão, ignorando buracos internos.
const bordas = Array.from({ length: linhas }, (_, y) => {
  const chao = Array.from({ length: colunas }, (_, x) => x).filter(x => grade[indice(x,y)] === 0);
  return chao.length ? [chao[0] * tile, (chao.at(-1) + 1) * tile] : null;
});
const primeiro = bordas.findIndex(Boolean);
const ultimo = bordas.findLastIndex(Boolean);
const limiteDaLinha = y => bordas[Math.max(primeiro, Math.min(ultimo,Math.floor(y/tile)))];
const imagem = Buffer.alloc(largura * altura * 3);
const agua = new Uint8Array(largura * altura);
const queda = folhas[4][8];
const quedaX = 13 * tile + 1, quedaY = 11 * tile + 5;
const faseQueda = new Set();

function distanciaDaMargem(x,y,tx,ty) {
  let distancia = tile;
  for (let ay=ty-1; ay<=ty+1; ay++) for (let ax=tx-1; ax<=tx+1; ax++) {
    if (lago.has(indice(ax,ay))) continue;
    const dx = Math.max(ax*tile-x,0,x-(ax+1)*tile);
    const dy = Math.max(ay*tile-y,0,y-(ay+1)*tile);
    distancia = Math.min(distancia,Math.hypot(dx,dy));
  }
  return distancia;
}

for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
  const tx = Math.floor(x / tile), ty = Math.floor(y / tile);
  const k = indice(tx,ty), p = y * largura + x;
  const livre = grade[k] === 0 && !lago.has(k);
  const n = irregular(x,y);
  const grama = folhas[0][semente(Math.floor((x+8*Math.sin(y/19)+n)/96),
    Math.floor((y+8*Math.sin(x/23)+n)/96)) % 3];
  const verde = cor(grama, x, y, [31,45,29]);
  const [esq, dir] = limiteDaLinha(y);
  const [esqAcima, dirAcima] = limiteDaLinha(y-tile/2);
  const [esqAbaixo, dirAbaixo] = limiteDaLinha(y+tile/2);
  const t = modulo(y+tile/2,tile)/tile;
  const suave = t*t*(3-2*t);
  const esquerda = Math.min(esq,esqAcima+(esqAbaixo-esqAcima)*suave) - 10 - 5*Math.sin(y/38);
  const direita = Math.max(dir,dirAcima+(dirAbaixo-dirAcima)*suave) + 10 + 5*Math.cos(y/41);
  const norte = primeiro*tile - 10 - 5*Math.sin(x/43);
  const sul = (ultimo+1)*tile + 6 + 6*Math.sin(x/64);
  const plat = livre || lago.has(k) || (x >= esquerda+n && x < direita+n && y >= norte+n && y < sul+n);
  let rgb = [23,19,27];
  if (plat) {
    rgb = verde;
    if (!livre && !lago.has(k) && (x < esq || x >= dir || y < primeiro*tile)) {
      rgb = cor(folhas[3][2 + semente(tx,ty)%3], x, y, [45,46,40]);
    }
  } else {
    const faceSul = y >= sul+n && y < sul+46+n && x >= esquerda-16 && x < direita+16;
    const lateral = y > norte+9 && y < sul+n && (x >= esquerda-19 && x < esquerda || x >= direita && x < direita+19);
    if (faceSul || lateral) {
      const fragmento = faceSul ? 7+Math.floor(x/96)%3 : x < esquerda ? 6 : 3;
      const px = faceSul ? x : x < esquerda ? 40+Math.floor(x-esquerda) : 43+Math.floor(x-direita);
      const py = faceSul ? Math.floor(y-sul)+92 : 52+modulo(y,42);
      const rocha = cor(folhas[2][fragmento], px, py, [23,19,27]);
      // O topo oliva da peça não substitui a grama da ilha.
      if (!(rocha[1] > rocha[0]+2 && rocha[1] > rocha[2]+6)) rgb = rocha;
    }
  }

  const dx = (x-(14.25*tile))/74, dy = (y-(13.25*tile))/59;
  const contorno = Math.hypot(dx,dy) + .08*Math.sin(y/9) + .045*Math.cos(x/7);
  if (lago.has(k)) {
    const margem = distanciaDaMargem(x,y,tx,ty);
    if (contorno < .96 + n/100 && margem > 6+n) {
      const variante = Math.floor(x/96)%2;
      rgb = cor(folhas[4][variante], x, y, [48,78,98]);
      agua[p] = 1;
      if (contorno > .87 || margem < 12) rgb = rgb.map(v => Math.min(255,v+10));
    } else if (contorno < 1.13) {
      const bordo = Math.abs(dx) > Math.abs(dy) ? 4 : dy < 0 ? 3 : 5;
      const mx = dx < 0 && bordo === 4 ? -x - 1 : x;
      const textura = cor(folhas[4][bordo], mx, 12 + modulo(y,19), [69,57,42]);
      rgb = textura[2] > textura[0] + 6 ? [65,54,42] : textura;
    } else {
      rgb = cor(folhas[0][7], x, y, verde);
    }
  }
  if (plat && !lago.has(k) && contorno < 1.28 + n/100) {
    const praia = dx > 0 && dy > .18;
    rgb = cor(folhas[praia ? 1 : 3][praia ? 1 : 3],x,y,verde);
  }

  if (livre) {
    const praca = Math.hypot((x-30.5*tile)/151,(y-19.7*tile)/111) < 1+n/75;
    if (praca || pedra[p] < n) {
      const peca = pedra[p] < -6 && tx >= 24 && tx <= 26 && ty >= 9 && ty <= 10
        ? folhas[3][5 + modulo(tx,2)] : folhas[3][7 + semente(tx,ty)%4];
      rgb = cor(peca,x,y,verde);
    }
    const d = terra[p];
    if (d < n+3) {
      const cascalho = d > -6 && (praca || pedra[p] < 12 || semente(Math.floor(x/4),Math.floor(y/4))%7===0);
      if (cascalho) rgb = cor(folhas[3][2+semente(tx,ty)%3],x,y,[66,51,39]);
      else {
        // Percorre o miolo da peça nos dois sentidos para casar a textura na repetição.
        const u = 4 + refletir(x+Math.floor(4*Math.sin(y/44)),88);
        const v = 31 + refletir(y+Math.floor(11*Math.sin(x/66)),49);
        rgb = cor(folhas[1][0],u,v,[66,51,39]);
      }
    } else if (!praca && pedra[p]>8 && plat && (semente(tx,ty)%19 === 0)) {
      const detalhe = cor(folhas[0][3+semente(tx,ty)%9], x,y,verde);
      if (Math.hypot(modulo(x,96)-49, modulo(y,96)-49) < 33+n) rgb=detalhe;
    }
  }

  const qx = x-quedaX, qy = y-quedaY;
  if (lago.has(k) && Math.hypot((qx-48)/37,(qy-2)/21) < 1+n/48) {
    rgb = cor(folhas[3][3],qx,qy+35,[54,53,47]);
  }
  if (qx >= 0 && qx < queda.w && qy >= 0 && qy < queda.h &&
      (lago.has(k) || qy < 17)) {
    const faixa = Math.abs(qx-48) < 28 + qy/11;
    const amostra = cor(queda,qx,qy,null);
    const azul = amostra && amostra[2] > amostra[0]+4;
    if (faixa && amostra && (lago.has(k) && azul && (qy < 49 || agua[p])
        || qy < 50 && !azul && amostra[0] >= amostra[1]-3)) {
      rgb = amostra;
      if (lago.has(k) && amostra[2] > amostra[0]+12) faseQueda.add(p);
    }
  }
  imagem.set(rgb, pixel(x,y));
}

for (const [parte, left] of [['oeste',0],['leste',largura/2]]) {
  await sharp(imagem,{ raw:formato }).extract({ left, top:0, width:largura/2, height:altura })
    .png().toFile(arquivo(new URL(`arte/adriel-chao-${parte}.png`,assets)));
}

// Uma folha, quatro quadros binários. Cada quadro contém só reflexos sobre a água.
const animX = 12*tile, animY = 10*tile, animW = 160, animH = 160;
const anim = Buffer.alloc(animW*4*animH*4);
for (let f=0; f<4; f++) for (let y=0; y<animH; y++) for (let x=0; x<animW; x++) {
  const p = (animY+y)*largura+animX+x;
  const quedaBrilha = faseQueda.has(p) && modulo(y-f*3,17)<2 && modulo(x+y,11)<7;
  const lagoBrilha = agua[p] && modulo(y+f*2,19)===0 && modulo(x+Math.floor(y/19)*23-f*2,41)<6;
  if (!(quedaBrilha || lagoBrilha)) continue;
  const i = (y*animW*4+f*animW+x)*4;
  const base = p*3;
  anim.set([Math.min(255,imagem[base]+16),Math.min(255,imagem[base+1]+18),
    Math.min(255,imagem[base+2]+22),255],i);
}
await sharp(anim,{ raw:{ width:animW*4,height:animH,channels:4 } }).png()
  .toFile(arquivo(new URL('arte/adriel-lago-anim.png',assets)));

// Usa os arcos reais e as posições originais das construções nas duas miniaturas.
const config = JSON.parse(readFileSync(new URL('../../src/config/vilaAdriel.json',import.meta.url)));
const miniEscala = 6/tile;
const atlas = new URL('tiles/adriel.png',assets);
const tileset = mapa.tilesets.find(tileset => tileset.name === 'adriel');
const vila = mapa.layers.find(camada => camada.name === 'vila').data;
const portais = await Promise.all(vila.flatMap((gid,k) => {
  if (!gid) return [];
  const id = gid - tileset.firstgid;
  return [sharp(arquivo(atlas)).extract({ left:(id%tileset.columns)*tile,
    top:Math.floor(id/tileset.columns)*tile,width:tile,height:tile })
    .resize(6,6,{ kernel:'nearest' }).png().toBuffer()
    .then(input => ({input,left:(k%colunas)*6,top:Math.floor(k/colunas)*6}))];
}));
const construcoes = await Promise.all(Object.entries(config.pecas).map(async ([nome,[x,y]]) => {
  const fonte = sharp(arquivo(new URL(`pacotes/adriel/${nome}.png`,assets)));
  const { width } = await fonte.metadata();
  const input = await fonte.resize({ width:Math.round(width*config.escalaPecas*miniEscala),kernel:'nearest' }).png().toBuffer();
  return { input,left:Math.round(x*miniEscala),top:Math.round(y*miniEscala) };
}));
const radar = await sharp(imagem,{raw:formato}).resize(colunas*6,linhas*6,{kernel:'nearest'}).png().toBuffer();
const mini = await sharp(radar).composite([...portais,...construcoes]).png().toBuffer();
for (const nome of ['ui/radar-cidade.png','arte/cidade-mini.png']) {
  const destino = new URL(nome,assets);
  const { width,height } = await sharp(arquivo(destino)).metadata();
  const indexado = nome.startsWith('arte/');
  await sharp(mini).resize(width,height,{fit:'fill',kernel:'nearest'})
    .png({palette:indexado,dither:0}).toFile(arquivo(destino));
}

for (const id of lago) grade[id] = bloqueio;
writeFileSync(new URL('maps/cidade.json',assets),JSON.stringify(mapa)+'\n');
if (process.argv.includes('--atualizar-referencia')) {
  const base = new URL('../../docs/arte/antes-depois/antes/',import.meta.url);
  const { width,height,tilewidth,tileheight } = mapa;
  writeFileSync(new URL('estrutura-cidade.json',base),JSON.stringify({
    width,height,tilewidth,tileheight,colisao:colisao(mapa).map(Number).join(''),
    objetos:mapa.layers.filter(camada=>camada.type==='objectgroup')
  })+'\n');
  writeFileSync(new URL('colisao-cidade.png',base),imagemColisao(mapa));
}
console.log(`Adriel: ${largura}×${altura} px, ${lago.size} tiles de lago e duas miniaturas.`);
