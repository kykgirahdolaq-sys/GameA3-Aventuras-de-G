import { arenas, arenaPorId, portaisDaPraca, type ArenaId } from '../config/arenas';
import type { MapId } from '../config/world';
import type { Progress } from './progress';

/** Versão da praça: se o save tiver outra, a posição na vila é descartada (a praça mudou de lugar). */
export const layoutVilaAtual = 8;

type ComArenas = Pick<Progress, 'arenasVencidas' | 'dragaoDerrotado' | 'velakDerrotado'>;

const ordemDe = (id: ArenaId) => arenaPorId(id).ordem;

/** A primeira arena é sempre livre; as outras abrem quando a anterior foi vencida. */
export function arenaDesbloqueada(progress: Pick<Progress, 'arenasVencidas'>, id: ArenaId): boolean {
  const anterior = arenas.find(item => item.ordem === ordemDe(id) - 1);
  return !anterior || progress.arenasVencidas.includes(anterior.id);
}

export function proximaArena(id: ArenaId): ArenaId | undefined {
  return arenas.find(item => item.ordem === ordemDe(id) + 1)?.id;
}

/** Marca a arena como vencida e escreve o espelho legado. Devolve true se foi a primeira vitória. */
export function registrarVitoria(progress: ComArenas, id: ArenaId): boolean {
  const primeira = !progress.arenasVencidas.includes(id);
  if (primeira) progress.arenasVencidas.push(id);
  if (id === 'pico') progress.dragaoDerrotado = true;
  if (id === 'covil') progress.velakDerrotado = true;
  return primeira;
}

const ids = new Set<string>(arenas.map(item => item.id));

/** Monta `arenasVencidas` de um save antigo ou novo (vencer uma arena implica as anteriores). */
export function migrarArenas(
  saved: { arenasVencidas?: unknown; descobertos?: unknown; dragaoDerrotado?: unknown; velakDerrotado?: unknown },
  progress: ComArenas & { descobertos: MapId[] }
): void {
  const vencidas = new Set<string>(
    Array.isArray(saved.arenasVencidas) ? saved.arenasVencidas.filter((id): id is string => typeof id === 'string' && ids.has(id)) : []);
  const descobertos = Array.isArray(saved.descobertos) ? saved.descobertos : [];
  if (descobertos.includes('cume') || saved.dragaoDerrotado === true) vencidas.add('cripta');
  if (saved.dragaoDerrotado === true) vencidas.add('pico');
  if (saved.velakDerrotado === true) vencidas.add('covil');
  const maior = Math.max(0, ...[...vencidas].map(id => ordemDe(id as ArenaId)));
  progress.arenasVencidas = arenas.filter(item => item.ordem <= maior).map(item => item.id);
  progress.dragaoDerrotado = progress.arenasVencidas.includes('pico');
  progress.velakDerrotado = progress.arenasVencidas.includes('covil');
}

export interface ItemPraca { ordem: number; estado: 'vencida' | 'aberta' | 'trancada' | 'embreve'; rotulo: string }

/** Estado das arenas e dos espaços reservados no mapa M. */
export function itensDaPraca(progress: Pick<Progress, 'arenasVencidas'>, devMode = false): ItemPraca[] {
  return portaisDaPraca.map(({ ordem, arena, rotulo }) => ({
    ordem, rotulo,
    estado: !arena ? 'embreve'
      : progress.arenasVencidas.includes(arena) ? 'vencida'
      : (devMode || arenaDesbloqueada(progress, arena)) ? 'aberta' : 'trancada'
  }));
}

const pendentes = [
  ['sonhoPendente', 'adaga-sonho']
] as const;

/**
 * Migração dos itens únicos deixados no chão do chefe (`*Pendente`): se true, o item vai para a mochila e o campo zera.
 * Devolve os ids que não couberam (o campo continua true; o host os solta na vila).
 */
export function resgatarPendentes(
  progress: Pick<Progress, 'mochila' | 'brasaPendente' | 'fogoPendente' | 'sonhoPendente' | 'armasBossPendentes' | 'equipamento'>
): string[] {
  const restantes: string[] = [];
  progress.brasaPendente = false;
  progress.fogoPendente = false;
  for (const [campo, id] of pendentes) {
    if (!progress[campo]) continue;
    const livre = progress.mochila.indexOf(null);
    if (livre >= 0) { progress.mochila[livre] = id; progress[campo] = false; } else restantes.push(id);
  }
  for (const id of progress.armasBossPendentes ?? []) {
    if (!progress.mochila.includes(id) && progress.equipamento.arma !== id && !restantes.includes(id)) restantes.push(id);
  }
  return restantes;
}
