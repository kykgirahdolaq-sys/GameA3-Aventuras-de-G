import { cpSync, existsSync } from 'node:fs';
import { extname, relative, sep } from 'node:path';

const fontesDeArte = new Set([
  'assets/pacotes',
  'assets/arte/pacotes',
  'assets/arte/equipamento',
  'assets/arte/velak',
  'assets/arte/moldura.png',
  'assets/paleta.png',
  'assets/paleta.hex',
  'assets/paleta.gpl'
]);

// O jogo carrega essas folhas pelo atlas. As fontes continuam disponíveis no repositório e no servidor dev.
let pastaPublica;

export default {
  build: { copyPublicDir: false },
  plugins: [{
    name: 'copiar-assets-do-jogo',
    apply: 'build',
    configResolved(config) { pastaPublica = config.publicDir; },
    writeBundle({ dir }) {
      if (!dir || !pastaPublica || !existsSync(pastaPublica)) return;
      cpSync(pastaPublica, dir, {
        recursive: true,
        filter(origem) {
          const caminho = relative(pastaPublica, origem).split(sep).join('/');
          if (fontesDeArte.has(caminho)) return false;
          // Os PNGs e a arte-base do Velak entram no atlas e no fundo do Covil. As trilhas continuam aqui.
          return !caminho.startsWith('assets/velak/') || !['.jpg', '.png'].includes(extname(caminho));
        }
      });
    }
  }]
};
