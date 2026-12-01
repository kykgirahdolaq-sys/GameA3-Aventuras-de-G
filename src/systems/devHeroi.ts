import type Phaser from 'phaser';

// Gancho só de leitura para o smoke (modo dev): anota, a cada quadro, o que o herói mostra. Não muda nada no jogo.
const hero = 'player';

export interface MaoHeroi { textura: string; quadro: number; camada: 'atras' | 'frente'; x: number; y: number }
export interface QuadroHeroi { t: number; dir: string; andando: boolean; textura: string; quadro: number; flipX: boolean; maos: MaoHeroi[] }

interface GridHeroi {
  getFacingDirection(id: string): string;
  isMoving(id: string): boolean;
  move(id: string, direction: never): unknown;
}

export function ganchoDoHeroi(scene: Phaser.Scene, player: Phaser.GameObjects.Sprite, grid: GridHeroi) {
  let quadros: QuadroHeroi[] = [];
  let gravando = false;

  const ler = (): QuadroHeroi => {
    const maos: MaoHeroi[] = [];
    for (const objeto of scene.children.list) {
      const imagem = objeto as Phaser.GameObjects.Image;
      const textura = imagem.texture?.key ?? '';
      if (!textura.startsWith('mao-') || !imagem.visible) continue;
      maos.push({
        textura, quadro: Number(imagem.frame.name), camada: imagem.depth < player.depth ? 'atras' : 'frente',
        x: imagem.x - Math.floor(player.x), y: imagem.y - Math.floor(player.y)
      });
    }
    return {
      t: Math.round(scene.time.now), dir: grid.getFacingDirection(hero), andando: grid.isMoving(hero),
      textura: player.texture.key, quadro: Number(player.frame.name), flipX: player.flipX, maos
    };
  };
  const aoQuadro = () => { if (gravando) quadros.push(ler()); };

  return {
    gravar(ligar: boolean): void {
      gravando = ligar;
      if (ligar) { quadros = []; scene.events.on('postupdate', aoQuadro); } else scene.events.off('postupdate', aoQuadro);
    },
    quadros: (): QuadroHeroi[] => quadros,
    estado: (): QuadroHeroi => ler(),
    /** Dá um passo na direção (grid-engine); devolve se o herói já começou a andar. */
    mover(direcao: string): boolean {
      grid.move(hero, direcao as never);
      return grid.isMoving(hero);
    }
  };
}
