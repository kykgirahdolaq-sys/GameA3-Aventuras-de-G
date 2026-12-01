import Phaser from 'phaser';
import { chefes } from '../config/chefes';
import type { BossHud } from '../systems/BossEncounter';
import type { BossStatus, BossStatusGeral } from '../systems/SceneGetters';
import { pixelFrame } from './PixelFrame';

const width = 202;
const height = 41;
const barX = 10;
const barWidth = 182;

/** Converte o status antigo (Varkhaz/Velak) no status genérico, até o BossEncounter publicar o novo. */
export function statusGeralDe(status: BossStatus): BossStatusGeral {
  const cfg = chefes[status.id];
  return {
    id: status.id, nome: cfg.nome.toUpperCase(), titulo: cfg.titulo,
    life: status.life, total: status.total,
    phase: status.phase, phases: cfg.fases.length,
    // A barra do Velak é por fase (zera e enche a cada fase): marcas não fazem sentido.
    marks: status.id === 'velak' ? [] : cfg.fases.slice(1).map(fase => fase.aPartirDe),
    cor: cfg.cor
  };
}

/** Barra de vida genérica de chefe: nome, título, vida, marcas de fase e "FASE n/N" (1 a 4 fases). */
export class BossBar implements BossHud {
  private readonly layer: Phaser.GameObjects.Container;
  private readonly life: Phaser.GameObjects.Graphics;
  private readonly name: Phaser.GameObjects.BitmapText;
  private readonly info: Phaser.GameObjects.BitmapText;
  private signature = '';

  constructor(scene: Phaser.Scene) {
    const frame = pixelFrame(scene, 0, 0, width, height);
    this.name = scene.add.bitmapText(width / 2, 4, 'pixel', '', 13).setOrigin(0.5, 0);
    scene.tweens.add({ targets: this.name, alpha: 0.7, duration: 900, yoyo: true, repeat: -1 });
    this.info = scene.add.bitmapText(width / 2, 17, 'pixel-8', '', 8).setOrigin(0.5, 0);
    this.life = scene.add.graphics();
    this.layer = scene.add.container(139, 4, [frame, this.name, this.info, this.life]).setVisible(false);
  }

  mostrar(status: BossStatusGeral): void {
    this.layer.setVisible(true);
    this.atualizar(status);
  }

  atualizar(status: BossStatusGeral): void {
    this.layer.setVisible(true);
    const { life, total, phase, phases, marks, cor } = status;
    const signature = `${status.id}|${life}|${total}|${phase}|${phases}|${marks.join(',')}`;
    if (signature === this.signature) return;
    this.signature = signature;
    this.name.setText(status.nome).setTint(cor.titulo);
    this.info.setText(`FASE ${phase}/${phases} · ${life}/${total}`).setTint(cor.titulo);
    const fill = Math.round(barWidth * Phaser.Math.Clamp(total > 0 ? life / total : 0, 0, 1));
    this.life.clear().fillStyle(0x292552).fillRect(barX, 29, barWidth, 7);
    this.life.fillStyle(cor.barra).fillRect(barX, 29, fill, 5);
    this.life.fillStyle(0xdce6e9).fillRect(barX, 29, fill, 1);
    this.life.fillStyle(0xf3e5c3);
    for (const mark of marks) this.life.fillRect(barX + Math.round(barWidth * Phaser.Math.Clamp(mark, 0, 1)), 27, 1, 11);
  }

  esconder(): void {
    this.layer.setVisible(false);
    this.signature = '';
  }
}
