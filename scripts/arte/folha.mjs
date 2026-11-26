// npm run arte:folha [textura] [-- --caminhada: só os quadros usados ao andar]: folha de conferência com todos os quadros (2x), uma linha por direção.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { direcoes, lerTextura, medidas, texturasAndando } from './quadros.mjs';

const alvo = process.argv.slice(2).filter(a => !a.startsWith('--'));
const todas = await texturasAndando();
const nomes = alvo.length ? alvo : ['cavaleiro', 'cavaleiro-sem-arma'];
const esc = 2, pad = 6, fundo = [58, 64, 74, 255], moldura = [235, 235, 235, 255], guia = [255, 60, 60, 255];
await mkdir(new URL('../../tmp/folhas/', import.meta.url), { recursive: true });
for (const nome of nomes) {
  const t = todas.find(x => x.nome === nome);
  if (!t) { console.error(`Textura desconhecida: ${nome}. Opções: ${todas.map(x => x.nome).join(', ')}`); process.exit(1); }
  let { quadros, tam } = await lerTextura(t, nome);
  const caminhada = process.argv.includes('--caminhada');
  if (caminhada && nome.startsWith('cavaleiro')) { // só os quadros usados ao andar (src/config/heroiQuadros.ts)
    const fonte = await readFile(new URL('../../src/config/heroiQuadros.ts', import.meta.url), 'utf8');
    quadros = quadros.map((linha, d) => {
      const lista = fonte.match(new RegExp(String.raw`^\s+${direcoes[d]}:\s*\[([\d,\s]+)\]`, 'm'))[1].split(',').map(Number);
      return lista.map(n => linha[n - 1]);
    });
  }
  const cel = tam * esc + pad * 2, colunas = Math.max(...quadros.map(l => l.length));
  const png = new PNG({ width: colunas * cel, height: 4 * cel });
  for (let i = 0; i < png.data.length; i += 4) png.data.set(fundo, i);
  const ponto = (x, y, cor) => png.data.set(cor, (y * png.width + x) * 4);
  quadros.forEach((linha, d) => linha.forEach((px, q) => {
    const ox = q * cel, oy = d * cel;
    for (let x = 0; x < cel; x++) { ponto(ox + x, oy, moldura); ponto(ox + x, oy + cel - 1, moldura); }
    for (let y = 0; y < cel; y++) { ponto(ox, oy + y, moldura); ponto(ox + cel - 1, oy + y, moldura); }
    for (let y = 0; y < tam * esc; y++) for (let x = 0; x < tam * esc; x++) {
      const s = ((Math.floor(y / esc)) * tam + Math.floor(x / esc)) * 4, a = px[s + 3] / 255;
      if (!a) continue;
      const o = ((oy + pad + y) * png.width + ox + pad + x) * 4;
      for (let c = 0; c < 3; c++) png.data[o + c] = Math.round(px[s + c] * a + png.data[o + c] * (1 - a));
    }
  }));
  quadros.forEach((linha, d) => {
    const y = d * cel + pad + (medidas(linha[0], tam).pes + 1) * esc;
    for (let x = 0; x < png.width; x++) if (x % 4 < 3) ponto(x, y, guia);
  });
  const saida = fileURLToPath(new URL(`../../tmp/folhas/${nome}${caminhada ? '-caminhada' : ''}.png`, import.meta.url));
  await writeFile(saida, PNG.sync.write(png));
  console.log(`folha: ${saida} (${png.width}x${png.height}; linhas: ${direcoes.join('/')})`);
}
