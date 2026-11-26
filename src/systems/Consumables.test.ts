import { manaMax, vidaMax } from './stats';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consumiveis, sortearConsumivel } from '../config/consumiveis';
import { stock } from '../config/items';
import { loadProgress, newProgress, saveKey, storeProgress } from './progress';
import { Consumables, guardarNaMochila, quantidadeNoEspaco, quantidadeTotal, type PocaoUsada } from './Consumables';
import { heroiAtingido } from './wiring/consumablesWiring';

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => { storage.set(key, value); },
  removeItem: (key: string) => { storage.delete(key); }
});
afterEach(() => storage.clear());

function montar() {
  const progress = newProgress();
  let agora = 10_000;
  let jogando = true;
  const falas: string[] = [];
  const danos: number[] = [];
  const save = vi.fn();
  const c = new Consumables({
    progress, now: () => agora, playing: () => jogando, say: m => falas.push(m), save,
    poisonTick: d => { danos.push(d); progress.vida = Math.max(1, progress.vida - d); }
  });
  return { progress, c, falas, danos, save, avancar: (ms: number) => { agora += ms; }, parar: () => { jogando = false; } };
}

describe('Consumables: poções', () => {
  it('poção de vida cura, gasta 1 unidade e salva', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-vida-pequena', 3);
    t.progress.vida = 10;
    t.c.atribuirAtalho(0, 'pocao-vida-pequena');
    t.save.mockClear();
    const usos: PocaoUsada[] = [];
    t.c.aoUsar(u => usos.push(u));
    expect(t.c.usarAtalho(0)).toBe('usado');
    expect(t.progress.vida).toBe(40);
    expect(t.c.quantidade(0)).toBe(2);
    expect(t.save).toHaveBeenCalled();
    expect(usos).toEqual([{ id: 'pocao-vida-pequena', efeito: 'vida', curado: 30, mana: 0, aplicado: true }]);
  });

  it('não passa da vida máxima e não gasta com a vida cheia', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-vida-grande', 1);
    t.progress.vida = vidaMax(t.progress) - 5;
    expect(t.c.usar('pocao-vida-grande')).toBe('usado');
    expect(t.progress.vida).toBe(vidaMax(t.progress));
    guardarNaMochila(t.progress, 'pocao-vida-grande', 1);
    t.avancar(consumiveis.recargaMs);
    expect(t.c.usar('pocao-vida-grande')).toBe('inutil');
    expect(quantidadeTotal(t.progress, 'pocao-vida-grande')).toBe(1);
  });

  it('recarga própria de 1,5 s bloqueia e depois libera', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-vida-pequena', 3);
    t.progress.vida = 5;
    expect(t.c.usar('pocao-vida-pequena')).toBe('usado');
    expect(t.c.recargaRestante()).toBe(consumiveis.recargaMs);
    expect(t.c.usar('pocao-vida-pequena')).toBe('recarga');
    t.avancar(consumiveis.recargaMs);
    expect(t.c.recargaRestante()).toBe(0);
    expect(t.c.usar('pocao-vida-pequena')).toBe('usado');
    expect(quantidadeTotal(t.progress, 'pocao-vida-pequena')).toBe(1);
  });

  it('pilha: limite por espaço, transborda para outro e esvazia no fim', () => {
    const t = montar();
    expect(guardarNaMochila(t.progress, 'antidoto', consumiveis.pilhaMax + 5)).toBe(consumiveis.pilhaMax + 5);
    const espacos = t.progress.mochila.flatMap((id, i) => id === 'antidoto' ? [i] : []);
    expect(espacos.map(i => quantidadeNoEspaco(t.progress, i))).toEqual([consumiveis.pilhaMax, 5]);
    guardarNaMochila(t.progress, 'antidoto', 3);
    expect(quantidadeNoEspaco(t.progress, espacos[1])).toBe(8);
    guardarNaMochila(t.progress, 'pocao-mana', 1);
    t.progress.mana = 0;
    t.c.atribuirAtalho(1, 'pocao-mana');
    expect(t.c.usarAtalho(1)).toBe('usado');
    expect(t.progress.mochila.includes('pocao-mana')).toBe(false);
    t.avancar(consumiveis.recargaMs);
    expect(t.c.usarAtalho(1)).toBe('vazio');
  });

  it('poção de mana restaura mana de verdade (até o máximo) e recusa com mana cheia', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-mana', 2);
    t.progress.mana = 0;
    const usos: PocaoUsada[] = [];
    t.c.aoUsar(u => usos.push(u));
    expect(t.c.usar('pocao-mana')).toBe('usado');
    expect(t.progress.mana).toBe(12);
    expect(usos[0]).toMatchObject({ efeito: 'mana', mana: 12, aplicado: true });
    expect(quantidadeTotal(t.progress, 'pocao-mana')).toBe(1);
    t.progress.mana = manaMax(t.progress) - 5;
    t.avancar(2000);
    expect(t.c.usar('pocao-mana')).toBe('usado');
    expect(t.progress.mana).toBe(manaMax(t.progress));
    t.avancar(2000);
    guardarNaMochila(t.progress, 'pocao-mana', 1);
    expect(t.c.usar('pocao-mana')).toBe('inutil');
  });

  it('atalhos: só consumíveis, 5 posições, item único por atalho', () => {
    const t = montar();
    expect(t.c.atribuirAtalho(0, 'espada')).toBe(false);
    expect(t.c.atribuirAtalho(5, 'antidoto')).toBe(false);
    expect(t.c.atribuirAtalho(0, 'antidoto')).toBe(true);
    expect(t.c.atribuirAtalho(3, 'antidoto')).toBe(true);
    expect(t.c.atalho(0)).toBeNull();
    expect(t.c.atalho(3)).toBe('antidoto');
    expect(t.c.atribuirAtalho(3, null)).toBe(true);
    expect(t.c.usarAtalho(3)).toBe('invalido');
    expect(t.c.usarAtalho(9)).toBe('invalido');
  });

  it('não usa fora do jogo', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-vida-pequena', 1);
    t.progress.vida = 5;
    t.parar();
    expect(t.c.usar('pocao-vida-pequena')).toBe('invalido');
    expect(quantidadeTotal(t.progress, 'pocao-vida-pequena')).toBe(1);
  });
});

