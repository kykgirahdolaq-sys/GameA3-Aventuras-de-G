// Gera a folha do Troll-chefe GRAKKAR (pixel art original, só cores da paleta do jogo).
// 16 quadros de 64×64: 4 direções (baixo, esquerda, direita, cima) × 4 quadros, como as outras criaturas.
// Troll azul gigante, cristais de gelo nas costas e ombros, cabelo e barba pretos, presas, correntes e
// braçadeiras de metal, machado enorme com cabeça de dragão de gelo. Esboço PROVISÓRIO: refazer a mão depois.
// Uso: node scripts/arte/troll-chefe.mjs  (depois: npm run arte:atlas)
import { writeFile } from 'node:fs/promises';
import { gravarIndexado, rampas as p } from './paleta.mjs';
import { assets } from './mapas.mjs';

const L = 64;
const N = 4;
const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
const pele = p.ceu; // [0] contorno … [4] luz, [5] gelo claro
const cabelo = p.pedra;

class Quadro {
  constructor() { this.d = Array(L * L).fill(null); }
  px(x, y, cor) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < L && y < L) this.d[y * L + x] = cor; }
  rect(x, y, w, h, cor) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, cor); }
  // Elipse com 3 tons: sombra embaixo/direita, base, luz em cima/esquerda (luz vem de cima à esquerda).
  elipse(cx, cy, rx, ry, rampa, base = 2) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        const luz = -dx * 0.55 - dy * 0.75;
        this.px(x, y, rampa[luz > 0.45 ? base + 1 : luz < -0.35 ? base - 1 : base]);
      }
    }
  }
  tri(a, b, c, rampa) {
    const [minX, maxX] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])];
    const [minY, maxY] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
        const w0 = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area;
        const w1 = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        this.px(x, y, rampa[w0 > 0.5 ? 3 : w1 > 0.5 ? 1 : 2]);
      }
    }
  }
  linha(x0, y0, x1, y1, cor, grossura = 1) {
    const passos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= passos; i++) this.rect(x0 + (x1 - x0) * i / passos, y0 + (y1 - y0) * i / passos, grossura, grossura, cor);
  }
  // Cristal de gelo: losango alongado apontando para (tx, ty) a partir da base (bx, by).
  cristal(bx, by, tx, ty, larg = 3) {
    const dx = tx - bx, dy = ty - by, n = Math.hypot(dx, dy) || 1;
    const nx = -dy / n * larg, ny = dx / n * larg;
    this.tri([bx - nx, by - ny], [bx + nx, by + ny], [tx, ty], [p.ceu[3], p.ceu[3], p.ceu[4], p.ceu[5]]);
    this.px(tx, ty, p.ceu[5]);
    this.px((bx + tx) / 2 - nx / 3, (by + ty) / 2 - ny / 3, p.ceu[5]);
  }
  // Machado: cabo, cabeça de dragão e lâmina de gelo, em coordenadas locais (u ao longo do cabo, v ao lado).
  machado(hx, hy, graus, comprimento, espelhar = 1) {
    const a = graus * Math.PI / 180;
    const ux = Math.sin(a), uy = -Math.cos(a);
    const vx = Math.cos(a) * espelhar, vy = Math.sin(a) * espelhar;
    for (let y = 0; y < L; y++) {
      for (let x = 0; x < L; x++) {
        const rx = x - hx, ry = y - hy;
        const u = rx * ux + ry * uy;
        const v = rx * vx + ry * vy;
        const topo = comprimento;
        let cor = null;
        if (u >= -6 && u <= topo && Math.abs(v) <= 1.3) cor = v < 0 ? p.madeira[2] : p.madeira[1];
        if (u >= topo * 0.55 && u <= topo * 0.55 + 4 && Math.abs(v) <= 2) cor = p.metal[1];
        const cu = topo + 1;
        const cabeca = ((u - cu) / 6.5) ** 2 + (v / 4.6) ** 2;
        if (cabeca <= 1) cor = v < -1.5 || u > cu + 2 ? p.metal[2] : p.metal[1];
        if (((u - cu - 5) / 3.2) ** 2 + ((v - 1) / 2.2) ** 2 <= 1) cor = (u + v) % 2 ? p.ceu[5] : p.ceu[4];
        if (Math.abs(u - (cu + 1)) < 0.8 && Math.abs(v + 2) < 0.8) cor = p.ceu[5];
        const ext = ((u - (topo - 3)) / 9) ** 2 + ((v - 6) / 12) ** 2;
        const interior = ((u - (topo - 5)) / 9) ** 2 + ((v - 4) / 8.5) ** 2;
        if (ext <= 1 && interior > 1 && v > 2) cor = ext > 0.72 ? p.ceu[5] : p.ceu[4];
        else if (ext <= 1 && v > 2 && interior > 0.7) cor = p.metal[1];
        if (cor) this.px(x, y, cor);
      }
    }
  }
  contorno(cor) {
    const copia = [...this.d];
    for (let y = 0; y < L; y++) {
      for (let x = 0; x < L; x++) {
        if (copia[y * L + x]) continue;
        const vizinho = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < L && ny < L && copia[ny * L + nx];
        });
        if (vizinho) this.d[y * L + x] = cor;
      }
    }
  }
}

