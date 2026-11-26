import type { Tile } from './progress';

export interface AreaChefe { largura: number; altura: number }

/** Área de 1 tile (monstro comum). */
export const areaUnitaria: AreaChefe = { largura: 1, altura: 1 };

/** Todos os tiles ocupados pelo chefe. `origem` é o canto superior esquerdo (como no grid-engine). */
export function tilesDoChefe(origem: Tile, area: AreaChefe): Tile[] {
  const tiles: Tile[] = [];
  for (let dy = 0; dy < area.altura; dy++) {
    for (let dx = 0; dx < area.largura; dx++) tiles.push({ x: origem.x + dx, y: origem.y + dy });
  }
  return tiles;
}

/** Distância em tiles (Manhattan) até o tile mais próximo da área; 0 = o tile está dentro da área. */
export function distanciaAoChefe(tile: Tile, origem: Tile, area: AreaChefe): number {
  const dx = Math.max(origem.x - tile.x, 0, tile.x - (origem.x + area.largura - 1));
  const dy = Math.max(origem.y - tile.y, 0, tile.y - (origem.y + area.altura - 1));
  return dx + dy;
}

/** Tile da área mais próximo de `tile` (o ponto de mira: tiro e golpe contra o chefe). */
export function tileMaisProximo(tile: Tile, origem: Tile, area: AreaChefe): Tile {
  return {
    x: Math.min(Math.max(tile.x, origem.x), origem.x + area.largura - 1),
    y: Math.min(Math.max(tile.y, origem.y), origem.y + area.altura - 1)
  };
}

/** Tile central da área (centro de ataques em anel). */
export function centroDoChefe(origem: Tile, area: AreaChefe): Tile {
  return { x: origem.x + Math.floor((area.largura - 1) / 2), y: origem.y + Math.floor((area.altura - 1) / 2) };
}

/** Tiles a até `raio` da área (losango no 1×1, igual ao de antes). */
export function tilesAoRedor(origem: Tile, area: AreaChefe, raio: number): Tile[] {
  const tiles: Tile[] = [];
  for (let y = origem.y - raio; y < origem.y + area.altura + raio; y++) {
    for (let x = origem.x - raio; x < origem.x + area.largura + raio; x++) {
      if (distanciaAoChefe({ x, y }, origem, area) <= raio) tiles.push({ x, y });
    }
  }
  return tiles;
}

/** Origens da área que deixam o chefe colado em `alvo` (1×1: os 4 vizinhos). */
export function origensColadas(alvo: Tile, area: AreaChefe): Tile[] {
  const origens: Tile[] = [];
  for (let y = alvo.y - area.altura; y <= alvo.y + 1; y++) {
    for (let x = alvo.x - area.largura; x <= alvo.x + 1; x++) {
      if (distanciaAoChefe(alvo, { x, y }, area) === 1) origens.push({ x, y });
    }
  }
  return origens;
}

export interface SalaRetangulo { x0: number; y0: number; x1: number; y1: number }

/**
 * Canto superior esquerdo do chefe: a área centrada no ponto `chefe` do mapa, mas dentro da sala e
 * deixando a última fileira livre (é onde o herói entra).
 */
export function origemDoChefe(ponto: Tile, area: AreaChefe, sala: SalaRetangulo): Tile {
  const limite = (valor: number, minimo: number, maximo: number) => Math.max(minimo, Math.min(valor, maximo));
  return {
    x: limite(ponto.x - Math.floor((area.largura - 1) / 2), sala.x0, sala.x1 - area.largura + 1),
    y: limite(ponto.y - Math.floor((area.altura - 1) / 2), sala.y0, sala.y1 - area.altura)
  };
}
