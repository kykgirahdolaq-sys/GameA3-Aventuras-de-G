import Phaser from 'phaser';
import { portaisDaPraca, totalPortais } from '../config/arenas';

/** vencida = chefe já derrotado (continua aberta para repetir); aberta = pode entrar; trancada = falta vencer a anterior. */
export type EstadoPortal = 'vencida' | 'aberta' | 'trancada' | 'embreve';

/** Estado pronto de cada portal; o cálculo é de `systems/arenaProgress`. */
export interface PortalPlazaItem {
  ordem: number;
  estado: EstadoPortal;
  /** Nome da arena ("Em breve" nas ainda sem arena). */
  rotulo: string;
}

/** Contrato que o G-Back cumpre no `GameScene`/arenaProgress: estado pronto dos 12 portais. */
export interface PlazaSource { plazaItems(): PortalPlazaItem[] }

/** Estado de quem ainda não tem progresso: só a primeira arena aberta. */
export function defaultPlazaItems(): PortalPlazaItem[] {
  return portaisDaPraca.map(portal => ({
    ordem: portal.ordem,
    rotulo: portal.rotulo,
    estado: !portal.arena ? 'embreve' : portal.ordem === 1 ? 'aberta' : 'trancada'
  }));
}

export interface PortalPlazaPoint { ordem: number; x: number; y: number }

const tileSize = 32;
const depth = 12;

/** Lê os objetos `praca-N` (propriedade `ordem`) da camada `portais` do mapa. */
export function readPlazaPoints(map: Phaser.Tilemaps.Tilemap): PortalPlazaPoint[] {
  const points: PortalPlazaPoint[] = [];
  for (const object of map.getObjectLayer('portais')?.objects ?? []) {
    const order = (object.properties ?? []).find((prop: { name: string }) => prop.name === 'ordem')?.value;
    if (typeof order !== 'number' || order < 1 || order > totalPortais) continue;
    points.push({
      ordem: order,
      x: Math.floor((object.x ?? 0) / tileSize) * tileSize + tileSize / 2,
      y: Math.floor((object.y ?? 0) / tileSize) * tileSize + tileSize / 2
    });
  }
  return points.sort((a, b) => a.ordem - b.ordem);
}

/** Texto curto sob o portal. */
export function plazaCaption(item: PortalPlazaItem, all: readonly PortalPlazaItem[]): string {
  if (item.estado === 'embreve') return 'EM BREVE';
  if (item.estado === 'trancada') {
    const previous = all.find(other => other.ordem === item.ordem - 1);
    return `Vença ${previous?.rotulo ?? 'a anterior'}`;
  }
  return item.rotulo;
}

/** Desenha os 12 portais da praça da Vila de Adriel conforme o estado recebido. */
export class PortalPlaza {
  private readonly points: PortalPlazaPoint[];
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor(private readonly scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap) {
    this.points = readPlazaPoints(map);
  }

  /** Redesenha a praça; chame ao entrar no mapa e depois de cada vitória. */
  set(items: readonly PortalPlazaItem[]): void {
    this.destroy();
    for (const point of this.points) {
      const item = items.find(other => other.ordem === point.ordem);
      if (!item) continue;
      this.draw(point, item, items);
    }
  }

  destroy(): void {
    for (const object of this.objects) {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.objects = [];
  }

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }

  private draw(point: PortalPlazaPoint, item: PortalPlazaItem, all: readonly PortalPlazaItem[]): void {
    const { scene } = this;
    const { x, y } = point;
    const open = item.estado === 'aberta' || item.estado === 'vencida';
    const base = item.estado === 'vencida' ? 0x91d5c1 : 0xe29d42;
    const rim = item.estado === 'vencida' ? 0xdff5ee : 0xf0cd89;
    if (open) {
      const ring = this.track(scene.add.ellipse(x, y, 27, 13, base, 0.32).setStrokeStyle(1, rim).setDepth(depth));
      scene.tweens.add({ targets: ring, scaleX: 1.16, scaleY: 1.16, alpha: 0.55, duration: 900, ease: 'Sine.InOut', yoyo: true, repeat: -1 });
    } else {
      const dim = item.estado === 'embreve' ? 0.18 : 0.3;
      this.track(scene.add.ellipse(x, y, 27, 13, 0x4a4552, dim).setStrokeStyle(1, 0x6b6670).setDepth(depth));
    }
    if (item.estado === 'trancada') {
      const lock = this.track(scene.add.graphics().setDepth(depth + 1));
      lock.fillStyle(0x321928).fillRect(x - 5, y - 4, 10, 8);
      lock.fillStyle(0xd9ad66).fillRect(x - 4, y - 3, 8, 6);
      lock.lineStyle(2, 0xd9ad66).strokeRect(x - 3, y - 9, 6, 5);
    }
    const color = open ? 0xf3e5c3 : item.estado === 'trancada' ? 0xa0ad97 : 0x6b6670;
    // Portais a 64 px um do outro: legendas alternam em duas linhas e se limitam a 22 letras para não se sobrepor.
    const texto = plazaCaption(item, all);
    const legenda = texto.length > 22 ? `${texto.slice(0, 21)}.` : texto;
    this.track(scene.add.bitmapText(x, y + (item.ordem % 2 ? 12 : 22), 'pixel-8', legenda, 8)
      .setOrigin(0.5, 0).setTint(color).setDepth(depth + 1).setAlpha(item.estado === 'embreve' ? 0.7 : 1));
  }
}
