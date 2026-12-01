// Teste por roteiro: abre o jogo UMA vez e roda TODOS os passos de um ou mais roteiros, depois fecha.
// Uso: npm run testar -- <roteiro.mjs> [outro.mjs ...] [--sem-dev] [--tamanho 1920x1080] [--pular-testados]
// Roteiro = módulo que exporta uma função async que recebe `j`:
//   export default async (j) => {
//     await j.passo('vai à Cripta', () => j.irPara('ruinas', 555));
//     await j.passo('chefe vivo', async () => j.checar(await j.page.evaluate(() => window.__devArena.estado().chefeVivo)));
//     await j.foto('cripta');
//   };
// `j` tem: page, passo(nome, fn), checar(cond, msg), foto(nome), irPara(mapa, x), salaDoChefe(), clicar(x, y),
//          ate(fn, arg, ms), esperar(ms). Um passo que falha é anotado e os seguintes continuam.
// Roteiro da etapa (o QA reaproveita sozinho): scripts/roteiros/<etapa>-<area>.mjs, com commit. Rascunho: .roteiros/ (fora do Git).
// Carimbo: roteiro que passou neste mesmo código fica anotado; `--pular-testados` (usado pelo `npm run revisar`) não o roda de novo.
// Tamanho: --tamanho 1920x1080 confere a tela nesse tamanho (fotos nas capturas). Nunca use a tela real do PC.
// Limite: TESTE_LIMITE_S (padrão 240 s + 60 s por roteiro extra). Saída curta: ✓/✗ por passo, erros de página, pasta das capturas.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { carimbar, chaveRoteiro, temCarimbo, treeDaPasta } from './carimbos.mjs';
import { abrirJogo, ate, clicar, irPara, lerTamanho, salaDoChefe, vigiar } from './jogo-teste.mjs';

const args = process.argv.slice(2);
const iTam = args.indexOf('--tamanho');
const tamanho = iTam >= 0 ? lerTamanho(args[iTam + 1]) : null;
if (iTam >= 0 && !tamanho) { console.error('--tamanho precisa ser LARGURAxALTURA, ex.: --tamanho 1920x1080'); process.exit(2); }
const arquivos = args.filter((a, i) => !a.startsWith('--') && !(iTam >= 0 && i === iTam + 1));
if (!arquivos.length) { console.error('uso: npm run testar -- <roteiro.mjs> [outro.mjs ...] [--sem-dev] [--tamanho 1920x1080]'); process.exit(2); }

const SUFIXO = tamanho ? ` @${tamanho.width}x${tamanho.height}` : '';
const tree = treeDaPasta();
const chave = (arq) => chaveRoteiro(tree, arq) + SUFIXO.replace(' ', '');
let fila = arquivos.map((a) => resolve(a));
if (args.includes('--pular-testados')) {
  const pulados = fila.filter((a) => temCarimbo('roteiros-ok', chave(a)));
  for (const a of pulados) console.log(`= ${a}: já passou neste mesmo código (carimbo), não abri o jogo para ele`);
  fila = fila.filter((a) => !pulados.includes(a));
  if (!fila.length) { console.log('TESTE OK: todos os roteiros já tinham passado neste código'); process.exit(0); }
}

const roteiros = [];
for (const arq of fila) {
  const fn = (await import(pathToFileURL(arq).href)).default;
  if (typeof fn !== 'function') { console.error(`${arq} precisa de "export default async (j) => { ... }"`); process.exit(2); }
  roteiros.push({ arq, fn });
}

vigiar(Number(process.env.TESTE_LIMITE_S || 240 + 60 * (roteiros.length - 1)), 'TESTE');
const resultados = [];
let jogo;
try {
  jogo = await abrirJogo({ modoDev: !args.includes('--sem-dev'), tamanho });
  const { page } = jogo;
  for (const r of roteiros) {
    const prefixo = roteiros.length > 1 ? `[${r.arq.split(/[\\/]/).pop()}] ` : '';
    const j = {
      page,
      clicar: (x, y) => clicar(page, x, y),
      ate: (fn, arg, ms) => ate(page, fn, arg, ms),
      irPara: (mapa, x) => irPara(page, mapa, x),
      salaDoChefe: () => salaDoChefe(page),
      esperar: (ms) => page.waitForTimeout(ms),
      foto: (nome) => jogo.foto(nome),
      checar(cond, msg = 'condição falsa') { if (!cond) throw new Error(msg); },
      async passo(nome, fn) {
        const t0 = Date.now();
        try { await fn(); resultados.push({ arq: r.arq, nome: prefixo + nome, ok: true, ms: Date.now() - t0 }); }
        catch (e) {
          resultados.push({ arq: r.arq, nome: prefixo + nome, ok: false, ms: Date.now() - t0, erro: e.message.split('\n')[0] });
          await jogo.foto(`falha-${resultados.length}`).catch(() => {});
        }
      },
    };
    try { await r.fn(j); }
    catch (e) { resultados.push({ arq: r.arq, nome: `${prefixo}rodar o roteiro`, ok: false, erro: e.message.split('\n')[0] }); }
  }
} catch (e) {
  resultados.push({ nome: 'abrir o jogo', ok: false, erro: e.message.split('\n')[0] });
} finally {
  if (jogo) await jogo.fechar();
}

for (const r of resultados) console.log(`${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : ` — ${r.erro}`}`);
const erros = jogo?.erros ?? [];
for (const e of erros.slice(0, 10)) console.log(`! ${e}`);
if (jogo) console.log(`capturas: ${jogo.shotDir}`);
const falhas = resultados.filter((r) => !r.ok).length;
const ok = !falhas && !erros.length;
// Carimba só se o código não mudou durante o teste (outro bot mexendo na mesma pasta).
if (ok && treeDaPasta() === tree) for (const r of roteiros) carimbar('roteiros-ok', chave(r.arq));
console.log(ok ? `TESTE OK${SUFIXO}: ${resultados.length} passo(s)` : `TESTE FALHOU${SUFIXO}: ${falhas} passo(s), ${erros.length} erro(s) de página`);
process.exit(ok ? 0 : 1);
