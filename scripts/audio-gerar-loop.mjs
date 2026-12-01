// Gera o .ogg de uma música em loop: node scripts/audio-gerar-loop.mjs <entrada> <saida.ogg> <inicioSample> <fimSample> [fadeS=0.35]
// (amostras a 48 kHz, como imprime scripts/audio-loop.mjs). O arquivo termina no ponto de saída. O fim ganha um
// cruzamento (cosseno, potência constante) com o trecho que vem ANTES do ponto de volta; assim, ao pular do fim para o
// início (loopStart/loopEnd no WebAudio), o som é contínuo: sem silêncio e sem clique.
import { spawnSync } from 'node:child_process';

const [entrada, saida, iniArg, fimArg, fadeArg = '0.35'] = process.argv.slice(2);
if (!entrada || !saida || !iniArg || !fimArg) {
  console.error('uso: node scripts/audio-gerar-loop.mjs <entrada> <saida.ogg> <inicioSample> <fimSample> [fadeS]');
  process.exit(1);
}
const taxa = 48000, canais = 2;
const ini = Number(iniArg), fim = Number(fimArg), fade = Math.round(Number(fadeArg) * taxa);
if (ini < fade) throw new Error('o início precisa de pelo menos o tempo do cruzamento antes dele');

const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', entrada, '-ac', String(canais), '-ar', String(taxa), '-f', 'f32le', '-'],
  { maxBuffer: 1 << 30 });
if (dec.status !== 0) throw new Error(String(dec.stderr));
const b = dec.stdout;
const pcm = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength - (b.byteLength % 4)));
if (fim * canais > pcm.length) throw new Error('fim depois do fim do arquivo');

const saidaPcm = pcm.slice(0, fim * canais);
for (let i = 0; i < fade; i++) {
  const t = (i + 0.5) / fade;
  const sai = Math.cos(t * Math.PI / 2), entra = Math.sin(t * Math.PI / 2);
  const dst = (fim - fade + i) * canais, src = (ini - fade + i) * canais;
  for (let c = 0; c < canais; c++) saidaPcm[dst + c] = pcm[dst + c] * sai + pcm[src + c] * entra;
}
const enc = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(taxa), '-ac', String(canais), '-i', '-',
  '-c:a', 'libvorbis', '-q:a', '4', saida],
  { input: Buffer.from(saidaPcm.buffer, saidaPcm.byteOffset, saidaPcm.byteLength), maxBuffer: 1 << 30 });
if (enc.status !== 0) throw new Error(String(enc.stderr));
console.log(`${saida}: ${(fim / taxa).toFixed(3)} s, volta para ${(ini / taxa).toFixed(4)} s`);
