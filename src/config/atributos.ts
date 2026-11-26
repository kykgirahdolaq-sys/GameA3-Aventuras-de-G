/** Atributos do herói e todos os números de nível, vida, mana, dano, esquiva e crítico (ajuste aqui). */
export const atributoIds = ['forca', 'vitalidade', 'espirito', 'agilidade'] as const;
export type AtributoId = (typeof atributoIds)[number];
export type Atributos = Record<AtributoId, number>;

export const atributos = {
  /** Pontos livres ganhos a cada nível. */
  pontosPorNivel: 3,
  /** Teto de pontos em um mesmo atributo (também limita o save). */
  tetoPorAtributo: 100,
  nomes: { forca: 'Força', vitalidade: 'Vitalidade', espirito: 'Espírito', agilidade: 'Agilidade' } as Record<AtributoId, string>,

  /** Valores no nível 1 e quanto cada nível seguinte soma. */
  base: { vida: 48, mana: 24, dano: 8 },
  porNivel: { vida: 12, mana: 4, dano: 3 },
  /** XP para sair do nível n: `base + (n-1)·porNivel`. */
  xp: { base: 60, porNivel: 30 },

  /** Efeito de cada ponto gasto. */
  porPonto: {
    /** +dano por ponto de Força. */
    forca: { dano: 2 },
    /** +vida máxima por ponto de Vitalidade. */
    vitalidade: { vida: 8 },
    /** +mana máxima e +mana regenerada por pulso por ponto de Espírito. */
    espirito: { mana: 4, regen: 0.5 },
    /** −ms na recarga da esquiva e +% de crítico por ponto de Agilidade. */
    agilidade: { recargaEsquivaMs: 20, criticoPct: 1 }
  },

  /** Regeneração: a cada `intervaloMs` o herói ganha esta quantidade (mana ganha mais com Espírito). */
  regen: { intervaloMs: 2200, mana: 1, vida: 1 },

  esquiva: { recargaBaseMs: 650, recargaMinMs: 250 },
  critico: { basePct: 0, maxPct: 40, multiplicador: 1.5 }
} as const;
