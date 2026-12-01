// Importa a folha fornecida para Grakkar, na ordem baixo, esquerda, direita e cima.
// Uso: node scripts/arte/troll-chefe.mjs <folha.png> && npm run arte:atlas
import sharp from 'sharp';
import { gravarIndexado, quantizar } from './paleta.mjs';
import { assets } from './mapas.mjs';

const arquivo = process.argv[2];
if (!arquivo) throw new Error('Informe o PNG original da folha do troll.');

const tamanho = 64;
const quadros = 16;
const folha = Buffer.alloc(tamanho * tamanho * quadros * 4);
const colunas = [0, 290, 543, 761];
const linhas = [0, 307, 623, 937];
const poses = {
  frente: [0, 0],
  diagonalDireita: [1, 0],
  direita: [2, 0],
  costas: [2, 1],
  diagonalEsquerda: [1, 2],
  esquerda: [2, 2]
};
const ordem = [
  'frente', 'diagonalDireita', 'frente', 'diagonalEsquerda',
  'esquerda', 'diagonalEsquerda', 'esquerda', 'diagonalEsquerda',
  'direita', 'diagonalDireita', 'direita', 'diagonalDireita',
  'costas', 'costasEspelhado', 'costas', 'costasEspelhado'
];

const { width, height } = await sharp(arquivo).metadata();
if (width !== 761 || height !== 1238) throw new Error('Dimensões inesperadas da folha do troll.');

function recortarPose(pixels, largura, altura) {
  const visitados = new Uint8Array(largura * altura);
  let maior = [];
  for (let i = 0; i < visitados.length; i++) {
    if (visitados[i] || pixels[i * 4 + 3] < 128) continue;
    const grupo = [i];
    visitados[i] = 1;
    for (const p of grupo) {
      const x = p % largura, y = Math.floor(p / largura);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (x + dx < 0 || x + dx >= largura || y + dy < 0 || y + dy >= altura) continue;
        const vizinho = p + dy * largura + dx;
        if (visitados[vizinho] || pixels[vizinho * 4 + 3] < 128) continue;
        visitados[vizinho] = 1;
        grupo.push(vizinho);
      }
    }
    if (grupo.length > maior.length) maior = grupo;
  }
  if (!maior.length) throw new Error('Pose vazia na folha do troll.');
  let esquerda = largura, direita = 0, topo = altura, base = 0;
  const recorte = Buffer.alloc(pixels.length);
  // Descarta lascas e marcas de recorte desconectadas da silhueta.
  for (const p of maior) {
    const x = p % largura, y = Math.floor(p / largura);
    esquerda = Math.min(esquerda, x);
    direita = Math.max(direita, x);
    topo = Math.min(topo, y);
    base = Math.max(base, y);
    pixels.copy(recorte, p * 4, p * 4, p * 4 + 4);
  }
  return sharp(recorte, { raw: { width: largura, height: altura, channels: 4 } })
    .extract({ left: esquerda, top: topo, width: direita - esquerda + 1, height: base - topo + 1 })
    .resize({ height: 57, kernel: 'nearest' })
    .raw().toBuffer({ resolveWithObject: true });
}

const recortes = new Map();
for (const [nome, [coluna, linha]] of Object.entries(poses)) {
  const left = colunas[coluna], top = linhas[linha];
  const largura = colunas[coluna + 1] - left, altura = linhas[linha + 1] - top;
  const pixels = await sharp(arquivo).extract({ left, top, width: largura, height: altura }).ensureAlpha().raw().toBuffer();
  recortes.set(nome, await recortarPose(pixels, largura, altura));
}

// A folha fornece uma pose armada de costas sem cortes; alterna o apoio espelhando esse quadro.
const costas = recortes.get('costas');
recortes.set('costasEspelhado', await sharp(costas.data, { raw: costas.info })
  .flop().raw().toBuffer({ resolveWithObject: true }));

for (const [i, nome] of ordem.entries()) {
  const { data, info } = recortes.get(nome);
  const x = i * tamanho + Math.floor((tamanho - info.width) / 2);
  const y = 59 - info.height;
  if (info.width > tamanho) throw new Error(`Pose muito larga: ${nome}`);
  for (let linha = 0; linha < info.height; linha++) {
    const origem = linha * info.width * 4;
    const destino = ((y + linha) * tamanho * quadros + x) * 4;
    data.copy(folha, destino, origem, origem + info.width * 4);
  }
}
quantizar(folha, undefined, true)(tamanho * quadros, tamanho);
await gravarIndexado(new URL('arte/pacotes/troll-chefe.png', assets), folha, tamanho * quadros, tamanho);
