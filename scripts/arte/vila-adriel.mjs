// Refino da Vila de Adriel (etapa A.6). Reproduzível: `node scripts/arte/vila-adriel.mjs`.
// Lê `cidade.json` + `tiles/adriel.png` (que não mudam de arte) e gera:
//   public/assets/arte/vila-chao.png    chão assado (pedra variada, musgo, caminho marcado, bordas de penhasco)
//   public/assets/arte/vila-frente.png  adereços acima das casas e abaixo do herói (barris, cercas, postes, cristais...)
//   public/assets/arte/vila-copas.png   galhos e beirais que passam por cima do herói
//   public/assets/arte/cidade-mini.png  minimapa novo
//   public/assets/maps/cidade-ambiente.json  luzes, fumaça, bandeiras e placas (lido por src/ui/VilaAmbiente.ts)
// e ajusta em `cidade.json` só a colisão (casas fechadas, entradas abertas, bordas) e a posição dos NPCs.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const raiz = new URL('../../', import.meta.url);
const caminho = (p) => fileURLToPath(new URL(p, raiz));
const T = 32;
const mapa = JSON.parse(readFileSync(caminho('public/assets/maps/cidade.json'), 'utf8'));
const LW = mapa.width, LH = mapa.height, PW = LW * T, PH = LH * T;
const camada = (n) => mapa.layers.find((l) => l.name === n);
const chao = camada('chao').data, vila = camada('vila').data, obj = camada('objetos').data;
const BLOQ = 5; // gid do tile de colisão (vale id 4, ge_collide)

// ---------- utilitários ----------
const hex = (s) => [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
const h2 = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const lerp = (a, b, t) => a + (b - a) * t;
function vn(x, y, s, semente = 0) { // ruído de valor suave
  const fx = x / s, fy = y / s, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const u = tx * tx * (3 - 2 * tx), v = ty * ty * (3 - 2 * ty);
  return lerp(lerp(h2(x0, y0, semente), h2(x0 + 1, y0, semente), u), lerp(h2(x0, y0 + 1, semente), h2(x0 + 1, y0 + 1, semente), u), v);
}
const novo = () => new Uint8Array(PW * PH * 4);
const pix = (b, x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= PW || y >= PH) return; const i = (y * PW + x) * 4; b[i] = c[0]; b[i + 1] = c[1]; b[i + 2] = c[2]; b[i + 3] = 255; };
const ler = (b, x, y) => { const i = (y * PW + x) * 4; return b[i + 3] ? [b[i], b[i + 1], b[i + 2]] : null; };
const rect = (b, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pix(b, x + i, y + j, c); };
const disco = (b, cx, cy, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) pix(b, cx + i, cy + j, c); };

const C = Object.fromEntries(Object.entries({
  pedraL: '636871', pedraM: '5b6069', pedraE: '525862', junta: '49505a', brilho: '7b808d', brilho2: '8d92a0',
  laje: '737885', lajeM: '6b717c', lajeL: '7e8491', lajeJ: '3d434e', fundo: '313644',
  musgo: '3a5a45', musgoL: '4b6e50', musgoE: '2f4a3a', trinca: '3a4048',
  grama: '334d46', gramaE: '2d453d', gramaS: '293e3b', gramaL: '4d5e5a', flor: 'a37b73', flor2: '71705b',
  madeira: '6b4a32', madeiraL: '8a6544', madeiraE: '4d3626', madeiraS: '2d1f1a', ferro: '2d3340', ferroL: '4a5160',
  ambar: 'e29d42', ambarL: 'ffd27a', ambarE: 'a85f2a',
  pinho: '1b2e2d', pinhoM: '25403a', pinhoL: '2f5048', tronco: '3b2a22',
  cripta: '57e99c', criptaE: '2f7a55', criptaS: '1f4a3a', pico: 'ff6838', picoE: '8a3a22', picoS: '3a2028', basalto: '2a2a33', basaltoL: '3d3d49',
  covil: 'c488ff', covilE: '7f6bd6', covilS: '4a3a8a', cristalL: 'e6d2ff', osso: 'd8d2bd', ossoE: '9b947f',
  toldo: '2f4a66', toldoL: '4f6f8e', pano: '9b2f3a', panoL: 'c24a55'
}).map(([k, v]) => [k, hex(v)]));

