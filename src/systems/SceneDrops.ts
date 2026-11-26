import type Phaser from 'phaser';
import type { Item } from '../config/items';
import type { Tile } from './progress';

export interface DropRecord {
  id: string;
  tile: Tile;
  marker: Phaser.GameObjects.Container;
  dispose(): void;
}

export interface SceneDropsHost {
  /** Fábrica de objetos do mundo (a própria cena). */
  add: Phaser.GameObjects.GameObjectFactory;
  tweens: Phaser.Tweens.TweenManager;
  tileSize: number;
  /** Cria o ícone do item já com a aura certa. */
  showItemIcon(image: Phaser.GameObjects.Image, item: Item): Phaser.GameObjects.Image;
  /** Tenta recolher; chama `onTaken` só quando o item entrou na mochila. */
  pickup(id: string, tile: Tile, onTaken: () => void): void;
}

/** Itens caídos no chão: cria o marcador, trata o clique e limpa tudo na troca de mapa. */
export class SceneDrops {
  private readonly drops = new Set<DropRecord>();

  constructor(private readonly host: SceneDropsHost) {}

  get size(): number { return this.drops.size; }

  clear(): void {
    for (const drop of this.drops) drop.dispose();
    this.drops.clear();
  }

  drop(item: Item, tile: Tile): void {
    const { add, tweens, tileSize } = this.host;
    const x = tile.x * tileSize + 16;
    const y = tile.y * tileSize + 17;
    const box = add.rectangle(0, 0, 20, 20, 0x211f21).setStrokeStyle(1, item.cor);
    const symbol = this.host.showItemIcon(add.image(0, -1, 'items', item.icone), item);
    const relic = item.id === 'adaga-sonho'
      ? add.sprite(0, -4, 'velak-adaga-drop').play('velak-adaga-brilho')
      : undefined;
    const marker = add.container(x, y, relic ? [box, relic, symbol.setPosition(0, -19)] : [box, symbol])
      .setSize(relic ? 42 : 20, relic ? 48 : 20).setDepth(1450);
    let pulse: Phaser.Tweens.Tween | undefined;
    if (item.tipo === 'arma') {
      const glow = add.rectangle(0, 0, 22, 22).setStrokeStyle(1, item.cor).setAlpha(0.25);
      marker.addAt(glow, 0);
      const glowPulse = tweens.add({ targets: glow, alpha: 0.65, duration: 630, yoyo: true, repeat: -1 });
      pulse = glowPulse;
      glow.once('destroy', () => glowPulse.stop());
    }
    let disposed = false;
    let onPointerDown: ((pointer: Phaser.Input.Pointer) => void) | undefined;
    const drop: DropRecord = {
      id: item.id, tile, marker,
      dispose: () => {
        if (disposed) return;
        disposed = true;
        if (onPointerDown) marker.off('pointerdown', onPointerDown);
        pulse?.stop();
        marker.destroy();
      }
    };
    this.drops.add(drop);
    onPointerDown = pointer => { if (pointer.leftButtonDown()) this.pickup(drop); };
    marker.setInteractive({ useHandCursor: true }).on('pointerdown', onPointerDown);
  }

  private pickup(drop: DropRecord): void {
    if (!this.drops.has(drop)) return;
    this.host.pickup(drop.id, drop.tile, () => {
      drop.dispose();
      this.drops.delete(drop);
    });
  }
}
