import type Phaser from 'phaser';
import { caminhos, idsCaminhos, skills, type Caminho, type Skill } from '../config/skillTree';
import { descricaoSkill } from './descricaoSkill';
import type { Progress } from '../systems/progress';
import {
  alternarPassiva, aprenderSkill, bloqueioSkill, custoSkill, equiparAtiva, equiparUltimate, hibridaDaArvore,
  marcos, novaArvore, pontosDeSkill, progressoArvore, slotsPassivas
} from '../systems/SkillTree';
import './SkillTreePanel.css';

type Aba = 'ativa' | 'passiva' | 'ultimate' | 'hibrida';
const abas: [Aba, string][] = [['ativa', 'Ativas'], ['passiva', 'Passivas'], ['ultimate', 'Supremas'], ['hibrida', 'Híbridas']];
const tipos = { base: 'Ativa de base', evolucao: 'Evolução', passiva: 'Passiva', ultimate: 'Suprema', hibrida: 'Híbrida' };
const estados = { disponivel: 'Disponível', aprendida: 'Aprendida', equipada: 'Equipada', bloqueada: 'Bloqueada' };
const pontosAtivas = [[50, 84], [27, 70], [72, 70], [49, 59], [16, 51], [84, 51], [49, 39], [26, 24], [72, 24], [49, 12]];
const pontosOutras = [[50, 77], [25, 60], [75, 60], [35, 36], [66, 31]];
const ligacoesAtivas = [[0, 1], [0, 2], [0, 3], [1, 4], [2, 5], [3, 6], [4, 7], [6, 7], [6, 8], [5, 8], [7, 9], [8, 9]];

interface RenderArvore {
  readonly scene: Phaser.Scene;
  open(): Phaser.GameObjects.Container;
  close(): void;
}

interface HostArvore {
  progress(): Progress;
  canEdit(): boolean;
  reset(): void;
  save(): void;
}

function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = classe;
  el.textContent = texto;
  return el;
}

export class SkillTreePanel {
  private caminho: Caminho = 'guerreiro';
  private aba: Aba = 'ativa';
  private selecao?: string;
  private confirmando = false;
  private aviso = '';
  private painel?: HTMLElement;
  private readonly recortes = new Map<string, string>();

  constructor(private readonly ui: RenderArvore, private readonly host: HostArvore) {}

  show(): void {
    this.caminho = this.host.progress().arvore.principal ?? 'guerreiro';
    this.aba = 'ativa';
    this.selecao = undefined;
    this.confirmando = false;
    this.aviso = '';
    const camada = this.ui.open();
    const painel = elemento('section', 'arvore-habilidades');
    painel.setAttribute('role', 'dialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-label', 'Árvore de habilidades');
    painel.style.setProperty('--metal', `url("${this.recorte('interface', 'inventario', 402)}")`);
    painel.style.setProperty('--encaixe', `url("${this.recorte('interface', 'slot-pocao')}")`);
    this.ui.scene.game.canvas.parentElement!.append(painel);
    this.painel = painel;
    camada.once('destroy', () => {
      painel.remove();
      this.painel = undefined;
    });
    this.draw();
    painel.querySelector<HTMLElement>('[data-chave="fechar"]')?.focus({ preventScroll: true });
  }

