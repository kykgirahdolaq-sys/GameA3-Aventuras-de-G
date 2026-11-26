import { afterEach, describe, expect, it, vi } from 'vitest';
import { arenaDesbloqueada, migrarArenas, proximaArena, registrarVitoria } from './arenaProgress';
import { loadProgress, newProgress, saveKey } from './progress';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); }
});
afterEach(() => storage.clear());

const carregar = (save: object) => {
  storage.set(saveKey, JSON.stringify({ version: 1, ...save }));
  return loadProgress()!;
};

describe('desbloqueio em ordem', () => {
  it('só a Cripta está aberta num jogo novo', () => {
    const p = newProgress();
    expect(arenaDesbloqueada(p, 'cripta')).toBe(true);
    expect(arenaDesbloqueada(p, 'pico')).toBe(false);
    expect(arenaDesbloqueada(p, 'covil')).toBe(false);
  });

  it('vencer uma arena abre a próxima, uma por vez', () => {
    const p = newProgress();
    expect(registrarVitoria(p, 'cripta')).toBe(true);
    expect(arenaDesbloqueada(p, 'pico')).toBe(true);
    expect(arenaDesbloqueada(p, 'covil')).toBe(false);
    expect(proximaArena('cripta')).toBe('pico');
    expect(proximaArena('covil')).toBeUndefined();
  });

  it('registrarVitoria não duplica e escreve o espelho legado', () => {
    const p = newProgress();
    registrarVitoria(p, 'pico');
    expect(registrarVitoria(p, 'pico')).toBe(false);
    expect(p.arenasVencidas).toEqual(['pico']);
    expect(p.dragaoDerrotado).toBe(true);
    expect(p.velakDerrotado).toBe(false);
    registrarVitoria(p, 'covil');
    expect(p.velakDerrotado).toBe(true);
  });
});

describe('migração de saves antigos', () => {
  it('save novo: nenhuma arena vencida', () => {
    const p = carregar({ mapa: 'cidade' });
    expect(p.arenasVencidas).toEqual([]);
    expect(p.layoutVila).toBe(2);
  });

  it('matou Varkhaz: Cripta e Pico vencidas, Covil aberto', () => {
    const p = carregar({ mapa: 'cume', dragaoDerrotado: true, descobertos: ['cidade', 'ruinas', 'cume'] });
    expect(p.arenasVencidas).toEqual(['cripta', 'pico']);
    expect(p.dragaoDerrotado).toBe(true);
    expect(arenaDesbloqueada(p, 'covil')).toBe(true);
    expect(p.mapa).toBe('cidade');
    expect(p.posicao).toBeNull();
  });

  it('matou os dois: três arenas vencidas e espelho mantido', () => {
    const p = carregar({ mapa: 'sonho', dragaoDerrotado: true, velakDerrotado: true, sonhoPendente: true });
    expect(p.arenasVencidas).toEqual(['cripta', 'pico', 'covil']);
    expect(p.velakDerrotado).toBe(true);
    expect(p.sonhoPendente).toBe(false);
    expect(p.mochila).toContain('adaga-sonho');
  });

  it('chegou ao cume sem vencer: Cripta vencida, Pico não', () => {
    const p = carregar({ mapa: 'ruinas', descobertos: ['cidade', 'ruinas', 'cume'] });
    expect(p.arenasVencidas).toEqual(['cripta']);
    expect(p.dragaoDerrotado).toBe(false);
  });

  it('layoutVila diferente de 2 zera a posição na vila; igual a 2 mantém', () => {
    expect(carregar({ mapa: 'cidade', posicao: { x: 5, y: 5 } }).posicao).toBeNull();
    expect(carregar({ mapa: 'cidade', layoutVila: 2, posicao: { x: 5, y: 5 } }).posicao).toEqual({ x: 5, y: 5 });
  });

  it('migrarArenas ignora ids inválidos', () => {
    const p = newProgress();
    migrarArenas({ arenasVencidas: ['pico', 'xyz', 7] }, p);
    expect(p.arenasVencidas).toEqual(['cripta', 'pico']);
  });
});

describe('itensDaPraca', () => {
  it('12 portais: aberta, trancadas e em breve; vencida depois da vitória', async () => {
    const { itensDaPraca } = await import('./arenaProgress');
    const p = newProgress();
    let itens = itensDaPraca(p);
    expect(itens).toHaveLength(12);
    expect(itens.slice(0, 4).map(i => i.estado)).toEqual(['aberta', 'trancada', 'trancada', 'embreve']);
    registrarVitoria(p, 'cripta');
    itens = itensDaPraca(p);
    expect(itens.slice(0, 3).map(i => i.estado)).toEqual(['vencida', 'aberta', 'trancada']);
  });
});

describe('A.4: três arenas em ordem, Cripta e itens pendentes', () => {
  it('desbloqueio em ordem: cripta → pico → covil, sem pular', async () => {
    const { aplicarRecompensa } = await import('./ArenaRun');
    const { arenaPorId } = await import('../config/arenas');
    const p = newProgress();
    expect([arenaDesbloqueada(p, 'cripta'), arenaDesbloqueada(p, 'pico'), arenaDesbloqueada(p, 'covil')]).toEqual([true, false, false]);
    aplicarRecompensa(p, arenaPorId('cripta'));
    expect([arenaDesbloqueada(p, 'pico'), arenaDesbloqueada(p, 'covil')]).toEqual([true, false]);
    aplicarRecompensa(p, arenaPorId('pico'));
    expect(arenaDesbloqueada(p, 'covil')).toBe(true);
    aplicarRecompensa(p, arenaPorId('covil'));
    expect(p.arenasVencidas).toEqual(['cripta', 'pico', 'covil']);
  });

  it('Cripta: alabarda só na primeira vitória; repetir dá só xp e ouro', async () => {
    const { aplicarRecompensa } = await import('./ArenaRun');
    const { arenaPorId } = await import('../config/arenas');
    const p = newProgress();
    const primeira = aplicarRecompensa(p, arenaPorId('cripta'));
    expect(primeira.primeiraVez).toBe(true);
    expect(p.mochila).toContain('alabarda');
    p.mochila = p.mochila.map(() => null);
    const ouro = p.ouro;
    const repetida = aplicarRecompensa(p, arenaPorId('cripta'));
    expect(repetida.primeiraVez).toBe(false);
    expect(p.ouro).toBe(ouro + 80);
    expect(p.mochila.every(item => item === null)).toBe(true);
  });

  it('migração: *Pendente true vai para a mochila e o campo zera', () => {
    const p = carregar({ mapa: 'cidade', dragaoDerrotado: true, velakDerrotado: true, brasaPendente: true, fogoPendente: true, sonhoPendente: true });
    expect(p.mochila).toEqual(expect.arrayContaining(['brasa', 'espada-fogo-dourado', 'adaga-sonho']));
    expect([p.brasaPendente, p.fogoPendente, p.sonhoPendente]).toEqual([false, false, false]);
  });

  it('migração com mochila cheia: o que não couber continua pendente para cair na vila', async () => {
    const { resgatarPendentes } = await import('./arenaProgress');
    const p = newProgress();
    p.mochila = p.mochila.map(() => 'pocao');
    p.mochila[0] = null;
    p.brasaPendente = true;
    p.fogoPendente = true;
    expect(resgatarPendentes(p)).toEqual(['espada-fogo-dourado']);
    expect(p.mochila[0]).toBe('brasa');
    expect(p.brasaPendente).toBe(false);
    expect(p.fogoPendente).toBe(true);
  });
});
