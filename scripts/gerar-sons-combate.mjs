import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

if (!process.argv[2]) {
  throw new Error('Informe o diretório com as ferramentas npm de áudio.');
}
const tools = createRequire(resolve(process.argv[2], 'package.json'));
const { WaveFile } = tools('wavefile');
const { Params, SoundEffect } = tools('jsfxr');
const { OfflineAudioContext } = tools('node-web-audio-api');
globalThis.AudioContext = OfflineAudioContext.bind(null, 1, 1, 44100);
const { ZZFX } = await import(pathToFileURL(tools.resolve('zzfx')).href);
ZZFX.volume = 1;

// A mesma receita produz os mesmos samples, inclusive nas camadas de ruído.
let seed = 0x24ab4261;
Math.random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

const sampleRate = 44100;
const tone = (frequency, release, { attack = 0.003, sustain = 0.025, shape = 0, slide = 0, noise = 0, filter = 0 } = {}) =>
  ZZFX.buildSamples(1, 0, frequency, attack, sustain, release, shape, 1, slide,
    0, 0, 0, 0, noise, 0, 0, 0, 1, 0, 0, filter);

const magic = (frequency, slide, release, wave = 0) => {
  const config = new Params();
  Object.assign(config, {
    wave_type: wave, p_base_freq: frequency, p_freq_ramp: slide,
    p_env_attack: 0.04, p_env_sustain: 0.09, p_env_decay: release, p_lpf_freq: 0.75
  });
  return new SoundEffect(config).getRawBuffer().normalized;
};

const noise = (frequency, release, slide, attack = 0.004) =>
  tone(frequency, release, { noise: 1.6, slide, attack, shape: 4, filter: -950 });

const cues = {
  'passo-terra': [[0, 0.56, noise(200, 0.06, -0.7)], [0, 0.30, tone(90, 0.065, { slide: -0.7 })]],
  'passo-pedra': [[0, 0.58, noise(470, 0.05, -2)], [0.014, 0.26, tone(174, 0.07, { shape: 1, slide: -1.7 })]],
  corte: [[0, 0.55, noise(600, 0.11, -1.8, 0.018)], [0.026, 0.40, tone(330, 0.10, { slide: -3, shape: 1 })]],
  estocada: [[0, 0.55, noise(820, 0.08, -3, 0.01)], [0.05, 0.31, tone(225, 0.09, { slide: -2.8 })]],
  adaga: [[0, 0.42, noise(850, 0.08, -3)], [0.018, 0.38, magic(0.57, -0.18, 0.32)]],
  arco: [[0, 0.63, tone(200, 0.10, { shape: 1, slide: -4 })], [0.026, 0.31, noise(850, 0.08, -2)]],
  besta: [[0, 0.53, tone(143, 0.085, { shape: 3, slide: -2.8 })], [0.013, 0.39, noise(770, 0.075, -1)]],
  arremesso: [[0, 0.5, noise(515, 0.125, -1.25, 0.015)], [0.028, 0.28, tone(270, 0.09, { slide: -3.5 })]],
  'impacto-fisico': [[0, 0.66, tone(94, 0.09, { slide: -0.7 })], [0.005, 0.4, noise(490, 0.08, -2)]],
  'impacto-flecha': [[0, 0.58, noise(380, 0.09, -2.2)], [0.008, 0.34, tone(126, 0.07, { shape: 1, slide: -1.1 })]],
  'impacto-fogo': [[0, 0.50, noise(290, 0.21, -0.65)], [0.01, 0.35, tone(143, 0.15, { slide: -1.3 })]],
  'impacto-gelo': [[0, 0.47, magic(0.67, 0.03, 0.35, 2)], [0.016, 0.28, tone(825, 0.17, { shape: 1 })]],
  'impacto-veneno': [[0, 0.45, magic(0.27, -0.15, 0.25, 3)], [0.018, 0.37, tone(242, 0.13, { noise: 0.52, slide: -0.6 })]],
  esquiva: [[0, 0.66, noise(310, 0.12, -1.2, 0.024)], [0.038, 0.24, tone(130, 0.09, { slide: -1.3 })]],
  'aviso-inimigo': [[0, 0.34, tone(230, 0.12, { shape: 1 })], [0.07, 0.43, tone(320, 0.10, { shape: 1 })]],
  'ataque-inimigo': [[0, 0.64, noise(215, 0.17, -0.55)], [0.04, 0.31, tone(105, 0.13, { shape: 2, slide: -0.7 })]],
  'dano-heroi': [[0, 0.63, tone(95, 0.16, { shape: 2, slide: -0.65 })], [0.01, 0.28, noise(400, 0.14, -1.8)]],
  'queda-inimigo': [[0, 0.52, tone(120, 0.17, { shape: 1, slide: -0.9 })], [0.11, 0.37, noise(163, 0.12, -0.4)]],
  'aviso-varkhaz': [[0, 0.50, tone(105, 0.3, { shape: 2, attack: 0.11, sustain: 0.14, slide: 0.12 })],
    [0.14, 0.32, noise(168, 0.25, -0.25, 0.065)]],
  'fogo-varkhaz': [[0, 0.60, noise(175, 0.39, -0.2, 0.029)], [0, 0.55, tone(72, 0.35, { slide: -0.32 })]],
  'aviso-velak': [[0, 0.39, magic(0.28, 0.08, 0.43, 2)], [0.06, 0.32, tone(440, 0.27, { attack: 0.04, shape: 1 })]],
  'impacto-velak': [[0, 0.42, tone(86, 0.31, { shape: 2, slide: -0.34 })],
    [0.03, 0.38, magic(0.53, -0.13, 0.39, 2)], [0.1, 0.28, noise(570, 0.2, -1.5)]],
  'fase-velak': [[0, 0.38, magic(0.3, 0.08, 0.65, 2)],
    [0.16, 0.33, magic(0.36, 0.05, 0.65, 2)], [0.3, 0.32, tone(391, 0.44, { attack: 0.07 })]],
  'teleporte-velak': [[0, 0.5, noise(710, 0.20, 0.6, 0.05)], [0.07, 0.34, magic(0.42, 0.14, 0.37, 2)]],
  'derrota-chefe': [[0, 0.61, tone(78, 0.45, { slide: -0.24, shape: 1 })],
    [0.13, 0.30, tone(176, 0.49, { attack: 0.09, slide: -0.2 })], [0.22, 0.35, noise(149, 0.48, -0.3)]]
};

const output = fileURLToPath(new URL('../public/assets/audio/combate/', import.meta.url));
mkdirSync(output, { recursive: true });
for (const [name, layers] of Object.entries(cues)) {
  const prepared = layers.map(([delay, gain, pcm]) => [Math.round(delay * sampleRate), gain, pcm]);
  const samples = new Float32Array(Math.max(...prepared.map(([offset, , pcm]) => offset + pcm.length)));
  for (const [offset, gain, pcm] of prepared) {
    for (let i = 0; i < pcm.length; i++) samples[offset + i] += pcm[i] * gain;
  }
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (!Number.isFinite(peak) || peak < 0.001) throw new Error(`Amostras inválidas: ${name}`);
  const fade = 0.012 * sampleRate;
  const pcm = Int16Array.from(samples, (sample, i) => Math.round(
    sample * 24000 / peak * Math.min(1, i / 75, (samples.length - 1 - i) / fade)));
  const wave = new WaveFile();
  wave.fromScratch(1, sampleRate, '16', pcm);
  writeFileSync(resolve(output, `${name}.wav`), wave.toBuffer());
}
console.log(`${Object.keys(cues).length} efeitos gerados em ${output}`);
