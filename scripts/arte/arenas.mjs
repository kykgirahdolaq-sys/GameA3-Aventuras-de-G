// Gera as 3 arenas ampliadas (ruinas, cume, sonho): mapa Tiled, fundo e miniatura.
// Visual PROVISÓRIO: tudo sai de código com a paleta do jogo; o fundo definitivo será pintado depois.
// Estrutura de cada arena: área dos monstros → passagem → sala do chefe (grande).
// Uso: npm run arte:arenas   (não rode `arte:paleta` nem `arte:mapas` depois: eles restauram o fundo antigo)
import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { gravarIndexado, rampas } from './paleta.mjs';
import { assets, colisao, imagemColisao, lerMapa } from './mapas.mjs';

const T = 32;
const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
const hash = (x, y, k = 0) => {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// Retângulos em tiles: [x, y, largura, altura]. `livre` abre chão; `bloco` fecha de novo (pilar, lava, abismo).
const arenas = {
  ruinas: {
    tema: 'cripta', largura: 50, altura: 60,
    sala: [12, 3, 26, 16], corredor: [24, 19, 3, 3],
    area: [3, 22, 44, 36],
    livre: [],
    bloco: [
      // cantos da sala do chefe
      [12, 3, 2, 2], [36, 3, 2, 2], [12, 17, 2, 2], [36, 17, 2, 2],
      // paredes em serpente da área dos monstros (lacuna à direita em cima, à esquerda embaixo)
      [3, 31, 34, 2], [13, 42, 34, 2],
      // pilares
      [9, 25, 2, 2], [39, 25, 2, 2], [18, 27, 2, 2], [31, 27, 2, 2],
      [8, 37, 2, 2], [19, 37, 2, 2], [31, 37, 2, 2], [42, 37, 2, 2],
      [9, 49, 2, 2], [20, 52, 2, 2], [30, 52, 2, 2], [40, 49, 2, 2]
    ],
    entrada: [25, 56], chefe: [25, 9], saida: [25, 4],
    monstros: [
      ['rato', 8, 29], ['rato', 41, 29], ['goblin', 14, 24], ['goblin', 35, 24], ['esqueleto', 24, 28],
      ['lobo', 41, 35], ['orc', 26, 36], ['esqueleto', 6, 39], ['troll', 36, 40], ['rato', 14, 47],
      ['goblin', 36, 48], ['orc', 26, 46]
    ],
    chefeEspecie: 'troll-chefe'
  },
  cume: {
    tema: 'cinzas', largura: 54, altura: 64,
    sala: [13, 3, 28, 18], corredor: [16, 21, 3, 3],
    area: [3, 24, 48, 37],
    livre: [],
    bloco: [
      // lava nos cantos da sala do chefe
      [13, 3, 3, 3], [38, 3, 3, 3], [13, 18, 3, 3], [38, 18, 3, 3],
      // lagos de lava e rochas na área dos monstros
      [10, 30, 10, 5], [30, 28, 15, 4], [22, 40, 12, 6], [6, 48, 9, 5], [38, 46, 11, 5],
      [26, 27, 2, 2], [8, 40, 2, 2], [44, 38, 2, 2], [18, 54, 2, 2], [32, 56, 2, 2], [5, 27, 2, 2], [46, 55, 2, 2]
    ],
    liquido: [
      [13, 3, 3, 3], [38, 3, 3, 3], [13, 18, 3, 3], [38, 18, 3, 3],
      [10, 30, 10, 5], [30, 28, 15, 4], [22, 40, 12, 6], [6, 48, 9, 5], [38, 46, 11, 5]
    ],
    entrada: [45, 59], chefe: [27, 10], saida: [27, 5],
    monstros: [
      ['orc', 9, 26], ['lobo', 24, 26], ['troll', 40, 25], ['lobo', 14, 38], ['orc', 36, 36],
      ['esqueleto', 28, 35], ['troll', 18, 47], ['lobo', 44, 43], ['orc', 30, 52], ['esqueleto', 10, 57]
    ],
    chefeEspecie: 'dragao'
  },
  sonho: {
    tema: 'sonho', largura: 56, altura: 60,
    sala: [10, 3, 36, 16], corredor: [26, 19, 3, 3],
    area: [4, 22, 48, 35],
    livre: [],
    bloco: [
      [10, 3, 2, 2], [44, 3, 2, 2], [10, 17, 2, 2], [44, 17, 2, 2],
      [12, 28, 8, 6], [36, 28, 8, 6], [24, 38, 8, 5], [10, 46, 8, 5], [38, 46, 8, 5],
      [6, 24, 2, 2], [48, 24, 2, 2], [26, 30, 3, 2], [4, 40, 2, 2], [50, 40, 2, 2], [22, 52, 2, 2], [33, 52, 2, 2]
    ],
    liquido: [
      [12, 28, 8, 6], [36, 28, 8, 6], [24, 38, 8, 5], [10, 46, 8, 5], [38, 46, 8, 5]
    ],
    entrada: [27, 54], chefe: [28, 10], saida: [28, 5],
    monstros: [
      ['esqueleto', 8, 27], ['lobo', 46, 27], ['esqueleto', 28, 35], ['lobo', 8, 42], ['esqueleto', 48, 44], ['orc', 28, 47]
    ],
    chefeEspecie: 'velak'
  }
};

// Cores por tema (todas da paleta de 58 cores).
const p = rampas;
const temas = {
  cripta: {
    vazio: p.pedra[0], chao: [p.pedra[2], p.pedra[1], p.pedra[3]], junta: p.pedra[0], musgo: p.grama[1], osso: p.osso[3],
    face: [p.madeira[1], p.madeira[2], p.madeira[0], p.madeira[3]], topo: [p.pedra[3], p.pedra[2], p.pedra[1]],
    liquido: [p.lava[1], p.lava[2], p.lava[3]], fogo: p.lava[4]
  },
  cinzas: {
    vazio: p.pedra[0], chao: [p.pedra[1], p.pedra[0], p.pedra[2]], junta: p.pedra[0], musgo: p.lava[1], osso: p.osso[2],
    face: [p.pedra[2], p.pedra[1], p.pedra[0], p.lava[1]], topo: [p.pedra[2], p.pedra[1], p.lava[0]],
    liquido: [p.lava[2], p.lava[3], p.lava[4]], fogo: p.lava[5]
  },
  sonho: {
    vazio: p.sonho[0], chao: [p.sonho[1], p.sonho[2], p.sonho[0]], junta: p.sonho[0], musgo: p.sonho[3], osso: p.sonho[4],
    face: [p.sonho[2], p.sonho[3], p.sonho[1], p.sonho[4]], topo: [p.sonho[4], p.sonho[3], p.sonho[2]],
    liquido: [p.sonho[0], p.sonho[1], p.sonho[5]], fogo: p.sonho[5]
  }
};

function montar(nome, spec) {
  const { largura, altura } = spec;
  // 0 = parede, 1 = chão, 2 = líquido/abismo (bloqueado, mas desenhado como líquido)
  const grade = Array.from({ length: altura }, () => Array(largura).fill(0));
  const abrir = ([x, y, w, h]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grade[j][i] = 1; };
  const fechar = ([x, y, w, h], valor = 0) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grade[j][i] = valor; };
  abrir(spec.sala); abrir(spec.corredor); abrir(spec.area);
  for (const b of spec.bloco) fechar(b, 0);
  for (const l of spec.liquido ?? []) fechar(l, 2);
  return grade;
}

