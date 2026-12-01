import { ehArmaDeChefe } from '../config/arenas';
import { getItem, stock, type Shop, type Slot } from '../config/items';
import { ammoIds, ammunition, type AmmoFamily, type AmmoId } from '../config/ranged';
import type { Progress, Tile } from './progress';
import { cabeNaMochila, guardarNaMochila, gastarDoEspaco } from './Consumables';
import { espadaForjavel } from '../config/forja';
import { possuiEspadaForjavel } from './ArmaForjavel';

const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export interface InventoryHost {
  progress: Progress;
  playerTile(): Tile;
  playing(): boolean;
  flying(): boolean;
  transitioning(): boolean;
  rangedFamily(): AmmoFamily | undefined;
  selectedAmmo(): AmmoId | null;
  merchantTile(shop: Shop): Tile | undefined;
  say(message: string): void;
  sound(): void;
  save(): void;
}

export class InventoryActions {
  constructor(private host: InventoryHost) {}

  canTrade(shop: Shop): boolean {
    const tile = this.host.merchantTile(shop);
    return Boolean(!this.host.flying() && tile && distance(this.host.playerTile(), tile) === 1);
  }

  pickup(id: string, tile: Tile, consume: () => void): boolean {
    if (!this.host.playing() || this.host.flying() || this.host.transitioning() || !getItem(id)) return false;
    const p = this.host.progress;
    if (ehArmaDeChefe(id) && (p.mochila.includes(id) || p.equipamento.arma === id)) return false;
    if (id === espadaForjavel && possuiEspadaForjavel(p)) return false;
    if (distance(this.host.playerTile(), tile) > 1) { this.host.say('Aproxime-se para recolher o item.'); return false; }
    if (!cabeNaMochila(this.host.progress, id)) { this.host.say('A mochila está cheia.'); return false; }
    guardarNaMochila(this.host.progress, id);
    if (id === espadaForjavel) this.host.progress.forjaNivel = 1;
    if (id === 'brasa') this.host.progress.brasaPendente = false;
    if (id === 'espada-fogo-dourado') this.host.progress.fogoPendente = false;
    if (ehArmaDeChefe(id) && p.armasBossPendentes) p.armasBossPendentes = p.armasBossPendentes.filter(item => item !== id);
    if (id === 'adaga-sonho') this.host.progress.sonhoPendente = false;
    consume();
    this.host.say(`Você recolheu ${getItem(id)!.nome}.`); this.host.sound(); this.host.save();
    return true;
  }

  equip(index: number, slot: Slot): boolean {
    const p = this.host.progress; const id = p.mochila[index];
    if (!id || getItem(id)?.tipo !== slot) { this.host.say('Escolha o espaço que corresponde ao item.'); return false; }
    p.mochila[index] = p.equipamento[slot] ?? null; p.equipamento[slot] = id;
    this.host.sound(); this.host.save(); return true;
  }

  unequip(slot: Slot): void {
    const p = this.host.progress; const id = p.equipamento[slot]; if (!id) return;
    const index = p.mochila.indexOf(null); if (index < 0) { this.host.say('A mochila está cheia.'); return; }
    p.mochila[index] = id; delete p.equipamento[slot]; this.host.save();
  }

  buy(id: string, shop: Shop): void {
    const item = stock(shop).find(entry => entry.id === id); if (!item || !this.canTrade(shop)) return;
    const p = this.host.progress; const cabe = cabeNaMochila(p, id);
    if (!cabe || p.ouro < item.preco) { this.host.say(!cabe ? 'A mochila está cheia.' : 'Você precisa de mais moedas.'); return; }
    p.ouro -= item.preco; guardarNaMochila(p, id); this.host.say(`Você comprou ${item.nome}.`); this.host.sound(); this.host.save();
  }

  sell(index: number, shop: Shop): void {
    const p = this.host.progress; const id = p.mochila[index]; const item = id && getItem(id);
    if (!item || shop !== 'mercador' || !this.canTrade(shop)) return;
    if (ehArmaDeChefe(item.id) || item.id === 'brasa') { this.host.say(`${item.nome} é uma relíquia única.`); return; }
    p.ouro += Math.floor(item.preco / 2); gastarDoEspaco(p, index); this.host.say(`Você vendeu ${item.nome}.`); this.host.save();
  }

  selectAmmo(id: AmmoId): void {
    if (!this.host.playing() || this.host.transitioning() ||
        this.host.rangedFamily() !== ammunition[id].family) return;
    this.host.progress.municaoAtiva = id;
    this.host.say('Muni\u00e7\u00e3o: ' + ammunition[id].name + '.');
    this.host.save();
  }

  cycleAmmo(): void {
    const family = this.host.rangedFamily();
    if (!family) return;
    const available = ammoIds.filter(id => ammunition[id].family === family &&
      (this.host.progress.municao[id] ?? 0) > 0);
    if (!available.length) {
      this.host.say('Compre muni\u00e7\u00e3o compat\u00edvel com a arma.');
      return;
    }
    const selected = this.host.selectedAmmo();
    const next = selected ? available.indexOf(selected) + 1 : 0;
    this.selectAmmo(available[next % available.length]);
  }

}
