import { getItem } from '../config/items';
import { consumiveis } from '../config/consumiveis';
import { bagSize, type Progress } from './progress';
import { manaMax, vidaMax } from './stats';

export type ResultadoUso = 'usado' | 'recarga' | 'vazio' | 'inutil' | 'invalido';

export interface PocaoUsada {
  id: string;
  efeito: 'vida' | 'mana' | 'antidoto';
  /** Quanto de vida foi realmente curado (0 em mana/antídoto). */
  curado: number;
  /** Quanto de mana foi realmente restaurado (0 nas outras). */
  mana: number;
  aplicado: boolean;
}

export interface ConsumablesHost {
  progress: Progress;
  /** Relógio em ms (o mesmo de `playTime`). */
  now(): number;
  /** Pode usar agora? (jogando, sem transição). */
  playing(): boolean;
  say(message: string): void;
  save(): void;
  /** Dano do veneno no herói (ignora defesa; nunca mata). */
  poisonTick(damage: number): void;
}

const ehConsumivel = (id: string | null | undefined): id is string => getItem(id ?? '')?.tipo === 'consumivel';

/** Quantidade no espaço `i` da mochila (0 se vazio; 1 para equipamento). */
export function quantidadeNoEspaco(progress: Progress, i: number): number {
  const id = progress.mochila[i];
  if (!id) return 0;
  return ehConsumivel(id) ? Math.max(1, progress.quantidades[i] ?? 1) : 1;
}

/** Total de unidades de um item em todas as pilhas. */
export function quantidadeTotal(progress: Progress, id: string): number {
  let total = 0;
  for (let i = 0; i < bagSize; i++) if (progress.mochila[i] === id) total += quantidadeNoEspaco(progress, i);
  return total;
}

/** Cabe `qtd` unidades de `id` na mochila (completando pilhas e abrindo espaços livres)? */
export function cabeNaMochila(progress: Progress, id: string, qtd = 1): boolean {
  if (!ehConsumivel(id)) return progress.mochila.includes(null) && qtd <= 1;
  let sobra = qtd;
  for (let i = 0; i < bagSize && sobra > 0; i++) {
    if (progress.mochila[i] === id) sobra -= consumiveis.pilhaMax - quantidadeNoEspaco(progress, i);
    else if (progress.mochila[i] === null) sobra -= consumiveis.pilhaMax;
  }
  return sobra <= 0;
}

/** Guarda `qtd` na mochila. Consumível empilha; o resto ocupa um espaço. Devolve quantas unidades entraram. */
export function guardarNaMochila(progress: Progress, id: string, qtd = 1): number {
  if (!ehConsumivel(id)) {
    const livre = progress.mochila.indexOf(null);
    if (livre < 0 || qtd < 1) return 0;
    progress.mochila[livre] = id;
    progress.quantidades[livre] = 1;
    return 1;
  }
  let resto = qtd;
  for (let i = 0; i < bagSize && resto > 0; i++) {
    if (progress.mochila[i] !== id) continue;
    const entra = Math.min(resto, consumiveis.pilhaMax - quantidadeNoEspaco(progress, i));
    progress.quantidades[i] = quantidadeNoEspaco(progress, i) + entra;
    resto -= entra;
  }
  for (let i = 0; i < bagSize && resto > 0; i++) {
    if (progress.mochila[i] !== null) continue;
    const entra = Math.min(resto, consumiveis.pilhaMax);
    progress.mochila[i] = id;
    progress.quantidades[i] = entra;
    resto -= entra;
  }
  return qtd - resto;
}

/** Tira 1 unidade do espaço `i`; esvazia o espaço no fim da pilha. */
export function gastarDoEspaco(progress: Progress, i: number): boolean {
  if (!progress.mochila[i]) return false;
  const restante = quantidadeNoEspaco(progress, i) - 1;
  if (restante > 0) progress.quantidades[i] = restante;
  else { progress.mochila[i] = null; progress.quantidades[i] = 0; }
  return true;
}

/** Poções em combate: atalhos F1–F5, recarga própria, pilhas e veneno no herói. */
export class Consumables {
  private livreEm = 0;
  private venenoAte = 0;
  private proximoPulso = 0;
  private readonly ouvintes = new Set<(uso: PocaoUsada) => void>();

  constructor(private readonly host: ConsumablesHost) {}

