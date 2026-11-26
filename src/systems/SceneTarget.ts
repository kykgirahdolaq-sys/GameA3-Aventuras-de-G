import type Phaser from 'phaser';
import type { Monster } from '../entities/Monster';
import type { Shop } from '../config/items';

export interface SceneTargetHost {
  playing(): boolean;
  flying(): boolean;
  transitioning(): boolean;
  /** `blocksMovement` da cena de interface (loja, inventário, mapa abertos). */
  uiBlocking(): boolean;
  camera(): Phaser.Cameras.Scene2D.Camera;
  monsters(): Iterable<Monster>;
  hitTest(pointer: Phaser.Input.Pointer, sprites: Phaser.GameObjects.Sprite[],
    camera: Phaser.Cameras.Scene2D.Camera, hits: Phaser.GameObjects.Sprite[]): void;
  setMarkerVisible(visible: boolean): void;
  shops(): Iterable<Shop>;
  canTrade(shop: Shop): boolean;
  requestTrade(shop: Shop): void;
  say(text: string): void;
}

/** Seleção de alvo com o mouse e interação com comerciantes. */
export class SceneTarget {
  target?: Monster;

  constructor(private readonly host: SceneTargetHost) {}

  uiBlocksMovement(): boolean { return this.host.uiBlocking(); }

  select(monster?: Monster): void {
    this.target = monster;
    this.host.setMarkerVisible(Boolean(monster));
  }

  atPointer(pointer: Phaser.Input.Pointer): void {
    const { host } = this;
    if (!host.playing() || host.flying() || host.transitioning() || this.uiBlocksMovement()) return;
    const camera = host.camera();
    const monsters = [...host.monsters()];
    const hits: Phaser.GameObjects.Sprite[] = [];
    const { worldX, worldY } = pointer;
    // Mantém os resultados de seleção do mundo separados do teste de clique do HUD.
    host.hitTest(pointer, monsters.map(monster => monster.sprite), camera, hits);
    pointer.worldX = worldX;
    pointer.worldY = worldY;
    const top = hits.sort((a, b) => camera.renderList.indexOf(b) - camera.renderList.indexOf(a))[0];
    const monster = monsters.find(entry => entry.sprite === top);
    if (!monster) return;
    this.select(this.target === monster ? undefined : monster);
    if (this.target) host.say(`Alvo: ${monster.stats.name}.`);
  }

  interact(preferred?: Shop): void {
    const { host } = this;
    if (!host.playing() || host.transitioning()) return;
    const shop = preferred ?? [...host.shops()].find(option => host.canTrade(option));
    if (shop && host.canTrade(shop)) host.requestTrade(shop);
    else host.say('Fique ao lado de Alda ou de Bram para negociar.');
  }
}
