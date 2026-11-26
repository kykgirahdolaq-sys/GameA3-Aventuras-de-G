// npm run arte:alarme [-- --sem-excecoes]: alarme sem IA de quadros ruins nos ciclos de andar.
// Lê limites e exceções de src/config/arteLimites.ts. Sai com falha se houver quadro acima do limite.
import { readFile } from 'node:fs/promises';
import { direcoes, lerTextura, medidas, texturasAndando } from './quadros.mjs';

const fonte = await readFile(new URL('../../src/config/arteLimites.ts', import.meta.url), 'utf8');
const limite = (nome) => Number(fonte.match(new RegExp(nome + ':\\s*(\\d+)'))[1]);
const L = { parado: limite('pixelsMinimosPct'), pix: limite('pixelsDiferentesPct'), caixa: limite('caixaPx'), pes: limite('pesPx'), cores: limite('coresPct') };
const excecoes = process.argv.includes('--sem-excecoes') ? [] :
  [...(fonte.match(/arteExcecoes[^=]*=\s*\[([\s\S]*?)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map(m => m[1]);

const heroi = await readFile(new URL('../../src/config/heroiQuadros.ts', import.meta.url), 'utf8');
const listaHeroi = Object.fromEntries([...heroi.matchAll(/^\s+(baixo|esquerda|direita|cima):\s*\[([\d,\s]+)\]/gm)]
  .map(m => [m[1], m[2].split(',').map(Number)]));
const histograma = (p) => {
  const h = new Map(); let n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 40) { n++; const k = ((p[i] >> 5) << 6) | ((p[i + 1] >> 5) << 3) | (p[i + 2] >> 5); h.set(k, (h.get(k) || 0) + 1); }
  return { h, n };
};
const distancia = (a, b) => {
  let s = 0;
  for (const k of new Set([...a.h.keys(), ...b.h.keys()])) s += Math.abs((a.h.get(k) || 0) / a.n - (b.h.get(k) || 0) / b.n);
  return (100 * s) / 2;
};

const achados = [];
for (const t of await texturasAndando()) {
  const { quadros, tam } = await lerTextura(t, t.nome);
  quadros.forEach((todos, d) => {
   const ordem = t.nome.startsWith('cavaleiro') ? listaHeroi[direcoes[d]] : todos.map((_, i) => i + 1);
   const linha = ordem.map(n => todos[n - 1]);
   linha.forEach((p, q) => {
    const r = linha[(q + 1) % linha.length];
    let dif = 0, ops = 0;
    for (let i = 3; i < p.length; i += 4) { const a = p[i] > 40, b = r[i] > 40; if (a || b) ops++; if (a !== b) dif++; }
    const m = medidas(p, tam), n = medidas(r, tam);
    const motivos = [];
    if (100 * dif / (ops || 1) < L.parado) motivos.push(`quadros quase idênticos (${(100 * dif / (ops || 1)).toFixed(1)}% de diferença, mínimo ${L.parado}): pernas paradas, o personagem desliza`);
    const pct = (100 * dif) / (ops || 1);
    if (pct > L.pix) motivos.push(`${pct.toFixed(0)}% dos pixels diferem (limite ${L.pix})`);
    if (Math.abs(n.w - m.w) > L.caixa) motivos.push(`largura varia ${n.w - m.w}px (limite ${L.caixa})`);
    if (Math.abs(n.h - m.h) > L.caixa) motivos.push(`altura varia ${n.h - m.h}px (limite ${L.caixa})`);
    if (Math.abs(n.pes - m.pes) > L.pes) motivos.push(`pés mudam ${n.pes - m.pes}px (limite ${L.pes})`);
    const c = distancia(histograma(p), histograma(r));
    if (c > L.cores) motivos.push(`cores/peças mudam ${c.toFixed(0)}% (limite ${L.cores}): escudo, capa ou lado do corpo`);
    if (motivos.length) achados.push({ id: `${t.nome}/${direcoes[d]}/quadro ${ordem[q]}→${ordem[(q + 1) % ordem.length]}`, motivos });
  });
  });
}
const novos = achados.filter(a => !excecoes.includes(a.id));
const ativas = achados.length - novos.length;
for (const a of novos) console.log(`${a.id}: ${a.motivos.join('; ')}`);
const velhas = excecoes.filter(e => !achados.some(a => a.id === e));
if (velhas.length) console.log(`aviso: exceções que já não acusam (remova de arteExcecoes): ${velhas.join(', ')}`);
if (novos.length) { console.error(`ALARME: ${novos.length} transição(ões) de quadros acima do limite (${ativas} em exceções).`); process.exit(1); }
console.log(`alarme de quadros ok · ${ativas} exceção(ões) conhecida(s)`);
