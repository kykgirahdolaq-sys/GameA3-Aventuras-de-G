import Phaser from 'phaser';
import { velakFaixaDaFase } from '../config/audioChefes';

export const velakTracks = ['corpo', 'espirito', 'final'] as const;
type Track = typeof velakTracks[number];

interface Player {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class VelakMusic {
  private current?: Track;
  private player?: Player;
  private fallback?: Phaser.Sound.BaseSound;
  private muted = false;

  /** Faixa tocando agora (teste). */
  get faixa(): Track | undefined { return this.current; }

  constructor(private readonly scene: Phaser.Scene, muted: boolean) {
    this.muted = muted;
  }

  setPhase(phase: number): void {
    const track: Track = velakFaixaDaFase(phase);
    if (this.current === track) return;
    this.stop(0.48);
    this.current = track;
    this.play();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.player && this.scene.sound instanceof Phaser.Sound.WebAudioSoundManager) {
      const now = this.scene.sound.context.currentTime;
      this.player.gain.gain.cancelScheduledValues(now);
      this.player.gain.gain.setTargetAtTime(muted ? 0 : 0.48, now, 0.08);
    } else if (muted) {
      this.fallback?.destroy();
      this.fallback = undefined;
    } else {
      this.play();
    }
  }

  stop(seconds = 0): void {
    this.current = undefined;
    this.fallback?.destroy();
    this.fallback = undefined;
    const player = this.player;
    this.player = undefined;
    if (!player) return;
    const now = player.source.context.currentTime;
    player.gain.gain.cancelScheduledValues(now);
    player.gain.gain.setValueAtTime(player.gain.gain.value, now);
    player.gain.gain.linearRampToValueAtTime(0, now + seconds);
    player.source.stop(now + seconds);
  }

  private play(): void {
    if (!this.current || this.player || this.fallback) return;
    const soundKey = `velak-musica-${this.current}`;
    const sound = this.scene.sound;
    if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) {
      if (!this.muted) {
        this.fallback = sound.add(soundKey, { loop: true, volume: 0.48 });
        this.fallback.play();
      }
      return;
    }
    const buffer = this.scene.cache.audio.get(soundKey) as AudioBuffer | undefined;
    if (!buffer) return;
    const context = sound.context;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const now = context.currentTime;
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.48, now + 0.48);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
    this.player = { source, gain };
  }
}
