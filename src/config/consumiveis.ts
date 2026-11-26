/** Números dos consumíveis (poções e antídoto). Só aqui: nada de balanceamento fora de `src/config/`. */

export const consumiveis = {
  /** Máximo de unidades em um espaço da mochila. */
  pilhaMax: 20,
  /** Quantidade de atalhos da barra de poções (F1–F5). */
  atalhos: 5,
  /** Recarga própria das poções (separada da recarga de ataque), em ms. */
  recargaMs: 1500,
  /** Veneno no herói: dano por pulso (ignora defesa), intervalo e duração total, em ms. */
  veneno: { dano: 2, intervaloMs: 1000, duracaoMs: 8000 },
  /** Chance de o golpe de cada espécie envenenar o herói. */
  venenoDosMonstros: { rato: 0.2, goblin: 0.15, esqueleto: 0.1 } as Record<string, number>,
  /** Chance de um monstro comum derrubar um consumível, e os pesos do sorteio. */
  chanceDrop: 0.22,
  drops: [['pocao-vida-pequena', 6], ['pocao-mana', 3], ['antidoto', 3], ['pocao-vida-grande', 1]] as [string, number][]
};

/** Sorteia o consumível de um drop pelos pesos; `roll` em [0,1) (injetável nos testes). */
export function sortearConsumivel(roll: number = Math.random()): string {
  const total = consumiveis.drops.reduce((soma, [, peso]) => soma + peso, 0);
  let resto = roll * total;
  for (const [id, peso] of consumiveis.drops) {
    resto -= peso;
    if (resto < 0) return id;
  }
  return consumiveis.drops[0][0];
}
