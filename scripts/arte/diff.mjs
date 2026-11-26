import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { mapas } from './mapas.mjs';
import { aceitar } from './baseline.mjs';

// Baseline só é regerável com registro: npm run arte:diff -- --aceitar "motivo" (grava docs/arte/baseline-log.md).
const iAceitar = process.argv.indexOf('--aceitar');
if (iAceitar >= 0) {
  const hash = await aceitar(process.argv[iAceitar + 1]);
  console.log(`baseline aceito e registrado (hash ${hash}) em docs/arte/baseline-log.md`);
  process.exit(0);
}

const pasta = new URL('../../docs/arte/antes-depois/', import.meta.url);
await mkdir(new URL('diff/', pasta), { recursive: true });
for (const nome of (await readdir(new URL('antes/', pasta))).filter(nome => nome.endsWith('.png'))) {
  const [antes, depois] = await Promise.all(['antes', 'depois'].map(async fase =>
    PNG.sync.read(await readFile(new URL(`${fase}/${nome}`, pasta)))));
  assert.deepEqual([depois.width, depois.height], [antes.width, antes.height], nome);
  const diff = new PNG({ width: antes.width, height: antes.height });
  const pixels = pixelmatch(antes.data, depois.data, diff.data, diff.width, diff.height,
    { threshold: nome.startsWith('colisao-') ? 0 : 0.11, includeAA: true });
  await writeFile(new URL(`diff/${nome}`, pasta), PNG.sync.write(diff));
  if (nome.startsWith('colisao-')) assert.equal(pixels, 0, nome);
  console.log(`${nome} · ${pixels} pixels diferentes`);
}
for (const mapa of mapas) {
  const [antes, depois] = await Promise.all(['antes', 'depois'].map(async fase =>
    JSON.parse(await readFile(new URL(`${fase}/estrutura-${mapa}.json`, pasta), 'utf8'))));
  assert.deepEqual(depois, antes, `Geometria ou registros mudaram em ${mapa}`);
}
