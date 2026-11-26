import type Phaser from 'phaser';
import { PortalPlaza } from '../../ui/PortalPlaza';
import { itensDaPraca } from '../arenaProgress';
import type { Progress } from '../progress';

/** Desenha a praça de portais na Vila de Adriel conforme as arenas vencidas. */
export function montarPraca(scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap, progress: Progress): void {
  if (progress.mapa !== 'cidade') return;
  new PortalPlaza(scene, map).set(itensDaPraca(progress));
}

export { itensDaPraca as plazaItems } from '../arenaProgress';
