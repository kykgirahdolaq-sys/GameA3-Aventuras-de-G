import type { Room } from '@colyseus/sdk';
import { Direction } from 'grid-engine';
import type { MapId } from '../config/world';
import type { Tile } from './progress';

export interface OnlinePlayer extends Tile {
  id: string;
  direcao: Direction;
}

export class OnlineSession {
  private room?: Room;
  private closed = false;
  private lastSent = '';
  private lastSentAt = 0;

  constructor(
    private readonly receive: (players: OnlinePlayer[]) => void,
    private readonly status: (message: string) => void
  ) {}

  async connect(endpoint: string, mapa: MapId): Promise<void> {
    this.status('Conectando');
    try {
      const { Client } = await import('@colyseus/sdk');
      if (this.closed) return;
      const room = await new Client(endpoint).joinOrCreate('vale', { mapa });
      if (this.closed) {
        await room.leave();
        return;
      }
      this.room = room;
      room.onMessage('jogadores', (players: OnlinePlayer[]) => {
        if (this.closed) return;
        const others = players.filter(player => player.id !== room.sessionId);
        this.status(`Online ${others.length + 1}`);
        this.receive(others);
      });
      room.onLeave(() => {
        if (this.closed) return;
        this.room = undefined;
        this.receive([]);
        this.status('Modo solo');
      });
      this.status('Online 1');
    } catch {
      if (!this.closed) this.status('Modo solo');
    }
  }

  send(tile: Tile, direction: Direction): void {
    if (!this.room || direction === Direction.NONE) return;
    const key = `${tile.x}:${tile.y}:${direction}`;
    const now = performance.now();
    if (key === this.lastSent || now - this.lastSentAt < 120) return;
    this.lastSent = key;
    this.lastSentAt = now;
    this.room.send('posicao', { ...tile, direcao: direction });
  }

  close(): void {
    this.closed = true;
    void this.room?.leave().catch(() => {});
    this.room = undefined;
  }
}
