import type { Tile } from './progress';

/** Retângulo em tiles, extremos incluídos. */
export interface RetanguloTiles { x0: number; y0: number; x1: number; y1: number }

export interface ArenaLayout {
  entrada: Tile;
  passagem: RetanguloTiles;
  salaChefe: RetanguloTiles;
  chefe: Tile;
  saida: Tile;
}

export interface ObjetoArena { name?: string; x?: number; y?: number; width?: number; height?: number }

/**
 * Lê a camada Tiled `arena` (entrada, passagem, sala-chefe, chefe, saida).
 * Devolve `undefined` se faltar qualquer objeto: o mapa então se comporta como antes.
 */
export function lerArena(objetos: readonly ObjetoArena[], tamanho = 32): ArenaLayout | undefined {
  const achar = (nome: string) => objetos.find(objeto => objeto.name === nome);
  const ponto = (nome: string): Tile | undefined => {
    const o = achar(nome);
    return o ? { x: Math.floor((o.x ?? 0) / tamanho), y: Math.floor((o.y ?? 0) / tamanho) } : undefined;
  };
  const retangulo = (nome: string): RetanguloTiles | undefined => {
    const o = achar(nome);
    if (!o || !o.width || !o.height) return undefined;
    const x = o.x ?? 0;
    const y = o.y ?? 0;
    return {
      x0: Math.floor(x / tamanho), y0: Math.floor(y / tamanho),
      x1: Math.ceil((x + o.width) / tamanho) - 1, y1: Math.ceil((y + o.height) / tamanho) - 1
    };
  };
  const entrada = ponto('entrada');
  const passagem = retangulo('passagem');
  const salaChefe = retangulo('sala-chefe');
  const chefe = ponto('chefe');
  const saida = ponto('saida');
  return entrada && passagem && salaChefe && chefe && saida ? { entrada, passagem, salaChefe, chefe, saida } : undefined;
}

export const dentroDe = (retangulo: RetanguloTiles, tile: Tile): boolean =>
  tile.x >= retangulo.x0 && tile.x <= retangulo.x1 && tile.y >= retangulo.y0 && tile.y <= retangulo.y1;

export function tilesDe(retangulo: RetanguloTiles): Tile[] {
  const tiles: Tile[] = [];
  for (let y = retangulo.y0; y <= retangulo.y1; y++) for (let x = retangulo.x0; x <= retangulo.x1; x++) tiles.push({ x, y });
  return tiles;
}
