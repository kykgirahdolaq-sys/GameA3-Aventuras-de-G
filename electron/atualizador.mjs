// Roda dentro de um utilityProcess (nunca no processo principal: a janela não pode travar).
// Entrada: env AVENTURAS_ROOT. Mensagens para o main (process.parentPort):
//   { tipo: 'fase', fase: 'atualizando' }  e  { tipo: 'fim', resultado }  (resultado = retorno de atualizarRepo + reiniciar/erroBuild/reabrir)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.env.AVENTURAS_ROOT;
const porta = process.parentPort;
const enviar = (msg) => porta.postMessage(msg);

function git(args, cwd = root) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? (r.stdout ?? '').trim() : '';
}

// Cópia instalada (resources/app, sem Git): a atualização acontece no repositório indicado em `.aventuras-repo`
// (gravado pelo instalar-rapido), e o instalar-rapido reinstala a cópia. O launcher fica aberto mostrando o andamento:
// o instalador o fecha só na hora da troca e reabre no fim; se falhar, o motivo aparece aqui.
const programas = join(process.env.LOCALAPPDATA ?? '', 'Programs');

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function lerVersaoInstalada() {
  const arquivo = join(root, '.aventuras-versao');
  return existsSync(arquivo) ? readFileSync(arquivo, 'utf8').trim() : '';
}

/** Repositórios que podem atualizar a cópia: o indicado na instalação e, de reserva, o clone próprio do instalador. */
function repositorios() {
  const arquivo = join(root, '.aventuras-repo');
  const indicado = existsSync(arquivo) ? readFileSync(arquivo, 'utf8').trim() : '';
  const proprio = join(process.env.LOCALAPPDATA ?? '', 'AventurasDeG-Instalador', 'jogo');
  return [...new Set([indicado, proprio])].filter((r) => r && existsSync(join(r, 'scripts', 'instalar-rapido.mjs')));
}

/** Roda o instalador (ou espera o que já está rodando) até o fim. */
async function instalar(repo, { instalacaoEmAndamento }) {
  if (!instalacaoEmAndamento(programas)) {
    return new Promise((resolve) => {
      const filho = spawn('node', [join(repo, 'scripts', 'instalar-rapido.mjs'), '--pelo-launcher'],
        { cwd: repo, detached: true, stdio: 'ignore', windowsHide: true });
      filho.once('error', (erro) => resolve({ mensagem: `Não foi possível abrir o Node.js (${erro.code ?? erro.message}).` }));
      filho.once('exit', () => resolve({}));
    });
  }
  while (instalacaoEmAndamento(programas)) await esperar(1000);
  return {};
}

async function atualizarInstalado() {
  const importar = (nome) => import(pathToFileURL(join(root, 'scripts', nome)).href);
  const { atualizarRepo } = await importar('atualizar-repo.mjs');
  const instalacao = await importar('instalacao-estado.mjs');
  let repo = '';
  let resultado = { estado: 'semgit' };
  for (const candidato of repositorios()) {
    repo = candidato;
    resultado = atualizarRepo(repo, { aoFase: (fase) => enviar({ tipo: 'fase', fase }) });
    // Pasta de desenvolvimento com trabalho não salvo não pode segurar a atualização de quem joga: tenta o clone próprio.
    if (resultado.estado !== 'sujo' && resultado.estado !== 'semgit') break;
  }
  const head = repo ? git(['rev-parse', 'HEAD'], repo) : '';
  const pendente = (resultado.estado === 'atualizado' || resultado.estado === 'atual') && head && lerVersaoInstalada() !== head;
  if (!pendente) return resultado;

  const falha = instalacao.lerFalha(programas);
  // Esta versão acabou de falhar e o instalador reabriu o launcher: tentar de novo sozinho viraria um ciclo sem fim.
  if (process.env.AVENTURAS_AUTOMATICO && falha?.hash === head) return { estado: 'falhou', mensagem: falha.mensagem };
  if (!instalacao.instalacaoEmAndamento(programas)) instalacao.limparFalha(programas);

  enviar({ tipo: 'fase', fase: 'instalando' });
  const { mensagem } = await instalar(repo, instalacao);
  // Só chega aqui se o launcher continuou aberto até o fim da instalação.
  if (lerVersaoInstalada() === head) return { estado: 'atualizado', reabrir: true };
  return { estado: 'falhou', mensagem: mensagem ?? instalacao.lerFalha(programas)?.mensagem };
}

try {
  if (process.env.AVENTURAS_INSTALADO) {
    enviar({ tipo: 'fim', resultado: await atualizarInstalado() });
    process.exit(0);
  }
  const { atualizarRepo } = await import(pathToFileURL(join(root, 'scripts', 'atualizar-repo.mjs')).href);
  const antes = git(['rev-parse', 'HEAD']);
  const resultado = atualizarRepo(root, { aoFase: (fase) => enviar({ tipo: 'fase', fase }) });

  if (resultado.estado === 'atualizado') {
    const depois = git(['rev-parse', 'HEAD']);
    const mudou = antes && depois ? git(['diff', '--name-only', antes, depois]).split(/\r?\n/).filter(Boolean) : [];
    if (mudou.some((a) => a === 'package-lock.json' || a.startsWith('electron/'))) {
      // Dependências ou o próprio launcher mudaram: o abrir-launcher refaz tudo e reabre.
      resultado.reiniciar = true;
    } else {
      try {
        const { build } = await import('vite');
        await build({ root, logLevel: 'silent' });
        if (depois) writeFileSync(join(root, 'dist', '.build-hash'), depois);
      } catch {
        resultado.erroBuild = true;
      }
    }
  }
  enviar({ tipo: 'fim', resultado });
} catch (erro) {
  enviar({ tipo: 'fim', resultado: { estado: 'erro', mensagem: String(erro?.message ?? erro) } });
}
