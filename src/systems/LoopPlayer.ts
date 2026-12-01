import type Phaser from 'phaser';
import type { MusicaLoop } from '../config/audioChefes';

/**
 * Toca uma música em WebAudio com loopStart/loopEnd (volta sem emenda). Sem WebAudio cai no loop simples do Phaser.
 * Tem `play`/`destroy` para poder ser guardada onde a cena guarda a música de fundo.
 */
export class LoopPlayer {
  private source?: AudioBufferSourceNode;
  private gain?: GainNode;
  private fallback?: Phaser.Sound.BaseSound;
  private ativo = false;

  constructor(private readonly sound: Phaser.Sound.BaseSoundManager, private readonly musica: MusicaLoop, private muted = false,
    private readonly fadeIn = 0.6) {}

  get tocando(): boolean { return this.ativo; }

  /** Estado do loop para teste/depuração. */
  get estado(): { chave: string; loop: boolean; loopStart: number; loopEnd: number; webAudio: boolean } | undefined {
    if (!this.ativo) return undefined;
    const s = this.source;
    return { chave: this.musica.chave, loop: s ? s.loop : true, loopStart: s?.loopStart ?? 0, loopEnd: s?.loopEnd ?? 0, webAudio: !!s };
  }

  play(): boolean {
    if (this.ativo) return true;
    this.ativo = true;
    this.iniciar();
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ativo) return;
    if (this.gain && this.source) {
      const now = this.source.context.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setTargetAtTime(muted ? 0 : this.musica.volume, now, 0.08);
    } else if (muted) {
      this.fallback?.destroy();
      this.fallback = undefined;
    } else {
      this.iniciar();
    }
  }

  stop(seconds = 0): void {
    this.ativo = false;
    this.fallback?.destroy();
    this.fallback = undefined;
    const { source, gain } = this;
    this.source = undefined;
    this.gain = undefined;
    if (!source || !gain) return;
    const now = source.context.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + seconds);
      source.stop(now + seconds);
    } catch { /* contexto já fechado */ }
  }

  destroy(): void { this.stop(0); }

  private iniciar(): void {
    if (this.source || this.fallback) return;
    const { musica } = this;
    const { sound } = this;
    if (!('context' in sound)) {
      if (!this.muted) {
        this.fallback = sound.add(musica.chave, { loop: true, volume: musica.volume });
        this.fallback.play();
      }
      return;
    }
    const buffer = sound.game.cache.audio.get(musica.chave) as AudioBuffer | undefined;
    if (!buffer) return;
    const context = (sound as Phaser.Sound.WebAudioSoundManager).context;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const now = context.currentTime;
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = musica.inicio;
    source.loopEnd = Math.min(musica.fim, buffer.duration);
    source.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(this.muted ? 0 : musica.volume, now + this.fadeIn);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
    this.source = source;
    this.gain = gain;
  }
}
