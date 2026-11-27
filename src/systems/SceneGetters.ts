import { chefePorEspecie, type BossId } from '../config/chefes';
import type { Monster } from '../entities/Monster';
import { getItem } from '../config/items';
import { dano, defesa } from './stats';
import { ammoIds, ammunition, type AmmoId } from '../config/ranged';
import type { Progress, Tile } from './progress';

const hero = 'player';

export interface BossStatus { id: BossId; life: number; total: number; phase: number }
/** Status genérico de chefe (plano 3.3); a barra passa a ler este tipo quando o BossEncounter existir. */
export interface BossStatusGeral {
  id: BossId; nome: string; titulo: string;
  life: number; total: number;
  phase: number; phases: number;
  marks: number[];
  cor: { barra: number; titulo: number };
}
export interface MinimapData { width: number; height: number; markers: { tile: Tile; color: number }[] }

export interface SceneGettersHost {
  progress(): Progress;
  tileOf(id: string): Tile;
  board(): { width: number; height: number };
  portals(): { tile: Tile }[];
  merchants(): Iterable<Tile>;
  monsters(): Iterable<Monster>;
  velak(): Monster | undefined;
  velakFight(): { active: boolean; displayLife: number; phaseTotal: number; phase: number } | undefined;
  dragon(): Monster | undefined;
  dragonFight(): { active: boolean; phase: number } | undefined;
  attackCooldown(): { remaining: number; progress: number };
  /** Status do BossEncounter (chefe de cérebro básico, que não tem luta própria). */
  bossGeral?(): BossStatusGeral | undefined;
}

/** Leituras derivadas do estado da cena (só leitura, sem efeito colateral). */
export class SceneGetters {
  constructor(private readonly host: SceneGettersHost) {}

  get position(): Tile { return this.host.tileOf(hero); }

  get damage(): number {
    return dano(this.host.progress());
  }

  get defense(): number {
    return defesa(this.host.progress());
  }

  get rangedWeapon() {
    const id = this.host.progress().equipamento.arma;
    return id ? getItem(id)?.disparo : undefined;
  }

  get selectedAmmo(): AmmoId | null {
    const weapon = this.rangedWeapon;
    if (!weapon) return null;
    const { municaoAtiva: selected, municao } = this.host.progress();
    if (selected && ammunition[selected].family === weapon.family) return selected;
    const compatible = ammoIds.filter(id => ammunition[id].family === weapon.family);
    return compatible.find(id => (municao[id] ?? 0) > 0) ?? compatible[0] ?? null;
  }

  get attackCooldown(): { remaining: number; progress: number } { return this.host.attackCooldown(); }

  isBoss(monster?: Monster): boolean {
    return !!monster && !!chefePorEspecie(monster.species);
  }

  /** Chefe que usa a IA comum de perseguição e golpe (`EnemyCombat`): os demais têm cérebro próprio. */
  usaIaBasica(monster: Monster): boolean {
    const chefe = chefePorEspecie(monster.species);
    return !chefe || chefe.cerebro === 'basico';
  }

  get minimap(): MinimapData {
    const { width, height } = this.host.board();
    const markers: MinimapData['markers'] = [];
    for (const { tile } of this.host.portals()) markers.push({ tile, color: 0xf7bc58 });
    for (const tile of this.host.merchants()) markers.push({ tile, color: 0x9be497 });
    for (const monster of this.host.monsters()) {
      markers.push({ tile: this.host.tileOf(monster.id), color: this.isBoss(monster) ? 0xff833d : 0xf05e54 });
    }
    markers.push({ tile: this.position, color: 0xfaf8e0 });
    return { width, height, markers };
  }

  get bossStatus(): BossStatus | undefined {
    const velak = this.host.velak();
    const velakFight = this.host.velakFight();
    if (velak && velakFight?.active) {
      // A barra de Velak é por fase: zera, enche de novo na troca e só a fase 4 vale a morte.
      return { id: 'velak', life: velakFight.displayLife, total: velakFight.phaseTotal, phase: velakFight.phase };
    }
    const dragon = this.host.dragon();
    const dragonFight = this.host.dragonFight();
    if (dragon && dragonFight?.active) {
      return { id: 'dragao', life: dragon.vida, total: dragon.stats.health, phase: dragonFight.phase };
    }
    const geral = this.host.bossGeral?.();
    return geral && { id: geral.id, life: geral.life, total: geral.total, phase: geral.phase };
  }
}
