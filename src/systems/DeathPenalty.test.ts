import { afterEach, describe, expect, it, vi } from 'vitest';
import { consumiveis } from '../config/consumiveis';
import { items } from '../config/items';
import { ESPERA_MORTE_MS, MARCA_DA_QUEDA } from '../config/death';
import { aplicarPenalidadeMorte, MorteEmEspera, registrarMorte } from './DeathPenalty';
import { Consumables } from './Consumables';
import { loadProgress, newProgress, saveKey, storeProgress } from './progress';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); }
});
afterEach(() => storage.clear());

describe('penalidade de morte (2.4)', () => {
  it('perde 10% do XP do nível sem perder nível; XP 0 e começo do nível ficam em 0', () => {
    const p = newProgress(); p.nivel = 4; p.xp = 55;
    expect(aplicarPenalidadeMorte(p)).toMatchObject({ xpPerdido: 5 });
    expect(p.xp).toBe(50); expect(p.nivel).toBe(4);
    const q = newProgress(); q.xp = 9;
    expect(aplicarPenalidadeMorte(q).xpPerdido).toBe(0); expect(q.xp).toBe(9);
    const z = newProgress(); z.nivel = 3; z.xp = 0;
    expect(aplicarPenalidadeMorte(z).xpPerdido).toBe(0); expect(z.xp).toBe(0); expect(z.nivel).toBe(3);
  });

  it('perde 10% do ouro arredondando para baixo; ouro 0 não quebra', () => {
    const p = newProgress(); p.ouro = 129;
    expect(aplicarPenalidadeMorte(p).ouroPerdido).toBe(12); expect(p.ouro).toBe(117);
    const q = newProgress(); q.ouro = 0;
    expect(aplicarPenalidadeMorte(q).ouroPerdido).toBe(0); expect(q.ouro).toBe(0);
    const r = newProgress(); r.ouro = 9;
    expect(aplicarPenalidadeMorte(r).ouroPerdido).toBe(0);
  });

  it('liga a Marca da Queda uma vez só; morrer de novo não duplica', () => {
    const p = newProgress(); p.xp = 100; p.ouro = 100;
    expect(aplicarPenalidadeMorte(p).jaTinhaMarca).toBe(false);
    expect(aplicarPenalidadeMorte(p).jaTinhaMarca).toBe(true);
    expect(p.debuffs).toEqual([MARCA_DA_QUEDA]);
  });

  it('grava e carrega o debuff; reabrir não reaplica a mesma morte; save antigo sem o campo carrega vazio', () => {
    const p = newProgress(); p.nivel = 5; p.xp = 100; p.ouro = 200;
    registrarMorte(p, false); storeProgress(p);
    const a = loadProgress()!;
    expect(a).toMatchObject({ xp: 90, ouro: 180, debuffs: [MARCA_DA_QUEDA] });
    storeProgress(a);
    expect(loadProgress()).toMatchObject({ xp: 90, ouro: 180, debuffs: [MARCA_DA_QUEDA] });
    const antigo = JSON.parse(storage.get(saveKey)!); delete antigo.debuffs; antigo.debuffs = undefined;
    storage.set(saveKey, JSON.stringify(antigo));
    expect(loadProgress()?.debuffs).toEqual([]);
    storage.set(saveKey, JSON.stringify({ ...antigo, debuffs: ['x', MARCA_DA_QUEDA, MARCA_DA_QUEDA] }));
    expect(loadProgress()?.debuffs).toEqual([MARCA_DA_QUEDA]);
  });

  it('nenhuma poção ou consumível remove o debuff', () => {
    const p = newProgress(); p.debuffs.push(MARCA_DA_QUEDA);
    const c = new Consumables({ progress: p, now: () => 1_000_000, playing: () => true, say: () => {}, save: () => {}, poisonTick: () => {} });
    for (const item of Object.values(items).filter(i => i.tipo === 'consumivel')) {
      p.vida = 1; p.mana = 0; p.mochila[0] = item.id; p.quantidades[0] = 3;
      c.usar(item.id); c.curarVeneno();
      expect(p.debuffs).toEqual([MARCA_DA_QUEDA]);
    }
    expect(consumiveis.atalhos).toBeGreaterThan(0);
  });

  it('modo dev imortal: sem penalidade e sem debuff', () => {
    const p = newProgress(); p.xp = 100; p.ouro = 100;
    expect(registrarMorte(p, true)).toBeNull();
    expect(p).toMatchObject({ xp: 100, ouro: 100, debuffs: [] });
  });
});

describe('espera da morte até "Voltar à vila"', () => {
  function montar(escutando = true) {
    const log: string[] = [];
    let disparar: (() => void) | null = null;
    const cancelou = vi.fn();
    const m = new MorteEmEspera({
      emitirMorreu: () => { log.push('morreu'); return escutando; },
      bloquear: l => log.push(l ? 'bloqueia' : 'libera'),
      seguir: () => log.push('seguir'),
      agendar: (ms, fn) => { expect(ms).toBe(ESPERA_MORTE_MS); disparar = fn; return cancelou; }
    });
    return { m, log, cancelou, tempo: () => disparar?.() };
  }
  const dados = { xpPerdido: 1, ouroPerdido: 1, jaTinhaMarca: false };

  it('segura a volta até confirmar; confirmação dupla é ignorada', () => {
    const t = montar();
    t.m.iniciar(dados);
    expect(t.log).toEqual(['bloqueia', 'morreu']); expect(t.m.esperando).toBe(true);
    t.m.confirmar(); t.m.confirmar();
    expect(t.log).toEqual(['bloqueia', 'morreu', 'libera', 'seguir']); expect(t.cancelou).toHaveBeenCalledTimes(1);
  });

  it('emissão dupla de heroi-morreu é ignorada (sem 2ª penalidade durante a espera)', () => {
    const t = montar();
    t.m.iniciar(dados); t.m.iniciar(dados);
    expect(t.log.filter(l => l === 'morreu')).toHaveLength(1);
  });

  it('fallback por tempo volta sozinho, uma vez só', () => {
    const t = montar();
    t.m.iniciar(dados); t.tempo(); t.tempo(); t.m.confirmar();
    expect(t.log.filter(l => l === 'seguir')).toHaveLength(1);
  });

  it('sem painel escutando volta na hora', () => {
    const t = montar(false);
    t.m.iniciar(dados);
    expect(t.log).toEqual(['bloqueia', 'morreu', 'libera', 'seguir']);
  });

  it('abandonar não volta nem confirma depois', () => {
    const t = montar();
    t.m.iniciar(dados); t.m.abandonar(); t.m.confirmar();
    expect(t.log).not.toContain('seguir');
  });
});
