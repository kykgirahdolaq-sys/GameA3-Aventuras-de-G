import Phaser from 'phaser';
import { ammoIds, ammunition, type AmmoId } from '../config/ranged';
import { getItem, items } from '../config/items';
import { mapIds, type MapId } from '../config/world';
import type { Progress } from '../systems/progress';
import { showItemIcon } from '../systems/SwordAura';

type DevTab = 'armas' | 'equipamentos' | 'municao';
type Label = Phaser.GameObjects.BitmapText;

export interface DevToolsState {
  readonly playing: boolean;
  readonly devMode: boolean;
  readonly flying: boolean;
  readonly progress: Pick<Progress, 'mapa' | 'equipamento' | 'municao'>;
}

export interface DevToolsActions {
  getState(): DevToolsState;
  devTravel(destination: MapId): void;
  repetirEntrada(): void;
  restoreHero(): void;
  toggleFlight(): boolean;
  returnToMenu(): void;
  say(text: string): void;
  devItem(id: string, equipNow: boolean): string;
  devAmmo(id: AmmoId): string;
  /** Leva o herói à sala do chefe da arena atual (GameScene.devSalaDoChefe). */
  salaDoChefe?(): string;
  /** Destrava as 12 arenas no save de teste; a ação é do G-Back (SceneDev), ainda não ligada. */
  destravarTodas?(): string;
  /** Mata o chefe da arena atual (GameScene.devMatarChefe). */
  matarChefe?(): string;
  /** Sobe 1 nível (GameScene.devSubirNivel). */
  subirNivel?(): string;
  /** Só mostra o painel VOCÊ MORREU, sem penalidade. */
  verTelaDeMorte?(): string;
  /** Põe/tira a Marca da Queda no save de teste. */
  alternarMarca?(): string;
}

export interface DevToolsPanelRenderer {
  readonly scene: Phaser.Scene;
  open(mode: 'dev' | 'dev-items'): Phaser.GameObjects.Container;
  closeModal(): void;
  label(x: number, y: number, text: string, size?: number, color?: number): Label;
  box(x: number, y: number, width: number, height: number, color?: number, stroke?: number): Phaser.GameObjects.Rectangle;
  button(x: number, y: number, width: number, title: string, run: () => void, primary?: boolean): Phaser.GameObjects.Container;
}

const ivory = 0xf3e5c3;
const gold = 0xd9ad66;
const muted = 0xa0ad97;
const edge = 0x806244;

/** Telas de teleporte e catálogo de teste; ações do mundo chegam por callbacks tipados. */
export class DevToolsPanel {
  constructor(private readonly ui: DevToolsPanelRenderer, private readonly actions: DevToolsActions) {}

  showPanel(): void {
    const state = this.actions.getState();
    const layer = this.ui.open('dev');
    layer.add([
      this.ui.box(64, 42, 352, 217),
      this.ui.label(81, 54, 'MODO DEV', 14, gold),
      this.ui.label(81, 76, 'Sessão separada do seu progresso normal.', 9, ivory),
      this.ui.label(81, 95, 'TELEPORTE', 9, gold),
      this.ui.label(81, 134, 'ARENAS', 9, gold),
      this.ui.label(81, 196, 'SESSÃO DE TESTE', 9, gold),
      this.ui.button(172, 51, 101, 'Testar entrada', () => {
        this.ui.closeModal();
        this.actions.repetirEntrada();
      }),
      this.ui.button(279, 51, 93, 'Itens de teste', () => this.showCatalog('armas'), true),
      this.ui.button(380, 51, 23, 'X', () => this.ui.closeModal())
    ]);
    const destinations = { cidade: 'Vila', ruinas: 'Arena 1', cume: 'Arena 2', sonho: 'Arena 3' };
    mapIds.forEach((map, index) => {
      layer.add(this.ui.button(81 + index * 79, 109, 76, destinations[map], () => this.actions.devTravel(map)));
    });
    const inDream = state.progress.mapa === 'sonho';
    const inArena = state.progress.mapa === 'cume' || inDream;
    layer.add([
      this.ui.button(81, 147, 102, inDream ? 'Reiniciar Velak' : inArena ? 'Reiniciar Varkhaz' : 'Testar Varkhaz',
        () => this.actions.devTravel(inDream ? 'sonho' : 'cume'), true),
      ...(!inDream ? [this.ui.button(187, 147, 102, 'Testar Velak', () => this.actions.devTravel('sonho'))] : []),
      ...(inArena ? [this.ui.button(293, 147, 102, 'Sair do boss', () => this.actions.devTravel('cidade'))] : []),
      this.ui.button(81, 171, 102, 'Sala do chefe', () => this.run(this.actions.salaDoChefe, 'Sala do chefe indisponível aqui.')),
      this.ui.button(187, 171, 102, 'Destravar todas', () => this.run(this.actions.destravarTodas, 'Destravar ainda não está ligado.')),
      this.ui.button(293, 171, 102, 'Matar chefe', () => this.run(this.actions.matarChefe, 'Sem chefe aqui.')),
      this.ui.button(81, 208, 102, 'Restaurar vida', () => {
        this.actions.restoreHero();
        this.actions.say('Vida e mana restauradas.');
        this.ui.closeModal();
      }),
      this.ui.button(187, 208, 102, state.flying ? 'F9 Voo ligado' : 'F9 Ligar voo', () => {
        this.actions.toggleFlight();
        this.ui.closeModal();
      }),
      this.ui.button(293, 208, 102, 'Subir nível', () => {
        this.actions.say(this.actions.subirNivel ? this.actions.subirNivel() : 'Subir nível indisponível.');
        this.showPanel();
      }),
      this.ui.button(81, 232, 102, 'Ver tela morte', () => this.run(this.actions.verTelaDeMorte, 'Indisponível.')),
      this.ui.button(187, 232, 102, 'Marca da Queda', () => this.run(this.actions.alternarMarca, 'Indisponível.')),
      this.ui.button(293, 232, 102, 'Voltar ao menu', () => this.actions.returnToMenu())
    ]);
  }

