// Abre o launcher gráfico (Electron). Confere o Node, prepara dependências e build, e reabre se o launcher pedir (código 75).
// Se o Electron falhar, cai no launcher antigo (scripts/launcher.mjs).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { prepararBuild, prepararDependencias } from './preparar-jogo.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const CODIGO_REINICIAR = 75;

const esperar = (cmd, args, opcoes) => new Promise((resolve) => {
  const filho = spawn(cmd, args, { stdio: 'inherit', ...opcoes });
  filho.once('error', () => resolve(-1));
  filho.once('exit', (codigo) => resolve(codigo ?? -1));
});

function abrirAntigo() {
  console.log('Não foi possível abrir o launcher gráfico. Abrindo o caminho antigo...');
  return esperar(process.execPath, [fileURLToPath(new URL('./launcher.mjs', import.meta.url))]);
}

try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if ((major !== 22 || minor < 12) && major < 24) throw new Error('Instale o Node.js 22.12+ ou 24+.');

  for (;;) {
    prepararDependencias(root);
    prepararBuild(root);
    let exe;
    try { exe = createRequire(import.meta.url)('electron'); } catch { exe = null; }
    if (!exe) { process.exitCode = await abrirAntigo(); break; }
    // ELECTRON_RUN_AS_NODE no ambiente faria o Electron virar Node puro.
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const codigo = await esperar(exe, ['.', '--launcher'], { env });
    if (codigo === CODIGO_REINICIAR) continue;
    if (codigo !== 0) { process.exitCode = await abrirAntigo(); }
    break;
  }
} catch (error) {
  console.error(`Falha ao iniciar Aventuras de G: ${error.message}`);
  process.exitCode = 1;
}
