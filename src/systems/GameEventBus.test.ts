import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Events: {
      EventEmitter: class {
        private listeners = new Map<string, Set<(...args: unknown[]) => void>>();
        on(event: string, listener: (...args: unknown[]) => void): void {
          const listeners = this.listeners.get(event) ?? new Set();
          listeners.add(listener);
          this.listeners.set(event, listeners);
        }
        off(event: string, listener: (...args: unknown[]) => void): void { this.listeners.get(event)?.delete(listener); }
        emit(event: string, ...args: unknown[]): boolean {
          const listeners = [...(this.listeners.get(event) ?? [])];
          listeners.forEach(listener => listener(...args));
          return listeners.length > 0;
        }
      }
    }
  }
}));
import { GameEventBus } from './GameEventBus';

describe('GameEventBus', () => {
  it('emite payload tipado para listeners e remove o listener solicitado', () => {
    const bus = new GameEventBus();
    const listener = vi.fn();
    bus.on('trade:request', listener);

    bus.emit('trade:request', { shop: 'ferreiro' });
    expect(listener).toHaveBeenCalledOnce();
    expect(listener).toHaveBeenCalledWith({ shop: 'ferreiro' });

    bus.off('trade:request', listener);
    bus.emit('trade:request', { shop: 'mercador' });
    expect(listener).toHaveBeenCalledOnce();
  });
});
