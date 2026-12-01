import type { Caminho, Efeito, Tecnica } from './skillTree';
import atlas from './skillFxAtlas.json';

export type EfeitoVisual = keyof typeof atlas;
type Grupo = 'base' | 'evolucao' | 'ultimate';

const porCaminho = {
  guerreiro: {
    base: ['corte', 'golpePesado', 'giro', 'estocada', 'escudo', 'terremoto', 'corte'],
    evolucao: ['giro', 'escudo', 'golpePesado'],
    ultimate: ['terremoto', 'escudo', 'golpePesado']
  },
  mago: {
    base: ['centelha', 'anelDeFogo', 'geada', 'barreira', 'plasma', 'nova', 'meteoro'],
    evolucao: ['geada', 'plasma', 'arcano'],
    ultimate: ['meteoro', 'nova', 'arcano']
  },
  bruxo: {
    base: ['vazio', 'dreno', 'sigilo', 'sigilo', 'barreira', 'vazio', 'dreno'],
    evolucao: ['dreno', 'abismo', 'vazio'],
    ultimate: ['abismo', 'anelDeFogo', 'ceifa']
  },
  ladino: {
    base: ['adagas', 'corte', 'fumaca', 'adagas', 'giro', 'estocada', 'adagas'],
    evolucao: ['adagas', 'ceifa', 'fumaca'],
    ultimate: ['vazio', 'adagas', 'ceifa']
  },
  arqueiro: {
    base: ['flecha', 'geada', 'impacto', 'chuva', 'fumaca', 'flechaCritica', 'chuva'],
    evolucao: ['flechaCritica', 'chuva', 'ventania'],
    ultimate: ['chuva', 'flechaCritica', 'ventania']
  }
} as const satisfies Record<Caminho, Record<Grupo, readonly EfeitoVisual[]>>;

const porOrigem = {
  guerreiro: 'impacto', mago: 'anelDeFogo', bruxo: 'dreno',
  ladino: 'fumaca', arqueiro: 'ventania'
} as const satisfies Record<Caminho, EfeitoVisual>;

const golpesDeEspada = new Set<EfeitoVisual>(['corte', 'estocada', 'adagas']);

export function efeitoPrincipal(skill: Tecnica, efeito: Efeito, espadaEmChamas: boolean): EfeitoVisual {
  if (efeito.forja) return 'forja';
  if (skill.caminho === 'mago' && skill.efeito.tipo === 'magia' && efeito.tipo === 'corpo') {
    return efeito.raio ? 'giroArcano' : 'corteArcano';
  }
  if (skill.grupo === 'hibrida') return porOrigem[skill.origem];
  const indice = Number(skill.id.slice(skill.id.lastIndexOf('/') + 1)) - 1;
  const principal: EfeitoVisual | undefined = porCaminho[skill.caminho][skill.grupo][indice];
  if (espadaEmChamas && efeito.tipo === 'corpo' && principal && golpesDeEspada.has(principal)) return 'corteIgneo';
  return principal ?? 'impacto';
}
