// Prepara a pasta do jogo para abrir: dependências (npm ci) e build do Vite (dist/).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Refaz `npm ci` se o package-lock ou o Node mudou. Lança Error se o npm falhar. */
export function prepararDependencias(root, log = console.log) {
  const stamp = join(root, 'node_modules/.aventuras-launcher-lock');
  const lock = createHash('sha256')
    .update(readFileSync(join(root, 'package-lock.json')))
    .update(process.version)
    .digest('hex');
  if (existsSync(join(root, 'node_modules/vite/package.json')) && existsSync(stamp) && readFileSync(stamp, 'utf8') === lock) return;
  log('Preparando as dependências do jogo...');
  // Repete a instalação uma vez: a rede pode cair (ECONNRESET) e o OneDrive pode travar arquivos (EPERM).
  const npmCi = 'npm ci --fetch-retries=5 --fetch-retry-mintimeout=5000';
  const instalar = () => process.platform === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', npmCi], { cwd: root, stdio: 'inherit' })
    : spawnSync('sh', ['-c', npmCi], { cwd: root, stdio: 'inherit' });
  let result = instalar();
  if (result.error || result.status !== 0) {
    log('A instalação falhou. Tentando novamente...');
    result = instalar();
  }
  if (result.error || result.status !== 0) {
    throw new Error('O npm não conseguiu instalar as dependências. Confira a saída acima.', { cause: result.error });
  }
  writeFileSync(stamp, lock);
}

export function headAtual(root) {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : '';
}

/** Faz o build do Vite se o carimbo dist/.build-hash for diferente do HEAD (ou não houver dist). */
export function prepararBuild(root, log = console.log) {
  const carimbo = join(root, 'dist/.build-hash');
  const head = headAtual(root);
  const temDist = existsSync(join(root, 'dist/index.html'));
  const atual = head && existsSync(carimbo) && readFileSync(carimbo, 'utf8').trim() === head;
  if (temDist && (atual || !head)) return;
  log('Preparando o jogo (build)...');
  const vite = join(root, 'node_modules/vite/bin/vite.js');
  const r = spawnSync(process.execPath, [vite, 'build'], { cwd: root, stdio: 'inherit' });
  if (r.error || r.status !== 0) throw new Error('O build do jogo falhou. Confira a saída acima.', { cause: r.error });
  if (head) writeFileSync(carimbo, head);
}