// ---------- tileset original ----------
const ts = await sharp(caminho('public/assets/tiles/adriel.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const tsPix = (id, x, y) => { const i = (((id >> 4) * 32 + y) * 512 + (id & 15) * 32 + x) * 4; return ts.data[i + 3] < 128 ? null : [ts.data[i], ts.data[i + 1], ts.data[i + 2]]; };
const GID = 74;
const tipoDe = (id) => id < 0 ? 'x' : id < 2 || (id >= 18 && id <= 33) ? 'pedra' : id < 6 ? 'escada' : id < 10 ? 'grama' : id < 14 ? 'penhasco' : 'agua';

// ---------- colisão: casas fechadas, entradas abertas ----------
const idx = (x, y) => y * LW + x;
const ABRIR = [[21, 22], [22, 22], [23, 22], [35, 22], [36, 22], [37, 22], [38, 22], [39, 22], [40, 22], [35, 23], [36, 23], [37, 23], [38, 23], [39, 23], [40, 23], [21, 23], [22, 23], [23, 23]]; // entradas do ferreiro e da casa do guarda
for (const [x, y] of ABRIR) obj[idx(x, y)] = 0;
let fechados = 0;
for (let i = 0; i < obj.length; i++) if (vila[i] && !obj[i]) { obj[i] = BLOQ; fechados++; }
const livre = (x, y) => x >= 0 && y >= 0 && x < LW && y < LH && !obj[idx(x, y)];
const cidadeTipo = (x, y) => (ABRIR.some(([a, b]) => a === x && b === y) ? 'pedra' : tipoDe(chao[idx(x, y)] - GID));

// ---------- NPCs na frente do próprio prédio ----------
const npcs = camada('npcs').objects;
const moverNpc = (nome, tx, ty) => { const o = npcs.find((n) => n.name === nome); o.x = tx * T + 16; o.y = ty * T + 16; };
moverNpc('ferreiro', 22, 22);   // junto à porta da forja de Bram
moverNpc('guarda', 38, 22);     // diante da casa do guarda

// ---------- campo de pedra suavizado (sem quinas retas) ----------
const mascara = new Float32Array(PW * PH);
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const t = cidadeTipo(x >> 5, y >> 5);
  mascara[y * PW + x] = t === 'pedra' || t === 'escada' ? 1 : 0;
}
function borrar(src, r) {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), n = 2 * r + 1;
  for (let y = 0; y < PH; y++) {
    let s = 0; for (let x = -r; x <= r; x++) s += src[y * PW + Math.min(PW - 1, Math.max(0, x))];
    for (let x = 0; x < PW; x++) { tmp[y * PW + x] = s / n; s += src[y * PW + Math.min(PW - 1, x + r + 1)] - src[y * PW + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < PW; x++) {
    let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(PH - 1, Math.max(0, y)) * PW + x];
    for (let y = 0; y < PH; y++) { out[y * PW + x] = s / n; s += tmp[Math.min(PH - 1, y + r + 1) * PW + x] - tmp[Math.max(0, y - r) * PW + x]; }
  }
  return out;
}
const F = borrar(borrar(mascara, 7), 5);
const ehPedra = new Uint8Array(PW * PH);
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const tipo = cidadeTipo(x >> 5, y >> 5);
  if (tipo === 'escada') continue;
  const lim = 0.5 + (vn(x, y, 9, 1) - 0.5) * 0.34 + (vn(x, y, 3, 2) - 0.5) * 0.12;
  ehPedra[y * PW + x] = F[y * PW + x] > lim ? 1 : 0;
}