function verificar(nome, spec, grade) {
  const { largura, altura } = spec;
  const livre = (x, y) => x >= 0 && y >= 0 && x < largura && y < altura && grade[y][x] === 1;
  const [ex, ey] = spec.entrada;
  const visto = new Set([`${ex},${ey}`]);
  const fila = [[ex, ey]];
  if (!livre(ex, ey)) throw new Error(`${nome}: entrada em parede`);
  for (const [x, y] of fila) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (livre(x + dx, y + dy) && !visto.has(k)) { visto.add(k); fila.push([x + dx, y + dy]); }
    }
  }
  for (const [especie, x, y] of spec.monstros) {
    if (!visto.has(`${x},${y}`)) throw new Error(`${nome}: ${especie} em (${x},${y}) não alcançável`);
  }
  for (const [rotulo, [x, y]] of [['chefe', spec.chefe], ['saida', spec.saida]]) {
    if (!visto.has(`${x},${y}`)) throw new Error(`${nome}: ${rotulo} em (${x},${y}) não alcançável`);
  }
  // Sala do chefe: maior retângulo livre contínuo (mínimo 20×14).
  const [sx, sy, sw, sh] = spec.sala;
  let melhor = [0, 0];
  for (let w = 1; w <= sw; w++) {
    for (let h = 1; h <= sh; h++) {
      if (w * h <= melhor[0] * melhor[1]) continue;
      for (let y = sy; y + h <= sy + sh; y++) {
        for (let x = sx; x + w <= sx + sw; x++) {
          let ok = true;
          for (let j = y; ok && j < y + h; j++) for (let i = x; i < x + w; i++) if (grade[j][i] !== 1) { ok = false; break; }
          if (ok) { melhor = [w, h]; }
        }
      }
    }
  }
  if (melhor[0] < 20 || melhor[1] < 14) throw new Error(`${nome}: sala do chefe com só ${melhor[0]}×${melhor[1]} livres`);
  // A passagem fecha o corredor inteiro (largura do corredor = largura da passagem).
  console.log(`${nome}: ${largura}×${altura}, alcançáveis ${visto.size}, maior retângulo livre da sala ${melhor[0]}×${melhor[1]}`);
}

