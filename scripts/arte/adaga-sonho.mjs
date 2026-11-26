// Adaga do Sonho: recorta a arte nova (docs/arte/fontes/adaga-sonho-chamas.jpg, fundo magenta,
// 8 quadros 4×2 com as chamas espirituais) e gera, a partir dela:
//   - equipamento/adaga-sonho.png  folha de mão do herói (10 poses × 4 direções, 64×64);
//   - pacotes/armas.png            ícone 12 (16×16), nas duas cópias do pacote;
//   - velak/adaga-drop.png         relíquia no chão, 8 quadros 48×48 com as chamas animadas;
//   - velak/espirito.png           espírito de Velak empunhando a adaga nova no lugar da lâmina antiga.
// As chamas na mão e no ícone são a aura animada 'sombras' do jogo (SwordAura), não a arte da prancha.
// Rodar antes de `npm run arte:atlas`. Lê os originais guardados em docs/arte/fontes/, então pode
// rodar de novo sem acumular mudanças.
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado, quantizar } from './paleta.mjs';

const raiz = new URL('../../', import.meta.url);
const fontes = new URL('docs/arte/fontes/', raiz);
const { data: fonte, info } = await sharp(await readFile(new URL('adaga-sonho-chamas.jpg', fontes)))
  .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const CW = W / 4, CH = H / 2;
const px = (x, y) => (y * W + x) * 4;

// Fundo magenta (225, 7, 243), tolerante ao JPEG.
const fundo = i => Math.abs(fonte[i] - 225) + Math.abs(fonte[i + 1] - 7) + Math.abs(fonte[i + 2] - 243) < 110;
// Labareda viva: roxo saturado e claro. As runas (verde alto) e a gema fechada no guarda-mão ficam.
const chama = i => {
  const r = fonte[i], g = fonte[i + 1], b = fonte[i + 2];
  return b > 140 && r > 85 && g < 80 && r > g * 2.2;
};

function maiorPeca(cheio, x0, y0, x1, y1) {
  const rotulo = new Int32Array(W * H);
  let melhor = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    if (!cheio[y * W + x] || rotulo[y * W + x]) continue;
    const pilha = [[x, y]], pontos = [];
    rotulo[y * W + x] = 1;
    while (pilha.length) {
      const [cx, cy] = pilha.pop();
      pontos.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) continue;
        const k = ny * W + nx;
        if (cheio[k] && !rotulo[k]) { rotulo[k] = 1; pilha.push([nx, ny]); }
      }
    }
    if (pontos.length > melhor.length) melhor = pontos;
  }
  return melhor;
}

