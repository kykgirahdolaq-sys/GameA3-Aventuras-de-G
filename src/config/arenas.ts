import type { BossId } from './chefes';
import type { MapId } from './world';

export type ArenaId = 'cripta' | 'pico' | 'covil';

export interface ArenaReward {
  ouro: number;
  xp: number;
  /** Item dado só na primeira vitória (vai direto para a mochila). */
  itemPrimeiraVez?: string;
  /** Itens extras da primeira vitória: caem no chão ao lado do portal de volta. */
  itensNoChao?: string[];
}

export interface ArenaConfig {
  id: ArenaId;
  /** 1..12: define o portal da praça e a ordem de desbloqueio. */
  ordem: number;
  nome: string;
  mapa: MapId;
  chefe: BossId;
  recompensa: ArenaReward;
  /** Chave de áudio; se faltar, usa a trilha do mapa. */
  musica?: string;
}

export const arenas: readonly ArenaConfig[] = [
  { id: 'cripta', ordem: 1, nome: 'Cripta', mapa: 'ruinas', chefe: 'troll-chefe', recompensa: { ouro: 80, xp: 100, itemPrimeiraVez: 'alabarda' } },
  { id: 'pico', ordem: 2, nome: 'Pico das Cinzas', mapa: 'cume', chefe: 'dragao', recompensa: { ouro: 120, xp: 150, itemPrimeiraVez: 'brasa', itensNoChao: ['espada-fogo-dourado'] } },
  { id: 'covil', ordem: 3, nome: 'Covil do Sonho', mapa: 'sonho', chefe: 'velak', recompensa: { ouro: 350, xp: 330, itemPrimeiraVez: 'adaga-sonho' } }
];

export const totalPortais = 12;

export interface PortalDaPraca { ordem: number; arena?: ArenaId; rotulo: string }

/** Os 12 lugares da praça: arena ativa ou "em breve". */
export const portaisDaPraca: readonly PortalDaPraca[] = Array.from({ length: totalPortais }, (_, i) => {
  const ordem = i + 1;
  const arena = arenas.find(item => item.ordem === ordem);
  return arena ? { ordem, arena: arena.id, rotulo: arena.nome } : { ordem, rotulo: 'Em breve' };
});

export const arenaPorMapa = (mapa: MapId): ArenaConfig | undefined => arenas.find(item => item.mapa === mapa);
export const arenaPorId = (id: ArenaId): ArenaConfig => arenas.find(item => item.id === id)!;
