import type { BossId } from './chefes';

/**
 * Corpo do chefe caído (correção da 2.4c): fica no chão, na MESMA escala da luta (`chefes[id].escala`), até sair da arena.
 * Varkhaz e Grakkar deixam o próprio sprite (parado num quadro); o dragão de Velak deixa o recorte do dragão deitado
 * (ver `VelakSpirit`), que continua depois que o espírito morre.
 */
export interface CorpoDoChefe {
  /** Quadro do sprite que vira o corpo (Varkhaz: dragão deitado; Grakkar: parado, de frente). */
  quadro: number;
  /** Graus: Grakkar não tem quadro deitado, então tomba de lado. */
  angulo: number;
  /** Cor que apaga o corpo (0xffffff = sem). */
  tinta: number;
}

export const corposDosChefes: Partial<Record<BossId, CorpoDoChefe>> = {
  dragao: { quadro: 5, angulo: 0, tinta: 0xffffff },
  'troll-chefe': { quadro: 0, angulo: 90, tinta: 0x8d9bb0 }
};

/** Velak: o corpo do dragão é um recorte de `velak-despertar`; `escala` vem de `chefes.velak.escala`. */
export const corpoDoDragaoDeVelak = { textura: 'velak-despertar', deslocamentoY: 50, recorteAltura: 62 };
