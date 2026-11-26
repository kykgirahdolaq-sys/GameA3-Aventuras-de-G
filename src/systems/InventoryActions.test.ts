import { describe, expect, it, vi } from 'vitest';
import { getItem, type Shop } from '../config/items';
import { newProgress, type Tile } from './progress';
import { InventoryActions, type InventoryHost } from './InventoryActions';

function fixture() {
  const progress = newProgress();
  let position: Tile = { x: 0, y: 0 };
  let playing = true;
  let flying = false;
  let transitioning = false;
  const merchants: Partial<Record<Shop, Tile>> = {
    mercador: { x: 1, y: 0 }, ferreiro: { x: -1, y: 0 }
  };
  const messages: string[] = [];
  const sound = vi.fn();
  const save = vi.fn();
  const host: InventoryHost = {
    progress,
    playerTile: () => position,
    playing: () => playing,
    flying: () => flying,
    transitioning: () => transitioning,
    rangedFamily: () => getItem(progress.equipamento.arma ?? '')?.disparo?.family,
    selectedAmmo: () => progress.municaoAtiva,
    merchantTile: shop => merchants[shop],
    say: message => messages.push(message),
    sound,
    save
  };
  return {
    progress, messages, sound, save, actions: new InventoryActions(host), merchants,
    setPosition: (tile: Tile) => { position = tile; },
    setPlaying: (value: boolean) => { playing = value; },
    setFlying: (value: boolean) => { flying = value; },
    setTransitioning: (value: boolean) => { transitioning = value; }
  };
}

describe('InventoryActions: mochila e equipamento', () => {
  it('recusa slot incompatível sem alterar ou salvar o progresso', () => {
    const f = fixture();
    f.progress.mochila[0] = 'cota';
    expect(f.actions.equip(0, 'arma')).toBe(false);
    expect(f.progress.mochila[0]).toBe('cota');
    expect(f.progress.equipamento.arma).toBe('espada');
    expect(f.save).not.toHaveBeenCalled();
    expect(f.messages.at(-1)).toContain('corresponde');
  });

  it('troca equipamento com o item da mochila e permite retirar depois', () => {
    const f = fixture();
    f.progress.mochila[0] = 'arco';
    expect(f.actions.equip(0, 'arma')).toBe(true);
    expect(f.progress.equipamento.arma).toBe('arco');
    expect(f.progress.mochila[0]).toBe('espada');
    f.actions.unequip('arma');
    expect(f.progress.equipamento.arma).toBeUndefined();
    expect(f.progress.mochila[1]).toBe('arco');
    expect(f.save).toHaveBeenCalledTimes(2);
    expect(f.sound).toHaveBeenCalledTimes(1);
  });

  it('não retira equipamento nem consome drop quando a mochila está cheia', () => {
    const f = fixture();
    f.progress.mochila.fill('arco');
    f.progress.brasaPendente = true;
    f.actions.unequip('arma');
    const consume = vi.fn();
    expect(f.actions.pickup('brasa', { x: 1, y: 0 }, consume)).toBe(false);
    expect(f.progress.equipamento.arma).toBe('espada');
    expect(f.progress.brasaPendente).toBe(true);
    expect(consume).not.toHaveBeenCalled();
    expect(f.save).not.toHaveBeenCalled();
    expect(f.messages.some(message => message.includes('cheia'))).toBe(true);
  });
});

