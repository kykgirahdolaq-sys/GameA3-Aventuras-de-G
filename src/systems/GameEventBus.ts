import Phaser from 'phaser';
import type { Shop } from '../config/items';

type GameEvents = {
  'trade:request': { shop: Shop };
  /** Herói morreu (penalidade já gravada); o retorno à vila segue automático. */
  'heroi-morreu': { xpPerdido: number; ouroPerdido: number; jaTinhaMarca: boolean };
  /** O jogador apertou "Voltar à vila" no painel de morte (emitido pelo Front). */
  'morte-confirmada': undefined;
};

/** Barramento tipado, criado uma vez para cada instância do jogo. */
export class GameEventBus {
  private readonly emitter = new Phaser.Events.EventEmitter();

  on<K extends keyof GameEvents>(event: K, listener: (payload: GameEvents[K]) => void, context?: object): this {
    this.emitter.on(event, listener, context);
    return this;
  }

  off<K extends keyof GameEvents>(event: K, listener: (payload: GameEvents[K]) => void, context?: object): this {
    this.emitter.off(event, listener, context);
    return this;
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): boolean {
    return this.emitter.emit(event, payload);
  }
}

export function getGameEventBus(game: Phaser.Game): GameEventBus {
  const eventBus = game.registry.get('gameEventBus');
  if (!(eventBus instanceof GameEventBus)) {
    throw new Error('GameEventBus não foi inicializado antes das cenas.');
  }
  return eventBus;
}
