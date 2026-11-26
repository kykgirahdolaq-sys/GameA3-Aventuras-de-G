import type Phaser from 'phaser';

export const combatVolumes = {
  'passo-terra': 0.16, 'passo-pedra': 0.14,
  corte: 0.33, estocada: 0.34, adaga: 0.37,
  arco: 0.32, besta: 0.39, arremesso: 0.32,
  'impacto-fisico': 0.37, 'impacto-flecha': 0.33,
  'impacto-fogo': 0.39, 'impacto-gelo': 0.36, 'impacto-veneno': 0.33,
  esquiva: 0.33, 'aviso-inimigo': 0.24, 'ataque-inimigo': 0.33,
  'dano-heroi': 0.44, 'queda-inimigo': 0.30,
  'aviso-varkhaz': 0.37, 'fogo-varkhaz': 0.49,
  'aviso-velak': 0.33, 'impacto-velak': 0.43, 'fase-velak': 0.42,
  'teleporte-velak': 0.34, 'derrota-chefe': 0.50
} as const;

export type CombatCue = keyof typeof combatVolumes;

export class CombatAudio {
  private readonly voices = new Set<Phaser.Sound.BaseSound>();
  private readonly last = new Map<CombatCue, number>();

  constructor(private readonly scene: Phaser.Scene) {}

  play(cue: CombatCue, detune = 0, pan = 0): void {
    const now = this.scene.time.now;
    if (now - (this.last.get(cue) ?? -Infinity) < 65 || this.voices.size >= 12) return;
    const voice = this.scene.sound.add(`combate-${cue}`, { volume: combatVolumes[cue], detune, pan });
    this.voices.add(voice);
    const dispose = () => {
      this.voices.delete(voice);
      voice.destroy();
    };
    voice.once('complete', dispose);
    if (voice.play()) this.last.set(cue, now);
    else dispose();
  }

  stop(): void {
    for (const voice of this.voices) voice.destroy();
    this.voices.clear();
    this.last.clear();
  }
}
