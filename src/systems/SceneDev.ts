import type { MapId } from '../config/world';
import { arenas } from '../config/arenas';
import type { Item } from '../config/items';
import type { AmmoId } from '../config/ranged';
import type { Progress, Tile } from '../systems/progress';
import { manaMax, subirNivel, vidaMax } from './stats';
import { cabeNaMochila, guardarNaMochila } from './Consumables';

const hero = 'player';
const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * ATENÇÃO: estado mutável do host (tempo, flags, alvo, música, chefes…) deve ser lido sempre vivo —
 * getter na implementação do host, nunca uma cópia tirada na criação. Copiar congela o valor
 * (foi a causa do crash de `invulnerableUntil` e do som mudo após trocar de mapa).
 */
export interface SceneDevHost {
  progress: Progress;
  travel(destination: MapId, entrance: Tile | null): void;
  getItem(id: string): Item | undefined;
  ammoIds: string[];
  ammunition: Record<string, { family: string }>;
  isAmmo(id: string): boolean;
  ammoLimit: number;
  getRangedWeapon(): { family: string } | undefined;
  getSelectedAmmo(): AmmoId | null;
  playSound(key: string): void;
  getDevMode(): boolean;
  getPlaying(): boolean;
  getTransitioning(): boolean;
  getFlying(): boolean;
  setFlying(value: boolean): void;
  getPosition(): Tile;
  getBoard(): { width: number; height: number };
  isLandingTile(tile: Tile): boolean;
  setWalkingOnDirt(value: boolean): void;
  gridEngine: {
    setPosition(id: string, tile: Tile): void;
    stopMovement(id: string): void;
    setOffsetY(id: string, offset: number): void;
    getPosition(id: string): Tile;
  };
  atmosphere: { footstep(scene: import('phaser').Scene, tile: Tile): void };
  walks: Map<string, { reset(): void }>;
  selectTarget(): void;
  heroMovement: { finishDodge(): void };
  player: { setTint(color: number): void };
  scene: import('phaser').Scene;
}

/** Comandos de desenvolvedor (viagem, itens, munição, voo, cura). */
export class SceneDev {
  constructor(private readonly host: SceneDevHost) {}

  devTravel(destination: MapId): void {
    const { host } = this;
    if (!host.getDevMode() || host.getTransitioning()) return;
    if (destination === 'cume') {
      host.progress.dragaoDerrotado = false;
      host.progress.arenasVencidas = host.progress.arenasVencidas.filter(id => id !== 'pico' && id !== 'covil');
      host.progress.brasaPendente = false;
    }
    if (destination === 'sonho') {
      host.progress.velakDerrotado = false;
      host.progress.arenasVencidas = host.progress.arenasVencidas.filter(id => id !== 'covil');
      host.progress.sonhoPendente = false;
    }
    if (host.getDevMode()) {
      host.progress.vida = vidaMax(host.progress);
      host.progress.mana = manaMax(host.progress);
    }
    const entrance = destination === 'sonho' ? { x: 21, y: 15 } : destination === 'cume' ? { x: 22, y: 15 } : null;
    host.travel(destination, entrance);
  }

  /** Abre todas as arenas na praça (marca como vencidas as anteriores à última). Só na sessão: o modo dev não salva. */
  destravarTodas(): string {
    const { host } = this;
    if (!host.getDevMode()) return 'Só no modo dev.';
    const abertas = arenas.slice(0, -1).map(arena => arena.id);
    for (const id of abertas) if (!host.progress.arenasVencidas.includes(id)) host.progress.arenasVencidas.push(id);
    return 'Todas as arenas foram destravadas (só nesta sessão).';
  }