// Lâmina limpa do quadro 0 (o de chama mais fraca): tira fundo e labaredas ligadas ao fundo,
// mas preserva o que estiver fechado dentro da silhueta (gema, runas).
function recortarLamina() {
  const x0 = 0, y0 = 0, x1 = Math.round(CW), y1 = Math.round(CH);
  const solido = new Uint8Array(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = px(x, y);
    solido[y * W + x] = fundo(i) || chama(i) ? 0 : 1;
  }
  const fora = new Uint8Array(W * H);
  const pilha = [];
  for (let x = x0; x < x1; x++) pilha.push([x, y0], [x, y1 - 1]);
  for (let y = y0; y < y1; y++) pilha.push([x0, y], [x1 - 1, y]);
  while (pilha.length) {
    const [x, y] = pilha.pop();
    if (x < x0 || y < y0 || x >= x1 || y >= y1) continue;
    const k = y * W + x;
    if (fora[k] || solido[k]) continue;
    fora[k] = 1;
    pilha.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const cheio = new Uint8Array(W * H);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) cheio[y * W + x] = fora[y * W + x] ? 0 : 1;
  const pontos = maiorPeca(cheio, x0, y0, x1, y1);

  const mx = pontos.reduce((s, p) => s + p[0], 0) / pontos.length;
  const my = pontos.reduce((s, p) => s + p[1], 0) / pontos.length;
  let xx = 0, xy = 0, yy = 0;
  for (const [x, y] of pontos) { xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2; }
  const a = 0.5 * Math.atan2(2 * xy, xx - yy);
  let u = [Math.cos(a), Math.sin(a)];
  if (u[0] < 0) u = [-u[0], -u[1]]; // pomo embaixo à esquerda, ponta em cima à direita
  const v = [-u[1], u[0]];
  const mascara = new Uint8Array(W * H);
  for (const [x, y] of pontos) mascara[y * W + x] = 1;
  let t0 = Infinity, t1 = -Infinity;
  const fatias = new Map();
  for (const [x, y] of pontos) {
    const t = (x - mx) * u[0] + (y - my) * u[1];
    t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  for (const [x, y] of pontos) {
    const t = Math.round((x - mx) * u[0] + (y - my) * u[1] - t0);
    const s = (x - mx) * v[0] + (y - my) * v[1];
    const f = fatias.get(t) ?? [Infinity, -Infinity];
    fatias.set(t, [Math.min(f[0], s), Math.max(f[1], s)]);
  }
  const L = t1 - t0;
  // Guarda-mão (os chifres em volta da gema): fatia mais larga no primeiro terço.
  let guarda = 0, largura = -1;
  for (let t = Math.round(L * 0.1); t < L * 0.45; t++) {
    const f = fatias.get(t);
    if (f && f[1] - f[0] > largura) { largura = f[1] - f[0]; guarda = t; }
  }
  // A mão fecha no meio da empunhadura, entre o pomo e o guarda-mão.
  const pega = guarda * 0.55;
  const origem = [mx + u[0] * (t0 + pega), my + u[1] * (t0 + pega)];
  const amostra = (a, b) => {
    const x = Math.round(origem[0] + a * u[0] + b * v[0]);
    const y = Math.round(origem[1] + a * u[1] + b * v[1]);
    if (x < 0 || y < 0 || x >= W || y >= H || !mascara[y * W + x]) return null;
    const i = px(x, y);
    // A lâmina é quase preta na prancha: clareia puxando para o roxo do sonho
    // para não virar um borrão na redução (as runas já são claras).
    return violeta([fonte[i] * 1.35 + 22, fonte[i + 1] * 1.25 + 14, fonte[i + 2] * 1.3 + 40]);
  };
  return { amostra, L, pega };
}

// A paleta do jogo pesa muito o verde: roxo saturado (g quase zero) cairia na rampa de lava.
// Sobe o verde dos roxos para eles pousarem na rampa 'sonho'.
const violeta = ([r, g, b]) => (b > g + 30 && r > g ? [r, Math.max(g, Math.min(r, b) * 0.58), b] : [r, g, b])
  .map(v => Math.max(0, Math.min(255, v)));

const lamina = recortarLamina();
const contornoCor = [0x15, 0x13, 0x2c];
const metal = [0x91, 0xa9, 0xb7];
const outline = [0x15, 0x1b, 0x2b];

// Desenha a adaga em `png` com a pega em (hx, hy), girada por `angulo` (radianos), com supersampling.
function desenhar(png, hx, hy, angulo, escala, { contorno = true, limite } = {}) {
  const c = Math.cos(angulo), s = Math.sin(angulo);
  const alcance = Math.ceil(lamina.L * escala) + 2;
  const camada = new Uint8ClampedArray(png.width * png.height * 4);
  const N = 6;
  const [lx0, ly0, lx1, ly1] = limite ?? [0, 0, png.width, png.height];
  for (let y = Math.max(ly0, hy - alcance); y < Math.min(ly1, hy + alcance + 1); y++) {
    for (let x = Math.max(lx0, hx - alcance); x < Math.min(lx1, hx + alcance + 1); x++) {
      const soma = [0, 0, 0];
      let n = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const dx = x - hx + (i + 0.5) / N - 0.5, dy = y - hy + (j + 0.5) / N - 0.5;
        const a = (dx * c + dy * s) / escala, b = (-dx * s + dy * c) / escala;
        const cor = lamina.amostra(a, b);
        if (cor) { soma[0] += cor[0]; soma[1] += cor[1]; soma[2] += cor[2]; n++; }
      }
      if (n / (N * N) < 0.42) continue;
      const k = (y * png.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) camada[k + ch] = (soma[ch] / n - 128) * 1.12 + 128;
      camada[k + 3] = 255;
    }
  }
  quantizar(camada)(png.width, png.height);
  for (let k = 0; k < camada.length; k += 4) if (camada[k + 3]) png.data.set(camada.subarray(k, k + 4), k);
  if (!contorno) return;
  const marcar = [];
  for (let y = Math.max(ly0, hy - alcance - 1); y < Math.min(ly1, hy + alcance + 2); y++) {
    for (let x = Math.max(lx0, hx - alcance - 1); x < Math.min(lx1, hx + alcance + 2); x++) {
      const k = (y * png.width + x) * 4;
      if (camada[k + 3]) continue;
      const vizinho = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        if (nx < lx0 || ny < ly0 || nx >= lx1 || ny >= ly1) return false;
        return camada[(ny * png.width + nx) * 4 + 3] === 255;
      });
      if (vizinho) marcar.push(k);
    }
  }
  for (const k of marcar) png.data.set([...contornoCor, 255], k);
}

