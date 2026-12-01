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
    expect(getItem(arena.drop)?.tipo).toBe('arma');
    expect(arena.exige).toBe(arenas.find(a => a.ordem === arena.ordem - 1)?.drop);
  });

  it('praça com 12 portais em ordem, arenas ativas no lugar certo', () => {
    expect(totalPortais).toBe(12);
    expect(portaisDaPraca).toHaveLength(12);
    portaisDaPraca.forEach((p, i) => expect(p.ordem).toBe(i + 1));
    for (const arena of arenas) expect(portaisDaPraca[arena.ordem - 1].arena).toBe(arena.id);
    expect(portaisDaPraca.filter(p => p.arena)).toHaveLength(arenas.length);
  });

  it('Adriel tem um caminho desde a entrada até cada portal e cada comerciante', () => {
    type Objeto = { name: string; x: number; y: number; properties: { name: string; value: number }[] };
    const cidade = mapa('cidade');
    const camada = (nome: string) => cidade.layers.find((l: { name: string }) => l.name === nome);
    const objetos = (nome: string): Objeto[] => camada(nome).objects;
    const solo = camada('objetos').data as number[];
    const { width, height } = cidade;
    const celula = (o: Objeto) => [Math.floor(o.x / 32), Math.floor(o.y / 32)] as const;
    const [inicio] = objetos('spawns').map(celula);
    const portais = objetos('portais');
    const npcs = objetos('npcs').map(celula);
    const vizinhos = (x: number, y: number) => [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
    const chave = (x: number, y: number) => y * width + x;
    const livre = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && solo[chave(x, y)] === 0;
    const ocupados = new Set(npcs.map(([x, y]) => chave(x, y)));
    const visitados = new Set([chave(...inicio)]);
    const fila = [[...inicio]];
    for (const [x, y] of fila) {
      for (const [nx, ny] of vizinhos(x, y)) {
        const id = chave(nx, ny);
        if (!livre(nx, ny) || visitados.has(id) || ocupados.has(id)) continue;
        visitados.add(id);
        fila.push([nx, ny]);
      }
    }

    expect(livre(...inicio)).toBe(true);
    expect(portais.map(p => p.name)).toEqual(arenas.map(a => `praca-${a.ordem}`));
    expect(portais.map(p => p.properties.find(prop => prop.name === 'ordem')?.value)).toEqual(arenas.map(a => a.ordem));
    expect([...portais].sort((a, b) => a.x - b.x).map(p => p.name)).toEqual(['praca-2', 'praca-3', 'praca-1']);
    for (const portal of portais) expect(visitados.has(chave(...celula(portal))), portal.name).toBe(true);
    for (const [x, y] of npcs) {
      expect(livre(x, y)).toBe(true);
      expect(vizinhos(x, y).some(([nx, ny]) => visitados.has(chave(nx, ny)))).toBe(true);
    }
    expect(visitados.size + npcs.length).toBe(solo.filter(gid => gid === 0).length);
    expect(width * height).toBeLessThan(1600);
    expect(livre(30, 19), 'fonte').toBe(false);
    expect(livre(37, 13), 'loja').toBe(false);
    expect(livre(32, 28), 'precipício').toBe(false);
  });

  it('Adriel preserva o acesso às construções e à prainha, com o lago bloqueado', () => {
    const cidade = mapa('cidade');
    const camada = (nome: string) => cidade.layers.find((l: { name: string }) => l.name === nome);
    const { width, height } = cidade;
    const [spawn] = camada('spawns').objects;
    const solo: number[] = camada('objetos').data;
    const chave = (x: number, y: number) => y * width + x;
    const ocupados = new Set<number>([...camada('npcs').objects, ...camada('monstros').objects]
      .map((o: { x: number; y: number }) => chave(Math.floor(o.x / 32), Math.floor(o.y / 32))));
    const fila = [[Math.floor(spawn.x / 32), Math.floor(spawn.y / 32)]];
    const vistos = new Set([chave(fila[0][0], fila[0][1])]);
    for (const [x, y] of fila) {
      for (const [nx, ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const id = chave(nx, ny);
        if (solo[id] !== 0 || ocupados.has(id) || vistos.has(id)) continue;
        vistos.add(id);
        fila.push([nx, ny]);
      }
    }
    const destinos = { Bram: [21,15], Alda: [37,15], templo: [7,15], treino: [39,23],
      acampamento: [18,24], fonte: [26,17], prainha: [17,15] };
    for (const [nome, [x, y]] of Object.entries(destinos)) {
      expect(vistos.has(chave(x, y)), nome).toBe(true);
    }
    for (const [x,y] of [[13,11],[14,12],[16,13],[14,14]]) {
      expect(solo[chave(x, y)], `água (${x}, ${y})`).not.toBe(0);
    }
  });
});
