import type Phaser from 'phaser';
import { tileSize } from '../config/movimento';
import atlas from '../config/skillFxAtlas.json';
import { efeitoPrincipal, type EfeitoVisual } from '../config/skillEffects';
import type { Efeito, Tecnica } from '../config/skillTree';
import type { Tile } from './progress';

const textura = 'pixelfx-skills';
const chaveAnimacao = (nome: string) => `${textura}-${nome}`;

const direcionais = new Set<EfeitoVisual>(['corte', 'corteIgneo', 'corteArcano', 'estocada', 'golpePesado', 'adagas']);
const pessoais = new Set<EfeitoVisual>(['escudo', 'barreira', 'cura', 'forja']);

export function carregarEfeitos(scene: Phaser.Scene): void {
  scene.load.multiatlas(textura, 'pixelfx/efeitos.json', `${import.meta.env.BASE_URL}assets/pixelfx/`);
}

export function registrarEfeitos(scene: Phaser.Scene): void {
  if (!scene.textures.exists(textura)) return;
  for (const [nome, cfg] of Object.entries(atlas)) {
    scene.anims.create({
      key: chaveAnimacao(nome),
      frames: scene.anims.generateFrameNames(textura, { prefix: `${nome}-`, start: 0, end: cfg.frames - 1 }),
      frameRate: cfg.fps
    });
  }
}

export interface ImpactoVisual {
  skill: Tecnica;
  efeito: Efeito;
  origem: Tile;
  centro: Tile;
  espadaEmChamas: boolean;
}

export function mostrarImpacto(scene: Phaser.Scene, evento: ImpactoVisual): void {
  const { skill, efeito, espadaEmChamas } = evento;
  const principal = efeitoPrincipal(skill, efeito, espadaEmChamas);
  tocar(scene, principal, evento);
  if (efeito.escudo && principal !== 'escudo' && principal !== 'barreira') {
    tocar(scene, skill.caminho === 'mago' || skill.caminho === 'bruxo' ? 'barreira' : 'escudo', evento);
  }
  if (efeito.cura && principal !== 'cura') tocar(scene, 'cura', evento);
  if (efeito.furtividade && principal !== 'fumaca') tocar(scene, 'fumaca', evento);
}

function tocar(scene: Phaser.Scene, nome: EfeitoVisual, { skill, efeito, centro, origem }: ImpactoVisual): void {
  const animacao = chaveAnimacao(nome);
  if (!scene.anims.exists(animacao)) return;

  const cfg = atlas[nome];
  const direcional = direcionais.has(nome);
  const ancora = pessoais.has(nome) || direcional || nome === 'fumaca' ? origem : centro;
  const x = Math.round((ancora.x + .5) * tileSize);
  const y = Math.round((ancora.y + .75) * tileSize);
  const escala = cfg.largura && efeito.raio && !pessoais.has(nome) && nome !== 'fumaca'
    ? Math.min(1.2, Math.max(.45, (2 * efeito.raio * tileSize + 24) / cfg.largura))
    : cfg.escala * (skill.grupo === 'ultimate' ? 1.18 : 1);
  const efeitoSprite = scene.add.sprite(x, y, textura, `${nome}-0`)
    .setOrigin(cfg.origem[0], cfg.origem[1]).setScale(escala).setDepth(Math.max(1520, y + 1));

  if (direcional) {
    const dx = centro.x - origem.x;
    const dy = centro.y - origem.y;
    if (dx < 0) efeitoSprite.setFlipX(true);
    if (dy) efeitoSprite.setRotation(Math.atan2(dy, Math.abs(dx)) * .58 * (dx < 0 ? -1 : 1));
  }

  // Folhas baseadas em loops entram e saem sem cortar a luz do último quadro.
  const duracao = 1000 * cfg.frames / cfg.fps;
  scene.tweens.add({ targets: efeitoSprite, alpha: 0, delay: duracao * .72, duration: duracao * .28 });
  efeitoSprite.once('animationcomplete', () => efeitoSprite.destroy());
  efeitoSprite.play(animacao);
}