  /** Front: som e efeito visual quando uma poção é usada. Devolve a função que cancela. */
  aoUsar(callback: (uso: PocaoUsada) => void): () => void {
    this.ouvintes.add(callback);
    return () => { this.ouvintes.delete(callback); };
  }

  /** Atalho `i` (0..4): id do item atribuído ou null. */
  atalho(i: number): string | null {
    return this.host.progress.atalhos[i] ?? null;
  }

  /** Atribui (ou limpa, com null) o item do atalho; só consumíveis; o mesmo item sai do outro atalho. */
  atribuirAtalho(i: number, itemId: string | null): boolean {
    const { progress } = this.host;
    if (!Number.isInteger(i) || i < 0 || i >= consumiveis.atalhos) return false;
    if (itemId !== null && !ehConsumivel(itemId)) return false;
    if (itemId !== null) progress.atalhos = progress.atalhos.map(id => id === itemId ? null : id);
    progress.atalhos[i] = itemId;
    this.host.save();
    return true;
  }

  /** Unidades do item do atalho `i`, somadas em todas as pilhas. */
  quantidade(i: number): number {
    const id = this.atalho(i);
    return id ? quantidadeTotal(this.host.progress, id) : 0;
  }

  /** Recarga restante das poções, em ms (0 = pronta). */
  recargaRestante(): number {
    return Math.max(0, this.livreEm - this.host.now());
  }

  get envenenado(): boolean { return this.venenoAte > this.host.now(); }

  usarAtalho(i: number): ResultadoUso {
    const id = Number.isInteger(i) && i >= 0 && i < consumiveis.atalhos ? this.atalho(i) : null;
    return id ? this.usar(id) : 'invalido';
  }

  /** Usa 1 unidade do item (da primeira pilha que o tiver). */
  usar(id: string): ResultadoUso {
    const { host } = this;
    const item = getItem(id);
    const efeito = item?.consumivel;
    if (!item || !efeito || !host.playing()) return 'invalido';
    if (this.recargaRestante() > 0) return 'recarga';
    const { progress } = host;
    const espaco = progress.mochila.indexOf(id);
    if (espaco < 0) { host.say(`Você não tem ${item.nome}.`); return 'vazio'; }
    let curado = 0;
    let restaurado = 0;
    if (efeito.efeito === 'vida') {
      const max = vidaMax(progress);
      if (progress.vida >= max) { host.say('Sua vida já está cheia.'); return 'inutil'; }
      curado = Math.min(efeito.valor, max - progress.vida);
      progress.vida += curado;
    } else if (efeito.efeito === 'antidoto') {
      if (!this.envenenado) { host.say('Você não está envenenado.'); return 'inutil'; }
      this.curarVeneno();
    } else {
      const max = manaMax(progress);
      if (progress.mana >= max) { host.say('Sua mana já está cheia.'); return 'inutil'; }
      restaurado = Math.min(efeito.valor, max - progress.mana);
      progress.mana += restaurado;
    }
    gastarDoEspaco(progress, espaco);
    this.livreEm = host.now() + consumiveis.recargaMs;
    host.say(`Você usou ${item.nome}.`);
    host.save();
    const uso: PocaoUsada = { id, efeito: efeito.efeito, curado, mana: restaurado, aplicado: true };
    for (const ouvinte of [...this.ouvintes]) ouvinte(uso);
    return 'usado';
  }

  /** Aplica (ou renova) o veneno no herói. */
  envenenar(): void {
    const agora = this.host.now();
    if (!this.envenenado) this.proximoPulso = agora + consumiveis.veneno.intervaloMs;
    this.venenoAte = agora + consumiveis.veneno.duracaoMs;
    this.host.say('Você foi envenenado!');
  }

  curarVeneno(): void { this.venenoAte = 0; }

  /** Chamado em loop pela cena: aplica os pulsos de veneno vencidos. */
  tick(): void {
    if (this.venenoAte === 0) return;
    const agora = this.host.now();
    while (this.proximoPulso <= agora && this.proximoPulso <= this.venenoAte) {
      this.host.poisonTick(consumiveis.veneno.dano);
      this.proximoPulso += consumiveis.veneno.intervaloMs;
    }
    if (agora >= this.venenoAte) this.venenoAte = 0;
  }
}
