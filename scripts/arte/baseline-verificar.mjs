// npm run arte:baseline: falha se o baseline mudou sem linha nova em docs/arte/baseline-log.md.
import { verificar } from './baseline.mjs';

const erro = await verificar();
if (erro) { console.error(`BASELINE: ${erro}`); process.exit(1); }
console.log('baseline ok');
