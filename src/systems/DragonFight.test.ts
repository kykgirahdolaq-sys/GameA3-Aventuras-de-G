import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { DragonFight } from './DragonFight';

describe('transição de Varkhaz', () => {
  it('limita o golpe ao limiar, recupera 30% uma vez e permite a derrota na segunda fase', () => {
    const dragon = { vida: 1250, stats: { health: 1250 } } as any;
    const graphics = { setDepth() { return this; } };
    const announce = vi.fn();
    const fight = new DragonFight({ scene: { add: { graphics: () => graphics } }, dragon, announce } as any);
    const dano = fight.limitDamage(2000);
    expect(dano).toBe(625);
    dragon.vida -= dano;
    fight.onDamage();
    expect(fight.phase).toBe(2);
    expect(dragon.vida).toBe(1000);
    fight.onDamage();
    expect(dragon.vida).toBe(1000);
    expect(announce).toHaveBeenCalledTimes(1);
    expect(fight.limitDamage(2000)).toBe(2000);
  });
  it('agenda o ataque inicial com intervalo de 1600 ms e aviso de 575 ms', () => {
    const dragon = { vida: 1250, stats: { health: 1250 }, sprite: {} } as any;
    const g: any = { setDepth() { return this; }, clear() { return this; }, fillStyle() { return this; }, fillRect() { return this; }, lineStyle() { return this; }, strokeRect() { return this; } };
    const fight = new DragonFight({ scene: { add: { graphics: () => g } }, dragon, playerTile: () => ({ x: 5, y: 5 }), bossTile: () => ({ x: 5, y: 4 }), moving: () => false, announce: vi.fn(), sound: vi.fn(), halt: vi.fn() } as any);
    fight.active = true;
    fight.update(1000);
    expect((fight as any).impactAt).toBe(1575);
    expect((fight as any).nextAttack).toBe(2600);
  });
});
