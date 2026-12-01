import { ehArmaDeChefe } from '../config/arenas';
import type Phaser from 'phaser';
import { ammoIds, ammunition, type AmmoId } from '../config/ranged';
import { getItem, type Item, type Slot } from '../config/items';
import { atributoIds, atributos } from '../config/atributos';
import { consumiveis } from '../config/consumiveis';
import { quantidadeNoEspaco } from '../systems/Consumables';
import { gastarPonto, resumo } from '../systems/stats';
import { porcentagemInferiorHud } from './InterfaceHeroi';
import type { InventoryWorld } from './InventoryPanel';
import './InventarioHeroi.css';

const equipamentos: [Slot, string][] = [
  ['elmo', 'Elmo'], ['armadura', 'Armadura'], ['arma', 'Arma'],
  ['escudo', 'Escudo'], ['calças', 'Calças'], ['botas', 'Botas']
];
type Selecao = number | Slot | AmmoId;
const ouro = new Intl.NumberFormat('pt-BR');
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = classe;
  el.textContent = texto;
  return el;
}

export class InventarioHeroi {
  private painel?: HTMLElement;
  private aba: 'mochila' | 'aljava' = 'mochila';
  private selecao: Selecao = 0;
  private arrastado?: number;
  private escolhendoAtalho = false;
  private estado = '';
  private readonly recortes = new Map<string, string>();

  constructor(private readonly scene: Phaser.Scene, private readonly world: InventoryWorld, private readonly fechar: () => void) {}

  abrir(layer: Phaser.GameObjects.Container): void {
    const fundo = elemento('div', 'inventario-heroi-fundo');
    fundo.style.setProperty('--reserva-hud', `${porcentagemInferiorHud}dvh`);
    const painel = elemento('section', 'inventario-heroi');
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-label', 'Inventário');
    painel.style.setProperty('--metal', `url("${this.recorte('interface', 'painel-metal')}")`);
    painel.style.setProperty('--slot', `url("${this.recorte('interface', 'slot-pocao')}")`);
    fundo.append(painel);
    this.scene.game.canvas.parentElement!.append(fundo);
    this.painel = painel;
    this.aba = 'mochila';
    this.selecao = 0;
    this.escolhendoAtalho = false;
    layer.once('destroy', () => {
      fundo.remove();
      this.painel = undefined;
      this.arrastado = undefined;
    });
    this.desenhar();
    painel.querySelector('button')?.focus({ preventScroll: true });
  }

  atualizar(): void {
    if (!this.painel || this.arrastado !== undefined) return;
    if (this.estado !== this.assinatura()) this.desenhar();
  }

  private assinatura(): string {
    const p = this.world.progress;
    return JSON.stringify([p.ouro, p.vida, p.mana, p.nivel, p.xp, p.pontos, p.atributos, this.world.damage, this.world.defense, p.mochila,
      p.quantidades, p.equipamento, p.atalhos, p.municao, this.world.selectedAmmo]);
  }

  private recorte(textura: string, nome: string | number): string {
    const chave = textura + '/' + nome;
    const existente = this.recortes.get(chave);
    if (existente) return existente;
    const frame = this.scene.textures.getFrame(textura, nome);
    const canvas = document.createElement('canvas');
    canvas.width = frame.cutWidth;
    canvas.height = frame.cutHeight;
    canvas.getContext('2d')!.drawImage(frame.source.image as HTMLImageElement, frame.cutX, frame.cutY,
      frame.cutWidth, frame.cutHeight, 0, 0, frame.cutWidth, frame.cutHeight);
    const url = canvas.toDataURL();
    this.recortes.set(chave, url);
    return url;
  }

  private imagem(textura: string, nome: string | number, alt = ''): HTMLImageElement {
    const imagem = elemento('img');
    imagem.alt = alt;
    imagem.src = this.recorte(textura, nome);
    imagem.draggable = false;
    return imagem;
  }

  private botao(chave: string, nome: string, clique: () => void): HTMLButtonElement {
    const botao = elemento('button', '', nome);
    botao.type = 'button';
    botao.dataset.chave = chave;
    botao.addEventListener('click', clique);
    return botao;
  }

