import Phaser from 'phaser';
import { ammoIds, ammunition, type AmmoId, type RangedWeapon } from '../config/ranged';
import { getItem, stock, slots, type Item, type Slot, type Shop } from '../config/items';
import { bagSize, type Progress } from '../systems/progress';
import { pixelFrame } from './PixelFrame';
import { showItemIcon } from '../systems/SwordAura';
import { quantidadeNoEspaco, type Consumables } from '../systems/Consumables';
import { consumiveis } from '../config/consumiveis';

type Label = Phaser.GameObjects.BitmapText;
type Cell = { hit: Phaser.GameObjects.Rectangle; icon: Phaser.GameObjects.Image; count?: Label };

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
  buyAmmo(id: AmmoId): void;
  selectAmmo(id: AmmoId): void;
  say(text: string): void;
  buy(id: string, shop: Shop): void;
  unequip(slot: Slot): void;
  /** Poções: atalhos F1–F5 (arrastar da mochila para um deles). */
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
  private readonly gearCells = new Map<Slot, Cell>();
  private readonly ammoRows = new Map<AmmoId, Label>();
  private readonly shortcutCells: Cell[] = [];
  private tooltip?: Phaser.GameObjects.Container;
  private dragIcon?: Phaser.GameObjects.Image;
  private inventoryDetails?: Label;
  private mode: 'bag' | 'trade' | null = null;

  constructor(private readonly ui: InventoryPanelRenderer, private readonly world: InventoryWorld) {}

  toggleBag(): void {
    if (this.mode === 'bag') this.ui.closeModal();
    else if (this.world.playing) this.inventory('bag');
  }

  openTrade(shop: Shop): void {
    if (this.world.canTrade(shop)) this.inventory('trade', shop, false, 0);
  }

  close(): void {
    this.hideTooltip();
    this.dragIcon?.destroy();
    this.dragIcon = undefined;
    this.mode = null;
    this.bagCells.length = 0;
    this.gearCells.clear();
    this.shortcutCells.length = 0;
    this.ammoRows.clear();
    this.inventoryDetails = undefined;
  }

  update(): void {
    if (this.mode) this.refreshInventory();
  }

  private inventory(mode: 'bag' | 'trade', shop?: Shop, showAmmo = false, page = 0): void {
    const { scene } = this.ui;
    const layer = this.ui.open(mode);
    this.mode = mode;
    const hasAmmoTab = !shop || shop === 'ferreiro';
    layer.add([
      scene.add.image(240, 134, shop ? 'arte-loja' : 'arte-menu').setDisplaySize(346, 223),
      pixelFrame(scene, 82, 40, 316, 189).setAlpha(0.98),
      this.ui.label(96, 49, shop === 'ferreiro' ? 'Bram, ferreiro de armas' : shop ? 'Alda, loja de itens' : 'Inventário', 13, gold),
      this.ui.label(96, 68, shop ? 'Clique no estoque para comprar; na mochila, para vender.' : 'Arraste para equipar ou para os atalhos F1 a F5.', 8, muted),
      this.ui.button(363, 45, 23, 'X', () => this.ui.closeModal()),
      this.ui.label(96, 86, 'MOCHILA', 9, gold),
      this.ui.label(216, 86, showAmmo ? (shop ? 'ESTOQUE' : 'ALJAVA') : shop ? 'MERCADORIAS' : 'EQUIPAMENTO', 9, gold)
    ]);
    if (hasAmmoTab) {
      const nextTab = showAmmo ? (shop ? 'Armas' : 'Equipar') : 'Munição';
      layer.add(this.ui.button(315, 76, 69, nextTab, () => this.inventory(mode, shop, !showAmmo, page)));
    }
    if (!shop && !showAmmo) {
      layer.add(scene.add.image(148, 150, 'arte-mochila').setDisplaySize(115, 105).setAlpha(0.48));
      layer.add(scene.add.image(284, 146, 'arte-equipamento').setDisplaySize(152, 104).setAlpha(0.33));
    }
    this.inventoryDetails = this.ui.label(96, 207, '', 9, muted);
    layer.add(this.inventoryDetails);
    for (let i = 0; i < bagSize; i++) {
      const x = 96 + (i % 4) * 26;
      const y = 101 + Math.floor(i / 4) * 20;
      const cell = this.cell(x, y, () => {
        const id = this.world.progress.mochila[i];
        return id ? getItem(id) : undefined;
      });
      cell.count = this.ui.label(x + 22, y + 10, '', 8).setOrigin(1, 0);
      layer.add([cell.hit, cell.icon, cell.count]);
      this.bagCells.push(cell);
      if (shop) {
        cell.hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (pointer.leftButtonDown()) this.world.sell(i, shop);
        });
      } else {
        scene.input.setDraggable(cell.hit);
        cell.hit.on('dragstart', (pointer: Phaser.Input.Pointer) => {
          const id = this.world.progress.mochila[i];
          if (!id) return;
          this.hideTooltip();
          const point = this.uiPoint(pointer);
          this.dragIcon = showItemIcon(scene.add.image(point.x, point.y, 'items'), getItem(id)).setDepth(25);
        });
        cell.hit.on('drag', (pointer: Phaser.Input.Pointer) => {
          const point = this.uiPoint(pointer);
          this.dragIcon?.setPosition(point.x, point.y);
        });
        cell.hit.on('dragend', (pointer: Phaser.Input.Pointer) => {
          if (!this.dragIcon) return;
          this.dragIcon.destroy();
          this.dragIcon = undefined;
          const point = this.uiPoint(pointer);
          for (const [slot, target] of this.gearCells) {
            if (target.hit.getBounds().contains(point.x, point.y)) {
              this.world.equip(i, slot);
              return;
            }
          }
          const atalho = this.shortcutCells.findIndex(target => target.hit.getBounds().contains(point.x, point.y));
          const id = this.world.progress.mochila[i];
          if (atalho >= 0 && id) {
            if (!this.world.consumables?.atribuirAtalho(atalho, id)) this.world.say('Só poções e antídotos vão para os atalhos.');
            else this.world.say(`${getItem(id)?.nome} no atalho F${atalho + 1}.`);
          }
        });
      }
    }
    if (!shop && this.world.consumables) {
      for (let a = 0; a < consumiveis.atalhos; a++) {
        const x = 272 + a * 22;
        const cell = this.cell(x, 203, () => {
          const id = this.world.consumables?.atalho(a);
          return id ? getItem(id) : undefined;
        });
        cell.hit.setSize(21, 18);
        cell.hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (pointer.leftButtonDown() && this.world.consumables?.atalho(a)) this.world.consumables.atribuirAtalho(a, null);
        });
        cell.icon.setX(x + 10);
        this.shortcutCells.push(cell);
        layer.add([cell.hit, cell.icon, this.ui.label(x + 5, 222, `F${a + 1}`, 8, gold)]);
      }
    }
    if (showAmmo) {
      ammoIds.forEach((id, index) => {
        const ammo = ammunition[id];
        const y = 100 + index * 17;
        const hit = this.ui.box(215, y, 168, 16, 0x362922, 0x795c40).setInteractive({ useHandCursor: true });
        const icon = scene.add.image(224, y + 8, 'municao-ui', ammo.frame);
        const label = this.ui.label(235, y + 1, '', 8);
        this.ammoRows.set(id, label);
        hit.on('pointerover', () => hit.setFillStyle(0x614531));
        hit.on('pointerout', () => hit.setFillStyle(0x362922));
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (!pointer.leftButtonDown()) return;
          if (shop) this.world.buyAmmo(id);
          else if (this.world.rangedWeapon?.family === ammo.family) this.world.selectAmmo(id);
          else this.world.say('Essa munição não é compatível com a arma equipada.');
        });
        layer.add([hit, icon, label]);
      });
    } else if (shop) {
      // Cinco mercadorias por página; a linha de baixo fica livre para o ouro e os atributos.
      const goods = stock(shop);
      const perPage = 5;
      const pages = Math.ceil(goods.length / perPage);
      const current = Math.min(page, pages - 1);
      if (pages > 1) {
        const turn = (step: number) => this.inventory(mode, shop, showAmmo, (current + step + pages) % pages);
        layer.add([
          this.ui.button(215, 184, 23, '<', () => turn(-1)),
          this.ui.label(299, 190, `Página ${current + 1} de ${pages}`, 8, muted).setOrigin(0.5, 0),
          this.ui.button(360, 184, 23, '>', () => turn(1))
        ]);
      }
      goods.slice(current * perPage, (current + 1) * perPage).forEach((item, index) => {
        const y = 99 + index * 17;
        const hit = this.ui.box(215, y, 168, 16, 0x362922, 0x795c40).setInteractive({ useHandCursor: true });
        const icon = showItemIcon(scene.add.image(225, y + 8, 'items', item.icone), item);
        const label = this.ui.label(235, y + 1, `${item.nome}  ${item.preco} ou.`, 8);
        hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) this.world.buy(item.id, shop); });
        hit.on('pointerover', () => hit.setFillStyle(0x614531));
        hit.on('pointerout', () => hit.setFillStyle(0x362922));
        layer.add([hit, icon, label]);
      });
    } else {
      slots.forEach((slot, index) => {
        const x = 216 + (index % 2) * 86;
        const y = 101 + Math.floor(index / 2) * 31;
        const cell = this.cell(x, y, () => {
          const id = this.world.progress.equipamento[slot];
          return id ? getItem(id) : undefined;
        });
        cell.hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (pointer.leftButtonDown()) this.world.unequip(slot);
        });
        this.gearCells.set(slot, cell);
        layer.add([cell.hit, cell.icon, this.ui.label(x + 28, y + 3, slot, 8, muted)]);
      });
    }
    this.refreshInventory();
  }

  private cell(x: number, y: number, item: () => Item | undefined): Cell {
    const hit = this.ui.box(x, y, 23, 18, 0x362922, 0x74573b).setInteractive({ useHandCursor: true });
    const icon = this.ui.scene.add.image(x + 11, y + 9, 'items').setVisible(false);
    hit.on('pointerover', (pointer: Phaser.Input.Pointer) => {
      hit.setStrokeStyle(1, gold);
      const current = item();
      if (current && !this.dragIcon) this.showTooltip(pointer, current);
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
      const item = id ? getItem(id) : undefined;
      showItemIcon(cell.icon, item).setVisible(Boolean(item));
    };
    this.bagCells.forEach((cell, index) => {
      update(cell, progress.mochila[index]);
      const quantidade = quantidadeNoEspaco(progress, index);
      const empilha = getItem(progress.mochila[index] ?? '')?.tipo === 'consumivel';
      cell.count?.setText(empilha && quantidade > 0 ? String(quantidade) : '');
    });
    this.shortcutCells.forEach((cell, index) => update(cell, this.world.consumables?.atalho(index)));
    this.gearCells.forEach((cell, slot) => update(cell, progress.equipamento[slot]));
    const selected = this.world.selectedAmmo;
    for (const [id, label] of this.ammoRows) {
      const ammo = ammunition[id];
      const count = progress.municao[id] ?? 0;
      const suffix = this.mode === 'trade' ? ` ${ammo.pack}x/${ammo.price} ou.` : ` x${count}`;
      label.setText(ammo.name + suffix).setTint(this.mode === 'bag' && selected === id ? gold : ivory);
    }
    this.inventoryDetails?.setText(`Ouro ${progress.ouro}  Ataque ${this.world.damage}  Defesa ${this.world.defense}`);
  }
}
