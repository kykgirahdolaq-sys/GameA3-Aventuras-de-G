import { ehArmaDeChefe } from '../config/arenas';
import { getItem } from '../config/items';
import { espadaForjavel, nivelForjado, nivelForjadoBoss, niveisForja, niveisForjaBoss } from '../config/forja';
import type { Progress } from './progress';

type Posse = Pick<Progress, 'equipamento' | 'mochila'>;
type EstadoForja = Posse & Pick<Progress, 'ouro' | 'forjaNivel' | 'niveisArmasBoss'>;

export function possuiArma(progresso: Posse, id: string): boolean {
  return progresso.equipamento.arma === id || progresso.mochila.includes(id);
}

export const possuiEspadaForjavel = (progresso: Posse): boolean => possuiArma(progresso, espadaForjavel);

export function melhoriaDisponivel(progresso: EstadoForja, id = espadaForjavel) {
  const reliquia = ehArmaDeChefe(id);
  const tabela = reliquia ? niveisForjaBoss : niveisForja;
  const nivel = reliquia ? nivelForjadoBoss(progresso.niveisArmasBoss?.[id]) : nivelForjado(progresso.forjaNivel);
  const atual = tabela[nivel - 1];
  const proximo = tabela[nivel];
  const erro = (id !== espadaForjavel && !reliquia) || !possuiArma(progresso, id) ? `Encontre ${getItem(id)?.nome ?? 'a arma'}.` :
    !proximo ? 'Nível máximo alcançado.' :
    progresso.ouro < proximo.custo ? 'Moedas insuficientes.' : undefined;
  return { nivel, atual, proximo, erro };
}

/** Aplica somente o nível apresentado na confirmação, mesmo se o botão receber dois cliques. */
export function melhorarEspada(progresso: EstadoForja, nivelExibido: number, id = espadaForjavel): boolean {
  const { nivel, proximo, erro } = melhoriaDisponivel(progresso, id);
  if (erro || !proximo || nivel !== nivelExibido) return false;
  progresso.ouro -= proximo.custo;
  if (ehArmaDeChefe(id)) (progresso.niveisArmasBoss ??= {})[id] = nivel + 1;
  else progresso.forjaNivel = nivel + 1;
  return true;
}
