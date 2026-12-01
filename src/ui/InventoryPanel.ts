import Phaser from 'phaser';
import { type AmmoId, type RangedWeapon } from '../config/ranged';
import { getItem, stock, type Item, type Slot, type Shop } from '../config/items';
import { bagSize, type Progress } from '../systems/progress';
import { pixelFrame } from './PixelFrame';
import { showItemIcon } from '../systems/SwordAura';
import { quantidadeNoEspaco, type Consumables } from '../systems/Consumables';
import { InventarioHeroi } from './InventarioHeroi';

type Label = Phaser.GameObjects.BitmapText;
type Cell = { hit: Phaser.GameObjects.Rectangle; icon: Phaser.GameObjects.Image; count?: Label; itemAtual?: string | null };

export interface InventoryWorld {
  playing: boolean;
  progress: Progress;
  selectedAmmo: AmmoId | null;
  rangedWeapon?: RangedWeapon;
  damage: number;
  defense: number;
  canTrade(shop: Shop): boolean;
  sell(index: number, shop: Shop): void;
  equip(index: number, slot: Slot): boolean;
  selectAmmo(id: AmmoId): void;
  say(text: string): void;
  save(): void;
  buy(id: string, shop: Shop): void;
  unequip(slot: Slot): void;
  /** Poções: atalhos F1–F3 (arrastar da mochila para um deles). */
  consumables?: Pick<Consumables, 'atalho' | 'atribuirAtalho'>;
}

export interface InventoryPanelRenderer {
  scene: Phaser.Scene;
  open(mode: 'bag' | 'trade'): Phaser.GameObjects.Container;
  closeModal(): void;
  label(x: number, y: number, text: string, size?: number, color?: number): Label;
  box(x: number, y: number, width: number, height: number, color?: number, stroke?: number): Phaser.GameObjects.Rectangle;
  button(x: number, y: number, width: number, title: string, run: () => void, primary?: boolean): Phaser.GameObjects.Container;
}

const ivory = 0xf3e5c3;
const gold = 0xd9ad66;
const muted = 0xa0ad97;

/** Painel da mochila e das lojas. Estado visual e interações ficam no ciclo da UIScene. */
export class InventoryPanel {
  private readonly bagCells: Cell[] = [];
  private tooltip?: Phaser.GameObjects.Container;
  private inventoryDetails?: Label;
  private mode: 'bag' | 'trade' | null = null;
  private readonly mochila: InventarioHeroi;

  constructor(private readonly ui: InventoryPanelRenderer, private readonly world: InventoryWorld) {
    this.mochila = new InventarioHeroi(ui.scene, world, ui.closeModal);
  }

  toggleBag(): void {
    if (this.mode === 'bag') this.ui.closeModal();
    else if (this.world.playing) {
      const camada = this.ui.open('bag');
      this.mode = 'bag';
      this.mochila.abrir(camada);
    }
  }

  openTrade(shop: Shop): void {
    if (shop === 'mercador' && this.world.canTrade(shop)) this.trade(shop);
  }

  close(): void {
    this.hideTooltip();
    this.mode = null;
    this.bagCells.length = 0;
    this.inventoryDetails = undefined;
  }

  update(): void {
    if (this.mode === 'bag') this.mochila.atualizar();
    else if (this.mode === 'trade') this.refreshInventory();
  }

