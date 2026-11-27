import Phaser from 'phaser';
import { ammunition } from '../config/ranged';
import { createStatusBar } from '../ui/statusBar';
import type { Shop } from '../config/items';
import { clearProgress, loadProgress, newProgress } from '../systems/progress';
import { manaMax, vidaMax, xpProximo } from '../systems/stats';
import type { MinimapData } from '../systems/SceneGetters';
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
import { PotionBar } from '../ui/PotionBar';
import { DevToolsPanel } from '../ui/DevToolsPanel';
import { SkillTreePanel } from '../ui/SkillTreePanel';
import { novaArvore } from '../systems/SkillTree';
import { StatusPanel } from '../ui/StatusPanel';
import { DeathBanner } from '../ui/DeathBanner';
import { DebuffIcons, alternarMarca } from '../ui/DebuffIcons';

const gold = 0xd9ad66;
const muted = 0xa0ad97;
const panel = 0x251b18;
const edge = 0x806244;
const intervaloMinimapa = 100;

type Label = Phaser.GameObjects.BitmapText;
export class UIScene extends Phaser.Scene {
  private world!: GameScene;
  private inventoryPanel!: InventoryPanel;
  private devToolsPanel!: DevToolsPanel;
  private statusPanel!: StatusPanel;
  private skillTreePanel!: SkillTreePanel;
  private dica?: Label;
  private modal?: Phaser.GameObjects.Container;
  private mode: 'menu' | 'credits' | 'bag' | 'trade' | 'dev' | 'dev-items' | 'map' | 'pause' | 'status' | 'skills' | null = null;
  private bars: ReturnType<typeof createStatusBar>[] = [];
  private stats: Label[] = [];
  private statGhosts: Phaser.GameObjects.Rectangle[] = [];
  private statFills: Phaser.GameObjects.Image[] = [];
  private message?: Label;
  private connection?: Label;
  private lastMessage = '';
  private logExpanded = false;
  private logPanel?: Phaser.GameObjects.NineSlice;
  private ammoHud?: Label;
  private ammoIcon?: Phaser.GameObjects.Image;
  private minimapDots?: Phaser.GameObjects.Graphics;
  private minimapAnterior?: MinimapData;
  private proximoMinimapa = 0;
  private bossBar?: BossBar;
  private potionBar?: PotionBar;
  private deathBanner?: DeathBanner;
  private debuffIcons?: DebuffIcons;
  private flightStatus?: Label;
  private hudSound?: Label;
  private cooldownLabel?: Label;
  private cooldownFill?: Phaser.GameObjects.Rectangle;

  constructor() { super('UI'); }

  get blocksMovement(): boolean { return this.mode !== null || Boolean(this.deathBanner?.aberto); }

