import { arenas } from '../config/arenas';
import { describe, expect, it } from 'vitest';
import { espadaForjavel, niveisForja } from '../config/forja';
import { stock } from '../config/items';
import { melhorarEspada, melhoriaDisponivel } from './ArmaForjavel';
import { newProgress } from './progress';
import { dano } from './stats';

describe('Forja de Bram', () => {
  it('oferece nove melhorias até o nível 10 e cobra 1.250 moedas no total', () => {
    const p = newProgress();
    p.ouro = 1250;
    p.equipamento.arma = espadaForjavel;
    const base = dano(p);
    for (let nivel = 1; nivel < 10; nivel++) {
      const saldo = p.ouro;
      const proximo = niveisForja[nivel];
      expect(melhoriaDisponivel(p)).toMatchObject({ nivel, proximo });
      expect(melhorarEspada(p, nivel)).toBe(true);
      expect(p.ouro).toBe(saldo - proximo.custo);
      expect(dano(p)).toBe(base + proximo.bonus);
    }
    expect(p).toMatchObject({ ouro: 0, forjaNivel: 10 });
    expect(melhorarEspada(p, 10)).toBe(false);
  });

  it('exige a espada e o saldo e rejeita a confirmação de um nível anterior', () => {
    const p = newProgress();
    p.ouro = 19;
    expect(melhorarEspada(p, 1)).toBe(false);
    p.mochila[0] = espadaForjavel;
    expect(melhorarEspada(p, 1)).toBe(false);
    p.ouro = 100;
    expect(melhorarEspada(p, 1)).toBe(true);
    expect(melhorarEspada(p, 1)).toBe(false);
    expect(p).toMatchObject({ ouro: 80, forjaNivel: 2 });
    expect(dano(p)).toBe(dano(newProgress()));
    expect(stock('ferreiro').some(item => item.id === espadaForjavel)).toBe(false);
  });
});


it('as três relíquias sobem de 1 a 5, mudando apenas o ataque da arma equipada', () => {
  const p = newProgress();
  p.ouro = 1000;
  for (const [i, { drop }] of arenas.entries()) {
    p.mochila[i] = drop;
    p.equipamento.arma = drop;
    const base = dano(p);
    expect(melhoriaDisponivel(p, drop).nivel).toBe(1);
    for (let nivel = 1; nivel < 5; nivel++) {
      expect(melhorarEspada(p, nivel, drop)).toBe(true);
      expect(dano(p)).toBe(base + nivel);
      expect(melhorarEspada(p, nivel, drop)).toBe(false);
    }
    expect(melhorarEspada(p, 5, drop)).toBe(false);
  }
  expect(p.ouro).toBe(430);
  expect(p.niveisArmasBoss).toEqual({ 'lamento-floresta': 5, 'chama-abismo': 5, 'adaga-sonho': 5 });
});
