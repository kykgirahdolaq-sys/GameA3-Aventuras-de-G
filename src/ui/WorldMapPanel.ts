import Phaser from 'phaser';
import { plazaCaption, type EstadoPortal, type PortalPlazaItem } from './PortalPlaza';

const ivory = 0xf3e5c3;
const gold = 0xd9ad66;
const muted = 0xa0ad97;
const edge = 0x806244;

const stateText: Record<EstadoPortal, { texto: string; cor: number }> = {
  vencida: { texto: 'Vencida', cor: 0x91d5c1 },
  aberta: { texto: 'Aberta', cor: gold },
  trancada: { texto: 'Trancada', cor: muted },
  embreve: { texto: 'Em breve', cor: 0x6b6670 }
};

/** Painel do mapa geral (M): Vila de Adriel e a lista das 12 arenas. */
export function buildWorldMapPanel(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Container,
  items: readonly PortalPlazaItem[],
  onClose: () => void
): void {
  const text = (x: number, y: number, value: string, color = ivory, size = 8) =>
    scene.add.bitmapText(x, y, size <= 9 ? `pixel-${size}` : 'pixel', value, size).setTint(color);
  const box = (x: number, y: number, w: number, h: number, fill: number, stroke = edge) =>
    scene.add.rectangle(x, y, w, h, fill).setOrigin(0).setStrokeStyle(1, stroke);

  layer.add([box(64, 25, 352, 221, 0x251b18), text(82, 32, 'VILA DE ADRIEL', gold, 14)]);
  const close = box(377, 31, 23, 22, 0x392821).setInteractive({ useHandCursor: true });
  close.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) onClose(); });
  layer.add([close, text(388, 38, 'X', ivory, 10).setOrigin(0.5, 0)]);
  const won = items.filter(item => item.estado === 'vencida').length;
  layer.add(text(82, 56, `Arenas vencidas: ${won}/${items.length}`, ivory));

  const ordered = [...items].sort((a, b) => a.ordem - b.ordem);
  ordered.forEach((item, index) => {
    const x = 82 + Math.floor(index / 6) * 161;
    const y = 74 + (index % 6) * 27;
    const info = stateText[item.estado];
    layer.add([
      box(x, y, 153, 24, item.estado === 'aberta' ? 0x51402b : 0x2d211b, item.estado === 'aberta' ? gold : edge),
      text(x + 6, y + 4, `${item.ordem}. ${item.estado === 'embreve' ? 'EM BREVE' : item.rotulo}`, item.estado === 'embreve' ? muted : ivory)
        .setScale(1),
      text(x + 6, y + 14, item.estado === 'trancada' ? plazaCaption(item, ordered) : info.texto, info.cor)
    ]);
  });
}
