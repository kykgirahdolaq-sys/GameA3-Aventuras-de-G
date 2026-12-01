import { caminhos, ehCaminho, obterSkill, type Bonus, type Caminho, type Skill, type Tecnica } from '../config/skillTree';

export const marcos = { evolucao: 4, passiva: 6, hibrida: 8, ultimate: 10 } as const;
export const slotsAtivas = 4;
export const slotsPassivas = 3;

export interface Arvore {
  principal: Caminho | null;
  aprendidas: string[];
  ativas: (string | null)[];
  passivas: string[];
  ultimate: string | null;
}

export function novaArvore(principal: Caminho | null = null): Arvore {
  return { principal, aprendidas: [], ativas: Array(slotsAtivas).fill(null), passivas: [], ultimate: null };
}

export const custoSkill = (skill: Skill): number => skill.grupo === 'ultimate' ? 2 : 1;
const ehAtiva = (skill: Skill): boolean => skill.grupo === 'base' || skill.grupo === 'evolucao';
const aprendidas = (arvore: Arvore): Skill[] => arvore.aprendidas.flatMap(id => obterSkill(id) ?? []);

export function pontosDeSkill(arvore: Arvore, nivel: number): number {
  return Math.max(0, nivel - aprendidas(arvore).reduce((gasto, skill) => gasto + custoSkill(skill), 0));
}

export function progressoArvore(arvore: Arvore): { base: number; ativas: number } {
  const proprias = aprendidas(arvore).filter(skill => skill.caminho === arvore.principal && ehAtiva(skill));
  return { base: proprias.filter(skill => skill.grupo === 'base').length, ativas: proprias.length };
}

export function bloqueioSkill(arvore: Arvore, nivel: number, skill: Skill): string | null {
  const { principal } = arvore;
  if (!principal) return 'Escolha seu caminho principal.';
  if (arvore.aprendidas.includes(skill.id)) return 'Habilidade já aprendida.';
  const proprias = progressoArvore(arvore);
  const externas = aprendidas(arvore).filter(node => node.caminho !== principal);
  if (skill.grupo === 'hibrida') {
    if (skill.caminho !== principal) return `Exclusiva de ${caminhos[skill.caminho].nome}.`;
    if (proprias.ativas < marcos.hibrida) return 'Aprenda 8 ativas do seu caminho.';
    if (aprendidas(arvore).some(node => node.grupo === 'hibrida')) return 'Você já escolheu sua híbrida.';
  } else {
    if (skill.caminho !== principal) {
      if (skill.grupo === 'ultimate') return 'Ultimates são exclusivas do caminho principal.';
      if (ehAtiva(skill) && externas.some(ehAtiva)) {
        return 'Você pode pegar 1 ativa de outro caminho.';
      }
      if (skill.grupo === 'passiva' && externas.some(node => node.grupo === 'passiva')) {
        return 'Você já escolheu uma passiva externa.';
      }
    }
    if (skill.grupo === 'evolucao' && proprias.base < marcos.evolucao) return 'Aprenda 4 ativas base do seu caminho.';
    if (skill.grupo === 'passiva' && proprias.ativas < marcos.passiva) return 'Aprenda 6 ativas do seu caminho.';
    if (skill.grupo === 'ultimate' && proprias.ativas < marcos.ultimate) return 'Aprenda 10 ativas do seu caminho.';
  }
  if (pontosDeSkill(arvore, nivel) < custoSkill(skill)) return 'Pontos de habilidade insuficientes.';
  return null;
}

export function aprenderSkill(arvore: Arvore, nivel: number, skill: Skill): string | null {
  const bloqueio = bloqueioSkill(arvore, nivel, skill);
  if (bloqueio) return bloqueio;
  arvore.aprendidas.push(skill.id);
  if (ehAtiva(skill)) {
    const livre = arvore.ativas.indexOf(null);
    if (livre >= 0) arvore.ativas[livre] = skill.id;
  }
  if (skill.grupo === 'passiva' && arvore.passivas.length < slotsPassivas) arvore.passivas.push(skill.id);
  if (skill.grupo === 'ultimate' && !arvore.ultimate) arvore.ultimate = skill.id;
  return null;
}

export function equiparAtiva(arvore: Arvore, id: string | null, slot: number): boolean {
  if (!Number.isInteger(slot) || slot < 0 || slot >= slotsAtivas) return false;
  if (id !== null) {
    const skill = obterSkill(id);
    if (!skill || !ehAtiva(skill) || !arvore.aprendidas.includes(id)) return false;
    const anterior = arvore.ativas.indexOf(id);
    if (anterior >= 0) arvore.ativas[anterior] = arvore.ativas[slot];
  }
  arvore.ativas[slot] = id;
  return true;
}

export function alternarPassiva(arvore: Arvore, id: string): boolean {
  if (obterSkill(id)?.grupo !== 'passiva' || !arvore.aprendidas.includes(id)) return false;
  const ativa = arvore.passivas.indexOf(id);
  if (ativa >= 0) arvore.passivas.splice(ativa, 1);
  else if (arvore.passivas.length < slotsPassivas) arvore.passivas.push(id);
  else return false;
  return true;
}

export function equiparUltimate(arvore: Arvore, id: string | null): boolean {
  if (id !== null && (obterSkill(id)?.grupo !== 'ultimate' || !arvore.aprendidas.includes(id))) return false;
  arvore.ultimate = id;
  return true;
}

export function tecnica(id: string | null | undefined): Tecnica | undefined {
  const skill = obterSkill(id);
  if (skill && skill.grupo !== 'passiva' && skill.efeito !== null) return skill;
}

export const hibridaDaArvore = (arvore: Arvore): Skill | undefined => aprendidas(arvore).find(skill => skill.grupo === 'hibrida');

export function bonusDaArvore(arvore: Arvore, bonus: Bonus): number {
  return arvore.passivas.reduce((total, id) => {
    const skill = obterSkill(id);
    return total + (skill?.grupo === 'passiva' && skill.bonus === bonus ? skill.valor : 0);
  }, 0);
}

export function carregarArvore(valor: unknown, nivel: number): Arvore {
  if (!valor || typeof valor !== 'object') return novaArvore();
  const salva = valor as Partial<Record<keyof Arvore, unknown>>;
  if (!ehCaminho(salva.principal)) return novaArvore();
  const arvore = novaArvore(salva.principal);
  if (Array.isArray(salva.aprendidas)) {
    for (const id of new Set(salva.aprendidas)) {
      const skill = obterSkill(id);
      if (skill) aprenderSkill(arvore, nivel, skill);
    }
  }
  if (Array.isArray(salva.ativas)) {
    arvore.ativas.fill(null);
    for (const [slot, id] of salva.ativas.slice(0, slotsAtivas).entries()) {
      if (typeof id === 'string' && !arvore.ativas.includes(id)) equiparAtiva(arvore, id, slot);
    }
  }
  if (Array.isArray(salva.passivas)) {
    arvore.passivas = [];
    for (const id of new Set(salva.passivas.slice(0, slotsPassivas))) {
      if (typeof id === 'string') alternarPassiva(arvore, id);
    }
  }
  if (salva.ultimate === null || typeof salva.ultimate === 'string') {
    arvore.ultimate = null;
    equiparUltimate(arvore, salva.ultimate);
  }
  return arvore;
}
