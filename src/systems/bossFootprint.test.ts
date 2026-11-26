import { describe, expect, it } from 'vitest';
import {
  centroDoChefe, distanciaAoChefe, origemDoChefe, origensColadas, tileMaisProximo, tilesAoRedor, tilesDoChefe
} from './bossFootprint';

const a3 = { largura: 3, altura: 3 };
const a4 = { largura: 4, altura: 4 };
const um = { largura: 1, altura: 1 };

describe('bossFootprint', () => {
  it('lista os tiles da área 3×3 e 4×4 a partir do canto superior esquerdo', () => {
    expect(tilesDoChefe({ x: 10, y: 5 }, a3)).toHaveLength(9);
    const tiles = tilesDoChefe({ x: 10, y: 5 }, a4);
    expect(tiles).toHaveLength(16);
    expect(tiles).toContainEqual({ x: 13, y: 8 });
    expect(tiles).not.toContainEqual({ x: 14, y: 5 });
  });

  it('mede o alcance até a borda da área (3×3)', () => {
    const origem = { x: 10, y: 10 };
    expect(distanciaAoChefe({ x: 11, y: 11 }, origem, a3)).toBe(0);
    expect(distanciaAoChefe({ x: 13, y: 11 }, origem, a3)).toBe(1);
    expect(distanciaAoChefe({ x: 9, y: 9 }, origem, a3)).toBe(2);
    expect(distanciaAoChefe({ x: 10, y: 15 }, origem, a3)).toBe(3);
  });

  it('mede o alcance até a borda da área (4×4) e o 1×1 continua igual ao de antes', () => {
    expect(distanciaAoChefe({ x: 14, y: 12 }, { x: 10, y: 10 }, a4)).toBe(1);
    expect(distanciaAoChefe({ x: 15, y: 15 }, { x: 10, y: 10 }, a4)).toBe(4);
    expect(distanciaAoChefe({ x: 3, y: 7 }, { x: 1, y: 4 }, um)).toBe(5);
  });

  it('o ponto de mira é o tile da área mais perto do herói', () => {
    expect(tileMaisProximo({ x: 20, y: 11 }, { x: 10, y: 10 }, a4)).toEqual({ x: 13, y: 11 });
    expect(tileMaisProximo({ x: 5, y: 5 }, { x: 10, y: 10 }, a3)).toEqual({ x: 10, y: 10 });
  });

  it('anel em volta da área: no 1×1 é o losango de antes', () => {
    expect(tilesAoRedor({ x: 5, y: 5 }, um, 2)).toHaveLength(13);
    expect(tilesAoRedor({ x: 5, y: 5 }, a3, 1)).toHaveLength(9 + 12);
    expect(centroDoChefe({ x: 10, y: 10 }, a3)).toEqual({ x: 11, y: 11 });
  });

  it('origens coladas deixam o chefe a 1 tile do herói', () => {
    const alvo = { x: 20, y: 20 };
    for (const area of [um, a3, a4]) {
      const origens = origensColadas(alvo, area);
      expect(origens.length).toBeGreaterThan(0);
      for (const origem of origens) expect(distanciaAoChefe(alvo, origem, area)).toBe(1);
    }
    expect(origensColadas(alvo, um)).toHaveLength(4);
  });

  it('origem do chefe: centrada no ponto, dentro da sala e com a última fileira livre', () => {
    const sala = { x0: 24, y0: 2, x1: 32, y1: 6 };
    expect(origemDoChefe({ x: 28, y: 4 }, a4, sala)).toEqual({ x: 27, y: 2 });
    expect(origemDoChefe({ x: 28, y: 4 }, a3, sala)).toEqual({ x: 27, y: 3 });
    expect(origemDoChefe({ x: 24, y: 2 }, a4, sala)).toEqual({ x: 24, y: 2 });
    expect(origemDoChefe({ x: 32, y: 6 }, a4, sala)).toEqual({ x: 29, y: 2 });
    expect(origemDoChefe({ x: 28, y: 4 }, um, sala)).toEqual({ x: 28, y: 4 });
  });
});
