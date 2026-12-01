import { Direction } from 'grid-engine';
import dados from './gareth-mao.json';

export const garethSkin = 'cavaleiro-gareth';
export const garethEspada = 'mao-espada-gareth';
export const garethDirecoes = [Direction.DOWN, Direction.DOWN_LEFT, Direction.LEFT,
  Direction.UP_LEFT, Direction.UP, Direction.UP_RIGHT, Direction.RIGHT, Direction.DOWN_RIGHT];
export const garethCorrida = [1, 2, 3, 4, 5, 6, 7, 8];
const quadrosPorDirecao = 9;

export const garethParado = (direction: Direction): number =>
  Math.max(0, garethDirecoes.indexOf(direction)) * quadrosPorDirecao;

export function maoGareth(frame: number) {
  const direcao = Math.floor(frame / quadrosPorDirecao);
  const quadro = frame % quadrosPorDirecao;
  const [x, y] = dados.maos[direcao][quadro];
  const [punhoX, punhoY] = dados.punhos[direcao];
  return { x, y, punhoX, punhoY, direcao, quadro, atras: direcao >= 3 && direcao <= 5 };
}
