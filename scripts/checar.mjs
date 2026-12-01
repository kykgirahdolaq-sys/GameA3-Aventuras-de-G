// Checagem do jogo. Sucesso: uma linha. Falha: só as linhas do erro (máx. 30) e exit 1.
//   npm run checar                → completo (~70 s): [test → build → arte] AO MESMO TEMPO que o smoke. Grava o carimbo.
//   npm run checar -- --rapido    → test e tsc ao mesmo tempo + git diff --check (~10 s), para o vai-e-vem da tarefa.
//                                    Pula sozinho se este mesmo código já passou (carimbo do rápido ou do completo).
//   npm run checar -- --ja-testado → exit 0 se o código atual já passou no completo (mudança só em .md depois do
//                                    carimbo também conta); não roda nada.
// Smoke instável: se falhar, tenta uma 2ª vez sozinho; passou na 2ª = ok com aviso (anotado em .git/smoke-instavel.log).
// Carimbos ficam no .git comum (scripts/carimbos.mjs): valem na pasta principal e em todas as áreas de `npm run area`.
import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { carimbar, gitComum, jaPassou, sh, treeDaPasta, treeHead } from './carimbos.mjs';

const limpar = (t) => t.replace(/\x1b\[[0-9;]*m/g, '');
/** roda sem travar o resto (para rodar coisas ao mesmo tempo) */
const rodar = (cmd) => new Promise((ok) => {
  const p = spawn(cmd, { shell: true });
  let saida = '';
  p.stdout.on('data', (d) => { saida += d; });
  p.stderr.on('data', (d) => { saida += d; });
  p.on('close', (code) => ok({ ok: code === 0, code, saida: limpar(saida) }));
});
const linhasDeErro = (saida) => {
  const linhas = saida.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
  const erros = linhas.filter((l) => /error|fail|✗|×|FAIL|AssertionError|expected|trailing|whitespace|SMOKE|TRAVOU/i.test(l));
  return (erros.length ? erros : linhas.slice(-30)).slice(0, 30);
};
const falhar = (etapa, saida) => {
  console.error(`FALHOU em ${etapa}:\n${linhasDeErro(saida).join('\n')}`);
  process.exit(1);
};
const contarTestes = (saida) => {
  const m = saida.match(/Tests\s+(\d+) passed(?:\s+\|\s+\d+ \w+)*\s+\((\d+)\)/);
  return m ? `${m[1]}/${m[2]}` : 'ok';
};

if (process.argv.includes('--ja-testado')) {
  const ok = jaPassou('checar-ok', treeHead());
  console.log(ok ? 'ja testado: este commit passou no checar completo (ou só mudou texto .md depois)' : 'NAO testado: rode npm run checar');
  process.exit(ok ? 0 : 1);
}

const arvoreAntes = treeDaPasta();

if (process.argv.includes('--rapido')) {
  const d = sh('git diff --check');
  if (!d.ok) falhar('git diff --check', d.saida);
  if (jaPassou('rapido-ok', arvoreAntes) || jaPassou('checar-ok', arvoreAntes)) {
    console.log('ok (rapido) · este mesmo código já passou (carimbo): não repeti');
    process.exit(0);
  }
  const [t, ts] = await Promise.all([rodar('npx vitest run'), rodar('npx tsc --noEmit')]);
  if (!t.ok) falhar('test', t.saida);
  if (!ts.ok) falhar('tsc', ts.saida);
  if (treeDaPasta() === arvoreAntes) carimbar('rapido-ok', arvoreAntes);
  console.log(`ok (rapido) · test ${contarTestes(t.saida)} · tsc ok · diff ok  — o completo roda uma vez no fim da etapa: npm run entregar`);
  process.exit(0);
}

// Completo: a fila leve (test, build e checagens de arte, ~35 s) roda AO MESMO TEMPO que o smoke (~60 s).
const d = sh('git diff --check');
if (!d.ok) falhar('git diff --check', d.saida);
let testes = 'ok';
const fila = (async () => {
  for (const [nome, cmd] of [
    ['test', 'npx vitest run'],
    ['build', 'npm run build'],
    ['arte:alarme (quadros ruins)', 'npm run arte:alarme --silent'],
    ['baseline do arte:diff', 'npm run arte:baseline --silent'],
    ['andar visual (quadros do herói)', 'npm run andar:visual --silent'],
  ]) {
    const r = await rodar(cmd);
    if (!r.ok) return { nome, ...r };
    if (nome === 'test') testes = contarTestes(r.saida);
  }
  return { ok: true };
})();
const smokeOk = (r) => r.ok && /SMOKE OK/.test(r.saida);
const [f, s1] = await Promise.all([fila, rodar('node scripts/smoke-jogo.mjs')]);
if (!f.ok) falhar(f.nome, f.saida);
let aviso = '';
if (!smokeOk(s1)) {
  // 2ª tentativa sozinha, já sem o build disputando o PC
  const s2 = await rodar('node scripts/smoke-jogo.mjs');
  if (!smokeOk(s2)) falhar('smoke (falhou 2 vezes seguidas: erro de verdade)', s2.saida);
  const motivo = linhasDeErro(s1.saida).slice(0, 3).join(' | ');
  aviso = ' (smoke instável: falhou na 1ª e passou na 2ª; anotado em .git/smoke-instavel.log)';
  appendFileSync(join(gitComum(), 'smoke-instavel.log'), `${new Date().toISOString()} ${motivo}\n`);
}

// Só carimba se os arquivos não mudaram durante a checagem (outro bot mexendo ao mesmo tempo).
if (treeDaPasta() === arvoreAntes) { carimbar('checar-ok', arvoreAntes); carimbar('rapido-ok', arvoreAntes); }
console.log(`ok · test ${testes} · build ok · alarme ok · baseline ok · smoke ok · carimbo gravado${aviso}`);
