import type { BossId } from './chefes';
import type { MapId } from './world';

export type ArmaDeChefe = 'lamento-floresta' | 'chama-abismo' | 'adaga-sonho';

export type ArenaId = 'cripta' | 'pico' | 'covil';

export interface ArenaReward {
  ouro: number;
  xp: number;
}

export interface ArenaConfig {
  id: ArenaId;
  /** 1..12: define o portal da praça e a ordem de desbloqueio. */
  ordem: number;
  nome: string;
  mapa: MapId;
  chefe: BossId;
  drop: ArmaDeChefe;
  exige?: ArmaDeChefe;
  recompensa: ArenaReward;
  /** Chave de áudio; se faltar, usa a trilha do mapa. */
  musica?: string;
}

export const arenas: readonly ArenaConfig[] = [
  { id: 'cripta', ordem: 1, nome: 'Cripta', mapa: 'ruinas', chefe: 'troll-chefe', drop: 'lamento-floresta', recompensa: { ouro: 80, xp: 100 } },
  { id: 'pico', ordem: 2, nome: 'Pico das Cinzas', mapa: 'cume', chefe: 'dragao', drop: 'chama-abismo', exige: 'lamento-floresta', recompensa: { ouro: 120, xp: 150 } },
  { id: 'covil', ordem: 3, nome: 'Templo dos Sonhos', mapa: 'sonho', chefe: 'velak', drop: 'adaga-sonho', exige: 'chama-abismo', recompensa: { ouro: 350, xp: 330 } }
];

export const ehArmaDeChefe = (id: unknown): id is ArmaDeChefe => arenas.some(arena => arena.drop === id);

export const totalPortais = 12;

export interface PortalDaPraca { ordem: number; arena?: ArenaId; rotulo: string }

/** Arenas da praça e espaços reservados no mapa geral. */
export const portaisDaPraca: readonly PortalDaPraca[] = Array.from({ length: totalPortais }, (_, i) => {
  const ordem = i + 1;
  const arena = arenas.find(item => item.ordem === ordem);
  return arena ? { ordem, arena: arena.id, rotulo: arena.nome } : { ordem, rotulo: 'Em breve' };
});

export const arenaPorMapa = (mapa: MapId): ArenaConfig | undefined => arenas.find(item => item.mapa === mapa);
export const arenaPorId = (id: ArenaId): ArenaConfig => arenas.find(item => item.id === id)!;
