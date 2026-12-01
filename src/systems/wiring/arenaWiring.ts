import type Phaser from 'phaser';
import type { GameScene } from '../../scenes/GameScene';
import { arenaPorMapa } from '../../config/arenas';
import { items } from '../../config/items';
import { ArenaExitPortal } from '../../ui/ArenaExitPortal';
import { tileSize } from '../../config/movimento';
import { aplicarRecompensa, ArenaRun } from '../ArenaRun';
import { dentroDe, tilesDe } from '../arenaLayout';
import { BossEncounter, type BossHud } from '../BossEncounter';
import { BossCinematics } from '../../ui/BossCinematics';
import type { BossStatusGeral } from '../SceneGetters';
import { chefePorEspecie } from '../../config/chefes';
import type { Monster } from '../../entities/Monster';
import { storeProgress, type Tile } from '../progress';
import { manaMax, vidaMax } from '../stats';
import { MorteEmEspera, registrarMorte } from '../DeathPenalty';
import { getGameEventBus } from '../GameEventBus';
import { ganchoDoHeroi } from '../devHeroi';
import { deixarCorpo, lerCorpos } from '../ChefeCorpo';

const hero = 'player';

/** Liga a `ArenaRun` à cena: passagem bloqueada, chefe, recompensa e portal de volta. Fora de arena não faz nada. */
export class ArenaWiring {
  run?: ArenaRun;
  private paredeFogo?: Phaser.GameObjects.Sprite;
  private readonly bloqueios: { id: string; sprite: Phaser.GameObjects.Sprite }[] = [];
  private tileDoChefe?: Tile;
  private chefe?: Monster;
  encounter?: BossEncounter;
  /** Último status publicado pelo BossEncounter; a `BossBar` (no UIScene) o lê pelo `bossStatus` da cena. */
  statusGeral?: BossStatusGeral;
  /** A cena fechou (morte, menu, troca): o que ainda estava pendente não pode mais dar vitória, itens ou portal. */
  private encerrada = false;

