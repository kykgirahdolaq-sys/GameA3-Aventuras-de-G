// Arquivos que o instalador (instalar-rapido.mjs) e o launcher instalado (electron/atualizador.mjs) trocam entre si,
// em %LOCALAPPDATA%\Programs: a trava da instalação em andamento e o registro da última instalação que falhou.
import { closeSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const LIMITE_TRAVA_MS = 15 * 60 * 1000;

export const caminhoTrava = (programas) => join(programas, '.aventuras-atualizando');
export const caminhoFalha = (programas) => join(programas, '.aventuras-falha.json');

function processoVivo(pid) {
  try { process.kill(pid, 0); return true; } catch (erro) { return erro.code === 'EPERM'; }
}

/** Há uma instalação rodando? Trava de processo que já morreu ou com mais de 15 min é sobra e não conta. */
export function instalacaoEmAndamento(programas) {
  try {
    const trava = caminhoTrava(programas);
    if (Date.now() - statSync(trava).mtimeMs > LIMITE_TRAVA_MS) return false;
    const pid = Number(readFileSync(trava, 'utf8').trim());
    // Sem número (trava de versão antiga ou acabada de criar): vale só o limite de tempo.
    return Number.isInteger(pid) && pid > 0 ? processoVivo(pid) : true;
  } catch {
    return false;
  }
}

/** Reserva a instalação e devolve a função que libera a trava; null quando já há outra em andamento. */
export function travarInstalacao(programas) {
  const trava = caminhoTrava(programas);
  if (!instalacaoEmAndamento(programas)) rmSync(trava, { force: true });
  let arquivo;
  try {
    arquivo = openSync(trava, 'wx');
  } catch (erro) {
    if (erro.code === 'EEXIST') return null;
    throw erro;
  }
  writeFileSync(arquivo, String(process.pid));
  closeSync(arquivo);
  return () => rmSync(trava, { force: true });
}

/** Última instalação que falhou: { hash, mensagem, log }, ou null. */
export function lerFalha(programas) {
  try { return JSON.parse(readFileSync(caminhoFalha(programas), 'utf8')); } catch { return null; }
}

export function gravarFalha(programas, falha) {
  writeFileSync(caminhoFalha(programas), JSON.stringify(falha));
}

export function limparFalha(programas) {
  rmSync(caminhoFalha(programas), { force: true });
}
