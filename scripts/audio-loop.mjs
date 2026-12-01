// Acha o melhor ponto de loop de uma música: node scripts/audio-loop.mjs <arquivo> <fimMin> <fimMax> [inicioMax] [duracaoMin]
// Compara o espectro de ~1,5 s ANTES do ponto de saída (fim) com o de antes do ponto de volta (início): se o som que
// chega é parecido com o que já tocava, a volta não é ouvida. Depois afina no sample (cruzamento por zero com a mesma
// inclinação e forma de onda casada). Imprime os melhores candidatos em segundos e em samples.
import { spawnSync } from 'node:child_process';

const [arquivo, fimMinArg, fimMaxArg, inicioMaxArg = '60', duracaoMinArg = '40', inicioMinArg = '0'] = process.argv.slice(2);
if (!arquivo || !fimMinArg || !fimMaxArg) {
  console.error('uso: node scripts/audio-loop.mjs <arquivo> <fimMin s> <fimMax s> [inicioMax s] [duracaoMin s]');
  process.exit(1);
}
const [fimMin, fimMax, inicioMax, duracaoMin] = [fimMinArg, fimMaxArg, inicioMaxArg, duracaoMinArg].map(Number);

function decodificar(taxa) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', arquivo, '-ac', '1', '-ar', String(taxa), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(String(r.stderr));
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength - (b.byteLength % 4)));
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// Características: 28 bandas log por quadro de 2048 (hop 1200 = 50 ms a 24 kHz).
const taxaBaixa = 24000, quadro = 2048, hop = 1200, bandas = 28;
const baixo = decodificar(taxaBaixa);
const nQuadros = Math.floor((baixo.length - quadro) / hop);
const feat = new Float32Array(nQuadros * bandas);
const janela = Float32Array.from({ length: quadro }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / quadro));
const limites = Array.from({ length: bandas + 1 }, (_, i) => Math.round(Math.pow(1024, i / bandas) * 1.0 + 1));
for (let q = 0; q < nQuadros; q++) {
  const re = new Float64Array(quadro), im = new Float64Array(quadro);
  for (let i = 0; i < quadro; i++) re[i] = baixo[q * hop + i] * janela[i];
  fft(re, im);
  for (let b = 0; b < bandas; b++) {
    let e = 0;
    for (let k = limites[b]; k < Math.max(limites[b] + 1, limites[b + 1]); k++) e += re[k] * re[k] + im[k] * im[k];
    feat[q * bandas + b] = Math.log(1e-9 + e);
  }
}
const seg = 30; // 30 quadros = 1,5 s de contexto
function distancia(a, b) {
  // a, b = quadro final (exclusive) do contexto; menor = mais parecido
  let soma = 0;
  for (let q = 1; q <= seg; q++) {
    const x = (a - q) * bandas, y = (b - q) * bandas;
    const peso = 1 + (seg - q) / seg; // quadros mais perto do ponto contam mais
    for (let k = 0; k < bandas; k++) { const d = feat[x + k] - feat[y + k]; soma += peso * d * d; }
  }
  return soma / (seg * bandas);
}

const quadroDe = s => Math.round(s * taxaBaixa / hop);
const candidatos = [];
for (let fim = quadroDe(fimMin); fim <= quadroDe(fimMax) && fim < nQuadros; fim++) {
  for (let ini = Math.max(seg, quadroDe(Number(inicioMinArg))); ini <= quadroDe(inicioMax); ini++) {
    if ((fim - ini) * hop / taxaBaixa < duracaoMin) break;
    candidatos.push({ ini, fim, d: distancia(ini, fim) });
  }
}
candidatos.sort((x, y) => x.d - y.d);
const melhores = [];
for (const c of candidatos) {
  if (melhores.length >= 6) break;
  if (melhores.every(m => Math.abs(m.ini - c.ini) > 8 || Math.abs(m.fim - c.fim) > 8)) melhores.push(c);
}

// Afinação no sample (48 kHz): procura ±60 ms em volta de cada ponto.
const taxa = 48000;
const alto = decodificar(taxa);
const janelaSamples = 1200; // 25 ms de forma de onda antes do ponto
function afinar(tIni, tFim) {
  const cIni = Math.round(tIni * taxa), cFim = Math.round(tFim * taxa);
  const raio = Math.round(0.06 * taxa);
  let melhor = { erro: Infinity };
  for (let dFim = -raio; dFim <= raio; dFim++) {
    const fim = cFim + dFim;
    if (!(alto[fim - 1] <= 0 && alto[fim] > 0)) continue; // cruzamento por zero subindo
    for (let dIni = -raio; dIni <= raio; dIni++) {
      const ini = cIni + dIni;
      if (!(alto[ini - 1] <= 0 && alto[ini] > 0)) continue;
      let erro = 0, ea = 0, eb = 0;
      for (let i = 1; i <= janelaSamples; i += 2) {
        const a = alto[ini - i], b = alto[fim - i];
        erro += (a - b) * (a - b); ea += a * a; eb += b * b;
      }
      const norma = erro / (ea + eb + 1e-12);
      if (norma < melhor.erro) melhor = { erro: norma, ini, fim };
    }
  }
  return melhor;
}
const duracao = alto.length / taxa;
console.log(`arquivo ${arquivo}: ${duracao.toFixed(2)} s`);
for (const c of melhores) {
  const m = afinar(c.ini * hop / taxaBaixa, c.fim * hop / taxaBaixa);
  if (!Number.isFinite(m.erro)) continue;
  console.log(JSON.stringify({
    inicioS: +(m.ini / taxa).toFixed(4), fimS: +(m.fim / taxa).toFixed(4),
    inicioSample: m.ini, fimSample: m.fim, distanciaEspectral: +c.d.toFixed(3), erroOnda: +m.erro.toFixed(4)
  }));
}

