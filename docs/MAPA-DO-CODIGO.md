# Mapa do código

Gerado por `npm run mapa` (não edite à mão). Formato: `caminho` · linhas · exports.

## src/

- `src/config/arenas.ts` · 45 · ArenaId, ArenaReward, ArenaConfig, arenas, totalPortais, PortalDaPraca, portaisDaPraca, arenaPorMapa, arenaPorId
- `src/config/arteLimites.ts` · 19 · arteLimites, arteExcecoes
- `src/config/atributos.ts` · 36 · atributoIds, AtributoId, Atributos, atributos
- `src/config/chefes.ts` · 92 · BossId, BossBrain, BossPhase, BossConfig, chefes, chefePorEspecie
- `src/config/consumiveis.ts` · 28 · consumiveis, sortearConsumivel
- `src/config/heroiQuadros.ts` · 15 · heroiQuadrosAndar, heroiTilesPorQuadro, heroiCicloMinimoTiles
- `src/config/items.ts` · 90 · slots, Slot, TipoItem, EfeitoConsumivel, Item, SwordAura, Shop, items, getItem, swordLoot, stock
- `src/config/movimento.ts` · 14 · tileSize, movimento
- `src/config/ranged.ts` · 20 · AmmoFamily, RangedWeapon, ammunition, AmmoId, ammoIds, ammoLimit, isAmmo
- `src/config/visual.ts` · 21 · Visual, visual
- `src/config/weaponArt.ts` · 33 · WeaponArtId, weaponArt, localHeroSkin, directionRow, visualWeapon, attackBodyFrame, weaponPose, shieldPose
- `src/config/world.ts` · 27 · maps, MapId, mapIds, isMap, enemies, EnemyId, isEnemy
- `src/entities/HeroEquipment.ts` · 98 · HeroEquipment
- `src/entities/Monster.ts` · 21 · Monster
- `src/entities/warrior.ts` · 67 · directions, framesPerDirection, walkFrames, idleFrame, registerAnimations
- `src/main.ts` · 44 · —
- `src/scenes/BootScene.ts` · 62 · BootScene
- `src/scenes/GameScene.ts` · 552 · GameScene
- `src/scenes/UIScene.ts` · 433 · UIScene
- `src/systems/ArenaGate.test.ts` · 33 · —
- `src/systems/ArenaGate.ts` · 33 · PortalAlvo, GateResult, ArenaGateHost, ArenaGate
- `src/systems/ArenaRun.test.ts` · 210 · —
- `src/systems/ArenaRun.ts` · 138 · FaseArena, ArenaRunHost, ArenaRunOptions, ArenaRun, ResultadoRecompensa, aplicarRecompensa
- `src/systems/BossEncounter.test.ts` · 127 · —
- `src/systems/BossEncounter.ts` · 121 · BossAlvo, BossFx, BossHud, LeituraDoCerebro, BossEncounterHost, BossEncounterOpcoes, BossEncounter
- `src/systems/CombatAudio.ts` · 43 · combatVolumes, CombatCue, CombatAudio
- `src/systems/Consumables.test.ts` · 206 · —
- `src/systems/Consumables.ts` · 196 · ResultadoUso, PocaoUsada, ConsumablesHost, quantidadeNoEspaco, quantidadeTotal, cabeNaMochila, guardarNaMochila, gastarDoEspaco, Consumables
- `src/systems/DragonFight.ts` · 147 · DragonFight
- `src/systems/EnemyCombat.test.ts` · 150 · —
- `src/systems/EnemyCombat.ts` · 128 · EnemyPath, EnemyCombatHost, EnemyCombat
- `src/systems/GameEventBus.test.ts` · 39 · —
- `src/systems/GameEventBus.ts` · 33 · GameEventBus, getGameEventBus
- `src/systems/GuestMotion.ts` · 54 · GuestMotion
- `src/systems/HeroMovement.ts` · 207 · HeroMovementHost, HeroMovement
- `src/systems/InventoryActions.test.ts` · 194 · —
- `src/systems/InventoryActions.ts` · 99 · InventoryHost, InventoryActions
- `src/systems/PlayerCombat.test.ts` · 238 · —
- `src/systems/PlayerCombat.ts` · 370 · AttackInput, HeroAttack, PlayerCombatHost, PlayerCombat
- `src/systems/RunState.test.ts` · 61 · —
- `src/systems/RunState.ts` · 58 · RunOptions, RunState
- `src/systems/SceneAudio.test.ts` · 128 · —
- `src/systems/SceneAudio.ts` · 65 · SceneAudioHost, SceneAudio
- `src/systems/SceneCombat.test.ts` · 72 · —
- `src/systems/SceneCombat.ts` · 182 · SceneCombatHost, SceneCombat
- `src/systems/SceneDev.test.ts` · 104 · —
- `src/systems/SceneDev.ts` · 189 · SceneDevHost, SceneDev
- `src/systems/SceneDrops.test.ts` · 81 · —
- `src/systems/SceneDrops.ts` · 79 · DropRecord, SceneDropsHost, SceneDrops
- `src/systems/SceneGetters.test.ts` · 70 · —
- `src/systems/SceneGetters.ts` · 108 · BossStatus, BossStatusGeral, MinimapData, SceneGettersHost, SceneGetters
- `src/systems/SceneTarget.test.ts` · 88 · —
- `src/systems/SceneTarget.ts` · 60 · SceneTargetHost, SceneTarget
- `src/systems/SceneTravel.test.ts` · 72 · —
- `src/systems/SceneTravel.ts` · 57 · SceneRestartData, SceneTravelHost, SceneTravel
- `src/systems/SceneVisuals.test.ts` · 147 · —
- `src/systems/SceneVisuals.ts` · 213 · SceneVisualsHost, SceneVisuals
- `src/systems/SwordAura.ts` · 212 · auraFrameCount, createSwordAuras, auraFrame, showItemIcon, tickItemIcons
- `src/systems/TileAnimation.ts` · 50 · TileAnimation
- `src/systems/VarkhazMusic.ts` · 87 · varkhazMusicKey, VarkhazMusic
- `src/systems/VelakFight.ts` · 251 · velakPhaseLife, VelakFight
- `src/systems/VelakMusic.ts` · 87 · velakTracks, VelakMusic
- `src/systems/VelakSpirit.ts` · 148 · registerVelakCorpseFrames, VelakSpirit
- `src/systems/WalkAnimator.ts` · 58 · WalkAnimator
- `src/systems/WorldAtmosphere.ts` · 100 · WorldAtmosphere
- `src/systems/WorldSceneSetup.ts` · 317 · WorldPieces, WorldSceneSetupHost, WorldSceneSetup
- `src/systems/arenaLayout.ts` · 51 · RetanguloTiles, ArenaLayout, ObjetoArena, lerArena, dentroDe, tilesDe
- `src/systems/arenaProgress.test.ts` · 149 · —
- `src/systems/arenaProgress.ts` · 80 · layoutVilaAtual, arenaDesbloqueada, proximaArena, registrarVitoria, migrarArenas, ItemPraca, itensDaPraca, resgatarPendentes
- `src/systems/bossFootprint.test.ts` · 62 · —
- `src/systems/bossFootprint.ts` · 71 · AreaChefe, areaUnitaria, tilesDoChefe, distanciaAoChefe, tileMaisProximo, centroDoChefe, tilesAoRedor, origensColadas, SalaRetangulo, origemDoChefe
- `src/systems/debugVisual.ts` · 52 · enableVisualDebug
- `src/systems/devHeroi.ts` · 47 · MaoHeroi, QuadroHeroi, ganchoDoHeroi
- `src/systems/lineOfSight.ts` · 32 · clearShot
- `src/systems/moldeArenas.test.ts` · 59 · —
- `src/systems/online.ts` · 66 · OnlinePlayer, OnlineSession
- `src/systems/progress.test.ts` · 45 · —
- `src/systems/progress.ts` · 162 · saveKey, bagSize, Tile, Progress, newProgress, loadProgress, storeProgress, clearProgress
- `src/systems/saveMigracao.test.ts` · 67 · —
- `src/systems/settings.ts` · 42 · readSoundMuted, saveSoundMuted, qualities, Quality, GraphicsSettings, readGraphics, saveGraphics
- `src/systems/stats.test.ts` · 134 · —
- `src/systems/stats.ts` · 112 · ComStats, ResumoStats, novosAtributos, xpProximo, vidaMax, manaMax, dano, defesa, regenMana, criticoPct, recargaEsquivaMs, rolarDano, resumo, pontosLivres, gastarPonto, aoSubirDeNivel, subirNivel, ganharXp, regenerarMana
- `src/systems/wiring/arenaWiring.ts` · 286 · ArenaWiring, montarArena, voltarParaVila, heroiCaiu
- `src/systems/wiring/combatWiring.ts` · 140 · createSceneCombat, createPlayerCombat, createEnemyCombat
- `src/systems/wiring/consumablesWiring.ts` · 39 · createConsumables, heroiAtingido
- `src/systems/wiring/plazaWiring.ts` · 12 · montarPraca, plazaItems
- `src/ui/ArenaExitPortal.ts` · 17 · ArenaExitPortal
- `src/ui/BossBar.ts` · 66 · statusGeralDe, BossBar
- `src/ui/BossCinematics.ts` · 133 · BossCinematics
- `src/ui/DevToolsPanel.ts` · 174 · DevToolsState, DevToolsActions, DevToolsPanelRenderer, DevToolsPanel
- `src/ui/EfeitoPocao.ts` · 22 · corDaPocao, efeitoPocao
- `src/ui/InventoryPanel.ts` · 291 · InventoryWorld, InventoryPanelRenderer, InventoryPanel
- `src/ui/PixelFrame.ts` · 5 · pixelFrame
- `src/ui/PortalPlaza.ts` · 115 · EstadoPortal, PortalPlazaItem, PlazaSource, defaultPlazaItems, PortalPlazaPoint, readPlazaPoints, plazaCaption, PortalPlaza
- `src/ui/PotionBar.ts` · 84 · PotionBar
- `src/ui/WorldMapPanel.ts` · 47 · buildWorldMapPanel
- `src/ui/statusBar.ts` · 10 · createStatusBar
- `src/vite-env.d.ts` · 1 · —