  private trade(shop: Shop): void {
    const { scene } = this.ui;
    const layer = this.ui.open('trade');
    this.mode = 'trade';
    layer.add([
      scene.add.image(240, 134, 'arte-loja').setDisplaySize(346, 223),
      pixelFrame(scene, 82, 40, 316, 189).setAlpha(0.98),
      this.ui.label(96, 49, 'Alda, loja de poções', 13, gold),
      this.ui.label(96, 68, 'Clique no estoque para comprar; na mochila, para vender.', 8, muted),
      this.ui.button(363, 45, 23, 'X', () => this.ui.closeModal()),
      this.ui.label(96, 86, 'MOCHILA', 9, gold),
      this.ui.label(216, 86, 'POÇÕES', 9, gold)
    ]);
    this.inventoryDetails = this.ui.label(96, 207, '', 9, muted);
    layer.add(this.inventoryDetails);
    for (let i = 0; i < bagSize; i++) {
      const x = 96 + (i % 4) * 26;
      const y = 101 + Math.floor(i / 4) * 20;
      const cell = this.cell(x, y, () => getItem(this.world.progress.mochila[i] ?? ''));
      cell.count = this.ui.label(x + 22, y + 10, '', 8).setOrigin(1, 0);
      layer.add([cell.hit, cell.icon, cell.count]);
      this.bagCells.push(cell);
      cell.hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) this.world.sell(i, shop);
      });
    }
    stock(shop).forEach((item, index) => {
      const y = 99 + index * 17;
      const hit = this.ui.box(215, y, 168, 16, 0x362922, 0x795c40).setInteractive({ useHandCursor: true });
      const icon = showItemIcon(scene.add.image(225, y + 8, 'items', item.icone), item);
      const label = this.ui.label(235, y + 1, `${item.nome}  ${item.preco} ou.`, 8);
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) this.world.buy(item.id, shop); });
      hit.on('pointerover', () => hit.setFillStyle(0x614531));
      hit.on('pointerout', () => hit.setFillStyle(0x362922));
      layer.add([hit, icon, label]);
    });
    this.refreshInventory();
  }

  private cell(x: number, y: number, item: () => Item | undefined): Cell {
    const hit = this.ui.box(x, y, 23, 18, 0x362922, 0x74573b).setInteractive({ useHandCursor: true });
    const icon = this.ui.scene.add.image(x + 11, y + 9, 'items').setVisible(false);
    hit.on('pointerover', (pointer: Phaser.Input.Pointer) => {
      hit.setStrokeStyle(1, gold);
      const current = item();
      if (current) this.showTooltip(pointer, current);
    });
    hit.on('pointerout', () => {
      hit.setStrokeStyle(1, 0x74573b);
      this.hideTooltip();
    });
    return { hit, icon };
  }

  private uiPoint(pointer: Phaser.Input.Pointer): Phaser.Math.Vector2 {
    return this.ui.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  private showTooltip(pointer: Phaser.Input.Pointer, item: Item): void {
    this.hideTooltip();
    const point = this.uiPoint(pointer);
    const x = Math.min(point.x + 10, 355);
    const y = Math.min(point.y + 12, 239);
    this.tooltip = this.ui.scene.add.container(x, y, [
      this.ui.box(0, 0, 122, 28, 0x172322, gold),
      this.ui.label(5, 2, item.nome, 9, item.cor),
      this.ui.label(5, 14, item.disparo
        ? `Ataque +${item.ataque}  Alcance ${item.disparo.range}`
        : `Ataque +${item.ataque}  Defesa +${item.defesa}`, 8, ivory)
    ]).setDepth(24);
  }

  private hideTooltip(): void {
    this.tooltip?.destroy();
    this.tooltip = undefined;
  }

  private refreshInventory(): void {
    const progress = this.world.progress;
    const update = (cell: Cell, id?: string | null) => {
      if (cell.itemAtual === (id ?? null)) return;
      cell.itemAtual = id ?? null;
      const item = id ? getItem(id) : undefined;
      showItemIcon(cell.icon, item).setScale(1).setVisible(Boolean(item));
    };
    this.bagCells.forEach((cell, index) => {
      update(cell, progress.mochila[index]);
      const quantidade = quantidadeNoEspaco(progress, index);
      const empilha = getItem(progress.mochila[index] ?? '')?.tipo === 'consumivel';
      cell.count?.setText(empilha && quantidade > 0 ? String(quantidade) : '');
    });
    this.inventoryDetails?.setText(`Ouro ${progress.ouro}  Ataque ${this.world.damage}  Defesa ${this.world.defense}`);
  }
}