  constructor(private readonly scene: GameScene) {
    scene.events.once('shutdown', () => { this.encerrada = true; });
    // Só para o smoke: a cena do jogo (e o menu) já existe.
    Object.assign(window, { __jogoPronto: true });
    // Só para o smoke: cada início de cena publica o mapa atual (o smoke espera por isso, não por sleep).
    if (scene.state.devMode) {
      /** Áudio em curso (roteiro 2.4c): música da cena, loop do Varkhaz, faixa do Velak, cues de chefe tocados e escala do chefe. */
      Object.assign(window, { __devAudio: () => ({
        musica: (this.scene.music as unknown as { estado?: unknown } | undefined)?.estado,
        varkhaz: this.scene.world.varkhazMusic?.estado,
        velakFaixa: this.scene.world.velakMusic?.faixa,
        cues: [...(this.scene as unknown as { combatAudio: { tocados: string[] } }).combatAudio.tocados],
        escalaChefe: this.chefe ? { x: this.chefe.sprite.scaleX, y: this.chefe.sprite.scaleY } : undefined
      }) });
      delete (window as unknown as { __devArena?: unknown }).__devArena; // gancho velho de outra cena não vale mais
      const heroi = ganchoDoHeroi(scene, scene.world.player, scene.gridEngine);
      Object.assign(window, { __devMapa: scene.progress.mapa, __devJogo: {
        /** Leitura do herói quadro a quadro (smoke do andar). */
        heroi,
        /** Teleporta o herói para o portal da praça (sem trocar de cena à força: o `update` faz a viagem). */
        portalDaPraca: (ordem: number) => {
          const portal = scene.world.portals.find(item => item.ordem === ordem);
          if (portal) scene.gridEngine.setPosition(hero, portal.tile);
          return !!portal;
        }
      } });
    }
    const arena = arenaPorMapa(scene.progress.mapa);
    if (!arena) return;
    const layout = scene.world.arenaLayout;
    const comuns = [...scene.world.monsters.values()].filter(monster => !scene.isBoss(monster)).length;
    this.montarEncontro(!layout);
    this.ganchoDev();
    this.run = new ArenaRun({
      abrirPassagem: () => this.abrirPassagem(),
      iniciarChefe: () => {
        scene.say('O chefe desperta!');
        const { chefe } = this;
        if (!chefe || !this.encounter) { this.run?.chefeEntrou(); return; }
        void this.encounter.entrar(chefe.sprite, chefe.vida, chefe.stats.health).then(() => this.run?.chefeEntrou());
      },
      mostrarPortalDeVolta: () => this.portalDeVolta(),
      darRecompensa: () => {
        const resultado = aplicarRecompensa(scene.progress, arena);
        for (const mensagem of resultado.mensagens) scene.say(mensagem);
        const base = layout?.saida ?? this.tileDoChefe ?? scene.position;
        resultado.itensNoChao.forEach((id, i) => {
          const lado = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -2, y: 0 }][i % 4];
          scene.sceneDrops.drop(items[id], { x: base.x + lado.x, y: base.y + lado.y });
        });
        if (resultado.primeiraVez) scene.say(`${arena.nome} vencida! A próxima arena foi aberta na praça.`);
        scene.save();
      },
      voltarParaVila: () => voltarParaVila(scene),
      transicao: () => this.encerrada || scene.state.transitioning
    }, {
      monstros: comuns,
      naSalaDoChefe: layout ? tile => dentroDe(layout.salaChefe, tile) : undefined,
      faseInicial: layout ? 'monstros' : 'luta'
    });
    if (layout) this.bloquearPassagem();
    this.run.iniciar();
    const exigida = this.armaEmFalta();
    if (exigida) scene.time.delayedCall(0, () => {
      if (this.encerrada) return;
      scene.say(`${items[exigida].nome} deve estar equipada para enfrentar este chefe.`);
      scene.progress.vida = 0;
      heroiCaiu(scene);
    });
  }

  /** O chefe só luta depois da passagem aberta e do herói na sala (sem camada `arena`: sempre solto). */
  get lutaLiberada(): boolean { return !this.run || this.run.lutaLiberada || this.run.fase === 'vitoria'; }

  armaEmFalta(): string | undefined {
    const exigida = this.scene.state.devMode ? undefined : arenaPorMapa(this.scene.progress.mapa)?.exige;
    return exigida && this.scene.progress.equipamento.arma !== exigida ? exigida : undefined;
  }

  monstroMorreu(): void { this.run?.monstroMorreu(); }

  /** Chefe invulnerável durante a entrada em cena. */
  get chefeInvulneravel(): boolean { return !!this.encounter?.invulneravel && !this.encounter.morreu; }

  /** Morte do chefe: saída (efeito), apagar o sprite e só então a vitória da arena, uma única vez. */
  chefeMorreu(tile: Tile, sprite: Phaser.GameObjects.Sprite): void {
    this.tileDoChefe = tile;
    if (!this.encounter) { this.apagarChefe(sprite); return; }
    void this.encounter.morrer(sprite, tile);
  }

  /** Quem pensa pela IA comum: monstro comum sempre; chefe de cérebro básico só com a luta liberada. */
  podeAgir(monster: Monster): boolean {
    if (!this.scene.isBoss(monster)) return true;
    return chefePorEspecie(monster.species)?.cerebro === 'basico' && this.lutaLiberada && !this.encounter?.invulneravel;
  }

  /** Dano e velocidade da fase atual do chefe (1 fora de chefe). */
  multiplicadores(monster: Monster): { dano: number; velocidade: number } {
    if (!this.encounter || monster !== this.chefe) return { dano: 1, velocidade: 1 };
    return {
      dano: this.encounter.danoMult(monster.vida, monster.stats.health),
      velocidade: this.encounter.velocidadeMult(monster.vida, monster.stats.health)
    };
  }

  /** A cada quadro: roda os cérebros de Varkhaz e Velak e publica o status na barra. */
  atualizar(now: number): void {
    if (!this.lutaLiberada || this.chefeInvulneravel) return;
    const { world } = this.scene;
    world.dragonFight?.update(now);
    world.velakFight?.update(now);
    const { chefe } = this;
    if (chefe && this.encounter && this.scene.world.monsters.has(chefe.id)) {
      this.encounter.publicar(chefe.vida, chefe.stats.health);
    }
  }

  private montarEncontro(semCamada: boolean): void {
    const { scene } = this;
    this.chefe = [...scene.world.monsters.values()].find(monster => scene.isBoss(monster));
    const cfg = this.chefe && chefePorEspecie(this.chefe.species);
    if (!cfg) return;
    const { world } = scene;
    const hud: BossHud = {
      mostrar: status => { this.statusGeral = status; },
      atualizar: status => { this.statusGeral = status; },
      esconder: () => { this.statusGeral = undefined; }
    };
    this.encounter = new BossEncounter(cfg, {
      esperar: ms => new Promise(resolve => scene.time.delayedCall(ms, () => resolve())),
      chefeMorreu: (_tile, alvo) => this.apagarChefe(alvo as Phaser.GameObjects.Sprite),
      transicao: () => this.encerrada || scene.state.transitioning
    }, {
      fx: new BossCinematics(scene, cue => scene.sceneAudio.playCombat(cue)),
      hud,
      leitura: () => {
        const luta = world.velakFight;
        if (luta?.active) return { life: luta.displayLife, total: luta.phaseTotal, phase: luta.phase };
        const dragao = world.dragonFight;
        return dragao?.active && world.dragon ? { life: world.dragon.vida, total: world.dragon.stats.health, phase: dragao.phase } : undefined;
      }
    }, semCamada);
  }

  private apagarChefe(sprite: Phaser.GameObjects.Sprite): void {
    const { scene } = this;
    if (sprite?.active && this.chefe && deixarCorpo(sprite, this.chefe.species)) {
      // O corpo do chefe fica no chão até sair da arena (Varkhaz, Grakkar).
    } else if (sprite?.active) {
      scene.tweens.add({ targets: sprite, alpha: 0, delay: 630, duration: 350, onComplete: () => sprite.destroy() });
    }
    this.run?.chefeMorreu();
  }

  heroiEntrou(tile: Tile): void {
    this.run?.heroiEntrou(tile);
    this.scene.sceneAudio.heroiMudouDeLugar();
  }

  /** Atalho F8: abre a passagem e põe o herói na sala do chefe. */
  irParaSalaDoChefe(): string {
    const layout = this.scene.world.arenaLayout;
    if (!this.run || !layout) return 'Esta região não tem sala de chefe.';
    this.run.forcarPassagem();
    const { salaChefe } = layout;
    // Perto do chefe (4 tiles abaixo, dentro da sala) para ele aparecer na tela de 480x270.
    const tile = { x: Math.min(Math.max(layout.chefe.x, salaChefe.x0), salaChefe.x1), y: Math.min(layout.chefe.y + 4, salaChefe.y1) };
    this.scene.gridEngine.stopMovement(hero);
    this.scene.gridEngine.setPosition(hero, tile);
    return 'Você está na sala do chefe.';
  }

  private bloquearPassagem(): void {
    const { scene } = this;
    const layout = scene.world.arenaLayout!;
    const { x0, x1, y1 } = layout.passagem;
    if (!scene.anims.exists('parede-fogo-acesa')) {
      scene.anims.create({
        key: 'parede-fogo-acesa', frames: scene.anims.generateFrameNumbers('parede-fogo'),
        frameRate: 10, repeat: -1
      });
    }
    this.paredeFogo = scene.add.sprite((x0 + x1 + 1) * tileSize / 2, (y1 + 1) * tileSize, 'parede-fogo')
      .setOrigin(0.5, 1).setDisplaySize((x1 - x0 + 1) * tileSize + 12, 78)
      .setDepth((y1 + 1) * tileSize).play('parede-fogo-acesa');
    for (const tile of tilesDe(layout.passagem)) {
      if (scene.gridEngine.isTileBlocked(tile)) continue;
      const id = `passagem-${tile.x}-${tile.y}`;
      const sprite = scene.add.sprite(tile.x * tileSize, tile.y * tileSize, '__DEFAULT').setVisible(false);
      scene.gridEngine.addCharacter({ id, sprite, startPosition: tile });
      this.bloqueios.push({ id, sprite });
    }
  }

  /** Atalho F8: derrota o chefe agora (dispara a saída animada, a recompensa e o portal de volta). */
  matarChefe(): string {
    const { chefe, scene } = this;
    if (!scene.state.devMode) return 'Só no modo dev.';
    if (!chefe || !scene.world.monsters.has(chefe.id)) return 'Não há chefe vivo aqui.';
    if (this.chefeInvulneravel) return 'O chefe ainda está entrando em cena.';
    scene.sceneCombat.damageMonster(chefe, chefe.vida);
    return 'O chefe caiu.';
  }

  /** Atalho F8 para o smoke: sala do chefe, matar o chefe e ir ao portal de volta. Só no modo dev. */
  private ganchoDev(): void {
    if (!this.scene.state.devMode) return;
    Object.assign(window, { __devArena: {
      mapa: this.scene.progress.mapa,
      salaDoChefe: () => this.irParaSalaDoChefe(), matarChefe: () => this.matarChefe(),
      estado: () => ({ sprite: this.spriteDoChefe(), fase: this.run?.fase, chefeVivo: !!this.chefe && this.scene.world.monsters.has(this.chefe.id), invulneravel: this.chefeInvulneravel, vencidas: [...this.scene.progress.arenasVencidas] }),
      corpos: () => lerCorpos(this.scene),
      monstrosVivos: () => this.comuns().length,
      matarMonstros: () => this.matarMonstros(),
      passagemAberta: () => this.bloqueios.length === 0,
      paredeFogoVisivel: () => !!this.paredeFogo?.active,
      fase: () => this.run?.fase,
      matarHeroi: () => this.matarHeroi(),
      moverHeroiPara: (x: number, y: number) => { this.scene.gridEngine.setPosition(hero, { x, y }); },
      andarPara: (x: number, y: number) => { this.scene.gridEngine.moveTo(hero, { x, y }); },
      posicaoHeroi: () => ({ ...this.scene.gridEngine.getPosition(hero) }),
      layout: () => this.scene.world.arenaLayout,
      cameraSegueHeroi: () => (this.scene.cameras.main as unknown as { _follow?: unknown })._follow === this.scene.world.player,
      irAoPortal: () => { const s = this.scene.world.arenaLayout?.saida; if (s) this.scene.gridEngine.setPosition(hero, s); }
    } });
  }

  private comuns(): Monster[] {
    return [...this.scene.world.monsters.values()].filter(monster => !this.scene.isBoss(monster));
  }

  /** Atalho dev: mata os monstros comuns pelo caminho normal (dispara `monstroMorreu`). */
  private matarMonstros(): number {
    const { scene } = this;
    if (!scene.state.devMode) return 0;
    const lista = this.comuns();
    for (const monster of lista) scene.sceneCombat.damageMonster(monster, monster.vida);
    return lista.length;
  }

  /** Atalho dev: zera a vida ignorando a imortalidade e segue o caminho real de morte (`heroiCaiu`). */
  private matarHeroi(): void {
    const { scene } = this;
    if (!scene.state.devMode) return;
    scene.state.progress.vida = 0;
    heroiCaiu(scene);
  }

  /** Só para o smoke: textura, visibilidade e se o sprite do chefe cai dentro da câmera. */
  private spriteDoChefe(): { textura: string; visivel: boolean; alpha: number; naTela: boolean; fracao: number; x: number; y: number; vista: number[]; escala: number } | null {
    const sprite = this.chefe?.sprite;
    if (!sprite || !sprite.active) return null;
    const vista = this.scene.cameras.main.worldView;
    const caixa = sprite.getBounds();
    const w = Math.max(0, Math.min(caixa.right, vista.right) - Math.max(caixa.x, vista.x));
    const h = Math.max(0, Math.min(caixa.bottom, vista.bottom) - Math.max(caixa.y, vista.y));
    const fracao = caixa.width * caixa.height > 0 ? (w * h) / (caixa.width * caixa.height) : 0;
    return { fracao, textura: sprite.texture.key, visivel: sprite.visible, alpha: sprite.alpha, naTela: caixa.right > vista.x && caixa.x < vista.right && caixa.bottom > vista.y && caixa.y < vista.bottom, x: sprite.x, y: sprite.y, vista: [vista.x, vista.y, vista.width, vista.height], escala: sprite.scaleX };
  }

  private abrirPassagem(): void {
    this.paredeFogo?.destroy();
    this.paredeFogo = undefined;
    for (const { id, sprite } of this.bloqueios.splice(0)) {
      this.scene.gridEngine.removeCharacter(id);
      sprite.destroy();
    }
    this.scene.say('A passagem para a sala do chefe se abriu.');
  }

  private portalDeVolta(): void {
    const { scene } = this;
    const tile = scene.world.arenaLayout?.saida ?? this.tileDoChefe ?? scene.position;
    scene.world.portals.push({ tile, destination: 'cidade' });
    ArenaExitPortal.show(scene, tile.x * tileSize + 16, tile.y * tileSize + 16);
  }
}

