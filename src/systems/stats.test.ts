import { afterEach, describe, expect, it, vi } from 'vitest';
import { atributos } from '../config/atributos';
import { loadProgress, newProgress, saveKey, storeProgress } from './progress';
import {
  aoSubirDeNivel, criticoPct, dano, defesa, ganharXp, gastarPonto, manaMax, recargaEsquivaMs, regenerarMana, regenMana,
  resumo, rolarDano, vidaMax, xpProximo
} from './stats';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => { storage.set(k, v); },
  removeItem: (k: string) => { storage.delete(k); }
});
afterEach(() => storage.clear());

describe('stats: fórmulas', () => {
  it('nível 1 mantém os valores antigos; mana cresce com o nível', () => {
    const p = newProgress();
    expect([vidaMax(p), manaMax(p), xpProximo(1)]).toEqual([48, 24, 60]);
    expect(dano(p)).toBe(8 + 4); // espada inicial (ataque 4)
    p.nivel = 3;
    expect(manaMax(p)).toBe(24 + 2 * 4);
    expect(vidaMax(p)).toBe(48 + 2 * 12);
  });

  it('defesa vem só dos itens', () => {
    const p = newProgress();
    const antes = defesa(p);
    p.atributos.vitalidade = 5;
    expect(defesa(p)).toBe(antes);
    p.equipamento.escudo = 'escudo';
    expect(defesa(p)).toBeGreaterThan(antes);
  });

  it('resumo lê tudo do mesmo lugar', () => {
    const p = newProgress();
    p.pontos = 2; p.atributos.agilidade = 3;
    expect(resumo(p)).toMatchObject({
      nivel: 1, dano: dano(p), defesa: defesa(p), vidaMax: 48, manaMax: 24, regenMana: regenMana(p),
      criticoPct: criticoPct(p), recargaEsquivaMs: recargaEsquivaMs(p), xp: 0, xpProximo: 60, pontosLivres: 2
    });
  });
});

describe('stats: pontos', () => {
  it('cada nível dá 3 pontos e avisa o Front', () => {
    const p = newProgress();
    const ouvido = vi.fn();
    const parar = aoSubirDeNivel(ouvido);
    expect(ganharXp(p, 60)).toEqual([2]);
    expect(p).toMatchObject({ nivel: 2, xp: 0, pontos: 3 });
    expect(ouvido).toHaveBeenCalledWith({ nivel: 2, pontos: 3 });
    ganharXp(p, xpProximo(2) + xpProximo(3));
    expect(p.nivel).toBe(4);
    expect(p.pontos).toBe(9);
    expect(p.vida).toBe(vidaMax(p));
    expect(p.mana).toBe(manaMax(p));
    parar();
    ganharXp(p, xpProximo(4));
    expect(ouvido).toHaveBeenCalledTimes(3);
  });

  it('gastar ponto muda de fato cada número', () => {
    const p = newProgress();
    p.pontos = 4;
    const base = resumo(p);
    expect(gastarPonto(p, 'forca')).toBe(true);
    expect(dano(p)).toBe(base.dano + atributos.porPonto.forca.dano);
    expect(gastarPonto(p, 'vitalidade')).toBe(true);
    expect(vidaMax(p)).toBe(base.vidaMax + atributos.porPonto.vitalidade.vida);
    expect(p.vida).toBe(vidaMax(p)); // o ponto novo entra na vida atual
    expect(gastarPonto(p, 'espirito')).toBe(true);
    expect(manaMax(p)).toBe(base.manaMax + atributos.porPonto.espirito.mana);
    expect(regenMana(p)).toBe(base.regenMana + atributos.porPonto.espirito.regen);
    expect(gastarPonto(p, 'agilidade')).toBe(true);
    expect(criticoPct(p)).toBe(atributos.porPonto.agilidade.criticoPct);
    expect(recargaEsquivaMs(p)).toBe(base.recargaEsquivaMs - atributos.porPonto.agilidade.recargaEsquivaMs);
    expect(p.pontos).toBe(0);
    expect(gastarPonto(p, 'forca')).toBe(false);
    expect(gastarPonto(p, 'sorte' as never)).toBe(false);
  });

  it('respeita os tetos de crítico e de recarga da esquiva', () => {
    const p = newProgress();
    p.atributos.agilidade = 100;
    expect(criticoPct(p)).toBe(atributos.critico.maxPct);
    expect(recargaEsquivaMs(p)).toBe(atributos.esquiva.recargaMinMs);
    p.pontos = 1;
    expect(gastarPonto(p, 'agilidade')).toBe(false);
  });
});

describe('stats: efeitos em jogo', () => {
  it('crítico: dano multiplicado só quando a sorte cai dentro da chance', () => {
    const p = newProgress();
    p.atributos.agilidade = 10; // 10 %
    const normal = dano(p);
    expect(rolarDano(p, 0.5)).toEqual({ dano: normal, critico: false });
    expect(rolarDano(p, 0.05)).toEqual({ dano: Math.round(normal * atributos.critico.multiplicador), critico: true });
    p.atributos.agilidade = 0;
    expect(rolarDano(p, 0).critico).toBe(false);
  });

  it('regeneração de mana: Espírito acelera e o resto fracionário não se perde', () => {
    const p = newProgress();
    p.mana = 0;
    expect(regenerarMana(p)).toBe(1);
    p.atributos.espirito = 1; // 1,5 por pulso
    p.mana = 0;
    const ganhos = [regenerarMana(p), regenerarMana(p), regenerarMana(p), regenerarMana(p)];
    expect(ganhos.reduce((a, b) => a + b, 0)).toBe(6);
    p.mana = manaMax(p);
    expect(regenerarMana(p)).toBe(0);
  });
});

describe('stats: save', () => {
  it('ida e volta guarda pontos livres e distribuição', () => {
    const p = newProgress();
    ganharXp(p, 60);
    gastarPonto(p, 'espirito'); gastarPonto(p, 'forca');
    storeProgress(p);
    const q = loadProgress();
    expect(q).toMatchObject({ nivel: 2, pontos: 1, atributos: { forca: 1, vitalidade: 0, espirito: 1, agilidade: 0 } });
    expect(q?.mana).toBe(p.mana);
    expect(q && manaMax(q)).toBe(24 + 4 + 4);
  });

  it('save sem atributos (antigo) carrega: pontos dos níveis já ganhos ficam livres', () => {
    storage.set(saveKey, JSON.stringify({ version: 1, nivel: 4, xp: 10, vida: 60, mana: 24 }));
    expect(loadProgress()).toMatchObject({ nivel: 4, pontos: 9, atributos: { forca: 0, vitalidade: 0, espirito: 0, agilidade: 0 } });
  });
});
