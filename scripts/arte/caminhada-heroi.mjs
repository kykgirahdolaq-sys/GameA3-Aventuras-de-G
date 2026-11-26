// npm run arte:caminhada: gera o ciclo de caminhada do herói (6 quadros por direção) a partir dos quadros parados
// (quadro 1 de cada direção) de public/assets/arte/pacotes/cavaleiro-sem-arma.png e cavaleiro.png.
// Só move pixels existentes (paleta intacta): pernas separadas por coluna, vão e vêm (e levantam o pé), o tronco afunda
// 1 px só nos quadros de alcance (nunca mais que 1 px de diferença entre quadros), a capa balança. Espada e escudo do cavaleiro.png são a diferença entre
// as duas folhas e acompanham o tronco. Ciclo (quadros 1 a 6): passagem, alcance, contato, passagem, alcance, contato.
// Use --base para ler as folhas de public/assets/arte/pacotes/base/ (cópia dos quadros originais, para regerar sempre igual).
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const dir = new URL('../../public/assets/arte/pacotes/', import.meta.url);
const base = new URL('../../scripts/arte/base-heroi/', import.meta.url);
const T = 64, N = 6;
await mkdir(base, { recursive: true });
for (const f of ['cavaleiro.png', 'cavaleiro-sem-arma.png']) if (!existsSync(new URL(f, base))) await copyFile(new URL(f, dir), new URL(f, base));
const ler = async (f) => PNG.sync.read(await readFile(new URL(f, base)));
const quadro = (png, i) => { const p = new Uint8Array(T * T * 4); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const s = (y * png.width + i * T + x) * 4; p.set(png.data.subarray(s, s + 4), (y * T + x) * 4); } return p; };
const opaco = (p, x, y) => x >= 0 && y >= 0 && x < T && y < T && p[(y * T + x) * 4 + 3] > 40;
const cor = (p, x, y) => p.subarray((y * T + x) * 4, (y * T + x) * 4 + 4);
const capa = (c) => c[0] > c[2] + 6 && c[0] > c[1] + 6; // vinho da capa/penacho (nunca perna)

// por direção (baixo, esquerda, direita, cima): linha onde começam as pernas, se anda de lado, passo, direção do rosto
const cfg = [
  { yh: 41, lado: false, passo: 1, olha: 0 }, { yh: 40, lado: true, passo: 4, olha: -1 }, { yh: 40, lado: true, passo: 4, olha: 1 }, { yh: 44, lado: false, passo: 1, olha: 0 }
];
// fases: [dx P1, levanta P1, dx P2, levanta P2, tronco dy, balanço da barra da capa]
const fases = (c) => { const s = c.passo, m = c.lado ? Math.round(s / 2) : 0, l = c.lado ? 2 : 3, k = c.lado ? 1 : 2;
  return [
    [0, 0, 0, k, 0, 0], [-m, 0, m, l, 1, 1], [s, 0, -s, 1, 0, 2],
    [0, k, 0, 0, 0, 0], [m, l, -m, 0, 1, -1], [-s, 1, s, 0, 0, -2]
  ];
};
const COR = { contorno: [0x15, 0x13, 0x2c, 255], sombra: [0x29, 0x36, 0x4c, 255], meio: [0x45, 0x44, 0x54, 255], luz: [0x68, 0x64, 0x75, 255], bota: [0x3b, 0x20, 0x2d, 255] };

// perna de lado: quadril (hx, yh) → joelho → pé (fx, fy), desenhada com contorno, miolo e luz
function pernaLado(pon, hx, yh, fx, fy, olha, perto) {
  const kx = hx + (fx - hx) * 0.45 + olha * 1.5, ky = yh + (fy - yh) * 0.5 - 1;
  const trecho = (x0, y0, x1, y1, r, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) if (Math.hypot(xx - x, yy - y) <= r) pon(xx, yy, c); } };
  const corpo = perto ? [COR.meio, COR.luz] : [COR.sombra, COR.meio];
  const pe = (c, folga) => { for (let y = fy - 1 + folga; y <= fy + folga; y++) for (let x = fx - 2 + (olha < 0 ? -2 : 0); x <= fx + 2 + (olha > 0 ? 2 : 0); x++) pon(x, y, c); };
  trecho(hx, yh, kx, ky, 2.6, COR.contorno); trecho(kx, ky, fx, fy - 1, 2.4, COR.contorno); pe(COR.contorno, 1);
  trecho(hx, yh, kx, ky, 1.5, corpo[0]); trecho(kx, ky, fx, fy - 1, 1.3, corpo[0]);
  trecho(hx - olha * 0.7, yh, kx - olha * 0.7, ky, 0.5, corpo[1]); trecho(kx - olha * 0.7, ky, fx - olha * 0.7, fy - 2, 0.5, corpo[1]);
  pe(COR.bota, 0); if (perto) for (let x = fx - 1; x <= fx + 1; x++) pon(x, fy, COR.meio);
}

