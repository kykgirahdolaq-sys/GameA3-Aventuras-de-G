import type { RangedWeapon } from './ranged';
import { espadaForjavel } from './forja';
import { ehArmaDeChefe } from './arenas';

export const slots = ['elmo', 'armadura', 'arma', 'escudo', 'calças', 'botas'] as const;
export type Slot = typeof slots[number];

export type TipoItem = Slot | 'consumivel';

/** Efeito de um consumível: `vida`/`mana` recuperam `valor`; `antidoto` cura o veneno. */
export interface EfeitoConsumivel {
  efeito: 'vida' | 'mana' | 'antidoto';
  valor: number;
}

export interface Item {
  id: string;
  nome: string;
  tipo: TipoItem;
  /** Só em `tipo: 'consumivel'`. */
  consumivel?: EfeitoConsumivel;
  ataque: number;
  defesa: number;
  icone: number;
  cor: number;
  preco: number;
  disparo?: RangedWeapon;
  /** Espadas lendárias com aura animada em pixel art na mão e no ícone. */
  aura?: SwordAura;
}

export type SwordAura = 'sombras' | 'fogo';

export type Shop = 'mercador' | 'ferreiro';

const catalog: Item[] = [
  { id: 'lamento-floresta', nome: 'Lamento da Floresta', tipo: 'arma', ataque: 15, defesa: 0, icone: 7, cor: 0x8ebf57, preco: 0 },
  { id: 'chama-abismo', nome: 'Chama do Abismo', tipo: 'arma', ataque: 26, defesa: 0, icone: 23, cor: 0xffad57, preco: 0 },
  { id: 'adaga-sonho', nome: 'Adaga do Sonho', tipo: 'arma', ataque: 72, defesa: 12, icone: 12, cor: 0xb7a2ff, preco: 0,
    aura: 'sombras' },
  { id: 'arco', nome: 'Arco de caça', tipo: 'arma', ataque: 6, defesa: 0, icone: 9, cor: 0xe0c398, preco: 27,
    disparo: { family: 'flecha', range: 6 } },
  { id: 'besta', nome: 'Besta do vigia', tipo: 'arma', ataque: 13, defesa: 0, icone: 10, cor: 0xbbd0ce, preco: 51,
    disparo: { family: 'virote', range: 7 } },
  { id: 'azagaia', nome: 'Azagaias', tipo: 'arma', ataque: 10, defesa: 0, icone: 11, cor: 0xd9ac75, preco: 31,
    disparo: { family: 'dardo', range: 4 } },
  { id: 'lanca', nome: 'Lança de vigia', tipo: 'arma', ataque: 9, defesa: 0, icone: 6, cor: 0xc0c8a1, preco: 32 },
  { id: 'alabarda', nome: 'Alabarda da cripta', tipo: 'arma', ataque: 15, defesa: 0, icone: 7, cor: 0xc0c8a1, preco: 58 },
  { id: 'brasa', nome: 'Lança de Varkhaz', tipo: 'arma', ataque: 22, defesa: 2, icone: 8, cor: 0xf7ac72, preco: 120 },
  { id: 'espada-enferrujada', nome: 'Espada enferrujada', tipo: 'arma', ataque: 2, defesa: 0, icone: 13, cor: 0xa66c48, preco: 6 },
  { id: 'espada-madeira', nome: 'Espada de madeira', tipo: 'arma', ataque: 3, defesa: 0, icone: 14, cor: 0xb68c56, preco: 10 },
  { id: 'espada', nome: 'Espada de ferro', tipo: 'arma', ataque: 4, defesa: 0, icone: 0, cor: 0x9fbfc9, preco: 18 },
  { id: espadaForjavel, nome: 'Espada da Cripta', tipo: 'arma', ataque: 5, defesa: 0, icone: 0, cor: 0xffd391, preco: 0 },
  { id: 'gladio-bronze', nome: 'Gládio de bronze', tipo: 'arma', ataque: 5, defesa: 0, icone: 15, cor: 0xeb6940, preco: 26 },
  { id: 'espada-longa', nome: 'Espada longa de aço', tipo: 'arma', ataque: 7, defesa: 0, icone: 16, cor: 0xdce6e9, preco: 38 },
  { id: 'espada-cavaleiro', nome: 'Espada larga do cavaleiro', tipo: 'arma', ataque: 10, defesa: 1, icone: 17, cor: 0xebc779, preco: 52 },
  { id: 'cimitarra', nome: 'Cimitarra', tipo: 'arma', ataque: 12, defesa: 0, icone: 18, cor: 0xdce6e9, preco: 68 },
  { id: 'espada-dentada', nome: 'Espada dentada', tipo: 'arma', ataque: 14, defesa: 0, icone: 19, cor: 0x91a9b7, preco: 85 },
  { id: 'flamberge', nome: 'Flamberge ondulada', tipo: 'arma', ataque: 17, defesa: 0, icone: 20, cor: 0xb68c56, preco: 105 },
  { id: 'lamina-runica', nome: 'Lâmina rúnica', tipo: 'arma', ataque: 20, defesa: 2, icone: 21, cor: 0x80afd2, preco: 140 },
  { id: 'espada-sombras', nome: 'Espada das Sombras', tipo: 'arma', ataque: 26, defesa: 2, icone: 22, cor: 0x9588e2, preco: 220,
    aura: 'sombras' },
  { id: 'espada-fogo-dourado', nome: 'Espada do Fogo Dourado', tipo: 'arma', ataque: 26, defesa: 2, icone: 23, cor: 0xffad57, preco: 220,
    aura: 'fogo' },
  { id: 'elmo', nome: 'Elmo do vigia', tipo: 'elmo', ataque: 0, defesa: 2, icone: 1, cor: 0xc0b297, preco: 14 },
  { id: 'cota', nome: 'Cota de malha', tipo: 'armadura', ataque: 0, defesa: 3, icone: 2, cor: 0x8eaaa9, preco: 22 },
  { id: 'escudo', nome: 'Escudo de carvalho', tipo: 'escudo', ataque: 0, defesa: 2, icone: 3, cor: 0xbb8d58, preco: 16 },
  { id: 'calcas', nome: 'Calças de couro', tipo: 'calças', ataque: 0, defesa: 1, icone: 4, cor: 0xa98274, preco: 10 },
  { id: 'botas', nome: 'Botas de viajante', tipo: 'botas', ataque: 0, defesa: 1, icone: 5, cor: 0xd4a177, preco: 10 },
  // Ícones 24–27 de `items`: desenhados por `npm run arte:pocoes`.
  { id: 'pocao-vida-pequena', nome: 'Poção de vida pequena', tipo: 'consumivel', ataque: 0, defesa: 0, icone: 24, cor: 0xe05a5a, preco: 12,
    consumivel: { efeito: 'vida', valor: 30 } },
  { id: 'pocao-vida-grande', nome: 'Poção de vida grande', tipo: 'consumivel', ataque: 0, defesa: 0, icone: 25, cor: 0xff3b3b, preco: 30,
    consumivel: { efeito: 'vida', valor: 80 } },
  { id: 'pocao-mana', nome: 'Poção de mana', tipo: 'consumivel', ataque: 0, defesa: 0, icone: 26, cor: 0x5a8cff, preco: 15,
    consumivel: { efeito: 'mana', valor: 12 } },
  { id: 'antidoto', nome: 'Antídoto', tipo: 'consumivel', ataque: 0, defesa: 0, icone: 27, cor: 0x7ad06a, preco: 10,
    consumivel: { efeito: 'antidoto', valor: 0 } }
];

export const items = Object.fromEntries(catalog.filter(item => item.tipo !== 'arma' || item.id === 'espada' || ehArmaDeChefe(item.id)).map(item => [item.id, item]));

export function getItem(id: string): Item | undefined {
  return Object.hasOwn(items, id) ? items[id] : undefined;
}

/** Espadas que monstros comuns podem deixar cair, com peso de sorteio. */
export const swordLoot: [string, number][] = [];

export function stock(shop: Shop): Item[] {
  return shop === 'ferreiro' ? [] : catalog.filter(item => item.consumivel && item.consumivel.efeito !== 'antidoto');
}
