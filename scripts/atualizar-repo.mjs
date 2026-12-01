// Atualização segura da pasta do jogo: só avança por fast-forward, com a árvore limpa.
// Nunca usa reset --hard nem clean; o save fica fora da pasta (localStorage do navegador/Electron).
import { spawnSync } from 'node:child_process';

export const MSG_SUJO = 'Há trabalho não salvo na pasta do jogo, atualização adiada.';
export const MSG_ATUAL = 'Já está na versão mais recente';
export const MSG_OFFLINE = 'Sem internet, abrindo versão atual';
export const MSG_LENTO = 'A internet demorou demais para responder, abrindo versão atual';

function git(root, args, timeout = 15000) {
  const r = spawnSync('git', args, {
    cwd: root, encoding: 'utf8', timeout, windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
  });
  return { ok: !r.error && r.status === 0, demorou: r.error?.code === 'ETIMEDOUT', status: r.status, out: (r.stdout ?? '').trim() };
}

/**
 * @returns {{estado: 'atualizado'|'atual'|'offline'|'lento'|'sujo'|'adiado'|'semgit', mensagem: string, hash?: string}}
 * Opção aoFase(fase): chamada com 'atualizando' antes do merge (o launcher gráfico mostra a mensagem).
 * Nunca lança: qualquer falha vira "abrir a versão atual".
 */
export function atualizarRepo(root, { timeoutFetch = 60000, aoFase = () => {} } = {}) {
  const dentro = git(root, ['rev-parse', '--is-inside-work-tree'], 5000);
  if (!dentro.ok) return { estado: 'semgit', mensagem: 'Git indisponível, abrindo versão atual' };

  const fetch = git(root, ['fetch', '--quiet', 'origin', 'main'], timeoutFetch);
  if (fetch.demorou) return { estado: 'lento', mensagem: `${MSG_LENTO}.` };
  if (!fetch.ok) return { estado: 'offline', mensagem: `${MSG_OFFLINE}.` };

  const head = git(root, ['rev-parse', 'HEAD']).out;
  const remoto = git(root, ['rev-parse', 'FETCH_HEAD']).out;
  if (!head || !remoto) return { estado: 'adiado', mensagem: 'Não foi possível conferir a versão, abrindo versão atual.' };
  if (head === remoto || git(root, ['merge-base', '--is-ancestor', remoto, 'HEAD']).ok) {
    return { estado: 'atual', mensagem: `${MSG_ATUAL}.`, hash: head.slice(0, 7) };
  }
  if (!git(root, ['merge-base', '--is-ancestor', 'HEAD', remoto]).ok) {
    return { estado: 'adiado', mensagem: 'A pasta do jogo tem versões locais próprias, atualização adiada.', hash: head.slice(0, 7) };
  }
  // Só arquivos rastreados bloqueiam; arquivos novos soltos não impedem o fast-forward.
  if (git(root, ['status', '--porcelain', '--untracked-files=no']).out) {
    return { estado: 'sujo', mensagem: MSG_SUJO };
  }
  aoFase('atualizando');
  const merge = git(root, ['merge', '--ff-only', '--quiet', remoto], 60000);
  if (!merge.ok) return { estado: 'sujo', mensagem: MSG_SUJO };
  const novo = git(root, ['rev-parse', '--short=7', 'HEAD']).out;
  return { estado: 'atualizado', mensagem: `Atualizado para ${novo}.`, hash: novo };
}
