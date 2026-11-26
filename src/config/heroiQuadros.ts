// Quadros de caminhada do herói (cavaleiro e cavaleiro-sem-arma) por direção, contando de 1 na folha de 6.
// Ciclo gerado por npm run arte:caminhada (passagem, alcance, contato, passagem, alcance, contato). O alarme
// (npm run arte:alarme) confere as transições desta lista, inclusive a volta do último ao primeiro.
// Formato simples de propósito: o script do alarme lê este bloco.
export const heroiQuadrosAndar = {
  baixo: [1, 2, 3, 4, 5, 6],
  esquerda: [1, 2, 3, 4, 5, 6],
  direita: [1, 2, 3, 4, 5, 6],
  cima: [1, 2, 3, 4, 5, 6]
} as const;

/** Tiles andados por quadro mostrado; o ciclo (dois contatos de pé) é quadros × este valor. */
export const heroiTilesPorQuadro = 1 / 3;
/** Ciclo mínimo em tiles (evita passos rápidos demais quando a direção tem poucos quadros). */
export const heroiCicloMinimoTiles = 1;
