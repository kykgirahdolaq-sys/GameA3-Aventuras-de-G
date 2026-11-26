import Phaser from 'phaser';

// A faixa já começa no 0:31 da música original e repete sem fim enquanto a luta durar.
export const varkhazMusicKey = 'varkhaz-musica';
const volume = 0.12;

interface Player {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class VarkhazMusic {
  private player?: Player;
  private fallback?: Phaser.Sound.BaseSound;
  private playing = false;

  constructor(private readonly scene: Phaser.Scene, private muted: boolean) {}

  get active(): boolean {
    return this.playing;
  }

  start(): void {
    if (this.playing) return;
    this.playing = true;
    this.play();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.playing) return;
    if (this.player) {
      const now = this.player.source.context.currentTime;
      this.player.gain.gain.cancelScheduledValues(now);
      this.player.gain.gain.setTargetAtTime(muted ? 0 : volume, now, 0.08);
    } else if (muted) {
      this.fallback?.destroy();
      this.fallback = undefined;
    } else {
      this.play();
    }
  }

  stop(seconds = 0): void {
    this.playing = false;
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
    if (this.player || this.fallback) return;
    const sound = this.scene.sound;
    if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) {
      if (!this.muted) {
        this.fallback = sound.add(varkhazMusicKey, { loop: true, volume });
        this.fallback.play();
      }
      return;
    }
    const buffer = this.scene.cache.audio.get(varkhazMusicKey) as AudioBuffer | undefined;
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
    gain.gain.linearRampToValueAtTime(this.muted ? 0 : volume, now + 0.6);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
    this.player = { source, gain };
  }
}