describe('Consumables: veneno e antídoto', () => {
  it('veneno tira vida a cada pulso, não mata e acaba sozinho', () => {
    const t = montar();
    t.c.envenenar();
    expect(t.c.envenenado).toBe(true);
    t.avancar(consumiveis.veneno.intervaloMs); t.c.tick();
    expect(t.danos).toEqual([consumiveis.veneno.dano]);
    t.avancar(consumiveis.veneno.duracaoMs); t.c.tick();
    expect(t.danos.length).toBe(consumiveis.veneno.duracaoMs / consumiveis.veneno.intervaloMs);
    expect(t.c.envenenado).toBe(false);
    const antes = t.danos.length;
    t.avancar(5000); t.c.tick();
    expect(t.danos.length).toBe(antes);
  });

  it('antídoto cura o veneno e gasta 1; sem veneno não gasta', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'antidoto', 2);
    expect(t.c.usar('antidoto')).toBe('inutil');
    expect(quantidadeTotal(t.progress, 'antidoto')).toBe(2);
    t.c.envenenar();
    expect(t.c.usar('antidoto')).toBe('usado');
    expect(t.c.envenenado).toBe(false);
    t.avancar(5000); t.c.tick();
    expect(t.danos).toEqual([]);
    expect(quantidadeTotal(t.progress, 'antidoto')).toBe(1);
  });

  it('golpe de monstro envenena conforme a chance da espécie', () => {
    const t = montar();
    heroiAtingido(t.c, 'rato', 0.99);
    heroiAtingido(t.c, 'troll', 0);
    expect(t.c.envenenado).toBe(false);
    heroiAtingido(t.c, 'rato', 0.01);
    expect(t.c.envenenado).toBe(true);
  });
});

describe('Consumables: loja, drop e save', () => {
  it('Alda vende os 4 consumíveis; Bram nenhum', () => {
    const alda = stock('mercador').filter(i => i.tipo === 'consumivel').map(i => i.id).sort();
    expect(alda).toEqual(['antidoto', 'pocao-mana', 'pocao-vida-grande', 'pocao-vida-pequena']);
    expect(stock('ferreiro').some(i => i.tipo === 'consumivel')).toBe(false);
  });

  it('sorteio de drop respeita os pesos', () => {
    expect(sortearConsumivel(0)).toBe('pocao-vida-pequena');
    expect(sortearConsumivel(0.999)).toBe('pocao-vida-grande');
  });

  it('save ida e volta guarda pilhas e os 5 atalhos', () => {
    const t = montar();
    guardarNaMochila(t.progress, 'pocao-vida-pequena', 7);
    guardarNaMochila(t.progress, 'antidoto', 25);
    t.c.atribuirAtalho(0, 'pocao-vida-pequena');
    t.c.atribuirAtalho(4, 'antidoto');
    expect(storeProgress(t.progress)).toBe(true);
    const lido = loadProgress()!;
    expect(lido.mochila).toEqual(t.progress.mochila);
    expect(lido.quantidades).toEqual(t.progress.quantidades);
    expect(lido.atalhos).toEqual(['pocao-vida-pequena', null, null, null, 'antidoto']);
  });

  it('save antigo sem pilhas/atalhos carrega com padrões; lixo é descartado', () => {
    const base = JSON.parse(JSON.stringify({ ...newProgress(), version: 1 }));
    delete base.quantidades; delete base.atalhos;
    storage.set(saveKey, JSON.stringify(base));
    const velho = loadProgress()!;
    expect(velho.atalhos).toEqual([null, null, null, null, null]);
    base.mochila[0] = 'antidoto'; base.mochila[1] = 'espada';
    base.quantidades = [999, 999]; base.atalhos = ['espada', 'x', 'antidoto'];
    storage.set(saveKey, JSON.stringify(base));
    const lido = loadProgress()!;
    expect(lido.quantidades.slice(0, 2)).toEqual([1, 1]);
    expect(lido.atalhos).toEqual([null, null, 'antidoto', null, null]);
  });
});
