import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado, quantizar } from './paleta.mjs';

const ordem = ['espada', 'lanca', 'alabarda', 'brasa', 'arco', 'besta', 'azagaia', 'adaga-sonho'];
const icones = [0, 6, 7, 8, 9, 10, 11, 12];
const direcoes = [2, 4, 0, 6];
const pegadas = [
  [[25,33],[23,32],[19,34],[25,33],[21,30],[22,34]],
  [[28,32],[28,32],[31,36],[28,32],[29,34],[29,35]],
  [[29,35],[29,35],[29,35],[29,35],[32,34],[30,37]],
  [[42,33],[41,35],[40,34],[42,33],[41,35],[40,36]]
];
const estilos = {
  espada: { angulos: [-2,-1,1,2], avanços: [-2,-3,5,1], tempos: [0,49,115,218,400] },
  lanca: { angulos: [1,0,0,1], avanços: [-1,-4,6,0], tempos: [0,59,115,205,400] },
  alabarda: { angulos: [-2,-2,0,1], avanços: [-3,-4,4,1], tempos: [0,90,115,255,400] },
  brasa: { angulos: [1,0,0,1], avanços: [-1,-4,6,0], tempos: [0,61,115,218,400] },
  arco: { angulos: [1,0,0,1], avanços: [-1,2,4,0], tempos: [0,46,105,157,220] },
  besta: { angulos: [1,0,0,1], avanços: [-2,3,1,-2], tempos: [0,35,78,136,220] },
  azagaia: { angulos: [-2,4,0,1], avanços: [-1,-5,5,1], tempos: [0,45,96,162,220] },
  'adaga-sonho': { angulos: [-2,-1,1,2], avanços: [-1,-3,6,1], tempos: [0,37,115,198,400] }
};

const outline = '151b2b';
const steel = '536a80';
const edge = 'dce6e9';
const wood = '51382b';
const oak = 'b68c56';
const fill = (png, x, y, hex) => {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  png.data.set([0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(255), (y * png.width + x) * 4);
};
const nova = (width, height) => new PNG({ width, height });
const vector = index => {
  const a = index * Math.PI / 4;
  return [Math.cos(a), Math.sin(a)];
};

function poligono(png, pontos, hex) {
  const x0 = Math.max(0, Math.floor(Math.min(...pontos.map(p => p[0]))));
  const x1 = Math.min(png.width - 1, Math.ceil(Math.max(...pontos.map(p => p[0]))));
  const y0 = Math.max(0, Math.floor(Math.min(...pontos.map(p => p[1]))));
  const y1 = Math.min(png.height - 1, Math.ceil(Math.max(...pontos.map(p => p[1]))));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let dentro = false;
    for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
      const [a, b] = pontos[i], [c, d] = pontos[j];
      if ((b > y) !== (d > y) && x <= (c - a) * (y - b) / (d - b) + a) dentro = !dentro;
    }
    if (dentro) fill(png, x, y, hex);
  }
}

function segmento(png, a, b, cor, largura = 1) {
  const passos = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
  const offset = Math.floor(largura / 2);
  for (let i = 0; i <= passos; i++) {
    const x = Math.round(a[0] + (b[0] - a[0]) * i / passos) - offset;
    const y = Math.round(a[1] + (b[1] - a[1]) * i / passos) - offset;
    for (let dy = 0; dy < largura; dy++) for (let dx = 0; dx < largura; dx++) fill(png, x + dx, y + dy, cor);
  }
}