// ---------- caminho marcado (waypoints + Dijkstra que prefere o centro) ----------
const dist = new Float32Array(LW * LH).fill(99);
{ // distância (em células) até o bloqueio mais próximo
  const q = []; for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (!livre(x, y)) { dist[idx(x, y)] = 0; q.push([x, y]); }
  for (let k = 0; k < q.length; k++) { const [x, y] = q[k]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= LW || ny >= LH) continue; if (dist[idx(nx, ny)] > dist[idx(x, y)] + 1) { dist[idx(nx, ny)] = dist[idx(x, y)] + 1; q.push([nx, ny]); } } }
}
function caminhoEntre(a, b) {
  const custo = new Float64Array(LW * LH).fill(1e9), de = new Int32Array(LW * LH).fill(-1);
  const fila = [[0, a[0], a[1]]]; custo[idx(a[0], a[1])] = 0;
  while (fila.length) {
    fila.sort((p, q) => q[0] - p[0]); const [c, x, y] = fila.pop();
    if (x === b[0] && y === b[1]) break; if (c > custo[idx(x, y)]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = x + dx, ny = y + dy; if (!livre(nx, ny)) continue;
      if (dx && dy && (!livre(x + dx, y) || !livre(x, y + dy))) continue;
      const n = c + (dx && dy ? 1.41 : 1) * (1 + 3 * Math.max(0, 3 - dist[idx(nx, ny)]));
      if (n < custo[idx(nx, ny)]) { custo[idx(nx, ny)] = n; de[idx(nx, ny)] = idx(x, y); fila.push([n, nx, ny]); }
    }
  }
  const pts = []; let k = idx(b[0], b[1]);
  if (de[k] < 0 && !(a[0] === b[0] && a[1] === b[1])) throw new Error(`sem caminho de ${a} a ${b}`);
  while (k >= 0) { pts.push([(k % LW) * T + 16, ((k / LW) | 0) * T + 16]); k = de[k]; }
  return pts.reverse();
}
const spawn = camada('spawns').objects[0];
const portais = camada('portais').objects.filter((o) => o.name.startsWith('praca-')).sort((p, q) => p.name.localeCompare(q.name));
const tilePt = (o) => [Math.floor(o.x / T), Math.floor(o.y / T)];
const topoEscada = (() => { let melhor = null; for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (cidadeTipo(x, y) === 'escada' && livre(x, y) && (!melhor || y < melhor[1])) melhor = [x, y]; return melhor; })();
const baseEscada = (() => { let melhor = null; for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (cidadeTipo(x, y) === 'escada' && livre(x, y) && (!melhor || y > melhor[1])) melhor = [x, y]; return melhor; })();
const rotas = [];
const cadeia = [tilePt(spawn), [23, 23], [33, 21], [38, 22], baseEscada, topoEscada];
for (let i = 0; i + 1 < cadeia.length; i++) rotas.push(caminhoEntre(cadeia[i], cadeia[i + 1]));
const pracaMeio = tilePt(portais[1] ?? portais[0]);
const rotasPraca = portais.map((p) => { const [px, py] = tilePt(p); return [[topoEscada[0], topoEscada[1]], [topoEscada[0], py + 1], [px, py + 1], [px, py]].map(([x, y]) => [x * T + 16, y * T + 16]); });
function suavizar(pts, passes = 6) {
  let p = pts;
  for (let k = 0; k < passes; k++) p = p.map((q, i) => { if (i === 0 || i === p.length - 1) return q; const a = p[i - 1], b = p[i + 1]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
  return p;
}
const faixa = new Uint8Array(PW * PH); // 1 = caminho marcado
for (const r of [...rotas.map((q) => suavizar(q)), ...rotasPraca]) {
  const p = r;
  for (let i = 0; i + 1 < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let s = 0; s <= n; s++) {
      const cx = lerp(x0, x1, s / n), cy = lerp(y0, y1, s / n);
      for (let j = -9; j <= 9; j++) for (let k = -9; k <= 9; k++) if (j * j + k * k <= 81) { const X = Math.round(cx + k), Y = Math.round(cy + j); if (X >= 0 && Y >= 0 && X < PW && Y < PH) faixa[Y * PW + X] = 1; }
    }
  }
}

// ---------- chão ----------
const chaoImg = novo();
// tabela de lajes (pedra comum e caminho marcado)
function tabelaLajes(hMin, hVar, wMin, wVar, sem) {
  const linhas = []; let y = -((h2(sem, 9) * hMin) | 0), r = 0;
  while (y < PH + 20) { const h = hMin + ((h2(r, sem) * hVar) | 0); const xs = []; let x = -((h2(r, sem + 1) * wMin) | 0) - 4; while (x < PW + 20) { xs.push(x); x += wMin + ((h2(r * 31 + xs.length, sem + 2) * wVar) | 0); } linhas.push({ y, h, xs }); y += h; r++; }
  return linhas;
}
const lajesA = tabelaLajes(7, 4, 9, 7, 11), lajesB = tabelaLajes(12, 3, 16, 8, 23);
function achaLaje(tab, x, y) {
  let lo = 0, hi = tab.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tab[m].y <= y) lo = m; else hi = m - 1; }
  const L = tab[lo]; let a = 0, b = L.xs.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (L.xs[m] <= x) a = m; else b = m - 1; }
  return { L, r: lo, i: a, lx: x - L.xs[a], ly: y - L.y, w: (L.xs[a + 1] ?? L.xs[a] + 12) - L.xs[a] };
}
const TONS = [C.pedraL, C.pedraM, [0x69, 0x6f, 0x79], C.pedraE];
function pedraPixel(x, y, borda) {
  const z = vn(x, y, 150, 5) * 0.7 + vn(x, y, 55, 6) * 0.3; // zona: 4 variações de piso
  const variante = z < 0.34 ? 0 : z < 0.5 ? 1 : z < 0.66 ? 2 : 3; // 0 gasta · 1 normal · 2 musgosa · 3 rachada
  if (faixa[y * PW + x]) {
    const { r, i, lx, ly } = achaLaje(lajesB, x, y);
    const base = [C.laje, C.lajeM, C.lajeL][(h2(r, i, 3) * 3) | 0];
    if (lx === 0 || ly === 0) return C.lajeJ;
    if (ly === 1 || lx === 1) return C.brilho2;
    if (h2(x, y, 4) < 0.04) return C.lajeL;
    if (variante === 2 && vn(x, y, 5, 8) > 0.74 && h2(x, y, 9) < 0.5) return C.musgoL;
    return base;
  }
  const { r, i, lx, ly, L } = achaLaje(lajesA, x, y);
  const ult = ly === L.h - 1;
  let c = TONS[(h2(r, i, 1) * 4) | 0];
  if (variante === 0 && h2(r, i, 7) < 0.55) c = C.pedraL;
  if (lx === 0 || ly === 0) c = C.junta;
  else if (ly === 1 && lx > 1) c = variante === 0 ? C.brilho2 : C.brilho;
  else if (lx === 1) c = C.brilho;
  else if (ult) c = C.pedraE;
  else if (h2(x, y, 3) < 0.05) c = h2(x, y, 5) < 0.5 ? C.pedraE : C.pedraL;
  const tapete = vn(x, y, 6, 8);
  if (variante === 2) {
    if ((lx === 0 || ly === 0) && tapete > 0.45) c = C.musgoE;
    else if (tapete > 0.62 && h2(x, y, 11) < 0.55) c = tapete > 0.8 ? C.musgoL : C.musgo;
  }
  if (variante === 3) { const f = Math.abs(vn(x, y, 14, 12) - 0.5); if (f < 0.018) c = C.trinca; else if (f < 0.03 && h2(x, y, 13) < 0.35) c = C.junta; }
  // musgo nas bordas da praça
  const f = F[y * PW + x];
  if (f < 0.8 && vn(x, y, 5, 14) > 0.5 && h2(x, y, 15) < 0.6) c = vn(x, y, 3, 16) > 0.5 ? C.musgo : C.musgoE;
  return c;
}
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const tx = x >> 5, ty = y >> 5, id = chao[idx(tx, ty)] - GID, tipo = cidadeTipo(tx, ty);
  let c;
  if (tipo === 'escada') c = tsPix(id, x & 31, y & 31);
  else if (ehPedra[y * PW + x]) c = pedraPixel(x, y);
  else if (tipo === 'pedra') c = tsPix(6 + ((h2(tx, ty, 4) * 4) | 0), x & 31, y & 31); // canto da pedra fora da máscara → grama
  else c = tsPix(id, x & 31, y & 31);
  pix(chaoImg, x, y, c ?? C.grama);
}
// contorno da pedra e franja de grama
const naPedra = (x, y) => x >= 0 && y >= 0 && x < PW && y < PH && ehPedra[y * PW + x] === 1;
const bordas = [];
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  if (naPedra(x, y)) { if (!naPedra(x - 1, y) || !naPedra(x + 1, y) || !naPedra(x, y - 1) || !naPedra(x, y + 1)) bordas.push([x, y, 0]); }
  else if (cidadeTipo(x >> 5, y >> 5) !== 'escada' && (naPedra(x - 1, y) || naPedra(x + 1, y) || naPedra(x, y - 1) || naPedra(x, y + 1))) bordas.push([x, y, 1]);
}
for (const [x, y, fora] of bordas) {
  if (!fora) pix(chaoImg, x, y, h2(x, y, 20) < 0.3 ? C.musgoE : C.junta);
  else if (cidadeTipo(x >> 5, y >> 5) === 'grama' || cidadeTipo(x >> 5, y >> 5) === 'pedra') pix(chaoImg, x, y, C.gramaS);
}
// tufos de grama invadindo a borda da pedra (quebram a linha reta)
for (const [x, y, fora] of bordas) if (fora && h2(x, y, 21) < 0.22) { pix(chaoImg, x, y, C.gramaL); pix(chaoImg, x - 1, y - 1, C.grama); pix(chaoImg, x + 1, y - 1, C.gramaE); }
// grama: manchas de tom, tufos e flores
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const c = ler(chaoImg, x, y); if (!c || ehPedra[y * PW + x] || cidadeTipo(x >> 5, y >> 5) !== 'grama') continue;
  if (c[0] === C.grama[0] && c[1] === C.grama[1] && c[2] === C.grama[2]) {
    const t = vn(x, y, 22, 30); if (t < 0.24) pix(chaoImg, x, y, C.gramaE); else if (t > 0.78 && h2(x, y, 31) < 0.4) pix(chaoImg, x, y, [0x3a, 0x56, 0x4c]);
  }
}
for (let n = 0; n < 380; n++) { const x = (h2(n, 1, 40) * PW) | 0, y = (h2(n, 2, 40) * PH) | 0; if (cidadeTipo(x >> 5, y >> 5) === 'grama' && !naPedra(x, y)) { pix(chaoImg, x, y, C.flor); if (h2(n, 3, 40) < 0.5) pix(chaoImg, x + 1, y, C.flor2); } }

