// Entrada do pacote para Windows. A cópia usada pelo launcher permanece em LOCALAPPDATA.
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const origem = 'https://github.com/kykgirahdolaq-sys/GameA3-Aventuras-de-G.git';
const pasta = dirname(fileURLToPath(import.meta.url));
const executar = (programa, args, cwd) => {
  const r = spawnSync(programa, args, { cwd, encoding: 'utf8', windowsHide: true });
  if (r.error || r.status !== 0) throw Error(r.error?.message || r.stderr.trim() || 'Falha ao preparar a atualização.');
  return r.stdout.trim();
};

try {
  if (!process.env.LOCALAPPDATA) throw Error('Abra o instalador no Windows.');
  const dados = join(process.env.LOCALAPPDATA, 'AventurasDeG-Instalador');
  const repo = join(dados, 'jogo');
  const pacote = join(pasta, '..', 'jogo.bundle');
  mkdirSync(dados, {recursive: true});
  if (!existsSync(repo)) {
    const staging = mkdtempSync(join(dados, 'preparo-'));
    try {
      executar('git', ['init', '-q', '-b', 'main'], staging);
      executar('git', ['remote', 'add', 'origin', origem], staging);
      executar('git', ['fetch', pacote, 'HEAD'], staging);
      executar('git', ['merge', '--ff-only', 'FETCH_HEAD'], staging);
      renameSync(staging, repo);
    } finally {
      rmSync(staging, {recursive: true, force: true});
    }
  } else {
    const git = (...args) => executar('git', args, repo);
    if (git('remote', 'get-url', 'origin') !== origem) throw Error('A pasta do instalador aponta para outro repositório.');
    if (git('status', '--porcelain', '--untracked-files=no')) throw Error('A pasta do instalador contém alterações locais.');
    git('fetch', pacote, 'HEAD');
    const versao = git('rev-parse', 'FETCH_HEAD');
    // Um ZIP antigo também pode abrir uma instalação que já avançou pelo GitHub.
    git('merge', '--ff-only', versao);
  }
  const args = [join(repo, 'scripts', 'instalar-rapido.mjs'), '--pacote'];
  if (process.argv.includes('--sem-abrir')) args.push('--sem-abrir');
  const resultado = spawnSync(process.execPath, args, { cwd: repo, stdio: 'inherit' });
  if (resultado.error) throw resultado.error;
  process.exitCode = resultado.status ?? 1;
} catch (erro) {
  console.error('[ERRO]', erro.message);
  process.exitCode = 1;
}
