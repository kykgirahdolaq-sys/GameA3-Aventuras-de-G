import Phaser from 'phaser';
import type { BossConfig } from '../config/chefes';
import type { SomChefe } from '../config/audioChefes';
import type { BossAlvo, BossFx } from '../systems/BossEncounter';
import { deixaCorpo } from '../systems/ChefeCorpo';

type Alvo = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform
  & Phaser.GameObjects.Components.Alpha & Phaser.GameObjects.Components.Visible;
type Add = <T extends Phaser.GameObjects.GameObject>(object: T) => T;

const veilDepth = 1580;

function comoAlvo(alvo: BossAlvo): Alvo | undefined {
  const object = alvo as Alvo | undefined;
  return object && typeof object.setAlpha === 'function' && object.active ? object : undefined;
}

/**
 * Entrada (véu + nome/título + queda | surgir | rugido) e saída (desabar | dissolver) do chefe.
 * As Promises resolvem ao fim da duração da config, ou na hora se a cena fechar no meio.
 */
export class BossCinematics implements BossFx {
  /** `som` toca um som de chefe (respeita Som/Mudo no host). */
  constructor(private readonly scene: Phaser.Scene, private readonly som?: (cue: SomChefe) => void) {}

  entrada(cfg: BossConfig, alvo: BossAlvo): Promise<void> {
    const { duracaoMs, tipo } = cfg.entrada;
    if (cfg.entrada.som) this.som?.(cfg.entrada.som);
    return this.run(duracaoMs, (add, limpar) => {
      const { scene } = this;
      const veil = add(scene.add.rectangle(0, 0, 480, 270, 0x15132c, 0.52).setOrigin(0).setScrollFactor(0).setDepth(veilDepth));
      const name = add(scene.add.bitmapText(240, 112, 'pixel', cfg.nome, 22).setOrigin(0.5).setScrollFactor(0)
        .setTint(cfg.cor.titulo).setDepth(veilDepth + 1));
      const title = add(scene.add.bitmapText(240, 134, 'pixel-8', cfg.titulo, 8).setOrigin(0.5).setScrollFactor(0)
        .setTint(cfg.cor.titulo).setDepth(veilDepth + 1));
      const fade = Math.min(400, duracaoMs * 0.3);
      scene.tweens.add({ targets: [veil, name, title], alpha: 0, delay: duracaoMs - fade, duration: fade });
      const body = comoAlvo(alvo);
      if (!body) return;
      this.mostrarChefe(body, duracaoMs, limpar);
      const { x, y, scaleX, scaleY } = body;
      // Se a cena fechar no meio, o chefe volta ao repouso (posição, escala e opacidade originais).
      limpar(() => { if (body.active) body.setPosition(x, y).setScale(scaleX, scaleY).setAlpha(1); });
      body.setVisible(true);
      if (tipo === 'queda') {
        body.setAlpha(1).setY(y - 150);
        scene.tweens.add({
          targets: body, y, duration: duracaoMs * 0.55, ease: 'Cubic.In',
          onComplete: () => { scene.cameras.main.shake(duracaoMs * 0.35, 0.012); }
        });
      } else if (tipo === 'surgir') {
        body.setAlpha(0).setScale(scaleX * 0.9, scaleY * 0.9);
        scene.tweens.add({ targets: body, alpha: 1, scaleX, scaleY, duration: duracaoMs * 0.8, ease: 'Sine.Out' });
      } else {
        body.setAlpha(1);
        scene.cameras.main.shake(duracaoMs * 0.8, 0.008);
        scene.tweens.add({ targets: body, scaleX: scaleX * 1.12, scaleY: scaleY * 1.12, duration: duracaoMs * 0.2, yoyo: true, repeat: 1 });
      }
    });
  }