// ---------- praça: marcas arcanas sob os três portais ----------
const estilos = [
  { // praca-1 Cripta (verde, runas, musgo)
    ring: C.criptaE, ponto: C.cripta, sombra: C.criptaS },
  { // praca-2 Pico (brasa, rachaduras)
    ring: C.picoE, ponto: C.pico, sombra: C.picoS },
  { // praca-3 Covil (cristal violeta)
    ring: C.covilS, ponto: C.covil, sombra: C.covilE }
];
portais.forEach((p) => {
  const ordem = Number(p.properties.find((q) => q.name === 'ordem').value), e = estilos[ordem - 1];
  const cx = Math.floor(p.x / T) * T + 16, cy = Math.floor(p.y / T) * T + 16;
  for (let a = 0; a < 360; a += 1) {
    const r = a * Math.PI / 180, vivo = (a % 24) < 14;
    for (const [raio, cor] of [[22, e.ring], [17, e.ring]]) if (vivo || raio === 22) pix(chaoImg, cx + Math.cos(r) * raio, cy + Math.sin(r) * raio * 0.62, cor);
    if (a % 30 === 0) { const X = cx + Math.cos(r) * 20, Y = cy + Math.sin(r) * 20 * 0.62; pix(chaoImg, X, Y, e.ponto); pix(chaoImg, X + 1, Y, e.ponto); pix(chaoImg, X, Y - 1, e.sombra); }
  }
  if (ordem === 2) for (let k = 0; k < 7; k++) { const a = h2(k, 5, 50) * 6.28, r0 = 6 + h2(k, 6, 50) * 4, r1 = r0 + 7 + h2(k, 7, 50) * 8; for (let s = r0; s < r1; s++) pix(chaoImg, cx + Math.cos(a) * s, cy + Math.sin(a) * s * 0.6 + 2, s % 3 ? C.picoE : C.pico); }
  if (ordem === 3) for (let k = 0; k < 5; k++) { const a = h2(k, 5, 51) * 6.28, d = 8 + h2(k, 6, 51) * 8, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6; pix(chaoImg, x, y - 2, C.cristalL); pix(chaoImg, x, y - 1, C.covil); pix(chaoImg, x, y, C.covilE); pix(chaoImg, x + 1, y, C.covilS); }
  if (ordem === 1) for (let k = 0; k < 6; k++) { const a = h2(k, 5, 52) * 6.28, d = 6 + h2(k, 6, 52) * 14, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.6; pix(chaoImg, x, y, C.cripta); pix(chaoImg, x + 1, y, C.criptaE); pix(chaoImg, x, y + 1, C.criptaS); }
});

