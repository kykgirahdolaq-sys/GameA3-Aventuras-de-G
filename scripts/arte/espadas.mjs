// Recorta as 12 espadas da prancha docs/arte/fontes/espadas.jpg (fundo magenta),
// gera as folhas de mão (640×256, 10 poses × 4 direções) e os ícones de 16×16.
// Rodar depois de `npm run arte:desenhar-armas` e antes de `npm run arte:atlas`.
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado, quantizar } from './paleta.mjs';

// Ordem da prancha: esquerda para a direita, de cima para baixo.
export const espadas = [
  'espada-enferrujada', 'espada-madeira', 'espada',
  'gladio-bronze', 'espada-longa', 'espada-cavaleiro',
  'cimitarra', 'espada-dentada', 'flamberge',
  'lamina-runica', 'espada-sombras', 'espada-fogo-dourado'
];
// O ícone 0 continua sendo a Espada de ferro; as novas entram a partir do 13.
export const iconeDe = id => id === 'espada' ? 0 : 13 + espadas.filter(e => e !== 'espada').indexOf(id);
const comAura = new Set(['espada-sombras', 'espada-fogo-dourado']);

const raiz = new URL('../../', import.meta.url);
const { data: fonte, info } = await sharp(await readFile(new URL('docs/arte/fontes/espadas.jpg', raiz)))
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const px = (x, y) => (y * W + x) * 4;

// Fundo magenta: vermelho e azul altos, verde bem abaixo deles (tolerante ao JPEG).
const magenta = i => {
  const r = fonte[i], g = fonte[i + 1], b = fonte[i + 2];
  return Math.min(r, b) - g > 70 && r > 120 && b > 120;
};
// Brilho de aura da arte original (roxo da sombra, chamas do fogo) não entra na lâmina:
// a aura do jogo é desenhada à parte, em pixel art animada.
const brilhoRoxo = i => {
  const r = fonte[i], g = fonte[i + 1], b = fonte[i + 2];
  return b > 90 && b > g * 1.6 && r > g * 1.1 && b > r * 0.9;
};

function recortar(n) {
  const col = n % 3, lin = Math.floor(n / 3);
  const x0 = Math.round(col * W / 3), x1 = Math.round((col + 1) * W / 3);
  const y0 = Math.round(lin * H / 4), y1 = Math.round((lin + 1) * H / 4);
  const id = espadas[n];
  const cheio = new Uint8Array(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = px(x, y);
    if (magenta(i)) continue;
    if (id === 'espada-sombras' && brilhoRoxo(i)) continue;
    cheio[y * W + x] = 1;
  }
  // Componentes conectados: descarta respingos e partículas soltas.
  const rotulo = new Int32Array(W * H);
  const pecas = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!cheio[y * W + x] || rotulo[y * W + x]) continue;
    const pilha = [[x, y]], pontos = [];
    rotulo[y * W + x] = pecas.length + 1;
    while (pilha.length) {
      const [cx, cy] = pilha.pop();
      pontos.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) continue;
        const k = ny * W + nx;
        if (cheio[k] && !rotulo[k]) { rotulo[k] = pecas.length + 1; pilha.push([nx, ny]); }
      }
    }
    pecas.push(pontos);
  }
  const maior = Math.max(...pecas.map(p => p.length));
  let pontos = pecas.filter(p => p.length > Math.max(120, maior * 0.04)).flat();

  // Eixo principal (PCA) da silhueta.
  const eixo = pts => {
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let xx = 0, xy = 0, yy = 0;
    for (const [x, y] of pts) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
    const a = 0.5 * Math.atan2(2 * xy, xx - yy);
    let u = [Math.cos(a), Math.sin(a)];
    if (u[0] < 0) u = [-u[0], -u[1]]; // cabo à esquerda, ponta à direita
    return { mx, my, u, v: [-u[1], u[0]] };
  };
  let { mx, my, u, v } = eixo(pontos);
  // Lâmina do fogo: as labaredas originais ficam fora de uma faixa estreita em volta do eixo.
  if (id === 'espada-fogo-dourado') {
    const proj = ([x, y]) => [(x - mx) * u[0] + (y - my) * u[1], (x - mx) * v[0] + (y - my) * v[1]];
    const ts = pontos.map(p => proj(p)[0]);
    const t0 = Math.min(...ts), t1 = Math.max(...ts);
    pontos = pontos.filter(p => {
      const [t, s] = proj(p);
      const f = (t - t0) / (t1 - t0);
      const meia = f < 0.36 ? 30 : 15 * (1 - Math.max(0, f - 0.75) * 2.6) + 1;
      return Math.abs(s) <= meia;
    });
    ({ mx, my, u, v } = eixo(pontos));
  }
  const mascara = new Uint8Array(W * H);
  for (const [x, y] of pontos) mascara[y * W + x] = 1;
  let t0 = Infinity, t1 = -Infinity;
  for (const [x, y] of pontos) {
    const t = (x - mx) * u[0] + (y - my) * u[1];
    t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  // Guarda: fatia mais larga na metade do cabo.
  const fatias = new Map();
  for (const [x, y] of pontos) {
    const t = Math.round((x - mx) * u[0] + (y - my) * u[1] - t0);
    const s = (x - mx) * v[0] + (y - my) * v[1];
    const f = fatias.get(t) ?? [Infinity, -Infinity];
    fatias.set(t, [Math.min(f[0], s), Math.max(f[1], s)]);
  }
  const L = t1 - t0;
  let guarda = 0, largura = -1;
  for (let t = Math.round(L * 0.08); t < L * 0.45; t++) {
    const f = fatias.get(t);
    if (f && f[1] - f[0] > largura) { largura = f[1] - f[0]; guarda = t; }
  }
  // A mão fecha no meio da empunhadura, entre o pomo e a guarda.
  const pega = guarda * 0.52;
  const origem = [mx + u[0] * (t0 + pega), my + u[1] * (t0 + pega)];
  const amostra = (a, b) => {
    const x = Math.round(origem[0] + a * u[0] + b * v[0]);
    const y = Math.round(origem[1] + a * u[1] + b * v[1]);
    if (x < 0 || y < 0 || x >= W || y >= H || !mascara[y * W + x]) return null;
    const i = px(x, y);
    const cor = [fonte[i], fonte[i + 1], fonte[i + 2]];
    // A lâmina das sombras é quase preta na prancha; clareia puxando para o roxo do sonho
    // para não virar um borrão na redução.
    if (id === 'espada-sombras') return [cor[0] * 1.5 + 30, cor[1] * 1.2 + 12, cor[2] * 1.7 + 60];
    return cor;
  };
  return { id, amostra, L, pega, guarda };
}

