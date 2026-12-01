import { describe, expect, it } from 'vitest';
import { arenaPorId } from '../config/arenas';
import { aplicarRecompensa, ArenaRun, type ArenaRunHost } from './ArenaRun';
import { dentroDe, lerArena, tilesDe } from './arenaLayout';
import { itensDaPraca } from './arenaProgress';
import { newProgress } from './progress';

const sala = { x0: 10, y0: 2, x1: 15, y1: 5 };

function montar(monstros = 2, transicao = false) {
  const chamadas: string[] = [];
  const estado = { transicao };
  const host: ArenaRunHost = {
    abrirPassagem: () => chamadas.push('abrir'),
    iniciarChefe: () => chamadas.push('chefe'),
    mostrarPortalDeVolta: () => chamadas.push('portal'),
    darRecompensa: () => chamadas.push('recompensa'),
    voltarParaVila: () => chamadas.push('vila'),
    transicao: () => estado.transicao
  };
  const run = new ArenaRun(host, { monstros, naSalaDoChefe: tile => dentroDe(sala, tile) });
  return { run, chamadas, estado };
}

describe('ArenaRun: fluxo completo', () => {
  it('monstros → passagem → chefe → luta → vitória, cada passo uma vez', () => {
    const { run, chamadas } = montar(2);
    run.iniciar();
    expect(run.fase).toBe('monstros');
    run.monstroMorreu();
    expect(chamadas).toEqual([]);
    run.monstroMorreu();
    expect(run.fase).toBe('passagem-aberta');
    run.heroiEntrou({ x: 3, y: 3 });
    expect(run.fase).toBe('passagem-aberta');
    run.heroiEntrou({ x: 11, y: 3 });
    expect(run.fase).toBe('chefe-entrando');
    expect(run.lutaLiberada).toBe(true);
    run.chefeEntrou();
    expect(run.fase).toBe('luta');
    run.chefeMorreu();
    expect(run.fase).toBe('vitoria');
    expect(chamadas).toEqual(['abrir', 'chefe', 'recompensa', 'portal']);
  });

  it('sem monstros comuns a passagem abre no início', () => {
    const { run, chamadas } = montar(0);
    run.iniciar();
    expect(chamadas).toEqual(['abrir']);
  });

  it('o herói na sala antes da passagem abrir não chama o chefe', () => {
    const { run, chamadas } = montar(1);
    run.heroiEntrou({ x: 11, y: 3 });
    expect(run.fase).toBe('monstros');
    expect(chamadas).toEqual([]);
    expect(run.lutaLiberada).toBe(false);
  });

  it('o chefe pode morrer ainda na entrada', () => {
    const { run, chamadas } = montar(0);
    run.iniciar();
    run.heroiEntrou({ x: 11, y: 3 });
    run.chefeMorreu();
    expect(chamadas.at(-1)).toBe('portal');
  });
});

describe('ArenaRun: eventos duplicados e transição', () => {
  it('eventos repetidos não repetem efeitos', () => {
    const { run, chamadas } = montar(1);
    run.monstroMorreu();
    run.monstroMorreu();
    run.heroiEntrou({ x: 11, y: 3 });
    run.heroiEntrou({ x: 12, y: 3 });
    run.chefeEntrou();
    run.chefeEntrou();
    run.chefeMorreu();
    run.chefeMorreu();
    expect(chamadas).toEqual(['abrir', 'chefe', 'recompensa', 'portal']);
  });

  it('depois da vitória tudo é ignorado, inclusive a queda', () => {
    const { run, chamadas } = montar(0);
    run.iniciar();
    run.heroiEntrou({ x: 11, y: 3 });
    run.chefeMorreu();
    const antes = chamadas.length;
    run.monstroMorreu();
    run.heroiEntrou({ x: 11, y: 3 });
    expect(run.heroiCaiu()).toBe(false);
    expect(chamadas.length).toBe(antes);
  });

  it('durante a transição nada acontece', () => {
    const { run, chamadas, estado } = montar(1);
    estado.transicao = true;
    run.monstroMorreu();
    expect(run.heroiCaiu()).toBe(false);
    expect(chamadas).toEqual([]);
    expect(run.fase).toBe('monstros');
  });
});