describe('InventoryActions: loja e munição', () => {
  it('compra apenas itens em estoque e debita ouro e mochila corretamente', () => {
    const f = fixture();
    f.actions.buy('cota', 'mercador');
    expect(f.progress.ouro).toBe(13);
    expect(f.progress.mochila[0]).toBe('cota');
    expect(f.save).toHaveBeenCalledTimes(1);
    f.actions.buy('adaga-sonho', 'ferreiro');
    expect(f.progress.ouro).toBe(13);
    expect(f.progress.mochila[1]).toBeNull();
    f.progress.ouro = 21;
    f.actions.buy('cota', 'mercador');
    expect(f.progress.ouro).toBe(21);
    expect(f.messages.at(-1)).toContain('moedas');
  });

  it('exige alcance adjacente e não negocia voando', () => {
    const f = fixture();
    expect(f.actions.canTrade('mercador')).toBe(true);
    f.setPosition({ x: 3, y: 0 });
    expect(f.actions.canTrade('mercador')).toBe(false);
    f.setPosition({ x: 0, y: 0 });
    f.setFlying(true);
    expect(f.actions.canTrade('mercador')).toBe(false);
    f.setFlying(false);
    f.merchants.mercador = undefined;
    expect(f.actions.canTrade('mercador')).toBe(false);
  });

  it('vende pela metade arredondada para baixo e protege relíquias únicas', () => {
    const f = fixture();
    f.progress.mochila[0] = 'arco';
    f.actions.sell(0, 'mercador');
    expect(f.progress.ouro).toBe(48);
    expect(f.progress.mochila[0]).toBeNull();
    f.progress.mochila[1] = 'brasa';
    f.actions.sell(1, 'mercador');
    expect(f.progress.ouro).toBe(48);
    expect(f.progress.mochila[1]).toBe('brasa');
    expect(f.messages.at(-1)).toContain('relíquia');
  });

  it('compra pacotes de munição e respeita limite, ouro e alcance', () => {
    const f = fixture();
    f.actions.buyAmmo('ferro');
    expect(f.progress.municao.ferro).toBe(12);
    expect(f.progress.ouro).toBe(29);
    expect(f.save).toHaveBeenCalledTimes(1);
    f.progress.municao.ferro = 995;
    f.progress.ouro = 100;
    f.actions.buyAmmo('ferro');
    expect(f.progress.municao.ferro).toBe(995);
    f.progress.municao.ferro = 0;
    f.progress.ouro = 5;
    f.actions.buyAmmo('ferro');
    expect(f.progress.municao.ferro).toBe(0);
    f.setPosition({ x: 0, y: 0 });
    f.merchants.ferreiro = { x: 4, y: 0 };
    f.progress.ouro = 100;
    f.actions.buyAmmo('ferro');
    expect(f.progress.municao.ferro).toBe(0);
  });

  it('alterna e seleciona apenas munição compatível com a arma', () => {
    const f = fixture();
    f.progress.equipamento.arma = 'arco';
    f.progress.municao = { ferro: 2, fogo: 1 };
    f.progress.municaoAtiva = 'ferro';
    f.actions.cycleAmmo();
    expect(f.progress.municaoAtiva).toBe('fogo');
    f.actions.selectAmmo('virote');
    expect(f.progress.municaoAtiva).toBe('fogo');
    expect(f.save).toHaveBeenCalledTimes(1);
  });
});

describe('InventoryActions: coleta e relíquias pendentes', () => {
  it('recusa coleta fora de alcance e consome o drop somente quando recolhido', () => {
    const f = fixture();
    const consume = vi.fn();
    expect(f.actions.pickup('brasa', { x: 3, y: 0 }, consume)).toBe(false);
    expect(consume).not.toHaveBeenCalled();
    expect(f.actions.pickup('brasa', { x: 1, y: 0 }, consume)).toBe(true);
    expect(f.progress.mochila[0]).toBe('brasa');
    expect(consume).toHaveBeenCalledTimes(1);
    expect(f.sound).toHaveBeenCalledTimes(1);
    expect(f.save).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['brasa', 'brasaPendente'],
    ['espada-fogo-dourado', 'fogoPendente'],
    ['adaga-sonho', 'sonhoPendente']
  ] as const)('limpa pendência ao recolher a relíquia %s', (id, pending) => {
    const f = fixture();
    f.progress[pending] = true;
    expect(f.actions.pickup(id, { x: 1, y: 0 }, vi.fn())).toBe(true);
    expect(f.progress[pending]).toBe(false);
    expect(f.progress.mochila[0]).toBe(id);
  });

  it('bloqueia coleta durante voo, pausa ou transição', () => {
    const f = fixture();
    const consume = vi.fn();
    f.setFlying(true);
    expect(f.actions.pickup('brasa', { x: 1, y: 0 }, consume)).toBe(false);
    f.setFlying(false);
    f.setPlaying(false);
    expect(f.actions.pickup('brasa', { x: 1, y: 0 }, consume)).toBe(false);
    f.setPlaying(true);
    f.setTransitioning(true);
    expect(f.actions.buyAmmo('ferro')).toBeUndefined();
    expect(consume).not.toHaveBeenCalled();
    expect(f.progress.mochila[0]).toBeNull();
  });
});