// ---------- borda do mapa: penhasco e mata ----------
const anel = new Uint8Array(PW * PH);
const larg = (x, y) => 38 + 40 * vn(x, y, 70, 60) + 12 * vn(x, y, 15, 61);
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  const d = Math.min(x, y, PW - 1 - x, PH - 1 - y); if (d < larg(x, y)) anel[y * PW + x] = 1;
}
for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
  if (!anel[y * PW + x]) continue;
  const d = Math.min(x, y, PW - 1 - x, PH - 1 - y);
  let c = tsPix(10 + ((h2(x >> 5, y >> 5, 70) * 4) | 0), x & 31, y & 31) ?? C.fundo;
  const escuro = d < 14 ? 2 : d < 28 ? 1 : 0;
  if (escuro) c = c.map((v) => Math.round(v * (escuro === 2 ? 0.55 : 0.78)));
  pix(chaoImg, x, y, c);
}
for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) {
  if (!anel[y * PW + x]) continue;
  if (!anel[y * PW + x + 1] || !anel[y * PW + x - 1] || !anel[(y + 1) * PW + x] || !anel[(y - 1) * PW + x]) pix(chaoImg, x, y, C.basaltoL);
  if (!anel[(y - 1) * PW + x] && ehPedra[(y - 1) * PW + x] === 0) pix(chaoImg, x, y - 1, [0x13, 0x1a, 0x24]);
}
function pinheiro(buf, cx, base, h, esc = 1) {
  rect(buf, cx - 1, base - 4, 3, 5, C.tronco);
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const topo = base - h + (t * h * 0.78) / tiers, alt = h * 0.42, larg0 = 5 + t * 4 * esc;
    for (let j = 0; j < alt; j++) { const w = Math.round(1 + (larg0 * j) / alt); for (let i = -w; i <= w; i++) pix(buf, cx + i, topo + j, i < -w / 3 ? C.pinhoL : i > w / 2 ? C.pinho : C.pinhoM); }
    for (let i = -larg0; i <= larg0; i += 3) pix(buf, cx + i, topo + alt, C.pinho);
  }
}
const arvores = [];
for (let x = 10; x < PW - 10; x += 22 + ((h2(x, 1, 80) * 18) | 0)) {
  for (const lado of ['t', 'b']) { const dd = larg(x, lado === 't' ? 0 : PH - 1) ; arvores.push([x, lado === 't' ? Math.min(PH, dd + 8) : PH - dd + 10, 30 + ((h2(x, 2, 81) * 14) | 0)]); }
}
for (let y = 10; y < PH - 10; y += 22 + ((h2(y, 3, 80) * 18) | 0)) { arvores.push([larg(0, y) + 6, y + 8, 30 + ((h2(y, 4, 81) * 12) | 0)]); arvores.push([PW - larg(PW - 1, y) - 6, y + 8, 30 + ((h2(y, 5, 81) * 12) | 0)]); }
arvores.sort((a, b) => a[1] - b[1]);
for (const [x, base, h] of arvores) { const px = x | 0; if (px > 4 && px < PW - 4 && anel[Math.min(PH - 1, base | 0) * PW + px]) pinheiro(chaoImg, px, base | 0, h); }

