/**
 * Contrato (2.4): `registrarMorte(progress, dev)` aplica a penalidade UMA vez, na hora da morte; quem chama grava o save antes de qualquer tela.
 * Estado para a UI: `progress.debuffs`. Evento `heroi-morreu` {xpPerdido, ouroPerdido, jaTinhaMarca} (depois de gravar); a volta à vila espera o
 * evento `morte-confirmada` (sem payload, botão "Voltar à vila"), com fallback automático em 60 s e sem espera se ninguém escuta. Modo dev: nada disso.
 */
import { MARCA_DA_QUEDA, PERDA_OURO_MORTE, PERDA_XP_MORTE } from '../config/death';
import { ESPERA_MORTE_MS } from '../config/death';
import type { Progress } from './progress';

export interface ResultadoMorte { xpPerdido: number; ouroPerdido: number; jaTinhaMarca: boolean }

type ComMorte = Pick<Progress, 'xp' | 'ouro' | 'debuffs'>;

/** Perde 10% do XP do nível atual (nunca o nível) e 10% do ouro (arredonda para baixo); liga a Marca da Queda sem duplicar. */
export function aplicarPenalidadeMorte(estado: ComMorte): ResultadoMorte {
  const xpPerdido = Math.min(estado.xp, Math.floor(estado.xp * PERDA_XP_MORTE));
  const ouroPerdido = Math.min(estado.ouro, Math.floor(estado.ouro * PERDA_OURO_MORTE));
  estado.xp -= xpPerdido;
  estado.ouro -= ouroPerdido;
  const jaTinhaMarca = estado.debuffs.includes(MARCA_DA_QUEDA);
  if (!jaTinhaMarca) estado.debuffs.push(MARCA_DA_QUEDA);
  return { xpPerdido, ouroPerdido, jaTinhaMarca };
}

/** Porta única da morte real: no modo dev (imortal) não faz nada e devolve null. */
export function registrarMorte(estado: ComMorte, dev: boolean): ResultadoMorte | null {
  return dev ? null : aplicarPenalidadeMorte(estado);
}

export interface MorteEmEsperaHost {
  /** Emite `heroi-morreu`; devolve `false` se ninguém escuta (sem painel). */
  emitirMorreu(dados: ResultadoMorte): boolean;
  /** Liga/desliga o bloqueio do herói (parado, invulnerável, sem agir). */
  bloquear(ligado: boolean): void;
  /** Volta à vila / reinicia a arena. */
  seguir(): void;
  /** Agenda o fallback; devolve o cancelamento. */
  agendar(ms: number, fn: () => void): () => void;
}

/** Segura a volta à vila até `confirmar()`; idempotente (emissão dupla e confirmação dupla são ignoradas). */
export class MorteEmEspera {
  private estado: 'livre' | 'esperando' | 'encerrada' = 'livre';
  private cancelar: (() => void) | null = null;

  constructor(private readonly host: MorteEmEsperaHost) {}

  get esperando(): boolean { return this.estado === 'esperando'; }

  iniciar(dados: ResultadoMorte): void {
    if (this.estado !== 'livre') return;
    this.estado = 'esperando';
    this.host.bloquear(true);
    if (!this.host.emitirMorreu(dados)) { this.confirmar(); return; }
    if (this.estado === 'esperando') this.cancelar = this.host.agendar(ESPERA_MORTE_MS, () => this.confirmar());
  }

  confirmar(): void {
    if (this.estado !== 'esperando') return;
    this.estado = 'encerrada';
    this.cancelar?.(); this.cancelar = null;
    this.host.bloquear(false);
    this.host.seguir();
  }

  /** Cena destruída durante a espera: só limpa o timer. */
  abandonar(): void {
    this.estado = 'encerrada';
    this.cancelar?.(); this.cancelar = null;
  }
}
