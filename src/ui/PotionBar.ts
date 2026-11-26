import Phaser from 'phaser';
import { getItem } from '../config/items';
import { consumiveis } from '../config/consumiveis';
import type { Consumables } from '../systems/Consumables';
import { showItemIcon } from '../systems/SwordAura';

const ivory = 0xf3e5c3;
const gold = 0xd9ad66;
const verde = 0x8fd06a;
const largura = 21;
const altura = 20;
const passo = 23;

type Label = Phaser.GameObjects.BitmapText;
interface Espaco {
  fundo: Phaser.GameObjects.Rectangle;
  icone: Phaser.GameObjects.Image;
  recarga: Phaser.GameObjects.Rectangle;
  quantidade: Label;
  sombra: Label;
}

/** Barra de 5 atalhos de poção (F1–F5) do HUD: ícone, quantidade, tecla, recarga e veneno. */
export class PotionBar {
  private readonly espacos: Espaco[] = [];
  private readonly veneno: Label;

  constructor(private readonly scene: Phaser.Scene, private readonly poções: () => Consumables | undefined,
    private readonly x = 351, private readonly y = 180) {
    const rotulo = (x: number, y: number, texto: string, cor: number) =>
      scene.add.bitmapText(x, y, 'pixel-8', texto, 8).setTint(cor);
    this.veneno = rotulo(x + passo * (consumiveis.atalhos - 1) + largura, y - 10, 'ENVENENADO', verde).setOrigin(1, 0).setVisible(false);
    for (let i = 0; i < consumiveis.atalhos; i++) {
      const ex = x + i * passo;
      const fundo = scene.add.rectangle(ex, y, largura, altura, 0x362922).setOrigin(0).setStrokeStyle(1, 0x74573b)
        .setInteractive({ useHandCursor: true });
      fundo.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        const poções = this.poções();
        if (!poções) return;
        if (pointer.rightButtonDown()) poções.atribuirAtalho(i, null);
        else if (pointer.leftButtonDown()) poções.usarAtalho(i);
      });
      const icone = scene.add.image(ex + largura / 2, y + altura / 2, 'items').setVisible(false);
      const recarga = scene.add.rectangle(ex + 1, y + altura - 1, largura - 2, 0, 0x120c0b, 0.72).setOrigin(0, 1);
      const sombra = rotulo(ex + largura, y + altura - 8, '', 0x120c0b).setOrigin(1, 0);
      const quantidade = rotulo(ex + largura - 1, y + altura - 9, '', ivory).setOrigin(1, 0);
      rotulo(ex + largura / 2 - 5, y + altura + 1, `F${i + 1}`, gold);
      this.espacos.push({ fundo, icone, recarga, quantidade, sombra });
    }
  }

  /** Índice do atalho sob o ponto (coordenadas da UI), ou -1. Usado ao soltar um item da mochila. */
  atalhoEm(px: number, py: number): number {
    return this.espacos.findIndex(({ fundo }) => fundo.getBounds().contains(px, py));
  }

  /** Eleva a barra acima do véu dos painéis (para soltar itens nela) ou a devolve ao fundo. */
  setDepth(depth: number): void {
    for (const { fundo, icone, recarga, quantidade, sombra } of this.espacos) {
      [fundo, icone, recarga, sombra, quantidade].forEach(objeto => objeto.setDepth(depth));
    }
  }

  update(): void {
    const poções = this.poções();
    if (!poções) return;
    const restante = poções.recargaRestante();
    const envenenado = poções.envenenado;
    this.veneno.setVisible(envenenado && Math.floor(this.scene.time.now / 400) % 2 === 0);
    this.espacos.forEach((espaco, i) => {
      const id = poções.atalho(i);
      const item = id ? getItem(id) : undefined;
      const unidades = item ? poções.quantidade(i) : 0;
      showItemIcon(espaco.icone, item).setVisible(Boolean(item)).setAlpha(unidades > 0 ? 1 : 0.35);
      const texto = item ? String(unidades) : '';
      espaco.quantidade.setText(texto).setTint(unidades > 0 ? ivory : 0xff9c88);
      espaco.sombra.setText(texto);
      const pronta = restante <= 0 || !item;
      espaco.recarga.setSize(largura - 2, pronta ? 0 : Math.ceil((altura - 2) * restante / consumiveis.recargaMs));
      const salva = envenenado && item?.consumivel?.efeito === 'antidoto';
      espaco.fundo.setStrokeStyle(1, salva ? verde : 0x74573b);
    });
  }
}
