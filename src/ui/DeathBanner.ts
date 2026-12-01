import Phaser from 'phaser';
import { getGameEventBus } from '../systems/GameEventBus';
import { telaMorte } from '../config/death';
import { ControleMorte } from './ControleMorte';

export interface DadosDaMorte { xpPerdido: number; ouroPerdido: number; jaTinhaMarca: boolean }
type Botao = (x: number, y: number, width: number, title: string, run: () => void, primary?: boolean) => Phaser.GameObjects.Container;

const ivory = 0xf3e5c3;
const profundidade = 100;

/**
 * Tela de morte: o jogo escurece aos poucos, o letreiro (imagem `letreiro-morte`) entra com fade e zoom, a música toca uma vez,
 * e só depois aparecem a perda, a Marca da Queda e o botão. Só desenha; a regra e o save são do Back. Tempos em `config/death.ts`.
 */
export class DeathBanner {
  private camada?: Phaser.GameObjects.Container;
  private fechando = false;
  private pronto = false;
  private avisar = false;
  private readonly controle: ControleMorte;

  constructor(private readonly scene: Phaser.Scene, private readonly botao: Botao, mudo: () => boolean = () => false) {
    this.controle = new ControleMorte(volume => { scene.sound.play('morte-som', { volume }); }, mudo);
    const bus = getGameEventBus(scene.game);
    bus.on('heroi-morreu', this.mostrar, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      bus.off('heroi-morreu', this.mostrar, this);
      this.camada?.destroy();
      this.camada = undefined;
      this.controle.encerrar();
      scene.input.keyboard?.off('keydown', this.tecla, this);
    });
  }

  get aberto(): boolean { return Boolean(this.camada); }

  mostrar = (dados: DadosDaMorte, avisar = true): void => {
    if (this.camada) return;
    const s = this.scene;
    this.controle.iniciar();
    this.fechando = false;
    this.pronto = false;
    this.avisar = avisar;
    const veu = s.add.rectangle(0, 0, 480, 270, 0x050204, 1).setOrigin(0).setAlpha(0).setInteractive();

    const titulo = s.add.container(240, 100).setScale(telaMorte.letreiroZoomInicial).setAlpha(0);
    let brilho: Phaser.GameObjects.Image | undefined;
    if (s.textures.exists('letreiro-morte')) {
      s.textures.get('letreiro-morte').setFilter(Phaser.Textures.FilterMode.LINEAR);
      const quadro = s.textures.getFrame('letreiro-morte');
      const largura = telaMorte.letreiroLargura, altura = largura * quadro.height / quadro.width;
      const imagem = s.add.image(0, 0, 'letreiro-morte').setDisplaySize(largura, altura);
      brilho = s.add.image(0, 0, 'letreiro-morte').setDisplaySize(largura, altura).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff3020).setAlpha(0);
      titulo.add([imagem, brilho]);
    }
    const brasas = Array.from({ length: telaMorte.brasas }, () =>
      s.add.rectangle(Phaser.Math.Between(110, 370), Phaser.Math.Between(110, 125), 1, 1, 0xff7a2a).setAlpha(0));

    const partes: string[] = [];
    if (dados.xpPerdido > 0) partes.push(`${dados.xpPerdido} XP`);
    if (dados.ouroPerdido > 0) partes.push(`${dados.ouroPerdido} ouro`);
    const perda = partes.length ? s.add.bitmapText(240, 164, 'pixel-9', `Perdeu ${partes.join(' e ')}`, 9).setTint(ivory).setOrigin(0.5) : undefined;
    const marca = s.add.bitmapText(240, 177, 'pixel-8', dados.jaTinhaMarca ? 'A Marca da Queda continua em você.' : 'Você recebeu a Marca da Queda.', 8)
      .setTint(0xc4cdbb).setOrigin(0.5);
    const voltar = this.botao(189, 192, 102, 'Voltar à vila', () => this.fechar(), true);
    const extras = [perda, marca, voltar].filter(Boolean) as Phaser.GameObjects.Container[];
    extras.forEach(o => o.setAlpha(0));

    this.camada = s.add.container(0, 0, [veu, ...brasas, titulo, ...extras]).setDepth(profundidade);
    s.tweens.add({ targets: veu, alpha: telaMorte.escurecerAlfa, duration: telaMorte.escurecerMs, ease: 'Sine.easeInOut' });
    s.tweens.add({
      targets: titulo, scale: 1, alpha: 1, delay: telaMorte.letreiroAtrasoMs, duration: telaMorte.letreiroEntradaMs, ease: 'Cubic.easeOut',
      onComplete: () => {
        if (brilho?.active) s.tweens.add({ targets: brilho, alpha: { from: telaMorte.brilhoMin, to: telaMorte.brilhoMax }, duration: telaMorte.brilhoPulsoMs, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    });
    // Brasas: sobem devagar e somem, sem piscar.
    brasas.forEach((b, i) => s.tweens.add({
      targets: b, y: b.y - Phaser.Math.Between(30, 70), alpha: { from: 0.8, to: 0 }, delay: telaMorte.letreiroAtrasoMs + i * 140,
      duration: Phaser.Math.Between(1400, 2400), repeat: -1, repeatDelay: Phaser.Math.Between(200, 900)
    }));
    s.tweens.add({ targets: extras, alpha: 1, duration: telaMorte.textosEntradaMs, delay: telaMorte.textosAtrasoMs, onComplete: () => { this.pronto = true; } });
    s.input.keyboard?.on('keydown', this.tecla, this);
  };

  private tecla(evento: KeyboardEvent): void {
    if (evento.code === 'Enter' || evento.code === 'Space' || evento.code === 'NumpadEnter') this.fechar();
  }

  private fechar(): void {
    const camada = this.camada;
    if (!camada || this.fechando || !this.pronto) return;
    this.fechando = true;
    this.scene.input.keyboard?.off('keydown', this.tecla, this);
    // Avisa o Back (uma vez): só agora a volta à vila acontece. A troca de cena destrói o painel, por isso o fade é curto.
    if (this.avisar) getGameEventBus(this.scene.game).emit('morte-confirmada', undefined);
    this.scene.tweens.add({
      targets: camada, alpha: 0, duration: 250,
      onComplete: () => { camada.destroy(); if (this.camada === camada) { this.camada = undefined; this.controle.encerrar(); } }
    });
  }
}