// Parâmetros de cada um dos 4 quadros: balanço do corpo, passada e ângulo do machado.
const poses = [
  { bob: 0, passo: 0, machado: 0 },
  { bob: -1, passo: 2, machado: 5 },
  { bob: 0, passo: 0, machado: -8 },
  { bob: -1, passo: -2, machado: 10 }
];

function frente(q, { bob, passo, machado }, costas) {
  const y0 = bob;
  // pernas e botas
  for (const [lado, dir] of [[18, 1], [36, -1]]) {
    const dy = passo * dir * 0.5;
    q.elipse(lado + 5, 51 + y0 + dy, 6, 8, pele, 2);
    q.rect(lado - 1, 56 + y0 + dy, 12, 5, p.couro[1]);
    q.rect(lado - 1, 56 + y0 + dy, 12, 1, p.metal[2]);
    q.rect(lado, 60 + y0 + dy, 10, 1, p.couro[0]);
  }
  // tanga de couro e cinto de metal
  q.rect(21, 42 + y0, 22, 9, p.couro[1]);
  q.rect(21, 42 + y0, 22, 2, p.metal[1]);
  q.rect(30, 42 + y0, 4, 3, p.metal[3]);
  for (let i = 0; i < 4; i++) q.rect(22 + i * 6, 49 + y0, 2, 3, p.couro[2]);
  // tronco
  q.elipse(32, 31 + y0, 14, 12, pele, 2);
  if (!costas) {
    q.elipse(26, 28 + y0, 5, 4, pele, 3);
    q.elipse(38, 28 + y0, 5, 4, pele, 3);
    q.linha(28, 34 + y0, 36, 34 + y0, pele[1]);
    q.linha(28, 38 + y0, 36, 38 + y0, pele[1]);
  } else {
    q.linha(32, 22 + y0, 32, 40 + y0, pele[1]);
  }
  // corrente cruzando o peito
  for (let i = 0; i < 12; i++) q.px(22 + i * 1.6, 25 + y0 + i * 1.1 + (i % 2), p.metal[i % 2 ? 2 : 3]);
  // ombros e cristais
  q.elipse(14, 24 + y0, 8, 7, pele, 2);
  q.elipse(50, 24 + y0, 8, 7, pele, 2);
  q.cristal(10, 20 + y0, 5, 9 + y0);
  q.cristal(16, 18 + y0, 15, 6 + y0, 3);
  q.cristal(48, 18 + y0, 46, 5 + y0, 3);
  q.cristal(54, 21 + y0, 59, 11 + y0);
  q.cristal(26, 14 + y0, 22, 2 + y0, 3);
  q.cristal(37, 14 + y0, 41, 2 + y0, 3);
  // braços e braçadeiras de metal com gelo
  q.elipse(11, 36 + y0, 5, 9, pele, 2);
  q.elipse(53, 36 + y0, 5, 9, pele, 2);
  q.rect(6, 36 + y0, 10, 5, p.metal[1]);
  q.rect(6, 36 + y0, 10, 1, p.metal[3]);
  q.rect(48, 36 + y0, 10, 5, p.metal[1]);
  q.rect(48, 36 + y0, 10, 1, p.metal[3]);
  q.px(10, 38 + y0, p.ceu[5]); q.px(53, 38 + y0, p.ceu[5]);
  q.elipse(51, 46 + y0, 4, 3, pele, 2); // punho que segura o cabo
  // cabeça: cabelo atrás, rosto, barba na frente
  const hx = 32, hy = 14 + y0;
  q.elipse(hx, hy - 2, 10, 8, cabelo, 1);
  if (!costas) {
    q.elipse(hx, hy + 1, 7, 6, pele, 2);
    q.rect(hx - 6, hy - 6, 12, 3, cabelo[1]); // franja
    q.rect(hx - 6, hy - 6, 6, 1, cabelo[2]);
    q.rect(hx - 4, hy - 1, 3, 2, p.ceu[5]); // olhos brilhantes
    q.rect(hx + 2, hy - 1, 3, 2, p.ceu[5]);
    q.rect(hx - 5, hy - 2, 4, 1, pele[0]); q.rect(hx + 2, hy - 2, 4, 1, pele[0]); // sobrancelhas
    q.elipse(hx, hy + 8, 7, 5, cabelo, 1); // barba
    q.rect(hx - 2, hy + 11, 4, 4, cabelo[0]);
    q.rect(hx - 4, hy + 3, 2, 3, p.osso[4]); // presas
    q.rect(hx + 2, hy + 3, 2, 3, p.osso[4]);
    q.rect(hx - 1, hy + 3, 2, 1, p.couro[1]);
  } else {
    q.elipse(hx, hy + 5, 8, 8, cabelo, 1);
  }
  q.machado(costas ? 12 : 51, 47 + y0, costas ? -(machado + 8) : machado - 8, 31, costas ? -1 : 1);
}

