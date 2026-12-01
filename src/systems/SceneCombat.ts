import Phaser from 'phaser';
import type { CombatCue } from './CombatAudio';
import { reagirAoGolpe } from '../entities/BonecoTreino';
import type { Monster } from '../entities/Monster';
import type { Tile } from '../systems/progress';
import type { Item } from '../config/items';
import { ganharXp } from './stats';
import { consumiveis, sortearConsumivel } from '../config/consumiveis';

/**
 * ATENÇÃO: estado mutável do host (tempo, flags, alvo, música, chefes…) deve ser lido sempre vivo —
 * getter na implementação do host, nunca uma cópia tirada na criação. Copiar congela o valor
 * (foi a causa do crash de `invulnerableUntil` e do som mudo após trocar de mapa).
 */
export interface SceneCombatHost {
  progress: import('../systems/progress').Progress & {
    mochila: (string | null)[];
    ouro: number;
    xp: number;
    nivel: number;
    vida: number;
    mana: number;
    mapa: string;
    dragaoDerrotado: boolean;
    brasaPendente: boolean;
    fogoPendente: boolean;
    velakDerrotado: boolean;
    sonhoPendente: boolean;
    descobertos: string[];
    posicao: Tile | null;
    equipamento: Record<string, string>;
    municao: Record<string, number>;
    municaoAtiva: string | null;
  };
  gridEngine: {
    getPosition(id: string): Tile;
    removeCharacter(id: string): void;
  };
  sprites: Map<string, Phaser.GameObjects.Sprite>;
  walks: Map<string, any>;
  performing: Map<string, number>;
  monsters: Map<string, Monster>;
  target?: Monster;
  marker: { setVisible(visible: boolean): void };
  velak?: Monster;
  velakFight?: {
    active: boolean;
    limitDamage(amount: number): number;
    onDamage(now: number): void;
    defeat(): void;
  };
  dragon?: Monster;
  dragonFight?: { active: boolean; clear(): void; limitDamage?(amount: number): number; onDamage?(): void };
  varkhazMusic?: { stop(volume: number): void };
  velakMusic?: { stop(volume: number): void };
  sceneAudio: { playCombat(cue: CombatCue, detune?: number, pan?: number): void; stopCue?(cue: CombatCue): void };
  hurtPlayer(amount: number): void;
  isBoss(monster: Monster): boolean;
  selectTarget(monster?: Monster): void;
  startMusic(): void;
  getMusic(): Phaser.Sound.BaseSound | undefined;
  setMusic(music: Phaser.Sound.BaseSound | undefined): void;
  drop(item: Item, tile: Tile): void;
  say(text: string): void;
  pose(id: string, key: string, duration: number): void;
  float(sprite: Phaser.GameObjects.Sprite, text: string, color: number): void;
  hitSparks(sprite: Phaser.GameObjects.Sprite, color: number): void;
  playTime: number;
  shakeCamera(duration: number, strength: number): void;
  tweens: { add(config: any): any };
  time: { delayedCall(delay: number, callback: () => void): any };
  save(): void;
  items: Record<string, Item>;
  visual: Record<string, { shake: number }>;
  swordLoot: [string, number][];
  soltarEspadaForjavel?(tile: Tile): boolean;
  /** Arena da cena: recebe a morte de monstros comuns e do chefe (recompensa e vitória). */
  arena?: {
    monstroMorreu(): void;
    /** `sprite` fica vivo até a saída do chefe terminar (a arena apaga depois). */
    chefeMorreu(tile: Tile, sprite: Phaser.GameObjects.Sprite): void;
    /** Chefe ainda entrando em cena: não recebe dano. */
    readonly chefeInvulneravel: boolean;
    armaEmFalta?(): string | undefined;
  };
}

/** Resolução de dano, recompensas e derrota de monstros (incluindo chefões). */
export class SceneCombat {
  constructor(private readonly host: SceneCombatHost) {}

