// Teste visual do andar do herói (etapa 1.1, 2ª rodada). Lê os pixels reais das folhas que o jogo usa:
// corpo `pacotes/cavaleiro-sem-arma.png` (frame = direção*6 + quadro) e espada `equipamento/espada.png`
// (frame = direção*10 + quadro, com a pose x/y de `src/config/armas-visuais.json`).
// Compara cada quadro com o vizinho (incluindo o último → primeiro do ciclo), nas 4 direções, e reprova se:
//  (a) a ponta da espada (pixel mais longe do centro da lâmina, já somado o x/y da pose) mover mais de 3 px;
//  (b) a área ou a caixa da capa (pixels vermelhos do corpo) mudar mais de 15%;
//  (c) o topo da cabeça/corpo subir ou descer mais de 1 px;
//  (d) a cabeça e o tronco (faixa do topo até o início das pernas) tiverem mais de LIMITE_TRONCO pixels diferentes.
// Não mexe no jogo. Usado por scripts/checar.mjs (npm run checar) e npm run andar:visual.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const LIMITE_PONTA_PX = 3;
const LIMITE_CAPA = 0.15;
const LIMITE_TOPO_PX = 1;
const LIMITE_TRONCO_PX = 4;
const ALTURA_TRONCO = 24; // linhas a partir do topo do herói que cobrem cabeça e tronco (pernas começam depois)

const DIRECOES = ['baixo', 'esquerda', 'direita', 'cima'];
const QUADROS = 6;
const raiz = new URL('../', import.meta.url);
const lerPng = (rel) => PNG.sync.read(readFileSync(fileURLToPath(new URL(rel, raiz))));
const TAM = 64;

function recorte(png, x0, y0) {
  const out = new Uint8Array(TAM * TAM * 4);
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
    const i = ((y0 + y) * png.width + (x0 + x)) * 4;
    const o = (y * TAM + x) * 4;
    out[o] = png.data[i]; out[o + 1] = png.data[i + 1]; out[o + 2] = png.data[i + 2]; out[o + 3] = png.data[i + 3];
  }
  return out;
}

const opaco = (f, x, y) => f[(y * TAM + x) * 4 + 3] > 0;
const ehVermelho = (f, x, y) => {
  if (!opaco(f, x, y)) return false;
  const o = (y * TAM + x) * 4;
  const [r, g, b] = [f[o], f[o + 1], f[o + 2]];
  return r > g + 40 && r > b + 20 && r < 200;
};

// Ponta da espada: pixel opaco mais longe do centro da lâmina, em coordenadas do quadro (já com a pose).
function ponta(f, pose) {
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) if (opaco(f, x, y)) { sx += x; sy += y; n++; }
  if (!n) return null;
  const cx = sx / n, cy = sy / n;
  let melhor = null, d2m = -1;
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
    if (!opaco(f, x, y)) continue;
    const d2 = (x - cx) ** 2 + (y - cy) ** 2;
    if (d2 > d2m) { d2m = d2; melhor = [x, y]; }
  }
  return { x: melhor[0] + pose.x, y: melhor[1] + pose.y };
}

function capa(f) {
  let area = 0, x0 = TAM, x1 = -1, y0 = TAM, y1 = -1;
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) if (ehVermelho(f, x, y)) {
    area++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { area, caixa: x1 < 0 ? 0 : (x1 - x0 + 1) * (y1 - y0 + 1) };
}

function topo(f) {
  for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) if (opaco(f, x, y)) return y;
  return TAM;
}

// Linha média (y) da cabeça e do peito: topo até topo + 12 linhas. Sobe/desce do corpo aparece aqui.
function altura(f, topoF) {
  let soma = 0, n = 0;
  for (let y = topoF; y < Math.min(TAM, topoF + 12); y++) for (let x = 0; x < TAM; x++) if (opaco(f, x, y)) { soma += y; n++; }
  return n ? soma / n : topoF;
}

function diferentesNoTronco(a, b, topoA, topoB) {
  // Compara a faixa do topo do herói (cabeça/tronco) de cada quadro, alinhada pelo topo, sem contar o movimento de sobe/desce.
  let n = 0;
  for (let k = 0; k < ALTURA_TRONCO; k++) for (let x = 0; x < TAM; x++) {
    const ya = topoA + k, yb = topoB + k;
    const ia = ya < TAM ? (ya * TAM + x) * 4 : -1, ib = yb < TAM ? (yb * TAM + x) * 4 : -1;
    const oa = ia >= 0 && a[ia + 3] > 0, ob = ib >= 0 && b[ib + 3] > 0;
    if (oa !== ob) { n++; continue; }
    if (oa && (Math.abs(a[ia] - b[ib]) + Math.abs(a[ia + 1] - b[ib + 1]) + Math.abs(a[ia + 2] - b[ib + 2]) > 30)) n++;
  }
  return n;
}

