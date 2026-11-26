import type { BossConfig } from '../config/chefes';
import type { Tile } from './progress';
import type { BossStatusGeral } from './SceneGetters';

/** Alvo visual do chefe (sprite ou container do Phaser); o molde não depende do Phaser. */
export type BossAlvo = unknown;

/** Cinemática de entrada e saída do chefe. Implementada pelo G-Front em `src/ui/BossCinematics.ts`. */
export interface BossFx {
  entrada(cfg: BossConfig, alvo: BossAlvo): Promise<void>;
  saida(cfg: BossConfig, alvo: BossAlvo): Promise<void>;
}

/** Barra de vida do chefe. Implementada pelo G-Front em `src/ui/BossBar.ts`. */
export interface BossHud {
  mostrar(status: BossStatusGeral): void;
  atualizar(status: BossStatusGeral): void;
  esconder(): void;
}

/** Leitura que o cérebro (Varkhaz/Velak) pode dar quando a barra não é "vida total": ex. a barra por fase de Velak. */
export interface LeituraDoCerebro { life: number; total: number; phase: number }

export interface BossEncounterHost {
  /** Espera `ms` (relógio do jogo; nos testes, um relógio falso). */
  esperar(ms: number): Promise<void>;
  /** Chamado uma vez, depois da saída, com o tile onde o chefe caiu. */
  chefeMorreu(tile: Tile, alvo: BossAlvo): void;
  /** A cena está trocando de mapa: o resto é ignorado. */
  transicao?(): boolean;
}

export interface BossEncounterOpcoes {
  fx?: BossFx;
  hud?: BossHud;
  /** Cérebro com barra própria (Velak). Sem isso, a barra usa vida/total e as fases da config. */
  leitura?: () => LeituraDoCerebro | undefined;
}

/** Molde do chefe: fase pela vida, invulnerável na entrada, status para a barra e saída única. */
export class BossEncounter {
  private entrou: boolean;
  private entrando = false;
  private morto = false;
  private ultimaFase = 0;

  constructor(
    readonly cfg: BossConfig,
    private readonly host: BossEncounterHost,
    private readonly opcoes: BossEncounterOpcoes = {},
    /** Sem camada de arena o chefe já está solto, sem cinemática. */
    entradaImediata = false
  ) {
    this.entrou = entradaImediata;
  }

  /** Enquanto entra (ou depois de morto) ele não pode ser ferido. */
  get invulneravel(): boolean { return !this.entrou || this.morto; }
  get entrouEmCena(): boolean { return this.entrou; }
  get morreu(): boolean { return this.morto; }

  /** Fase (1 a 4) pela fração de vida restante: a última fase cujo `aPartirDe` já foi alcançado. */
  fase(vida: number, total: number): number {
    const fracao = total > 0 ? vida / total : 0;
    let fase = 1;
    this.cfg.fases.forEach((candidata, i) => { if (fracao <= candidata.aPartirDe) fase = i + 1; });
    return Math.min(fase, this.cfg.fases.length);
  }

  danoMult(vida: number, total: number): number { return this.cfg.fases[this.fase(vida, total) - 1].danoMult ?? 1; }
  velocidadeMult(vida: number, total: number): number {
    return this.cfg.fases[this.fase(vida, total) - 1].velocidadeMult ?? 1;
  }

  /** Marcas da barra: frações onde começam as fases 2, 3 e 4. */
  get marcas(): number[] { return this.cfg.fases.slice(1).map(fase => fase.aPartirDe); }

  status(vida: number, total: number): BossStatusGeral {
    const leitura = this.opcoes.leitura?.();
    return {
      id: this.cfg.id, nome: this.cfg.nome, titulo: this.cfg.titulo,
      life: Math.max(0, leitura?.life ?? vida), total: leitura?.total ?? total,
      phase: leitura?.phase ?? this.fase(vida, total), phases: this.cfg.fases.length,
      // Barra por fase (Velak): zera e enche a cada fase, então sem marcas.
      marks: leitura ? [] : this.marcas, cor: this.cfg.cor
    };
  }

  /** Mostra a barra e roda a entrada; ao terminar o chefe pode ser ferido. */
  async entrar(alvo: BossAlvo, vida: number, total: number): Promise<void> {
    if (this.entrou || this.entrando || this.morto) return;
    this.entrando = true;
    this.opcoes.hud?.mostrar(this.status(vida, total));
    if (this.opcoes.fx) await this.opcoes.fx.entrada(this.cfg, alvo);
    else await this.host.esperar(this.cfg.entrada.duracaoMs);
    this.entrando = false;
    if (this.morto) return;
    this.entrou = true;
  }

  /** Publica o status na barra (chame a cada quadro de luta; só atualiza depois de mostrada). */
  publicar(vida: number, total: number): BossStatusGeral | undefined {
    if (this.morto || !this.entrou) return undefined;
    const status = this.status(vida, total);
    if (!this.ultimaFase) this.opcoes.hud?.mostrar(status);
    else this.opcoes.hud?.atualizar(status);
    this.ultimaFase = status.phase;
    return status;
  }

  /** Morte: esconde a barra, toca a saída e só então avisa a arena. Roda uma única vez. */
  async morrer(alvo: BossAlvo, tile: Tile): Promise<void> {
    if (this.morto) return;
    this.morto = true;
    this.opcoes.hud?.esconder();
    if (this.opcoes.fx) await this.opcoes.fx.saida(this.cfg, alvo);
    else await this.host.esperar(this.cfg.saida.duracaoMs);
    if (this.host.transicao?.()) return;
    this.host.chefeMorreu(tile, alvo);
  }
}
