import Phaser from 'phaser';
import { combatVolumes } from '../systems/CombatAudio';
import { velakTracks } from '../systems/VelakMusic';
import { varkhazMusicKey } from '../systems/VarkhazMusic';
import { mapIds } from '../config/world';
import texturas from '../config/texturas.json';
import { items } from '../config/items';
import { chefes } from '../config/chefes';
import { createSwordAuras } from '../systems/SwordAura';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload(): void {
    this.load.setPath(`${import.meta.env.BASE_URL}assets/`);
    this.load.image('vale', 'tiles/vale.png');
    this.load.image('luz-pixel', 'arte/luz.png');
    this.load.image('sombra-pixel', 'arte/sombra.png');
    this.load.image('vinheta-pixel', 'arte/vinheta.png');
    this.load.image('cenarios', 'tiles/cenarios.png');
    this.load.multiatlas('arte-atlas', 'atlas/arte.json', `${import.meta.env.BASE_URL}assets/atlas/`);
    for (const map of mapIds) {
      this.load.tilemapTiledJSON(map, `maps/${map}.json`);
      this.load.audio(`tema-${map}`, `audio/tema-${map}.ogg`);
      this.load.image(`fundo-${map}`, `arte/${map}.png`);
      this.load.image(`mini-${map}`, `arte/${map}-mini.png`);
    }
    this.load.bitmapFont('pixel', 'ui/pixel.png', 'ui/pixel.xml');
    for (const size of [8, 9]) this.load.bitmapFont(`pixel-${size}`, `ui/pixel-${size}.png`, `ui/pixel-${size}.xml`);
    for (const track of velakTracks) this.load.audio(`velak-musica-${track}`, `velak/${track}.ogg`);
    this.load.audio(varkhazMusicKey, 'audio/batalha-varkhaz.ogg');
    this.load.text('credits', 'characters/CREDITS.txt');
    this.load.audio('item', 'audio/item.wav');
    for (const cue of Object.keys(combatVolumes)) this.load.audio(`combate-${cue}`, `audio/combate/${cue}.wav`);
  }

  create(): void {
    for (const [key, [, width, height]] of Object.entries(texturas)) {
      const atlas = this.textures.getFrame('arte-atlas', key);
      if (!atlas) throw new Error(`Textura ausente no atlas: ${key}`);
      // Cada chave fica com sua fatia do atlas, sem replicar a página inteira na GPU.
      const sheet = document.createElement('canvas');
      sheet.width = atlas.cutWidth;
      sheet.height = atlas.cutHeight;
      const ctx = sheet.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(atlas.source.image as HTMLImageElement, atlas.cutX, atlas.cutY,
        sheet.width, sheet.height, 0, 0, sheet.width, sheet.height);
      const texture = this.textures.addCanvas(key, sheet);
      if (!texture) throw new Error(`Não foi possível criar a textura ${key}`);
      if (typeof width === 'number' && typeof height === 'number') {
        this.textures.addSpriteSheet('', texture, { frameWidth: width, frameHeight: height });
      }
    }
    // Todo chefe da config precisa ter a textura registrada pela chave `textura`.
    for (const cfg of Object.values(chefes)) {
      if (!this.textures.exists(cfg.textura)) throw new Error(`Textura do chefe ausente: ${cfg.textura}`);
    }
    createSwordAuras(this, Object.values(items));
    this.scene.start('Game');
  }
}
