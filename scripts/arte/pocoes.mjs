// npm run arte:pocoes: desenha os 4 ícones de consumíveis (16×16) nos quadros 24–27 do pacote `armas.png`
// (textura `items`). Só cores da paleta de 58. Rodar antes de `npm run arte:atlas`.
// 24 vida pequena · 25 vida grande · 26 mana · 27 antídoto.
import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado } from './paleta.mjs';

const comum = { o: '151b2b', g: '91a9b7', w: 'dce6e9', c: 'b68c56', k: '80603d' };
const frasco = {
  pequeno: [
    '................', '................', '................',
    '.....oooooo.....', '.....ockkco.....', '......oooo......', '......ogwo......', '.....oogwoo.....',
    '....oLHHMMLo....', '...oLHwMMMMLo...', '...oLHMMMMMLo...', '...oLMMMMMLLo...',
    '...oLMMMMLLLo...', '....oLLLLLLo....', '.....oooooo.....', '................'
  ],
  grande: [
    '................', '.....oooooo.....', '.....ockkco.....', '.....oooooo.....', '......ogwo......',
    '......ogwo......', '.....oogwoo.....', '....oLHHMMLo....', '...oLHwHMMMLo...',
    '..oLHwHMMMMMLo..', '..oLHHMMMMMMLo..', '..oLMMMMMMMLLo..', '..oLMMMMMMLLLo..',
    '...oLMMMMLLLo...', '....ooLLLLoo....', '......oooo......'
  ],
  // Antídoto: vidro mais fino e cruz clara no líquido.
  fino: [
    '................', '................', '......oooo......', '......okco......',
    '......oooo......', '......ogwo......', '.....oogwoo.....', '....oLHHMMLo....',
    '....oLHMwMLo....', '....oLMwwwLo....', '....oLMMwMLo....', '....oLMMMMLo....',
    '....oLMMMLLo....', '.....oLLLLo.....', '......oooo......', '................'
  ]
};
const liquidos = {
  24: ['pequeno', { L: '632633', M: 'aa3935', H: 'eb6940' }],
  25: ['grande', { L: 'aa3935', M: 'eb6940', H: 'ffad57' }],
  26: ['pequeno', { L: '394d78', M: '5878aa', H: '80afd2' }],
  27: ['fino', { L: '416044', M: '67834c', H: 'a5ad60' }]
};
const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));

function desenhar(quadro, [forma, tintas]) {
  const cores = { ...comum, ...tintas };
  const icone = new PNG({ width: 16, height: 16 });
  icone.data.fill(0);
  frasco[forma].forEach((linha, y) => {
    if (linha.length !== 16) throw new Error(`Linha ${y} de "${forma}" não tem 16 colunas: "${linha}"`);
    [...linha].forEach((letra, x) => {
      if (letra === '.') return;
      if (!cores[letra]) throw new Error(`Letra desconhecida "${letra}" em "${forma}"`);
      icone.data.set([...rgb(cores[letra]), 255], (y * 16 + x) * 4);
    });
  });
  return icone;
}

async function gravar(caminho) {
  const folha = PNG.sync.read(await readFile(new URL(caminho, assets)));
  const largura = Math.max(folha.width, 28 * 16);
  const nova = new PNG({ width: largura, height: 16 });
  nova.data.fill(0);
  PNG.bitblt(folha, nova, 0, 0, folha.width, 16, 0, 0);
  for (const [quadro, receita] of Object.entries(liquidos)) {
    const x0 = Number(quadro) * 16;
    for (let y = 0; y < 16; y++) nova.data.fill(0, (y * largura + x0) * 4, (y * largura + x0 + 16) * 4);
    PNG.bitblt(desenhar(quadro, receita), nova, 0, 0, 16, 16, x0, 0);
  }
  await gravarIndexado(new URL(caminho, assets), nova.data, largura, 16);
}
await gravar('arte/pacotes/armas.png');
await gravar('pacotes/armas.png');
console.log('4 ícones de poções gravados nos quadros 24–27.');
