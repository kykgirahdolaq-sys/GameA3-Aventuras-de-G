// Gera o diretório para distribuição a partir de um único commit, incluindo o histórico Git.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const destino = resolve(process.argv[2] || 'release/Instalar-Aventuras-de-G');
mkdirSync(dirname(destino), {recursive: true});
const tmp = mkdtempSync(join(dirname(destino), 'pacote-'));
try {
  const git = (...args) => execFileSync('git', args);
  const head = git('rev-parse', 'HEAD').toString().trim();
  mkdirSync(join(tmp, 'scripts'));
  for (const arquivo of ['Instalar-Rapido.cmd', 'scripts/instalar-pacote.mjs']) {
    const conteudo = git('show', head + ':' + arquivo);
    writeFileSync(join(tmp, arquivo), arquivo.endsWith('.cmd')
      ? conteudo.toString().replace(/\r?\n/g, '\r\n') : conteudo);
  }
  git('bundle', 'create', join(tmp, 'jogo.bundle'), 'HEAD');
  if (git('rev-parse', 'HEAD').toString().trim() !== head) throw Error('A revisão mudou durante o empacotamento.');
  renameSync(tmp, destino);
  console.log('Pacote pronto em', destino, '· versão', head.slice(0, 8));
} finally {
  rmSync(tmp, {recursive:true, force:true});
}