describe('ArenaRun: morte do herói', () => {
  it.each(['monstros', 'passagem-aberta', 'chefe-entrando', 'luta'] as const)('cair em %s volta à vila uma vez', fase => {
    const { run, chamadas } = montar(1);
    if (fase !== 'monstros') run.monstroMorreu();
    if (fase === 'chefe-entrando' || fase === 'luta') run.heroiEntrou({ x: 11, y: 3 });
    if (fase === 'luta') run.chefeEntrou();
    expect(run.fase).toBe(fase);
    expect(run.heroiCaiu()).toBe(true);
    expect(chamadas.filter(c => c === 'vila')).toHaveLength(1);
    expect(chamadas).not.toContain('recompensa');
  });

  it('sem salvar no meio: a vitória não existe antes do chefe cair', () => {
    const progress = newProgress();
    const { run } = montar(0);
    run.iniciar();
    run.heroiCaiu();
    expect(progress.arenasVencidas).toEqual([]);
  });
});

describe('aplicarRecompensa', () => {
  it('primeira vitória: ouro, xp, arma no chão e espelho do save', () => {
    const p = newProgress();
    const ouro = p.ouro;
    const r = aplicarRecompensa(p, arenaPorId('pico'));
    expect(r.primeiraVez).toBe(true);
    expect(p.arenasVencidas).toContain('pico');
    expect(p.dragaoDerrotado).toBe(true);
    expect(p.ouro).toBe(ouro + 120);
    expect(p.mochila).not.toContain('chama-abismo');
    expect(r.itensNoChao).toEqual(['chama-abismo']);
    expect(p.armasBossPendentes).toEqual(['chama-abismo']);
    expect(p.brasaPendente).toBe(false);
  });

  it('mochila cheia: o item vai ao chão e fica pendente', () => {
    const p = newProgress();
    p.mochila = p.mochila.map(() => 'pocao');
    const r = aplicarRecompensa(p, arenaPorId('covil'));
    expect(r.itensNoChao).toEqual(['adaga-sonho']);
    expect(p.armasBossPendentes).toEqual(['adaga-sonho']);
    expect(p.velakDerrotado).toBe(true);
  });

  it('repetir arena vencida dá xp e ouro, nunca o item único', () => {
    const p = newProgress();
    aplicarRecompensa(p, arenaPorId('pico'));
    p.equipamento.arma = 'chama-abismo';
    p.armasBossPendentes = [];
    const ouro = p.ouro;
    const r = aplicarRecompensa(p, arenaPorId('pico'));
    expect(r.primeiraVez).toBe(false);
    expect(p.ouro).toBe(ouro + 120);
    expect(p.mochila.every(item => item === null)).toBe(true);
    expect(r.itensNoChao).toEqual([]);
    expect(p.fogoPendente).toBe(false);
    expect(p.arenasVencidas.filter(id => id === 'pico')).toHaveLength(1);
  });

  it('sobe de nível com o xp e a praça mostra a próxima arena aberta', () => {
    const p = newProgress();
    const r = aplicarRecompensa(p, arenaPorId('cripta'));
    expect(p.nivel).toBeGreaterThan(1);
    expect(r.mensagens.some(m => m.includes('nível'))).toBe(true);
    const praca = itensDaPraca(p);
    expect(praca[0].estado).toBe('vencida');
    expect(praca[1].estado).toBe('aberta');
  });
});

describe('arenaLayout', () => {
  const objetos = [
    { name: 'entrada', x: 688, y: 624 }, { name: 'passagem', x: 640, y: 224, width: 96, height: 32 },
    { name: 'sala-chefe', x: 544, y: 64, width: 288, height: 160 }, { name: 'chefe', x: 688, y: 144 },
    { name: 'saida', x: 688, y: 80 }
  ];

  it('lê os cinco objetos em tiles', () => {
    const layout = lerArena(objetos)!;
    expect(layout.entrada).toEqual({ x: 21, y: 19 });
    expect(layout.passagem).toEqual({ x0: 20, y0: 7, x1: 22, y1: 7 });
    expect(layout.salaChefe).toEqual({ x0: 17, y0: 2, x1: 25, y1: 6 });
    expect(tilesDe(layout.passagem)).toHaveLength(3);
    expect(dentroDe(layout.salaChefe, layout.chefe)).toBe(true);
  });

  it('camada incompleta ou vazia mantém o comportamento antigo', () => {
    expect(lerArena([])).toBeUndefined();
    expect(lerArena(objetos.filter(o => o.name !== 'saida'))).toBeUndefined();
  });
});

describe('ArenaRun: cena encerrada durante a saída do chefe', () => {
  it('chefeMorreu depois do shutdown não dá vitória, recompensa nem portal', () => {
    const { run, chamadas, estado } = montar(0);
    run.iniciar();
    run.heroiEntrou({ x: 11, y: 3 });
    run.chefeEntrou();
    estado.transicao = true; // wiring: `encerrada || transitioning`
    run.chefeMorreu();
    expect(run.fase).toBe('luta');
    expect(chamadas).not.toContain('recompensa');
    expect(chamadas).not.toContain('portal');
  });
});
