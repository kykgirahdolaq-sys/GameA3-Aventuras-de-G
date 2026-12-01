import Phaser from 'phaser';
import { consumiveis } from '../config/consumiveis';
import { getItem } from '../config/items';
import type { GameScene } from '../scenes/GameScene';
import { obterSkill } from '../config/skillTree';
import { hibridaDaArvore, tecnica } from '../systems/SkillTree';
import { descricaoSkill } from './descricaoSkill';
import { resumo } from '../systems/stats';

const largura = 480;
const altura = 270;
const topoBarra = 221;
export const porcentagemInferiorHud = (altura - topoBarra) * 100 / altura;
const escalaMapa = 0.72;
const centros = [234, 262, 290, 318, 346, 374];
const teclas = ['1', '2', '3', '4', 'R', 'K'];
const mapaX = largura - 43 * escalaMapa;
const mapaY = 40 * escalaMapa;
const raio = 32 * escalaMapa;
const pocaoX = 452;
const pocaoBaseY = 240;
const pocaoPasso = 23;
const pocaoLargura = 20;
const formatoOuro = new Intl.NumberFormat('pt-BR');

/** Desenha a HUD na resolução da tela; as áreas de clique continuam nas coordenadas do Phaser. */
export class InterfaceHeroi {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly radar: Phaser.Textures.Frame;
  private readonly metal: Phaser.Textures.Frame;
  private readonly retrato: Phaser.Textures.Frame;
  private readonly encaixe: Phaser.Textures.Frame;
  private readonly moedas: Phaser.Textures.Frame;
  private readonly aro: Phaser.Textures.Frame;
  private readonly recursos: Phaser.Textures.Frame[];
  private readonly icones: (Phaser.Textures.Frame | null)[] = [];
  private emFoco?: number;
  private mochilaAberta = false;

  constructor(scene: Phaser.Scene, private readonly mundo: GameScene,
    mochila: () => void, mapa: () => void, arvore: () => void, private readonly bloqueada: () => boolean) {
    this.radar = scene.textures.getFrame('radar-' + mundo.progress.mapa);
    this.metal = scene.textures.getFrame('interface', 'painel-metal');
    this.retrato = scene.textures.getFrame('interface', 'retrato-hud');
    this.encaixe = scene.textures.getFrame('interface', 'slot-pocao');
    this.moedas = scene.textures.getFrame('interface', 'moedas-hud');
    this.aro = scene.textures.getFrame('interface', 'aro');
    this.recursos = [0, 1].map(i => scene.textures.getFrame('interface', 'recurso-' + i));

    const camada = document.createElement('div');
    camada.className = 'hud-heroi';
    camada.setAttribute('aria-hidden', 'true');
    camada.append(this.canvas);
    scene.game.canvas.parentElement!.append(camada);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => camada.remove());

