import type Phaser from 'phaser';
import { sonsChefes, type SomChefe } from '../config/audioChefes';

export const combatVolumes = {
  'passo-terra': 0.16, 'passo-pedra': 0.14,
  corte: 0.33, estocada: 0.34, adaga: 0.37,
  'ataque-jogador-normal': 0.4, 'ataque-jogador-acerto': 0.4,
  arco: 0.32, besta: 0.39, arremesso: 0.32,
  'impacto-fisico': 0.37, 'impacto-flecha': 0.33,
  'impacto-fogo': 0.39, 'impacto-gelo': 0.36, 'impacto-veneno': 0.33,
  esquiva: 0.33, 'aviso-inimigo': 0.24, 'ataque-inimigo': 0.33,
  'dano-heroi': 0.44, 'queda-inimigo': 0.30,
  'aviso-varkhaz': 0.37, 'fogo-varkhaz': 0.49,
  'aviso-velak': 0.33, 'impacto-velak': 0.43, 'fase-velak': 0.42,
  'teleporte-velak': 0.34, 'derrota-chefe': 0.50
} as const;

export type CombatCue = keyof typeof combatVolumes | SomChefe;

/** Chave de áudio no Phaser: sons de chefes vêm de config/audioChefes, o resto de `combate-<cue>`. */
export const combatKey = (cue: CombatCue): string => (cue in sonsChefes ? `chefe-${cue}` : `combate-${cue}`);
const combatVolume = (cue: CombatCue): number =>
  cue in sonsChefes ? sonsChefes[cue as SomChefe].volume : combatVolumes[cue as keyof typeof combatVolumes];

export class CombatAudio {
  private readonly voices = new Set<Phaser.Sound.BaseSound>();
  private readonly cues = new Map<Phaser.Sound.BaseSound, CombatCue>();
  private readonly last = new Map<CombatCue, number>();
  /** Cues de chefe que de fato tocaram (para o roteiro de teste conferir). */
  readonly tocados: CombatCue[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  play(cue: CombatCue, detune = 0, pan = 0): void {
    const now = this.scene.time.now;
    if (now - (this.last.get(cue) ?? -Infinity) < (cue === 'ataque-grakkar' ? 3000 : 65) || this.voices.size >= 12) return;
    const voice = this.scene.sound.add(combatKey(cue), { volume: combatVolume(cue), detune, pan });
    this.voices.add(voice);
    this.cues.set(voice, cue);
    const dispose = () => {
      this.voices.delete(voice);
      this.cues.delete(voice);
      voice.destroy();
    };
    voice.once('complete', dispose);
    if (voice.play()) {
      this.last.set(cue, now);
      if (cue in sonsChefes || cue === 'derrota-chefe' || cue === 'fase-velak') this.tocados.push(cue);
    } else dispose();
  }

  stopCue(cue: CombatCue): void {
    for (const [voice, atual] of this.cues) {
      if (atual !== cue) continue;
      this.voices.delete(voice);
      this.cues.delete(voice);
      voice.destroy();
    }
  }

  stop(): void {
    for (const voice of this.voices) voice.destroy();
    this.voices.clear();
    this.cues.clear();
    this.last.clear();
  }
}
