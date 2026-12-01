import Phaser from 'phaser';
import { ammunition } from '../config/ranged';
import { InterfaceHeroi } from '../ui/InterfaceHeroi';
import type { Shop } from '../config/items';
import { clearProgress, loadProgress, newProgress } from '../systems/progress';
import { BossBar, statusGeralDe } from '../ui/BossBar';
import { buildWorldMapPanel } from '../ui/WorldMapPanel';
import { defaultPlazaItems, type PlazaSource } from '../ui/PortalPlaza';
import type { GameScene } from './GameScene';
import { ROTULO_VERSAO } from '../config/versao';

const ivory = 0xf3e5c3;
import { pixelFrame } from '../ui/PixelFrame';
import { tickItemIcons } from '../systems/SwordAura';
import { qualities, saveGraphics } from '../systems/settings';
import { getGameEventBus } from '../systems/GameEventBus';
import { InventoryPanel } from '../ui/InventoryPanel';
import { DevToolsPanel } from '../ui/DevToolsPanel';
import { SkillTreePanel } from '../ui/SkillTreePanel';
import { ForjaPanel } from '../ui/ForjaPanel';
import { novaArvore } from '../systems/SkillTree';
import { DeathBanner } from '../ui/DeathBanner';
import { DebuffIcons, alternarMarca } from '../ui/DebuffIcons';

const gold = 0xd9ad66;
const muted = 0xa0ad97;
const panel = 0x251b18;
const edge = 0x806244;

type Label = Phaser.GameObjects.BitmapText;
export class UIScene extends Phaser.Scene {
  private world!: GameScene;
  private inventoryPanel!: InventoryPanel;
  private devToolsPanel!: DevToolsPanel;
  private skillTreePanel!: SkillTreePanel;
  private entrada?: Phaser.GameObjects.Image;
  private modal?: Phaser.GameObjects.Container;
  private mode: 'menu' | 'credits' | 'bag' | 'trade' | 'dev' | 'dev-items' | 'map' | 'pause' | 'skills' | 'forja' | null = null;
  private interfaceHeroi?: InterfaceHeroi;
  private avisoAte = 0;
  private message?: Label;
  private lastMessage = '';
  private logExpanded = false;
  private logPanel?: Phaser.GameObjects.NineSlice;
  private ammoHud?: Label;
  private ammoIcon?: Phaser.GameObjects.Image;
  private bossBar?: BossBar;
  private deathBanner?: DeathBanner;
  private debuffIcons?: DebuffIcons;
  private flightStatus?: Label;

  constructor() { super('UI'); }

  get blocksMovement(): boolean { return this.mode !== null || Boolean(this.deathBanner?.aberto); }

