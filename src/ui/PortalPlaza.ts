import Phaser from 'phaser';
import { portaisDaPraca, totalPortais, type ArenaId } from '../config/arenas';
import { tileSize } from '../config/movimento';

/** vencida = chefe já derrotado (continua aberta para repetir); aberta = pode entrar; trancada = falta vencer a anterior. */
export type EstadoPortal = 'vencida' | 'aberta' | 'trancada' | 'embreve';

/** Estado pronto de cada portal; o cálculo é de `systems/arenaProgress`. */
export interface PortalPlazaItem {
  ordem: number;
  estado: EstadoPortal;
  /** Nome da arena ("Em breve" nas ainda sem arena). */
  rotulo: string;
}

/** Contrato que o G-Back cumpre no `GameScene`/arenaProgress: estado pronto dos 12 portais. */
export interface PlazaSource { plazaItems(): PortalPlazaItem[] }

/** Estado de quem ainda não tem progresso: só a primeira arena aberta. */
export function defaultPlazaItems(): PortalPlazaItem[] {
  return portaisDaPraca.map(portal => ({
    ordem: portal.ordem,
    rotulo: portal.rotulo,
    estado: !portal.arena ? 'embreve' : portal.ordem === 1 ? 'aberta' : 'trancada'
  }));
}

export interface PortalPlazaPoint { ordem: number; x: number; y: number }

// Os arcos fazem parte da paisagem. A luz e as chispas animam só o interior de cada arco.
const estilos = {
  cripta: { nome: 'Grakkar', cor: 0x57e99c },
  pico: { nome: 'Varkhaz', cor: 0xff6838 },
  covil: { nome: 'Velak', cor: 0xc488ff }
} satisfies Record<ArenaId, { nome: string; cor: number }>;

/** Lê os objetos `praca-N` (propriedade `ordem`) da camada `portais` do mapa. */
export function readPlazaPoints(map: Phaser.Tilemaps.Tilemap): PortalPlazaPoint[] {
  const points: PortalPlazaPoint[] = [];
  for (const object of map.getObjectLayer('portais')?.objects ?? []) {
    const order = (object.properties ?? []).find((prop: { name: string }) => prop.name === 'ordem')?.value;
    if (typeof order !== 'number' || order < 1 || order > totalPortais) continue;
    points.push({
      ordem: order,
      x: Math.floor((object.x ?? 0) / tileSize) * tileSize + tileSize / 2,
      y: Math.floor((object.y ?? 0) / tileSize) * tileSize + tileSize / 2
    });
  }
  return points.sort((a, b) => a.ordem - b.ordem);
}

/** Texto curto sob o portal. */
export function plazaCaption(item: PortalPlazaItem, all: readonly PortalPlazaItem[]): string {
  if (item.estado === 'embreve') return 'EM BREVE';
  if (item.estado === 'trancada') {
    const previous = all.find(other => other.ordem === item.ordem - 1);
    return `Vença ${previous?.rotulo ?? 'a anterior'}`;
  }
  return item.rotulo;
}

/** Anima os portais que têm arco na paisagem e indica o estado de cada arena. */
export class PortalPlaza {
  private readonly points: PortalPlazaPoint[];
  private objects: Phaser.GameObjects.GameObject[] = [];
  /** O que cada portal mostra agora (para o roteiro de teste conferir sem ler pixels). */
  private readonly marcas = new Map<number, { estado: EstadoPortal; sinais: string[] }>();

  constructor(private readonly scene: Phaser.Scene, map: Phaser.Tilemaps.Tilemap) {
    this.points = readPlazaPoints(map);
  }

  /** Redesenha a praça; chame ao entrar no mapa e depois de cada vitória. */
  set(items: readonly PortalPlazaItem[]): void {
    this.destroy();
    for (const point of this.points) {
      const item = items.find(other => other.ordem === point.ordem);
      const arena = portaisDaPraca.find(portal => portal.ordem === point.ordem)?.arena;
      if (item && arena) this.draw(point, item, estilos[arena]);
    }
  }

  /** Estado e sinais visuais de cada portal: aberta = anel; trancada = véu, cadeado e correntes; vencida = selo dourado. */
  resumo(): { ordem: number; estado: EstadoPortal; sinais: string[] }[] {
    return [...this.marcas].map(([ordem, marca]) => ({ ordem, ...marca })).sort((a, b) => a.ordem - b.ordem);
  }