function pintar(spec, grade) {
  const t = temas[spec.tema];
  const { largura, altura } = spec;
  const W = largura * T;
  const H = altura * T;
  const dados = Buffer.alloc(W * H * 4);
  const pixel = (x, y, hex) => dados.set([...rgb(hex), 255], (y * W + x) * 4);
  const tipo = (x, y) => (x < 0 || y < 0 || x >= largura || y >= altura ? 0 : grade[y][x]);
  const bloco = (tx, ty, f) => {
    for (let py = 0; py < T; py++) for (let px = 0; px < T; px++) pixel(tx * T + px, ty * T + py, f(px, py));
  };
  for (let ty = 0; ty < altura; ty++) {
    for (let tx = 0; tx < largura; tx++) {
      const c = tipo(tx, ty);
      const norte = tipo(tx, ty - 1);
      const sul = tipo(tx, ty + 1);
      const vizinhoLivre = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
        .some(([dx, dy]) => tipo(tx + dx, ty + dy) === 1);
      const r = (px, py, k) => hash(tx * T + px, ty * T + py, k);
      if (c === 1) {
        bloco(tx, ty, (px, py) => {
          const ruido = r(px >> 2, py >> 2, 1);
          let cor = ruido < 0.18 ? t.chao[1] : ruido > 0.86 ? t.chao[2] : t.chao[0];
          if (px === 31 || py === 31) cor = t.junta;
          if (r(px, py, 2) > 0.994) cor = t.musgo;
          return cor;
        });
        if (hash(tx, ty, 9) > 0.965) {
          const ox = 6 + Math.floor(hash(tx, ty, 10) * 16);
          const oy = 8 + Math.floor(hash(tx, ty, 11) * 14);
          for (let i = 0; i < 6; i++) pixel(tx * T + ox + i, ty * T + oy + (i >> 1), t.osso);
        }
      } else if (c === 2) {
        const borda = (dx, dy) => tipo(tx + dx, ty + dy) !== 2;
        bloco(tx, ty, (px, py) => {
          const onda = Math.sin((tx * T + px) / 5 + (ty * T + py) / 7);
          let cor = onda > 0.6 ? t.liquido[2] : onda > -0.2 ? t.liquido[1] : t.liquido[0];
          if (r(px, py, 3) > 0.985) cor = t.fogo;
          if ((px < 2 && borda(-1, 0)) || (px > 29 && borda(1, 0)) || (py < 2 && borda(0, -1)) || (py > 29 && borda(0, 1))) cor = t.vazio;
          return cor;
        });
      } else if (!vizinhoLivre) {
        bloco(tx, ty, () => t.vazio);
      } else if (sul === 1) {
        // face da parede (tijolos), vista de frente
        bloco(tx, ty, (px, py) => {
          if (py < 3) return t.topo[0];
          const linha = Math.floor((py - 3) / 8);
          const deslocado = (px + (linha % 2) * 8) % 16;
          if ((py - 3) % 8 === 7 || deslocado === 15) return t.face[2];
          if (py < 5) return t.face[3];
          return r(px >> 1, py >> 1, 4) > 0.8 ? t.face[1] : t.face[0];
        });
      } else {
        // topo da parede (visto de cima)
        bloco(tx, ty, (px, py) => {
          if (norte === 1 && py < 3) return t.topo[0];
          return r(px >> 2, py >> 2, 5) > 0.75 ? t.topo[2] : t.topo[1];
        });
      }
    }
  }
  return { dados, W, H };
}

