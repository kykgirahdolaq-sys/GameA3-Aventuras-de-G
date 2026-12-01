import Phaser from 'phaser';
import { chefes } from '../config/chefes';
import { leituraDe, registrarCorpo } from './ChefeCorpo';
import { corpoDoDragaoDeVelak } from '../config/chefeCorpo';

/**
 * Corpo caído do dragão e o cordão espiritual que prende o espírito de Velak a ele.
 *
 * O cadáver é só cenário: não tem hitbox nem ocupa tile, quem recebe dano é o espírito.
 * Os quadros do cadáver são recortes do primeiro quadro de `velak-despertar` (o dragão
 * deitado, antes e depois das rachaduras acenderem); o cordão é redesenhado a cada quadro
 * em pixels inteiros, ondulando, com pulsos de energia correndo do corpo até o espírito.
 */
const corpseFrames = ['velak-cadaver', 'velak-cadaver-brilho'] as const;
// O recorte do dragão deitado e onde ele fica no quadro final da transformação (quadro 4,
// em que o corpo aparece espelhado em relação ao quadro 0).
const corpseCrop = { y: 0, height: corpoDoDragaoDeVelak.recorteAltura };
// O corpo tem a escala do dragão em luta (antes ficava em 1 e parecia encolher).
const corpseScale = chefes.velak.escala;
const corpseOffsetY = corpoDoDragaoDeVelak.deslocamentoY;
// Rachadura acesa no peito do dragão (onde o cordão nasce) e cauda do espírito (onde chega).
const corpseAnchor = { x: 78, y: 24 };
const spiritAnchor = { x: 79, y: 98 };

const outer = 0x423b77;
const glow = 0x6257a9;
const core = 0xd8c7ff;
const pulse = 0xf1ffff;

export function registerVelakCorpseFrames(scene: Phaser.Scene): void {
  const texture = scene.textures.get('velak-despertar');
  for (const [index, name] of corpseFrames.entries()) {
    if (!texture.has(name)) texture.add(name, 0, index * 160, corpseCrop.y, 160, corpseCrop.height);
  }
}

export class VelakSpirit {
  private readonly corpse: Phaser.GameObjects.Image;
  private readonly cracks: Phaser.GameObjects.Image;
  private readonly cord: Phaser.GameObjects.Graphics;
  private readonly started: number;
  private released = false;
  private readonly tick = () => this.draw();

  constructor(private readonly scene: Phaser.Scene, private readonly spirit: Phaser.GameObjects.Sprite) {
    registerVelakCorpseFrames(scene);
    // Canto do quadro do sprite (160x128 na escala de luta): o corpo nasce exatamente sobre o dragão deitado do quadro final.
    const x = spirit.x - spirit.originX * spirit.width * spirit.scaleX;
    const y = spirit.y - spirit.originY * spirit.height * spirit.scaleY + corpseOffsetY * corpseScale;
    const depth = Math.round(y + corpseCrop.height * corpseScale) - 1;
    this.corpse = scene.add.image(x, y, 'velak-despertar', corpseFrames[0]).setOrigin(0).setFlipX(true)
      .setScale(corpseScale).setDepth(depth);
    registrarCorpo(scene, 'velak', () => leituraDe('velak', this.corpse));
    this.cracks = scene.add.image(x, y, 'velak-despertar', corpseFrames[1]).setOrigin(0).setFlipX(true)
      .setScale(corpseScale)
      .setDepth(depth + 0.01)
      .setAlpha(0);
    // As rachaduras do peito pulsam no ritmo do cordão: o corpo ainda alimenta o espírito.
    scene.tweens.add({ targets: this.cracks, alpha: { from: 0.15, to: 0.75 }, duration: 900, yoyo: true,
      repeat: -1, ease: 'Sine.InOut' });
    this.cord = scene.add.graphics();
    this.started = scene.time.now;
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.draw();
  }

