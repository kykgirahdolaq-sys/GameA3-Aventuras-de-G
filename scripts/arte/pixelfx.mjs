import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { packAsync } from 'free-tex-packer-core';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const upstream = 'https://github.com/patch-gg/pixelfx.git';
const revision = '5294518ce7c72e48b6100a744596e0acf57f2826';
const pasta = new URL('../../public/assets/pixelfx/', import.meta.url);
const config = new URL('../../src/config/skillFxAtlas.json', import.meta.url);
const fps = 20;
const reducao = .75;

const aco = ['#231d34', '#50394b', '#956451', '#d9a873', '#ffe0a6', '#fff0ca', '#fff8e7'];
const arcano = ['#221c40', '#443681', '#7458be', '#ad88e7', '#dac0ff', '#f8e9ff', '#ffffff'];
const vento = ['#152e2c', '#23564b', '#3d8c6d', '#8ad2a0', '#dbf1c0', '#faffec'];
const brasa = ['#451b24', '#9a2b24', '#de5029', '#ff9045', '#ffd780', '#fff0b4', '#fff6e2'];
const sombra = ['#1b122e', '#372451', '#583780', '#8650b2', '#b27bdd', '#d7a9ff', '#f3dbff'];
const gelo = ['#192947', '#244f76', '#457faf', '#79c4e8', '#b8eefb', '#edfdff'];
const sol = ['#3a252a', '#724431', '#b47642', '#eab768', '#ffe69c', '#fff2c8', '#fffaeb'];

// Origem, trecho em segundos, escala no mundo, largura de referência de áreas, paleta ou opções.
const efeitos = {
  corte: ['melee/sword-slash', .015, .68, .8, 0, { palette: aco }],
  corteIgneo: ['melee/sword-slash', .015, .68, .8, 0, { palette: brasa }],
  corteArcano: ['melee/double-slash', .02, .75, .8, 95, { palette: arcano }],
  estocada: ['melee/thrust', .035, .72, .7, 0, { palette: aco, reach: 65 }],
  giro: ['melee/spin-slash', .075, .78, .74, 115, { palette: aco }],
  giroArcano: ['melee/spin-slash', .075, .78, .74, 115, { palette: arcano }],
  golpePesado: ['melee/heavy-cleave', .23, 1.36, .8, 0, { palette: aco }],
  impacto: ['impacts/blunt-hit', .02, .78, .68, 85, { palette: aco, height: 21 }],
  terremoto: ['nature/quake', .16, 1.65, .72, 218],
  escudo: ['holy/divine-shield', 0, .95, .76, 0, { palette: sol }],
  barreira: ['holy/divine-shield', 0, .95, .76, 0, { palette: arcano }],
  cura: ['holy/heal', .09, 1.62, .78, 0, { palette: sol }],
  centelha: ['lightning/zap-hit', .015, .72, .58, 95, { palette: arcano }],
  arcano: ['arcane/mana-burst', .10, 1.37, .64, 140, { palette: arcano }],
  plasma: ['lightning/lightning-strike', .24, 1.65, .68, 145, { palette: arcano }],
  geada: ['ice/ice-shatter', .15, 1.35, .64, 105, { palette: gelo }],
  nova: ['ice/frost-nova', .22, 1.9, .68, 195, { palette: gelo }],
  forja: ['fire/spirit-flame', .05, 1.03, .72, 0, { palette: brasa }],
  anelDeFogo: ['fire/fire-ring', .24, 1.75, .70, 176, { palette: brasa }],
  meteoro: ['fire/meteor', .47, 2.2, .64, 180, { palette: brasa }],
  sigilo: ['shadow/hex-sigil', .18, 1.65, .66, 147, { palette: sombra }],
  vazio: ['shadow/dark-explosion', .2, 1.68, .58, 184, { palette: sombra }],
  abismo: ['shadow/black-hole', .25, 1.55, .63, 165, { palette: sombra }],
  dreno: ['shadow/soul-drain', .18, 1.1, .60, 0, { palette: sombra }],
  adagas: ['melee/dagger-flurry', .035, .78, .75, 96, { palette: sombra }],
  ceifa: ['melee/scythe-reap', .08, 1.38, .75, 140, { palette: sombra }],
  fumaca: ['spawn/poof', .03, 1.18, .76, 95, { palette: sombra }],
  flecha: ['impacts/hit-spark', .015, .46, .63, 0, { palette: vento, height: 22 }],
  flechaCritica: ['impacts/crit-hit', .03, .85, .66, 0, { palette: vento, height: 22 }],
  ventania: ['nature/tornado', .15, 1.5, .55, 145, { palette: vento }],
  chuva: ['arcane/star-fall', .21, 1.9, .74, 150, { palette: vento }]
};

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

