// Entrega da ETAPA INTEIRA ao GitHub, uma vez só, no fim (depois da revisão do G-QA). Roda na pasta principal.
// Os devs só fazem commit local (cada um na sua área de `npm run area`, ou na pasta principal); quem envia é este comando.
// Uso: npm run entregar [-- --etapa 2.5]
//   1. junta as áreas (mesmo que o `revisar` já tenha juntado) e recusa mudança sem commit / código novo fora do Git;
//   2. --etapa X.Y: confere que a etapa existe no MECANICAS-FALTANTES.md (para marcar no fim);
//   3. gera o mapa do código de novo (commit só se mudou) — ninguém precisa rodar `npm run mapa` à mão;
//   4. se o GitHub andou, junta ANTES de testar (merge, sem reescrever nada): conflito aparece na hora, sem gastar o teste;
//   5. roda o `checar` completo uma vez só, se o carimbo não cobre o código (mudança só em .md depois do carimbo não conta);
//   6. --etapa: marca "### [x] X.Y ... (hash)" sozinho, com o hash do último commit de código, num commit só de .md;
//   7. envia e confere que o remoto recebeu. Saída curta: ENTREGUE ou FALHOU.
import { readFileSync, writeFileSync } from 'node:fs';
import { juntarAreas, listarAreas } from './areas.mjs';
import { ehArea, jaPassou, sh, treeHead } from './carimbos.mjs';

const falhar = (msg) => { console.error(`FALHOU: ${msg}`); process.exit(1); };
const jaTestado = () => jaPassou('checar-ok', treeHead());
const checar = () => {
  console.log('rodando o checar completo (uma vez, ~70 s)...');
  const r = sh('node scripts/checar.mjs');
  console.log(r.saida.split(/\r?\n/).slice(-32).join('\n'));
  if (!r.ok) falhar('checar completo não passou (veja acima); corrija, faça commit e rode de novo');
};
const args = process.argv.slice(2);
const iEtapa = args.indexOf('--etapa');
const etapa = iEtapa >= 0 ? args[iEtapa + 1] : null;
const CHECKLIST = 'MECANICAS-FALTANTES.md';
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reEtapa = etapa ? new RegExp(`^### \\[( |x)\\] ${escapar(etapa)} (.*)$`, 'm') : null;

if (ehArea()) falhar('rode na pasta principal do jogo, não dentro de uma área');
if (iEtapa >= 0 && !/^[A-Z0-9]+\.[0-9a-z]+$/i.test(etapa || '')) falhar('--etapa precisa do número da etapa, ex.: --etapa 2.5');
if (reEtapa && !reEtapa.test(readFileSync(CHECKLIST, 'utf8'))) falhar(`etapa ${etapa} não encontrada no ${CHECKLIST} (linha "### [ ] ${etapa} ...")`);

const sujos = sh('git status --porcelain --untracked-files=no').out;
if (sujos) falhar(`há arquivos alterados sem commit:\n${sujos}\nFaça o commit (ou devolva ao dono) antes de entregar.`);
const j = juntarAreas();
for (const x of j.juntadas) console.log(`juntei a área ${x.nome} (${x.novos} commit(s))`);
if (!j.ok) falhar(`conflito ao juntar a área ${j.conflito.nome}: ${j.conflito.arquivos.join(', ')} (nada foi enviado)`);
const areasSujas = listarAreas().filter((a) => a.sujos || a.soltos).map((a) => a.nome);
if (areasSujas.length) falhar(`área(s) com mudança sem commit ou arquivo novo fora do Git: ${areasSujas.join(', ')} (npm run area -- --lista)`);
const esquecidos = sh('git ls-files --others --exclude-standard -- src public scripts server electron index.html').out;
if (esquecidos) falhar(`arquivo novo de código fora do commit (o jogo enviado ficaria sem ele):\n${esquecidos}\nFaça o commit ou apague antes de entregar.`);

if (!sh('git fetch -q origin main').ok) falhar('sem acesso ao GitHub (git fetch). Os commits continuam no PC.');
const pendentes = () => sh('git log --oneline --no-merges origin/main..HEAD').out;
if (!pendentes() && !etapa) { console.log('nada a entregar: o GitHub já tem tudo (HEAD = origin/main)'); process.exit(0); }

// GitHub primeiro: se alguém enviou algo durante a etapa, o conflito aparece antes do teste de ~70 s (e o teste roda 1 vez só)
if (Number(sh('git rev-list --count HEAD..origin/main').out) > 0) {
  console.log('o GitHub tem commits novos: juntando com os locais antes de testar...');
  if (!sh('git pull -q --no-rebase --no-edit origin main').ok) {
    const arquivos = sh('git diff --name-only --diff-filter=U').out.replace(/\s+/g, ' ');
    sh('git merge --abort');
    falhar(`conflito ao juntar com o GitHub em ${arquivos || '(veja git status)'}; nada foi enviado. Peça ao G-Gerente para resolver.`);
  }
}

// mapa do código sempre em dia, sem ninguém lembrar
if (sh('node scripts/mapa.mjs').ok && sh('git status --porcelain -- docs/MAPA-DO-CODIGO.md').out) {
  sh('git add docs/MAPA-DO-CODIGO.md');
  sh('git commit -q -m "Mapa do código atualizado"');
}

if (!jaTestado()) checar();

if (etapa) {
  // hash do ponto onde a etapa termina (inclui o trabalho de todas as áreas)
  const hash = sh('git rev-parse --short HEAD').out;
  const texto = readFileSync(CHECKLIST, 'utf8');
  const m = reEtapa.exec(texto);
  if (m[1] === 'x') console.log(`etapa ${etapa} já estava marcada [x]: deixei como está`);
  else {
    writeFileSync(CHECKLIST, texto.replace(reEtapa, `### [x] ${etapa} ${m[2].trim()} (${hash})`));
    sh(`git add ${CHECKLIST}`);
    if (!sh(`git commit -q -m "${etapa}: marcada como feita (${hash})"`).ok) falhar('não consegui fazer o commit da marca da etapa');
    console.log(`etapa ${etapa} marcada [x] com o hash ${hash}`);
  }
}

const lista = pendentes();
const envio = sh('git push -q origin HEAD:main');
if (!envio.ok) falhar(`push recusado:\n${envio.saida.split(/\r?\n/).slice(-8).join('\n')}`);
sh('git fetch -q origin main');
const head = sh('git rev-parse --short HEAD').out;
if (sh('git rev-parse --short origin/main').out !== head) falhar('o push terminou, mas origin/main não é o HEAD; confira com git log origin/main -1');
const n = lista.split(/\r?\n/).filter(Boolean).length;
console.log(`ENTREGUE: ${n} commit(s) no GitHub, último ${head}\n${lista}`);

// O usuário confere no jogo INSTALADO: atualiza a cópia do PC agora, sem abrir o jogo.
// Falha aqui não desfaz a entrega (o GitHub já tem tudo): só avisa.
if (process.argv.includes('--sem-instalar')) process.exit(0);
console.log('atualizando a cópia instalada no PC (sem abrir o jogo)...');
const inst = sh('node scripts/instalar-rapido.mjs --sem-abrir');
const ultima = inst.saida.split(/\r?\n/).filter(Boolean);
if (inst.ok) console.log(`INSTALADO: ${ultima.at(-1) ?? 'ok'}`);
else console.log(`AVISO: cópia instalada NÃO atualizada (rode Instalar-Rapido.cmd /auto):\n${ultima.filter((l) => l.includes('[ERRO]')).join('\n') || ultima.slice(-3).join('\n')}`);