  private celula(chave: string, nome: string, clicar: () => void, item?: Item, quantidade?: number): HTMLButtonElement {
    const slot = this.botao(chave, '', clicar);
    slot.className = 'inventario-slot';
    slot.setAttribute('aria-label', nome);
    if (item) slot.append(ehArmaDeChefe(item.id) ? this.imagem(`reliquia-icone-${item.id}`, '__BASE') :
      this.scene.textures.get('interface').has(item.id)
      ? this.imagem('interface', item.id) : this.imagem('items', item.icone));
    if (quantidade !== undefined) slot.append(elemento('b', '', String(quantidade)));
    return slot;
  }

  private soltar(alvo: HTMLElement, acao: (i: number) => void): void {
    alvo.addEventListener('dragover', evento => {
      if (this.arrastado !== undefined) evento.preventDefault();
    });
    alvo.addEventListener('drop', evento => {
      evento.preventDefault();
      const i = this.arrastado;
      this.arrastado = undefined;
      if (i !== undefined) acao(i);
      this.desenhar();
    });
  }

  private selecionar(selecao: Selecao): void {
    this.selecao = selecao;
    this.escolhendoAtalho = false;
    this.desenhar();
  }

  private desenhar(): void {
    const painel = this.painel!;
    const foco = painel.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.chave : undefined;
    const rolagem = painel.scrollTop;
    const p = this.world.progress;
    this.estado = this.assinatura();
    const titulo = elemento('header', 'inventario-titulo');
    const dinheiro = elemento('span', 'inventario-ouro');
    dinheiro.append(this.imagem('interface', 'moedas-hud'), document.createTextNode(ouro.format(p.ouro) + ' ouro'));
    titulo.append(dinheiro, elemento('h1', '', 'Inventário'), this.botao('fechar', 'Fechar · I', this.fechar));

    const nav = elemento('nav', 'inventario-abas');
    nav.setAttribute('aria-label', 'Abas do inventário');
    for (const [id, nome] of [['mochila', 'Mochila'], ['aljava', 'Aljava']] as const) {
      const aba = this.botao(id, nome, () => {
        this.aba = id;
        this.selecionar(id === 'mochila' ? 0 : this.world.selectedAmmo ?? ammoIds[0]);
      });
      aba.setAttribute('aria-pressed', String(this.aba === id));
      nav.append(aba);
    }
    const paineis = elemento('div', 'inventario-paineis');
    const mochila = elemento('section', 'inventario-metal');
    mochila.append(elemento('h2', '', this.aba === 'mochila' ? 'Mochila' : 'Aljava'));
    if (this.aba === 'mochila') {
      const contagem = elemento('span', 'inventario-contagem', `${p.mochila.filter(Boolean).length}/${p.mochila.length} espaços`);
      mochila.append(contagem, this.grade(), this.detalhe(), this.atributos());
    } else mochila.append(this.aljava(), this.grade(), this.detalhe());
    paineis.append(mochila, this.equipamento());
    painel.replaceChildren(titulo, nav, paineis);
    painel.scrollTop = rolagem;
    if (foco) painel.querySelector<HTMLElement>(`[data-chave="${CSS.escape(foco)}"]`)?.focus({ preventScroll: true });
  }

  private grade(): HTMLElement {
    const p = this.world.progress;
    const grade = elemento('div', 'inventario-grade');
    for (const [i, id] of p.mochila.entries()) {
      const item = id ? getItem(id) : undefined;
      const slot = this.celula('mochila-' + i, item?.nome ?? `Espaço vazio ${i + 1}`, () => this.selecionar(i),
        item, item?.consumivel ? quantidadeNoEspaco(p, i) : undefined);
      slot.setAttribute('aria-pressed', String(this.selecao === i));
      slot.draggable = Boolean(item);
      if (item?.consumivel) slot.addEventListener('contextmenu', evento => {
        evento.preventDefault();
        this.selecao = i;
        this.escolhendoAtalho = true;
        this.desenhar();
        this.painel?.querySelector<HTMLElement>('[data-chave="atribuir-F1"]')?.focus();
      });
      slot.addEventListener('dragstart', evento => {
        this.arrastado = i;
        evento.dataTransfer?.setData('text/plain', String(i));
      });
      slot.addEventListener('dragend', () => { this.arrastado = undefined; });
      grade.append(slot);
    }
    return grade;
  }

