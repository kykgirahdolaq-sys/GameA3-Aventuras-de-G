import { ehArmaDeChefe } from '../config/arenas';
import { atributoIds, atributos, type AtributoId, type Atributos } from '../config/atributos';
import { getItem } from '../config/items';
import type { Progress } from './progress';
import { espadaForjavel, nivelForjado, nivelForjadoBoss, niveisForja, niveisForjaBoss } from '../config/forja';

/** Só o que as fórmulas leem do progresso (facilita testar e usar em arenas). */
export type ComStats = Pick<Progress, 'nivel' | 'xp' | 'vida' | 'mana' | 'equipamento' | 'atributos' | 'pontos' | 'forjaNivel' | 'niveisArmasBoss'>;
type ComDano = Pick<ComStats, 'nivel' | 'atributos' | 'equipamento' | 'forjaNivel' | 'niveisArmasBoss'>;

export interface ResumoStats {
  nivel: number;
  dano: number;
  defesa: number;
  vidaMax: number;
  manaMax: number;
  /** Mana ganha por pulso de regeneração. */
  regenMana: number;
  criticoPct: number;
  recargaEsquivaMs: number;
  xp: number;
  xpProximo: number;
  pontosLivres: number;
  atributos: Atributos;
}

export const novosAtributos = (): Atributos => ({ forca: 0, vitalidade: 0, espirito: 0, agilidade: 0 });

const soma = (p: Pick<ComStats, 'equipamento'>, campo: 'ataque' | 'defesa') =>
  Object.values(p.equipamento).reduce((total, id) => total + (getItem(id ?? '')?.[campo] ?? 0), 0);

export const xpProximo = (nivel: number) => atributos.xp.base + (nivel - 1) * atributos.xp.porNivel;
export const vidaMax = (p: Pick<ComStats, 'nivel' | 'atributos'>) =>
  atributos.base.vida + (p.nivel - 1) * atributos.porNivel.vida + p.atributos.vitalidade * atributos.porPonto.vitalidade.vida;
export const manaMax = (p: Pick<ComStats, 'nivel' | 'atributos'>) =>
  atributos.base.mana + (p.nivel - 1) * atributos.porNivel.mana + p.atributos.espirito * atributos.porPonto.espirito.mana;
export const dano = (p: ComDano) => {
  const arma = p.equipamento.arma;
  const forja = ehArmaDeChefe(arma) ? niveisForjaBoss[nivelForjadoBoss(p.niveisArmasBoss?.[arma]) - 1].bonus :
    arma === espadaForjavel ? niveisForja[nivelForjado(p.forjaNivel) - 1].bonus : 0;
  return atributos.base.dano + (p.nivel - 1) * atributos.porNivel.dano +
    p.atributos.forca * atributos.porPonto.forca.dano + soma(p, 'ataque') + forja;
};
export const defesa = (p: Pick<ComStats, 'equipamento'>) => soma(p, 'defesa');
export const regenMana = (p: Pick<ComStats, 'atributos'>) => atributos.regen.mana + p.atributos.espirito * atributos.porPonto.espirito.regen;
export const criticoPct = (p: Pick<ComStats, 'atributos'>) =>
  Math.min(atributos.critico.maxPct, atributos.critico.basePct + p.atributos.agilidade * atributos.porPonto.agilidade.criticoPct);
export const recargaEsquivaMs = (p: Pick<ComStats, 'atributos'>) =>
  Math.max(atributos.esquiva.recargaMinMs, atributos.esquiva.recargaBaseMs - p.atributos.agilidade * atributos.porPonto.agilidade.recargaEsquivaMs);

/** Dano de um golpe; `sorte` (0..1) decide o crítico. Devolve o dano final e se foi crítico. */
export function rolarDano(p: ComDano, sorte = Math.random()): { dano: number; critico: boolean } {
  const base = dano(p);
  const critico = sorte * 100 < criticoPct(p);
  return { dano: critico ? Math.round(base * atributos.critico.multiplicador) : base, critico };
}

export function resumo(p: ComStats): ResumoStats {
  return {
    nivel: p.nivel, dano: dano(p), defesa: defesa(p), vidaMax: vidaMax(p), manaMax: manaMax(p), regenMana: regenMana(p),
    criticoPct: criticoPct(p), recargaEsquivaMs: recargaEsquivaMs(p), xp: p.xp, xpProximo: xpProximo(p.nivel),
    pontosLivres: p.pontos, atributos: { ...p.atributos }
  };
}

export const pontosLivres = (p: Pick<ComStats, 'pontos'>) => p.pontos;

/** Gasta 1 ponto livre no atributo. Falha sem pontos, atributo inválido ou no teto. */
export function gastarPonto(p: ComStats, atributo: AtributoId): boolean {
  if (!atributoIds.includes(atributo) || p.pontos < 1 || p.atributos[atributo] >= atributos.tetoPorAtributo) return false;
  const vidaAntes = vidaMax(p);
  const manaAntes = manaMax(p);
  p.pontos--;
  p.atributos[atributo]++;
  // O ponto novo já vale na hora: o que cresceu no máximo entra também no atual.
  p.vida += vidaMax(p) - vidaAntes;
  p.mana += manaMax(p) - manaAntes;
  return true;
}

type Ouvinte = (evento: { nivel: number; pontos: number }) => void;
const ouvintes = new Set<Ouvinte>();

/** Front: avisa quando o herói sobe de nível. `pontos` = pontos livres no total. Devolve a função que cancela. */
export function aoSubirDeNivel(callback: Ouvinte): () => void {
  ouvintes.add(callback);
  return () => { ouvintes.delete(callback); };
}

/** Sobe 1 nível: ganha os pontos, enche vida e mana. */
export function subirNivel(p: ComStats): void {
  p.nivel++;
  p.pontos += atributos.pontosPorNivel;
  p.vida = vidaMax(p);
  p.mana = manaMax(p);
  for (const ouvinte of [...ouvintes]) ouvinte({ nivel: p.nivel, pontos: p.pontos });
}

/** Soma XP e sobe quantos níveis couberem. Devolve os níveis alcançados. */
export function ganharXp(p: ComStats, xp: number): number[] {
  p.xp += xp;
  const niveis: number[] = [];
  while (p.xp >= xpProximo(p.nivel)) {
    p.xp -= xpProximo(p.nivel);
    subirNivel(p);
    niveis.push(p.nivel);
  }
  return niveis;
}

/** Mana regenerada por pulso, com resto fracionário guardado por herói. */
const restos = new WeakMap<object, number>();
export function regenerarMana(p: ComStats): number {
  const total = (restos.get(p) ?? 0) + regenMana(p);
  const inteiro = Math.floor(total);
  restos.set(p, total - inteiro);
  const antes = p.mana;
  p.mana = Math.min(manaMax(p), p.mana + inteiro);
  return p.mana - antes;
}
