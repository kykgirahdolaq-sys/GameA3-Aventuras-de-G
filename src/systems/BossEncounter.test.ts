import { describe, expect, it, vi } from 'vitest';
import { chefes, type BossConfig } from '../config/chefes';
import { BossEncounter, type BossFx, type BossHud } from './BossEncounter';

function fixture(cfg: BossConfig, comFx = true, entradaImediata = false) {
  const chamadas: string[] = [];
  const esperas: (() => void)[] = [];
  const fx: BossFx = {
    entrada: vi.fn(() => new Promise<void>(resolve => { chamadas.push('entrada'); esperas.push(resolve); })),
    saida: vi.fn(() => new Promise<void>(resolve => { chamadas.push('saida'); esperas.push(resolve); }))
  };
  const hud: BossHud = { mostrar: vi.fn(), atualizar: vi.fn(), esconder: vi.fn(() => { chamadas.push('esconder'); }) };
  const host = {
    esperar: vi.fn(() => Promise.resolve()),
    chefeMorreu: vi.fn(() => { chamadas.push('chefeMorreu'); }),
    transicao: vi.fn(() => false)
  };
  const encontro = new BossEncounter(cfg, host, { fx: comFx ? fx : undefined, hud }, entradaImediata);
  return { encontro, fx, hud, host, chamadas, liberar: () => esperas.shift()?.() };
}
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const comFases = (aPartirDe: number[]): BossConfig => ({
  ...chefes['troll-chefe'], fases: aPartirDe.map((valor, i) => ({ aPartirDe: valor, danoMult: 1 + i * 0.5 }))
});

describe('BossEncounter: fases', () => {
  it('1 fase: sempre fase 1', () => {
    const { encontro } = fixture(comFases([1]));
    expect(encontro.fase(100, 100)).toBe(1);
    expect(encontro.fase(1, 100)).toBe(1);
    expect(encontro.marcas).toEqual([]);
  });

  it('2 fases: troca em 50% (inclusive) e dá o multiplicador da fase', () => {
    const { encontro } = fixture(chefes['troll-chefe']);
    expect(encontro.fase(51, 100)).toBe(1);
    expect(encontro.fase(50, 100)).toBe(2);
    expect(encontro.danoMult(40, 100)).toBe(1.25);
    expect(encontro.velocidadeMult(40, 100)).toBe(1.2);
    expect(encontro.danoMult(90, 100)).toBe(1);
  });

  it('4 fases (Velak): 75%, 50% e 25%', () => {
    const { encontro } = fixture(chefes.velak);
    expect([100, 76, 75, 60, 50, 26, 25, 1].map(vida => encontro.fase(vida, 100))).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    expect(encontro.marcas).toEqual([0.75, 0.5, 0.25]);
  });

  it('o status leva nome, título, cor e fases; a leitura do cérebro (barra por fase) vence', () => {
    const base = fixture(chefes.dragao).encontro;
    expect(base.status(130, 260)).toMatchObject({
      id: 'dragao', nome: 'VARKHAZ', life: 130, total: 260, phase: 2, phases: 2, marks: [0.5]
    });
    const velak = new BossEncounter(chefes.velak, { esperar: async () => {}, chefeMorreu: () => {} },
      { leitura: () => ({ life: 30, total: 120, phase: 3 }) }, true);
    expect(velak.status(400, 420)).toMatchObject({ life: 30, total: 120, phase: 3, phases: 4 });
  });
});

describe('BossEncounter: entrada', () => {
  it('é invulnerável durante a entrada e fica vulnerável quando o efeito termina', async () => {
    const { encontro, hud, liberar } = fixture(chefes.dragao);
    expect(encontro.invulneravel).toBe(true);
    const entrada = encontro.entrar({}, 260, 260);
    expect(hud.mostrar).toHaveBeenCalledTimes(1);
    await tick();
    expect(encontro.invulneravel).toBe(true);
    liberar();
    await entrada;
    expect(encontro.invulneravel).toBe(false);
  });

  it('sem efeito do G-Front espera a duração da config; entrar duas vezes não repete', async () => {
    const { encontro, fx, host } = fixture(chefes.dragao, false);
    await Promise.all([encontro.entrar({}, 1, 1), encontro.entrar({}, 1, 1)]);
    expect(host.esperar).toHaveBeenCalledWith(chefes.dragao.entrada.duracaoMs);
    expect(host.esperar).toHaveBeenCalledTimes(1);
    expect(fx.entrada).not.toHaveBeenCalled();
    expect(encontro.invulneravel).toBe(false);
  });

  it('sem camada de arena (entrada imediata) já nasce vulnerável', () => {
    expect(fixture(chefes.velak, true, true).encontro.invulneravel).toBe(false);
  });

  it('só publica o status na barra depois da entrada: mostra uma vez e depois atualiza', async () => {
    const { encontro, hud, liberar } = fixture(chefes.dragao);
    expect(encontro.publicar(260, 260)).toBeUndefined();
    const entrada = encontro.entrar({}, 260, 260);
    liberar();
    await entrada;
    encontro.publicar(200, 260);
    encontro.publicar(190, 260);
    expect(hud.mostrar).toHaveBeenCalledTimes(2);
    expect(hud.atualizar).toHaveBeenCalledTimes(1);
  });
});

describe('BossEncounter: morte', () => {
  it('esconde a barra, toca a saída e só depois avisa a arena, uma única vez', async () => {
    const { encontro, fx, host, chamadas, liberar } = fixture(chefes.dragao, true, true);
    const alvo = {};
    const primeira = encontro.morrer(alvo, { x: 3, y: 4 });
    const segunda = encontro.morrer(alvo, { x: 3, y: 4 });
    await tick();
    expect(host.chefeMorreu).not.toHaveBeenCalled();
    expect(encontro.invulneravel).toBe(true);
    liberar();
    await Promise.all([primeira, segunda]);
    expect(fx.saida).toHaveBeenCalledTimes(1);
    expect(fx.saida).toHaveBeenCalledWith(chefes.dragao, alvo);
    expect(host.chefeMorreu).toHaveBeenCalledTimes(1);
    expect(host.chefeMorreu).toHaveBeenCalledWith({ x: 3, y: 4 }, alvo);
    expect(chamadas).toEqual(['esconder', 'saida', 'chefeMorreu']);
    await encontro.morrer(alvo, { x: 3, y: 4 });
    expect(host.chefeMorreu).toHaveBeenCalledTimes(1);
  });

  it('não avisa a arena se a cena já está trocando de mapa', async () => {
    const { encontro, host, liberar } = fixture(chefes.velak, true, true);
    host.transicao.mockReturnValue(true);
    const morte = encontro.morrer({}, { x: 0, y: 0 });
    liberar();
    await morte;
    expect(host.chefeMorreu).not.toHaveBeenCalled();
  });
});
