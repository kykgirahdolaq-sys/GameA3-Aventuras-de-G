import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { packAsync } from 'free-tex-packer-core';
import { PNG } from 'pngjs';
import { assets } from './mapas.mjs';
import { gravarIndexado, quantizar } from './paleta.mjs';

const pasta = new URL('atlas/', assets);
await mkdir(pasta, { recursive: true });
const config = JSON.parse(await readFile(new URL('../../src/config/texturas.json', import.meta.url), 'utf8'));
const imagens = await Promise.all(Object.entries(config).map(async ([chave, [fonte]]) => ({
  path: `${chave}.png`, contents: await readFile(new URL(`arte/${fonte}`, assets))
})));
const arquivos = await packAsync(imagens, {
  textureName: 'arte', width: 2048, height: 2048, padding: 2, extrude: 1,
  allowTrim: false, allowRotation: false, detectIdentical: false, removeFileExtension: true,
  exporter: 'Phaser3'
});
const manifesto = new URL('arte.json', pasta);
const anterior = await readFile(manifesto, 'utf8').then(JSON.parse, error => {
  if (error.code !== 'ENOENT') throw error;
  return { textures: [] };
});
const paginas = [];
let meta;
for (const { name, buffer } of arquivos) {
  if (name.endsWith('.png')) {
    const png = PNG.sync.read(buffer);
    quantizar(png.data)(png.width, png.height);
    await gravarIndexado(new URL(name, pasta), png.data, png.width, png.height);
  } else if (name.endsWith('.json')) {
    const parte = JSON.parse(buffer.toString());
    paginas.push(...parte.textures);
    meta ??= parte.meta;
  }
}
if (paginas.length === 0) throw new Error('O empacotador não gerou páginas para o atlas.');
await writeFile(manifesto, JSON.stringify({ textures: paginas, meta }, null, '\t') + '\n');
for (const { image } of anterior.textures) {
  if (/^arte(?:-\d+)?\.png$/.test(image) && !paginas.some(pagina => pagina.image === image)) {
    await rm(new URL(image, pasta), { force: true });
  }
}
