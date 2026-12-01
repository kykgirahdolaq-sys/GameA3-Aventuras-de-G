import { ammoIds, ammoLimit, isAmmo, type AmmoId } from '../config/ranged';
import { isMap, mapIds, type MapId } from '../config/world';
import { getItem, slots, type Slot } from '../config/items';
import { consumiveis } from '../config/consumiveis';
import { arenaPorMapa, ehArmaDeChefe, type ArenaId, type ArmaDeChefe } from '../config/arenas';
import { ehDebuff } from '../config/death';
import { atributoIds, atributos, type Atributos } from '../config/atributos';
import { manaMax, novosAtributos, vidaMax, xpProximo } from './stats';
import { layoutVilaAtual, migrarArenas, resgatarPendentes } from './arenaProgress';

import { carregarArvore, novaArvore, type Arvore } from './SkillTree';
import { nivelForjado, nivelForjadoBoss } from '../config/forja';
import { possuiEspadaForjavel } from './ArmaForjavel';

export const saveKey = 'aventuras-de-g:1';
export const bagSize = 20;
export interface Tile { x: number; y: number }

export interface Progress {
  mapa: MapId;
  descobertos: MapId[];
  posicao: Tile | null;
  nivel: number;
  arvore: Arvore;
  xp: number;
  vida: number;
  mana: number;
  /** Pontos de atributo já gastos (Força, Vitalidade, Espírito, Agilidade). */
  atributos: Atributos;
  /** Pontos de atributo ainda livres para distribuir. */
  pontos: number;
  ouro: number;
  dragaoDerrotado: boolean;
  brasaPendente: boolean;
  /** Espada do Fogo Dourado deixada no pico de Varkhaz, esperando ser recolhida. */
  fogoPendente: boolean;
  velakDerrotado: boolean;
  /** Arenas cujo chefe já caiu; `dragaoDerrotado`/`velakDerrotado` são o espelho legado. */
  arenasVencidas: ArenaId[];
  /** Versão da praça da vila; se for outra, a posição salva na vila é descartada. */
  layoutVila: number;
  sonhoPendente: boolean;
  mochila: (string | null)[];
  /** Unidades por espaço da mochila (só vale para consumíveis empilháveis; o resto é 1). */
  quantidades: number[];
  /** Barra de poções (F1–F3): id do consumível de cada atalho. */
  atalhos: (string | null)[];
  municao: Partial<Record<AmmoId, number>>;
  municaoAtiva: AmmoId | null;
  equipamento: Partial<Record<Slot, string>>;
  /** Nível da única Espada da Cripta da partida, na mochila ou equipada. */
  forjaNivel?: number;
  armasBossPendentes?: ArmaDeChefe[];
  niveisArmasBoss?: Partial<Record<ArmaDeChefe, number>>;
  /** Debuffs ativos (ids de `config/death`), ex.: `marca-da-queda`. Save antigo = lista vazia. */
  debuffs: string[];
}

export function newProgress(): Progress {
  const progress: Progress = {
    mapa: 'cidade', descobertos: ['cidade'], posicao: null, nivel: 1, arvore: novaArvore(), xp: 0, vida: 0, mana: 0, atributos: novosAtributos(), pontos: 0, ouro: 35, dragaoDerrotado: false, brasaPendente: false, fogoPendente: false,
    velakDerrotado: false, sonhoPendente: false, arenasVencidas: [], layoutVila: layoutVilaAtual,
    mochila: Array.from({ length: bagSize }, () => null),
    quantidades: Array.from({ length: bagSize }, () => 0),
    atalhos: Array.from({ length: consumiveis.atalhos }, () => null),
    equipamento: { arma: 'espada' }, municao: {}, municaoAtiva: null, debuffs: []
  };
  progress.vida = vidaMax(progress);
  progress.mana = manaMax(progress);
  return progress;
}

function numberBetween(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}