function desenhar(png, id, x, y, angulo, etapa, escala = 1) {
  const [u, v] = vector(angulo);
  const ponto = ([x0, y0]) => {
    const aoLongo = id === 'arco' ? x0 - 5 : x0;
    return [x + escala * (aoLongo * u - y0 * v), y + escala * (aoLongo * v + y0 * u)];
  };
  const forma = (cor, ...pontos) => poligono(png, pontos.map(ponto), cor);
  const linha = (cor, a, b, espessura = 1) =>
    segmento(png, ponto(a), ponto(b), cor, Math.max(1, Math.round(escala * espessura)));
  const haste = (a, b, cor = wood) => {
    linha(outline, [a, 0], [b, 0], 4);
    linha(cor, [a, 0], [b, 0], 2);
    linha(oak, [a + 1, -1], [b - 1, -1]);
  };
  if (id === 'espada' || id === 'adaga-sonho') {
    const sonho = id === 'adaga-sonho';
    const comprimento = sonho ? 12 : 19;
    haste(sonho ? -4 : -6, 3);
    linha(outline, [2,-5], [2,5], 3);
    linha(sonho ? '9588e2' : oak, [2,-4], [2,4]);
    forma(outline, [2,-4], [comprimento-4,-4], [comprimento,0], [comprimento-5,4], [2,4]);
    forma(sonho ? '6257a9' : steel, [3,-3], [comprimento-4,-3], [comprimento-1,0], [comprimento-5,3], [3,3]);
    linha(sonho ? 'b9eff4' : edge, [4,-2], [comprimento-3,-1]);
    linha(sonho ? '9588e2' : '91a9b7', [5,1], [comprimento-4,0]);
  } else if (id === 'arco') {
    const curva = [[-5,-12],[0,-10],[4,-6],[5,0],[4,6],[0,10],[-5,12]];
    for (let i = 1; i < curva.length; i++) linha(outline, curva[i-1], curva[i], 4);
    const corda = etapa === 1 ? [-12,0] : etapa === 2 ? [0,0] : [-5,0];
    linha('cbbaa4', curva[0], corda);
    linha('cbbaa4', corda, curva.at(-1));
    for (let i = 1; i < curva.length; i++) linha(oak, curva[i-1], curva[i], 2);
    linha('ebc779', curva[2], curva[3]);
    if (etapa === 1) linha(edge, corda, [12,0]);
  } else if (id === 'besta') {
    haste(-9, 10, '754236');
    for (const lado of [-1,1]) {
      linha(outline, [4,0], [0,8*lado], 4);
      linha('91a9b7', [4,0], [0,7*lado], 2);
    }
    linha('cbbaa4', [0,-6], [etapa === 2 ? 4 : -3,0]);
    linha('cbbaa4', [etapa === 2 ? 4 : -3,0], [0,6]);
    if (etapa === 1) linha(edge, [-5,0], [11,0]);
  } else {
    const curta = id === 'azagaia';
    if (curta && etapa === 2) return;
    const brasa = id === 'brasa';
    const ponta = curta ? 15 : 23;
    haste(curta ? -13 : -15, ponta - 5, brasa ? '29364c' : wood);
    const largura = id === 'alabarda' ? 9 : brasa ? 5 : 4;
    forma(outline, [ponta-12,-largura], [ponta-6,-5], [ponta,0], [ponta-7,5], [ponta-11,2]);
    forma(brasa ? 'aa3935' : steel, [ponta-11,-largura+1], [ponta-6,-4], [ponta-1,0], [ponta-7,4], [ponta-10,1]);
    linha(brasa ? 'ffe28a' : edge, [ponta-9,-1], [ponta-2,0]);
    linha(brasa ? 'eb6940' : id === 'alabarda' ? '663341' : oak, [ponta-13,-2], [ponta-13,2], 2);
    if (brasa) forma('eb6940', [ponta-10,3], [ponta-8,1], [ponta-5,2], [ponta-12,7]);
  }
}

const pasta = new URL('arte/equipamento/', assets);
await mkdir(pasta, { recursive: true });
const gravar = (url, png) => gravarIndexado(url, png.data, png.width, png.height);
const ler = async nome => PNG.sync.read(await readFile(new URL(nome, assets)));
function copiar(origem, destino, sx, sy, w, h, dx, dy) {
  PNG.bitblt(origem, destino, sx, sy, w, h, dx, dy);
}

