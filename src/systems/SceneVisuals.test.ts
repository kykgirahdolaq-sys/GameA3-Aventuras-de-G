import { describe, expect, it, vi } from 'vitest';
import { Direction } from 'grid-engine';
import { SceneVisuals, type SceneVisualsHost } from './SceneVisuals';

function chain() {
  const obj: any = {};
  for (const name of ['setDepth', 'setStrokeStyle', 'setOrigin', 'setTint', 'setScrollFactor']) obj[name] = () => obj;
  obj.destroy = vi.fn();
  return obj;
}

function fixture(overrides: Record<string, unknown> = {}) {
  const sprites = new Map<string, any>();
  const performing = new Map<string, number>();
  const delayed: Array<() => void> = [];
  const rectangles: any[][] = [];
  const state = {
    board: { width: 10, height: 8 },
    portals: [{ tile: { x: 3, y: 3 } }],
    position: { x: 5, y: 5 },
    playTime: 100,
    lastBossPhase: 0,
    bossStatus: undefined as any,
    blocked: new Set<string>(),
    occupants: new Map<string, string[]>()
  };
  const key = (t: { x: number; y: number }) => `${t.x},${t.y}`;
  const scene = {
    add: {
      sprite: vi.fn(() => ({ texture: { key: 'cavaleiro' }, play: vi.fn(), setTintFill: vi.fn(), clearTint: vi.fn() })),
      rectangle: vi.fn((...args: any[]) => { rectangles.push(args); return chain(); }),
      bitmapText: vi.fn(() => chain()),
      graphics: vi.fn(() => chain())
    },
    anims: { exists: (k: string) => k === 'cavaleiro-ataque' },
    time: { delayedCall: (_ms: number, fn: () => void) => { delayed.push(fn); } },
    tweens: { add: vi.fn() }
  };
  // Estado vivo: o host lê por getters, então mudar `state` depois deve refletir no resultado.
  const host = {
    scene, sprites, performing,
    get board() { return state.board; },
    get portals() { return state.portals; },
    get position() { return state.position; },
    get playTime() { return state.playTime; },
    get bossStatus() { return state.bossStatus; },
    get lastBossPhase() { return state.lastBossPhase; },
    set lastBossPhase(value: number) { state.lastBossPhase = value; },
    velak: undefined,
    progress: { mapa: 'cidade' },
    gridEngine: {
      isTileBlocked: (t: any) => state.blocked.has(key(t)),
      getCharactersAt: (t: any) => state.occupants.get(key(t)) ?? []
    },
    ...overrides
  } as unknown as SceneVisualsHost;
  return { visuals: new SceneVisuals(host), state, sprites, performing, delayed, scene, rectangles, key };
}

describe('SceneVisuals', () => {
  it('isWalkable respeita limites do mapa e bloqueios', () => {
    const { visuals, state, key } = fixture();
    expect(visuals.isWalkable({ x: 0, y: 0 })).toBe(true);
    expect(visuals.isWalkable({ x: -1, y: 0 })).toBe(false);
    expect(visuals.isWalkable({ x: 10, y: 0 })).toBe(false);
    expect(visuals.isWalkable({ x: 0, y: 8 })).toBe(false);
    state.blocked.add(key({ x: 1, y: 1 }));
    expect(visuals.isWalkable({ x: 1, y: 1 })).toBe(false);
  });

  it('isLandingTile recusa portais e tiles ocupados por outro personagem', () => {
    const { visuals, state, key } = fixture();
    expect(visuals.isLandingTile({ x: 4, y: 4 })).toBe(true);
    expect(visuals.isLandingTile({ x: 3, y: 3 })).toBe(false);
    state.occupants.set(key({ x: 4, y: 4 }), ['player']);
    expect(visuals.isLandingTile({ x: 4, y: 4 })).toBe(true);
    state.occupants.set(key({ x: 4, y: 4 }), ['player', 'rato']);
    expect(visuals.isLandingTile({ x: 4, y: 4 })).toBe(false);
  });

  it('stepInDirection lê a posição viva do herói', () => {
    const { visuals, state } = fixture();
    expect(visuals.stepInDirection(Direction.UP)).toEqual({ x: 5, y: 4 });
    expect(visuals.stepInDirection(Direction.RIGHT)).toEqual({ x: 6, y: 5 });
    state.position = { x: 1, y: 1 };
    expect(visuals.stepInDirection(Direction.LEFT)).toEqual({ x: 0, y: 1 });
    expect(visuals.stepInDirection(Direction.DOWN)).toEqual({ x: 1, y: 2 });
  });

  it('actor cria o sprite e registra por id', () => {
    const { visuals, sprites, scene } = fixture();
    const sprite = visuals.actor('player', 'cavaleiro');
    expect(sprites.get('player')).toBe(sprite);
    expect(scene.add.sprite).toHaveBeenCalledOnce();
  });

  it('animate só toca animações que existem', () => {
    const { visuals, sprites } = fixture();
    const sprite = { texture: { key: 'cavaleiro' }, play: vi.fn() };
    sprites.set('player', sprite);
    visuals.animate('player', 'ataque');
    expect(sprite.play).toHaveBeenCalledWith('cavaleiro-ataque', true);
    visuals.animate('player', 'inexistente');
    visuals.animate('fantasma', 'ataque');
    expect(sprite.play).toHaveBeenCalledOnce();
  });

  it('pose marca performing até o fim e limpa o tint de dano', () => {
    const { visuals, sprites, performing, delayed } = fixture();
    const sprite = { texture: { key: 'x' }, play: vi.fn(), setTintFill: vi.fn(), clearTint: vi.fn() };
    sprites.set('rato', sprite);
    visuals.pose('rato', 'hurt', 200);
    expect(performing.get('rato')).toBe(300);
    expect(sprite.setTintFill).toHaveBeenCalled();
    delayed[0]();
    expect(performing.has('rato')).toBe(false);
    expect(sprite.clearTint).toHaveBeenCalled();
  });

  it('pose antiga não apaga uma pose mais nova do mesmo personagem', () => {
    const { visuals, sprites, performing, delayed, state } = fixture();
    sprites.set('rato', { texture: { key: 'x' }, play: vi.fn(), setTintFill: vi.fn(), clearTint: vi.fn() });
    visuals.pose('rato', 'hurt', 200);
    state.playTime = 150;
    visuals.pose('rato', 'hurt', 200);
    delayed[0]();
    expect(performing.get('rato')).toBe(350);
  });

  it('placeSign usa a largura do texto', () => {
    const { visuals, rectangles } = fixture();
    visuals.placeSign({ x: 2, y: 3 }, 'CRIPTA', 29);
    expect(rectangles[0].slice(0, 4)).toEqual([2 * 32 + 16, 3 * 32 + 29, 6 * 5 + 8, 13]);
  });

  it('updateBossVisuals só registra a fase (o véu é do BossCinematics)', () => {
    const { visuals, state, scene } = fixture();
    visuals.updateBossVisuals();
    expect(scene.tweens.add).not.toHaveBeenCalled();
    state.bossStatus = { id: 'dragao', life: 10, total: 10, phase: 1 };
    visuals.updateBossVisuals();
    expect(state.lastBossPhase).toBe(1);
    expect(scene.tweens.add).not.toHaveBeenCalled();
    visuals.updateBossVisuals();
    expect(state.lastBossPhase).toBe(1);
  });
});
