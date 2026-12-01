import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { atualizarRepo } from './atualizar-repo.mjs';
import { caminhoTrava, gravarFalha, instalacaoEmAndamento, lerFalha, limparFalha, travarInstalacao } from './instalacao-estado.mjs';
import { estadoDoResultado, lerVersao, MSG } from './launcher-estado.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'launcher-estado-'));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });

// origin (bare) + dois clones: "jogo" (quem joga) e "dev" (quem publica).
const origin = join(tmp, 'origin.git');
const jogo = join(tmp, 'jogo');
const dev = join(tmp, 'dev');
git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
git(tmp, 'clone', '-q', origin, dev);
git(dev, 'checkout', '-q', '-B', 'main');
writeFileSync(join(dev, 'package.json'), JSON.stringify({ version: '1.2.3' }));
git(dev, 'add', '.');
git(dev, 'commit', '-q', '-m', 'inicio');
git(dev, 'push', '-q', 'origin', 'main');
git(tmp, 'clone', '-q', '-b', 'main', origin, jogo);

describe('estadoDoResultado com repositório git temporário', () => {
  it('igual ao origin → atual "Seu jogo está atualizado"', () => {
    const fases = [];
    const e = estadoDoResultado(atualizarRepo(jogo, { aoFase: (f) => fases.push(f) }), lerVersao(jogo));
    expect(e).toMatchObject({ fase: 'atual', mensagem: 'Seu jogo está atualizado', versao: '1.2.3', ocupado: false, jogoAberto: false });
    expect(fases).toEqual([]);
  });

  it('commit novo no origin → atualizado, passando por "atualizando"', () => {
    writeFileSync(join(dev, 'novo.txt'), 'novidade');
    git(dev, 'add', '.');
    git(dev, 'commit', '-q', '-m', 'novidade');
    git(dev, 'push', '-q', 'origin', 'main');
    const fases = [];
    const e = estadoDoResultado(atualizarRepo(jogo, { aoFase: (f) => fases.push(f) }), lerVersao(jogo));
    expect(fases).toEqual(['atualizando']);
    expect(e).toMatchObject({ fase: 'atualizado', mensagem: 'Atualizado para a versão 1.2.3' });
  });

  it('remoto inválido → offline com mensagem amigável', () => {
    git(jogo, 'remote', 'set-url', 'origin', join(tmp, 'nao-existe.git'));
    const e = estadoDoResultado(atualizarRepo(jogo), '1.2.3');
    expect(e).toMatchObject({ fase: 'offline', mensagem: MSG.offline, ocupado: false });
  });

  it('pasta sem git → aviso; reiniciar e erro de build', () => {
    const solto = join(tmp, 'solto');
    mkdirSync(solto);
    expect(estadoDoResultado(atualizarRepo(solto), '1').fase).toBe('aviso');
    expect(estadoDoResultado({ estado: 'atualizado', reiniciar: true }, '1')).toMatchObject({ fase: 'reiniciar', ocupado: true });
    expect(estadoDoResultado({ estado: 'atualizado', erroBuild: true }, '1').fase).toBe('aviso');
  });
});

describe('estados da instalação', () => {
  it('internet lenta não é confundida com falta de internet', () => {
    expect(estadoDoResultado({ estado: 'lento' }, '1')).toMatchObject({ fase: 'offline', mensagem: MSG.lento, ocupado: false });
  });

  it('busca que estoura o tempo vira "lento"', () => {
    git(jogo, 'remote', 'set-url', 'origin', origin);
    expect(atualizarRepo(jogo, { timeoutFetch: 1 }).estado).toBe('lento');
  });

  it('instalação que falhou mostra o motivo e libera os botões', () => {
    const e = estadoDoResultado({ estado: 'falhou', mensagem: 'Disco cheio.' }, '1');
    expect(e).toMatchObject({ fase: 'aviso', ocupado: false });
    expect(e.mensagem).toContain('Disco cheio.');
  });

  it('versão mostra commit e data quando o instalador os gravou', () => {
    const pasta = join(tmp, 'versao');
    mkdirSync(pasta);
    writeFileSync(join(pasta, 'package.json'), JSON.stringify({ version: '1.2.3' }));
    expect(lerVersao(pasta)).toBe('1.2.3');
    const data = new Date(2026, 10, 30, 19, 59).toISOString();
    writeFileSync(join(pasta, '.aventuras-info.json'), JSON.stringify({ hash: '0d660fec8eef', data }));
    expect(lerVersao(pasta)).toBe('1.2.3 · 0d660fe · 30/11 19:59');
    writeFileSync(join(pasta, '.aventuras-info.json'), 'estragado');
    expect(lerVersao(pasta)).toBe('1.2.3');
  });
});

describe('trava e falha da instalação', () => {
  const programas = join(tmp, 'programas');
  mkdirSync(programas);
  const trava = caminhoTrava(programas);

  it('segura a segunda instalação e libera no fim', () => {
    const liberar = travarInstalacao(programas);
    expect(instalacaoEmAndamento(programas)).toBe(true);
    expect(travarInstalacao(programas)).toBeNull();
    liberar();
    expect(existsSync(trava)).toBe(false);
  });

  it('trava de processo morto ou velha demais é descartada', () => {
    writeFileSync(trava, '999999999');
    expect(instalacaoEmAndamento(programas)).toBe(false);
    travarInstalacao(programas)();
    writeFileSync(trava, String(process.pid));
    const velha = new Date(Date.now() - 16 * 60 * 1000);
    utimesSync(trava, velha, velha);
    travarInstalacao(programas)();
    writeFileSync(trava, '');
    expect(instalacaoEmAndamento(programas)).toBe(true);
    rmSync(trava);
  });

  it('guarda e limpa o motivo da falha', () => {
    expect(lerFalha(programas)).toBeNull();
    gravarFalha(programas, { hash: 'abc', mensagem: 'x', log: 'y' });
    expect(lerFalha(programas)).toMatchObject({ hash: 'abc', mensagem: 'x' });
    limparFalha(programas);
    expect(lerFalha(programas)).toBeNull();
  });
});
