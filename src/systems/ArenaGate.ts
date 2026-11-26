import { arenaPorMapa, type ArenaConfig } from '../config/arenas';
import { chefes } from '../config/chefes';
import { arenas } from '../config/arenas';
import type { MapId } from '../config/world';
import { arenaDesbloqueada } from './arenaProgress';
import type { Progress } from './progress';

export interface PortalAlvo { destination?: MapId; ordem?: number }
export interface GateResult { ok: boolean; mensagem?: string }

export interface ArenaGateHost {
  progress(): Pick<Progress, 'arenasVencidas'>;
  devMode(): boolean;
}

/** Decide se um portal leva a algum lugar e o que dizer quando está trancado. */
export class ArenaGate {
  constructor(private readonly host: ArenaGateHost) {}

  pode(portal: PortalAlvo): GateResult {
    if (!portal.destination) return { ok: false, mensagem: 'Este portal ainda está selado. Em breve.' };
    const arena = arenaPorMapa(portal.destination);
    if (!arena || this.host.devMode() || arenaDesbloqueada(this.host.progress(), arena.id)) return { ok: true };
    return { ok: false, mensagem: this.trancada(arena) };
  }

  private trancada(arena: ArenaConfig): string {
    const anterior = arenas.find(item => item.ordem === arena.ordem - 1);
    return anterior
      ? `Derrote ${chefes[anterior.chefe].nome} para abrir ${arena.nome}.`
      : `${arena.nome} está fechada.`;
  }
}
