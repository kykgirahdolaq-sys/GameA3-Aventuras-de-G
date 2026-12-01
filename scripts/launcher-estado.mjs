// Textos e estados do launcher gráfico (único lugar que escreve mensagens para a janela).
// Estado = { fase, mensagem, versao, jogoAberto, ocupado }; a janela só mostra `mensagem`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const FASES = ['pronto', 'verificando', 'atualizando', 'instalando', 'atual', 'atualizado', 'offline', 'aviso', 'reiniciar'];
export const MSG = {
  pronto: 'Pronto para jogar.',
  verificando: 'Verificando…',
  atualizando: 'Atualizando…',
  atual: 'Seu jogo está atualizado',
  offline: 'Sem internet. Confira a conexão e tente de novo.',
  instalando: 'Instalando a atualização (até 5 minutos). O launcher reabre sozinho no fim.',
  lento: 'A internet demorou demais para responder. Tente de novo.',
  reiniciar: 'Atualizado! O launcher vai reabrir para concluir.',
  semgit: 'Esta cópia do jogo não recebe atualizações automáticas.',
  adiado: 'A atualização foi adiada. Você já pode jogar a versão atual.',
  sujo: 'Há alterações não salvas na pasta do jogo, então a atualização foi adiada.',
  erro: 'Não foi possível atualizar agora. Você já pode jogar a versão atual.',
  erroBuild: 'Atualizado, mas o jogo não foi preparado. Feche e abra o launcher de novo.',
};

/**
 * Versão do package.json + commit e data gravados pelo instalador (ex.: "0.9.1 · 0d660fe · 30/11 19:59"),
 * lidos do disco a cada chamada (mudam depois de atualizar). Sem o registro do instalador, só a versão.
 */
export function lerVersao(root) {
  const ler = (nome) => { try { return JSON.parse(readFileSync(join(root, nome), 'utf8')); } catch { return {}; } };
  const versao = ler('package.json').version ?? '';
  const { hash, data } = ler('.aventuras-info.json');
  const quando = new Date(data ?? NaN);
  if (!versao || !hash || Number.isNaN(quando.getTime())) return versao;
  const dois = (n) => String(n).padStart(2, '0');
  return `${versao} · ${hash.slice(0, 7)} · ${dois(quando.getDate())}/${dois(quando.getMonth() + 1)} ${dois(quando.getHours())}:${dois(quando.getMinutes())}`;
}

/** Monta o Estado a partir de uma fase (e mensagem opcional). `ocupado` vale só enquanto verifica/atualiza/reinicia. */
export function montarEstado(fase, { versao = '', jogoAberto = false, mensagem } = {}) {
  const ocupado = fase === 'verificando' || fase === 'atualizando' || fase === 'instalando' || fase === 'reiniciar';
  return { fase, mensagem: mensagem ?? MSG[fase] ?? '', versao, jogoAberto, ocupado };
}

/**
 * Resultado de atualizarRepo (+ `reiniciar`/`erroBuild` do atualizador) → Estado.
 * @param {{estado: string, reiniciar?: boolean, erroBuild?: boolean}} resultado
 */
export function estadoDoResultado(resultado, versao, jogoAberto = false) {
  const r = resultado ?? {};
  const base = { versao, jogoAberto };
  if (r.reiniciar) return montarEstado('reiniciar', base);
  switch (r.estado) {
    case 'atual': return montarEstado('atual', base);
    case 'atualizado':
      return r.erroBuild
        ? montarEstado('aviso', { ...base, mensagem: MSG.erroBuild })
        : montarEstado('atualizado', { ...base, mensagem: `Atualizado para a versão ${versao}` });
    case 'offline': return montarEstado('offline', base);
    case 'lento': return montarEstado('offline', { ...base, mensagem: MSG.lento });
    case 'falhou': {
      const motivo = String(r.mensagem ?? '').slice(0, 120);
      return montarEstado('aviso', { ...base, mensagem: `A instalação da atualização falhou. ${motivo} Você já pode jogar a versão atual.` });
    }
    case 'semgit': case 'adiado': case 'sujo':
      return montarEstado('aviso', { ...base, mensagem: MSG[r.estado] });
    default: return montarEstado('aviso', { ...base, mensagem: MSG.erro });
  }
}