const corpo = await ler('pacotes/cavaleiro-sem-arma.png');
quantizar(corpo.data, undefined, true)(corpo.width, corpo.height);
const ataque = nova(1024, 512);
const ficha = { ordem, armas: {}, escudo: [[43,33,false],[38,32,false],[34,31,true],[24,33,true]] };
for (const [n, id] of ordem.entries()) {
  const estilo = estilos[id];
  const folha = nova(640, 256);
  const poses = [];
  for (let d = 0; d < 4; d++) {
    const [dx, dy] = vector(direcoes[d]);
    const [hx, hy] = pegadas[d][0];
    // andando: a mesma mão e o MESMO ângulo nos 6 quadros; só desce 1 px junto com o tronco nos contatos (quadros 2 e 5 (alcance))
    const quadros = pegadas[d].map((_, j) => ({
      x: hx, y: hy + (j % 3 === 1 ? 1 : 0), angulo: [3,3,1,7][d],
      atras: d === 3 || d === 1 // andando: mesma camada em todos os quadros da direção (esquerda e cima atrás, baixo e direita na frente)
    }));
    for (let f = 0; f < 4; f++) {
      const levantado = id === 'azagaia' && f < 2 ? 5 : 0;
      const x = Math.min(42, Math.max(24, Math.round(hx + dx * estilo.avanços[f])));
      const y = Math.round(hy + dy * estilo.avanços[f] - levantado);
      quadros.push({ x, y, angulo: direcoes[d] + estilo.angulos[f], atras: d === 3 || d === 1 && f < 2 });
      const corpoQuadro = nova(64,64);
      copiar(corpo,corpoQuadro,64 * (d * 6),0,64,64,0,0);
      const ombro = [[27,24],[32,24],[27,24],[39,24]][d];
      const cotovelo = [Math.round((ombro[0] + x)/2 + dy * 2), Math.round((ombro[1] + y)/2)];
      segmento(corpoQuadro, ombro, cotovelo, outline, 6);
      segmento(corpoQuadro, cotovelo, [x,y], outline, 5);
      segmento(corpoQuadro, [ombro[0], ombro[1]-1], cotovelo, steel, 4);
      segmento(corpoQuadro, cotovelo, [x,y], '29364c', 3);
      segmento(corpoQuadro, [x-1,y-1], [x+1,y], '91a9b7', 2);
      const índice = n * 16 + d * 4 + f;
      copiar(corpoQuadro, ataque, 0, 0, 64, 64, índice % 16 * 64, Math.floor(índice / 16) * 64);
    }
    poses.push(quadros);
    for (const [f, pose] of quadros.entries()) {
      const quadro = nova(64, 64);
      desenhar(quadro,id,pose.x,pose.y,pose.angulo,f-6);
      if (!pose.atras && !(id === 'azagaia' && f === 8)) {
        // A manopla fecha sobre o cabo na camada dianteira.
        segmento(quadro,[pose.x-1,pose.y],[pose.x+1,pose.y],outline,4);
        segmento(quadro,[pose.x-1,pose.y-1],[pose.x+1,pose.y-1],'91a9b7',2);
      }
      copiar(quadro, folha, 0, 0, 64, 64, f * 64, d * 64);
    }
  }
  ficha.armas[id] = { tempos: estilo.tempos, poses };
  await gravar(new URL(`${id}.png`, pasta), folha);
}
await gravar(new URL('ataque.png', pasta), ataque);
const especificações = ordem.map(id => {
  const { tempos, poses } = ficha.armas[id];
  return `    "${id}": { "tempos": ${JSON.stringify(tempos)}, "poses": [\n${poses.map(p => '      ' + JSON.stringify(p)).join(',\n')}\n    ] }`;
});
await writeFile(new URL('../../src/config/armas-visuais.json', import.meta.url), `{
  "ordem": ${JSON.stringify(ordem)},
  "escudo": ${JSON.stringify(ficha.escudo)},
  "armas": {
${especificações.join(',\n')}
  }
}
`);

