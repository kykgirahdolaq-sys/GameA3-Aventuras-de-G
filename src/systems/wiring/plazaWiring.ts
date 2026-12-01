import type Phaser from 'phaser';
import { PortalPlaza } from '../../ui/PortalPlaza';
import { desenharVilaAdriel } from '../VilaAdriel';
import { itensDaPraca, migrarArenas } from '../arenaProgress';
import type { Progress } from '../progress';

interface Grade {
  getPosition(id: string): { x: number; y: number };
  setPosition(id: string, tile: { x: number; y: number }): void;
  move(id: string, direction: never): void;
  moveTo(id: string, tile: { x: number; y: number }): void;
  isMoving(id: string): boolean;
  isBlocked(tile: { x: number; y: number }): boolean;
}

/** Desenha a praça de portais e a vida da Vila de Adriel conforme as arenas vencidas. */
export function montarPraca(scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap, progress: Progress): void {
  if (progress.mapa !== 'cidade') return;
  const praca = new PortalPlaza(scene, map);
  const jogo = scene as unknown as { devMode?: boolean; gridEngine: Grade };
  praca.set(itensDaPraca(progress, jogo.devMode));
  desenharVilaAdriel(scene);
  if (!jogo.devMode) return;
  // Gancho só do modo dev (roteiro A.6): andar, ver colisão, NPCs, portais e simular save antigo.
  Object.assign(window, { __devVila: {
    posicao: () => ({ ...jogo.gridEngine.getPosition('player') }),
    teleportar: (x: number, y: number) => jogo.gridEngine.setPosition('player', { x, y }),
    tentar: (direcao: string) => jogo.gridEngine.move('player', direcao as never),
    andarPara: (x: number, y: number) => jogo.gridEngine.moveTo('player', { x, y }),
    andando: () => jogo.gridEngine.isMoving('player'),
    colisao: (x: number, y: number) => !!map.getTileAt(x, y, false, 'objetos')?.properties.ge_collide,
    bloqueado: (x: number, y: number) => jogo.gridEngine.isBlocked({ x, y }),
    npcs: () => Object.fromEntries(['mercador', 'ferreiro', 'guarda'].map(id => [id, { ...jogo.gridEngine.getPosition(id) }])),
    praca: () => praca.resumo(),
    /** Aplica um save antigo (arenas vencidas só pelos campos legados) e redesenha a praça. */
    aplicarSaveAntigo: (saved: Record<string, unknown>) => {
      migrarArenas(saved, progress);
      praca.set(itensDaPraca(progress, jogo.devMode));
      return progress.arenasVencidas.slice();
    }
  } });
}

export { itensDaPraca as plazaItems } from '../arenaProgress';
