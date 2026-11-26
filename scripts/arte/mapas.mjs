import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

export const mapas = ['cidade', 'ruinas', 'cume', 'sonho'];
export const assets = new URL('../../public/assets/', import.meta.url);
export const lerMapa = (regiao, pasta = assets) =>
  JSON.parse(readFileSync(new URL(`maps/${regiao}.json`, pasta), 'utf8'));

export function colisao(mapa) {
  const bloqueios = new Set(mapa.tilesets.flatMap(tileset => (tileset.tiles ?? [])
    .filter(tile => tile.properties?.some(p => p.name === 'ge_collide' && p.value === true))
    .map(tile => tileset.firstgid + tile.id)));
  return mapa.layers.filter(camada => camada.type === 'tilelayer')
    .reduce((pixels, camada) => pixels.map((value, i) => value || bloqueios.has(camada.data[i] & 0x0fffffff)),
      Array(mapa.width * mapa.height).fill(false));
}

export function imagemColisao(mapa) {
  const escala = 6;
  const png = new PNG({ width: mapa.width * escala, height: mapa.height * escala });
  const bloqueios = colisao(mapa);
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const id = Math.floor(y / escala) * mapa.width + Math.floor(x / escala);
      png.data.set(bloqueios[id] ? [224, 55, 68, 255] : [34, 47, 50, 255], (y * png.width + x) * 4);
    }
  }
  return PNG.sync.write(png);
}