function gerar(corpo, acess, d) {
  const c = cfg[d], f = fases(c), pes = (() => { for (let y = T - 1; y >= 0; y--) for (let x = 0; x < T; x++) if (opaco(corpo, x, y)) return y; return 0; })();
  const perna = new Uint8Array(T * T);
  let x0 = T, x1 = -1;
  for (let y = c.yh; y <= pes; y++) for (let x = 0; x < T; x++) if (opaco(corpo, x, y) && !capa(cor(corpo, x, y))) { perna[y * T + x] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const meio = (x0 + x1) / 2; let corte = Math.round(meio), melhor = 1e9;
  for (let x = Math.round(meio) - 3; x <= Math.round(meio) + 3; x++) { let n = 0; for (let y = c.yh; y <= pes; y++) n += perna[y * T + x]; if (n < melhor) { melhor = n; corte = x; } }
  const alt = Math.max(1, pes - c.yh);
  return f.map(([dx1, up1, dx2, up2, tdy, hem]) => {
    const out = new Uint8Array(T * T * 4);
    const pon = (x, y, c4) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < T && y < T) out.set(c4, (y * T + x) * 4); };
    // frente/costas: perna é a peça original, encolhida na vertical (pé sobe) para parecer dobrada
    const peca = (up, lado) => { const altura = alt + 1 - up;
      for (let yd = c.yh; yd <= pes - up; yd++) { const ys = Math.min(pes, c.yh + Math.round((yd - c.yh) * (alt + 1) / altura));
        for (let x = 0; x < T; x++) { if (!perna[ys * T + x] || (lado === 0 ? x >= corte : x < corte)) continue; pon(x + (lado === 0 ? Math.abs(dx1) : -Math.abs(dx2)), yd, cor(corpo, x, ys)); } } };
    const tronco = () => {
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (opaco(corpo, x, y) && !perna[y * T + x]) {
        const baixo = y >= c.yh;
        if (baixo && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => opaco(corpo, x + a, y + b)).length < 2) continue; // pixel solto // capa que desce até a zona das pernas fica parada (não afunda sob o chão)
        const bar = d === 3 && y >= pes - 9 && capa(cor(corpo, x, y)) ? hem : 0;
        pon(x + bar, baixo ? y : y + tdy, cor(corpo, x, y)); }
      for (const [x, y, c4] of acess) pon(x, y + tdy, c4);
    };
    const fundo = () => { for (let y = c.yh - 2; y < c.yh; y++) for (let x = 0; x < T; x++) if (opaco(corpo, x, y)) pon(x, y, cor(corpo, x, y)); };
    if (c.lado) {
      let sx = 0, n = 0; for (let y = c.yh; y < c.yh + 4; y++) for (let x = 0; x < T; x++) if (perna[y * T + x]) { sx += x; n++; }
      const hx = Math.round(sx / Math.max(1, n)), yq = c.yh + 1;
      fundo(); tronco();
      // perna de trás (P2) primeiro, a de perto (P1) por cima
      pernaLado(pon, hx, yq, hx + dx2, pes - up2, c.olha, false);
      pernaLado(pon, hx, yq, hx + dx1, pes - up1, c.olha, true);
    } else if (d === 3) { peca(up1, 0); peca(up2, 1); fundo(); tronco(); }
    else { fundo(); tronco(); peca(up1, 0); peca(up2, 1); }
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { // sem pixel solto (o arte:check recusa)
      if (!opaco(out, x, y)) continue;
      let viz = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && opaco(out, x + a, y + b)) viz++;
      if (!viz) out[(y * T + x) * 4 + 3] = 0; }
    return out;
  });
}

const sem = await ler('cavaleiro-sem-arma.png'), arm = await ler('cavaleiro.png');
const saidas = { 'cavaleiro-sem-arma.png': new PNG({ width: T * N * 4, height: T }), 'cavaleiro.png': new PNG({ width: T * N * 4, height: T }) };
for (const d of [0, 1, 2, 3]) {
  const b = quadro(sem, d * N), a = quadro(arm, d * N);
  const acess = [];
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { if (!opaco(a, x, y)) continue; const i = (y * T + x) * 4;
    if (!opaco(b, x, y) || a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) acess.push([x, y, a.slice(i, i + 4)]); }
  for (const [nome, ac] of [['cavaleiro-sem-arma.png', []], ['cavaleiro.png', acess]]) {
    const qs = gerar(b, ac, d);
    qs.forEach((p, q) => { const png = saidas[nome]; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const s = (y * T + x) * 4, o = (y * png.width + (d * N + q) * T + x) * 4; png.data.set(p.subarray(s, s + 4), o); } });
  }
}
for (const [nome, png] of Object.entries(saidas)) await sharp(png.data, { raw: { width: png.width, height: png.height, channels: 4 } }).png({ palette: true, colours: 64, dither: 0, compressionLevel: 9 }).toFile(new URL(nome, dir).pathname.replace(/^\/(\w:)/, '$1').replaceAll('%20', ' '));
console.log('caminhada do herói gerada (6 quadros por direção) em public/assets/arte/pacotes/');
