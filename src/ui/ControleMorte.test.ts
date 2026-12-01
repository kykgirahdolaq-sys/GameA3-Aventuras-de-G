import { describe, expect, it, vi } from 'vitest';
import { ControleMorte } from './ControleMorte';

describe('ControleMorte', () => {
  it('toca a música e anima uma vez por morte', () => {
    const tocar = vi.fn();
    const c = new ControleMorte(tocar, () => false);
    expect(c.iniciar()).toBe(true);
    expect(c.iniciar()).toBe(false);
    expect(tocar).toHaveBeenCalledTimes(1);
    c.encerrar();
    expect(c.iniciar()).toBe(true);
    expect(tocar).toHaveBeenCalledTimes(2);
  });
  it('mudo não toca, mas ainda anima', () => {
    const tocar = vi.fn();
    const c = new ControleMorte(tocar, () => true);
    expect(c.iniciar()).toBe(true);
    expect(tocar).not.toHaveBeenCalled();
  });
  it('áudio bloqueado não gera erro', () => {
    const c = new ControleMorte(() => { throw new Error('NotAllowedError'); }, () => false);
    expect(() => c.iniciar()).not.toThrow();
  });
});
