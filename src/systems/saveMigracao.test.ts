import { layoutVilaAtual } from './arenaProgress';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { loadProgress, newProgress, saveKey, storeProgress } from './progress';

const fixture = (nome: string) => JSON.parse(readFileSync(new URL(`./fixtures/${nome}`, import.meta.url), 'utf8'));
const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); }
});
afterEach(() => storage.clear());
const carregar = (nome: string) => {
  storage.set(saveKey, JSON.stringify(fixture(nome)));
  return loadProgress()!;
};

describe('A.5: migração com saves reais antigos', () => {
  it('a chave e a versão do save não mudaram', () => {
    expect(saveKey).toBe('aventuras-de-g:1');
    storeProgress(newProgress());
    expect(JSON.parse(storage.get('aventuras-de-g:1')!).version).toBe(1);
  });

  it('(a) save antigo sem arenasVencidas ganha lista vazia e layout atual', () => {
    const bruto = fixture('save-v1-minimo.json');
    expect(bruto.arenasVencidas).toBeUndefined();
    const p = carregar('save-v1-minimo.json');
    expect(p.arenasVencidas).toEqual([]);
    expect(p.layoutVila).toBe(layoutVilaAtual);
    expect(p.mapa).toBe('cidade');
  });

  it.each([['ruinas'], ['cume'], ['sonho']])('(b) save dentro de %s volta à vila com posição nula', nome => {
    const p = carregar(`save-v1-dentro-${nome}.json`);
    expect(p.mapa).toBe('cidade');
    expect(p.posicao).toBeNull();
    expect(p.nivel).toBeGreaterThan(1);
  });

  it('(c) dragaoDerrotado: Cripta e Pico vencidas', () => {
    expect(carregar('save-v1-dentro-sonho.json').arenasVencidas).toEqual(['cripta', 'pico']);
  });

  it('(d) velakDerrotado: três vencidas, sem perder itens', () => {
    const p = carregar('save-v1-velak-derrotado.json');
    expect(p.arenasVencidas).toEqual(['cripta', 'pico', 'covil']);
    expect(p.mochila).toContain('adaga-sonho');
    expect(p.mochila).not.toContain('brasa');
  });

  it('(e) layoutVila antigo zera a posição na cidade', () => {
    const p = carregar('save-v1-velak-derrotado.json');
    expect(p.mapa).toBe('cidade');
    expect(p.posicao).toBeNull();
  });

  it('(f) save corrompido ou quase vazio carrega com padrões, sem lançar erro', () => {
    for (const nome of ['save-v1-corrompido.json', 'save-v1-minimo.json']) {
      const p = carregar(nome);
      expect(p).toMatchObject({ mapa: 'cidade', nivel: 1, xp: 0, arenasVencidas: [], municaoAtiva: null });
      expect(p.mochila).toHaveLength(20);
      expect(p.equipamento.arma ?? 'espada').toBe('espada');
      expect(p.vida).toBeGreaterThan(0);
    }
  });
});
