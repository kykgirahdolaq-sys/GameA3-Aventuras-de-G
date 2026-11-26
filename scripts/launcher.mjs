import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { atualizarRepo } from './atualizar-repo.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);

try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  if ((major !== 22 || minor < 12) && major < 24) {
    throw new Error('Instale o Node.js 22.12+ ou 24+.');
  }

  // Atualiza só se for seguro; as dependências (npm ci) são refeitas abaixo se o package-lock mudou.
  console.log('Procurando atualizações do jogo...');
  console.log(atualizarRepo(root).mensagem);

  const stamp = 'node_modules/.aventuras-launcher-lock';
  const lock = createHash('sha256')
    .update(readFileSync('package-lock.json'))
    .update(process.version)
    .digest('hex');
  if (!existsSync('node_modules/vite/package.json') || !existsSync(stamp) || readFileSync(stamp, 'utf8') !== lock) {
    console.log('Preparando as dependências do jogo...');
    // Repete a instalação uma vez: a rede pode cair (ECONNRESET) e o OneDrive pode travar arquivos (EPERM).
    const npmCi = 'npm ci --fetch-retries=5 --fetch-retry-mintimeout=5000';
    const instalar = () => process.platform === 'win32'
      ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', npmCi], { stdio: 'inherit' })
      : spawnSync('sh', ['-c', npmCi], { stdio: 'inherit' });
    let result = instalar();
    if (result.error || result.status !== 0) {
      console.log('A instalação falhou. Tentando novamente...');
      result = instalar();
    }
    if (result.error || result.status !== 0) {
      throw new Error('O npm não conseguiu instalar as dependências. Confira a saída acima.', { cause: result.error });
    }
    writeFileSync(stamp, lock);
  }

  const url = 'http://127.0.0.1:4177/';
  const navegador = encontrarNavegadorApp();

  // Se o jogo já está aberto, só abre outra janela em vez de falhar com a porta ocupada.
  if (await jogoRespondendo(url)) {
    console.log('Aventuras de G já está rodando.');
    if (navegador) abrirJanelaApp(navegador, url);
    process.exit(0);
  }

  const { createServer } = await import('vite');
  const server = await createServer({
    root,
    // Sem navegador compatível, abre no navegador padrão como antes.
    server: { host: '127.0.0.1', port: 4177, strictPort: true, open: !navegador }
  });
  try {
    await server.listen();
    console.log(`Aventuras de G: ${url}`);
  } catch (error) {
    await server.close();
    throw error;
  }

  if (navegador) {
    console.log('Abrindo a janela do jogo. Feche a janela do jogo para encerrar.');
    const janela = abrirJanelaApp(navegador, url);
    // Ao fechar a janela do jogo, desliga o servidor e encerra o launcher.
    janela.on('exit', async () => {
      await server.close();
      process.exit(0);
    });
  } else {
    console.log('Mantenha esta janela aberta enquanto joga.');
  }
} catch (error) {
  console.error(`Falha ao iniciar Aventuras de G: ${error.message}`);
  process.exitCode = 1;
}

// Procura Edge ou Chrome, que abrem o jogo como app (janela própria, sem abas nem barra de endereço).
function encontrarNavegadorApp() {
  if (process.platform !== 'win32') return null;
  const pastas = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
  const executaveis = ['Microsoft\\Edge\\Application\\msedge.exe', 'Google\\Chrome\\Application\\chrome.exe'];
  for (const exe of executaveis) {
    for (const pasta of pastas) {
      const caminho = join(pasta, exe);
      if (existsSync(caminho)) return caminho;
    }
  }
  return null;
}

function abrirJanelaApp(navegador, url) {
  // Perfil próprio do jogo: mantém o save separado e permite saber quando a janela foi fechada.
  const perfil = join(process.env.LOCALAPPDATA || root, 'AventurasDeG', 'janela');
  mkdirSync(perfil, { recursive: true });
  return spawn(navegador, [
    `--app=${url}`,
    `--user-data-dir=${perfil}`,
    '--window-size=1456,856',
    '--no-first-run',
    '--no-default-browser-check'
  ], { stdio: 'ignore' });
}

async function jogoRespondendo(url) {
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return resposta.ok;
  } catch {
    return false;
  }
}