const outline = [0x15, 0x1b, 0x2b];
const couro = [0x47, 0x26, 0x2d];

// Desenha uma espada em `png` com a pega em (hx, hy), girada por `angulo` (radianos).
function desenhar(png, espada, hx, hy, angulo, escala, { contorno = true } = {}) {
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const alcance = Math.ceil((espada.L) * escala) + 2;
  const camada = new Uint8ClampedArray(png.width * png.height * 4);
  const N = 6;
  for (let y = Math.max(0, hy - alcance); y < Math.min(png.height, hy + alcance + 1); y++) {
    for (let x = Math.max(0, hx - alcance); x < Math.min(png.width, hx + alcance + 1); x++) {
      let soma = [0, 0, 0], n = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const dx = x - hx + (i + 0.5) / N - 0.5, dy = y - hy + (j + 0.5) / N - 0.5;
        const a = (dx * c + dy * s) / escala, b = (-dx * s + dy * c) / escala;
        const cor = amostra(espada, a, b);
        if (cor) { soma[0] += cor[0]; soma[1] += cor[1]; soma[2] += cor[2]; n++; }
      }
      if (n / (N * N) < 0.42) continue;
      // Leve reforço de contraste para a arte não ficar lavada na redução.
      const k = (y * png.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) camada[k + ch] = (soma[ch] / n - 128) * 1.12 + 128;
      camada[k + 3] = 255;
    }
  }
  quantizar(camada)(png.width, png.height);
  // A pega sempre existe, mesmo quando o cabo fica fino demais na redução.
  const kp = (hy * png.width + hx) * 4;
  if (!camada[kp + 3]) camada.set([...couro, 255], kp);
  for (let k = 0; k < camada.length; k += 4) if (camada[k + 3]) png.data.set(camada.subarray(k, k + 4), k);
  if (contorno) {
    const cheio = k => png.data[k + 3] === 255;
    const marcar = [];
    for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
      const k = (y * png.width + x) * 4;
      if (cheio(k)) continue;
      const vizinho = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= png.width || ny >= png.height) return false;
        const q = (ny * png.width + nx) * 4;
        return camada[q + 3] === 255;
      });
      if (vizinho) marcar.push(k);
    }
    for (const k of marcar) png.data.set([...outline, 255], k);
  }
}
const amostra = (espada, a, b) => espada.amostra(a, b);