  create({ world, retornoPortal = false }: { world: GameScene; retornoPortal?: boolean }): void {
    this.world = world;
    this.mode = null;
    this.modal = undefined;
    this.inventoryPanel = new InventoryPanel({
      scene: this,
      open: mode => this.open(mode),
      closeModal: () => this.closeModal(),
      label: (x, y, text, size, color) => this.label(x, y, text, size, color),
      box: (x, y, width, height, color, stroke) => this.box(x, y, width, height, color, stroke),
      button: (x, y, width, title, run, primary) => this.button(x, y, width, title, run, primary)
    }, world);
    this.devToolsPanel = new DevToolsPanel({
      scene: this,
      open: mode => this.open(mode),
      closeModal: () => this.closeModal(),
      label: (x, y, text, size, color) => this.label(x, y, text, size, color),
      box: (x, y, width, height, color, stroke) => this.box(x, y, width, height, color, stroke),
      button: (x, y, width, title, run, primary) => this.button(x, y, width, title, run, primary)
    }, {
      getState: () => ({
        playing: world.playing,
        devMode: world.devMode,
        flying: world.flying,
        progress: world.progress
      }),
      repetirEntrada: () => this.mostrarEntrada(),
      devTravel: destination => world.devTravel(destination),
      restoreHero: () => world.restoreHero(),
      toggleFlight: () => world.toggleFlight(),
      returnToMenu: () => world.returnToMenu(),
      say: text => world.say(text),
      devItem: (id, equipNow) => world.devItem(id, equipNow),
      devAmmo: id => world.devAmmo(id),
      salaDoChefe: () => world.devSalaDoChefe(),
      destravarTodas: () => world.devDestravarTodas(),
      matarChefe: () => world.devMatarChefe(),
      subirNivel: () => world.devSubirNivel(),
      verTelaDeMorte: () => { this.deathBanner?.mostrar({ xpPerdido: 120, ouroPerdido: 35, jaTinhaMarca: false }, false); return 'Tela de morte (teste).'; },
      alternarMarca: () => alternarMarca(world.progress.debuffs)
    });
    this.skillTreePanel = new SkillTreePanel({
      scene: this,
      open: () => this.open('skills'),
      close: () => this.closeModal()
    }, {
      progress: () => world.progress,
      canEdit: () => world.canEditSkills && !this.deathBanner?.aberto,
      reset: () => {
        world.progress.arvore = novaArvore();
        world.classCombat.limparEfeitos();
      },
      save: () => {
        world.save();
        this.interfaceHeroi?.atualizarHabilidades();
      }
    });
    this.ammoHud = undefined;
    this.ammoIcon = undefined;
    this.bossBar = undefined;
    this.deathBanner = new DeathBanner(this, (x, y, w, title, run, primary) => this.button(x, y, w, title, run, primary), () => this.world.muted);
    this.debuffIcons = undefined;
    this.flightStatus = undefined;
    this.message = undefined;
    this.lastMessage = '';
    this.logExpanded = false;
    this.logPanel = undefined;
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.mode && pointer.rightButtonDown()) this.world.targetAtPointer(pointer);
    });
    this.input.keyboard!.addKey('I').on('down', () => {
      if (this.world.playing && (!this.mode || this.mode === 'bag')) this.toggleBag();
    });
    this.input.keyboard!.addKey('L').on('down', () => {
      if (!this.mode && this.world.playing) this.toggleLog();
    });
    this.input.keyboard!.addKey('K').on('down', () => {
      if (!this.editingText()) this.toggleSkills();
    });
    this.input.keyboard!.addKey('R').on('down', () => {
      if (!this.editingText()) this.useClassAbility('ultimate');
    });
    this.input.keyboard!.addKey('H').on('down', () => {
      if (!this.editingText()) this.useClassAbility('hibrida');
    });
    this.input.keyboard!.addKey('M').on('down', () => this.toggleWorldMap());
    const forja = this.ligarForja(world);
    this.input.keyboard!.addKey('ESC').on('down', () => {
      if (this.mode === 'credits') this.menu();
      else if (this.mode && this.mode !== 'menu') this.closeModal();
      else if (this.world.playing) this.pauseMenu();
    });
    if (world.devMode) {
      this.input.keyboard!.addKey('F8').on('down', () => this.toggleDev());
      this.input.keyboard!.addKey('F9').on('down', () => {
        if (this.mode && this.mode !== 'dev') return;
        this.devToolsPanel.toggleFlightHotkey(this.mode === 'dev');
      });
    }
    const eventBus = getGameEventBus(this.game);
    const onTradeRequest = ({ shop }: { shop: Shop }) => shop === 'ferreiro' ? forja.show() : this.inventoryPanel.openTrade(shop);
    eventBus.on('trade:request', onTradeRequest, this);
    const fecharArvoreNaMorte = () => {
      if (this.mode === 'skills' || this.mode === 'bag' || this.mode === 'forja') this.closeModal();
    };
    eventBus.on('heroi-morreu', fecharArvoreNaMorte, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      eventBus.off('trade:request', onTradeRequest, this);
      eventBus.off('heroi-morreu', fecharArvoreNaMorte, this);
    });
    this.entrada = undefined;
    if (world.playing) {
      this.hud();
      this.mostrarEntrada(retornoPortal);
    } else this.menu();
  }

  private ligarForja(world: GameScene): ForjaPanel {
    const forja = new ForjaPanel({
      open: () => this.open('forja'), close: () => this.closeModal(),
      label: (...args) => this.label(...args), box: (...args) => this.box(...args),
      button: (...args) => this.button(...args)
    }, {
      progress: () => world.progress, save: () => world.save(),
      podeUsar: () => world.playing && !this.deathBanner?.aberto && world.canTrade('ferreiro')
    });
    this.input.keyboard!.addKey('F').on('down', (_key: unknown, event: KeyboardEvent) => {
      if (event?.repeat || this.editingText()) return;
      if (this.mode === 'forja') this.closeModal();
      else if (!this.mode && world.playing && !this.deathBanner?.aberto) {
        if (world.canTrade('ferreiro')) forja.show();
        else world.say('Aproxime-se de Bram para usar a forja.');
      }
    });
    return forja;
  }

  private mostrarEntrada(retornoPortal = false): void {
    if (this.entrada) {
      this.tweens.killTweensOf(this.entrada);
      this.entrada.destroy();
    }
    const { width, height } = this.scale;
    const entrada = this.add.image(width / 2, 8, `entrada-${this.world.progress.mapa}`)
      .setOrigin(0.5, 0).setScale(Math.min(width / 960, height / 540)).setDepth(10).setAlpha(retornoPortal ? 0.85 : 0);
    this.entrada = entrada;
    this.tweens.chain({
      targets: entrada,
      tweens: [
        { alpha: 1, delay: retornoPortal ? 0 : 200, duration: retornoPortal ? 250 : 800 },
        { alpha: 0, delay: retornoPortal ? 2600 : 1800, duration: 900 }
      ],
      onComplete: () => {
        entrada.destroy();
        this.entrada = undefined;
      }
    });
  }

  private editingText(): boolean {
    return document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
  }

  private toggleSkills(): void {
    if (!this.world.playing || this.deathBanner?.aberto) return;
    if (this.mode === 'skills') this.closeModal();
    else if (!this.mode) this.skillTreePanel.show();
  }

  private useClassAbility(grupo: 'ultimate' | 'hibrida'): void {
    if (!this.blocksMovement) this.world.useClassAbility(grupo);
  }

  private label(x: number, y: number, text: string, size = 9, color = ivory): Label {
    return this.add.bitmapText(x, y, size <= 9 ? `pixel-${size}` : 'pixel', text, size).setTint(color);
  }

  private box(x: number, y: number, width: number, height: number, color = panel, stroke = edge): Phaser.GameObjects.Rectangle {
    return this.add.rectangle(x, y, width, height, color).setOrigin(0).setStrokeStyle(1, stroke);
  }

  private button(x: number, y: number, width: number, title: string, run: () => void, primary = false): Phaser.GameObjects.Container {
    const background = this.box(0, 0, width, 22, primary ? gold : 0x392821, primary ? 0xffd796 : edge);
    const text = this.label(width / 2, 10, title, 10, primary ? 0x2d2920 : ivory).setOrigin(0.5);
    background.setInteractive({ useHandCursor: true });
    background.on('pointerover', () => background.setFillStyle(primary ? 0xfbd391 : 0x594030));
    background.on('pointerout', () => background.setFillStyle(primary ? gold : 0x392821));
    background.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) run(); });
    return this.add.container(x, y, [background, text]);
  }

  private closeModal(keepPaused = false): void {
    if (!keepPaused && (this.mode === 'pause' || this.mode === 'dev-items')) this.scene.resume('Game');
    if (this.mode === 'bag') this.interfaceHeroi?.mostrarMochila(false);
    this.inventoryPanel.close();
    this.modal?.destroy();
    this.modal = undefined;
    this.mode = null;
  }

  private open(mode: typeof this.mode): Phaser.GameObjects.Container {
    const keepPaused = mode === 'dev-items' && this.mode === 'dev-items';
    this.closeModal(keepPaused);
    this.mode = mode;
    if (mode === 'bag') this.interfaceHeroi?.mostrarMochila(true);
    if (mode === 'dev-items' && !keepPaused) this.scene.pause('Game');
    const veil = this.add.rectangle(0, 0, 480, 270, 0x120c0b, mode === 'bag' ? 0 : mode === 'menu' ? 0.51 : 0.68)
      .setOrigin(0).setInteractive();
    this.modal = this.add.container(0, 0, [veil]).setDepth(20);
    return this.modal;
  }

  private menu(): void {
    const layer = this.open('menu');
    const save = loadProgress();
    layer.add(this.add.image(0, 0, 'menu-portais').setOrigin(0).setDisplaySize(480, 270));

    // As áreas clicáveis seguem os botões impressos na arte.
    const portal = (y: number, acao?: () => void) => {
      const area = this.add.rectangle(240, y, 126, 22, acao ? 0xffd185 : 0x08060b, acao ? 0 : 0.6);
      if (acao) {
        area.setInteractive({ useHandCursor: true });
        area.on('pointerover', () => area.setFillStyle(0xffd185, 0.16));
        area.on('pointerout', () => area.setFillStyle(0xffd185, 0));
        area.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) acao(); });
      }
      layer.add(area);
    };

    portal(188, () => {
      if (save && this.footerConfirm(layer)) return;
      clearProgress();
      this.world.start(newProgress());
    });
    portal(214, save ? () => this.world.start(save) : undefined);
    portal(240, () => this.world.startDev());

    const creditos = this.label(6, 264, 'Créditos', 8, ivory).setOrigin(0, 1)
      .setInteractive({ useHandCursor: true });
    creditos.on('pointerdown', (pointer: Phaser.Input.Pointer) => { if (pointer.leftButtonDown()) this.credits(); });
    layer.add(creditos);
    layer.add(this.label(474, 264, ROTULO_VERSAO, 8, muted).setOrigin(1, 1));
  }

  private footerConfirm(layer: Phaser.GameObjects.Container): boolean {
    if (layer.getByName('confirm')) return true;
    const confirm = this.add.container(0, 0, [
      this.add.rectangle(0, 0, 480, 270, 0x120c0b, 0.51).setOrigin(0).setInteractive(),
      this.box(123, 149, 234, 76, 0x192722, gold),
      this.label(240, 159, 'Apagar o progresso e recomeçar?', 10).setOrigin(0.5, 0),
      this.button(144, 188, 90, 'Cancelar', () => this.menu()),
      this.button(245, 188, 90, 'Recomeçar', () => {
        clearProgress();
        this.world.start(newProgress());
      }, true)
    ]).setName('confirm');
    layer.add(confirm);
    return true;
  }

  private credits(): void {
    const layer = this.open('credits');
    const text = this.cache.text.get('credits') as string;
    const credits = this.label(60, 72, text.trim(), 9, ivory).setMaxWidth(358, ' '.charCodeAt(0));
    const mask = this.make.graphics({ x: 0, y: 0 }, false);
    mask.fillRect(58, 70, 364, 119);
    credits.setMask(mask.createGeometryMask());
    const scroll = (_pointer: Phaser.Input.Pointer, _objects: unknown[], _dx: number, dy: number) => {
      credits.y = Phaser.Math.Clamp(credits.y - Math.sign(dy) * 18, Math.min(72, 187 - credits.height), 72);
    };
    this.input.on('wheel', scroll);
    layer.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.input.off('wheel', scroll);
      credits.clearMask(true);
      mask.destroy();
    });
    layer.add([
      pixelFrame(this, 44, 38, 392, 193), this.label(60, 48, 'Créditos', 13, gold), credits,
      this.button(191, 196, 98, 'Voltar', () => this.menu())
    ]);
  }

  private hud(): void {
    this.interfaceHeroi = new InterfaceHeroi(this, this.world, () => this.toggleBag(),
      () => this.toggleWorldMap(), () => this.toggleSkills(), () => this.blocksMovement);
    this.ammoIcon = this.add.image(12, 20, 'municao-ui').setVisible(false);
    this.ammoHud = this.label(22, 15, '', 8).setInteractive({ useHandCursor: true });
    this.ammoHud.on('pointerdown', () => { if (!this.blocksMovement) this.world.cycleAmmo(); });
    this.logPanel = pixelFrame(this, 6, 36, 235, 65).setVisible(false);
    this.message = this.label(10, 40, '', 8).setMaxWidth(226, 32);
    if (this.world.devMode) {
      const botao = this.box(4, 1, 128, 13).setInteractive({ useHandCursor: true });
      botao.on('pointerover', () => botao.setFillStyle(0x594030));
      botao.on('pointerout', () => botao.setFillStyle(panel));
      botao.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) this.toggleDev();
      });
      this.flightStatus = this.label(8, 3, 'DEV IMORTAL', 8, 0xa7ecff);
      this.label(126, 3, 'F8', 8, muted).setOrigin(1, 0);
    }
    this.bossBar = new BossBar(this);
    this.debuffIcons = new DebuffIcons(this, () => this.world.progress.debuffs, 8, 112);
  }

  private toggleLog(): void {
    this.logExpanded = !this.logExpanded;
    this.logPanel?.setVisible(this.logExpanded);
    this.lastMessage = '';
  }

  private toggleWorldMap(): void {
    if (!this.world.playing) return;
    if (this.mode === 'map') {
      this.closeModal();
      return;
    }
    if (this.mode) return;
    const layer = this.open('map');
    buildWorldMapPanel(this, layer, ((this.world as Partial<PlazaSource>).plazaItems?.() ?? defaultPlazaItems()), () => this.closeModal());
  }

  private pauseMenu(): void {
    const layer = this.open('pause');
    this.scene.pause('Game');
    const soundLabel = () => this.world.muted ? 'Som: desligado' : 'Som: ligado';
    const sound = this.button(119, 108, 116, soundLabel(), () => {
      this.world.toggleAudio();
      (sound.getAt(1) as Label).setText(soundLabel());
    });
    const displayLabel = () => document.fullscreenElement ? 'Modo janela' : 'Tela cheia';
    const display = this.button(245, 108, 116, displayLabel(), () => {
      const change = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      void change.then(() => {
        if (this.modal === layer) (display.getAt(1) as Label).setText(displayLabel());
      }).catch(() => this.world.say('O modo de tela cheia não está disponível.'));
    });
    const options = this.world.graphics;
    const quality = this.button(119, 135, 116, `Gráficos: ${options.quality}`, () => {
      options.quality = qualities[(qualities.indexOf(options.quality) + 1) % qualities.length];
      saveGraphics(options);
      (quality.getAt(1) as Label).setText(`Gráficos: ${options.quality}`);
    });
    const shakeLabel = () => options.shake ? 'Tremor: ligado' : 'Tremor: desligado';
    const shake = this.button(245, 135, 116, shakeLabel(), () => {
      options.shake = !options.shake;
      saveGraphics(options);
      (shake.getAt(1) as Label).setText(shakeLabel());
    });
    layer.add([
      this.add.image(240, 135, 'arte-menu').setDisplaySize(307, 196),
      pixelFrame(this, 102, 56, 276, 161).setAlpha(0.98),
      this.label(119, 73, 'JOGO PAUSADO', 15, gold),
      this.label(119, 94, 'CONFIGURAÇÕES', 8, muted),
      sound, display, quality, shake,
      this.button(119, 167, 116, 'Continuar', () => this.closeModal(), true),
      this.button(245, 167, 116, 'Menu inicial', () => {
        this.closeModal();
        this.world.returnToMenu();
      }),
      this.label(119, 198, 'Esc para continuar', 8, muted)
    ]);
  }

  private toggleDev(): void {
    if (!this.world.devMode) return;
    if (this.mode === 'dev') this.closeModal();
    else if (!this.mode || this.mode === 'dev-items') this.devToolsPanel.showPanel();
  }

  private toggleBag(): void {
    this.inventoryPanel.toggleBag();
  }

  update(time: number): void {
    tickItemIcons(time);
    if (!this.world.playing) return;
    this.interfaceHeroi?.atualizar();
    const selectedAmmo = this.world.selectedAmmo;
    this.ammoIcon?.setVisible(Boolean(selectedAmmo));
    this.ammoHud?.setVisible(Boolean(selectedAmmo));
    if (selectedAmmo) {
      const ammo = ammunition[selectedAmmo];
      const count = this.world.progress.municao[selectedAmmo] ?? 0;
      this.ammoIcon?.setFrame(ammo.frame);
      this.ammoHud?.setText(`${ammo.name} x${count}  T`).setTint(count > 0 ? ivory : 0xff9c88);
    }
    this.flightStatus?.setText(this.world.flying ? 'DEV IMORTAL · VOO LIGADO' : 'DEV IMORTAL');
    const encounter = this.world.bossStatus;
    if (encounter) this.bossBar?.atualizar(statusGeralDe(encounter));
    else this.bossBar?.esconder();
    const latest = this.world.messages.at(-1) ?? '';
    const message = this.logExpanded ? this.world.messages.join('\n') : latest.length > 78 ? latest.slice(0, 75) + '...' : latest;
    if (message !== this.lastMessage) {
      this.avisoAte = time + 2500;
      this.lastMessage = message;
      this.message?.setText(message);
    }
    this.message?.setVisible(!this.mode && (this.logExpanded || time < this.avisoAte));
    this.debuffIcons?.update();
    this.inventoryPanel.update();
  }
}