  devItem(id: string, equipNow: boolean): string {
    const { host } = this;
    if (!host.getPlaying() || !host.getDevMode() || host.getTransitioning()) return '';
    const item = host.getItem(id);
    if (!item) return '';
    const bag = host.progress.mochila;
    if (item.tipo === 'consumivel') {
      // Consumível não se equipa: os dois botões do F8 dão 5 unidades e, se couber, ligam a um atalho livre.
      if (!cabeNaMochila(host.progress, id, 5)) return 'A mochila está cheia.';
      guardarNaMochila(host.progress, id, 5);
      const { atalhos } = host.progress;
      const livre = atalhos.indexOf(null);
      if (livre >= 0 && !atalhos.includes(id)) atalhos[livre] = id;
      host.playSound('item');
      return '+5 na mochila (atalho F' + (atalhos.indexOf(id) + 1) + ').';
    }
    if (equipNow) {
      const previous = host.progress.equipamento[item.tipo];
      if (previous !== id) {
        const owned = bag.indexOf(id);
        const slot = owned >= 0 ? owned : bag.indexOf(null);
        if (slot >= 0) bag[slot] = previous ?? null;
        host.progress.equipamento[item.tipo] = id;
      }
      if (item.disparo) {
        const compatible = host.ammoIds.filter(ammo => host.ammunition[ammo as AmmoId].family === item.disparo?.family);
        for (const ammo of compatible) host.progress.municao[ammo as AmmoId] = Math.max(host.progress.municao[ammo as AmmoId] ?? 0, 30);
        host.progress.municaoAtiva = host.getSelectedAmmo();
      }
      host.playSound('item');
      return item.disparo ? 'Equipado. Munições compatíveis carregadas.' : 'Equipado.';
    }
    const slot = bag.indexOf(null);
    if (slot < 0) return 'A mochila está cheia.';
    bag[slot] = id;
    host.playSound('item');
    return 'Adicionado à mochila.';
  }

  devAmmo(id: string): string {
    const { host } = this;
    if (!host.getPlaying() || !host.getDevMode() || host.getTransitioning() || !host.isAmmo(id)) return '';
    const current = host.progress.municao[id as AmmoId] ?? 0;
    const added = Math.min(30, host.ammoLimit - current);
    host.progress.municao[id as AmmoId] = current + added;
    if (host.getRangedWeapon()?.family === host.ammunition[id as AmmoId].family) {
      host.progress.municaoAtiva = id as AmmoId;
    }
    if (added === 0) return 'A munição já está no limite.';
    host.playSound('item');
    return `+${added} munições no estoque de teste.`;
  }

  restoreHero(): void {
    const { host } = this;
    if (!host.getDevMode()) return;
    host.progress.vida = vidaMax(host.progress);
    host.progress.mana = manaMax(host.progress);
  }

  /** F8 "Subir nível": +1 nível (3 pontos livres, vida e mana cheias). Só no modo dev. */
  subirNivel(): string {
    const { host } = this;
    if (!host.getDevMode()) return 'Só no modo dev.';
    subirNivel(host.progress);
    host.progress.xp = 0;
    return `Nível ${host.progress.nivel}: ${host.progress.pontos} pontos livres.`;
  }

  toggleFlight(): boolean {
    const { host } = this;
    if (!host.getDevMode() || host.getTransitioning()) return false;
    if (host.getFlying() && !host.isLandingTile(host.getPosition())) {
      const landing = this.findLandingTile(host.getPosition());
      if (!landing) return true;
      host.gridEngine.setPosition(hero, landing);
    }
    host.setFlying(!host.getFlying());
    if (!host.getFlying() && host.progress.mapa === 'cidade') host.atmosphere.footstep(host.scene, host.getPosition());
    host.setWalkingOnDirt(false);
    host.walks.get(hero)?.reset();
    host.selectTarget();
    host.gridEngine.stopMovement(hero);
    host.heroMovement.finishDodge();
    host.player.setTint(host.getFlying() ? 0xc3f6ff : 0xffffff);
    host.gridEngine.setOffsetY(hero, host.getFlying() ? -17 : 1);
    return host.getFlying();
  }

  private findLandingTile(position: Tile): Tile | undefined {
    const { host } = this;
    let nearest: Tile | undefined;
    let bestDistance = Infinity;
    for (let y = 0; y < host.getBoard().height; y++) {
      for (let x = 0; x < host.getBoard().width; x++) {
        const tile: Tile = { x, y };
        const gap = distance(position, tile);
        if (gap >= bestDistance || !host.isLandingTile(tile)) continue;
        nearest = tile;
        bestDistance = gap;
      }
    }
    return nearest;
  }
}