async function gerar(checkout) {
  if (git(checkout, 'rev-parse', 'HEAD') !== revision || git(checkout, 'status', '--porcelain')) {
    throw new Error(`Use um checkout limpo do PixelFX na revisão ${revision}.`);
  }
  const fonte = pathToFileURL(join(checkout, 'tools/lib/fxlib.mjs'));
  const { loadEffect, renderFrames } = await import(fonte.href);
  const imagens = [];
  const animacoes = {};
  for (const [chave, [id, inicio, fim, escala, largura, options]] of Object.entries(efeitos)) {
    const fx = await loadEffect(id);
    const { frames, w, h } = renderFrames(fx, { fps, bg: 'none', actor: false, options: { ...options, actor: null } });
    const trecho = frames.filter(frame => frame.t >= inicio && frame.t <= fim);
    if (!trecho.some(frame => frame.clear.some((valor, i) => i % 4 === 3 && valor > 0))) {
      throw new Error(`Efeito sem pixels visíveis: ${id}.`);
    }
    const larguraQuadro = Math.round(w * reducao);
    const alturaQuadro = Math.round(h * reducao);
    trecho.forEach(({ clear }, index) => {
      const frame = new PNG({ width: larguraQuadro, height: alturaQuadro });
      for (let y = 0; y < alturaQuadro; y++) {
        for (let x = 0; x < larguraQuadro; x++) {
          const origem = (Math.floor(y * h / alturaQuadro) * w + Math.floor(x * w / larguraQuadro)) * 4;
          if (clear[origem + 3] < 9) continue;
          const destino = (y * larguraQuadro + x) * 4;
          frame.data.set(clear.subarray(origem, origem + 4), destino);
        }
      }
      imagens.push({ path: `${chave}-${index}.png`, contents: PNG.sync.write(frame) });
    });
    animacoes[chave] = { frames: trecho.length, fps: fim - inicio > 1 ? 25 : 20,
      origem: [fx.meta.origin[0] / w, fx.meta.origin[1] / h], escala: escala / reducao, largura: largura * reducao };
  }

  const arquivos = await packAsync(imagens, {
    textureName: 'efeitos', width: 1024, height: 1024, padding: 2, extrude: 1,
    allowTrim: true, allowRotation: false, detectIdentical: false, removeFileExtension: true, exporter: 'Phaser3'
  });
  const atlas = new URL('efeitos.json', pasta);
  const anterior = await readFile(atlas, 'utf8').then(JSON.parse, error => {
    if (error.code !== 'ENOENT') throw error;
    return { textures: [] };
  });
  const texturas = arquivos.filter(arquivo => arquivo.name.endsWith('.json'))
    .flatMap(arquivo => JSON.parse(arquivo.buffer.toString()).textures);
  for (const textura of texturas) textura.image = textura.image.replace(/\.png$/, '.webp');
  const frames = texturas.flatMap(textura => textura.frames);
  const nomes = new Set(frames.map(frame => frame.filename));
  if (frames.length !== imagens.length || imagens.some(({ path }) => !nomes.has(path.slice(0, -4)))) {
    throw new Error('O atlas não contém todos os quadros exportados.');
  }

  await mkdir(pasta, { recursive: true });
  for (const arquivo of arquivos.filter(arquivo => arquivo.name.endsWith('.png'))) {
    const arquivoWebp = arquivo.name.replace(/\.png$/, '.webp');
    await sharp(arquivo.buffer).webp({ lossless: true, effort: 5 }).toFile(fileURLToPath(new URL(arquivoWebp, pasta)));
  }
  await writeFile(atlas, JSON.stringify({ textures: texturas }) + '\n');
  await writeFile(config, JSON.stringify(animacoes, null, 2) + '\n');
  await copyFile(join(checkout, 'LICENSE'), new URL('LICENSE', pasta));
  await copyFile(join(checkout, 'NOTICE.md'), new URL('NOTICE.md', pasta));
  for (const { image } of anterior.textures) {
    if (/^efeitos(?:-\d+)?\.(?:png|webp)$/.test(image) && !texturas.some(textura => textura.image === image)) {
      await rm(new URL(image, pasta), { force: true });
    }
  }
  console.log(`PixelFX ${revision.slice(0, 7)} · ${Object.keys(animacoes).length} efeitos · ${texturas.length} páginas`);
}

if (process.argv[2]) {
  await gerar(resolve(process.argv[2]));
} else {
  const checkout = await mkdtemp(join(tmpdir(), 'aventuras-pixelfx-'));
  try {
    git(checkout, 'init', '-q');
    git(checkout, 'fetch', '--depth=1', upstream, revision);
    git(checkout, 'checkout', '--detach', 'FETCH_HEAD');
    await gerar(checkout);
  } finally {
    await rm(checkout, { recursive: true, force: true });
  }
}
