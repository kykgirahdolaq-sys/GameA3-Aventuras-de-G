// Armas dos chefes (Lamento da Floresta, Chama do Abismo, Adaga do Sonho): a partir das vistas estáticas
// de docs/arte/fontes/armas-chefe/, gera as folhas de mão (640×256, 10 poses × 4 direções) e os ícones 16×16.
// Os zips não trazem animação: o golpe reaproveita as poses de mão que o jogo já usa (espada de ferro; adaga própria).
// Ícones: quadro 12 (Adaga do Sonho), 28 (Lamento) e 29 (Chama) de `armas.png`. Rodar antes de `npm run arte:atlas`.
import { readFile, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado, quantizar } from './paleta.mjs';

const raiz = new URL('../../', import.meta.url);
/**
 * `vista`: arquivo da rotação usada. `cabo`: ponto aproximado do pomo na imagem 64×64 (dá o sentido cabo → ponta).
 * `guarda`: faixa (fração do comprimento a partir do pomo) onde procurar a guarda.
 */
export const armasChefe = {
  'lamento-floresta': { vista: 'south', cabo: [59, 31], guarda: [0.2, 0.7], icone: 28, base: 'espada' },
  'chama-abismo': { vista: 'north', cabo: [16, 55], guarda: [0.08, 0.45], icone: 29, base: 'espada' },
  'adaga-sonho': { vista: 'south', cabo: [32, 7], guarda: [0.08, 0.45], icone: 12, base: 'adaga-sonho' }
};

const outline = [0x15, 0x1b, 0x2b];
const couro = [0x47, 0x26, 0x2d];
const metal = [0x91, 0xa9, 0xb7];

async function carregar(id, cfg) {
  const png = PNG.sync.read(await readFile(new URL(`docs/arte/fontes/armas-chefe/${id}/${cfg.vista}.png`, raiz)));
  const W = png.width, H = png.height;
  const cheio = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) cheio[i] = png.data[i * 4 + 3] > 128 ? 1 : 0;
  // Componentes conectados: descarta as faíscas soltas da arte.
  const rotulo = new Int32Array(W * H);
  const pecas = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!cheio[y * W + x] || rotulo[y * W + x]) continue;
    const pilha = [[x, y]], pontos = [];
    rotulo[y * W + x] = pecas.length + 1;
    while (pilha.length) {
      const [cx, cy] = pilha.pop();
      pontos.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (cheio[k] && !rotulo[k]) { rotulo[k] = pecas.length + 1; pilha.push([nx, ny]); }
      }
    }
    pecas.push(pontos);
  }
  const maior = Math.max(...pecas.map(p => p.length));
  const pontos = pecas.filter(p => p.length > maior * 0.05).flat();
  const mascara = new Uint8Array(W * H);
  for (const [x, y] of pontos) mascara[y * W + x] = 1;

  const mx = pontos.reduce((s, p) => s + p[0], 0) / pontos.length;
  const my = pontos.reduce((s, p) => s + p[1], 0) / pontos.length;
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of pontos) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
  const ang = 0.5 * Math.atan2(2 * xy, xx - yy);
  let u = [Math.cos(ang), Math.sin(ang)];
  // u aponta do cabo para a ponta.
  if ((mx - cfg.cabo[0]) * u[0] + (my - cfg.cabo[1]) * u[1] < 0) u = [-u[0], -u[1]];
  const v = [-u[1], u[0]];
  let t0 = Infinity, t1 = -Infinity;
  for (const [x, y] of pontos) {
    const t = (x - mx) * u[0] + (y - my) * u[1];
    t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  const fatias = new Map();
  for (const [x, y] of pontos) {
    const t = Math.round((x - mx) * u[0] + (y - my) * u[1] - t0);
    const s = (x - mx) * v[0] + (y - my) * v[1];
    const f = fatias.get(t) ?? [Infinity, -Infinity];
    fatias.set(t, [Math.min(f[0], s), Math.max(f[1], s)]);
  }
  const L = t1 - t0;
  let guarda = 0, largura = -1;
  for (let t = Math.round(L * cfg.guarda[0]); t < L * cfg.guarda[1]; t++) {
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
    const i = (y * W + x) * 4;
    return [png.data[i], png.data[i + 1], png.data[i + 2]];
  };
  return { id, amostra, L, pega, guarda };
}