    const acao = (x: number, y: number, w: number, h: number, usar: () => void) =>
      scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true })
        .on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.leftButtonDown() && !bloqueada()) usar(); });
    acao(103, 241, 25, 34, mochila);
    centros.forEach((x, i) => {
      const zona = acao(x, 238, 26, 27, () => {
        if (i === 5) arvore();
        else if (this.icones[i]) {
          if (i < 4) mundo.useAbility(i);
          else mundo.useClassAbility('ultimate');
        }
      });
      zona.on('pointerover', () => { this.emFoco = i; });
      zona.on('pointerout', () => { this.emFoco = undefined; });
    });
    acao(mapaX, 32, 60, 64, mapa);
    for (let i = 0; i < consumiveis.atalhos; i++) {
      scene.add.zone(pocaoX + pocaoLargura / 2, pocaoBaseY - i * pocaoPasso + 10, pocaoLargura, 20)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          if (bloqueada() || !mundo.consumables.atalho(i)) return;
          if (pointer.rightButtonDown()) mundo.consumables.atribuirAtalho(i, null);
          else if (pointer.leftButtonDown()) mundo.consumables.usarAtalho(i);
        });
    }
    this.atualizarHabilidades();
  }

  mostrarMochila(aberta: boolean): void {
    this.mochilaAberta = aberta;
  }

  atualizarHabilidades(): void {
    const { ativas, ultimate, passivas } = this.mundo.progress.arvore;
    for (const [i, id] of [...ativas, ultimate, passivas[0]].entries()) {
      this.icones[i] = id ? this.mundo.textures.getFrame('habilidades', id) : null;
    }
  }

  private imagem(frame: Phaser.Textures.Frame, x: number, y: number, w: number, h: number, fracao = 1): void {
    if (fracao <= 0) return;
    this.ctx.drawImage(frame.source.image as HTMLImageElement, frame.cutX, frame.cutY,
      frame.cutWidth * fracao, frame.cutHeight, x, y, w * fracao, h);
  }

  private painel(x: number, y: number, w: number, h: number): void {
    const ctx = this.ctx;
    const frame = this.metal;
    const fonte = frame.source.image as HTMLImageElement;
    const sx = [0, 34, frame.cutWidth - 30, frame.cutWidth];
    const sy = [0, 65, frame.cutHeight - 27, frame.cutHeight];
    const dx = [x, x + 5, x + w - 5, x + w];
    const dy = [y, y + 7, y + h - 4, y + h];
    ctx.fillStyle = '#181416';
    ctx.fillRect(x + 2, y + 5, w - 4, h - 7);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        if (i === 1 && j === 1) continue;
        ctx.drawImage(fonte, frame.cutX + sx[i], frame.cutY + sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j],
          dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
      }
    }
  }

  private losango(x: number, y: number, raio: number, cor: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.moveTo(x, y - raio);
    ctx.lineTo(x + raio, y);
    ctx.lineTo(x, y + raio);
    ctx.lineTo(x - raio, y);
    ctx.fill();
  }

  private texto(texto: string, x: number, y: number, tamanho: number, maximo: number, cor = '#fff0cd'): void {
    const ctx = this.ctx;
    ctx.font = `${tamanho}px Grenze, Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#170f0b';
    ctx.lineWidth = Math.min(1, tamanho * .12);
    ctx.lineJoin = 'round';
    ctx.strokeText(texto, x, y, maximo);
    ctx.fillStyle = cor;
    ctx.fillText(texto, x, y, maximo);
  }

  private desenharRecarga(x: number, y: number, restante: number, fracao: number): void {
    const ctx = this.ctx;
    const inicio = -Math.PI / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, 20, 21);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 10.5);
    ctx.arc(x + 10, y + 10.5, 16, inicio, inicio + Math.PI * 2 * fracao);
    ctx.closePath();
    ctx.fillStyle = 'rgba(12, 9, 15, 0.8)';
    ctx.fill();

    const texto = `${Math.ceil(restante / 1000)}s`;
    ctx.font = '10px Grenze, Georgia, serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#100a0d';
    ctx.strokeText(texto, x + 19, y + 21, 19);
    ctx.fillStyle = '#ffe3a1';
    ctx.fillText(texto, x + 19, y + 21, 19);
    ctx.restore();
  }

  atualizar(): void {
    const canvas = this.canvas;
    canvas.hidden = this.bloqueada() && !this.mochilaAberta;
    if (canvas.hidden) return;
    const jogo = this.mundo.game.canvas;
    const tamanho = jogo.getBoundingClientRect();
    const densidade = window.devicePixelRatio || 1;
    const pixelsX = Math.max(1, Math.round(tamanho.width * densidade));
    const pixelsY = Math.max(1, Math.round(tamanho.height * densidade));
    if (canvas.width !== pixelsX) canvas.width = pixelsX;
    if (canvas.height !== pixelsY) canvas.height = pixelsY;
    const ctx = this.ctx;
    ctx.setTransform(pixelsX / largura, 0, 0, pixelsY / altura, 0, 0);
    ctx.clearRect(0, 0, largura, altura);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const progresso = this.mundo.progress;
    const stats = resumo(progresso);
    const maximos = [stats.vidaMax, stats.manaMax];
    this.painel(84, topoBarra, 128, 44);
    this.painel(215, topoBarra, 181, 44);
    this.imagem(this.retrato, 91, 228, 24, 32);
    for (const [i, valor] of [progresso.vida, progresso.mana].entries()) {
      const y = i === 0 ? 236 : 249;
      const fracao = Phaser.Math.Clamp(valor / maximos[i], 0, 1);
      ctx.fillStyle = '#100e13';
      ctx.fillRect(120, y - 4, 85, 8);
      this.imagem(this.recursos[i], 120, y - 4, 85, 8, fracao);
      ctx.strokeStyle = '#806648';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(120, y - 4, 85, 8);
      this.texto(valor + '/' + maximos[i], 162.5, y, 9, 80);
    }

    const { ativas, ultimate } = progresso.arvore;
    for (const [i, centro] of centros.entries()) {
      const icone = this.icones[i];
      const x = centro - 12;
      const y = 227;
      this.imagem(this.encaixe, x, y, 24, 25);
      if (!icone) continue;
      this.imagem(icone, x + 2, y + 2, 20, 21);
      const skill = tecnica(i === 4 ? ultimate : ativas[i]);
      if (skill) {
        const { restante, fracao } = this.mundo.classCombat.recarga(skill);
        if (restante > 0) this.desenharRecarga(x + 2, y + 2, restante, fracao);
      }
      this.losango(x + 22, y + 2, 1.5, '#f8dc97');
      if (i < 5) this.texto(teclas[i], centro, 258, 7, 10);
    }

    if (!this.mochilaAberta) {
      const ouro = formatoOuro.format(progresso.ouro);
      ctx.font = '9px Grenze, Georgia, serif';
      const caixa = Math.min(70, Math.max(35, ctx.measureText(ouro).width + 20));
      ctx.fillStyle = '#1b1518';
      ctx.fillRect(87, 207, caixa, 12);
      ctx.strokeStyle = '#806648';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(87, 207, caixa, 12);
      this.imagem(this.moedas, 90, 210, 9, 6.4);
      this.texto(ouro, 100 + (caixa - 15) / 2, 213, 9, caixa - 17);

      const foco = this.emFoco;
      if (foco !== undefined && !this.bloqueada()) {
        const { arvore } = progresso;
        const skill = obterSkill([...arvore.ativas, arvore.ultimate, arvore.passivas[0]][foco]);
        if (skill) this.desenharDescricao(centros[foco], skill.nome, descricaoSkill(skill, hibridaDaArvore(arvore)?.id));
        else if (foco === 5) this.desenharDescricao(centros[foco], 'Árvore de habilidades · K', '');
      }
    }
    this.desenharPocoes();
    this.desenharMapa();
  }

  private desenharDescricao(centro: number, nome: string, descricao: string): void {
    const ctx = this.ctx;
    ctx.font = '9px Grenze, Georgia, serif';
    const larguraMaxima = 172;
    const linhas = descricao ? descricao.split('\n').flatMap(texto => {
      const linhasDoParagrafo: string[] = [];
      let linha = '';
      for (const palavra of texto.split(' ')) {
        const seguinte = linha ? linha + ' ' + palavra : palavra;
        if (linha && ctx.measureText(seguinte).width > larguraMaxima - 14) {
          linhasDoParagrafo.push(linha);
          linha = palavra;
        } else linha = seguinte;
      }
      linhasDoParagrafo.push(linha);
      return linhasDoParagrafo;
    }) : [];
    const w = Math.min(larguraMaxima, Math.ceil(Math.max(...[nome, ...linhas].map(texto => ctx.measureText(texto).width))) + 18);
    const h = 18 + linhas.length * 11;
    const x = Phaser.Math.Clamp(centro - w / 2, 4, largura - w - 4);
    const y = 218 - h;
    ctx.fillStyle = '#1b1518';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#a48655';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(x, y, w, h);
    this.texto(nome, x + w / 2, y + 9, 10, w - 12, '#ffe3a1');
    for (const [i, linha] of linhas.entries()) {
      this.texto(linha, x + w / 2, y + 20 + i * 11, 9, w - 12);
    }
  }

  private desenharPocoes(): void {
    const ctx = this.ctx;
    const { consumables, textures, time } = this.mundo;
    const topo = pocaoBaseY - (consumiveis.atalhos - 1) * pocaoPasso;
    const recarga = consumables.recargaRestante() / consumiveis.recargaMs;
    const envenenado = consumables.envenenado;
    this.painel(433, topo - 17, 43, pocaoBaseY - topo + 42);
    this.texto('Poções', 454.5, topo - 8, 8, 31);
    if (envenenado && Math.floor(time.now / 400) % 2 === 0) {
      this.texto('Envenenado', 452, topo - 22, 8, 49, '#8fd06a');
    }
    for (let i = 0; i < consumiveis.atalhos; i++) {
      const y = pocaoBaseY - i * pocaoPasso;
      this.imagem(this.encaixe, pocaoX, y, pocaoLargura, 20);
      this.texto(`F${i + 1}`, 443, y + 10, 7.5, 12, '#e8c994');
      const item = getItem(consumables.atalho(i) ?? '');
      if (!item) continue;
      const quantidade = consumables.quantidade(i);
      const frame = textures.get('interface').has(item.id) ? textures.getFrame('interface', item.id) :
        textures.getFrame('items', item.icone);
      ctx.globalAlpha = quantidade > 0 ? 1 : .4;
      this.imagem(frame, pocaoX + 3, y + 3, 14, 14);
      ctx.globalAlpha = 1;
      if (recarga > 0) {
        ctx.fillStyle = '#120c0bb8';
        ctx.fillRect(pocaoX + 1, y + 19 - 18 * recarga, pocaoLargura - 2, 18 * recarga);
      }
      if (envenenado && item.consumivel?.efeito === 'antidoto') {
        ctx.strokeStyle = '#8fd06a';
        ctx.lineWidth = .7;
        ctx.strokeRect(pocaoX + .5, y + .5, pocaoLargura - 1, 19);
      }
      this.texto(String(quantidade), pocaoX + 16, y + 15.5, 7, 7, quantidade > 0 ? '#fff0cd' : '#ff9c88');
    }
  }

  private desenharMapa(): void {
    const ctx = this.ctx;
    const { width, height, markers } = this.mundo.minimap;
    const heroi = this.mundo.position;
    const escala = raio / 11;
    const x = mapaX - (heroi.x + 0.5) * escala;
    const y = mapaY - (heroi.y + 0.5) * escala;

    ctx.save();
    ctx.beginPath();
    ctx.arc(mapaX, mapaY, raio, 0, 2 * Math.PI);
    ctx.clip();
    ctx.fillStyle = '#17171b';
    ctx.fillRect(mapaX - raio, mapaY - raio, 2 * raio, 2 * raio);
    ctx.imageSmoothingEnabled = false;
    this.imagem(this.radar, x, y, width * escala, height * escala);
    for (const { tile, color } of markers) {
      const px = x + (tile.x + 0.5) * escala;
      const py = y + (tile.y + 0.5) * escala;
      ctx.beginPath();
      if (color === 0xfaf8e0) {
        ctx.fillStyle = '#f8df97';
        ctx.moveTo(px, py - 3 * escalaMapa);
        ctx.lineTo(px - 2 * escalaMapa, py + 2 * escalaMapa);
        ctx.lineTo(px + 2 * escalaMapa, py + 2 * escalaMapa);
      } else {
        ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
        ctx.arc(px, py, 1.3 * escalaMapa, 0, 2 * Math.PI);
      }
      ctx.fill();
    }
    ctx.restore();

    this.imagem(this.aro, mapaX - 40 * escalaMapa, 0, 80 * escalaMapa, 80 * escalaMapa);
    ctx.fillStyle = '#171418';
    ctx.fillRect(mapaX - 3.5, 0, 7, 7);
    this.texto('N', mapaX, 3.5, 6, 6);
    ctx.fillRect(mapaX + 23, 46, 7, 7);
    this.texto('M', mapaX + 26.5, 49.5, 6, 6);

    const tituloY = 63;
    this.texto(this.mundo.location, mapaX, tituloY, 10, 61);
    const linha = ctx.createLinearGradient(mapaX - 29, 0, mapaX + 29, 0);
    linha.addColorStop(0, '#645653');
    linha.addColorStop(0.5, '#bd9c70');
    linha.addColorStop(1, '#645653');
    ctx.fillStyle = linha;
    ctx.fillRect(mapaX - 29, 69, 58, 0.8);
    this.losango(mapaX - 29, 69.4, 1.5, '#9c805d');
    this.losango(mapaX, 69.4, 1, '#bda17d');
    this.losango(mapaX + 29, 69.4, 1.5, '#9c805d');
  }
}
