import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { arenas, portaisDaPraca, totalPortais } from '../config/arenas';
import { chefes } from '../config/chefes';
import { enemies } from '../config/world';
import texturas from '../config/texturas.json';
import { getItem } from '../config/items';
import { lerArena } from './arenaLayout';

const mapa = (id: string) => JSON.parse(readFileSync(new URL(`../../public/assets/maps/${id}.json`, import.meta.url), 'utf8'));
const obrigatorios = ['entrada', 'passagem', 'sala-chefe', 'chefe', 'saida'];

describe('molde das arenas (rede de segurança para as arenas 4–12)', () => {
  it('ordem 1..N sem buracos nem repetição, ids únicos', () => {
    expect(arenas.map(a => a.ordem).sort((x, y) => x - y)).toEqual(arenas.map((_, i) => i + 1));
    expect(new Set(arenas.map(a => a.id)).size).toBe(arenas.length);
    expect(new Set(arenas.map(a => a.mapa)).size).toBe(arenas.length);
  });

  it.each(arenas.map(a => [a.id, a] as const))('arena %s: mapa, chefe, fases e recompensa', (_id, arena) => {
    const json = mapa(arena.mapa);
    const camada = json.layers.find((l: { name: string }) => l.name === 'arena');
    expect(camada, 'camada arena').toBeDefined();
    const nomes = camada.objects.map((o: { name: string }) => o.name);
    for (const nome of obrigatorios) expect(nomes, `objeto ${nome}`).toContain(nome);
    expect(lerArena(camada.objects)).toBeDefined();

    const chefe = chefes[arena.chefe];
    expect(chefe, 'chefe em chefes.ts').toBeDefined();
    expect(chefe.id).toBe(arena.chefe);
    expect(enemies[chefe.especie]).toBeDefined();
    expect(Object.keys(texturas), `textura ${chefe.textura}`).toContain(chefe.textura);
    expect(Number.isInteger(chefe.escala)).toBe(true);
    expect(chefe.fases.length).toBeGreaterThanOrEqual(1);
    expect(chefe.fases.length).toBeLessThanOrEqual(4);
    expect(chefe.fases[0].aPartirDe).toBe(1);
    const limites = chefe.fases.map(f => f.aPartirDe);
    expect(limites).toEqual([...limites].sort((x, y) => y - x));

    expect(arena.recompensa.ouro).toBeGreaterThan(0);
    expect(arena.recompensa.xp).toBeGreaterThan(0);
    if (arena.recompensa.itemPrimeiraVez) expect(getItem(arena.recompensa.itemPrimeiraVez)).toBeDefined();
    for (const id of arena.recompensa.itensNoChao ?? []) expect(getItem(id)).toBeDefined();
  });

  it('praça com 12 portais em ordem, arenas ativas no lugar certo', () => {
    expect(totalPortais).toBe(12);
    expect(portaisDaPraca).toHaveLength(12);
    portaisDaPraca.forEach((p, i) => expect(p.ordem).toBe(i + 1));
    for (const arena of arenas) expect(portaisDaPraca[arena.ordem - 1].arena).toBe(arena.id);
    expect(portaisDaPraca.filter(p => p.arena)).toHaveLength(arenas.length);
  });

  it('o mapa da cidade tem os 12 portais da praça', () => {
    const cidade = mapa('cidade');
    const nomes = JSON.stringify(cidade.layers);
    for (let i = 1; i <= 12; i++) expect(nomes).toContain(`praca-${i}`);
  });
});
