import type Phaser from 'phaser';

export interface Clareira {
  nome: string; ordem: number; x: number; y: number; w: number; h: number;
}
export function desenharPraca(scene: Phaser.Scene): void {
  const { caixa, cenas } = scene.cache.json.get('praca-ambiente');
  for (const [nome, depth] of [['chao', -89], ['copas', 1300]] as const) {
    scene.add.image(caixa.x, caixa.y, 'praca-' + nome).setOrigin(0).setDepth(depth);
  }
  for (const c of cenas as Clareira[]) {
    // O recorte lateral inclui os pés das lápides e dos arbustos laterais.
    const base = c.y + Math.ceil(c.h * .73);
    const aderecos = scene.add.image(caixa.x, caixa.y, 'praca-frente').setOrigin(0)
      .setCrop(c.x - caixa.x, c.y - caixa.y, c.w, c.h).setDepth(-70);
    const ordenar = () => {
      const grade = (scene as Phaser.Scene & {gridEngine: {getPosition(id: string): {y:number}}}).gridEngine;
      const depth = (grade.getPosition('player').y + 1) * 32 < base ? 1200 : -70;
      if (aderecos.depth !== depth) aderecos.setDepth(depth);
    };
    scene.events.on('postupdate', ordenar);
    scene.events.once('shutdown', () => scene.events.off('postupdate', ordenar));
    const brilho = scene.add.image(c.x, c.y, 'aura-' + c.nome).setOrigin(0).setDepth(-78).setBlendMode('ADD').setAlpha(0);
    scene.tweens.add({ targets: brilho, alpha: .32, y: c.y - 1, duration: 850 + 170 * c.ordem, yoyo: true, repeat: -1 });
  }
}
