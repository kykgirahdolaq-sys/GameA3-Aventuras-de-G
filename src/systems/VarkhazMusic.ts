import type Phaser from 'phaser';
import { musicasLoop } from '../config/audioChefes';
import { LoopPlayer } from './LoopPlayer';

// Música da luta contra o Varkhaz: loop sem emenda (pontos em config/audioChefes). Só toca dentro da arena dele.
export const varkhazMusicKey = musicasLoop.varkhaz.chave;

export class VarkhazMusic {
  private readonly player: LoopPlayer;
  private playing = false;

  constructor(scene: Phaser.Scene, muted: boolean) {
    this.player = new LoopPlayer(scene.sound, musicasLoop.varkhaz, muted);
  }

  get active(): boolean {
    return this.playing;
  }

  /** Estado do loop (teste). */
  get estado() { return this.player.estado; }

  start(): void {
    if (this.playing) return;
    this.playing = true;
    this.player.play();
  }

  setMuted(muted: boolean): void {
    this.player.setMuted(muted);
  }

  stop(seconds = 0): void {
    this.playing = false;
    this.player.stop(seconds);
  }
}
