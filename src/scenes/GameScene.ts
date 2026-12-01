import Phaser from 'phaser';
import GridEngine from 'grid-engine';
import { OnlineSession, type OnlinePlayer } from '../systems/online';
import { localHeroSkin } from '../config/weaponArt';
import { Monster } from '../entities/Monster';
import { idleFrame } from '../entities/warrior';
import { getItem, type Slot, type Shop } from '../config/items';
import { showItemIcon, tickItemIcons } from '../systems/SwordAura';
import { newProgress, storeProgress, type Progress, type Tile } from '../systems/progress';

import { type MapId } from '../config/world';
import { ammoIds, ammoLimit, ammunition, isAmmo, type AmmoId } from '../config/ranged';
import { readGraphics, saveSoundMuted } from '../systems/settings';
import { CombatAudio } from '../systems/CombatAudio';
import { chefePorEspecie } from '../config/chefes';
import { movimento, tileSize } from '../config/movimento';
import { WalkAnimator } from '../systems/WalkAnimator';
import { HeroMovement } from '../systems/HeroMovement';
import { InventoryActions } from '../systems/InventoryActions';
import type { ClassCombat } from '../systems/ClassCombat';
import { tecnica, hibridaDaArvore } from '../systems/SkillTree';
import { PlayerCombat } from '../systems/PlayerCombat';
import { EnemyCombat } from '../systems/EnemyCombat';
import { GuestMotion } from '../systems/GuestMotion';
import { getGameEventBus } from '../systems/GameEventBus';
import { WorldSceneSetup } from '../systems/WorldSceneSetup';
import { SceneAudio } from '../systems/SceneAudio';
import { dentroDe } from '../systems/arenaLayout';
import { SceneDev } from '../systems/SceneDev';
import { ArenaGate } from '../systems/ArenaGate';
import { montarPraca, plazaItems } from '../systems/wiring/plazaWiring';
import { heroiCaiu, montarArena, type ArenaWiring } from '../systems/wiring/arenaWiring';
import { SceneVisuals } from '../systems/SceneVisuals';
import { SceneCombat } from '../systems/SceneCombat';
import { SceneTravel } from '../systems/SceneTravel';
import { SceneTarget } from '../systems/SceneTarget';
import { SceneDrops } from '../systems/SceneDrops';
import type { WorldPieces } from '../systems/WorldSceneSetup';
import { RunState, type RunOptions } from '../systems/RunState';
import { createClassCombat, createEnemyCombat, createPlayerCombat, createSceneCombat } from '../systems/wiring/combatWiring';
import { createConsumables } from '../systems/wiring/consumablesWiring';
import { ligarEfeitoNivel } from '../ui/EfeitoNivel';
import { regenerarMana, recargaEsquivaMs, vidaMax } from '../systems/stats';
import { atributos } from '../config/atributos';
import type { Consumables } from '../systems/Consumables';
import { SceneGetters, type BossStatus, type MinimapData } from '../systems/SceneGetters';