export function medirAndar() {
  const corpo = lerPng('public/assets/arte/pacotes/cavaleiro-sem-arma.png');
  const mao = lerPng('public/assets/arte/equipamento/espada.png');
  const ficha = JSON.parse(readFileSync(fileURLToPath(new URL('src/config/armas-visuais.json', raiz)), 'utf8'));
  const poses = ficha.armas.espada.poses;
  const resultado = {};
  for (let d = 0; d < 4; d++) {
    const quadros = [];
    for (let q = 0; q < QUADROS; q++) {
      const f = recorte(corpo, (d * QUADROS + q) * TAM, 0);
      const m = recorte(mao, q * TAM, d * TAM);
      quadros.push({ corpo: f, espada: ponta(m, poses[d][q]), capa: capa(f), topo: topo(f), altura: altura(f, topo(f)) });
    }
    resultado[DIRECOES[d]] = quadros;
  }
  return resultado;
}

// O jogo desenha a partir do atlas (public/assets/atlas), não das folhas: se o atlas estiver velho, o jogador vê o ciclo antigo.
function atlasEmDia(erros) {
  const atlas = JSON.parse(readFileSync(fileURLToPath(new URL('public/assets/atlas/arte.json', raiz)), 'utf8'));
  const pares = [['cavaleiro-sem-arma', 'public/assets/arte/pacotes/cavaleiro-sem-arma.png'], ['mao-espada', 'public/assets/arte/equipamento/espada.png']];
  for (const [chave, arquivo] of pares) {
    let achou = null;
    for (const t of atlas.textures) { const f = t.frames.find(fr => fr.filename === chave); if (f) achou = { png: PNG.sync.read(readFileSync(fileURLToPath(new URL(`public/assets/atlas/${t.image}`, raiz)))), f: f.frame }; }
    if (!achou) { erros.push(`atlas sem a textura ${chave}`); continue; }
    const src = lerPng(arquivo);
    let dif = 0;
    for (let y = 0; y < f2(achou).h; y++) for (let x = 0; x < f2(achou).w; x++) {
      const a = ((achou.f.y + y) * achou.png.width + achou.f.x + x) * 4, b = (y * src.width + x) * 4;
      if ((achou.png.data[a + 3] > 0) !== (src.data[b + 3] > 0)) dif++;
    }
    if (dif > 0) erros.push(`atlas velho: ${chave} difere da folha em ${dif} px (rode npm run arte:atlas)`);
  }
}
const f2 = (a) => a.f;

export function conferirAndar(erros = []) {
  atlasEmDia(erros);
  const dados = medirAndar();
  for (const dir of DIRECOES) {
    const qs = dados[dir];
    for (let q = 0; q < QUADROS; q++) {
      const a = qs[q], b = qs[(q + 1) % QUADROS];
      const par = `${dir}: quadro ${q + 1}→${((q + 1) % QUADROS) + 1}`;
      if (a.espada && b.espada) {
        const dist = Math.hypot(a.espada.x - b.espada.x, a.espada.y - b.espada.y);
        if (dist > LIMITE_PONTA_PX) erros.push(`${par}: (a) ponta da espada anda ${dist.toFixed(1)} px (limite ${LIMITE_PONTA_PX})`);
      }
      const dArea = Math.abs(a.capa.area - b.capa.area) / Math.max(1, Math.max(a.capa.area, b.capa.area));
      const dCaixa = Math.abs(a.capa.caixa - b.capa.caixa) / Math.max(1, Math.max(a.capa.caixa, b.capa.caixa));
      if (dArea > LIMITE_CAPA || dCaixa > LIMITE_CAPA) erros.push(`${par}: (b) capa muda ${Math.round(dArea * 100)}% na área e ${Math.round(dCaixa * 100)}% no contorno (limite ${LIMITE_CAPA * 100}%)`);
      const dTopo = Math.abs(a.topo - b.topo);
      if (dTopo > LIMITE_TOPO_PX) erros.push(`${par}: (c) topo do corpo muda ${dTopo} px (limite ${LIMITE_TOPO_PX})`);
      const dAltura = Math.abs(a.altura - b.altura);
      if (dAltura > LIMITE_TOPO_PX) erros.push(`${par}: (c) cabeça/peito sobe ou desce ${dAltura.toFixed(1)} px (limite ${LIMITE_TOPO_PX})`);
      const dTronco = diferentesNoTronco(a.corpo, b.corpo, a.topo, b.topo);
      if (dTronco > LIMITE_TRONCO_PX) erros.push(`${par}: (d) cabeça/tronco diferente em ${dTronco} px (limite ${LIMITE_TRONCO_PX})`);
    }
  }
  return erros;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const erros = conferirAndar();
  if (erros.length) {
    console.error(`ANDAR VISUAL FALHOU (${erros.length})`);
    console.error(erros.slice(0, 30).join('\n'));
    process.exit(1);
  }
  console.log('andar visual ok');
}