// ---------- adereços (frente) e galhos (copas) ----------
const frente = novo(), copas = novo();
function barril(b, x, y) { // x,y = pé do barril
  rect(b, x - 5, y - 12, 11, 13, C.madeira); rect(b, x - 4, y - 13, 9, 1, C.madeiraL); rect(b, x - 5, y - 12, 2, 12, C.madeiraL); rect(b, x + 3, y - 11, 3, 11, C.madeiraE);
  rect(b, x - 5, y - 9, 11, 1, C.ferro); rect(b, x - 5, y - 4, 11, 1, C.ferro); rect(b, x - 4, y, 9, 1, C.madeiraS);
}
function caixote(b, x, y, s = 13) {
  rect(b, x - s / 2, y - s, s, s, C.madeira); rect(b, x - s / 2, y - s, s, 1, C.madeiraL); rect(b, x - s / 2, y - 1, s, 1, C.madeiraS);
  rect(b, x - s / 2, y - s, 1, s, C.madeiraE); rect(b, x + s / 2 - 1, y - s, 1, s, C.madeiraE);
  for (let i = 1; i < s - 1; i++) { pix(b, x - s / 2 + i, y - s + i, C.madeiraE); pix(b, x + s / 2 - 1 - i, y - s + i, C.madeiraE); }
}
function cerca(b, x0, x1, y) {
  rect(b, x0, y - 7, x1 - x0, 1, C.madeiraL); rect(b, x0, y - 4, x1 - x0, 1, C.madeira); rect(b, x0, y - 3, x1 - x0, 1, C.madeiraS);
  for (let x = x0; x <= x1 - 2; x += 12) { rect(b, x, y - 10, 3, 11, C.madeira); rect(b, x, y - 10, 1, 11, C.madeiraL); rect(b, x + 2, y - 10, 1, 11, C.madeiraE); pix(b, x + 1, y - 11, C.madeiraL); }
}
function poste(b, x, y, altura = 38) { // poste de lanterna: x = centro, y = pé
  rect(b, x - 1, y - altura, 3, altura, C.ferro); rect(b, x - 1, y - altura, 1, altura, C.ferroL);
  rect(b, x - 3, y - 3, 7, 3, C.ferro); rect(b, x - 4, y - altura - 9, 9, 9, C.ferro);
  rect(b, x - 3, y - altura - 8, 7, 7, [0x5a, 0x34, 0x20]); rect(b, x - 2, y - altura - 7, 5, 5, C.ambar); rect(b, x - 1, y - altura - 6, 3, 3, C.ambarL);
  rect(b, x - 5, y - altura - 10, 11, 2, C.ferro); pix(b, x, y - altura - 11, C.ferroL);
}
function mastro(b, x, y, altura = 46) { rect(b, x, y - altura, 2, altura, C.madeira); rect(b, x, y - altura, 1, altura, C.madeiraL); rect(b, x - 1, y - altura - 2, 4, 3, C.ambar); rect(b, x - 2, y - 2, 6, 3, C.junta); }
function pedregulho(b, x, y, w, h, cor, luz) { for (let j = 0; j < h; j++) { const ww = Math.round(w * Math.sqrt(1 - Math.pow((j - h * 0.6) / (h * 0.75), 2) * 0.9)); for (let i = -ww; i <= ww; i++) pix(b, x + i, y - h + j, i < -ww / 3 && j < h * 0.55 ? luz : j > h * 0.75 ? C.junta : cor); } }
function cristal(b, x, y, h, cor, luz, esc) { for (let j = 0; j < h; j++) { const w = Math.max(0, Math.round((h - j) * 0.28)); for (let i = -w; i <= w; i++) pix(b, x + i, y - j, i < 0 ? luz : i > 0 ? esc : cor); } pix(b, x, y - h, C.cristalL); }
function arbusto(b, x, y, w) { for (let j = 0; j < 9; j++) for (let i = -w; i <= w; i++) { const t = (i * i) / (w * w) + Math.pow((j - 5) / 5, 2); if (t < 1) pix(b, x + i, y - 9 + j, j < 3 && i < 0 ? C.musgoL : j > 6 ? C.pinho : t > 0.7 ? C.gramaE : C.musgo); } for (let k = 0; k < 3; k++) pix(b, x - w + 2 + k * 4, y - 6 + (k % 2) * 2, C.flor); }
const pe = (tx, ty, dx = 16, dy = 30) => [tx * T + dx, ty * T + dy];
const exigeBloqueado = (tx, ty, nome) => { if (livre(tx, ty)) throw new Error(`adereço ${nome} em célula livre (${tx},${ty})`); };
const luzesExtras = [], chamas = [], bandeiras = [];

