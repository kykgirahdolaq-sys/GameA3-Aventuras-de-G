import { describe, expect, it } from 'vitest';
import type { Monster } from '../entities/Monster';
import { newProgress, type Tile } from './progress';
import { SceneGetters, type SceneGettersHost } from './SceneGetters';

const monster = (id: string, species: string, vida = 10) =>
  ({ id, species, vida, stats: { health: 100 } }) as unknown as Monster;

function build(overrides: Partial<SceneGettersHost> = {}) {
  const progress = newProgress();
  const tiles: Record<string, Tile> = { player: { x: 2, y: 3 }, m1: { x: 5, y: 5 }, d1: { x: 7, y: 7 } };
  const host: SceneGettersHost = {
    progress: () => progress,
    tileOf: id => tiles[id],
    board: () => ({ width: 20, height: 10 }),
    portals: () => [{ tile: { x: 0, y: 0 } }],
    merchants: () => [{ x: 1, y: 1 }],
    monsters: () => [monster('m1', 'rato'), monster('d1', 'dragao')],
    velak: () => undefined,
    velakFight: () => undefined,
    dragon: () => undefined,
    dragonFight: () => undefined,
    attackCooldown: () => ({ remaining: 0, progress: 1 }),
    ...overrides
  };
  return { progress, getters: new SceneGetters(host) };
}

describe('SceneGetters', () => {
  it('soma dano e defesa do equipamento e do nível', () => {
    const { progress, getters } = build();
    const base = getters.damage;
    progress.nivel = 3;
    expect(getters.damage).toBe(base + 6);
    expect(getters.defense).toBeGreaterThanOrEqual(0);
  });

  it('sem arma de disparo não há arma nem munição', () => {
    const { getters } = build();
    expect(getters.rangedWeapon).toBeUndefined();
    expect(getters.selectedAmmo).toBeNull();
  });

  it('identifica chefes e monta o minimapa com cores por tipo', () => {
    const { getters } = build();
    expect(getters.isBoss(monster('x', 'dragao'))).toBe(true);
    expect(getters.isBoss(monster('x', 'velak'))).toBe(true);
    expect(getters.isBoss(monster('x', 'rato'))).toBe(false);
    expect(getters.isBoss(undefined)).toBe(false);
    const map = getters.minimap;
    expect(map.width).toBe(20);
    expect(map.markers.map(entry => entry.color)).toEqual([0xf7bc58, 0x9be497, 0xf05e54, 0xff833d, 0xfaf8e0]);
    expect(map.markers.at(-1)?.tile).toEqual({ x: 2, y: 3 });
  });

  it('bossStatus prioriza Velak ativo, depois o dragão, senão nada', () => {
    expect(build().getters.bossStatus).toBeUndefined();
    const dragon = monster('d1', 'dragao', 40);
    const dragonOnly = build({ dragon: () => dragon, dragonFight: () => ({ active: true, phase: 2 }) });
    expect(dragonOnly.getters.bossStatus).toEqual({ id: 'dragao', life: 40, total: 100, phase: 2 });
    const both = build({
      dragon: () => dragon, dragonFight: () => ({ active: true, phase: 2 }),
      velak: () => monster('v', 'velak'),
      velakFight: () => ({ active: true, displayLife: 7, phaseTotal: 9, phase: 3 })
    });
    expect(both.getters.bossStatus).toEqual({ id: 'velak', life: 7, total: 9, phase: 3 });
    const inactive = build({ dragon: () => dragon, dragonFight: () => ({ active: false, phase: 1 }) });
    expect(inactive.getters.bossStatus).toBeUndefined();
  });
});
