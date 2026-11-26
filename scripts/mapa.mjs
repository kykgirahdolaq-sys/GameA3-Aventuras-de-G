// Gera docs/MAPA-DO-CODIGO.md: por arquivo, caminho, exports e nº de linhas. Determinístico.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pastas = ['src', 'server', 'electron', 'scripts'];
const exts = /\.(ts|mjs|cjs|js)$/;

const listar = (dir) => readdirSync(dir).sort().flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? listar(p) : exts.test(n) ? [p] : [];
});

const exportsDe = (txt) => {
  const nomes = new Set();
  for (const m of txt.matchAll(/^export\s+(?:declare\s+)?(?:default\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|class|const|let|var|enum|interface|type)\s+([A-Za-z0-9_$]+)/gm)) nomes.add(m[1]);
  for (const m of txt.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const x of m[1].split(',')) { const n = x.trim().split(/\s+as\s+/).pop(); if (n) nomes.add(n); }
  }
  if (/^export\s+default\s/m.test(txt) && !nomes.size) nomes.add('default');
  for (const m of txt.matchAll(/^module\.exports\s*=\s*\{([^}]*)\}/gm)) {
    for (const x of m[1].split(',')) { const n = x.trim().split(':')[0].trim(); if (n) nomes.add(n); }
  }
  return [...nomes];
};

const linhas = [
  '# Mapa do código',
  '',
  'Gerado por `npm run mapa` (não edite à mão). Formato: `caminho` · linhas · exports.',
  '',
];
for (const pasta of pastas) {
  const arqs = listar(join(raiz, pasta)).map((p) => relative(raiz, p).split(sep).join('/')).sort();
  linhas.push(`## ${pasta}/`, '');
  for (const rel of arqs) {
    const txt = readFileSync(join(raiz, rel), 'utf8');
    const n = txt.split('\n').length - (txt.endsWith('\n') ? 1 : 0);
    const ex = exportsDe(txt);
    linhas.push(`- \`${rel}\` · ${n} · ${ex.length ? ex.join(', ') : '—'}`);
  }
  linhas.push('');
}
writeFileSync(join(raiz, 'docs/MAPA-DO-CODIGO.md'), linhas.join('\n'));
console.log('docs/MAPA-DO-CODIGO.md gerado');
