import { describe, expect, it } from 'vitest';
import { ArenaGate } from './ArenaGate';
import type { ArenaId } from '../config/arenas';

const gate = (vencidas: ArenaId[] = [], dev = false) =>
  new ArenaGate({ progress: () => ({ arenasVencidas: vencidas }), devMode: () => dev });

describe('ArenaGate', () => {
  it('a Cripta abre sempre; o Pico e o Covil trancam com mensagem do chefe anterior', () => {
    expect(gate().pode({ destination: 'ruinas' }).ok).toBe(true);
    expect(gate().pode({ destination: 'cume' })).toEqual({ ok: false, mensagem: 'Derrote GRAKKAR para abrir Pico das Cinzas.' });
    expect(gate(['cripta']).pode({ destination: 'sonho' }).mensagem).toBe('Derrote VARKHAZ para abrir Templo dos Sonhos.');
  });

  it('abre quando o chefe anterior caiu', () => {
    expect(gate(['cripta']).pode({ destination: 'cume' }).ok).toBe(true);
    expect(gate(['cripta', 'pico']).pode({ destination: 'sonho' }).ok).toBe(true);
  });

  it('modo dev abre tudo', () => {
    expect(gate([], true).pode({ destination: 'sonho' }).ok).toBe(true);
  });

  it('portal em breve (sem destino) nunca abre, nem no dev', () => {
    const r = gate([], true).pode({ ordem: 4 });
    expect(r.ok).toBe(false);
    expect(r.mensagem).toContain('Em breve');
  });

  it('destino que não é arena (vila) sempre passa', () => {
    expect(gate().pode({ destination: 'cidade' }).ok).toBe(true);
  });
});
