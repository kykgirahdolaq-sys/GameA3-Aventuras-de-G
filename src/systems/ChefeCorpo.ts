import Phaser from 'phaser';
import { chefePorEspecie } from '../config/chefes';
import { corposDosChefes } from '../config/chefeCorpo';

export interface LeituraDoCorpo {
  chefe: string; textura: string; escala: number; visivel: boolean; viva: boolean; alpha: number;
  largura: number; altura: number; x: number; y: number;
}
const registro = new WeakMap<Phaser.Scene, Map<string, () => LeituraDoCorpo>>();

/** Registra um corpo para o gancho de teste (modo dev): quem o cria diz como lê-lo. */
export function registrarCorpo(scene: Phaser.Scene, chefe: string, ler: () => LeituraDoCorpo): void {
  let mapa = registro.get(scene);
  if (!mapa) {
    mapa = new Map();
    registro.set(scene, mapa);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => registro.delete(scene));
  }
  mapa.set(chefe, ler);
}

/** Leitura dos corpos que a arena guarda (só para o roteiro). */
export const lerCorpos = (scene: Phaser.Scene): LeituraDoCorpo[] => [...(registro.get(scene)?.values() ?? [])].map(ler => ler());

export const leituraDe = (chefe: string, obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite): LeituraDoCorpo => ({
  chefe, textura: obj.texture.key, escala: obj.scaleX, visivel: obj.visible, viva: obj.active, alpha: obj.alpha,
  largura: Math.round(obj.displayWidth), altura: Math.round(obj.displayHeight), x: Math.round(obj.x), y: Math.round(obj.y)
});

/** Chefe que deixa o próprio sprite como corpo (Varkhaz, Grakkar): a saída não pode encolher nem esconder o sprite. */
export const deixaCorpo = (id: string): boolean => id in corposDosChefes;

/**
 * Transforma o sprite do chefe morto em corpo: para a animação, fixa o quadro, mantém a escala de luta e some só ao
 * fechar a cena (o jogo não o destrói). Sem corpo configurado (ex.: espírito do Velak), apaga o sprite como antes.
 * Devolve true se o corpo ficou.
 */
export function deixarCorpo(sprite: Phaser.GameObjects.Sprite, especie: string): boolean {
  const cfg = chefePorEspecie(especie);
  const corpo = cfg && corposDosChefes[cfg.id];
  if (!cfg || !corpo || !sprite?.active) return false;
  sprite.anims.stop();
  sprite.setFrame(corpo.quadro).setScale(cfg.escala).setAlpha(1).setVisible(true).setAngle(corpo.angulo).setTint(corpo.tinta);
  if (corpo.tinta === 0xffffff) sprite.clearTint();
  // Fica sob o herói e os monstros: profundidade pelos pés, uma vez (o sprite já saiu da lista que a atualiza).
  sprite.setDepth(Math.round(sprite.y + sprite.height * (1 - sprite.originY)) - 1);
  sprite.disableInteractive();
  registrarCorpo(sprite.scene, cfg.id, () => leituraDe(cfg.id, sprite));
  return true;
}
