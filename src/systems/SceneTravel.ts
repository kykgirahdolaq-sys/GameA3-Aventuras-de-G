import { maps, type MapId } from '../config/world';
import type { Progress, Tile } from './progress';

export interface SceneRestartData {
  progress?: Progress;
  messages: string[];
  muted: boolean;
  dev: boolean;
  retornoPortal?: boolean;
}

export interface SceneTravelHost {
  progress(): Progress;
  playing(): boolean;
  devMode(): boolean;
  muted(): boolean;
  position(): Tile;
  transitioning(): boolean;
  setTransitioning(value: boolean): void;
  store(progress: Progress): void;
  clearEnemies(): void;
  stopUI(): void;
  restart(data: SceneRestartData): void;
}

/** Salvamento, viagem entre mapas e reinício da cena. */
export class SceneTravel {
  constructor(private readonly host: SceneTravelHost) {}

  save(): void {
    const { host } = this;
    if (host.playing() && !host.transitioning() && !host.devMode()) {
      const progress = host.progress();
      progress.posicao = host.position();
      host.store(progress);
    }
  }

  travel(destination: MapId, entrance: Tile | null = null): void {
    const { host } = this;
    const progress = host.progress();
    const retornoPortal = destination === 'cidade' && progress.mapa !== 'cidade';
    const discovered = !progress.descobertos.includes(destination);
    if (discovered) progress.descobertos.push(destination);
    progress.mapa = destination;
    progress.posicao = entrance;
    if (!host.devMode()) host.store(progress);
    this.changeScene(progress, [discovered ? `Região descoberta: ${maps[destination]}. Veja em M.` : maps[destination]], host.devMode(), retornoPortal);
  }

  changeScene(progress: Progress | undefined, messages: string[], dev = this.host.devMode(), retornoPortal = false): void {
    const { host } = this;
    if (host.transitioning()) return;
    host.setTransitioning(true);
    host.clearEnemies();
    host.stopUI();
    host.restart({ progress, messages, muted: host.muted(), dev, ...(retornoPortal ? { retornoPortal } : {}) });
  }
}
