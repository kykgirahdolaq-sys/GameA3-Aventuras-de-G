import type { Bonus, Efeito, Tecnica } from '../config/skillTree';
import { ammunition, type AmmoId } from '../config/ranged';
import type { Monster } from '../entities/Monster';
import type { CombatCue } from './CombatAudio';
import { distanciaAoChefe, tileMaisProximo, type AreaChefe } from './bossFootprint';
import { clearShot } from './lineOfSight';
import type { Progress, Tile } from './progress';
import { bonusDaArvore, hibridaDaArvore } from './SkillTree';
import { vidaMax } from './stats';
import type { ImpactoVisual } from './SkillEffects';

const batalha = 'mago/hibrida/guerreiro';
const descansoMs = 5000;
const escudoMs = 7000;
/** Modo dev: toda técnica (inclusive a ultimate) recarrega em 1 s, para testar sem esperar. */
const recargaDevMs = 1000;

interface EstadoCombate {
  cooldowns: Map<string, { terminaEm: number; duracao: number }>;
  ultimoCombate: number;
  ocultoAte: number;
  forjaAte: number;
  escudoAte: number;
  escudo: number;
}

const estados = new WeakMap<Progress, EstadoCombate>();

export interface ClassCombatHost {
  progress: Progress;
  now(): number;
  /** Modo dev ligado: recarga das técnicas cai para 1 s. */
  devMode?(): boolean;
  canStart(): boolean;
  canImpact(): boolean;
  position(): Tile;
  target(): Monster | undefined;
  monsters(): Iterable<Monster>;
  hasMonster(monster: Monster): boolean;
  tileOf(monster: Monster): Tile;
  areaOf(monster: Monster): AreaChefe;
  boss(monster: Monster): boolean;
  blocked(tile: Tile): boolean;
  damage(): number;
  damageMonster(monster: Monster, damage: number, cue: CombatCue): number;
  start(aim: Tile, impact: (tile: Tile, ammo?: AmmoId) => void, target?: Monster, ammo?: AmmoId): void;
  ammo(): AmmoId | null;
  slow(monster: Monster, ms: number): void;
  visual(evento: ImpactoVisual): void;
  say(text: string): void;
  save(): void;
}

export function efeitoDaTecnica(skill: Tecnica, hibrida?: string): Efeito {
  const { efeito } = skill;
  if (hibrida !== batalha || skill.caminho !== 'mago' || efeito.tipo !== 'magia' || efeito.poder === 0) return efeito;
  return { ...efeito, tipo: 'corpo', poder: efeito.poder * 1.35, alcance: Math.min(efeito.alcance, 1),
    raio: efeito.raio === undefined ? undefined : Math.min(efeito.raio, 1) };
}

export class ClassCombat {
  private readonly estado: EstadoCombate;

  constructor(private readonly host: ClassCombatHost) {
    this.estado = estados.get(host.progress) ?? {
      cooldowns: new Map(), ultimoCombate: -Infinity,
      ocultoAte: 0, forjaAte: 0, escudoAte: 0, escudo: 0
    };
    estados.set(host.progress, this.estado);
  }

  get oculto(): boolean { return this.host.now() < this.estado.ocultoAte; }
  get espadaEmChamas(): boolean { return this.host.now() < this.estado.forjaAte && this.empunhaEspada(); }
  get emCombate(): boolean { return this.host.now() - this.estado.ultimoCombate < descansoMs; }

  registrarCombate(): void { this.estado.ultimoCombate = this.host.now(); }

  limparEfeitos(): void {
    this.estado.ocultoAte = 0;
    this.estado.forjaAte = 0;
    this.estado.escudoAte = 0;
    this.estado.escudo = 0;
  }

  danoBasico(dano: number): number {
    return Math.round(dano * (1 + this.bonus('basico') + this.bonusForja()));
  }

  receber(dano: number): number {
    this.registrarCombate();
    const reduzido = Math.max(1, Math.round(dano * (1 - this.bonus('defesa'))));
    if (this.host.now() >= this.estado.escudoAte || this.estado.escudo <= 0) return reduzido;
    const absorvido = Math.min(reduzido, this.estado.escudo);
    this.estado.escudo -= absorvido;
    if (absorvido === reduzido) this.host.say('O escudo absorveu o golpe.');
    return reduzido - absorvido;
  }

  recarga(skill: Tecnica): { restante: number; fracao: number } {
    const chave = skill.grupo === 'ultimate' ? 'ultimate' : skill.id;
    const recarga = this.estado.cooldowns.get(chave);
    if (!recarga) return { restante: 0, fracao: 0 };
    const restante = Math.max(0, recarga.terminaEm - this.host.now());
    return { restante, fracao: Math.min(1, restante / recarga.duracao) };
  }