  create({ world }: { world: GameScene }): void {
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
    this.statusPanel = new StatusPanel({
      scene: this,
      open: () => this.open('status'),
      closeModal: () => this.closeModal(),
      label: (x, y, text, size, color) => this.label(x, y, text, size, color),
      button: (x, y, width, title, run, primary) => this.button(x, y, width, title, run, primary)
    }, () => world.progress);
    this.skillTreePanel = new SkillTreePanel({
      scene: this,
      open: () => this.open('skills'),
      close: () => this.closeModal(),
      label: (x, y, text, size, color) => this.label(x, y, text, size, color),
      button: (x, y, width, title, run, primary) => this.button(x, y, width, title, run, primary)
    }, {
      progress: () => world.progress,
      canEdit: () => world.canEditSkills && !this.deathBanner?.aberto,
      reset: () => {
        world.progress.arvore = novaArvore();
        world.classCombat.limparEfeitos();
      },
      save: () => world.save()
    });
    this.dica = undefined;
    this.ammoHud = undefined;
    this.ammoIcon = undefined;
    this.minimapDots = undefined;
    this.minimapAnterior = undefined;
    this.proximoMinimapa = 0;
    this.bossBar = undefined;
    this.potionBar = undefined;
    this.deathBanner = new DeathBanner(this, (x, y, w, title, run, primary) => this.button(x, y, w, title, run, primary), () => this.world.muted);
    this.debuffIcons = undefined;
    this.flightStatus = undefined;
    this.hudSound = undefined;
    this.cooldownLabel = undefined;
    this.cooldownFill = undefined;
    this.bars = [];
    this.stats = [];
    this.statFills = [];
    this.statGhosts = [];
    this.message = undefined;
    this.connection = undefined;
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
    this.input.keyboard!.addKey('C').on('down', () => {
      if (!this.world.playing || this.editingText()) return;
      if (this.mode === 'status') this.closeModal();
      else if (!this.mode) this.statusPanel.show();
    });
    this.input.keyboard!.addKey('K').on('down', () => {
      if (!this.editingText()) this.toggleSkills();
    });
    this.input.keyboard!.addKey('U').on('down', () => {
      if (!this.editingText()) this.useClassAbility('ultimate');
    });
    this.input.keyboard!.addKey('H').on('down', () => {
      if (!this.editingText()) this.useClassAbility('hibrida');
    });
    this.input.keyboard!.addKey('M').on('down', () => this.toggleWorldMap());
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
    const onTradeRequest = ({ shop }: { shop: Shop }) => this.inventoryPanel.openTrade(shop);
    eventBus.on('trade:request', onTradeRequest, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => eventBus.off('trade:request', onTradeRequest, this));
    if (world.playing) this.hud();
    else this.menu();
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
    this.inventoryPanel.close();
    this.modal?.destroy();
    this.modal = undefined;
    this.mode = null;
  }

  private open(mode: typeof this.mode): Phaser.GameObjects.Container {
    const keepPaused = mode === 'dev-items' && this.mode === 'dev-items';
    this.closeModal(keepPaused);
    this.mode = mode;
    if (mode === 'dev-items' && !keepPaused) this.scene.pause('Game');
    const veil = this.add.rectangle(0, 0, 480, 270, 0x120c0b, mode === 'menu' ? 0.51 : 0.68)
      .setOrigin(0).setInteractive();
    this.modal = this.add.container(0, 0, [veil]).setDepth(20);
    return this.modal;
  }

  private menu(): void {
    const layer = this.open('menu');
    const save = loadProgress();
    const frame = this.add.image(240, 134, 'arte-menu').setDisplaySize(450, 250);
    const shade = pixelFrame(this, 90, 58, 300, 166).setAlpha(0.94);
    const heading = this.label(240, 110, 'Aventuras de G', 24, 0xffe28a).setOrigin(0.5);
    const subtitle = this.label(240, 140, 'O DRAGÃO DAS CINZAS', 10, 0xe9c78a).setOrigin(0.5);
    const newGame = () => {
      if (save && this.footerConfirm(layer)) return;
      clearProgress();
      this.world.start(newProgress());
    };
    layer.add([frame, shade, heading, subtitle]);
    if (save) {
      layer.add(this.button(135, 168, 102, 'Continuar', () => this.world.start(save), true));
      layer.add(this.button(243, 168, 102, 'Novo jogo', newGame));
    } else {
      layer.add(this.button(178, 168, 124, 'Novo jogo', newGame, true));
    }
    layer.add(this.button(135, 197, 102, 'Modo dev', () => this.world.startDev()));
    layer.add(this.button(243, 197, 102, 'Créditos', () => this.credits()));
    layer.add(this.label(240, 247, 'WASD / SETAS    E  CONVERSAR    I  MOCHILA', 8, muted).setOrigin(0.5));
    layer.add(this.label(474, 264, ROTULO_VERSAO, 8, muted).setOrigin(1, 1));
  }