  damageMonster(monster: Monster, amount: number, cue: CombatCue = 'impacto-fisico'): number {
    const { host } = this;
    if (host.isBoss(monster)) {
      if (host.arena?.chefeInvulneravel) return 0;
      const exigida = host.arena?.armaEmFalta?.();
      if (exigida) {
        host.say(`Equipe ${host.items[exigida].nome} para ferir este chefe.`);
        return 0;
      }
    }
    const finalFight = monster === host.velak ? host.velakFight : undefined;
    amount = finalFight?.limitDamage(amount) ?? amount;
    if (monster === host.dragon) amount = host.dragonFight?.limitDamage?.(amount) ?? amount;
    if (amount <= 0) return 0;
    const treino = monster.species === 'boneco-treino';
    const infligido = treino ? amount : Math.min(amount, monster.vida);
    if (!treino) monster.vida -= amount;
    if (monster === host.dragon) host.dragonFight?.onDamage?.();
    host.sceneAudio.playCombat(cue);
    host.float(monster.sprite, `-${amount}`, 0xffdc94);
    host.hitSparks(monster.sprite, 0xffd88e);
    if (treino) {
      reagirAoGolpe(monster.sprite);
    } else if (amount >= 12) {
      if (host.visual[host.progress.mapa]?.shake) {
        host.shakeCamera(90, host.visual[host.progress.mapa].shake);
      }
      const animation = monster.sprite.anims.currentAnim;
      if (monster.sprite.anims.isPlaying) {
        monster.sprite.anims.pause();
        host.time.delayedCall(48, () => {
          if (monster.sprite.active && monster.sprite.anims.currentAnim === animation) monster.sprite.anims.resume();
        });
      }
    }
    host.say(`Você causou ${amount} de dano.`);
    if (!treino) host.pose(monster.id, 'hurt', 210);
    finalFight?.onDamage(host.playTime);
    if (monster.vida > 0) return infligido;
    if (monster.species === 'troll-chefe') {
      host.sceneAudio.stopCue?.('ataque-grakkar');
      host.sceneAudio.stopCue?.('rugido-grakkar');
    }
    host.sceneAudio.playCombat(monster === host.dragon ? 'morte-varkhaz' : monster.species === 'troll-chefe' ? 'morte-grakkar' : host.isBoss(monster) ? 'derrota-chefe' : 'queda-inimigo');

    const tile = host.gridEngine.getPosition(monster.id);
    host.gridEngine.removeCharacter(monster.id);
    host.sprites.delete(monster.id);
    host.walks.delete(monster.id);
    host.performing.delete(monster.id);
    host.monsters.delete(monster.id);
    monster.sprite.clearTint().disableInteractive();
    const dragon = monster === host.dragon;
    if (dragon) {
      host.dragonFight?.clear();
      host.dragonFight = undefined as unknown as typeof host.dragonFight;
      host.dragon = undefined as unknown as typeof host.dragon;
      monster.sprite.play('dragao-fall');
      host.varkhazMusic?.stop(0.7);
      host.varkhazMusic = undefined as unknown as typeof host.varkhazMusic;
      host.time.delayedCall(700, () => host.startMusic());
    }
    if (finalFight) {
      finalFight.defeat();
      host.velakMusic?.stop(0.7);
      host.time.delayedCall(700, () => host.startMusic());
      host.velakFight = undefined as unknown as typeof host.velakFight;
      host.velak = undefined as unknown as typeof host.velak;
    }
    host.hitSparks(monster.sprite, 0xcbbaa4);
    if (host.target === monster) host.selectTarget();
    if (host.isBoss(monster)) {
      host.say(`${monster.stats.name} caiu!`);
      // A saída do chefe (e o apagar do sprite) fica com a arena: ver BossEncounter.
      host.arena?.chefeMorreu(tile, monster.sprite);
    } else {
      host.tweens.add({ targets: monster.sprite, alpha: 0, duration: 350, onComplete: () => monster.sprite.destroy() });
      this.recompensaComum(monster, tile);
      host.arena?.monstroMorreu();
    }
    host.save();
    return infligido;
  }

  /** XP, ouro e loot aleatório de um monstro comum. */
  private recompensaComum(monster: Monster, tile: Tile): void {
    const { host } = this;
    host.progress.ouro += monster.stats.gold;
    host.say(`Você ganhou ${monster.stats.xp} de XP e ${monster.stats.gold} moedas.`);
    for (const nivel of ganharXp(host.progress, monster.stats.xp)) host.say(`Você chegou ao nível ${nivel}!`);
    if (Math.random() < consumiveis.chanceDrop) {
      host.drop(host.items[sortearConsumivel()], tile);
    } else if (Math.random() < 0.65) {
      const loot = Object.values(host.items).filter(item => item.tipo !== 'consumivel' && item.tipo !== 'arma');
      if (loot.length) host.drop(loot[Math.floor(Math.random() * loot.length)], tile);
    }
  }

}
