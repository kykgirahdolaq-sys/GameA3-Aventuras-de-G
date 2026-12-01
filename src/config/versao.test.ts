import { describe, expect, it } from 'vitest';
import pacote from '../../package.json';
import { ROTULO_VERSAO, VERSAO_JOGO } from './versao';

describe('versão do jogo', () => {
  it('é igual à do package.json', () => expect(VERSAO_JOGO).toBe(pacote.version));
  it('rótulo tem o prefixo v', () => expect(ROTULO_VERSAO).toBe(`v${pacote.version}`));
});
