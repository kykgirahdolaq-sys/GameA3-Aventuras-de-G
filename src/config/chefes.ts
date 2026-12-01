import type { EnemyId } from './world';
import type { SomChefe } from './audioChefes';

export type BossId = 'troll-chefe' | 'dragao' | 'velak';
/** Qual lógica de ataque usar (a de hoje). */
export type BossBrain = 'basico' | 'varkhaz' | 'velak';

export interface BossPhase {
  /** A fase começa quando a vida cai a esta fração (1 = início). Ex.: [1, 0.5]. */
  aPartirDe: number;
  nome?: string;
  danoMult?: number;
  velocidadeMult?: number;
}

export interface BossConfig {
  id: BossId;
  /** Stats base em world.ts (vida, dano, xp, ouro). */
  especie: EnemyId;
  nome: string;
  titulo: string;
  /** Chave do sprite. */
  textura: string;
  /** Inteiro (regra da pixel art). */
  escala: number;
  /** Tiles ocupados (colisão e alcance). */
  area: { largura: number; altura: number };
  /** 1 a 4 fases. */
  fases: BossPhase[];
  entrada: { tipo: 'queda' | 'surgir' | 'rugido'; duracaoMs: number; /** Som tocado no início da entrada. */ som?: SomChefe };
  saida: { tipo: 'desabar' | 'dissolver'; duracaoMs: number };
  cor: { barra: number; titulo: number };
  cerebro: BossBrain;
  /** Ajuste fino em px do sprite no grid-engine, além de apoiá-lo na base da área (pés do chefe). */
  offsetY: number;
  /** Retângulo de clique no sprite (coordenadas da textura, antes da escala). `recuoBaixo` é cortado da altura. */
  clique: { x: number; y: number; largura: number; recuoBaixo: number };
}

export const chefes: Record<BossId, BossConfig> = {
  'troll-chefe': {
    id: 'troll-chefe',
    especie: 'troll-chefe',
    nome: 'GRAKKAR',
    titulo: 'O Troll do Gelo Eterno',
    textura: 'troll-chefe',
    escala: 4,
    area: { largura: 4, altura: 4 },
    fases: [{ aPartirDe: 1 }, { aPartirDe: 0.5, nome: 'Fúria do gelo', danoMult: 1.25, velocidadeMult: 1.2 }],
    entrada: { tipo: 'queda', duracaoMs: 1800, som: 'rugido-grakkar' },
    saida: { tipo: 'desabar', duracaoMs: 2000 },
    cor: { barra: 0x6fc7e8, titulo: 0xcfefff },
    cerebro: 'basico',
    offsetY: 4,
    clique: { x: 5, y: 4, largura: 54, recuoBaixo: 8 }
  },
  dragao: {
    id: 'dragao',
    especie: 'dragao',
    nome: 'VARKHAZ',
    titulo: 'O Dragão das Cinzas',
    textura: 'dragao',
    escala: 2,
    area: { largura: 4, altura: 4 },
    fases: [{ aPartirDe: 1 }, { aPartirDe: 0.5, nome: 'Furioso' }],
    entrada: { tipo: 'rugido', duracaoMs: 1500, som: 'rugido-varkhaz' },
    saida: { tipo: 'desabar', duracaoMs: 2000 },
    cor: { barra: 0xe5482a, titulo: 0xffb089 },
    cerebro: 'varkhaz',
    offsetY: 32,
    clique: { x: 10, y: 4, largura: 140, recuoBaixo: 16 }
  },
  velak: {
    id: 'velak',
    especie: 'velak',
    nome: 'Velak',
    titulo: 'O Dragão do Sonho',
    textura: 'velak-corpo',
    escala: 1,
    area: { largura: 3, altura: 3 },
    fases: [{ aPartirDe: 1 }, { aPartirDe: 0.75 }, { aPartirDe: 0.5 }, { aPartirDe: 0.25 }],
    entrada: { tipo: 'surgir', duracaoMs: 1500 },
    saida: { tipo: 'dissolver', duracaoMs: 2200 },
    cor: { barra: 0x9a6bff, titulo: 0xd8c4ff },
    cerebro: 'velak',
    offsetY: 10,
    clique: { x: 10, y: 4, largura: 140, recuoBaixo: 16 }
  }
};

/** Chefe de uma espécie de monstro (undefined = monstro comum). */
export const chefePorEspecie = (especie: string): BossConfig | undefined =>
  Object.values(chefes).find(chefe => chefe.especie === especie);