  usar(skill: Tecnica): void {
    const { host } = this;
    if (!host.canStart()) return;
    const agora = host.now();
    const chave = skill.grupo === 'ultimate' ? 'ultimate' : skill.id;
    const { restante } = this.recarga(skill);
    if (restante > 0) return host.say(`Recarga de ${Math.ceil(restante / 1000)} s.`);
    const efeito = efeitoDaTecnica(skill, hibridaDaArvore(host.progress.arvore)?.id);
    if (efeito.forja && !this.empunhaEspada()) return host.say('Equipe uma espada para usar a Forja Ígnea.');
    const { alcance, tipo, poder } = efeito;
    const posicao = host.position();
    const alvo = alcance > 0 ? host.target() : undefined;
    const mira = alvo ? this.alvoMaisProximo(posicao, alvo) : posicao;
    if (alcance > 0) {
      if (!alvo || !host.hasMonster(alvo) || this.distancia(posicao, alvo) > alcance) {
        return host.say(`Marque um alvo a até ${alcance} casas.`);
      }
      if (!this.livre(posicao, mira)) return host.say('O caminho até o alvo está bloqueado.');
    }
    const ammo = tipo === 'arco' && poder > 0 ? host.ammo() : null;
    if (tipo === 'arco' && poder > 0 && !ammo) return host.say('Equipe um arco ou besta e selecione a munição com T.');
    if (ammo && !(host.progress.municao[ammo] ?? 0)) return host.say('Sem munição. Use T para trocar.');
    const custo = Math.max(1, Math.ceil(efeito.mana * (1 - this.bonus('mana'))));
    if (host.progress.mana < custo) return host.say('Mana insuficiente.');
    host.progress.mana -= custo;
    const recargaMs = host.devMode?.() ? recargaDevMs : 1000 * efeito.recarga * (1 - this.bonus('recarga'));
    this.estado.cooldowns.set(chave, { terminaEm: agora + recargaMs, duracao: recargaMs });
    if (poder > 0) this.registrarCombate();
    host.start(mira, (tile, usado) => this.impacto(skill, efeito, posicao, tile, alvo, usado), alvo, ammo ?? undefined);
    host.say(skill.nome);
    host.save();
  }

  private impacto(skill: Tecnica, efeito: Efeito, origem: Tile, mira: Tile, alvo?: Monster, ammo?: AmmoId): void {
    const { host } = this;
    if (!host.canImpact()) return;
    const { tipo, poder, alcance, raio = 0 } = efeito;
    if (!ammo) origem = host.position();
    let centro = alcance ? mira : origem;
    if (alvo && !ammo && host.hasMonster(alvo) && this.distancia(origem, alvo) <= alcance) {
      centro = this.alvoMaisProximo(origem, alvo);
    }
    const acertouMira = alvo && host.hasMonster(alvo) && this.distancia(centro, alvo) === 0 &&
      this.distancia(origem, alvo) <= alcance && this.livre(origem, centro);
    const espadaEmChamas = this.espadaEmChamas;
    host.visual({ skill, efeito, origem, centro, espadaEmChamas });
    const temFogo = efeito.forja || (tipo === 'corpo' && espadaEmChamas) || skill.id === 'ladino/hibrida/mago';
    let drenado = 0;
    if (poder > 0) {
      const atingidos = raio > 0 && this.livre(origem, centro)
        ? [...host.monsters()].filter(enemy =>
          this.distancia(centro, enemy) <= raio && this.livre(centro, this.alvoMaisProximo(centro, enemy)))
        : acertouMira ? [alvo] : [];
      const dano = Math.round(host.damage() * poder * (1 + this.bonus(tipo) + (tipo === 'corpo' ? this.bonusForja() : 0)));
      const cue = ammo ? 'impacto-flecha' : temFogo ? 'impacto-fogo' : tipo === 'magia' ? 'impacto-gelo' : 'impacto-fisico';
      for (const enemy of atingidos) {
        const real = host.damageMonster(enemy, Math.max(1, dano) + (ammo ? ammunition[ammo].bonus : 0), cue);
        drenado += real * (efeito.dreno ?? 0);
        if (real > 0 && efeito.lentidao && host.hasMonster(enemy) && !host.boss(enemy)) host.slow(enemy, 1000 * efeito.lentidao);
      }
    }
    this.suporte(efeito, drenado);
    host.save();
  }

  private suporte(efeito: Efeito, dreno: number): void {
    const { progress } = this.host;
    const agora = this.host.now();
    const maximo = vidaMax(progress);
    const cura = Math.round((maximo * (efeito.cura ?? 0) + dreno) * (1 + this.bonus('cura')));
    if (cura > 0) progress.vida = Math.min(maximo, progress.vida + cura);
    if (efeito.escudo) {
      const carga = Math.round(maximo * efeito.escudo * (1 + this.bonus('escudo')));
      // Escudos substituem a carga anterior sem acumular absorção.
      this.estado.escudo = carga;
      this.estado.escudoAte = agora + escudoMs;
    }
    if (efeito.furtividade) this.estado.ocultoAte = agora + 1000 * efeito.furtividade;
    if (efeito.forja) this.estado.forjaAte = agora + 1000 * efeito.forja;
  }

  private bonus(bonus: Bonus): number { return bonusDaArvore(this.host.progress.arvore, bonus); }
  private empunhaEspada(): boolean {
    const arma = this.host.progress.equipamento.arma;
    return Boolean(arma?.startsWith('espada') || arma === 'lamina-runica');
  }
  private bonusForja(): number { return this.espadaEmChamas ? .4 : 0; }
  private livre(de: Tile, ate: Tile): boolean { return clearShot(de, ate, tile => this.host.blocked(tile)); }
  private distancia(tile: Tile, enemy: Monster): number {
    return distanciaAoChefe(tile, this.host.tileOf(enemy), this.host.areaOf(enemy));
  }
  private alvoMaisProximo(tile: Tile, enemy: Monster): Tile {
    return tileMaisProximo(tile, this.host.tileOf(enemy), this.host.areaOf(enemy));
  }
}
