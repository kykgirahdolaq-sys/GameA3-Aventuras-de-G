import { expect, it, vi } from 'vitest';
import type { Monster } from '../entities/Monster';
import { ClassCombat, efeitoDaTecnica, type ClassCombatHost } from './ClassCombat';
import { areaUnitaria } from './bossFootprint';
import { newProgress } from './progress';
import { tecnica } from './SkillTree';

function cenario() {
  const progress = newProgress();
  progress.mana = 50;
  let now = 100;
  const alvo = { id: 'alvo', vida: 100 } as Monster;
  const proximo = { id: 'proximo', vida: 100 } as Monster;
  const host: ClassCombatHost = {
    progress, now: () => now, canStart: () => true, canImpact: () => true,
    position: () => ({ x: 0, y: 0 }), target: () => alvo, monsters: () => [alvo, proximo],
    hasMonster: () => true, tileOf: monster => ({ x: monster === alvo ? 1 : 2, y: 0 }),
    areaOf: () => areaUnitaria, boss: () => false, blocked: () => false,
    damage: () => 10, damageMonster: vi.fn((_monster, damage) => damage),
    start: (tile, impact, _target, ammo) => impact(tile, ammo),
    ammo: () => null, slow: vi.fn(), visual: vi.fn(), say: vi.fn(), save: vi.fn()
  };
  return { host, alvo, proximo, passar: (tempo: number) => { now += tempo; } };
}

it('Mago de Batalha converte magia ofensiva para uma casa e aumenta o dano', () => {
  const ofensiva = tecnica('mago/base/2')!;
  const barreira = tecnica('mago/base/4')!;
  const hibrida = 'mago/hibrida/guerreiro';
  expect(efeitoDaTecnica(ofensiva, hibrida)).toMatchObject({ tipo: 'corpo', alcance: 1, poder: ofensiva.efeito.poder * 1.35 });
  expect(efeitoDaTecnica(barreira, hibrida)).toEqual(barreira.efeito);
  expect(efeitoDaTecnica(ofensiva, 'guerreiro/hibrida/mago')).toEqual(ofensiva.efeito);
});

it('a Forja exige espada, dura sete segundos e melhora apenas os golpes com espada', () => {
  const { host, passar } = cenario();
  const combate = new ClassCombat(host);
  const forja = tecnica('guerreiro/hibrida/mago')!;
  host.progress.equipamento.arma = 'lanca';
  combate.usar(forja);
  expect(host.progress.mana).toBe(50);
  host.progress.equipamento.arma = 'espada';
  combate.usar(forja);
  expect(host.progress.mana).toBe(37);
  expect(combate.danoBasico(10)).toBe(14);
  host.progress.equipamento.arma = 'lanca';
  expect(combate.danoBasico(10)).toBe(10);
  host.progress.equipamento.arma = 'espada';
  passar(7001);
  expect(combate.danoBasico(10)).toBe(10);
});

it('manto causa dano em área, concede furtividade e preserva a recarga entre cenas', () => {
  const { host, alvo, proximo, passar } = cenario();
  const combate = new ClassCombat(host);
  const manto = tecnica('ladino/hibrida/mago')!;
  combate.usar(manto);
  expect(host.damageMonster).toHaveBeenCalledWith(alvo, 24, 'impacto-fogo');
  expect(host.damageMonster).toHaveBeenCalledWith(proximo, 24, 'impacto-fogo');
  expect(combate.oculto).toBe(true);
  passar(3801);
  const novaCena = new ClassCombat(host);
  expect(novaCena.oculto).toBe(false);
  const mana = host.progress.mana;
  novaCena.usar(manto);
  expect(host.progress.mana).toBe(mana);
  expect(host.say).toHaveBeenLastCalledWith(expect.stringContaining('Recarga'));
});

it('modo dev: toda técnica recarrega em 1 s; fora dele a recarga é a normal', () => {
  const { host, passar } = cenario();
  host.progress.mana = 999;
  const manto = tecnica('ladino/hibrida/mago')!;
  expect(manto.efeito.recarga).toBeGreaterThan(1);
  let dev = true;
  host.devMode = () => dev;
  const combate = new ClassCombat(host);
  combate.usar(manto);
  const outra = tecnica('mago/base/1')!;
  expect(combate.recarga(manto)).toEqual({ restante: 1000, fracao: 1 });
  expect(combate.recarga(outra)).toEqual({ restante: 0, fracao: 0 });
  passar(999);
  expect(combate.recarga(manto)).toEqual({ restante: 1, fracao: 0.001 });
  const mana = host.progress.mana;
  combate.usar(manto);
  expect(host.progress.mana).toBe(mana);
  passar(1);
  expect(combate.recarga(manto)).toEqual({ restante: 0, fracao: 0 });
  combate.usar(manto);
  expect(host.progress.mana).toBeLessThan(mana);
  dev = false;
  passar(1000);
  const semDev = host.progress.mana;
  combate.usar(manto);
  expect(host.progress.mana).toBeLessThan(semDev);
  const depois = host.progress.mana;
  passar(1000);
  combate.usar(manto);
  expect(host.progress.mana).toBe(depois);
});

it('proteção absorve até a carga e expira, e alvos atrás de parede não gastam mana', () => {
  const { host, passar } = cenario();
  const combate = new ClassCombat(host);
  host.blocked = () => true;
  combate.usar(tecnica('mago/base/1')!);
  expect(host.progress.mana).toBe(50);
  combate.usar(tecnica('guerreiro/base/5')!);
  expect(combate.receber(1)).toBe(0);
  passar(7001);
  expect(combate.receber(3)).toBe(3);
});
