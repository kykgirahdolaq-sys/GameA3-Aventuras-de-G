import { describe, expect, it, vi } from 'vitest';
import type { Monster } from '../entities/Monster';
import { items, swordLoot, stock } from '../config/items';
import { newProgress } from './progress';
import { SceneCombat, type SceneCombatHost } from './SceneCombat';

function monster(id: string, species = 'rato', vida = 5) {
  const anims = { currentAnim: null, isPlaying: false, pause: vi.fn(), resume: vi.fn() };
  const sprite: any = { anims, active: true, clearTint: () => sprite, disableInteractive: () => sprite, destroy: vi.fn(), play: vi.fn() };
  return { id, species, vida, sprite, stats: { name: 'Rato', xp: 10, gold: 3, health: vida } } as unknown as Monster;
}

function fixture(target?: Monster) {
  const state = { target, playTime: 0 };
  const progress = newProgress();
  const monsters = new Map<string, Monster>();
  const calls = { shake: vi.fn(), select: vi.fn(), drop: vi.fn(), save: vi.fn(), playCombat: vi.fn() };
  const host = {
    progress,
    gridEngine: { getPosition: () => ({ x: 1, y: 1 }), removeCharacter: vi.fn() },
    sprites: new Map(), walks: new Map(), performing: new Map(), monsters,
    // Estado vivo: o módulo precisa ler o valor atual, não uma cópia do momento da criação.
    get target() { return state.target; },
    get playTime() { return state.playTime; },
    marker: { setVisible: vi.fn() },
    sceneAudio: { playCombat: calls.playCombat },
    hurtPlayer: vi.fn(),
    isBoss: (m: Monster) => m.species === 'dragao',
    selectTarget: (m?: Monster) => { state.target = m; calls.select(m); },
    startMusic: vi.fn(), getMusic: () => undefined, setMusic: vi.fn(),
    drop: calls.drop, say: vi.fn(), pose: vi.fn(), float: vi.fn(), hitSparks: vi.fn(),
    shakeCamera: calls.shake,
    tweens: { add: vi.fn() }, time: { delayedCall: vi.fn() },
    save: calls.save, items, visual: { cidade: { shake: 0.004 } }, swordLoot, stock
  } as unknown as SceneCombatHost;
  return { host, state, progress, monsters, calls, combat: new SceneCombat(host) };
}

describe('SceneCombat', () => {
  it('o boneco registra golpes letais sucessivos e continua selecionado', () => {
    const boneco = monster('treino', 'boneco-treino', 100);
    const { combat, host, calls, state, monsters } = fixture(boneco);
    monsters.set(boneco.id, boneco);
    for (const dano of [150, 200]) expect(combat.damageMonster(boneco, dano)).toBe(dano);
    expect(boneco.vida).toBe(100);
    expect(boneco.sprite.play).toHaveBeenCalledTimes(2);
    expect(boneco.sprite.play).toHaveBeenCalledWith('boneco-treino-impacto');
    expect(host.float).toHaveBeenCalledWith(boneco.sprite, '-200', 0xffdc94);
    expect(state.target).toBe(boneco);
    expect(monsters.get(boneco.id)).toBe(boneco);
    expect(host.progress.xp).toBe(0);
    expect(calls.drop).not.toHaveBeenCalled();
  });

  it('som crítico só toca quando há dano aplicado', () => {
    const { combat, calls, host } = fixture();
    const boss = monster('d1', 'dragao', 100);
    host.arena = { chefeInvulneravel: true, monstroMorreu: vi.fn(), chefeMorreu: vi.fn() };
    expect(combat.damageMonster(boss, 20, 'impacto-critico')).toBe(0);
    expect(calls.playCombat).not.toHaveBeenCalled();
    host.arena = undefined;
    expect(combat.damageMonster(boss, 20, 'impacto-critico')).toBe(20);
    expect(calls.playCombat).toHaveBeenCalledOnce();
    expect(calls.playCombat).toHaveBeenCalledWith('impacto-critico');
  });

  it('golpe forte treme a câmera pelo host e não quebra', () => {
    const { combat, calls, monsters } = fixture();
    const rat = monster('r1', 'rato', 100);
    monsters.set('r1', rat);
    expect(() => combat.damageMonster(rat, 12)).not.toThrow();
    expect(calls.shake).toHaveBeenCalledWith(90, 0.004);
    expect(rat.vida).toBe(88);
  });

  it('ao matar o alvo atual, limpa a seleção e concede XP/ouro', () => {
    const { combat, host, state, calls, monsters, progress } = fixture();
    const rat = monster('r1');
    monsters.set('r1', rat);
    state.target = rat;
    combat.damageMonster(rat, 99);
    expect(calls.select).toHaveBeenCalledWith(undefined);
    expect(host.target).toBeUndefined();
    expect(monsters.has('r1')).toBe(false);
    expect(progress.xp).toBe(10);
    expect(progress.ouro).toBeGreaterThanOrEqual(3);
    expect(calls.save).toHaveBeenCalled();
  });

  it('morte de monstro que não é o alvo mantém a seleção', () => {
    const { combat, calls, monsters, state } = fixture();
    const target = monster('t1', 'rato', 50);
    const other = monster('r2');
    monsters.set('r2', other);
    state.target = target;
    combat.damageMonster(other, 99);
    expect(calls.select).not.toHaveBeenCalled();
  });
});