## server/

- `server/index.mjs` · 61 · —

## electron/

- `electron/main.cjs` · 80 · —

## scripts/

- `scripts/andar-visual.mjs` · 163 · medirAndar, conferirAndar
- `scripts/arte/adaga-sonho.mjs` · 321 · —
- `scripts/arte/alarme-quadros.mjs` · 56 · —
- `scripts/arte/arenas.mjs` · 300 · —
- `scripts/arte/armas.mjs` · 363 · —
- `scripts/arte/atlas.mjs` · 42 · —
- `scripts/arte/baseline-verificar.mjs` · 6 · —
- `scripts/arte/baseline.mjs` · 44 · hashBaseline, verificar, aceitar
- `scripts/arte/caminhada-heroi.mjs` · 104 · —
- `scripts/arte/capturas.mjs` · 107 · —
- `scripts/arte/cenarios.mjs` · 141 · —
- `scripts/arte/check.mjs` · 65 · —
- `scripts/arte/desempenho.mjs` · 121 · —
- `scripts/arte/desenhar-armas.mjs` · 257 · —
- `scripts/arte/diff.mjs` · 33 · —
- `scripts/arte/efeitos.mjs` · 35 · —
- `scripts/arte/espadas.mjs` · 265 · espadas, iconeDe
- `scripts/arte/folha.mjs` · 46 · —
- `scripts/arte/mapas.mjs` · 29 · mapas, assets, lerMapa, colisao, imagemColisao
- `scripts/arte/movimento.mjs` · 207 · —
- `scripts/arte/paleta.mjs` · 105 · rampas, cores, gravarIndexado, quantizar, gerarPaleta
- `scripts/arte/pocoes.mjs` · 69 · —
- `scripts/arte/quadros.mjs` · 44 · direcoes, quadrosPorDirecao, texturasAndando, lerTextura, medidas
- `scripts/arte/troll-chefe.mjs` · 241 · —
- `scripts/arte/verificar-mapas.mjs` · 42 · verificarMapas
- `scripts/atualizar-repo.mjs` · 45 · MSG_SUJO, MSG_ATUAL, MSG_OFFLINE, atualizarRepo
- `scripts/checar.mjs` · 41 · —
- `scripts/gerar-sons-combate.mjs` · 91 · —
- `scripts/instalar-rapido.mjs` · 233 · —
- `scripts/launcher.mjs` · 118 · —
- `scripts/mapa.mjs` · 46 · —
- `scripts/smoke-andar-heroi.mjs` · 72 · testarAndarHeroi
- `scripts/smoke-jogo.mjs` · 166 · —
- `scripts/vite-rapido.config.mjs` · 31 · default
