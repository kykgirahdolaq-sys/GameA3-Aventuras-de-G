import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { assets, colisao, lerMapa, mapas } from './mapas.mjs';

export function verificarMapas() {
  for (const regiao of mapas) {
    const mapa = lerMapa(regiao);
    assert.equal(mapa.type, 'map');
    assert.equal(mapa.orientation, 'orthogonal');
    assert.equal(mapa.tilewidth, 32);
    assert.equal(mapa.tileheight, 32);
    const ids = new Set(mapa.layers.map(camada => camada.id));
    assert.equal(ids.size, mapa.layers.length);
    const validos = new Set([0]);
    for (const tileset of mapa.tilesets) {
      assert.ok(existsSync(new URL(tileset.image, new URL('maps/', assets))));
      assert.equal(tileset.imagewidth, tileset.columns * 32);
      for (let i = 0; i < tileset.tilecount; i++) validos.add(tileset.firstgid + i);
      for (const { animation = [] } of tileset.tiles ?? []) {
        for (const { duration, tileid } of animation) assert.ok(duration > 0 && tileid >= 0 && tileid < tileset.tilecount);
      }
    }
    for (const camada of mapa.layers) {
      if (camada.type === 'tilelayer') {
        assert.equal(camada.data.length, mapa.width * mapa.height);
        assert.ok(camada.data.every(gid => validos.has(gid)), `GID inválido em ${regiao}/${camada.name}`);
      }
    }
    const antes = JSON.parse(readFileSync(new URL(`../../docs/arte/antes-depois/antes/estrutura-${regiao}.json`, import.meta.url)));
    const atual = {
      width: mapa.width, height: mapa.height, tilewidth: mapa.tilewidth, tileheight: mapa.tileheight,
      colisao: colisao(mapa).map(Number).join(''), objetos: mapa.layers.filter(l => l.type === 'objectgroup')
    };
    assert.deepEqual(atual, antes, `Registros e colisão de ${regiao}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  verificarMapas();
  console.log('Estruturas Tiled e colisões verificados.');
}
