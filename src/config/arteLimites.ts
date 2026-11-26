// Limites do alarme de quadros (npm run arte:alarme). Comparam quadros vizinhos do ciclo de andar
// (o último volta ao primeiro). Calibrados para pegar quadros que viram de lado e perdem escudo/capa
// (os defeitos do cavaleiro.png ficam fora de heroiQuadros.ts) sem acusar os monstros atuais.
export const arteLimites = {
  /** % de pixels opacos que diferem entre dois quadros vizinhos (ciclo de andar normal: até ~67). */
  pixelsDiferentesPct: 70,
  /** Mínimo (%) de pixels diferentes entre vizinhos: abaixo disso as pernas estão paradas e o personagem desliza. */
  pixelsMinimosPct: 3,
  /** Variação máxima (em px) da largura ou da altura da caixa ocupada. */
  caixaPx: 11,
  /** Variação máxima (em px) da linha dos pés (pixel opaco mais baixo): o personagem não pode "pular". */
  pesPx: 2,
  /** Distância (0–100) entre os histogramas de cor dos quadros: pega escudo/capa que somem ou trocam. */
  coresPct: 15
} as const;

// Exceções conhecidas: "textura/direção/quadro X→Y" (quadros contam de 1). Vazia: o herói anda só com os quadros de
// src/config/heroiQuadros.ts. Quadros novos com defeito NÃO entram aqui: corrija a arte.
export const arteExcecoes: readonly string[] = [];
