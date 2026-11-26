import { describe, expect, it, vi } from 'vitest';
import type { Monster } from '../entities/Monster';
import type { Shop } from '../config/items';
import { SceneTarget, type SceneTargetHost } from './SceneTarget';

const monster = (name: string) => ({ sprite: { name }, stats: { name } }) as unknown as Monster;

function fixture(options: { shops?: Shop[]; tradable?: Shop[] } = {}) {
  const flags = { playing: true, flying: false, transitioning: false, ui: false };
  const rat = monster('Rato');
  const bat = monster('Morcego');
  let hitSprites: unknown[] = [];
  const say = vi.fn();
  const marker = vi.fn();
  const trade = vi.fn();
  const camera = { renderList: [rat.sprite, bat.sprite] };
  const host = {
    playing: () => flags.playing, flying: () => flags.flying,
    transitioning: () => flags.transitioning, uiBlocking: () => flags.ui,
    camera: () => camera, monsters: () => [rat, bat],
    hitTest: (_p: unknown, _s: unknown, _c: unknown, hits: unknown[]) => { hits.push(...hitSprites); },
    setMarkerVisible: marker,
    shops: () => options.shops ?? ['mercador', 'ferreiro'],
    canTrade: (shop: Shop) => (options.tradable ?? []).includes(shop),
    requestTrade: trade, say
  } as unknown as SceneTargetHost;
  const pointer = { worldX: 5, worldY: 6 } as never;
  return { target: new SceneTarget(host), flags, rat, bat, say, marker, trade, pointer,
    hit: (...sprites: unknown[]) => { hitSprites = sprites; } };
}

describe('SceneTarget', () => {
  it('seleciona e alterna o alvo clicado e mostra a marca', () => {
    const f = fixture();
    f.hit(f.rat.sprite);
    f.target.atPointer(f.pointer);
    expect(f.target.target).toBe(f.rat);
    expect(f.marker).toHaveBeenLastCalledWith(true);
    expect(f.say).toHaveBeenCalledWith('Alvo: Rato.');
    f.target.atPointer(f.pointer);
    expect(f.target.target).toBeUndefined();
    expect(f.marker).toHaveBeenLastCalledWith(false);
  });

  it('escolhe o sprite mais à frente e ignora clique sem monstro', () => {
    const f = fixture();
    f.hit(f.rat.sprite, f.bat.sprite);
    f.target.atPointer(f.pointer);
    expect(f.target.target).toBe(f.bat);
    f.target.select(undefined);
    f.hit();
    f.target.atPointer(f.pointer);
    expect(f.target.target).toBeUndefined();
  });

  it('não seleciona voando, em transição, sem jogo ou com a interface aberta', () => {
    for (const key of ['flying', 'transitioning', 'ui'] as const) {
      const f = fixture();
      f.flags[key] = true;
      f.hit(f.rat.sprite);
      f.target.atPointer(f.pointer);
      expect(f.target.target).toBeUndefined();
    }
    const f = fixture();
    f.flags.playing = false;
    f.hit(f.rat.sprite);
    f.target.atPointer(f.pointer);
    expect(f.target.target).toBeUndefined();
    expect(f.target.uiBlocksMovement()).toBe(false);
  });

  it('interage com o comerciante preferido ou o primeiro ao alcance', () => {
    const f = fixture({ tradable: ['ferreiro'] });
    f.target.interact();
    expect(f.trade).toHaveBeenCalledWith('ferreiro');
    f.target.interact('mercador');
    expect(f.trade).toHaveBeenCalledTimes(1);
    expect(f.say).toHaveBeenCalledWith('Fique ao lado de Alda ou de Bram para negociar.');
  });

  it('não interage em transição', () => {
    const f = fixture({ tradable: ['mercador'] });
    f.flags.transitioning = true;
    f.target.interact();
    expect(f.trade).not.toHaveBeenCalled();
    expect(f.say).not.toHaveBeenCalled();
  });
});
