import type { ArenaConfig } from '../config/arenas';
import { items } from '../config/items';
import { registrarVitoria } from './arenaProgress';
import type { Progress, Tile } from './progress';
import { ganharXp, type ComStats } from './stats';

export type FaseArena = 'monstros' | 'passagem-aberta' | 'chefe-entrando' | 'luta' | 'vitoria';

export interface ArenaRunHost {
  abrirPassagem(): void;
  iniciarChefe(): void;
  mostrarPortalDeVolta(): void;
  /** Dá a recompensa e registra a vitória (relíquia única enquanto o jogador não a possuir). */
  darRecompensa(): void;
  /** Morte do herói: volta à vila (a arena reinicia na próxima entrada). */
  voltarParaVila(): void;
  /** Cena trocando de mapa: eventos são ignorados. */
  transicao(): boolean;
}

export interface ArenaRunOptions {
  /** Monstros comuns vivos no começo (o chefe não conta). */
  monstros: number;
  /** Diz se o tile está na sala do chefe. Sem isso, a passagem nunca dispara a entrada do chefe. */
  naSalaDoChefe?: (tile: Tile) => boolean;
  /** Mapa sem camada `arena` (comportamento antigo): o chefe já está solto desde o começo. */
  faseInicial?: FaseArena;
}

/** Máquina de estados de uma entrada na arena: monstros → passagem aberta → chefe entrando → luta → vitória. */
export class ArenaRun {
  fase: FaseArena;
  private restantes: number;

  constructor(private readonly host: ArenaRunHost, private readonly opcoes: ArenaRunOptions) {
    this.fase = opcoes.faseInicial ?? 'monstros';
    this.restantes = opcoes.monstros;
  }

  /** O chefe só luta depois que a passagem abre e o herói entra na sala. */
  get lutaLiberada(): boolean { return this.fase === 'chefe-entrando' || this.fase === 'luta'; }

  /** Chame uma vez ao montar a arena: sem monstros comuns a passagem já nasce aberta. */
  iniciar(): void {
    if (this.fase === 'monstros' && this.restantes <= 0) this.abrir();
  }

  /** Atalho de desenvolvimento (F8): abre a passagem sem matar os monstros. */
  forcarPassagem(): void {
    if (this.ignorar() || this.fase !== 'monstros') return;
    this.restantes = 0;
    this.abrir();
  }

  private ignorar(): boolean { return this.fase === 'vitoria' || this.host.transicao(); }

  private abrir(): void {
    this.fase = 'passagem-aberta';
    this.host.abrirPassagem();
  }

  monstroMorreu(): void {
    if (this.ignorar() || this.fase !== 'monstros') return;
    this.restantes = Math.max(0, this.restantes - 1);
    if (this.restantes === 0) this.abrir();
  }

  heroiEntrou(tile: Tile): void {
    if (this.ignorar() || this.fase !== 'passagem-aberta' || !this.opcoes.naSalaDoChefe?.(tile)) return;
    this.fase = 'chefe-entrando';
    this.host.iniciarChefe();
  }

  /** A entrada do chefe terminou: ele pode ser atacado. */
  chefeEntrou(): void {
    if (this.ignorar() || this.fase !== 'chefe-entrando') return;
    this.fase = 'luta';
  }

  chefeMorreu(): void {
    if (this.ignorar()) return;
    this.fase = 'vitoria';
    this.host.darRecompensa();
    this.host.mostrarPortalDeVolta();
  }

  /** Devolve `true` se a arena tratou a queda; `false` = ninguém tratou (depois da vitória ou em transição). */
  heroiCaiu(): boolean {
    if (this.ignorar()) return false;
    this.host.voltarParaVila();
    return true;
  }
}

export interface ResultadoRecompensa {
  primeiraVez: boolean;
  mensagens: string[];
  /** Relíquias que o host solta no chão ao lado do portal. */
  itensNoChao: string[];
}

type ComRecompensa = Pick<Progress, 'ouro' | 'mochila' | 'arenasVencidas' | 'dragaoDerrotado' | 'velakDerrotado' | 'armasBossPendentes'> & ComStats;

/** Entrega ouro e XP por vitória. Se a relíquia não foi recolhida, ela continua recuperável. */
export function aplicarRecompensa(progress: ComRecompensa, arena: ArenaConfig): ResultadoRecompensa {
  const { ouro, xp } = arena.recompensa;
  const primeiraVez = registrarVitoria(progress, arena.id);
  const mensagens = [`Você ganhou ${xp} de XP e ${ouro} moedas.`];
  progress.ouro += ouro;
  for (const nivel of ganharXp(progress, xp)) mensagens.push(`Você chegou ao nível ${nivel}!`);
  const itensNoChao: string[] = [];
  const id = arena.drop;
  if (progress.equipamento.arma !== id && !progress.mochila.includes(id)) {
    const pendentes = progress.armasBossPendentes ??= [];
    if (!pendentes.includes(id)) pendentes.push(id);
    itensNoChao.push(id);
    mensagens.push(`${items[id].nome} caiu no chão.`);
  }
  return { primeiraVez, mensagens, itensNoChao };
}