  private recorte(atlas: string, nome: string, largura?: number): string {
    const chave = atlas + '/' + nome;
    const anterior = this.recortes.get(chave);
    if (anterior) return anterior;
    const quadro = this.ui.scene.textures.getFrame(atlas, nome);
    const canvas = document.createElement('canvas');
    canvas.width = largura ?? quadro.cutWidth;
    canvas.height = quadro.cutHeight;
    canvas.getContext('2d')!.drawImage(quadro.source.image as HTMLImageElement,
      quadro.cutX, quadro.cutY, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL();
    this.recortes.set(chave, url);
    return url;
  }

  private botao(chave: string, rotulo: string, clicar: () => void, ativo?: boolean): HTMLButtonElement {
    const botao = elemento('button', '', rotulo);
    botao.type = 'button';
    botao.dataset.chave = chave;
    if (ativo !== undefined) botao.setAttribute('aria-pressed', String(ativo));
    botao.addEventListener('click', clicar);
    return botao;
  }

  private lista(principal: Caminho | null): Skill[] {
    return skills.filter(skill => {
      if (this.aba === 'hibrida') return skill.grupo === 'hibrida' &&
        (this.caminho === (principal ?? this.caminho)
          ? skill.caminho === this.caminho
          : skill.caminho === principal && skill.origem === this.caminho);
      if (skill.caminho !== this.caminho) return false;
      return this.aba === 'ativa' ? skill.grupo === 'base' || skill.grupo === 'evolucao' : skill.grupo === this.aba;
    });
  }

  private estado(skill: Skill, { arvore, nivel }: Progress): keyof typeof estados {
    if (arvore.ativas.includes(skill.id) || arvore.passivas.includes(skill.id) || arvore.ultimate === skill.id ||
      (skill.grupo === 'hibrida' && arvore.aprendidas.includes(skill.id))) return 'equipada';
    if (arvore.aprendidas.includes(skill.id)) return 'aprendida';
    return bloqueioSkill(arvore, nivel, skill) ? 'bloqueada' : 'disponivel';
  }

  private draw(): void {
    const painel = this.painel!;
    const foco = (document.activeElement as HTMLElement | null)?.dataset.chave;
    const rolagem = painel.scrollTop;
    const progresso = this.host.progress();
    const { arvore, nivel } = progresso;
    const { principal } = arvore;
    const { base, ativas } = progressoArvore(arvore);
    const dados = caminhos[this.caminho];
    painel.dataset.caminho = this.caminho;
    const fundo = `${import.meta.env.BASE_URL}assets/ui/arvore/${this.caminho}.jpg`;
    painel.style.setProperty('--fundo-classe', `url("${fundo}")`);
    painel.style.setProperty('--caminho', '#' + dados.cor.toString(16));

    const titulo = elemento('header', 'arvore-titulo');
    const pontos = pontosDeSkill(arvore, nivel);
    const contador = elemento('span', 'arvore-pontos', `${pontos} ${pontos === 1 ? 'ponto disponível' : 'pontos disponíveis'}`);
    contador.setAttribute('aria-live', 'polite');
    titulo.append(elemento('h1', '', 'Árvore de habilidades'), contador, this.botao('fechar', 'Fechar', this.ui.close));

    const caminhosNav = elemento('nav', 'arvore-caminhos');
    caminhosNav.setAttribute('aria-label', 'Caminhos');
    for (const id of idsCaminhos) {
      caminhosNav.append(this.botao(id, caminhos[id].nome, () => {
        this.caminho = id;
        this.trocarAba(this.aba);
      }, id === this.caminho));
    }

    const corpo = elemento('div', 'arvore-corpo');
    const mapa = elemento('section', 'arvore-metal arvore-mapa');
    mapa.setAttribute('aria-label', 'Constelação de habilidades');
    const barra = elemento('div', 'arvore-barra');
    barra.append(elemento('h2', '', this.caminho === principal && base >= marcos.evolucao ? dados.evolucao : dados.nome));
    const filtros = elemento('nav', 'arvore-filtros');
    filtros.setAttribute('aria-label', 'Tipos de habilidades');
    abas.forEach(([aba, nome]) => filtros.append(this.botao(aba, nome, () => this.trocarAba(aba), aba === this.aba)));
    barra.append(filtros);

    const lista = this.lista(principal);
    const selecionada = lista.find(skill => skill.id === this.selecao) ?? lista[0];
    this.selecao = selecionada?.id;
    mapa.append(barra, this.constelacao(lista, progresso), this.legenda());

    const detalhe = elemento('aside', 'arvore-metal arvore-detalhe');
    detalhe.setAttribute('aria-label', 'Detalhes da habilidade');
    if (selecionada) this.detalhe(detalhe, selecionada, progresso);
    else detalhe.append(elemento('h2', '', 'Sem habilidades disponíveis'));

    const rodape = elemento('footer', 'arvore-rodape');
    if (!principal) {
      rodape.append(this.botao('escolher', `Escolher ${dados.nome}`, () => this.mudar(() => {
        this.host.progress().arvore = novaArvore(this.caminho);
      }), true));
    } else {
      rodape.append(elemento('span', '', `${caminhos[principal].nome} · ${ativas}/10 ativas do caminho`));
      rodape.append(this.botao('resetar', this.confirmando ? 'Confirmar reset' : 'Resetar árvore', () => {
        if (this.confirmando) this.mudar(() => this.host.reset());
        else {
          this.confirmando = true;
          this.aviso = 'Devolve os pontos da árvore e permite trocar de caminho.';
          this.draw();
        }
      }));
      if (this.confirmando) rodape.append(this.botao('cancelar', 'Cancelar', () => this.trocarAba(this.aba)));
    }
    if (this.aviso) {
      const aviso = elemento('p', 'arvore-aviso', this.aviso);
      aviso.setAttribute('role', 'status');
      rodape.append(aviso);
    }

    corpo.append(mapa, detalhe);
    const conteudo = elemento('div', 'arvore-conteudo');
    conteudo.append(titulo, caminhosNav, corpo, rodape);
    painel.replaceChildren(conteudo);
    painel.scrollTop = rolagem;
    if (foco) {
      const destino = painel.querySelector<HTMLElement>(`[data-chave="${CSS.escape(foco)}"]`);
      (destino ?? painel.querySelector<HTMLElement>('.arvore-no[aria-pressed="true"]'))?.focus({ preventScroll: true });
    }
  }

  private constelacao(lista: Skill[], progresso: Progress): HTMLElement {
    const campo = elemento('div', 'arvore-campo');
    const posicoes = this.aba === 'ativa' ? pontosAtivas : pontosOutras;
    if (!lista.length) {
      campo.append(elemento('p', 'arvore-vazia', 'Sem habilidades nesta categoria.'));
      return campo;
    }
    // As linhas mostram os ramos visuais. Os requisitos de compra vêm de SkillTree.
    const conexoes = this.aba === 'ativa' ? ligacoesAtivas : lista.slice(1).map((_, i) => [Math.floor(i / 2), i + 1]);
    for (const [a, b] of conexoes) {
      if (!lista[a] || !lista[b]) continue;
      const [x, y] = posicoes[a];
      const [dx, dy] = posicoes[b];
      const linha = elemento('span', 'arvore-ligacao');
      linha.setAttribute('aria-hidden', 'true');
      if ([lista[a], lista[b]].every(skill => progresso.arvore.aprendidas.includes(skill.id))) linha.classList.add('acesa');
      // A linha diagonal ocupa o retângulo entre seus dois nós, inclusive ao redimensionar.
      linha.style.left = Math.min(x, dx) + '%';
      linha.style.top = Math.min(y, dy) + '%';
      linha.style.width = Math.abs(dx - x) + '%';
      linha.style.height = Math.abs(dy - y) + '%';
      if ((dx - x) * (dy - y) < 0) linha.classList.add('invertida');
      campo.append(linha);
    }
    lista.forEach((skill, i) => {
      const estado = this.estado(skill, progresso);
      const [x, y] = posicoes[i];
      const no = this.botao(skill.id, '', () => {
        this.selecao = skill.id;
        this.aviso = '';
        this.draw();
      }, this.selecao === skill.id);
      no.className = 'arvore-no ' + estado;
      no.style.left = x + '%';
      no.style.top = y + '%';
      no.setAttribute('aria-label', `${skill.nome}, ${estados[estado]}`);
      no.append(this.icone(skill), elemento('span', '', skill.nome));
      campo.append(no);
    });
    return campo;
  }

  private legenda(): HTMLElement {
    const legenda = elemento('div', 'arvore-legenda');
    for (const [id, nome] of Object.entries(estados)) legenda.append(elemento('span', id, nome));
    return legenda;
  }

  private icone(skill: Skill): HTMLImageElement {
    const imagem = elemento('img', 'arvore-icone');
    imagem.src = this.recorte('habilidades', skill.id);
    imagem.alt = '';
    return imagem;
  }

  private detalhe(painel: HTMLElement, skill: Skill, progresso: Progress): void {
    const { arvore, nivel } = progresso;
    const estado = this.estado(skill, progresso);
    const classif = skill.grupo === 'hibrida' ? `${tipos.hibrida} de ${caminhos[skill.origem].nome}` : tipos[skill.grupo];
    painel.append(this.icone(skill), elemento('p', 'arvore-classif', `${classif} · ${estados[estado]}`),
      elemento('h2', '', skill.nome), elemento('p', 'arvore-descricao', descricaoSkill(skill, hibridaDaArvore(arvore)?.id)));
    const acoes = elemento('div', 'arvore-acoes');
    painel.append(acoes);
    if (!arvore.aprendidas.includes(skill.id)) {
      const custo = custoSkill(skill);
      const requisito = bloqueioSkill(arvore, nivel, skill);
      acoes.append(elemento('h3', '', 'Custo e requisitos'),
        elemento('p', '', `${custo} ${custo === 1 ? 'ponto' : 'pontos'}`));
      if (requisito) acoes.append(elemento('p', 'arvore-aviso', requisito));
      const aprender = this.botao('aprender', 'Aprender', () => this.mudar(() => aprenderSkill(arvore, nivel, skill)));
      aprender.disabled = Boolean(requisito);
      acoes.append(aprender);
      return;
    }
    switch (skill.grupo) {
      case 'base':
      case 'evolucao': {
        const atalhos = elemento('div', 'arvore-atalhos');
        acoes.append(elemento('h3', '', 'Equipar nas teclas 1–4'), atalhos);
        arvore.ativas.forEach((id, i) => {
          const botao = this.botao('atalho-' + i, String(i + 1), () => this.mudar(() => {
            equiparAtiva(arvore, id === skill.id ? null : skill.id, i);
          }), id === skill.id);
          botao.setAttribute('aria-label', `${id === skill.id ? 'Retirar da tecla' : 'Equipar na tecla'} ${i + 1}`);
          atalhos.append(botao);
        });
        break;
      }
      case 'passiva': {
        const ativa = arvore.passivas.includes(skill.id);
        acoes.append(elemento('p', '', `${arvore.passivas.length}/${slotsPassivas} passivas ativas`),
          this.botao('passiva', ativa ? 'Desativar' : 'Ativar', () => this.mudar(() =>
            alternarPassiva(arvore, skill.id) ? null : 'Desative uma passiva primeiro.'), ativa));
        break;
      }
      case 'ultimate':
        acoes.append(this.botao('suprema', arvore.ultimate === skill.id ? 'Retirar de R' : 'Equipar em R',
          () => this.mudar(() => { equiparUltimate(arvore, arvore.ultimate === skill.id ? null : skill.id); }), arvore.ultimate === skill.id));
        break;
      case 'hibrida':
        acoes.append(elemento('p', '', skill.efeito ? 'Equipada na tecla H' : 'Modificador permanente da árvore'));
    }
  }

  private mudar(acao: () => string | null | void): void {
    const retorno = this.host.canEdit() ? acao() : 'Espere terminar o combate para mudar a árvore.';
    this.aviso = retorno ?? '';
    if (!retorno) {
      this.confirmando = false;
      this.host.save();
    }
    this.draw();
  }

  private trocarAba(aba: Aba): void {
    this.aba = aba;
    this.selecao = undefined;
    this.confirmando = false;
    this.aviso = '';
    this.draw();
  }
}
