import Phaser from 'phaser';
import { debuffs, ehDebuff, MARCA_DA_QUEDA } from '../config/death';

const caveira = [
  '..XXXXXXXX..', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XX..XXXX..XX', 'XX..XXXX..XX',
  'XXXXX..XXXXX', '.XXXXXXXXXX.', '..XXXXXXXX..', '..X.X..X.X..', '..XXXXXXXX..'
];

/** Ícones de debuff em fila ao lado do HUD, desenhados em código; só mostram, não têm efeito. */
export class DebuffIcons {
  private ids = '';
  private readonly itens: Phaser.GameObjects.GameObject[] = [];
  private dica?: Phaser.GameObjects.Container;

  constructor(private readonly scene: Phaser.Scene, private readonly lerIds: () => readonly string[],
    private readonly x = 135, private readonly y = 22) {}

  update(): void {
    const atuais = this.lerIds().filter(ehDebuff);
    const chave = atuais.join(',');
    if (chave === this.ids) return;
    this.ids = chave;
    this.itens.splice(0).forEach(o => o.destroy());
    this.esconderDica();
    atuais.forEach((id, i) => this.itens.push(...this.desenhar(id, this.x + i * 19, this.y)));
  }

  private desenhar(id: keyof typeof debuffs, x: number, y: number): Phaser.GameObjects.GameObject[] {
    const s = this.scene;
    const g = s.add.graphics({ x, y });
    g.fillStyle(0x2a0a10).fillRect(0, 0, 16, 16).lineStyle(1, 0xc8102e).strokeRect(0.5, 0.5, 15, 15);
    caveira.forEach((linha, ly) => [...linha].forEach((c, lx) => {
      if (c === 'X') g.fillStyle(lx < 6 && ly < 3 ? 0xffe4dc : 0xf0c8c0).fillRect(2 + lx, 2 + ly, 1, 1);
    }));
    g.fillStyle(0xc8102e).fillRect(2, 13, 12, 1);
    const zona = s.add.zone(x, y, 16, 16).setOrigin(0).setInteractive();
    zona.on('pointerover', () => this.mostrarDica(id, x, y));
    zona.on('pointerout', () => this.esconderDica());
    return [g, zona];
  }

  private mostrarDica(id: keyof typeof debuffs, x: number, y: number): void {
    this.esconderDica();
    const s = this.scene;
    const d = debuffs[id];
    const nome = s.add.bitmapText(5, 4, 'pixel-8', d.nome, 8).setTint(0xffe28a);
    const texto = s.add.bitmapText(5, 15, 'pixel-8', d.descricao, 8).setTint(0xf3e5c3).setMaxWidth(150, 32);
    const largura = Math.max(nome.width, texto.width) + 10;
    const fundo = s.add.rectangle(0, 0, largura, texto.y + texto.height + 5, 0x251b18).setOrigin(0).setStrokeStyle(1, 0xc8102e);
    this.dica = s.add.container(x, y + 19, [fundo, nome, texto]).setDepth(90);
  }

  private esconderDica(): void { this.dica?.destroy(); this.dica = undefined; }
}

/** Atalho de teste (F8): põe ou tira a Marca da Queda do save de teste. */
export function alternarMarca(lista: string[]): string {
  const i = lista.indexOf(MARCA_DA_QUEDA);
  if (i >= 0) lista.splice(i, 1); else lista.push(MARCA_DA_QUEDA);
  return i >= 0 ? 'Marca da Queda removida (teste).' : 'Marca da Queda aplicada (teste).';
}