  private aljava(): HTMLElement {
    const painel = elemento('div', 'inventario-aljava');
    const munições = elemento('div', 'inventario-municoes');
    for (const id of ammoIds) {
      const ammo = ammunition[id];
      const quantidade = this.world.progress.municao[id] ?? 0;
      const celula = this.celula(id, `${ammo.name}, ${quantidade}`, () => {
        if (this.world.rangedWeapon?.family === ammo.family) this.world.selectAmmo(id);
        this.selecionar(id);
      }, undefined, quantidade);
      celula.prepend(this.imagem('municao-ui', ammo.frame));
      celula.setAttribute('aria-pressed', String(this.selecao === id));
      celula.classList.toggle('equipado', this.world.selectedAmmo === id);
      const caixa = elemento('div');
      caixa.append(celula, elemento('span', '', ammo.name));
      munições.append(caixa);
    }
    const atalhos = elemento('div', 'inventario-atalhos');
    for (let i = 0; i < consumiveis.atalhos; i++) {
      const nome = `F${i + 1}`;
      const id = this.world.consumables?.atalho(i);
      const item = id ? getItem(id) : undefined;
      const slot = this.celula(nome, `${nome} · ${item?.nome ?? 'Vazio'}`, () => {
        if (typeof this.selecao === 'number' && this.world.progress.mochila[this.selecao]) this.atribuir(this.selecao, i);
        else if (item) this.world.consumables?.atribuirAtalho(i, null);
        this.desenhar();
      }, item);
      slot.addEventListener('contextmenu', evento => {
        evento.preventDefault();
        this.world.consumables?.atribuirAtalho(i, null);
        this.desenhar();
      });
      this.soltar(slot, index => this.atribuir(index, i));
      const caixa = elemento('div');
      caixa.append(slot, elemento('span', '', nome));
      atalhos.append(caixa);
    }
    painel.append(elemento('h3', '', 'Munição'), munições, elemento('h3', '', 'Atalhos de poção'), atalhos,
      elemento('p', '', 'Arraste uma poção ou clique nela com o botão direito para escolher o atalho.'));
    return painel;
  }

  private atribuir(index: number, i: number): void {
    const id = this.world.progress.mochila[index];
    if (id && !this.world.consumables?.atribuirAtalho(i, id)) this.world.say('Só poções e antídotos vão para os atalhos.');
  }

  private equipamento(): HTMLElement {
    const painel = elemento('section', 'inventario-metal inventario-equipamento');
    painel.append(elemento('h2', '', 'Equipamento'));
    const figura = elemento('div', 'inventario-figura');
    const lista = equipamentos.map(([slot, nome]) => {
      const id = this.world.progress.equipamento[slot];
      const item = id ? getItem(id) : undefined;
      const celula = this.celula(slot, `${nome} · ${item?.nome ?? 'Vazio'}`, () => {
        const origem = this.selecao;
        const origemId = typeof origem === 'number' ? this.world.progress.mochila[origem] : null;
        if (typeof origem === 'number' && origemId && getItem(origemId)?.tipo === slot) this.world.equip(origem, slot);
        this.selecionar(slot);
      }, item);
      celula.classList.toggle('equipado', Boolean(item));
      celula.setAttribute('aria-pressed', String(this.selecao === slot));
      this.soltar(celula, index => { if (this.world.equip(index, slot)) this.selecao = slot; });
      const caixa = elemento('div');
      caixa.append(celula, elemento('span', '', nome));
      return caixa;
    });
    const esquerda = elemento('div', 'inventario-coluna');
    const direita = elemento('div', 'inventario-coluna');
    esquerda.append(...lista.slice(0, 3));
    direita.append(...lista.slice(3));
    figura.append(esquerda, this.imagem('interface', 'heroi-inventario', 'Retrato do aventureiro'), direita);

    painel.append(figura, this.status());
    return painel;
  }

