// Área de trabalho própria de um dev, para programar AO MESMO TEMPO que os outros sem atrapalhar ninguém.
// Uso (de qualquer pasta do jogo):
//   npm run area -- back                → cria ou prepara a área do G-Back e mostra a pasta onde trabalhar
//   npm run area -- front --puxar back  → traz para a área do Front o que o Back já tem em commit (ex.: o "contrato")
//   npm run area -- --lista             → situação de todas as áreas (commits ainda não juntados, mudança sem commit)
//   npm run area -- --github            → (G-Gerente, no começo da etapa) traz ao main local o que chegou ao GitHub por fora
// Detalhes em scripts/areas.mjs. Quem junta tudo é o G-QA, com `npm run revisar` (e o `npm run entregar` no fim).
import { atualizarDoGithub, listarAreas, MIN_PARADO, prepararArea, PASTA_AREAS } from './areas.mjs';

const args = process.argv.slice(2);
if (args.includes('--github')) {
  try { console.log(atualizarDoGithub()); } catch (e) { console.error(`FALHOU: ${e.message}`); process.exit(1); }
  // Commit de fora (sem o hook) pode trazer baseline de arte sem registro e travar o push de todos.
  // Avisa já no começo da etapa, e não só no fim, depois de ~70 s de checar.
  const { verificar } = await import('./arte/baseline.mjs');
  const baseline = await verificar().catch(() => null);
  if (baseline) console.log(`AVISO: o GitHub chegou com o ${baseline}`);
  process.exit(0);
}
if (args.includes('--lista') || !args.length) {
  const areas = listarAreas();
  if (!areas.length) console.log(`nenhuma área ainda (pasta: ${PASTA_AREAS}). Crie com: npm run area -- <nome>`);
  const bloqueios = [];
  for (const a of areas) {
    const parado = a.paradoMin !== null && a.paradoMin >= MIN_PARADO;
    const estado = [a.novos ? `${a.novos} commit(s) a juntar` : 'nada a juntar', a.sujos && 'MUDANÇA SEM COMMIT', a.soltos && 'ARQUIVO NOVO FORA DO GIT',
      parado && `parado há ${a.paradoMin} min (sobras)`, !a.existe && 'pasta apagada']
      .filter(Boolean).join(' · ');
    console.log(`${a.nome.padEnd(10)} ${estado}  (${a.pasta})`);
    if (a.novos) bloqueios.push(`${a.nome} tem commit a juntar`);
    else if (a.paradoMin !== null && !parado) bloqueios.push(`${a.nome} mexeu há ${a.paradoMin} min`);
  }
  // Veredito para quem envia por fora do time: sobra de bot parado não bloqueia.
  if (areas.length) console.log(bloqueios.length ? `PUSH POR FORA: espere (${bloqueios.join('; ')})` : 'PUSH POR FORA: liberado');
  process.exit(0);
}
const iPuxar = args.indexOf('--puxar');
const nome = args.find((a, i) => !a.startsWith('--') && !(iPuxar >= 0 && i === iPuxar + 1));
try {
  console.log(prepararArea(nome, { puxar: iPuxar >= 0 ? args[iPuxar + 1] : undefined }));
} catch (e) {
  console.error(`FALHOU: ${e.message}`);
  process.exit(1);
}