  /**
   * A câmera solta o herói, vai até o chefe (que pode nascer a 8–12 tiles, fora da tela), espera e volta,
   * tudo dentro de `duracaoMs`. O follow é restaurado no fim ou se a cena fechar (cleanup do `run`).
   */
  private mostrarChefe(body: Alvo, duracaoMs: number, limpar: (fn: () => void) => void): void {
    const { scene } = this;
    const cam = scene.cameras?.main;
    const heroi = (cam as unknown as { _follow?: Phaser.GameObjects.GameObject & { x: number; y: number } })?._follow;
    if (!cam || !heroi) return;
    const { x: ox, y: oy } = cam.followOffset;
    const lerp = { x: cam.lerp.x, y: cam.lerp.y };
    const centro = (body as unknown as Partial<Phaser.GameObjects.Sprite>).getCenter?.() ?? { x: body.x, y: body.y };
    const ida = Math.min(900, duracaoMs * 0.3);
    const volta = Math.min(700, duracaoMs * 0.22);
    cam.stopFollow();
    cam.pan(centro.x, centro.y, ida, 'Sine.easeInOut', true);
    const retorno = scene.time.delayedCall(Math.max(ida, duracaoMs - volta - 120), () => {
      if (heroi.active) cam.pan(heroi.x - ox, heroi.y - oy, volta, 'Sine.easeInOut', true);
    });
    limpar(() => {
      retorno.remove(false);
      try {
        cam.panEffect.reset();
        if (heroi.active) cam.startFollow(heroi, true, lerp.x, lerp.y, ox, oy);
      } catch { /* câmera já destruída com a cena */ }
    });
  }

  saida(cfg: BossConfig, alvo: BossAlvo): Promise<void> {
    const { duracaoMs, tipo } = cfg.saida;
    return this.run(duracaoMs, (_add, limpar) => {
      const { scene } = this;
      const body = comoAlvo(alvo);
      if (!body) return;
      // Ao fim o sprite some (invisível, sem destruir: quem o criou decide o resto).
      // Chefe que deixa corpo (Varkhaz, Grakkar): treme a tela, mas o sprite NÃO encolhe nem some (quem decide é `deixarCorpo`).
      const corpo = deixaCorpo(cfg.id);
      if (!corpo) limpar(() => { if (body.active) body.setVisible(false); });
      if (tipo === 'desabar') {
        scene.cameras.main.shake(duracaoMs * 0.5, 0.01);
        if (!corpo) scene.tweens.add({ targets: body, y: body.y + 10, scaleY: body.scaleY * 0.25, alpha: 0, duration: duracaoMs, ease: 'Cubic.In' });
      } else {
        (body as Partial<Phaser.GameObjects.Sprite>).setTintFill?.(0xdce6e9);
        scene.tweens.add({ targets: body, alpha: 0, scaleX: body.scaleX * 1.1, scaleY: body.scaleY * 1.1, duration: duracaoMs, ease: 'Sine.In' });
      }
    });
  }

  /** Roda `build`, espera `duracaoMs`, limpa tudo e resolve; também resolve na hora se a cena fechar. */
  private run(duracaoMs: number, build: (add: Add, limpar: (fn: () => void) => void) => void): Promise<void> {
    const { scene } = this;
    if (!scene.sys?.isActive()) return Promise.resolve();
    const objects: Phaser.GameObjects.GameObject[] = [];
    const cleanups: (() => void)[] = [];
    return new Promise<void>(resolve => {
      let finished = false;
      let timer: Phaser.Time.TimerEvent | undefined;
      const finish = () => {
        if (finished) return;
        finished = true;
        timer?.remove(false);
        scene.events.off(Phaser.Scenes.Events.SHUTDOWN, finish);
        scene.events.off(Phaser.Scenes.Events.DESTROY, finish);
        for (const object of objects) {
          if (!object.active) continue;
          scene.tweens?.killTweensOf(object);
          object.destroy();
        }
        for (const cleanup of cleanups) cleanup();
        resolve();
      };
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, finish);
      scene.events.once(Phaser.Scenes.Events.DESTROY, finish);
      build(object => { objects.push(object); return object; }, fn => cleanups.push(fn));
      timer = scene.time.delayedCall(duracaoMs, finish);
    });
  }
}