const hero = 'player';
const distance = (a: Tile, b: Tile) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export class GameScene extends Phaser.Scene {
  declare gridEngine: GridEngine;
  private online?: OnlineSession;
  sceneTarget!: SceneTarget;
  private sceneTravel!: SceneTravel;
  get target(): Monster | undefined { return this.sceneTarget.target; }
  heroMovement!: HeroMovement;
  private inventoryActions!: InventoryActions;
  private playerCombat!: PlayerCombat;
  classCombat!: ClassCombat;
  private oculto = false;
  private enemyCombat!: EnemyCombat;
  /** Poções (F1–F3) e veneno: a API que o HUD usa (`usarAtalho`, `atribuirAtalho`, `quantidade`, `recargaRestante`, `aoUsar`). */
  consumables!: Consumables;
  music?: Phaser.Sound.BaseSound;
  sceneAudio!: SceneAudio;
  private sceneDev!: SceneDev;
  private readonly arenaGate = new ArenaGate({ progress: () => this.state.progress, devMode: () => this.state.devMode });
  arena!: ArenaWiring;
  sceneVisuals!: SceneVisuals;
  sceneCombat!: SceneCombat;
  private getters!: SceneGetters;
  sceneDrops!: SceneDrops;
  readonly graphics = readGraphics();
  private combatAudio!: CombatAudio;

  readonly state = new RunState();
  get world(): WorldPieces { return this.state.world!; }

  constructor() { super('Game'); }

  // API pública lida (e em alguns casos escrita) por UIScene, painéis, debugVisual e scripts de arte.
  get progress(): Progress { return this.state.progress; }
  get location(): string { return this.state.location; }
  get playing(): boolean { return this.state.playing; }
  get onlineStatus(): string { return this.state.onlineStatus; }
  get messages(): string[] { return this.state.messages; }
  get muted(): boolean { return this.state.muted; }
  set muted(value: boolean) { this.state.muted = value; }
  get devMode(): boolean { return this.state.devMode; }
  get flying(): boolean { return this.state.flying; }


  create(data: RunOptions = {}): void {
    this.enemyCombat?.clear();
    this.state.reset(data);
    this.getters = new SceneGetters({
      progress: () => this.state.progress,
      tileOf: id => this.gridEngine.getPosition(id),
      board: () => this.world.board,
      portals: () => this.world.portals,
      merchants: () => this.world.merchants.values(),
      monsters: () => this.world.monsters.values(),
      velak: () => this.world.velak,
      velakFight: () => this.world.velakFight,
      dragon: () => this.world.dragon,
      dragonFight: () => this.world.dragonFight,
      attackCooldown: () => this.playerCombat.attackCooldown,
      bossGeral: () => this.arena.statusGeral
    });
    this.combatAudio = new CombatAudio(this);
    const scene = this;
    // O host lê o estado da cena por getters: copiar o valor aqui congelaria o que muda depois.
    this.sceneAudio = new SceneAudio({
      get muted() { return scene.state.muted; },
      setMuted: muted => { scene.state.muted = muted; },
      get playing() { return scene.state.playing; },
      get transitioning() { return scene.state.transitioning; },
      get velakFight() { return scene.world.velakFight; },
      get varkhazMusic() { return scene.world.varkhazMusic; },
      get velakMusic() { return scene.world.velakMusic; },
      get combatAudio() { return scene.combatAudio; },
      getMusic: () => scene.music,
      setMusic: music => { scene.music = music; },
      get sound() { return scene.sound; },
      saveSoundMuted: muted => saveSoundMuted(muted),
      get progress() { return scene.state.progress; },
      naSalaDoChefe: () => {
        const sala = scene.world.arenaLayout?.salaChefe;
        return !!sala && dentroDe(sala, scene.position);
      }
    });
    this.sceneDrops?.clear();
    this.sceneDrops = new SceneDrops({
      add: this.add,
      tweens: this.tweens,
      tileSize,
      showItemIcon: (image, item) => showItemIcon(image, item),
      pickup: (id, tile, onTaken) => this.inventoryActions.pickup(id, tile, onTaken)
    });
    this.sceneTravel = new SceneTravel({
      progress: () => this.state.progress,
      playing: () => this.state.playing,
      devMode: () => this.state.devMode,
      muted: () => this.state.muted,
      position: () => this.position,
      transitioning: () => this.state.transitioning,
      setTransitioning: value => { this.state.transitioning = value; },
      store: progress => storeProgress(progress),
      clearEnemies: () => this.enemyCombat?.clear(),
      stopUI: () => { this.scene.stop('UI'); },
      restart: data => { this.scene.restart(data); }
    });
    this.sceneTarget = new SceneTarget({
      playing: () => this.state.playing,
      flying: () => this.state.flying,
      transitioning: () => this.state.transitioning,
      uiBlocking: () => (this.scene.get('UI') as Phaser.Scene & { blocksMovement: boolean }).blocksMovement,
      camera: () => this.cameras.main,
      monsters: () => this.world.monsters.values(),
      hitTest: (pointer, sprites, camera, hits) => this.input.manager.hitTest(pointer, sprites, camera, hits),
      setMarkerVisible: visible => this.world.marker.setVisible(visible),
      shops: () => this.world.merchants.keys(),
      canTrade: shop => this.canTrade(shop),
      requestTrade: shop => getGameEventBus(this.game).emit('trade:request', { shop }),
      say: text => this.say(text)
    });

    this.sceneVisuals = new SceneVisuals({
      scene,
      get sprites() { return scene.state.sprites; },
      gridEngine: {
        getFacingDirection: id => scene.gridEngine.getFacingDirection(id),
        isMoving: id => scene.gridEngine.isMoving(id),
        getPosition: id => scene.gridEngine.getPosition(id),
        isTileBlocked: tile => scene.gridEngine.isTileBlocked(tile),
        getCharactersAt: tile => scene.gridEngine.getCharactersAt(tile)
      },
      get walks() { return scene.state.walks; },
      get performing() { return scene.state.performing; },
      get heroMovement() { return scene.heroMovement; },
      get playerCombat() { return scene.playerCombat; },
      get player() { return scene.world.player; },
      get progress() { return scene.state.progress; },
      atmosphere: {
        footstep: (target, tile) => scene.world.atmosphere.footstep(target, tile),
        draw: (time, worldView, sprites, quality) => scene.world.atmosphere.draw(time, worldView, sprites, quality)
      },
      get board() { return scene.world.board; },
      get portals() { return scene.world.portals; },
      get position() { return scene.position; },
      get bossStatus() { return scene.bossStatus; },
      get velak() { return scene.world.velak; },
      get lastBossPhase() { return scene.state.lastBossPhase; },
      set lastBossPhase(value: number) { scene.state.lastBossPhase = value; },
      get cameras() { return scene.cameras; },
      get graphics() { return scene.graphics; },
      get playTime() { return scene.state.playTime; },
      get flying() { return scene.state.flying; },
      get transitioning() { return scene.state.transitioning; },
      get playing() { return scene.state.playing; },
      get walkingOnDirt() { return scene.state.walkingOnDirt; },
      set walkingOnDirt(value: boolean) { scene.state.walkingOnDirt = value; },
      setWalkingOnDirt: value => { scene.state.walkingOnDirt = value; },
      heroEquipment: {
        update: (player, equipamento, direction, attack) =>
          scene.world.heroEquipment.update(player, equipamento, direction, attack, scene.classCombat?.espadaEmChamas,
            scene.progress.forjaNivel, scene.state.playTime)
      },
      sceneAudio: {
        playCombat: (cue, detune, pan) => scene.sceneAudio.playCombat(cue, detune, pan)
      },
      movimento: { footstepPan: movimento.footstepPan },
      get guests() { return scene.state.guests; }
    });

    const setup = new WorldSceneSetup(this, {
      progress: this.state.progress,
      muted: this.state.muted,
      devMode: this.state.devMode,
      playing: () => this.state.playing,
      actor: (id, skin = localHeroSkin) => this.sceneVisuals.actor(id, skin),
      gridEngine: this.gridEngine,
      hurtPlayer: amount => this.hurtPlayer(amount),
      say: text => this.say(text),
      playCombat: cue => this.sceneAudio.playCombat(cue),
      musicPhase: phase => {
        this.music?.destroy();
        this.music = undefined;
        this.world.velakMusic?.setPhase(phase);
      },
      awakenMusic: () => {
        this.music?.destroy();
        this.music = undefined;
        this.world.varkhazMusic?.start();
      },
      interact: shop => this.interact(shop),
      clearDrops: () => this.sceneDrops.clear(),
      drop: (item, tile) => this.sceneDrops.drop(item, tile),
      placeSign: (tile, name, offset) => this.sceneVisuals.placeSign(tile, name, offset)
    });
    const world = setup.setup();
    this.state.world = world;
    this.gridEngine = world.gridEngine; montarPraca(this, world.board, this.state.progress);
    this.arena = montarArena(this);

    this.sceneDev = new SceneDev({
      get progress() { return scene.state.progress; },
      travel: (destination, entrance) => this.travel(destination, entrance),
      getItem: id => getItem(id),
      ammoIds,
      ammunition,
      isAmmo,
      ammoLimit,
      getRangedWeapon: () => this.rangedWeapon,
      getSelectedAmmo: () => this.selectedAmmo,
      playSound: key => this.sceneAudio.playSound(key),
      getDevMode: () => this.state.devMode,
      getPlaying: () => this.state.playing,
      getTransitioning: () => this.state.transitioning,
      getFlying: () => this.state.flying,
      setFlying: value => { this.state.flying = value; },
      getPosition: () => this.position,
      getBoard: () => ({ width: this.world.board.width, height: this.world.board.height }),
      isLandingTile: tile => this.sceneVisuals.isLandingTile(tile),
      setWalkingOnDirt: value => { this.state.walkingOnDirt = value; },
      gridEngine: {
        setPosition: (id, tile) => this.gridEngine.setPosition(id, tile),
        stopMovement: id => this.gridEngine.stopMovement(id),
        setOffsetY: (id, offset) => this.gridEngine.setOffsetY(id, offset),
        getPosition: id => this.gridEngine.getPosition(id)
      },
      atmosphere: {
        footstep: (scene, tile) => this.world.atmosphere.footstep(scene, tile)
      },
      walks: this.state.walks,
      selectTarget: () => this.sceneTarget.select(),
      heroMovement: {
        finishDodge: () => this.heroMovement.finishDodge()
      },
      player: {
        setTint: color => this.world.player.setTint(color)
      },
      scene: this,
    });

    this.sceneCombat = createSceneCombat(this);

    for (const [id, sprite] of this.state.sprites) this.state.walks.set(id, new WalkAnimator(sprite));
    this.inventoryActions = new InventoryActions({
      progress: this.state.progress,
      playerTile: () => this.position,
      playing: () => this.state.playing,
      flying: () => this.state.flying,
      transitioning: () => this.state.transitioning,
      rangedFamily: () => this.rangedWeapon?.family,
      selectedAmmo: () => this.selectedAmmo,
      merchantTile: shop => this.world.merchants.get(shop),
      say: message => this.say(message),
      sound: () => this.sceneAudio.playSound('item'),
      save: () => this.save()
    });
    this.playerCombat = createPlayerCombat(this);
    this.classCombat = createClassCombat(this, this.playerCombat);
    this.oculto = false;
    this.consumables = createConsumables(this);
    ligarEfeitoNivel(this);
    this.enemyCombat = createEnemyCombat(this);
    this.heroMovement = new HeroMovement(this, {
      isPlaying: () => this.state.playing,
      isTransitioning: () => this.state.transitioning,
      isFlying: () => this.state.flying,
      isMoving: () => this.gridEngine.isMoving(hero),
      isStepEndingAtPortal: () => this.state.stepEndsAtPortal,
      isUiBlockingMovement: () => this.sceneTarget.uiBlocksMovement(),
      now: () => this.state.playTime,
      isInsideMap: tile => tile.x >= 0 && tile.y >= 0 && tile.x < this.world.board.width && tile.y < this.world.board.height,
      facing: () => this.gridEngine.getFacingDirection(hero),
      tileInDirection: direction => this.sceneVisuals.stepInDirection(direction),
      canDodgeTo: tile => this.sceneVisuals.isWalkable(tile) && !this.gridEngine.isBlocked(tile),
      moveGrid: direction => this.gridEngine.move(hero, direction),
      setHeroSpeed: speed => this.gridEngine.setSpeed(hero, speed),
      moveFlight: (tile, direction) => {
        this.gridEngine.setPosition(hero, tile);
        this.gridEngine.turnTowards(hero, direction);
      },
      hasReadyAttack: now => this.playerCombat.hasReadyAttack(now),
      processQueuedAttack: now => this.playerCombat.processQueuedAttack(now),
      clearQueuedAttack: () => this.playerCombat.clearQueuedAttack(),
      queueAttack: () => this.playerCombat.queueAttack(),
      pointerAttack: (pointer, hits) => this.playerCombat.pointerAttack(pointer, hits),
      cycleAmmo: () => this.cycleAmmo(),
      interact: () => this.interact(),
      useAbility: index => this.useAbility(index),
      useConsumable: index => { this.consumables.usarAtalho(index); },
      onDodge: () => {
        this.sceneAudio.playCombat('esquiva');
        const trace = this.add.sprite(this.world.player.x, this.world.player.y, this.world.player.texture.key, this.world.player.frame.name)
          .setOrigin(0).setDepth(this.world.player.depth - 1).setTint(0xbedfff).setAlpha(0.55);
        this.tweens.add({ targets: trace, alpha: 0, duration: 180, onComplete: () => trace.destroy() });
      },
      dodgeCooldown: () => recargaEsquivaMs(this.state.progress),
      onInputHidden: () => this.combatAudio.stop()
    });
    const step = this.gridEngine.positionChangeStarted().subscribe(({ charId, enterTile }) => {
      if (charId !== hero) return;
      this.heroMovement.stepStarted(this.gridEngine.getFacingDirection(hero));
      this.state.stepEndsAtPortal = this.world.portals.some(portal =>
        portal.tile.x === enterTile.x && portal.tile.y === enterTile.y && this.arenaGate.pode(portal).ok);
    });

    const finished = this.gridEngine.positionChangeFinished().subscribe(({ charId }) => {
      if (charId === hero) this.heroMovement.stepFinished();
    });

    this.time.addEvent({ delay: 10000, loop: true, callback: this.save, callbackScope: this });
    this.time.addEvent({ delay: atributos.regen.intervaloMs, loop: true, callback: this.recover, callbackScope: this });
    const save = () => this.save();
    const visibility = () => { if (document.hidden) this.save(); };
    const onPostUpdate = (time: number, delta: number) => {
      this.sceneVisuals.updateMovementVisuals(time, delta);
      if (this.target) {
        const { sprite, species } = this.target;
        const chefe = chefePorEspecie(species);
        const largura = tileSize * (chefe?.area.largura ?? 1);
        const pe = sprite.getBottomCenter();
        this.world.marker.setDisplaySize(largura + 4, largura + 4)
          .setPosition(pe.x, pe.y - tileSize / 2 - (chefe?.offsetY ?? 1))
          .setDepth(sprite.depth - 0.5);
      }
    };
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, onPostUpdate);
    window.addEventListener('pagehide', save);
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', visibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.enemyCombat.clear();
      this.sceneDrops.clear();
      this.events.off(Phaser.Scenes.Events.POST_UPDATE, onPostUpdate);
      step.unsubscribe();
      finished.unsubscribe();
      window.removeEventListener('pagehide', save);
      window.removeEventListener('beforeunload', save);
      document.removeEventListener('visibilitychange', visibility);
      this.music?.destroy();
      this.music = undefined;
      this.world.velakMusic?.stop();
      this.world.varkhazMusic?.stop();
      this.combatAudio.stop();
      this.online?.close();
      this.online = undefined;
    });

    this.scene.launch('UI', { world: this, retornoPortal: data.retornoPortal });
    if (this.state.playing) {
      this.cameras.main.fadeIn(240, 12, 13, 19);
      if (this.world.velakMusic) this.world.velakMusic.setPhase(1);
      else this.sceneAudio.startMusic();
      const endpoint = import.meta.env.VITE_ONLINE_URL;
      if (endpoint && !this.state.devMode) {
        this.online = new OnlineSession(players => this.showGuests(players), status => { this.state.onlineStatus = status; });
        void this.online.connect(endpoint, this.state.progress.mapa);
      }
    }
  }

  start(progress: Progress, dev = false): void {
    this.changeScene(progress, [dev ? 'Sessão de teste isolada. F8 abre o painel.' : 'Encontre a loja e a forja no largo. Suba as escadas à direita para os portais.'], dev);
  }

  startDev(): void {
    const progress = newProgress();
    progress.ouro = 9999;
    this.start(progress, true);
  }

  returnToMenu(): void {
    if (!this.state.playing || this.state.transitioning) return;
    this.save();
    this.changeScene(undefined, [], false);
  }

  devDestravarTodas(): string { return this.sceneDev.destravarTodas(); }

  devTravel(destination: MapId): void { this.sceneDev.devTravel(destination); }

  devItem(id: string, equipNow: boolean): string { return this.sceneDev.devItem(id, equipNow); }

  devAmmo(id: string): string { return this.sceneDev.devAmmo(id); }

  devSalaDoChefe(): string { return this.arena.irParaSalaDoChefe(); }
  devMatarChefe(): string { return this.arena.matarChefe(); }

  restoreHero(): void { this.sceneDev.restoreHero(); }
  /** F8: +1 nível com 3 pontos (o Front liga em DevToolsActions). */
  devSubirNivel(): string { return this.sceneDev.subirNivel(); }

  toggleFlight(): boolean { return this.sceneDev.toggleFlight(); }

  get position(): Tile { return this.getters.position; }
  get minimap(): MinimapData { return this.getters.minimap; }
  get bossStatus(): BossStatus | undefined { return this.getters.bossStatus; }
  plazaItems() { return plazaItems(this.state.progress); }
  isBoss(monster?: Monster): boolean { return this.getters.isBoss(monster); }

  save(): void { this.sceneTravel.save(); }

  private travel(destination: MapId, entrance: Tile | null = null): void { this.sceneTravel.travel(destination, entrance); }

  changeScene(progress: Progress | undefined, messages: string[], dev = this.state.devMode): void {
    this.sceneTravel.changeScene(progress, messages, dev);
  }

  toggleAudio(): void {
    this.sceneAudio.toggleAudio();
  }

  hurtPlayer(amount: number): void {
    if (this.state.devMode || this.state.flying || this.state.transitioning || this.state.playTime < this.heroMovement.invulnerableUntil) return;
    const damage = this.classCombat.receber(Math.max(1, amount - this.defense));
    if (damage === 0) return;
    this.state.progress.vida = Math.max(0, this.state.progress.vida - damage);
    this.sceneVisuals.float(this.world.player, `-${damage}`, 0xfd9497);
    this.sceneVisuals.hitSparks(this.world.player, 0xff9d83);
    this.sceneAudio.playCombat('dano-heroi');
    if (!this.playerCombat.attack && !this.state.performing.has(hero)) this.sceneVisuals.pose(hero, 'hurt', 210);
    if (this.state.progress.vida > 0) return;
    this.classCombat.limparEfeitos();
    heroiCaiu(this);
  }

  say(text: string): void {
    this.state.messages = [...this.state.messages.slice(-2), text];
  }

  private recover(): void {
    if (!this.state.playing || this.state.transitioning) return;
    const { progress } = this.state;
    regenerarMana(progress);
    if (!this.target) progress.vida = Math.min(vidaMax(progress), progress.vida + atributos.regen.vida);
  }

  targetAtPointer(pointer: Phaser.Input.Pointer): void { this.sceneTarget.atPointer(pointer); }

  get damage(): number { return this.getters.damage; }
  get defense(): number { return this.getters.defense; }
  get rangedWeapon() { return this.getters.rangedWeapon; }
  get selectedAmmo(): AmmoId | null { return this.getters.selectedAmmo; }

  selectAmmo(id: AmmoId): void {
    this.inventoryActions.selectAmmo(id);
  }

  cycleAmmo(): void {
    this.inventoryActions.cycleAmmo();
  }

  equip(index: number, slot: Slot): boolean {
    return this.inventoryActions.equip(index, slot);
  }

  unequip(slot: Slot): void {
    this.inventoryActions.unequip(slot);
  }

  buy(id: string, shop: Shop): void {
    this.inventoryActions.buy(id, shop);
  }

  sell(index: number, shop: Shop): void {
    this.inventoryActions.sell(index, shop);
  }

  canTrade(shop: Shop): boolean {
    return this.inventoryActions.canTrade(shop);
  }

  private interact(preferred?: Shop): void { this.sceneTarget.interact(preferred); }

  useAbility(index: number): void {
    const ativa = tecnica(this.progress.arvore.ativas[index]);
    if (ativa) this.classCombat.usar(ativa);
    else this.playerCombat.useAbility(index);
  }

  useClassAbility(grupo: 'ultimate' | 'hibrida'): void {
    if (!this.playing || this.state.transitioning) return;
    const { arvore } = this.progress;
    const id = grupo === 'ultimate' ? arvore.ultimate : hibridaDaArvore(arvore)?.id;
    const skill = tecnica(id);
    if (skill) this.classCombat.usar(skill);
    else if (id) this.say('Mago de Batalha já modifica suas magias.');
    else this.say(grupo === 'ultimate' ? 'Equipe uma ultimate na árvore (K).' : 'Escolha uma híbrida na árvore (K).');
  }

  get canEditSkills(): boolean {
    return this.playing && !this.state.transitioning && !this.flying &&
      !this.classCombat.emCombate && !this.playerCombat.attack;
  }

  get attackCooldown(): { remaining: number; progress: number } { return this.getters.attackCooldown; }

  private showGuests(players: OnlinePlayer[]): void {
    const present = new Set<string>();
    const now = performance.now();
    for (const player of players) {
      present.add(player.id);
      const x = player.x * tileSize + 16;
      const y = player.y * tileSize + 1;
      const existing = this.state.guests.get(player.id);
      if (existing) existing.receive(x, y, player.direcao, now);
      else {
        const sprite = this.add.sprite(x, y, 'cavaleiro', idleFrame(player.direcao))
          .setTint(0x9ed9e5).setAlpha(0.83).setDepth(1400);
        this.state.guests.set(player.id, new GuestMotion(sprite, x, y, player.direcao, now));
      }
    }
    for (const [id, guest] of this.state.guests) {
      if (present.has(id)) continue;
      guest.sprite.destroy();
      this.state.guests.delete(id);
    }
  }

  update(time: number, delta: number): void {
    this.world.tileAnimation.update(delta);
    tickItemIcons(time);
    if (!this.state.playing || this.state.transitioning) return;
    this.state.playTime += delta;
    this.playerCombat.updateAttack(this.state.playTime);
    if (this.oculto !== this.classCombat.oculto) {
      this.oculto = this.classCombat.oculto;
      this.world.player.setAlpha(this.oculto ? .43 : 1);
      if (this.oculto) {
        for (const monster of this.world.monsters.values()) {
          if (!this.isBoss(monster)) this.gridEngine.stopMovement(monster.id);
        }
      }
    }
    const now = this.state.playTime;
    const position = this.gridEngine.getPosition(hero);
    this.online?.send(position, this.gridEngine.getFacingDirection(hero));
    const portal = !this.state.flying && !this.gridEngine.isMoving(hero) && this.world.portals.find(entry => distance(position, entry.tile) === 0);
    if (portal) {
      const gate = this.arenaGate.pode(portal);
      if (gate.ok && portal.destination) return this.travel(portal.destination, portal.arrival ?? null);
      if (gate.mensagem && this.state.messages.at(-1) !== gate.mensagem) this.say(gate.mensagem);
    }

    if (!this.sceneTarget.uiBlocksMovement()) this.heroMovement.update(now);
    if (this.state.flying) return;
    this.arena.heroiEntrou(position);
    this.arena.atualizar(now);
    if (this.state.transitioning) return;
    this.sceneVisuals.updateBossVisuals();

    this.enemyCombat.update([...this.world.monsters.values()].filter(monster =>
      this.arena.podeAgir(monster) && !this.state.performing.has(monster.id)), position, now);
  }
}