// barracas, barris e caixotes junto às casas (células bloqueadas)
for (const [tx, ty, tipo, n] of [[29, 21, 'barril', 2], [35, 21, 'caixote', 2], [29, 20, 'caixote', 1], [24, 23, 'barril', 0], [10, 28, 'barril', 0], [12, 29, 'caixote', 0]]) {
  if (n === 0) continue; // posições de reserva
  exigeBloqueado(tx, ty, tipo);
  const [x, y] = pe(tx, ty);
  if (tipo === 'barril') { barril(frente, x - 6, y); barril(frente, x + 7, y - 2); } else { caixote(frente, x - 5, y, 12); if (n > 1) { caixote(frente, x + 7, y, 12); caixote(frente, x + 1, y - 12, 11); } }
}
// cerca embaixo da entrada da casa do guarda e ao lado da forja
exigeBloqueado(36, 24, 'cerca'); exigeBloqueado(40, 24, 'cerca');
cerca(frente, 35 * T + 2, 37 * T - 2, 25 * T - 6); cerca(frente, 40 * T + 2, 42 * T - 2, 25 * T - 6);
// postes de lanterna ao longo do caminho (células bloqueadas rente à pedra)
const postes = [[27, 22], [34, 21], [41, 20], [44, 11], [60, 12], [43, 8], [61, 8]];
for (const [tx, ty] of postes) {
  if (livre(tx, ty)) continue; // se a célula for caminho, pula (não bloqueia o herói)
  const [x, y] = pe(tx, ty, 16, 30); poste(frente, x, y);
  chamas.push({ x, y: y - 38 - 4, tipo: 'lanterna' });
}
// mastros de bandeira na praça (a bandeira em si é animada em tempo real)
for (const [tx, ty, cor] of [[44, 10, 0xff6838], [61, 10, 0x57e99c], [49, 8, 0xc488ff]]) {
  if (livre(tx, ty)) continue; const [x, y] = pe(tx, ty, 16, 30); mastro(frente, x, y, 54); bandeiras.push({ x: x + 2, y: y - 52, cor });
}
// pedregulhos e arbustos na grama bloqueada junto ao caminho
let n = 0;
for (let ty = 3; ty < LH - 2; ty++) for (let tx = 2; tx < LW - 2; tx++) {
  if (livre(tx, ty) || cidadeTipo(tx, ty) !== 'grama' || vila[idx(tx, ty)]) continue;
  const vizinhoLivre = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => livre(tx + a, ty + b));
  if (!vizinhoLivre) continue;
  const r = h2(tx, ty, 90); if (r > 0.09) continue;
  const [x, y] = pe(tx, ty, 8 + ((h2(tx, ty, 91) * 16) | 0), 24 + ((h2(tx, ty, 92) * 6) | 0)); n++;
  if (r < 0.04) pedregulho(frente, x, y, 6 + ((h2(tx, ty, 93) * 4) | 0), 7, C.pedraM, C.pedraL); else arbusto(frente, x, y, 8 + ((h2(tx, ty, 94) * 4) | 0));
}
// base dos portais: cristais (Covil), basalto com veios (Pico), ossos e musgo (Cripta)
const [p1, p2, p3] = ['praca-1', 'praca-2', 'praca-3'].map((nm) => portais.find((o) => o.name === nm));
const baseDe = (o) => [Math.floor(o.x / T) * T + 16, (Math.floor(o.y / T) - 1) * T + 26];
{ const [x, y] = baseDe(p3); for (const [dx, h, a] of [[-30, 18, 0], [-24, 11, 1], [28, 17, 0], [34, 10, 1]]) cristal(frente, x + dx, y, h, C.covilE, C.covil, C.covilS); }
{ const [x, y] = baseDe(p2); for (const dx of [-34, 30]) { pedregulho(frente, x + dx, y, 8, 11, C.basalto, C.basaltoL); for (let k = 0; k < 6; k++) pix(frente, x + dx - 3 + k, y - 8 + ((k * 2) % 5), C.pico); } }
{ const [x, y] = baseDe(p1); for (const dx of [-32, 30]) { arbusto(frente, x + dx, y, 9); } for (const dx of [-12, 15]) { rect(frente, x + dx, y - 4, 4, 3, C.osso); pix(frente, x + dx + 1, y - 5, C.osso); pix(frente, x + dx + 2, y - 4, C.ossoE); } }
// galhos de pinheiro pendurados sobre o caminho (passam por cima do herói)
function galho(b, x, y, dir) { for (let j = 0; j < 7; j++) for (let i = 0; i < 26 - j * 2; i++) { const X = x + dir * i, Y = y + j + Math.round(Math.sin(i / 3) * 1.5) + (i > 14 ? 1 : 0); pix(b, X, Y, j < 2 ? C.pinhoL : j < 5 ? C.pinhoM : C.pinho); } for (let i = 2; i < 24; i += 4) { pix(b, x + dir * i, y + 8, C.pinho); pix(b, x + dir * i, y + 9, C.pinho); } }
const arvoresDaVila = [];
for (let ty = 0; ty < LH; ty++) for (let tx = 0; tx < LW; tx++) { const id = vila[idx(tx, ty)] - GID; if (id >= 70 && id <= 75 && (id & 1) === 0 && !arvoresDaVila.some(([a, b]) => Math.abs(a - tx) < 2 && Math.abs(b - ty) < 3)) arvoresDaVila.push([tx, ty]); }
let galhos = 0;
for (const [tx, ty] of arvoresDaVila) {
  if (galhos >= 9) break;
  for (const [dx, dy, dir] of [[-1, 2, -1], [2, 2, 1], [-1, 3, -1], [2, 3, 1]]) {
    const X = tx + dx, Y = ty + dy; if (livre(X, Y) && cidadeTipo(X, Y) === 'pedra' && h2(tx, ty, 95) < 0.9) { galho(copas, X * T + (dir < 0 ? 30 : 2), Y * T - 14, dir); galhos++; break; }
  }
}

// ---------- luzes das janelas (detectadas na arte das casas) ----------
const casas = novo();
for (let ty = 0; ty < LH; ty++) for (let tx = 0; tx < LW; tx++) { const g = vila[idx(tx, ty)]; if (!g) continue; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const c = tsPix(g - GID, x, y); if (c) pix(casas, tx * T + x, ty * T + y, c); } }
const quente = new Uint8Array(PW * PH);
for (let i = 0; i < PW * PH; i++) { if (!casas[i * 4 + 3]) continue; const r = casas[i * 4], g = casas[i * 4 + 1], b = casas[i * 4 + 2]; if (r > 200 && g > 120 && b < 140 && r - b > 90) quente[i] = 1; }
const visto = new Uint8Array(PW * PH), luzes = [];
for (let s = 0; s < PW * PH; s++) {
  if (!quente[s] || visto[s]) continue; const q = [s]; visto[s] = 1; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0, cnt = 0;
  while (q.length) { const k = q.pop(), x = k % PW, y = (k / PW) | 0; cnt++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= PW || ny >= PH) continue; const nk = ny * PW + nx; if (quente[nk] && !visto[nk]) { visto[nk] = 1; q.push(nk); } } }
  if (cnt >= 6 && y0 > 300) luzes.push({ x: Math.round((x0 + x1) / 2), y: Math.round((y0 + y1) / 2), r: Math.max(x1 - x0, y1 - y0) + 1, forte: cnt >= 20 });
}