function lado(q, { bob, passo, machado }) {
  // Troll virado para a direita; a esquerda é o espelho.
  const y0 = bob;
  for (const [x, dir] of [[22, 1], [32, -1]]) {
    const dy = passo * dir * 0.5;
    q.elipse(x + 4, 51 + y0 + dy, 5, 8, pele, 2);
    q.rect(x - 2, 56 + y0 + dy, 12, 5, p.couro[1]);
    q.rect(x - 2, 56 + y0 + dy, 12, 1, p.metal[2]);
    q.rect(x - 1, 60 + y0 + dy, 11, 1, p.couro[0]);
  }
  q.rect(22, 42 + y0, 18, 9, p.couro[1]);
  q.rect(22, 42 + y0, 18, 2, p.metal[1]);
  q.elipse(29, 31 + y0, 12, 12, pele, 2);
  for (let i = 0; i < 10; i++) q.px(21 + i * 1.5, 24 + y0 + i * 1.2 + (i % 2), p.metal[i % 2 ? 2 : 3]);
  // corcunda com cristais atrás
  q.elipse(20, 24 + y0, 7, 7, pele, 2);
  q.cristal(16, 20 + y0, 8, 11 + y0, 3);
  q.cristal(20, 17 + y0, 17, 4 + y0, 3);
  q.cristal(25, 16 + y0, 28, 3 + y0, 3);
  q.cristal(13, 25 + y0, 3, 21 + y0);
  q.elipse(40, 26 + y0, 6, 6, pele, 2); // ombro da frente
  q.cristal(42, 21 + y0, 45, 10 + y0, 3);
  q.elipse(42, 37 + y0, 5, 8, pele, 2);
  q.rect(37, 36 + y0, 10, 5, p.metal[1]);
  q.rect(37, 36 + y0, 10, 1, p.metal[3]);
  q.px(41, 38 + y0, p.ceu[5]);
  q.elipse(46, 45 + y0, 4, 3, pele, 2);
  // cabeça de perfil
  const hx = 38, hy = 14 + y0;
  q.elipse(hx - 3, hy - 1, 9, 8, cabelo, 1);
  q.elipse(hx + 1, hy + 1, 6, 6, pele, 2);
  q.rect(hx - 4, hy - 5, 10, 3, cabelo[1]);
  q.rect(hx + 3, hy - 1, 3, 2, p.ceu[5]);
  q.elipse(hx + 2, hy + 8, 6, 5, cabelo, 1);
  q.rect(hx - 2, hy + 11, 4, 3, cabelo[0]);
  q.rect(hx + 5, hy + 3, 2, 3, p.osso[4]);
  q.machado(47, 46 + y0, machado * 0.6 - 4, 32, 1);
}

const arquivoLargura = N * N * L;
const dados = Buffer.alloc(arquivoLargura * L * 4);
// ordem das direções: baixo, esquerda, direita, cima
const desenhos = [
  (q, pose) => frente(q, pose, false),
  (q, pose) => lado(q, pose),
  (q, pose) => lado(q, pose),
  (q, pose) => frente(q, pose, true)
];
for (const [direcao, desenhar] of desenhos.entries()) {
  for (const [i, pose] of poses.entries()) {
    const q = new Quadro();
    desenhar(q, pose);
    if (direcao === 1) { // espelha para a esquerda
      for (let y = 0; y < L; y++) {
        const linha = q.d.slice(y * L, (y + 1) * L).reverse();
        linha.forEach((cor, x) => { q.d[y * L + x] = cor; });
      }
    }
    q.contorno(p.ceu[0]);
    const ox = (direcao * N + i) * L;
    q.d.forEach((cor, k) => {
      if (!cor) return;
      dados.set([...rgb(cor), 255], ((Math.floor(k / L)) * arquivoLargura + ox + k % L) * 4);
    });
  }
}
await gravarIndexado(new URL('arte/pacotes/troll-chefe.png', assets), dados, arquivoLargura, L);
console.log('troll-chefe.png gerado.');
void writeFile;
