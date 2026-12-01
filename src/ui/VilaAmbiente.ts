import { desenharPraca } from './PracaAmbiente';
import Phaser from 'phaser';

interface Ponto { x: number; y: number }
interface DadosAmbiente {
  luzes: (Ponto & { r: number; forte: boolean })[];
  fumacas: Ponto[];
  chispas: Ponto[];
  bandeiras: (Ponto & { cor: number; curta?: boolean })[];
  placas: (Ponto & { texto: string })[];
  chamas: Ponto[];
}

/**
 * Arte e vida da Vila de Adriel: o chão assado, os adereços e os galhos (vila-chao/frente/copas), as janelas e lanternas acesas,
 * a fumaça das chaminés, as chispas da forja, as bandeiras e as placas das casas. Os dados vêm de `cidade-ambiente.json`,
 * gerado por `scripts/arte/vila-adriel.mjs`. Só desenha: nada aqui mexe em regra, save ou colisão.
 */
export class VilaAmbiente {
  constructor(private readonly scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap) {
    const dados = scene.cache.json.get('cidade-ambiente') as DadosAmbiente | undefined;
    // O chão em tiles é substituído pelo chão assado (mesmo tamanho, mesmo lugar); a colisão continua nos tiles.
    map.getLayer('chao')?.tilemapLayer.setVisible(false);
    scene.add.image(0, 0, 'vila-chao').setOrigin(0).setDepth(-90);
    const { caixa } = scene.cache.json.get('praca-ambiente');
    for (const [key, depth] of [['vila-frente', -70], ['vila-copas', 1300]] as const) {
      for (const [x, y, w, h] of [[0, 0, caixa.x, caixa.altura], [0, caixa.altura, map.widthInPixels, map.heightInPixels - caixa.altura]]) {
        scene.add.image(0, 0, key).setOrigin(0).setDepth(depth).setCrop(x, y, w, h);
      }
    }
    desenharPraca(scene);
    if (dados) this.animar(dados);
  }

  private animar(d: DadosAmbiente): void {
    const { scene } = this;
    for (const [i, luz] of d.luzes.entries()) {
      const tamanho = (luz.forte ? 30 : 22) + luz.r * 3;
      const brilho = scene.add.image(luz.x, luz.y, 'luz-pixel').setDisplaySize(tamanho, tamanho).setTint(luz.forte ? 0xffa040 : 0xffc779)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(-60).setAlpha(luz.forte ? 0.36 : 0.26);
      scene.tweens.add({
        targets: brilho, alpha: luz.forte ? 0.55 : 0.4, duration: 420 + (i * 97) % 520, delay: (i * 131) % 700,
        yoyo: true, repeat: -1, ease: 'Sine.InOut'
      });
    }
    for (const [i, chama] of d.chamas.entries()) {
      const { caixa } = scene.cache.json.get('praca-ambiente');
      const naPraca = chama.x >= caixa.x && chama.x < caixa.x + caixa.largura && chama.y >= caixa.y && chama.y < caixa.y + caixa.altura;
      if (naPraca) continue;
      const diametro = 46;
      const brilho = scene.add.image(chama.x, chama.y, 'luz-pixel').setDisplaySize(diametro, diametro).setTint(0xffb347)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(-55).setAlpha(0.3);
      scene.tweens.add({ targets: brilho, alpha: 0.5, scale: brilho.scale * 1.12, duration: 300 + (i * 53) % 300, yoyo: true, repeat: -1 });
      const ponta = scene.add.rectangle(chama.x, chama.y + 2, 2, 3, 0xffd27a).setDepth(-54);
      scene.tweens.add({ targets: ponta, scaleY: 1.8, alpha: 0.7, duration: 170 + (i * 37) % 120, yoyo: true, repeat: -1 });
    }
    if (!scene.textures.exists('fumaca-pixel')) {
      const g = scene.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1).fillCircle(4, 4, 4);
      g.generateTexture('fumaca-pixel', 8, 8);
      g.destroy();
    }
    for (const f of d.fumacas) {
      scene.add.particles(f.x, f.y, 'fumaca-pixel', {
        lifespan: 3400, speedY: { min: -22, max: -14 }, speedX: { min: 3, max: 10 }, frequency: 650,
        scale: { start: 0.5, end: 1.8 }, alpha: { start: 0.5, end: 0 }, tint: 0x9aa0ad
      }).setDepth(1250);
    }
    for (const c of d.chispas) {
      scene.add.particles(c.x, c.y, 'luz-pixel', {
        lifespan: 900, speed: { min: 8, max: 26 }, angle: { min: 235, max: 305 }, frequency: 480,
        scale: { start: 0.05, end: 0.01 }, alpha: { start: 1, end: 0 }, tint: 0xffa040, blendMode: 'ADD'
      }).setDepth(-50);
    }
    const { caixa } = scene.cache.json.get('praca-ambiente');
    for (const b of d.bandeiras) if (b.x < caixa.x || b.y >= caixa.altura) this.bandeira(b.x, b.y, b.cor, b.curta ? 12 : 20);
    for (const p of d.placas) this.placa(p.x, p.y, p.texto);
  }

  /** Bandeira de 2 px em faixas verticais que ondulam; redesenha a cada 90 ms. */
  private bandeira(x: number, y: number, cor: number, comprimento: number): void {
    const g = this.scene.add.graphics().setDepth(-65);
    let fase = x % 7;
    const desenhar = () => {
      g.clear();
      for (let i = 0; i < comprimento; i += 2) {
        const altura = Math.max(2, Math.round(10 * (1 - i / (comprimento * 1.15))));
        const onda = Math.round(Math.sin(fase + i * 0.45) * (1 + i / 9));
        g.fillStyle(cor, 1).fillRect(x + i, y + onda, 2, altura);
        g.fillStyle(0x000000, 0.18).fillRect(x + i, y + onda + altura - 2, 2, 2);
      }
      fase += 0.55;
    };
    desenhar();
    this.scene.time.addEvent({ delay: 90, loop: true, callback: desenhar });
  }

  /** Poste de madeira com uma placa e o nome do lugar; (x, y) é o pé do poste. */
  private placa(x: number, y: number, texto: string): void {
    const { scene } = this;
    const topo = y - 26;
    const letras = scene.add.bitmapText(x, topo, 'pixel-8', texto, 8).setOrigin(0.5).setTint(0xffe1a5).setDepth(-44);
    const largura = Math.ceil(letras.width) + 8;
    scene.add.rectangle(x, y - 10, 3, 22, 0x6b4a32).setDepth(-46);
    scene.add.rectangle(x, topo, largura, 12, 0x4d3626).setStrokeStyle(1, 0x8a6544).setDepth(-45);
  }
}
