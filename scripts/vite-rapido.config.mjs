import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import configJogo from '../vite.config.mjs';

const require = createRequire(import.meta.url);
const runtime = 'phaser-runtime.js';

export default {
  ...configJogo,
  plugins: [...configJogo.plugins, {
    name: 'phaser-precompilado',
    enforce: 'pre',
    // Usa a distribuição oficial do Phaser sem analisá-la de novo a cada atualização.
    resolveId(id) {
      return id === 'phaser' ? '\0phaser-precompilado' : null;
    },
    load(id) {
      return id === '\0phaser-precompilado' ? 'export default globalThis.Phaser;' : null;
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: runtime,
        source: readFileSync(require.resolve('phaser/dist/phaser.min.js'))
      });
    },
    transformIndexHtml: {
      order: 'post',
      handler: () => [{ tag: 'script', attrs: { src: `./${runtime}` }, injectTo: 'head-prepend' }]
    }
  }],
  build: { ...configJogo.build, minify: false, reportCompressedSize: false }
};
