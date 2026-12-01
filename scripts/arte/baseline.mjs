// Trava do baseline do arte:diff (docs/arte/antes-depois/antes e armas-antes).
// Hash do conteúdo dos arquivos de baseline + registro em docs/arte/baseline-log.md.
// verificar(): falha se o hash atual não for o da última linha do log. aceitar(motivo): acrescenta linha.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const raiz = new URL('../../', import.meta.url);
const pastas = ['docs/arte/antes-depois/antes', 'docs/arte/antes-depois/armas-antes'];
const log = new URL('docs/arte/baseline-log.md', raiz);

export async function hashBaseline(crlf = false) {
  const h = createHash('sha256');
  for (const p of pastas) {
    for (const nome of (await readdir(new URL(`${p}/`, raiz))).sort()) {
      const arquivo = await readFile(new URL(`${p}/${nome}`, raiz));
      // O Git pode entregar os JSON com LF no Linux ou CRLF no Windows.
      const conteudo = nome.endsWith('.json')
        ? arquivo.toString('utf8').replace(/\r?\n/g, crlf ? '\r\n' : '\n')
        : arquivo;
      h.update(`${p}/${nome}\0`).update(conteudo).update('\0');
    }
  }
  return h.digest('hex').slice(0, 16);
}

const linhas = async () => (await readFile(log, 'utf8').catch(() => '')).split(/\r?\n/).filter(l => /^\| \d{4}-\d{2}-\d{2}/.test(l));

export async function verificar() {
  const atual = await hashBaseline();
  const ultima = (await linhas()).at(-1);
  const registrado = ultima?.split('|')[3]?.trim();
  if (registrado === atual || registrado === await hashBaseline(true)) return null;
  return `baseline do arte:diff mudou (hash ${atual}) sem linha nova em docs/arte/baseline-log.md ` +
    `(último registrado: ${registrado ?? 'nenhum'}). Se a mudança foi conferida nos quadros/capturas: ` +
    'npm run arte:diff -- --aceitar "motivo"; senão, desfaça (git checkout -- docs/arte/antes-depois/antes docs/arte/antes-depois/armas-antes).';
}

export async function aceitar(motivo) {
  if (!motivo?.trim()) throw new Error('--aceitar exige o motivo: npm run arte:diff -- --aceitar "motivo"');
  const hash = await hashBaseline();
  let commit = 'sem-commit';
  try { commit = execSync('git rev-parse --short HEAD', { cwd: raiz, encoding: 'utf8' }).trim(); } catch { /* fora do git */ }
  const cabecalho = '# Registro do baseline do arte:diff\n\nCada regeração de `docs/arte/antes-depois/antes` e `armas-antes` precisa de uma linha aqui, criada só por\n`npm run arte:diff -- --aceitar "motivo"` depois de conferir os quadros (`arte:folha`) e as capturas. O `checar` falha sem ela.\n\n| data | commit (HEAD ao aceitar) | hash | motivo |\n|---|---|---|---|\n';
  const atual = await readFile(log, 'utf8').catch(() => cabecalho);
  const data = new Date().toISOString().slice(0, 10);
  await writeFile(log, `${atual.trimEnd()}\n| ${data} | ${commit} | ${hash} | ${motivo.replace(/[|\r\n]+/g, ' ').trim()} |\n`);
  return hash;
}
