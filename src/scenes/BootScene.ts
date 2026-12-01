import { arenas } from '../config/arenas';
import Phaser from 'phaser';
import { combatVolumes } from '../systems/CombatAudio';
import { velakTracks } from '../systems/VelakMusic';
import { varkhazMusicKey } from '../systems/VarkhazMusic';
import { mapIds } from '../config/world';
import { musicasLoop, sonsChefes } from '../config/audioChefes';
import texturas from '../config/texturas.json';
import { items } from '../config/items';
import { chefes } from '../config/chefes';
import { createSwordAuras } from '../systems/SwordAura';
import { carregarVilaAdriel } from '../systems/VilaAdriel';
import { carregarChaoAdriel } from '../systems/ChaoAdriel';
import { carregarEfeitos, registrarEfeitos } from '../systems/SkillEffects';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload(): void {
    this.load.setPath(`${import.meta.env.BASE_URL}assets/`);
    this.load.atlas('interface', 'ui/interface.png', 'ui/interface.json');
    this.load.font('Grenze', 'ui/grenze.woff2', 'woff2');
    carregarEfeitos(this);
    this.load.atlas('habilidades', 'ui/habilidades.png', 'ui/habilidades.json');
    carregarVilaAdriel(this);
    carregarChaoAdriel(this.load);
    this.load.image('vale', 'tiles/vale.png');
    this.load.image('luz-pixel', 'arte/luz.png');
    this.load.image('sombra-pixel', 'arte/sombra.png');
    this.load.image('vinheta-pixel', 'arte/vinheta.png');
    this.load.image('adriel', 'tiles/adriel.png');
    for (const nome of ['grakkar', 'varkhaz', 'velak']) {
      this.load.spritesheet('vortice-' + nome, 'arte/vortice-' + nome + '.png', {frameWidth: 96, frameHeight: 128});
      this.load.image('aura-' + nome, 'arte/aura-' + nome + '.png');
    }
    this.load.image('cenarios', 'tiles/cenarios.png');
    this.load.multiatlas('arte-atlas', 'atlas/arte.json', `${import.meta.env.BASE_URL}assets/atlas/`);
    this.load.image('menu-portais', 'ui/menu-portais.png');
    this.load.image('alvo-marcado', 'ui/alvo-marcado.png');
    this.load.spritesheet('parede-fogo', 'arte/salas/parede-fogo.png', { frameWidth: 192, frameHeight: 192 });
    for (const { drop } of arenas) {
      this.load.spritesheet(`reliquia-${drop}`, `arte/equipamento/reliquia-${drop}.png`, { frameWidth: 64, frameHeight: 64 });
      this.load.image(`reliquia-icone-${drop}`, `arte/equipamento/${drop}-icone.png`);
    }
    for (const map of mapIds) {
      this.load.image(`entrada-${map}`, `ui/entrada-${map}.png`);
      this.load.tilemapTiledJSON(map, `maps/${map}.json`);
      this.load.audio(`tema-${map}`, `audio/tema-${map}.ogg`);
      if (map !== 'cidade') {
        this.load.image(`fundo-${map}`, `arte/${map}.png`);
        this.load.image(`sala-${map}`, `arte/salas/${map}.jpg`);
      }
      this.load.image(`radar-${map}`, `ui/radar-${map}.png`);
      this.load.image(`mini-${map}`, `arte/${map}-mini.png`);
    }
    this.load.bitmapFont('pixel', 'ui/pixel.png', 'ui/pixel.xml');
    for (const size of [8, 9]) this.load.bitmapFont(`pixel-${size}`, `ui/pixel-${size}.png`, `ui/pixel-${size}.xml`);
    for (const track of velakTracks) this.load.audio(`velak-musica-${track}`, `velak/${track}.ogg`);
    this.load.audio(varkhazMusicKey, musicasLoop.varkhaz.arquivo);
    for (const [cue, som] of Object.entries(sonsChefes)) this.load.audio(`chefe-${cue}`, som.arquivo);
    this.load.text('credits', 'characters/CREDITS.txt');
    this.load.image('letreiro-morte', 'ui/letreiro-morte.png');
    this.load.audio('morte-som', 'audio/morte.mp3');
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
    registrarEfeitos(this);
    createSwordAuras(this, Object.values(items));
    this.scene.start('Game');
  }
}
