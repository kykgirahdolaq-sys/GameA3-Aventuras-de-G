import Phaser from 'phaser';
import type { CombatCue } from './CombatAudio';

/**
 * ATENÇÃO: estado mutável do host (tempo, flags, alvo, música, chefes…) deve ser lido sempre vivo —
 * getter na implementação do host, nunca uma cópia tirada na criação. Copiar congela o valor
 * (foi a causa do crash de `invulnerableUntil` e do som mudo após trocar de mapa).
 */
export interface SceneAudioHost {
  muted: boolean;
  setMuted(muted: boolean): void;
  playing: boolean;
  transitioning: boolean;
  velakFight?: { active: boolean };
  varkhazMusic?: { active: boolean; setMuted(muted: boolean): void };
  velakMusic?: { setMuted(muted: boolean): void };
  combatAudio: import('./CombatAudio').CombatAudio;
  getMusic(): Phaser.Sound.BaseSound | undefined;
  setMusic(music: Phaser.Sound.BaseSound | undefined): void;
  sound: Phaser.Sound.BaseSoundManager;
  saveSoundMuted(muted: boolean): void;
  progress: { mapa: string };
}

/** Controle de áudio da cena: música de fundo, sons e combate. */
export class SceneAudio {
  constructor(private readonly host: SceneAudioHost) {}

  startMusic(): void {
    const { host } = this;
    if (host.muted || host.getMusic() || host.velakFight?.active || host.varkhazMusic?.active) return;
    host.setMusic(host.sound.add(`tema-${host.progress.mapa}`, { loop: true, volume: 0.24 }));
    host.getMusic()!.play();
  }

  toggleAudio(): void {
    const { host } = this;
    const next = !host.muted;
    host.setMuted(next);
    host.saveSoundMuted(next);
    host.velakMusic?.setMuted(next);
    host.varkhazMusic?.setMuted(next);
    if (next) {
      host.combatAudio.stop();
      host.getMusic()?.destroy();
      host.setMusic(undefined);
    } else if (host.playing) {
      this.startMusic();
    }
  }

  playCombat(cue: CombatCue, detune = 0, pan = 0): void {
    const { host } = this;
    if (host.playing && !host.transitioning && !host.muted) {
      host.combatAudio.play(cue, detune, pan);
    }
  }

  playSound(key: string): void {
    const { host } = this;
    if (!host.muted) {
      host.sound.play(key, { volume: 0.35 });
    }
  }
}
