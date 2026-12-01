import { describe, expect, it, vi } from 'vitest';
import { Direction } from 'grid-engine';
import { Monster } from '../entities/Monster';
import type { Tile } from './progress';
import { EnemyCombat, type EnemyCombatHost } from './EnemyCombat';

function makeSprite() {
  return { active: true } as any;
}

function fixture(species: 'rato' | 'troll-chefe' = 'rato') {
  let player: Tile = { x: 3, y: 2 };
  let transitioning = false;
  let present = true;
  let moving = false;
  const blocked = new Set<string>();
  const calls: Array<[string, ...unknown[]]> = [];
  const warnings: Array<{ tile: Tile; destroy: ReturnType<typeof vi.fn> }> = [];
  const timers: Array<{ delay: number; callback: () => void; removed: boolean }> = [];
  const monster = new Monster('rato-1', species, makeSprite(), { x: 2, y: 2 });
  let tile: Tile = { x: 2, y: 2 };
  const host: EnemyCombatHost = {
    playerTile: () => player,
    tileOf: () => tile,
    isMoving: () => moving,
    isBlocked: target => blocked.has(`${target.x},${target.y}`) || distance(tile, target) === 0,
    findPath: (_from, to, maxPathLength) => ({
      path: distance(tile, to) <= maxPathLength ? [to] : [],
      steps: distance(tile, to)
    }),
    moveTo: (_monster, target, max) => calls.push(['moveTo', target, max]),
    move: (_monster, direction) => calls.push(['move', direction]),
    turnTowards: (_monster, direction) => calls.push(['turn', direction]),
    pose: (_monster, name, duration) => calls.push(['pose', name, duration]),
    habilidade: (_monster, origem, alvo) => calls.push(['habilidade', origem, alvo]),
    hurtPlayer: amount => calls.push(['hurt', amount]),
    playCombat: cue => calls.push(['sound', cue]),
    hasMonster: () => present,
    transitioning: () => transitioning,
    warning: target => {
      const warning = { tile: target, destroy: vi.fn() };
      warnings.push(warning);
      return warning;
    },
    schedule: (delay, callback) => {
      const timer = { delay, callback, removed: false };
      timers.push(timer);
      return { remove: () => { timer.removed = true; } };
    },
    randomDirection: () => Direction.LEFT,
    randomWanderDelay: () => 1700
  };
  return {
    combat: new EnemyCombat(host), monster, calls, warnings, timers, blocked,
    setPlayer: (value: Tile) => { player = value; },
    setTile: (value: Tile) => { tile = value; },
    setMoving: (value: boolean) => { moving = value; },
    setPresent: (value: boolean) => { present = value; },
    setTransitioning: (value: boolean) => { transitioning = value; }
  };
}

const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

describe('EnemyCombat', () => {
  it('persegue o tile livre mais próximo dentro do alcance de visão', () => {
    const f = fixture();
    f.blocked.add('3,1');
    f.combat.update([f.monster], { x: 5, y: 2 }, 0);
    expect(f.calls).toContainEqual(['moveTo', { x: 4, y: 2 }, 9]);
    expect(f.monster.nextAction).toBe(500);
  });

  it('não move durante passo nem repete decisão antes do próximo ciclo', () => {
    const f = fixture();
    f.setMoving(true);
    f.combat.update([f.monster], { x: 5, y: 2 }, 0);
    expect(f.calls).toEqual([]);
    f.setMoving(false);
    f.monster.nextAction = 1000;
    f.combat.update([f.monster], { x: 5, y: 2 }, 999);
    expect(f.calls).toEqual([]);
  });

  it('retorna ao ponto de surgimento ou vagueia quando está fora de alcance', () => {
    const f = fixture();
    f.setTile({ x: 9, y: 2 });
    f.combat.update([f.monster], { x: 20, y: 2 }, 0);
    expect(f.calls[0]).toEqual(['moveTo', { x: 2, y: 2 }, 24]);
    f.setTile({ x: 3, y: 2 });
    f.monster.nextAction = 0;
    f.combat.update([f.monster], { x: 20, y: 2 }, 2000);
    expect(f.calls.at(-1)).toEqual(['move', Direction.LEFT]);
    expect(f.monster.nextAction).toBe(3700);
  });

  it('avisa, espera 285 ms e acerta apenas se o jogador continuar no tile marcado', () => {
    const f = fixture();
    f.setTile({ x: 2, y: 2 });
    f.combat.update([f.monster], { x: 3, y: 2 }, 100);
    expect(f.monster.nextAttack).toBe(2400);
    expect(f.warnings[0].tile).toEqual({ x: 3, y: 2 });
    expect(f.timers[0].delay).toBe(285);
    expect(f.calls).toContainEqual(['sound', 'aviso-inimigo']);
    f.timers[0].callback();
    expect(f.calls).toContainEqual(['pose', 'slash-right', 360]);
    expect(f.calls).toContainEqual(['hurt', f.monster.stats.damage]);
    expect(f.warnings[0].destroy).toHaveBeenCalledOnce();
  });

  it('Grakkar alterna ataque e habilidade física com aviso suficiente', () => {
    const f = fixture('troll-chefe');
    f.combat.update([f.monster], { x: 3, y: 2 }, 0);
    expect(f.timers[0].delay).toBe(400);
    f.timers[0].callback();
    expect(f.calls).not.toContainEqual(['habilidade', { x: 2, y: 2 }, { x: 3, y: 2 }]);
    f.combat.update([f.monster], { x: 3, y: 2 }, 1200);
    expect(f.timers[1].delay).toBe(450);
    f.timers[1].callback();
    expect(f.calls).toContainEqual(['habilidade', { x: 2, y: 2 }, { x: 3, y: 2 }]);
    expect(f.calls).toContainEqual(['sound', 'ataque-grakkar']);
  });

  it('não acerta após esquiva, morte do inimigo ou transição de mapa', () => {
    const dodged = fixture();
    dodged.combat.update([dodged.monster], { x: 3, y: 2 }, 0);
    dodged.setPlayer({ x: 3, y: 3 });
    dodged.timers[0].callback();
    expect(dodged.calls.some(([kind]) => kind === 'hurt')).toBe(false);

    const dead = fixture();
    dead.combat.update([dead.monster], { x: 3, y: 2 }, 0);
    dead.setPresent(false);
    dead.timers[0].callback();
    expect(dead.calls.some(([kind]) => kind === 'hurt')).toBe(false);

    const changingMap = fixture();
    changingMap.combat.update([changingMap.monster], { x: 3, y: 2 }, 0);
    changingMap.setTransitioning(true);
    changingMap.timers[0].callback();
    expect(changingMap.calls.some(([kind]) => kind === 'hurt')).toBe(false);
  });

  it('limpa aviso e timer pendentes no teardown', () => {
    const f = fixture();
    f.combat.update([f.monster], { x: 3, y: 2 }, 0);
    f.combat.clear();
    expect(f.timers[0].removed).toBe(true);
    expect(f.warnings[0].destroy).toHaveBeenCalledOnce();
    f.timers[0].callback();
    expect(f.calls.some(([kind]) => kind === 'hurt')).toBe(false);
  });

  it('ignora updates após transição ou teardown', () => {
    const f = fixture();
    f.setTransitioning(true);
    f.combat.update([f.monster], { x: 3, y: 2 }, 0);
    expect(f.calls).toEqual([]);
    f.setTransitioning(false);
    f.combat.clear();
    f.combat.update([f.monster], { x: 3, y: 2 }, 1);
    expect(f.calls).toEqual([]);
  });
});