export const montarArena = (scene: GameScene): ArenaWiring => new ArenaWiring(scene);

/** Volta à Vila de Adriel com a vida cheia (a penalidade da morte já foi aplicada em `heroiCaiu`). */
export function voltarParaVila(scene: GameScene): void {
  const progress = scene.state.progress;
  progress.vida = vidaMax(progress);
  progress.mana = manaMax(progress);
  progress.mapa = 'cidade';
  progress.posicao = null;
  if (!scene.state.devMode) storeProgress(progress);
  scene.changeScene(progress, ['Você acordou na Vila de Adriel.']);
}

const mortes = new WeakMap<GameScene, MorteEmEspera>();

/** Herói sem vida: grava a penalidade, mostra o painel e só então volta (arena trata; fora dela, direto à vila). */
export function heroiCaiu(scene: GameScene): void {
  if (mortes.get(scene)?.esperando) return;
  const seguir = () => { if (!scene.arena.run?.heroiCaiu()) voltarParaVila(scene); };
  // Penalidade gravada ANTES de qualquer tela: fechar o jogo agora não repete nem perde.
  const morte = registrarMorte(scene.state.progress, scene.state.devMode);
  if (!morte) { seguir(); return; }
  storeProgress(scene.state.progress);
  const bus = getGameEventBus(scene.game);
  const espera = new MorteEmEspera({
    emitirMorreu: dados => bus.emit('heroi-morreu', dados),
    // `transitioning` deixa o herói parado, invulnerável e sem agir; a volta à vila o religa antes de reiniciar.
    bloquear: ligado => { scene.state.transitioning = ligado; },
    seguir,
    agendar: (ms, fn) => { const t = scene.time.delayedCall(ms, fn); return () => t.remove(false); }
  });
  mortes.set(scene, espera);
  const confirmar = () => espera.confirmar();
  bus.on('morte-confirmada', confirmar);
  const limpar = () => { bus.off('morte-confirmada', confirmar); espera.abandonar(); };
  scene.events.once('shutdown', limpar);
  scene.events.once('destroy', limpar);
  espera.iniciar(morte);
}