  private footerConfirm(layer: Phaser.GameObjects.Container): boolean {
    if (layer.getByName('confirm')) return true;
    const confirm = this.add.container(0, 0, [
      this.box(123, 149, 234, 76, 0x192722, gold),
      this.label(240, 159, 'Apagar o progresso e recomeçar?', 10).setOrigin(0.5, 0),
      this.button(144, 188, 90, 'Cancelar', () => this.menu()),
      this.button(245, 188, 90, 'Recomeçar', () => {
        clearProgress();
        this.world.start(newProgress());
      }, true)
    ]).setName('confirm');
    confirm.first?.setInteractive();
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
    pixelFrame(this, 8, 8, 121, 49).setAlpha(0.94);
    this.stats.push(this.label(15, 9, '', 8, gold));
    for (const [index, title, color] of [[0, 'VIDA', 0xd65e5a], [1, 'MANA', 0x6d9fc6], [2, 'XP', 0xcfa25c]] as const) {
      const y = 24 + index * 10;
      this.label(15, y - 6, title, 8, muted);
      this.bars[index] = createStatusBar(this, 65, y, index === 2 ? color : 0x604034, 39);
      if (index < 2) {
        this.statGhosts[index] = this.add.rectangle(45, y, 39, 5, index === 0 ? 0xffad57 : 0x91d5c1)
          .setOrigin(0, 0.5);
        this.statFills[index] = this.add.image(45, y, index === 0 ? 'arte-vida' : 'arte-mana')
          .setOrigin(0, 0.5).setDisplaySize(39, 5);
      }
      this.stats.push(this.label(123, y - 6, '', 8, ivory).setOrigin(1, 0));
    }

    this.dica = this.label(135, 11, '', 8, 0xffe28a);
    this.cooldownLabel = this.label(15, 46, 'ATAQUE PRONTO', 8, gold);
    this.cooldownFill = this.add.rectangle(9, 55, 119, 2, gold).setOrigin(0);
    this.ammoIcon = this.add.image(14, 65, 'municao-ui').setVisible(false);
    this.ammoHud = this.label(23, 59, '', 8, ivory).setInteractive({ useHandCursor: true });
    this.ammoHud.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.leftButtonDown() && !this.blocksMovement) this.world.cycleAmmo();
    });

    const mapX = 445;
    const mapY = 32;
    pixelFrame(this, mapX - 29, mapY - 28, 57, 56);
    this.add.image(mapX, mapY, `mini-${this.world.progress.mapa}`).setDisplaySize(40, 22);
    this.minimapDots = this.add.graphics();
    this.add.image(mapX, mapY, 'arte-bussola').setDisplaySize(60, 60);
    this.label(469, 60, this.world.location, 8, ivory).setOrigin(1, 0);
    this.label(469, 70, 'M Mapa', 8, gold).setOrigin(1, 0);
    this.add.zone(433, 42, 74, 78).setInteractive({ useHandCursor: true })
      .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) this.toggleWorldMap();
      });
    this.connection = this.label(469, 81, '', 8, ivory).setOrigin(1, 0);

    this.logPanel = pixelFrame(this, 8, 223, 235, 39).setAlpha(0.94);
    this.button(14, 226, 58, 'L Registro', () => this.toggleLog());
    this.message = this.label(78, 225, '', 8).setMaxWidth(158, 32);

    this.button(245, 215, 55, 'K Árvore', () => this.toggleSkills());
    this.button(303, 215, 21, 'H', () => this.useClassAbility('hibrida'));
    this.button(327, 215, 21, 'U', () => this.useClassAbility('ultimate'));
    ['1', '2', '3', '4'].forEach((key, index) => {
      this.button(351 + 29 * index, 215, 26, key, () => this.world.useAbility(index));
    });
    this.button(351, 240, 79, 'I Mochila', () => this.toggleBag());
    const audioButton = this.button(433, 240, 31, this.world.muted ? 'Mudo' : 'Som', () => {
      this.world.toggleAudio();
      this.hudSound?.setText(this.world.muted ? 'Mudo' : 'Som');
    });
    this.hudSound = audioButton.getAt(1) as Label;
    if (this.world.devMode) {
      this.button(280, 240, 67, 'F8 Dev', () => this.toggleDev());
      this.flightStatus = this.label(15, 73, '', 8, 0xa7ecff);
    }
    this.bossBar = new BossBar(this);
    this.potionBar = new PotionBar(this, () => this.world.consumables);
    this.debuffIcons = new DebuffIcons(this, () => this.world.progress.debuffs);
  }

  private toggleLog(): void {
    this.logExpanded = !this.logExpanded;
    this.logPanel?.setPosition(8, this.logExpanded ? 181 : 223).setSize(this.logExpanded ? 326 : 235, this.logExpanded ? 81 : 39);
    this.message?.setPosition(78, this.logExpanded ? 186 : 225).setMaxWidth(this.logExpanded ? 243 : 158, 32);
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
      this.hudSound?.setText(this.world.muted ? 'Mudo' : 'Som');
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

  private updateMinimap(time: number): void {
    if (!this.minimapDots || time < this.proximoMinimapa) return;
    this.proximoMinimapa = time + intervaloMinimapa;
    const atual = this.world.minimap;
    const { width, height, markers } = atual;
    const anterior = this.minimapAnterior;
    if (anterior?.width === width && anterior.height === height && anterior.markers.length === markers.length &&
        markers.every(({ color, tile }, i) => {
          const ponto = anterior.markers[i];
          return ponto.color === color && ponto.tile.x === tile.x && ponto.tile.y === tile.y;
        })) return;
    this.minimapAnterior = atual;
    this.minimapDots.clear();
    for (const { tile, color } of markers) {
      const radius = color === 0xfaf8e0 ? 1.5 : 0.85;
      const x = 425 + ((tile.x + 0.5) / width) * 40;
      const y = 21 + ((tile.y + 0.5) / height) * 22;
      this.minimapDots.fillStyle(0x1d1010).fillCircle(x, y, radius + 1);
      this.minimapDots.fillStyle(color).fillCircle(x, y, radius);
    }
  }

  private toggleBag(): void {
    this.inventoryPanel.toggleBag();
  }

  update(time: number): void {
    tickItemIcons(time);
    if (!this.world.playing) return;
    this.updateMinimap(time);
    const cooldown = this.world.attackCooldown;
    const ready = cooldown.remaining === 0;
    this.cooldownLabel?.setText(ready ? 'ATAQUE PRONTO' : `RECARGA  ${(Math.ceil(cooldown.remaining / 100) / 10).toFixed(1).replace('.', ',')} s`)
      .setTint(ready ? gold : 0xffb68e);
    this.cooldownFill?.setDisplaySize(119 * cooldown.progress, 2).setFillStyle(ready ? gold : 0xe98553);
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
    this.connection?.setText(this.world.onlineStatus);
    const progress = this.world.progress;
    const { vida, mana, xp, nivel, pontos } = progress;
    const maximum = [vidaMax(progress), manaMax(progress), xpProximo(nivel)];
    this.dica?.setText(pontos > 0 ? `C: pontos livres ${pontos}` : '');
    this.stats[0]?.setText(`NÍVEL ${nivel}`);
    this.bars[2]?.setValue(xp / maximum[2]);
    [vida, mana, xp].forEach((value, index) => {
      const ratio = value / maximum[index];
      const fill = this.statFills[index];
      if (fill) {
        const ghost = this.statGhosts[index];
        const target = Math.round(39 * ratio);
        ghost.setDisplaySize(Math.max(target, ghost.displayWidth - 0.22), 5);
        const visible = Math.round(fill.width * ratio);
        fill.setCrop(0, 0, visible, fill.height);
      }
      this.stats[index + 1]?.setText(`${value}/${maximum[index]}`);
    });
    const latest = this.world.messages.at(-1) ?? '';
    const message = this.logExpanded ? this.world.messages.join('\n') : latest.length > 78 ? latest.slice(0, 75) + '...' : latest;
    if (message !== this.lastMessage) {
      this.lastMessage = message;
      this.message?.setText(message);
    }
    this.potionBar?.update();
    this.debuffIcons?.update();
    this.inventoryPanel.update();
  }
}
