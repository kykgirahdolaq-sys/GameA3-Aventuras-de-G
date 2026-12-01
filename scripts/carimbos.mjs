// Carimbos de teste: "este código já passou neste teste". Ficam no .git comum, então valem em qualquer área
// (pasta principal e cópias de trabalho de `npm run area`): mesmo código = mesmo carimbo, e ninguém repete o teste.
// A chave é a "foto" (tree) dos arquivos como estão na pasta (com código novo ainda sem commit; soltos em docs/ ficam de fora).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** roda um comando; `saida` = stdout + stderr, `out` = só stdout */
export const sh = (cmd, { env, cwd } = {}) => {
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', cwd, maxBuffer: 64 * 1024 * 1024, env: env ? { ...process.env, ...env } : process.env });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), saida: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const linha1 = (s) => s.split(/\r?\n/)[0].trim();

export const gitDir = () => resolve(linha1(sh('git rev-parse --git-dir').out));
export const gitComum = () => resolve(linha1(sh('git rev-parse --git-common-dir').out));
/** true se esta pasta é uma área de trabalho (`npm run area`), e não a pasta principal */
export const ehArea = () => gitDir() !== gitComum();
// Sem `HEAD^{tree}`: no Windows o `^` some no cmd.exe.
export const treeHead = () => linha1(sh('git log -1 --format=%T HEAD').out);

/** tree dos arquivos do Git como estão na pasta (inclui mudança ainda sem commit), sem mexer no índice real */
export function treeDaPasta() {
  const idx = join(gitDir(), 'carimbo-index');
  const env = { GIT_INDEX_FILE: idx };
  sh('git read-tree HEAD', { env });
  sh('git add -u', { env });
  // arquivo NOVO de código (ainda sem commit) também entra: testar antes do commit vale depois dele.
  // Prints e referências soltos em docs/ ficam de fora.
  sh('git add -A -- src public scripts server electron index.html', { env });
  const t = linha1(sh('git write-tree', { env }).out);
  rmSync(idx, { force: true });
  return t;
}

const arquivo = (nome) => join(gitComum(), nome);
const ler = (nome) => (existsSync(arquivo(nome)) ? readFileSync(arquivo(nome), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : []);
/** grava a chave no carimbo `nome` (guarda as 40 últimas) */
export function carimbar(nome, chave) {
  const linhas = ler(nome).filter((l) => l !== chave);
  linhas.push(chave);
  writeFileSync(arquivo(nome), linhas.slice(-40).join('\n') + '\n');
}
export const temCarimbo = (nome, chave) => ler(nome).includes(chave);

/** só textos .md mudaram entre as duas trees? */
const soMd = (de, para) => {
  const r = sh(`git diff --name-only ${de} ${para}`);
  const mudados = r.out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return r.ok && mudados.length > 0 && mudados.every((f) => /\.md$/i.test(f));
};

/** O código (tree) já passou no teste `nome`? Vale também se, desde um carimbo, só mudaram textos `.md`. */
export function jaPassou(nome, tree) {
  const linhas = ler(nome);
  if (linhas.includes(tree)) return true;
  return linhas.slice(-5).some((c) => soMd(c, tree));
}

/** chave do roteiro: código + conteúdo do roteiro (o roteiro pode estar fora do Git, em .roteiros/) */
export const chaveRoteiro = (tree, caminho) =>
  `${tree} ${createHash('sha1').update(readFileSync(caminho)).digest('hex').slice(0, 16)}`;