// 1) Folha de mão do herói, nas poses que a adaga já usa.
const ficha = JSON.parse(await readFile(new URL('src/config/armas-visuais.json', raiz), 'utf8'));
const poses = ficha.armas['adaga-sonho'].poses;
{
  const folha = new PNG({ width: 640, height: 256 });
  folha.data.fill(0);
  // Pega até a ponta com 17 px: mais curta que as espadas, como uma adaga.
  const escala = 17 / (lamina.L - lamina.pega);
  for (let d = 0; d < 4; d++) {
    for (let f = 0; f < 10; f++) {
      const pose = poses[d][f];
      const quadro = new PNG({ width: 64, height: 64 });
      quadro.data.fill(0);
      desenhar(quadro, pose.x, pose.y, pose.angulo * Math.PI / 4, escala);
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
  await gravarIndexado(new URL('arte/equipamento/adaga-sonho.png', assets), folha.data, 640, 256);
}

// 2) Ícone 12 (16×16), um pouco menor para sobrar margem para a aura.
async function gravarIcone(caminho) {
  const itens = PNG.sync.read(await readFile(new URL(caminho, assets)));
  const icone = new PNG({ width: 16, height: 16 });
  icone.data.fill(0);
  const ang = -Math.PI / 4;
  const escala = 15 / lamina.L;
  const meio = (lamina.L / 2 - lamina.pega) * escala;
  desenhar(icone, Math.round(7.5 - Math.cos(ang) * meio), Math.round(7.5 - Math.sin(ang) * meio), ang, escala);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    itens.data.set(icone.data.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 4), (y * itens.width + 12 * 16 + x) * 4);
  }
  await gravarIndexado(new URL(caminho, assets), itens.data, itens.width, 16);
}
await gravarIcone('arte/pacotes/armas.png');
await gravarIcone('pacotes/armas.png');

// 3) Relíquia no chão: os 8 quadros da prancha (com as chamas), reduzidos para 48×48.
{
  const fundoDe = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) fundoDe[y * W + x] = fundo(px(x, y)) ? 1 : 0;
  // A mesma janela em todas as células, para o tremor das chamas não mexer a adaga.
  let bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1;
  for (let c = 0; c < 8; c++) {
    const ox = Math.round((c % 4) * CW), oy = Math.round(Math.floor(c / 4) * CH);
    for (let y = 8; y < CH - 8; y++) for (let x = 8; x < CW - 8; x++) {
      if (fundoDe[(oy + y) * W + ox + x]) continue;
      bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y);
    }
  }
  const lado = Math.max(bx1 - bx0, by1 - by0) + 1;
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2;
  const folha = new PNG({ width: 48 * 8, height: 48 });
  folha.data.fill(0);
  const escala = lado / 44;
  const N = 5;
  for (let c = 0; c < 8; c++) {
    const ox = Math.round((c % 4) * CW), oy = Math.round(Math.floor(c / 4) * CH);
    const quadro = new PNG({ width: 48, height: 48 });
    quadro.data.fill(0);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const soma = [0, 0, 0];
      let n = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const sx = Math.round(ox + cx + (x - 24 + (i + 0.5) / N) * escala);
        const sy = Math.round(oy + cy + (y - 24 + (j + 0.5) / N) * escala);
        if (sx < ox || sy < oy || sx >= ox + CW || sy >= oy + CH || fundoDe[sy * W + sx]) continue;
        const k = px(sx, sy);
        soma[0] += fonte[k]; soma[1] += fonte[k + 1]; soma[2] += fonte[k + 2]; n++;
      }
      if (n / (N * N) < 0.4) continue;
      const k = (y * 48 + x) * 4;
      quadro.data.set([...violeta([soma[0] / n * 1.15 + 10, soma[1] / n * 1.1 + 6, soma[2] / n * 1.12 + 18]), 255], k);
    }
    quantizar(quadro.data)(48, 48);
    PNG.bitblt(quadro, folha, 0, 0, 48, 48, c * 48, 0);
  }
  await gravarIndexado(new URL('arte/velak/adaga-drop.png', assets), folha.data, folha.width, 48);
}