const escudo = nova(20,20);
poligono(escudo,[[3,3],[9,1],[16,3],[18,7],[17,13],[10,18],[3,14],[1,8]],outline);
poligono(escudo,[[4,4],[9,2],[15,4],[16,8],[15,12],[10,16],[4,13],[3,8]],steel);
poligono(escudo,[[5,5],[9,4],[13,5],[14,8],[13,12],[10,14],[5,12],[4,8]],wood);
segmento(escudo,[7,5],[7,11],oak);
segmento(escudo,[10,6],[10,11],'80603d');
segmento(escudo,[9,8],[10,9],edge,3);
await gravar(new URL('escudo.png',pasta),escudo);

const itens = await ler('pacotes/armas.png');
for (const [i,id] of ordem.entries()) {
  const ícone = nova(16,16);
  desenhar(ícone,id,id==='arco'||id==='besta' ? 7 : 7,8,-1,-1,id==='arco'||id==='besta'||id==='adaga-sonho' ? 0.6 : 0.39);
  copiar(ícone,itens,0,0,16,16,icones[i]*16,0);
}
quantizar(itens.data)(itens.width,itens.height);
await gravar(new URL('pacotes/armas.png',assets),itens);

const projOrig = await ler('pacotes/projeteis.png');
const muni = await ler('pacotes/municao.png');
for (const [f,id] of [[4,'besta'],[5,'azagaia']]) {
  const p = nova(48,24);
  const icon = nova(24,24);
  const modelo = (q,x,y,s) => {
    if (id === 'azagaia') desenhar(q,'azagaia',x,y,0,-1,s);
    else {
      segmento(q,[x-10*s,y],[x+7*s,y],outline,Math.max(2,Math.round(5*s)));
      segmento(q,[x-9*s,y],[x+6*s,y],oak,Math.max(1,Math.round(2*s)));
      poligono(q,[[x+3*s,y-3*s],[x+9*s,y-3*s],[x+11*s,y-2*s],[x+11*s,y+2*s],[x+9*s,y+3*s],[x+3*s,y+3*s]],steel);
      segmento(q,[x+4*s,y-1],[x+9*s,y-1],edge);
    }
  };
  modelo(p,24,12,1);
  modelo(icon,12,12,0.7);
  copiar(p,projOrig,0,0,48,24,f*48,0);
  copiar(icon,muni,0,0,24,24,f*24,0);
}
quantizar(projOrig.data)(projOrig.width,projOrig.height);
quantizar(muni.data)(muni.width,muni.height);
await gravar(new URL('pacotes/projeteis.png',assets),projOrig);
await gravar(new URL('pacotes/municao.png',assets),muni);

const voo = nova(48 * 8, 48 * 6);
for (let i = 0; i < 6; i++) {
  for (let a = 0; a < 8; a++) {
    const [u,v] = vector(a);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const px = Math.round(23.5 + (x-23.5)*u + (y-23.5)*v);
      const py = Math.round(11.5 - (x-23.5)*v + (y-23.5)*u);
      if (px < 0 || py < 0 || px >= 48 || py >= 24) continue;
      const ix = (py * projOrig.width + i * 48 + px) * 4;
      voo.data.set(projOrig.data.subarray(ix, ix+4), ((i * 48 + y) * voo.width + a * 48 + x) * 4);
    }
  }
}
await gravar(new URL('voo.png',pasta),voo);

const muniUi = nova(16 * 6, 16);
for (let i = 0; i < 6; i++) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const ix = (Math.floor(y * 1.5) * muni.width + i * 24 + Math.floor(x * 1.5)) * 4;
    muniUi.data.set(muni.data.subarray(ix, ix+4), (y * muniUi.width + i * 16 + x) * 4);
  }
}
await gravar(new URL('municao-ui.png',pasta),muniUi);
