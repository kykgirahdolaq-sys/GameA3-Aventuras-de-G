// Config do Vite usada SÓ pelos testes dentro de uma área de trabalho (`npm run area`).
// Na área, node_modules é um atalho para o da pasta principal: o cache do Vite precisa ser próprio da área
// (duas áreas testando juntas não brigam) e o servidor precisa poder ler as bibliotecas que estão lá.
import { realpathSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const raiz = process.cwd();
export default {
  cacheDir: `node_modules/.vite-area-${basename(raiz)}`,
  server: { fs: { allow: [raiz, realpathSync(resolve(raiz, 'node_modules'))] } },
};