// 4) Espírito de Velak: apaga a lâmina pálida antiga e desenha a Adaga do Sonho na mão.
// Por quadro: pega (onde a garra fecha) e para onde a ponta aponta, medidos na folha original.
const empunhaduras = {
  0: [[56, 50], [86, 74]],
  1: [[66, 22], [86, 2]],
  2: [[91, 62], [106, 82]],
  3: [[89, 63], [102, 80]],
  4: [[75, 60], [106, 83]],
  5: [[55, 50], [84, 74]],
  10: [[52, 51], [84, 76]]
};
{
  const folha = PNG.sync.read(await readFile(new URL('velak-espirito-original.png', fontes)));
  const FW = 160, FH = 128;
  const palido = k => {
    const r = folha.data[k], g = folha.data[k + 1], b = folha.data[k + 2];
    return folha.data[k + 3] >= 128 && (r + g + b) / 3 > 95 && b >= g;
  };
  const distSegmento = (x, y, [ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(-0.25, Math.min(1.2, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  const manto = [0x15, 0x13, 0x2c];
  const arco = [[0x42, 0x3b, 0x77], [0x62, 0x57, 0xa9], [0x95, 0x88, 0xe2]];
  for (const [quadro, [pega, ponta]] of Object.entries(empunhaduras)) {
    const fx = Number(quadro) * FW;
    const corte = quadro === '2' || quadro === '3';
    const apagar = [];
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const k = (y * folha.width + fx + x) * 4;
      if (!palido(k)) continue;
      if (distSegmento(x, y, pega, ponta) <= 8) apagar.push([x, y, k]);
      else if (corte && y > 40) {
        // O arco do golpe fica como rastro, tingido do violeta da adaga.
        const luz = (folha.data[k] + folha.data[k + 1] + folha.data[k + 2]) / 3;
        folha.data.set([...arco[luz > 200 ? 2 : luz > 150 ? 1 : 0], 255], k);
      }
    }
    const opaco = (x, y) => x >= 0 && y >= 0 && x < FW && y < FH &&
      folha.data[(y * folha.width + fx + x) * 4 + 3] >= 128;
    const apagados = new Set(apagar.map(([x, y]) => y * FW + x));
    const firme = (x, y) => opaco(x, y) && !apagados.has(y * FW + x);
    for (const [x, y, k] of apagar) {
      // Onde a lâmina passava por cima do manto, fecha com o manto; no ar, vira transparente.
      const lados = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) =>
        [1, 2, 3].some(n => firme(x + dx * n, y + dy * n))).length;
      if (lados >= 3) folha.data.set([...manto, 255], k);
      else folha.data.fill(0, k, k + 4);
    }
    const comprimento = Math.hypot(ponta[0] - pega[0], ponta[1] - pega[1]);
    const alvo = Math.max(30, comprimento * 1.05);
    const escala = alvo / (lamina.L - lamina.pega);
    const angulo = Math.atan2(ponta[1] - pega[1], ponta[0] - pega[0]);
    desenhar(folha, fx + pega[0], pega[1], angulo, escala, { limite: [fx, 0, fx + FW, FH] });
  }
  await gravarIndexado(new URL('arte/velak/espirito.png', assets), folha.data, folha.width, folha.height);
}

console.log(`Adaga do Sonho: lâmina ${Math.round(lamina.L)} px na prancha, pega em ${Math.round(lamina.pega)} px.`);