  /** Quando Velak morre de vez: o cordão se rompe, mas o corpo do dragão FICA no chão (some só ao sair da arena). */
  release(): void {
    if (this.released) return;
    this.released = true;
    const scene = this.scene;
    scene.tweens.add({ targets: this.cord, alpha: 0, duration: 520, ease: 'Cubic.In' });
    scene.tweens.killTweensOf(this.cracks);
    // As rachaduras se apagam devagar: o corpo fica inerte, no chão.
    scene.tweens.add({ targets: this.cracks, alpha: 1, duration: 260, yoyo: true,
      onComplete: () => scene.tweens.add({ targets: this.cracks, alpha: 0.12, duration: 600 }) });
    scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick);
    scene.time.delayedCall(560, () => { if (this.cord.active) this.cord.clear(); });
    for (let index = 0; index < 14; index++) {
      const x = this.corpse.x + (40 + ((index * 37) % 84)) * corpseScale;
      const y = this.corpse.y + (18 + ((index * 23) % 34)) * corpseScale;
      const mote = scene.add.rectangle(x, y, index % 3 ? 1 : 2, 2, index % 2 ? core : glow)
        .setDepth(this.corpse.depth + 1).setAlpha(0);
      scene.tweens.add({ targets: mote, alpha: { from: 0.9, to: 0 }, y: y - 14 - (index % 4) * 4,
        delay: index * 45, duration: 700, onComplete: () => mote.destroy() });
    }
  }

  destroy(): void {
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick);
    this.scene.tweens.killTweensOf([this.cord, this.cracks, this.corpse]);
    this.cord.destroy();
    this.cracks.destroy();
    this.corpse.destroy();
  }

  private draw(): void {
    if (!this.cord.active) return;
    const g = this.cord.clear();
    if (!this.spirit.active) return;
    const time = this.scene.time.now - this.started;
    const ax = this.corpse.x + corpseAnchor.x * corpseScale, ay = this.corpse.y + corpseAnchor.y * corpseScale;
    const sx = this.spirit.x - this.spirit.originX * this.spirit.width * this.spirit.scaleX;
    const sy = this.spirit.y - this.spirit.originY * this.spirit.height * this.spirit.scaleY;
    const bx = sx + spiritAnchor.x * this.spirit.scaleX, by = sy + spiritAnchor.y * this.spirit.scaleY + Math.sin(time / 260) * 1.5;
    const dx = bx - ax, dy = by - ay;
    const length = Math.hypot(dx, dy);
    if (length < 4) return;
    // Por baixo do espírito quando ele está atrás do corpo; sempre por cima do cadáver.
    g.setDepth(Math.max(this.corpse.depth + 0.02, this.spirit.depth - 0.5));
    const nx = -dy / length, ny = dx / length;
    // O cordão cede no meio (puxado para baixo) e ondula com uma onda que corre até o espírito.
    const sag = Math.min(26, length * 0.22);
    const steps = Math.max(16, Math.ceil(length));
    // Dois fios que se enroscam um no outro em volta da linha central, como uma corda de prata.
    const strand = (offset: number): [number, number][] => {
      const points: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ends = Math.sin(Math.PI * t);
        const wave = Math.sin(t * 7 - time / 170) * 3 * ends;
        const twist = Math.sin(t * length / 5 - time / 95 + offset) * 1.6 * (0.35 + ends * 0.65);
        points.push([
          Math.round(ax + dx * t + nx * (wave + twist)),
          Math.round(ay + dy * t + ny * (wave + twist) + sag * ends)
        ]);
      }
      return points;
    };
    const points = strand(0);
    const other = strand(Math.PI);
    const flicker = 0.8 + Math.sin(time / 90) * 0.12;
    // Halo largo, os dois fios em violeta e um fio claro que cintila no centro, em pixels inteiros.
    for (const [x, y] of points) g.fillStyle(outer, 0.5 * flicker).fillRect(x - 2, y - 2, 5, 5);
    for (const [x, y] of other) g.fillStyle(glow, 0.95).fillRect(x, y, 2, 2);
    for (const [x, y] of points) g.fillStyle(0x9588e2, 1).fillRect(x, y, 2, 2);
    for (const [index, [x, y]] of points.entries()) {
      if ((index >> 1) % 2 === Math.floor(time / 110) % 2) g.fillStyle(core, 1).fillRect(x, y, 1, 1);
    }
    // Ponta presa no corpo: um nó de luz sobre a rachadura do peito.
    g.fillStyle(glow, 0.6 * flicker).fillRect(ax - 3, ay - 3, 7, 7);
    g.fillStyle(core, 0.9).fillRect(ax - 1, ay - 1, 3, 3);
    // Pulsos de energia saem do corpo e sobem até o espírito.
    for (let p = 0; p < 3; p++) {
      const t = ((time / 1300) + p / 3) % 1;
      const [x, y] = points[Math.round(t * steps)];
      const fade = Math.sin(Math.PI * t);
      g.fillStyle(0x9588e2, 0.7 * fade).fillRect(x - 3, y - 3, 7, 7);
      g.fillStyle(pulse, fade).fillRect(x - 1, y - 2, 3, 5).fillRect(x - 2, y - 1, 5, 3);
    }
    // Fiapos que se soltam do cordão.
    for (let s = 0; s < 4; s++) {
      const life = ((time / 1700) + s * 0.29) % 1;
      const [x, y] = points[Math.round(((s * 0.23 + 0.12) % 1) * steps)];
      g.fillStyle(s % 2 ? core : glow, 0.8 * (1 - life))
        .fillRect(x + Math.round(Math.sin(life * 6 + s) * 2), y - Math.round(life * 10), 1, 1);
    }
  }
}
