// Junta no main local (pasta principal) o trabalho de todas as áreas de `npm run area`. Não envia nada ao GitHub.
// Uso: npm run juntar   (o `npm run revisar` e o `npm run entregar` já chamam isto sozinhos)
import { juntarAreas } from './areas.mjs';
import { ehArea, sh } from './carimbos.mjs';

if (ehArea()) { console.error('FALHOU: rode na pasta principal do jogo, não dentro de uma área'); process.exit(1); }
const sujos = sh('git status --porcelain --untracked-files=no').out;
if (sujos) { console.error(`FALHOU: a pasta principal tem mudança sem commit (faça o commit antes de juntar):\n${sujos}`); process.exit(1); }
const r = juntarAreas();
for (const j of r.juntadas) console.log(`juntei a área ${j.nome} (${j.novos} commit(s))`);
if (!r.ok) {
  console.error(`CONFLITO ao juntar a área ${r.conflito.nome} (nada mudou nela): ${r.conflito.arquivos.join(', ')}\n` +
    'Os dois lados mexeram nas mesmas linhas. Peça ao G-Gerente para mandar o dono da área juntar à mão:\n' +
    `  na área: git merge main  → resolver os arquivos → commit → npm run revisar de novo`);
  process.exit(1);
}
if (!r.juntadas.length) console.log('nada para juntar: as áreas não têm commit novo');