// ---------- fumaça das chaminés (pontos conferidos nas capturas) ----------
const chispas = [{ x: 754, y: 682 }, { x: 594, y: 810 }];
const fumacas = [{ x: 773, y: 612 }, { x: 614, y: 745 }, { x: 1120, y: 515 }, { x: 416, y: 804 }];
// ---------- placas (texto desenhado pelo jogo) ----------
const placas = [{ x: 6 * T + 16, y: 31 * T + 28, texto: 'ESTALAGEM' }, { x: 16 * T + 16, y: 26 * T + 28, texto: 'OFICINA' }]; // pé do poste
for (const [tx, ty] of [[6, 31], [16, 26]]) exigeBloqueado(tx, ty, 'placa');

// ---------- fecha as bordas na colisão ----------
let borda = 0;
for (let ty = 0; ty < LH; ty++) for (let tx = 0; tx < LW; tx++) {
  if (!livre(tx, ty)) continue; let dentro = 0;
  for (let j = 4; j < 28; j += 12) for (let i = 4; i < 28; i += 12) if (anel[(ty * T + j) * PW + tx * T + i]) dentro++;
  if (dentro >= 2) { obj[idx(tx, ty)] = BLOQ; borda++; }
}
// barricada onde a estrada encontra a borda
{ let fim = null; for (let tx = 0; tx < 8; tx++) if (livre(tx, 34) && (!fim || tx < fim)) fim = tx; if (fim !== null) { const x = fim * T - 52, y = 35 * T - 2; for (let k = 0; k < 4; k++) { rect(frente, x - 6 + k * 12, y - 22 + (k % 2) * 3, 4, 26, C.madeira); rect(frente, x - 6 + k * 12, y - 22 + (k % 2) * 3, 1, 26, C.madeiraL); pix(frente, x - 5 + k * 12, y - 23 + (k % 2) * 3, C.madeiraL); } rect(frente, x - 8, y - 14, 50, 3, C.madeiraL); rect(frente, x - 8, y - 11, 50, 1, C.madeiraS); rect(frente, x - 8, y - 6, 50, 3, C.madeira); rect(frente, x - 8, y - 3, 50, 1, C.madeiraS); bandeiras.push({ x: x + 20, y: y - 22, cor: 0xe29d42, curta: true }); } }

// ---------- conferências ----------
const bfs = (a) => { const v = new Set([idx(...a)]), q = [a]; for (let k = 0; k < q.length; k++) { const [x, y] = q[k]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (livre(nx, ny) && !v.has(idx(nx, ny))) { v.add(idx(nx, ny)); q.push([nx, ny]); } } } return v; };
const alcance = bfs(tilePt(spawn));
for (const o of [...portais, ...npcs]) if (!alcance.has(idx(...tilePt(o)))) throw new Error(`${o.name} ficou inalcançável`);
if (!livre(...tilePt(spawn))) throw new Error('spawn bloqueado');

// ---------- gravação ----------
const gravar = (buf, arq) => sharp(Buffer.from(buf), { raw: { width: PW, height: PH, channels: 4 } }).png({ palette: true, colours: 256, dither: 0 }).toFile(caminho(arq));
const comCasas = Uint8Array.from(chaoImg);
for (let i = 0; i < PW * PH; i++) if (casas[i * 4 + 3]) { comCasas.set(casas.subarray(i * 4, i * 4 + 4), i * 4); }
const sobre = (base, topo) => { const r = Uint8Array.from(base); for (let i = 0; i < PW * PH; i++) if (topo[i * 4 + 3]) r.set(topo.subarray(i * 4, i * 4 + 4), i * 4); return r; };
await gravar(chaoImg, 'public/assets/arte/vila-chao.png');
await gravar(frente, 'public/assets/arte/vila-frente.png');
await gravar(copas, 'public/assets/arte/vila-copas.png');
const tudo = sobre(sobre(comCasas, frente), copas);
await sharp(Buffer.from(tudo), { raw: { width: PW, height: PH, channels: 4 } }).resize(129, 72, { fit: 'fill' }).png({ palette: true }).toFile(caminho('public/assets/arte/cidade-mini.png'));
if (process.argv[2]) await sharp(Buffer.from(tudo), { raw: { width: PW, height: PH, channels: 4 } }).png().toFile(process.argv[2]);
writeFileSync(caminho('public/assets/maps/cidade.json'), JSON.stringify(mapa));
writeFileSync(caminho('public/assets/maps/cidade-ambiente.json'), JSON.stringify({ luzes, fumacas, chispas, bandeiras, placas, chamas }, null, 1));
console.log(`vila: ${fechados} células de casa fechadas, ${borda} de borda, ${luzes.length} luzes, ${n} adereços de grama, ${galhos} galhos`);
