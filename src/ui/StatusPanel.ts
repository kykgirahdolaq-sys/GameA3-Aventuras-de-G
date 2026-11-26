import type Phaser from 'phaser';
import { atributoIds, atributos } from '../config/atributos';
import { gastarPonto, resumo, type ComStats } from '../systems/stats';
import { pixelFrame } from './PixelFrame';

type Label = Phaser.GameObjects.BitmapText;

export interface StatusPanelRenderer {
  readonly scene: Phaser.Scene;
  open(): Phaser.GameObjects.Container;
  closeModal(): void;
  label(x: number, y: number, text: string, size?: number, color?: number): Label;
  button(x: number, y: number, width: number, title: string, run: () => void, primary?: boolean): Phaser.GameObjects.Container;
}

const ivory = 0xf3e5c3;
const gold = 0xd9ad66;
const muted = 0xa0ad97;

/** Tela de status (tecla C): lista simples com os números de `stats.resumo` e botões [+] nos 4 atributos. */
export class StatusPanel {
  constructor(private readonly ui: StatusPanelRenderer, private readonly progress: () => ComStats) {}

  show(): void {
    const r = resumo(this.progress());
    const layer = this.ui.open();
    const virgula = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
    layer.add([
      pixelFrame(this.ui.scene, 80, 28, 320, 214).setAlpha(0.98),
      this.ui.label(96, 38, 'STATUS', 14, gold),
      this.ui.label(96, 58, `Pontos livres: ${r.pontosLivres}`, 9, r.pontosLivres > 0 ? 0xffe28a : muted),
      this.ui.button(366, 34, 23, 'X', () => this.ui.closeModal())
    ]);
    const linhas: [string, string][] = [
      ['Nível', String(r.nivel)], ['XP', `${r.xp}/${r.xpProximo}`],
      ['Vida máx.', String(r.vidaMax)], ['Mana máx.', String(r.manaMax)],
      ['Dano', String(r.dano)], ['Defesa', String(r.defesa)],
      ['Crítico', `${r.criticoPct}%`], ['Recarga da esquiva', `${virgula(r.recargaEsquivaMs / 1000)} s`],
      ['Regen. de mana', `${virgula(r.regenMana)} / 2,2 s`]
    ];
    linhas.forEach(([nome, valor], i) => {
      const y = 76 + i * 12;
      layer.add([this.ui.label(96, y, nome, 8, muted), this.ui.label(260, y, valor, 8, ivory).setOrigin(1, 0)]);
    });
    atributoIds.forEach((id, i) => {
      const y = 76 + i * 28;
      const cheio = r.atributos[id] >= atributos.tetoPorAtributo;
      layer.add([
        this.ui.label(284, y + 6, `${atributos.nomes[id]} ${r.atributos[id]}`, 8, ivory),
        ...(r.pontosLivres > 0 && !cheio ? [this.ui.button(366, y, 23, '+', () => {
          if (gastarPonto(this.progress(), id)) this.show();
        }, true)] : [])
      ]);
    });
    layer.add(this.ui.label(96, 226, 'C ou Esc para fechar', 8, muted));
  }
}