  destroy(): void {
    for (const object of this.objects) {
      this.scene.tweens.killTweensOf(object);
      object.destroy();
    }
    this.objects = [];
  }

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }

  private draw({ x, y }: PortalPlazaPoint, item: PortalPlazaItem, estilo: typeof estilos[ArenaId]): void {
    const { scene } = this;
    const { cor, nome } = estilo;
    const trancado = item.estado === 'trancada';

    // O Grid Engine reordena a camada vila para depth 1 ao inicializar o mapa.
    const chave = 'vortice-' + nome.toLowerCase();
    const vortice = this.track(scene.add.sprite(x - 48, y - 144, chave).setOrigin(0).setDepth(1.01));
    if (!scene.anims.exists(chave)) {
      scene.anims.create({ key: chave, frames: scene.anims.generateFrameNumbers(chave, {start: 0, end: 11}), frameRate: 6, repeat: -1 });
    }
    vortice.play(chave).setAlpha(trancado ? .74 : 1);
    vortice.anims.timeScale = trancado ? .52 : 1;

    const sinais = this.sinais({ x, y }, item, estilo);
    this.marcas.set(item.ordem, { estado: item.estado, sinais });

    const legenda = trancado ? `${nome} · Selado` : nome;
    const texto = scene.add.bitmapText(x, y + 15, 'pixel-8', legenda, 8).setOrigin(.5).setTint(cor).setDepth(1501);
    const placa = scene.add.rectangle(x, y + 15, texto.width + 10, 13, 0x121621, .88)
      .setStrokeStyle(1, cor, .62).setDepth(1500);
    this.track(placa);
    this.track(texto);
  }

  /** Marcas do estado e animações próprias de cada arco (verde com runas, brasas, névoa violeta). */
  private sinais({ x, y }: { x: number; y: number }, item: PortalPlazaItem, estilo: typeof estilos[ArenaId]): string[] {
    const { scene } = this;
    const { cor } = estilo;
    const nome = estilo.nome;
    const sinais: string[] = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => this.track(o);
    const sobe = (alvo: Phaser.GameObjects.GameObject, dy: number, dur: number, atraso = 0) =>
      scene.tweens.add({ targets: alvo, y: '-=' + dy, alpha: 0.02, duration: dur, delay: atraso, repeat: -1 });

    if (item.estado === 'trancada') {
      add(scene.add.rectangle(x, y - 70, 78, 96, 0x0b0f1a, 0.42).setDepth(1.04));
      const g = add(scene.add.graphics().setDepth(1.05));
      g.lineStyle(2, 0x6c7384, 0.95); g.lineBetween(x - 36, y - 108, x + 36, y - 30); g.lineBetween(x + 36, y - 108, x - 36, y - 30);
      g.fillStyle(0x9aa0ad, 1).fillRect(x - 7, y - 76, 14, 11); g.fillStyle(0x2d3340, 1).fillRect(x - 1, y - 72, 2, 4);
      g.lineStyle(2, 0x9aa0ad, 1).strokeCircle(x, y - 78, 5);
      sinais.push('veu', 'cadeado', 'correntes');
      return sinais;
    }
    const anel = add(scene.add.ellipse(x, y - 4, 54, 18).setStrokeStyle(2, item.estado === 'vencida' ? 0xe2b04a : cor, 0.9).setDepth(1.02));
    scene.tweens.add({ targets: anel, alpha: item.estado === 'vencida' ? 0.5 : 1, scaleX: 1.12, scaleY: 1.2, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    sinais.push('anel');
    if (item.estado === 'vencida') {
      const g = add(scene.add.graphics().setDepth(1.05));
      g.fillStyle(0x2b2230, 1).fillCircle(x, y - 128, 9); g.lineStyle(2, 0xe2b04a, 1).strokeCircle(x, y - 128, 9);
      g.lineStyle(2, 0xffe08a, 1).lineBetween(x - 4, y - 128, x - 1, y - 124).lineBetween(x - 1, y - 124, x + 5, y - 133);
      sinais.push('selo');
    }
    if (nome === 'Grakkar') { // Cripta: fios de luz verde e runas que piscam nas colunas
      for (let i = 0; i < 4; i++) sobe(add(scene.add.circle(x - 16 + i * 11, y - 28, 2, cor, 0.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.03)), 48, 2300 + i * 260, i * 520);
      for (const dx of [-32, 32]) { const runa = add(scene.add.graphics().setDepth(1.04)); runa.fillStyle(cor, 1).fillRect(x + dx - 1, y - 78, 2, 9).fillRect(x + dx - 3, y - 78, 6, 2).fillRect(x + dx + 1, y - 75, 3, 2); scene.tweens.add({ targets: runa, alpha: 0.2, duration: 700 + Math.abs(dx) * 9, yoyo: true, repeat: -1 }); }
      sinais.push('runas', 'fios-verdes');
    } else if (nome === 'Varkhaz') { // Pico: brasas subindo e calor no chão
      for (let i = 0; i < 6; i++) sobe(add(scene.add.rectangle(x - 20 + i * 8, y - 16, 2, 2, i % 2 ? 0xffad57 : 0xff6838, 0.9).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.03)), 60, 1500 + i * 210, i * 330);
      scene.tweens.add({ targets: add(scene.add.ellipse(x, y - 8, 70, 16, 0xff6838, 0.16).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.02)), alpha: 0.32, duration: 800, yoyo: true, repeat: -1 });
      sinais.push('brasas', 'calor');
    } else { // Covil: névoa violeta ao pé do arco e brilho de cristal
      for (const [dx, dy] of [[-30, -36], [28, -50], [-26, -80]]) { const brilho = add(scene.add.rectangle(x + dx, y + dy, 2, 2, 0xe6d2ff, 1).setDepth(1.04)); scene.tweens.add({ targets: brilho, alpha: 0, duration: 600 + Math.abs(dx) * 20, yoyo: true, repeat: -1 }); }
      sinais.push('nevoa', 'cristais');
    }
    return sinais;
  }
}
