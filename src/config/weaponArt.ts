import { ehArmaDeChefe } from './arenas';
import { Direction } from 'grid-engine';
import dados from './armas-visuais.json';
import { garethSkin } from './gareth';
import { espadaForjavel } from './forja';

export type WeaponArtId = keyof typeof dados.armas;
export const weaponArt = dados.armas;
export const localHeroSkin = garethSkin;

const rows: Partial<Record<Direction, number>> = {
  [Direction.DOWN]: 0, [Direction.LEFT]: 1, [Direction.RIGHT]: 2, [Direction.UP]: 3
};

export function directionRow(direction: Direction): number {
  return rows[direction] ?? 0;
}

export function visualWeapon(id?: string): WeaponArtId | undefined {
  if (ehArmaDeChefe(id)) return 'espada';
  if (id === espadaForjavel) return 'espada';
  return id && Object.hasOwn(weaponArt, id) ? id as WeaponArtId : undefined;
}

export function attackBodyFrame(id: WeaponArtId, direction: Direction, phase: number): number {
  // As espadas novas reaproveitam o corpo de ataque da Espada de ferro.
  const body = dados.ordem.includes(id) ? id : 'espada';
  return dados.ordem.indexOf(body) * 16 + directionRow(direction) * 4 + phase;
}

export function weaponPose(id: WeaponArtId, direction: Direction, frame: number) {
  return weaponArt[id].poses[directionRow(direction)][frame];
}

export function shieldPose(direction: Direction) {
  const [x, y, behind] = dados.escudo[directionRow(direction)];
  return { x: Number(x), y: Number(y), behind: Boolean(behind) };
}