export function loadProgress(): Progress | null {
  try {
    const raw = localStorage.getItem(saveKey);
    if (raw === null) return null;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object' || saved.version !== 1) return null;
    const progress = newProgress();
    progress.mapa = isMap(saved.mapa) ? saved.mapa : 'cidade';
    progress.dragaoDerrotado = saved.dragaoDerrotado === true;
    progress.velakDerrotado = saved.velakDerrotado === true;
    migrarArenas(saved, progress);
    progress.sonhoPendente = progress.velakDerrotado && saved.sonhoPendente === true;
    // Os saves anteriores registravam a região atual e as vitórias, mas não o mapa geral.
    const legacyFurthest = progress.velakDerrotado ? 'sonho' : progress.dragaoDerrotado ? 'cume' : progress.mapa;
    const visited = Array.isArray(saved.descobertos)
      ? saved.descobertos.filter(isMap)
      : mapIds.slice(0, mapIds.indexOf(legacyFurthest) + 1);
    progress.descobertos = [...new Set<MapId>(['cidade', ...visited, progress.mapa])];

    if (Number.isSafeInteger(saved.posicao?.x) && Number.isSafeInteger(saved.posicao?.y)) {
      progress.posicao = { x: saved.posicao.x, y: saved.posicao.y };
    }
    progress.nivel = numberBetween(saved.nivel, 1, 1, 10000);
    progress.arvore = carregarArvore(saved.arvore, progress.nivel);
    progress.xp = numberBetween(saved.xp, 0, 0, xpProximo(progress.nivel) - 1);
    // Save sem atributos (anterior à 2.2): começa zerado e os pontos dos níveis já ganhos ficam livres.
    for (const id of atributoIds) progress.atributos[id] = numberBetween(saved.atributos?.[id], 0, 0, atributos.tetoPorAtributo);
    const gastos = atributoIds.reduce((total, id) => total + progress.atributos[id], 0);
    progress.pontos = numberBetween(saved.pontos, Math.max(0, (progress.nivel - 1) * atributos.pontosPorNivel - gastos), 0, 1_000_000);
    progress.vida = numberBetween(saved.vida, vidaMax(progress), 1, vidaMax(progress));
    progress.mana = numberBetween(saved.mana, manaMax(progress), 0, manaMax(progress));
    progress.ouro = numberBetween(saved.ouro, 15, 0, Number.MAX_SAFE_INTEGER);
    if (Array.isArray(saved.debuffs)) progress.debuffs = [...new Set<string>(saved.debuffs.filter(ehDebuff))];
    const valid = (id: unknown) => typeof id === 'string' && getItem(id) && (getItem(id)?.tipo !== 'arma' || id === 'espada' || ehArmaDeChefe(id)) ? id : null;
    if (Array.isArray(saved.mochila)) {
      progress.mochila = Array.from({ length: bagSize }, (_, index) => valid(saved.mochila[index]));
    }
    if (Array.isArray(saved.quantidades)) {
      progress.quantidades = progress.mochila.map((id, i) =>
        id && getItem(id)?.tipo === 'consumivel' ? numberBetween(saved.quantidades[i], 1, 1, consumiveis.pilhaMax) : id ? 1 : 0);
    } else progress.quantidades = progress.mochila.map(id => id ? 1 : 0);
    if (Array.isArray(saved.atalhos)) {
      progress.atalhos = Array.from({ length: consumiveis.atalhos }, (_, i) => {
        const id = valid(saved.atalhos[i]);
        return id && getItem(id)?.tipo === 'consumivel' ? id : null;
      });
    }
    for (const id of ammoIds) {
      const count = numberBetween(saved.municao?.[id], 0, 0, ammoLimit);
      if (count > 0) progress.municao[id] = count;
    }
    if (isAmmo(saved.municaoAtiva)) progress.municaoAtiva = saved.municaoAtiva;
    if (saved.equipamento && typeof saved.equipamento === 'object') {
      progress.equipamento = {};
      for (const slot of slots) {
        const id = valid(saved.equipamento[slot]);
        if (id && getItem(id)?.tipo === slot) progress.equipamento[slot] = id;
      }
    }
    if (!progress.equipamento.arma) progress.equipamento.arma = 'espada';
    if (Array.isArray(saved.armasBossPendentes)) {
      progress.armasBossPendentes = [...new Set<ArmaDeChefe>(saved.armasBossPendentes.filter(ehArmaDeChefe))];
    }
    if (saved.niveisArmasBoss && typeof saved.niveisArmasBoss === 'object') {
      progress.niveisArmasBoss = {};
      for (const [id, nivel] of Object.entries(saved.niveisArmasBoss)) {
        if (ehArmaDeChefe(id)) progress.niveisArmasBoss[id] = nivelForjadoBoss(nivel);
      }
    }
    if (possuiEspadaForjavel(progress)) progress.forjaNivel = nivelForjado(saved.forjaNivel);
    progress.brasaPendente = false;
    progress.fogoPendente = false;
    // A arena não é salva no meio: quem fechou o jogo dentro de uma volta à vila.
    if (arenaPorMapa(progress.mapa)) {
      progress.mapa = 'cidade';
      progress.posicao = null;
    }
    // A praça mudou de lugar: a posição antiga na vila pode cair em parede ou portal.
    if (saved.layoutVila !== layoutVilaAtual && progress.mapa === 'cidade') progress.posicao = null;
    if (progress.equipamento.arma === 'adaga-sonho' || progress.mochila.includes('adaga-sonho')) {
      progress.sonhoPendente = false;
    }
    resgatarPendentes(progress);
    return progress;
  } catch {
    return null;
  }
}

export function storeProgress(progress: Progress): boolean {
  try {
    localStorage.setItem(saveKey, JSON.stringify({ ...progress, version: 1 }));
    return true;
  } catch {
    return false;
  }
}

export function clearProgress(): boolean {
  try {
    localStorage.removeItem(saveKey);
    return true;
  } catch {
    return false;
  }
}
