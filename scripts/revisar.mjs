// Revisão da etapa num comando só. Na pasta principal (G-QA): junta as áreas, mostra o que mudou, testa sem repetir o que já
// passou e roda os roteiros da etapa com o jogo aberto UMA vez. Numa área (dev, antes de responder PRONTO): a mesma revisão
// só do que a área fez — e o que passar aqui fica carimbado, então o QA não repete.
// Uso: npm run revisar -- [roteiro.mjs ...] [--desde <hash>] [--tamanho 1920x1080]
//   - base padrão = origin/main (tudo o que a etapa fez e ainda não foi entregue);
//   - roteiros: os passados aqui + os de scripts/roteiros/ criados ou mudados na etapa (menos exemplo.mjs);
//     roteiro que já passou neste mesmo código não abre o jogo de novo (carimbo);
//   - testes: carimbo do completo ou do rápido cobre o código = não roda nada; senão `checar --rapido` (~10 s).
// O QA não escreve script próprio, não liga servidor e não usa a tela real: tudo passa por aqui.
import { listarAreas, juntarAreas } from './areas.mjs';
import { ehArea, sh } from './carimbos.mjs';

const args = process.argv.slice(2);
const valor = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : null; };
const base = valor('--desde') || 'origin/main';
const tamanho = valor('--tamanho');
const pularValor = new Set(['--desde', '--tamanho'].map((f) => args.indexOf(f) + 1).filter((i) => i > 0));
const roteirosPedidos = args.filter((a, i) => !a.startsWith('--') && !pularValor.has(i));
const problemas = [];
const naArea = ehArea();

if (!naArea) {
  console.log('== juntando as áreas');
  const sujos = sh('git status --porcelain --untracked-files=no').out;
  if (sujos) problemas.push(`pasta principal com mudança sem commit (não juntei as áreas): ${sujos.replace(/\s+/g, ' ')}`);
  else {
    const r = juntarAreas();
    for (const j of r.juntadas) console.log(`juntei a área ${j.nome} (${j.novos} commit(s))`);
    if (!r.ok) {
      console.log(`REVISAO COM PROBLEMAS:\n- CONFLITO ao juntar a área ${r.conflito.nome}: ${r.conflito.arquivos.join(', ')}` +
        `\n  (nada mudou; o dono da área roda "git merge main" na área, resolve, faz commit, e o QA roda npm run revisar de novo)`);
      process.exit(1);
    }
    if (!r.juntadas.length) console.log('nada novo nas áreas');
  }
  for (const a of listarAreas()) {
    if (a.sujos) problemas.push(`área ${a.nome} tem mudança SEM COMMIT (não entrou na revisão): ${a.sujos.replace(/\s+/g, ' ')}`);
    if (a.soltos) problemas.push(`área ${a.nome} tem arquivo novo fora do Git (esquecido no commit?): ${a.soltos.replace(/\s+/g, ' ')}`);
  }
  // GitHub andou durante a etapa? Simula a junção (sem mexer em nada) para o conflito aparecer agora, não no entregar.
  if (sh('git fetch -q origin main').ok && Number(sh('git rev-list --count HEAD..origin/main').out) > 0) {
    const simula = sh('git merge-tree --write-tree --name-only --no-messages HEAD origin/main');
    if (simula.ok) console.log('o GitHub tem commits novos, sem conflito: o entregar junta sozinho');
    else problemas.push(`CONFLITO com o GitHub (alguém enviou durante a etapa) em: ${simula.out.split(/\r?\n/).slice(1).join(' ')}` +
      ' — o dono da área roda "git fetch origin && git merge origin/main" na área, resolve, faz commit, e o QA roda npm run revisar de novo');
  }
}

console.log(`== commits (${base}..HEAD)`);
console.log(sh(`git log --oneline --no-merges ${base}..HEAD`).out || '(nenhum commit novo)');

console.log('== arquivos');
const numstat = sh(`git diff --numstat ${base} HEAD`).out;
for (const l of numstat.split(/\r?\n/).filter(Boolean)) {
  const [mais, menos, arq] = l.split('\t');
  console.log(mais === '-' ? `(binário) ${arq}` : `+${mais} -${menos} ${arq}`);
}
const sujosAqui = sh('git status --porcelain --untracked-files=no').out;
if (naArea && sujosAqui) problemas.push(`arquivos alterados sem commit: ${sujosAqui.replace(/\s+/g, ' ')}`);

for (const arq of ['src/scenes/GameScene.ts', 'src/scenes/UIScene.ts']) {
  const linhas = (ref) => { const r = sh(`git show ${ref}:${arq}`); return r.ok ? r.out.split('\n').length : 0; };
  const antes = linhas(base);
  const depois = linhas('HEAD');
  if (depois > antes) problemas.push(`${arq} cresceu ${antes} -> ${depois} linhas (regra: não cresce)`);
}

console.log('== testes');
const r = sh('node scripts/checar.mjs --rapido');
console.log(r.saida.split(/\r?\n/).slice(-12).join('\n'));
if (!r.ok) problemas.push('checar --rapido falhou');

const daEtapa = sh(`git diff --name-only --diff-filter=AM ${base} HEAD -- scripts/roteiros`).out.split(/\r?\n/)
  .filter((f) => f.endsWith('.mjs') && !f.endsWith('exemplo.mjs'));
const roteiros = [...new Set([...roteirosPedidos, ...daEtapa])];
if (roteiros.length) {
  console.log(`== roteiros no jogo (${roteiros.join(', ')})`);
  const t = sh(`node scripts/testar-jogo.mjs --pular-testados ${tamanho ? `--tamanho ${tamanho} ` : ''}${roteiros.map((x) => `"${x}"`).join(' ')}`);
  console.log(t.saida.split(/\r?\n/).filter((l) => /^[✓✗!=]|capturas|TESTE|TRAVOU/.test(l)).join('\n'));
  if (!t.ok) problemas.push('roteiro no jogo falhou');
} else console.log('== roteiros: nenhum (sem roteiro na etapa e nenhum passado no comando)');

console.log(problemas.length ? `REVISAO COM PROBLEMAS:\n- ${problemas.join('\n- ')}` : 'REVISAO OK (agora confira o critério de pronto da ordem)');
process.exit(problemas.length ? 1 : 0);
