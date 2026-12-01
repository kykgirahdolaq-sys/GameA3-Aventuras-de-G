// Áreas de trabalho em paralelo: cada dev (G-Back, G-Front...) programa na própria cópia do jogo, ao mesmo tempo,
// sem um atrapalhar o outro. No fim, `juntarAreas()` (chamado pelo `npm run revisar` e pelo `npm run entregar`, na pasta
// principal) junta tudo no `main` local. Nada vai ao GitHub antes do `npm run entregar`.
//   - cópia = "worktree" do Git em %USERPROFILE%\GameA3-areas\<nome> (FORA do OneDrive: sincronizar milhares de arquivos
//     deixaria tudo lento), ramo `area/<nome>`;
//   - node_modules da área é um atalho (junction) para o da pasta principal: nada de instalar de novo;
//   - carimbos de teste são compartilhados (scripts/carimbos.mjs): o que a área testou não é testado de novo no mesmo código.
import { existsSync, realpathSync, statSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { gitComum, sh } from './carimbos.mjs';

export const PASTA_AREAS = process.env.AREAS_DIR || join(homedir(), 'GameA3-areas');
export const principal = () => dirname(gitComum());
const git = (args, cwd = principal()) => sh(`git ${args}`, { cwd });
const MAPA = 'docs/MAPA-DO-CODIGO.md';

/** ramos area/* e quantos commits cada um tem que o main local ainda não tem */
export function listarAreas() {
  const ramos = git('for-each-ref --format=%(refname:short) refs/heads/area').out.split(/\r?\n/).filter(Boolean);
  return ramos.map((ramo) => {
    const nome = ramo.slice('area/'.length);
    const pasta = join(PASTA_AREAS, nome);
    const novos = Number(git(`rev-list --count main..${ramo}`).out || 0);
    const existe = existsSync(join(pasta, '.git'));
    const sujos = existe ? sh('git status --porcelain --untracked-files=no', { cwd: pasta }).out : '';
    const soltos = existe ? sh('git ls-files --others --exclude-standard -- src public scripts server electron', { cwd: pasta }).out : '';
    return { nome, ramo, pasta, novos, existe, sujos, soltos, paradoMin: minutosSemMexer(pasta, sujos, soltos) };
  });
}

/** sobra de área sem ninguém mexer há este tempo = bot parado (não bloqueia envio por fora do time) */
export const MIN_PARADO = 20;

/** minutos desde a última mudança nos arquivos sujos/soltos da área (null = área limpa) */
function minutosSemMexer(pasta, sujos, soltos) {
  const arquivos = [
    // linha do porcelain: " M caminho" ou "R  antigo -> novo" (o sh pode ter tirado o espaço do começo)
    ...sujos.split(/\r?\n/).filter(Boolean).map((l) => l.replace(/^\s*\S+\s+/, '').split(' -> ').at(-1)),
    ...soltos.split(/\r?\n/).filter(Boolean),
  ];
  if (!arquivos.length) return null;
  let ultima = 0;
  for (const f of arquivos) {
    try { ultima = Math.max(ultima, statSync(join(pasta, f.replace(/^"|"$/g, ''))).mtimeMs); } catch { /* apagado */ }
  }
  return ultima ? Math.floor((Date.now() - ultima) / 60000) : 0;
}

/**
 * Junta no main local (pasta principal) os commits de todas as áreas. Conflito = nada muda (merge desfeito) e volta a lista.
 * Conflito só no mapa do código (arquivo gerado) é resolvido sozinho, gerando o mapa de novo.
 * Devolve { ok, juntadas: [{nome, novos}], conflito?: {nome, arquivos} }.
 */
export function juntarAreas() {
  const juntadas = [];
  for (const a of listarAreas()) {
    if (!a.novos) continue;
    const r = git(`merge --no-edit -q -m "Junta a área ${a.nome} (trabalho em paralelo da etapa)" ${a.ramo}`);
    if (!r.ok) {
      const arquivos = git('diff --name-only --diff-filter=U').out.split(/\r?\n/).filter(Boolean);
      if (arquivos.length && arquivos.every((f) => f === MAPA) && sh('node scripts/mapa.mjs', { cwd: principal() }).ok) {
        git(`add ${MAPA}`);
        if (git('commit --no-edit -q').ok) { juntadas.push({ nome: a.nome, novos: a.novos }); continue; }
      }
      git('merge --abort');
      return { ok: false, juntadas, conflito: { nome: a.nome, arquivos: arquivos.length ? arquivos : [r.saida.split(/\r?\n/).slice(-3).join(' ')] } };
    }
    juntadas.push({ nome: a.nome, novos: a.novos });
  }
  return { ok: true, juntadas };
}

/**
 * Começo de etapa (G-Gerente): traz para o main local o que chegou ao GitHub por fora do time (outra ferramenta, outra sessão),
 * para os devs já começarem em cima disso e o entregar não dar conflito no fim. Merge, sem reescrever nada. Devolve texto.
 */
export function atualizarDoGithub() {
  if (!git('fetch -q origin main').ok) throw new Error('sem acesso ao GitHub (git fetch); siga a etapa assim mesmo');
  const novos = Number(git('rev-list --count main..origin/main').out || 0);
  if (!novos) return 'GITHUB: o main local já tem tudo do GitHub';
  if (git('rev-parse --abbrev-ref HEAD').out !== 'main') throw new Error('a pasta principal não está no ramo main; não mexi');
  const sujos = git('status --porcelain --untracked-files=no').out;
  if (sujos) throw new Error(`pasta principal com mudança sem commit (não juntei o GitHub): ${sujos.replace(/\s+/g, ' ')}`);
  const lista = git('log --oneline --no-merges main..origin/main').out;
  if (!git('merge --no-edit -q origin/main').ok) {
    const arquivos = git('diff --name-only --diff-filter=U').out.replace(/\s+/g, ' ');
    git('merge --abort');
    throw new Error(`conflito ao juntar o GitHub no main local (nada mudou): ${arquivos}`);
  }
  return `GITHUB: juntei ${novos} commit(s) que chegaram por fora do time:\n${lista}`;
}

/** cria a área (ou deixa pronta para a próxima tarefa). Devolve texto para mostrar. Lança erro com mensagem em português. */
export function prepararArea(nome, { puxar } = {}) {
  if (!/^[a-z0-9-]{2,20}$/.test(nome)) throw new Error(`nome de área inválido: "${nome}" (use letras minúsculas, ex.: back, front)`);
  const raiz = principal();
  const pasta = join(PASTA_AREAS, nome);
  const ramo = `area/${nome}`;
  const existeRamo = git(`rev-parse --verify -q refs/heads/${ramo}`).ok;
  const pendentes = existeRamo ? Number(git(`rev-list --count main..${ramo}`).out || 0) : 0;
  const msgs = [];

  if (!existsSync(join(pasta, '.git'))) {
    git('worktree prune');
    // ramo com trabalho ainda não juntado é mantido como está; senão começa do main local
    const r = pendentes ? git(`worktree add -q "${pasta}" ${ramo}`) : git(`worktree add -q -B ${ramo} "${pasta}" main`);
    if (!r.ok) throw new Error(`não consegui criar a área: ${r.saida}`);
    msgs.push(pendentes ? `área recriada com ${pendentes} commit(s) seus ainda não juntados` : 'área criada a partir do main');
  } else {
    const sujos = sh('git status --porcelain --untracked-files=no', { cwd: pasta }).out;
    if (sujos) msgs.push(`ATENÇÃO: há mudança sem commit nesta área (não mexi): ${sujos.replace(/\s+/g, ' ')}`);
    else if (pendentes) msgs.push(`continua de onde parou: ${pendentes} commit(s) seus ainda não juntados ao main`);
    else {
      // já juntado (ou nada feito): começa a tarefa nova do main atual
      sh('git reset -q --hard main', { cwd: pasta });
      msgs.push('área atualizada para o main atual');
    }
  }

  const nm = join(pasta, 'node_modules');
  if (!existsSync(nm)) symlinkSync(realpathSync(join(raiz, 'node_modules')), nm, 'junction');

  if (puxar) {
    const r = sh(`git merge --no-edit -q -m "Puxa o trabalho da área ${puxar}" area/${puxar}`, { cwd: pasta });
    if (!r.ok) {
      const arquivos = sh('git diff --name-only --diff-filter=U', { cwd: pasta }).out.replace(/\s+/g, ' ');
      sh('git merge --abort', { cwd: pasta });
      throw new Error(`conflito ao puxar a área ${puxar} (nada mudou): ${arquivos || r.saida}`);
    }
    msgs.push(`puxei o que a área ${puxar} já tem em commit`);
  }

  const topo = sh('git log -1 --format="%h %s"', { cwd: pasta }).out;
  return [
    `AREA ${nome}: ${pasta}`,
    `ramo ${ramo} · último commit: ${topo}`,
    ...msgs.map((m) => `- ${m}`),
    'Rode TODOS os comandos (cd, testes, git add/commit) nesta pasta. Sem push: o G-QA junta as áreas com npm run revisar.',
  ].join('\n');
}