function mapa(nome, spec, grade) {
  const base = lerMapa(nome);
  const { largura, altura } = spec;
  const objetos = Array(largura * altura).fill(0);
  grade.forEach((linha, y) => linha.forEach((c, x) => { if (c !== 1) objetos[y * largura + x] = 5; }));
  const acima = base.layers.find(l => l.name === 'acima');
  const gids = [...new Set(acima.data.filter(Boolean))].sort((a, b) => a - b);
  const [alto, animado] = gids; // alto = pedras altas, animado = tocha/lava/cristal (quadros[0])
  const luz = Array(largura * altura).fill(0);
  // Tochas/brasas/cristais animados nas faces de parede voltadas ao chão, a cada ~9 tiles.
  for (let y = 0; y < altura - 1; y++) {
    for (let x = 0; x < largura; x++) {
      if (grade[y][x] === 0 && grade[y + 1][x] === 1 && (x * 7 + y * 13) % 9 === 0 && hash(x, y, 21) > 0.35) luz[y * largura + x] = animado;
    }
  }
  base.width = largura;
  base.height = altura;
  for (const l of base.layers) {
    if (l.type !== 'tilelayer') continue;
    l.width = largura; l.height = altura;
    l.data = l.name === 'objetos' ? objetos : l.name === 'acima' ? luz : Array(largura * altura).fill(0);
  }
  const centro = ([x, y]) => ({ x: x * T + 16, y: y * T + 16 });
  let id = 1;
  const ponto = (name, [x, y]) => ({
    id: id++, name, type: '', point: true, x: centro([x, y]).x, y: centro([x, y]).y, width: 0, height: 0, rotation: 0, visible: true, properties: []
  });
  const retangulo = (name, [x, y, w, h]) => ({
    id: id++, name, type: '', x: x * T, y: y * T, width: w * T, height: h * T, rotation: 0, visible: true, properties: []
  });
  const grupo = nomeCamada => base.layers.find(l => l.name === nomeCamada);
  grupo('spawns').objects = [ponto('player', spec.entrada)];
  // O chefe nasce pelo objeto da camada `monstros` (a espécie do chefe) na posição do objeto `chefe`.
  grupo('monstros').objects = [
    ...spec.monstros.map(([especie, x, y]) => ponto(especie, [x, y])),
    ponto(spec.chefeEspecie, spec.chefe)
  ];
  const [cx, cy, cw, ch] = spec.corredor;
  grupo('arena').objects = [
    ponto('entrada', spec.entrada),
    retangulo('passagem', [cx, cy + 1, cw, 1]),
    retangulo('sala-chefe', spec.sala),
    ponto('chefe', spec.chefe),
    ponto('saida', spec.saida)
  ];
  base.nextobjectid = id;
  return { base, luz, animado, alto };
}

for (const [nome, spec] of Object.entries(arenas)) {
  const grade = montar(nome, spec);
  verificar(nome, spec, grade);
  const { dados, W, H } = pintar(spec, grade);
  const { base, luz, animado } = mapa(nome, spec, grade);
  // Acende as tochas no fundo para a miniatura também.
  luz.forEach((gid, i) => {
    if (!gid) return;
    const tx = (i % spec.largura) * T;
    const ty = Math.floor(i / spec.largura) * T;
    const cor = rgb(temas[spec.tema].fogo);
    for (let py = 8; py < 20; py++) for (let px = 13; px < 19; px++) dados.set([...cor, 255], ((ty + py) * W + tx + px) * 4);
  });
  void animado;
  await gravarIndexado(new URL(`arte/${nome}.png`, assets), dados, W, H);
  const mini = await sharp(dados, { raw: { width: W, height: H, channels: 4 } })
    .resize(spec.largura * 3, spec.altura * 3, { kernel: 'nearest', fit: 'fill' }).ensureAlpha().raw().toBuffer();
  // Reamostragem por vizinho mais próximo mantém só cores do fundo (todas da paleta).
  await gravarIndexado(new URL(`arte/${nome}-mini.png`, assets), mini, spec.largura * 3, spec.altura * 3);
  await writeFile(new URL(`maps/${nome}.json`, assets), JSON.stringify(base) + '\n');
  const antes = new URL('../../docs/arte/antes-depois/antes/', import.meta.url);
  await writeFile(new URL(`estrutura-${nome}.json`, antes), JSON.stringify({
    width: base.width, height: base.height, tilewidth: base.tilewidth, tileheight: base.tileheight,
    colisao: colisao(base).map(Number).join(''),
    objetos: base.layers.filter(camada => camada.type === 'objectgroup')
  }));
  await writeFile(new URL(`colisao-${nome}.png`, antes), imagemColisao(base));
}
console.log('Arenas geradas.');