const recortes = espadas.map((_, n) => recortar(n));
const ficha = JSON.parse(await readFile(new URL('src/config/armas-visuais.json', raiz), 'utf8'));
const base = ficha.armas.espada;
const pasta = new URL('arte/equipamento/', assets);
const metal = [0x91, 0xa9, 0xb7];

for (const espada of recortes) {
  const folha = new PNG({ width: 640, height: 256 });
  folha.data.fill(0);
  // Mesmo comprimento da espada original (pega até a ponta ≤ 20 px) para caber na célula.
  const escala = Math.min(25 / espada.L, 19 / (espada.L - espada.pega));
  for (let d = 0; d < 4; d++) {
    for (let f = 0; f < 10; f++) {
      const pose = base.poses[d][f];
      const quadro = new PNG({ width: 64, height: 64 });
      quadro.data.fill(0);
      desenhar(quadro, espada, pose.x, pose.y, pose.angulo * Math.PI / 4, escala);
      if (!pose.atras) {
        // A manopla fecha sobre o cabo na camada dianteira, como nas outras armas.
        for (const [x, y, cor] of [
          [-1, -1, outline], [0, -1, outline], [1, -1, outline], [2, -1, outline],
          [-2, 0, outline], [-1, 0, metal], [0, 0, metal], [1, 0, metal], [2, 0, outline],
          [-1, 1, outline], [0, 1, outline], [1, 1, outline]
        ]) quadro.data.set([...cor, 255], ((pose.y + y) * 64 + pose.x + x) * 4);
      }
      PNG.bitblt(quadro, folha, 0, 0, 64, 64, f * 64, d * 64);
    }
  }
  await gravarIndexado(new URL(`${espada.id}.png`, pasta), folha.data, 640, 256);
}

// Ícones 16×16: lâmina na diagonal; as espadas com aura ficam um pouco menores
// para sobrar margem para as chamas animadas.
async function gravarIcones(caminho) {
  const itens = PNG.sync.read(await readFile(new URL(caminho, assets)));
  const largura = 16 * (13 + espadas.length - 1);
  const nova = new PNG({ width: largura, height: 16 });
  nova.data.fill(0);
  PNG.bitblt(itens, nova, 0, 0, Math.min(itens.width, 13 * 16), 16, 0, 0);
  for (const espada of recortes) {
    const icone = new PNG({ width: 16, height: 16 });
    icone.data.fill(0);
    const comprimento = comAura.has(espada.id) ? 15 : 18;
    const escala = comprimento / espada.L;
    const meio = (espada.L / 2 - espada.pega) * escala;
    const ang = -Math.PI / 4;
    const hx = Math.round(7.5 - Math.cos(ang) * meio), hy = Math.round(7.5 - Math.sin(ang) * meio);
    desenhar(icone, espada, hx, hy, ang, escala);
    PNG.bitblt(icone, nova, 0, 0, 16, 16, iconeDe(espada.id) * 16, 0);
  }
  await gravarIndexado(new URL(caminho, assets), nova.data, nova.width, 16);
}
await gravarIcones('arte/pacotes/armas.png');
await gravarIcones('pacotes/armas.png');

// Poses e tempos: as espadas novas golpeiam como a Espada de ferro.
for (const id of espadas) if (id !== 'espada') ficha.armas[id] = { tempos: base.tempos, poses: base.poses };
const linhas = Object.entries(ficha.armas).map(([id, { tempos, poses }]) =>
  `    "${id}": { "tempos": ${JSON.stringify(tempos)}, "poses": [\n${poses.map(p => '      ' + JSON.stringify(p)).join(',\n')}\n    ] }`);
await writeFile(new URL('src/config/armas-visuais.json', raiz), `{
  "ordem": ${JSON.stringify(ficha.ordem)},
  "escudo": ${JSON.stringify(ficha.escudo)},
  "armas": {
${linhas.join(',\n')}
  }
}
`);

const texturas = JSON.parse(await readFile(new URL('src/config/texturas.json', raiz), 'utf8'));
const saida = {};
for (const [chave, valor] of Object.entries(texturas)) {
  saida[chave] = valor;
  if (chave === 'mao-adaga-sonho') {
    for (const id of espadas) if (id !== 'espada') saida[`mao-${id}`] = [`equipamento/${id}.png`, 64, 64];
  }
}
for (const id of espadas) if (id !== 'espada' && !saida[`mao-${id}`]) saida[`mao-${id}`] = [`equipamento/${id}.png`, 64, 64];
await writeFile(new URL('src/config/texturas.json', raiz),
  '{\n' + Object.entries(saida).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/,/g, ', ')}`).join(',\n') + '\n}\n');

console.log(`${espadas.length} espadas recortadas, com folhas de mão e ícones.`);
