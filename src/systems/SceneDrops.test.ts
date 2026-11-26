import { describe, expect, it, vi } from 'vitest';
import type { Item } from '../config/items';
import { SceneDrops, type SceneDropsHost } from './SceneDrops';

function chain() {
  const handlers: Record<string, (...args: any[]) => void> = {};
  const obj: any = {
    destroyed: false,
    setStrokeStyle: () => obj, setAlpha: () => obj, setSize: () => obj, setDepth: () => obj,
    setPosition: () => obj, play: () => obj, addAt: () => obj, once: () => obj,
    setInteractive: () => obj,
    on: (event: string, fn: (...args: any[]) => void) => { handlers[event] = fn; return obj; },
    off: (event: string) => { delete handlers[event]; return obj; },
    destroy: () => { obj.destroyed = true; },
    handlers
  };
  return obj;
}

function fixture() {
  const containers: any[] = [];
  const stop = vi.fn();
  const pickup = vi.fn<SceneDropsHost['pickup']>();
  const host = {
    add: {
      rectangle: () => chain(), image: () => chain(), sprite: () => chain(),
      container: () => { const c = chain(); containers.push(c); return c; }
    },
    tweens: { add: () => ({ stop }) },
    tileSize: 32,
    showItemIcon: (image: any) => image,
    pickup
  } as unknown as SceneDropsHost;
  return { drops: new SceneDrops(host), containers, pickup, stop };
}

const potion = { id: 'pocao', tipo: 'consumivel', cor: 1, icone: 0 } as unknown as Item;
const sword = { id: 'espada', tipo: 'arma', cor: 1, icone: 1 } as unknown as Item;
const click = (container: any) => container.handlers.pointerdown({ leftButtonDown: () => true });

describe('SceneDrops', () => {
  it('registra o drop e só remove o marcador quando a coleta é aceita', () => {
    const { drops, containers, pickup } = fixture();
    drops.drop(potion, { x: 2, y: 3 });
    expect(drops.size).toBe(1);
    click(containers[0]);
    expect(pickup).toHaveBeenCalledWith('pocao', { x: 2, y: 3 }, expect.any(Function));
    expect(drops.size).toBe(1); // mochila cheia: nada mudou
    expect(containers[0].destroyed).toBe(false);
    pickup.mock.calls[0][2]();
    expect(drops.size).toBe(0);
    expect(containers[0].destroyed).toBe(true);
  });

  it('ignora clique que não seja do botão esquerdo', () => {
    const { drops, containers, pickup } = fixture();
    drops.drop(potion, { x: 0, y: 0 });
    containers[0].handlers.pointerdown({ leftButtonDown: () => false });
    expect(pickup).not.toHaveBeenCalled();
  });

  it('clear destrói todos os marcadores, para o brilho de armas e libera o clique', () => {
    const { drops, containers, stop } = fixture();
    drops.drop(potion, { x: 0, y: 0 });
    drops.drop(sword, { x: 1, y: 1 });
    drops.clear();
    expect(drops.size).toBe(0);
    expect(containers.every(c => c.destroyed && !c.handlers.pointerdown)).toBe(true);
    expect(stop).toHaveBeenCalled();
    drops.clear();
  });

  it('coleta de um drop já limpo é ignorada', () => {
    const { drops, containers, pickup } = fixture();
    drops.drop(potion, { x: 0, y: 0 });
    const handler = containers[0].handlers.pointerdown;
    drops.clear();
    handler({ leftButtonDown: () => true });
    expect(pickup).not.toHaveBeenCalled();
  });
});