  private run(action: (() => string) | undefined, fallback: string): void {
    this.actions.say(action ? action() : fallback);
    this.ui.closeModal();
  }

  toggleFlightHotkey(reopenPanel: boolean): void {
    const flying = this.actions.toggleFlight();
    this.actions.say(flying ? 'Voo ligado.' : 'Voo desligado.');
    if (reopenPanel) this.showPanel();
  }

  private showCatalog(tab: DevTab, selectedId?: string, feedback = ''): void {
    const state = this.actions.getState();
    if (!state.playing || !state.devMode) return;
    const entries = tab === 'municao'
      ? ammoIds.map(id => ({ id, label: ammunition[id].name, icon: ammunition[id].frame }))
      : Object.values(items).filter(item => tab === 'armas' ? item.tipo === 'arma' : item.tipo !== 'arma')
        .map(item => ({ id: item.id, label: item.nome, icon: item.icone }));
    const layer = this.ui.open('dev-items');
    const selected = entries.find(entry => entry.id === selectedId) ?? entries[0];
    const tabs = [['armas', 'Armas'], ['equipamentos', 'Equipamentos'], ['municao', 'Munição']] as const;
    // Oito itens por página; a página acompanha o item selecionado.
    const perPage = 8;
    const pages = Math.ceil(entries.length / perPage);
    const page = Math.floor(entries.indexOf(selected) / perPage);
    const turn = (step: number) => this.showCatalog(tab, entries[((page + step + pages) % pages) * perPage].id);
    layer.add([
      this.ui.box(49, 17, 382, 235),
      this.ui.label(66, 25, 'ITENS DE TESTE', 14, gold),
      this.ui.button(345, 23, 69, 'Voltar', () => this.showPanel()),
      ...tabs.map(([id, label], index) => this.ui.button(66 + index * 109, 50, 102, label,
        () => this.showCatalog(id), tab === id))
    ]);
    if (pages > 1) {
      layer.add([
        this.ui.button(250, 23, 23, '<', () => turn(-1)),
        this.ui.label(296, 28, `${page + 1}/${pages}`, 8, muted).setOrigin(0.5, 0),
        this.ui.button(318, 23, 23, '>', () => turn(1))
      ]);
    }
    entries.slice(page * perPage, (page + 1) * perPage).forEach(({ id, label, icon }, index) => {
      const x = 66 + (index % 2) * 178;
      const y = 83 + Math.floor(index / 2) * 27;
      const active = id === selected.id;
      const item = getItem(id);
      const equipped = item && item.tipo !== 'consumivel' && state.progress.equipamento[item.tipo] === id;
      const hit = this.ui.box(x, y, 170, 23, active ? 0x55402d : 0x2d211b, active ? gold : edge)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.leftButtonDown()) this.showCatalog(tab, id);
      });
      layer.add([
        hit,
        tab === 'municao'
          ? this.ui.scene.add.image(x + 14, y + 11, 'municao-ui', icon)
          : showItemIcon(this.ui.scene.add.image(x + 14, y + 11, 'items', icon), item),
        this.ui.label(x + 29, y + 4, label, 8, equipped ? gold : ivory)
      ]);
    });
    const item = getItem(selected.id);
    const details = item
      ? `ATQ +${item.ataque}   DEF +${item.defesa}${item.disparo ? `   ALCANCE ${item.disparo.range}` : ''}`
      : `ESTOQUE ${state.progress.municao[selected.id as AmmoId] ?? 0}`;
    layer.add([
      this.ui.label(67, 195, feedback || details, 8, feedback ? gold : muted),
      this.ui.button(67, 215, 151, item ? 'Equipar' : 'Carregar +30', () => {
        const result = item ? this.actions.devItem(item.id, true) : this.actions.devAmmo(selected.id as AmmoId);
        this.showCatalog(tab, selected.id, result);
      }, true)
    ]);
    if (item) {
      layer.add(this.ui.button(228, 215, 185, 'Adicionar à mochila', () => {
        this.showCatalog(tab, item.id, this.actions.devItem(item.id, false));
      }));
    }
  }

}
