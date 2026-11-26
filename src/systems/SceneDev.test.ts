import { describe, expect, it, vi } from 'vitest';
import { getItem } from '../config/items';
import { ammoIds, ammoLimit, ammunition, isAmmo } from '../config/ranged';
import { newProgress } from './progress';
import { vidaMax } from './stats';
import { SceneDev, type SceneDevHost } from './SceneDev';

function fixture(flags: { dev?: boolean; playing?: boolean; transitioning?: boolean } = {}) {
  const progress = newProgress();
  const state = { dev: flags.dev ?? true, playing: flags.playing ?? true, transitioning: flags.transitioning ?? false, flying: false };
  const travel = vi.fn();
  const playSound = vi.fn();
  const setPosition = vi.fn();
  const select = vi.fn();
  const host = {
    get devMode() { return state.dev; }, get transitioning() { return state.transitioning; },
    get playing() { return state.playing; }, progress,
    travel, getItem, ammoIds, ammunition, isAmmo, ammoLimit,
    getRangedWeapon: () => getItem(progress.equipamento.arma ?? '')?.disparo,
    getSelectedAmmo: () => progress.municaoAtiva,
    playSound,
    getDevMode: () => state.dev, getPlaying: () => state.playing, getTransitioning: () => state.transitioning,
    getFlying: () => state.flying, setFlying: (value: boolean) => { state.flying = value; },
    getPosition: () => ({ x: 1, y: 1 }), getBoard: () => ({ width: 3, height: 3 }),
    isLandingTile: () => true, setWalkingOnDirt: vi.fn(),
    gridEngine: { setPosition, stopMovement: vi.fn(), setOffsetY: vi.fn(), getPosition: () => ({ x: 1, y: 1 }) },
    atmosphere: { footstep: vi.fn() }, walks: new Map(), selectTarget: select,
    heroMovement: { finishDodge: vi.fn() }, player: { setTint: vi.fn() }, scene: {},
  } as unknown as SceneDevHost;
  return { dev: new SceneDev(host), progress, state, travel, playSound, select };
}

describe('SceneDev', () => {
  it('viagem dev cura o herói e reabre os chefes nos mapas de chefe', () => {
    const f = fixture();
    f.progress.vida = 1;
    f.progress.dragaoDerrotado = true;
    f.dev.devTravel('cume');
    expect(f.progress.dragaoDerrotado).toBe(false);
    expect(f.progress.vida).toBe(vidaMax(f.progress));
    expect(f.travel).toHaveBeenCalledWith('cume', { x: 22, y: 15 });
    f.dev.devTravel('sonho');
    expect(f.travel).toHaveBeenLastCalledWith('sonho', { x: 21, y: 15 });
    f.dev.devTravel('cidade');
    expect(f.travel).toHaveBeenLastCalledWith('cidade', null);
  });

  it('destravar todas abre as arenas só no modo dev', async () => {
    const { arenaDesbloqueada } = await import('./arenaProgress');
    const off = fixture({ dev: false });
    expect(off.dev.destravarTodas()).toBe('Só no modo dev.');
    expect(off.progress.arenasVencidas).toEqual([]);
    const f = fixture();
    f.dev.destravarTodas();
    f.dev.destravarTodas();
    expect(f.progress.arenasVencidas).toEqual(['cripta', 'pico']);
    for (const id of ['cripta', 'pico', 'covil'] as const) expect(arenaDesbloqueada(f.progress, id)).toBe(true);
  });

  it('comandos dev não fazem nada fora do modo dev ou em transição', () => {
    const off = fixture({ dev: false });
    off.dev.devTravel('cume');
    expect(off.travel).not.toHaveBeenCalled();
    expect(off.dev.devItem('pocao', false)).toBe('');
    expect(off.dev.toggleFlight()).toBe(false);
    expect(fixture({ transitioning: true }).dev.devAmmo(ammoIds[0])).toBe('');
  });

  it('devItem põe na mochila e avisa quando ela está cheia', () => {
    const f = fixture();
    expect(f.dev.devItem('inexistente', false)).toBe('');
    expect(f.dev.devItem('lanca', false)).toBe('Adicionado à mochila.');
    expect(f.progress.mochila).toContain('lanca');
    f.progress.mochila.fill('x');
    expect(f.dev.devItem('lanca', false)).toBe('A mochila está cheia.');
  });

  it('devItem equipa a arma de disparo e carrega a munição compatível', () => {
    const f = fixture();
    expect(f.dev.devItem('arco', true)).toBe('Equipado. Munições compatíveis carregadas.');
    expect(f.progress.equipamento.arma).toBe('arco');
    expect(Object.values(f.progress.municao).some(n => (n ?? 0) >= 30)).toBe(true);
    expect(f.playSound).toHaveBeenCalledWith('item');
  });

  it('devAmmo soma até o limite e seleciona a munição compatível', () => {
    const f = fixture();
    const ammo = ammoIds[0];
    expect(f.dev.devAmmo(ammo)).toContain('+30');
    f.progress.municao[ammo] = ammoLimit;
    expect(f.dev.devAmmo(ammo)).toBe('A munição já está no limite.');
    expect(f.dev.devAmmo('lixo')).toBe('');
  });

  it('restoreHero e voo alternam o estado e limpam o alvo', () => {
    const f = fixture();
    f.progress.vida = 3;
    f.dev.restoreHero();
    expect(f.progress.vida).toBe(vidaMax(f.progress));
    expect(f.dev.toggleFlight()).toBe(true);
    expect(f.select).toHaveBeenCalled();
    expect(f.dev.toggleFlight()).toBe(false);
  });
});
