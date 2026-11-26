import { readFile } from 'node:fs/promises';
import { Room, Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';

const maps = new Map(await Promise.all(['cidade', 'ruinas', 'cume', 'sonho'].map(async name => {
  const url = new URL(`../public/assets/maps/${name}.json`, import.meta.url);
  const map = JSON.parse(await readFile(url, 'utf8'));
  const blocked = new Set(map.tilesets.flatMap(tileset => tileset.tiles
    .filter(tile => tile.properties?.some(property => property.name === 'ge_collide' && property.value))
    .map(tile => tileset.firstgid + tile.id)));
  return [name, {
    width: map.width,
    height: map.height,
    layers: map.layers.filter(layer => layer.type === 'tilelayer').map(layer => layer.data),
    blocked
  }];
})));

const directions = new Set(['up', 'down', 'left', 'right']);

class ValeRoom extends Room {
  maxClients = 24;
  players = new Map();
  changed = false;

  onCreate(options) {
    const map = maps.get(options.mapa);
    if (!map) throw new Error('Mapa desconhecido.');
    this.onMessage('posicao', (client, data) => {
      if (!data || !Number.isSafeInteger(data.x) || !Number.isSafeInteger(data.y) || !directions.has(data.direcao)
        || data.x < 0 || data.y < 0 || data.x >= map.width || data.y >= map.height
        || map.layers.some(layer => map.blocked.has(layer[data.y * map.width + data.x]))) return;

      const previous = this.players.get(client.sessionId);
      const now = this.clock.elapsedTime;
      if (previous && (now - previous.at < 70
        || Math.abs(previous.x - data.x) + Math.abs(previous.y - data.y) > 1)) return;
      this.players.set(client.sessionId, { x: data.x, y: data.y, direcao: data.direcao, at: now });
      this.changed = true;
    });
    this.setSimulationInterval(() => {
      if (!this.changed) return;
      this.changed = false;
      const snapshot = Array.from(this.players, ([id, { x, y, direcao }]) => ({ id, x, y, direcao }));
      this.broadcast('jogadores', snapshot);
    }, 100);
  }

  onJoin() { this.changed = true; }

  onLeave(client) {
    if (this.players.delete(client.sessionId)) this.changed = true;
  }
}

const server = new Server({ transport: new WebSocketTransport({ maxPayload: 4096 }) });
server.define('vale', ValeRoom).filterBy(['mapa']);
const port = Number(process.env.PORT ?? 2567);
const host = process.env.HOST ?? '127.0.0.1';
await server.listen(port, host);
console.log(`Servidor do Vale em ${host}:${port}`);
