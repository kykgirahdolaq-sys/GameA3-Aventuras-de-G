import { describe, expect, it, vi } from 'vitest';
import { maps } from '../config/world';
import { newProgress } from './progress';
import { SceneTravel, type SceneTravelHost } from './SceneTravel';

function fixture(flags: { playing?: boolean; dev?: boolean } = {}) {
  const progress = newProgress();
  const state = { transitioning: false, playing: flags.playing ?? true, dev: flags.dev ?? false };
  const order: string[] = [];
  const store = vi.fn(() => { order.push('store'); });
  const restart = vi.fn(() => { order.push('restart'); });
  const host: SceneTravelHost = {
    progress: () => progress,
    playing: () => state.playing,
    devMode: () => state.dev,
    muted: () => true,
    position: () => ({ x: 4, y: 5 }),
    transitioning: () => state.transitioning,
    setTransitioning: value => { state.transitioning = value; },
    store,
    clearEnemies: () => { order.push('clear'); },
    stopUI: () => { order.push('stopUI'); },
    restart
  };
  return { travel: new SceneTravel(host), progress, state, store, restart, order };
}

describe('SceneTravel', () => {
  it('salva a posição atual do herói', () => {
    const f = fixture();
    f.travel.save();
    expect(f.progress.posicao).toEqual({ x: 4, y: 5 });
    expect(f.store).toHaveBeenCalledWith(f.progress);
  });

  it('não salva em dev, em transição nem fora do jogo', () => {
    for (const f of [fixture({ dev: true }), fixture({ playing: false }), (() => { const x = fixture(); x.state.transitioning = true; return x; })()]) {
      f.travel.save();
      expect(f.store).not.toHaveBeenCalled();
    }
  });

  it('viaja: marca região descoberta, salva e reinicia a cena', () => {
    const f = fixture();
    f.travel.travel('ruinas', { x: 1, y: 2 });
    expect(f.progress.mapa).toBe('ruinas');
    expect(f.progress.posicao).toEqual({ x: 1, y: 2 });
    expect(f.progress.descobertos).toContain('ruinas');
    expect(f.order).toEqual(['store', 'clear', 'stopUI', 'restart']);
    expect(f.restart).toHaveBeenCalledWith({
      progress: f.progress, messages: [`Região descoberta: ${maps.ruinas}. Veja em M.`], muted: true, dev: false });
  });

  it('região já conhecida só mostra o nome e dev não grava no disco', () => {
    const f = fixture({ dev: true });
    f.progress.descobertos.push('ruinas');
    const before = f.progress.descobertos.length;
    f.travel.travel('ruinas');
    expect(f.progress.descobertos).toHaveLength(before);
    expect(f.progress.posicao).toBeNull();
    expect(f.store).not.toHaveBeenCalled();
    expect(f.restart).toHaveBeenCalledWith(expect.objectContaining({ messages: [maps.ruinas], dev: true }));
  });

  it('sinaliza o letreiro toda vez que o herói volta de uma arena à Vila', () => {
    for (const mapa of ['ruinas', 'cume', 'sonho'] as const) {
      const f = fixture();
      f.progress.mapa = mapa;
      f.travel.travel('cidade');
      expect(f.restart).toHaveBeenCalledWith(expect.objectContaining({
        retornoPortal: true, messages: [maps.cidade]
      }));
    }
  });

  it('ignora nova troca enquanto uma está em andamento', () => {
    const f = fixture();
    f.travel.changeScene(undefined, []);
    f.travel.changeScene(undefined, []);
    expect(f.restart).toHaveBeenCalledTimes(1);
    expect(f.state.transitioning).toBe(true);
  });
});
