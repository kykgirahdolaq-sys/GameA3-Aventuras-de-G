/**
 * Músicas em loop sem emenda e sons de chefes (2.4c). Os números de loop vêm de
 * `node scripts/audio-loop.mjs <mp3> <fimMin> <fimMax> [inicioMax] [duracaoMin] [inicioMin]` (compara o espectro de 1,5 s antes
 * dos dois pontos e afina no sample, em cruzamento por zero) e o .ogg sai de `scripts/audio-gerar-loop.mjs`, que cruza o fim com o
 * trecho anterior ao ponto de volta: ao pular de `fim` para `inicio` (loopStart/loopEnd do WebAudio) não há silêncio nem clique.
 */
export interface MusicaLoop {
  /** Chave do Phaser (cache de áudio). */
  chave: string;
  /** Arquivo em `public/assets/`. */
  arquivo: string;
  /** Ponto de volta, em segundos (amostra 93266 a 48 kHz etc. ficam no commit). */
  inicio: number;
  /** Ponto de saída, em segundos: o arquivo termina nele. */
  fim: number;
  volume: number;
}

export const musicasLoop = {
  /** Vila de Adriel: "Cântico das Ruínas", período de exatamente 152,000 s (compasso inteiro), volta perto de 2:34. */
  cidade: { chave: 'tema-cidade', arquivo: 'audio/tema-cidade.ogg', inicio: 1.943, fim: 153.943, volume: 0.24 },
  /** Arena da Cripta (antes da sala do chefe): "Floresta Esquecida", loop de 95,96 s (1:05 a 2:41) com emenda de 1 s. */
  ruinas: { chave: 'tema-ruinas', arquivo: 'audio/tema-ruinas.ogg', inicio: 64.5521, fim: 160.5119, volume: 0.2 },
  /** Arena do Pico das Cinzas (antes da sala do chefe): "Pico das Cinzas", loop de 162,46 s (0:04 a 2:47). */
  cume: { chave: 'tema-cume', arquivo: 'audio/tema-cume.ogg', inicio: 4.2131, fim: 166.6746, volume: 0.18 },
  /** Sala do Varkhaz: "Luta contra o Varkhaz", loop de 119,17 s (2,09 s a 2:01), melhor par do arquivo inteiro. */
  varkhaz: { chave: 'varkhaz-musica', arquivo: 'audio/batalha-varkhaz.ogg', inicio: 2.0918, fim: 121.2644, volume: 0.16 }
} as const satisfies Record<string, MusicaLoop>;

/** Mapas cuja música é um loop com pontos (os outros repetem o arquivo inteiro). */
export const musicaDoMapa = (mapa: string): MusicaLoop | undefined =>
  mapa === 'cidade' || mapa === 'ruinas' || mapa === 'cume' ? musicasLoop[mapa] : undefined;

/** Sons curtos de chefes: tocam como um cue de combate (`playCombat`), então respeitam Som/Mudo. */
export const sonsChefes = {
  'rugido-grakkar': { arquivo: 'audio/chefes/rugido-grakkar.ogg', volume: 0.45 },
  'morte-grakkar': { arquivo: 'audio/chefes/morte-grakkar.ogg', volume: 0.5 },
  'ataque-grakkar': { arquivo: 'audio/chefes/ataque-grakkar.ogg', volume: 0.35 },
  'impacto-critico': { arquivo: 'audio/chefes/impacto-critico.ogg', volume: 0.4 },
  /** Rugido no início da cutscene de entrada do Varkhaz. */
  'rugido-varkhaz': { arquivo: 'audio/chefes/rugido-varkhaz.ogg', volume: 0.5 },
  /** Morte do Varkhaz (a música da luta para junto). */
  'morte-varkhaz': { arquivo: 'audio/chefes/morte-varkhaz.ogg', volume: 0.55 },
  /** Morte da forma de dragão do Velak (fim da fase 1). */
  'morte-dragao-velak': { arquivo: 'audio/chefes/morte-dragao-velak.ogg', volume: 0.5 }
} as const;

export type SomChefe = keyof typeof sonsChefes;

/** Faixa do Velak por fase: a fase 1 mantém o corpo; as fases 2, 3 e 4 usam a música da fase 4 (`final`). */
export const velakFaixaDaFase = (fase: number): 'corpo' | 'final' => (fase <= 1 ? 'corpo' : 'final');