// Desenha a arma em `png` com a pega em (hx, hy), girada por `angulo` (radianos).
function desenhar(png, arma, hx, hy, angulo, escala) {
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const alcance = Math.ceil(arma.L * escala) + 2;
  const camada = new Uint8ClampedArray(png.width * png.height * 4);
  const N = 6;
  for (let y = Math.max(0, hy - alcance); y < Math.min(png.height, hy + alcance + 1); y++) {
    for (let x = Math.max(0, hx - alcance); x < Math.min(png.width, hx + alcance + 1); x++) {
      const soma = [0, 0, 0]; let n = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const dx = x - hx + (i + 0.5) / N - 0.5, dy = y - hy + (j + 0.5) / N - 0.5;
        const a = (dx * c + dy * s) / escala, b = (-dx * s + dy * c) / escala;
        const cor = arma.amostra(a, b);
        if (cor) { soma[0] += cor[0]; soma[1] += cor[1]; soma[2] += cor[2]; n++; }
      }
      if (n / (N * N) < 0.42) continue;
      const k = (y * png.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) camada[k + ch] = (soma[ch] / n - 128) * 1.12 + 128;
      camada[k + 3] = 255;
    }
  }
  quantizar(camada)(png.width, png.height);
  const kp = (hy * png.width + hx) * 4;
  if (!camada[kp + 3]) camada.set([...couro, 255], kp);
  for (let k = 0; k < camada.length; k += 4) if (camada[k + 3]) png.data.set(camada.subarray(k, k + 4), k);
  const marcar = [];
  for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
    const k = (y * png.width + x) * 4;
    if (png.data[k + 3] === 255) continue;
    const vizinho = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= png.width || ny >= png.height) return false;
      return camada[(ny * png.width + nx) * 4 + 3] === 255;
    });
    if (vizinho) marcar.push(k);
  }
  for (const k of marcar) png.data.set([...outline, 255], k);
}

const ficha = JSON.parse(await readFile(new URL('src/config/armas-visuais.json', raiz), 'utf8'));
const pasta = new URL('arte/equipamento/', assets);
const armas = [];
for (const [id, cfg] of Object.entries(armasChefe)) armas.push({ cfg, ...await carregar(id, cfg) });

for (const arma of armas) {
  const folha = new PNG({ width: 640, height: 256 });
  folha.data.fill(0);
  const base = ficha.armas[arma.cfg.base];
  const escala = Math.min(25 / arma.L, 19 / (arma.L - arma.pega));
  for (let d = 0; d < 4; d++) {
    for (let f = 0; f < 10; f++) {
      const pose = base.poses[d][f];
      const quadro = new PNG({ width: 64, height: 64 });
      quadro.data.fill(0);
      desenhar(quadro, arma, pose.x, pose.y, pose.angulo * Math.PI / 4, escala);
      if (!pose.atras) {
        for (const [x, y, cor] of [
          [-1, -1, outline], [0, -1, outline], [1, -1, outline], [2, -1, outline],
          [-2, 0, outline], [-1, 0, metal], [0, 0, metal], [1, 0, metal], [2, 0, outline],
          [-1, 1, outline], [0, 1, outline], [1, 1, outline]
        ]) quadro.data.set([...cor, 255], ((pose.y + y) * 64 + pose.x + x) * 4);
      }
      PNG.bitblt(quadro, folha, 0, 0, 64, 64, f * 64, d * 64);
    }
  }
  await gravarIndexado(new URL(`${arma.id}.png`, pasta), folha.data, 640, 256);
}

async function gravarIcones(caminho) {
  const itens = PNG.sync.read(await readFile(new URL(caminho, assets)));
  const total = Math.max(itens.width / 16, ...armas.map(a => a.cfg.icone + 1));
  const nova = new PNG({ width: total * 16, height: 16 });
  nova.data.fill(0);
  PNG.bitblt(itens, nova, 0, 0, itens.width, 16, 0, 0);
  for (const arma of armas) {
    const x0 = arma.cfg.icone * 16;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) nova.data.fill(0, (y * nova.width + x0 + x) * 4, (y * nova.width + x0 + x) * 4 + 4);
    const icone = new PNG({ width: 16, height: 16 });
    icone.data.fill(0);
    const escala = 18 / arma.L;
    const meio = (arma.L / 2 - arma.pega) * escala;
    const ang = -Math.PI / 4;
    const hx = Math.round(7.5 - Math.cos(ang) * meio), hy = Math.round(7.5 - Math.sin(ang) * meio);
    desenhar(icone, arma, hx, hy, ang, escala);
    PNG.bitblt(icone, nova, 0, 0, 16, 16, x0, 0);
  }
  await gravarIndexado(new URL(caminho, assets), nova.data, nova.width, 16);
}
await gravarIcones('arte/pacotes/armas.png');
await gravarIcones('pacotes/armas.png');

// Poses e tempos: Lamento e Chama golpeiam como a Espada de ferro; a Adaga do Sonho mantém as suas.
for (const arma of armas) {
  if (arma.id !== 'adaga-sonho') ficha.armas[arma.id] = { tempos: ficha.armas.espada.tempos, poses: ficha.armas.espada.poses };
}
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
for (const arma of armas) texturas[`mao-${arma.id}`] ??= [`equipamento/${arma.id}.png`, 64, 64];
await writeFile(new URL('src/config/texturas.json', raiz),
  '{\n' + Object.entries(texturas).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v).replace(/,/g, ', ')}`).join(',\n') + '\n}\n');

console.log(`${armas.length} armas de chefe geradas (folhas de mão e ícones).`);
