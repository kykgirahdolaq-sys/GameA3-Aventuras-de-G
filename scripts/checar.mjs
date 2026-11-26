// Roda test + build + git diff --check + alarme de quadros + trava do baseline + smoke, parando no primeiro erro.
// Sucesso: uma linha. Falha: só as linhas do erro (máx. 30) e exit 1.
import { spawnSync } from 'node:child_process';

const rodar = (cmd) => {
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { ok: r.status === 0, saida: `${r.stdout ?? ''}\n${r.stderr ?? ''}` };
};
const limpar = (t) => t.replace(/\x1b\[[0-9;]*m/g, '');
const falhar = (etapa, saida) => {
  const linhas = limpar(saida).split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
  const erros = linhas.filter((l) => /error|fail|✗|×|FAIL|AssertionError|expected|trailing|whitespace|SMOKE/i.test(l));
  const mostrar = (erros.length ? erros : linhas.slice(-30)).slice(0, 30);
  console.error(`FALHOU em ${etapa}:\n${mostrar.join('\n')}`);
  process.exit(1);
};

const t = rodar('npm test');
if (!t.ok) falhar('test', t.saida);
const m = limpar(t.saida).match(/Tests\s+(\d+) passed(?:\s+\|\s+\d+ \w+)*\s+\((\d+)\)/);
const testes = m ? `${m[1]}/${m[2]}` : 'ok';

const b = rodar('npm run build');
if (!b.ok) falhar('build', b.saida);

const d = rodar('git diff --check');
if (!d.ok) falhar('git diff --check', d.saida);

const a = rodar('npm run arte:alarme --silent');
if (!a.ok) falhar('arte:alarme (quadros ruins)', a.saida);

const bl = rodar('npm run arte:baseline --silent');
if (!bl.ok) falhar('baseline do arte:diff', bl.saida);

const av = rodar('npm run andar:visual --silent');
if (!av.ok) falhar('andar visual (quadros do herói)', av.saida);

const s = rodar('npm run smoke');
if (!s.ok || !/SMOKE OK/.test(s.saida)) falhar('smoke', s.saida);

console.log(`ok · test ${testes} · build ok · alarme ok · baseline ok · smoke ok`);