  private status(): HTMLElement {
    const p = this.world.progress;
    const stats = resumo(p);
    const painel = elemento('section', 'inventario-status-personagem');
    painel.setAttribute('aria-label', 'Status do personagem');
    const numeros = elemento('dl', 'inventario-status');
    const linhas = [
      ['Nível', stats.nivel], ['Vida', `${p.vida}/${stats.vidaMax}`], ['Mana', `${p.mana}/${stats.manaMax}`],
      ['Dano', stats.dano], ['Defesa', stats.defesa], ['XP', `${stats.xp}/${stats.xpProximo}`],
      ['Crítico', `${stats.criticoPct}%`], ['Recarga da esquiva', `${decimal.format(stats.recargaEsquivaMs / 1000)} s`],
      ['Regen. de mana', `${decimal.format(stats.regenMana)} / ${decimal.format(atributos.regen.intervaloMs / 1000)} s`]
    ];
    for (const [nome, valor] of linhas) {
      const bloco = elemento('div');
      bloco.append(elemento('dt', '', String(nome)), elemento('dd', '', String(valor)));
      numeros.append(bloco);
    }
    painel.append(numeros);
    return painel;
  }

  private atributos(): HTMLElement {
    const p = this.world.progress;
    const painel = elemento('section', 'inventario-atributos-painel');
    painel.setAttribute('aria-label', 'Atributos do personagem');
    const cabecalho = elemento('div', 'inventario-atributos-titulo');
    const pontos = elemento('p', '', `Pontos livres: ${p.pontos}`);
    pontos.setAttribute('aria-live', 'polite');
    cabecalho.append(elemento('h3', '', 'Atributos'), pontos);
    const lista = elemento('div', 'inventario-atributos');
    for (const id of atributoIds) {
      const nome = atributos.nomes[id];
      const linha = elemento('div');
      const aumentar = this.botao('atributo-' + id, '+', () => {
        if (gastarPonto(p, id)) {
          this.world.save();
          this.desenhar();
        }
      });
      aumentar.setAttribute('aria-label', `Aumentar ${nome}`);
      aumentar.disabled = p.pontos <= 0 || p.atributos[id] >= atributos.tetoPorAtributo;
      linha.append(elemento('span', '', nome), elemento('b', '', String(p.atributos[id])), aumentar);
      lista.append(linha);
    }
    painel.append(cabecalho, lista);
    return painel;
  }

  private detalhe(): HTMLElement {
    const detalhe = elemento('div', 'inventario-detalhe');
    const selecao = this.selecao;
    const p = this.world.progress;
    if (typeof selecao === 'string' && Object.hasOwn(ammunition, selecao)) {
      const id = selecao as AmmoId;
      detalhe.append(elemento('h3', '', ammunition[id].name),
        elemento('p', '', this.world.selectedAmmo === id ? 'Munição selecionada' : `${p.municao[id] ?? 0} em estoque`));
      return detalhe;
    }
    const slot = typeof selecao === 'string' ? selecao as Slot : undefined;
    const id = slot ? p.equipamento[slot] : p.mochila[selecao as number];
    const item = id ? getItem(id) : undefined;
    detalhe.append(elemento('h3', '', item?.nome ?? 'Espaço vazio'));
    if (!item) return detalhe;
    const poder = item.consumivel?.efeito === 'vida' ? `Recupera ${item.consumivel.valor} de vida` :
      item.consumivel?.efeito === 'mana' ? `Recupera ${item.consumivel.valor} de mana` : item.consumivel ? 'Cura o veneno' :
      `Dano +${item.ataque} · Defesa +${item.defesa}`;
    detalhe.append(elemento('p', '', poder));
    if (this.escolhendoAtalho && typeof selecao === 'number' && item.consumivel) {
      const atalhos = elemento('div', 'inventario-escolher-atalho');
      atalhos.setAttribute('role', 'group');
      atalhos.setAttribute('aria-label', 'Atribuir poção a um atalho');
      for (let i = 0; i < consumiveis.atalhos; i++) {
        const nome = `F${i + 1}`;
        const atual = getItem(this.world.consumables?.atalho(i) ?? '');
        const botao = this.botao('atribuir-' + nome, nome, () => {
          this.atribuir(selecao, i);
          this.escolhendoAtalho = false;
          this.desenhar();
          this.painel?.querySelector<HTMLElement>(`[data-chave="mochila-${selecao}"]`)?.focus();
        });
        botao.setAttribute('aria-label', `Atribuir a ${nome} · ${atual?.nome ?? 'Vazio'}`);
        atalhos.append(botao);
      }
      detalhe.append(elemento('p', '', 'Colocar no atalho'), atalhos);
    }
    if (slot) detalhe.append(this.botao('retirar', 'Retirar', () => { this.world.unequip(slot); this.desenhar(); }));
    return detalhe;
  }
}
