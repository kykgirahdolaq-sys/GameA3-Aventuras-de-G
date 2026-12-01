import Phaser from 'phaser';
import type { CombatCue } from './CombatAudio';
import { musicaDoMapa } from '../config/audioChefes';
import { LoopPlayer } from './LoopPlayer';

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
  /** O herói está na sala do chefe? A música da arena não toca lá. */
  naSalaDoChefe(): boolean;
}

/** Controle de áudio da cena: música de fundo, sons e combate. */
export class SceneAudio {
  constructor(private readonly host: SceneAudioHost) {}

  startMusic(): void {
    const { host } = this;
    // No Templo, a mesma instância cuida da trilha da arena e das fases do Velak.
    if (host.progress.mapa === 'sonho' && host.velakMusic) return;
    if (host.muted || host.getMusic() || host.velakFight?.active || host.varkhazMusic?.active
      || host.naSalaDoChefe()) return;
    const loop = musicaDoMapa(host.progress.mapa);
    // Música com ponto de volta (Vila): WebAudio com loopStart/loopEnd; o LoopPlayer tem play/destroy como o som do Phaser.
    host.setMusic(loop
      ? new LoopPlayer(host.sound, loop) as unknown as Phaser.Sound.BaseSound
      : host.sound.add(`tema-${host.progress.mapa}`, { loop: true, volume: 0.24 }));
    host.getMusic()!.play();
  }

  /** A cada quadro: a música da arena para na sala do chefe e volta quando o herói sai dela. */
  heroiMudouDeLugar(): void {
    const { host } = this;
    if (!host.playing || host.transitioning) return;
    if (!host.naSalaDoChefe()) {
      this.startMusic();
      return;
    }
    const music = host.getMusic();
    if (!music) return;
    host.setMusic(undefined);
    if (music instanceof LoopPlayer) music.stop(0.8);
    else music.destroy();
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

  stopCue(cue: CombatCue): void { this.host.combatAudio.stopCue(cue); }

  playSound(key: string): void {
    const { host } = this;
    if (!host.muted) {
      host.sound.play(key, { volume: 0.35 });
    }
  }
}
