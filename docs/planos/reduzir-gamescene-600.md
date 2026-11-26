# Plano: reduzir GameScene abaixo de 600 linhas

Objetivo: extrair responsabilidades de `src/scenes/GameScene.ts` (atualmente 1041 linhas) para sistemas próprios, cada um em branch própria com testes e QA, até o arquivo ficar abaixo de 600 linhas. Comportamento preservado.

## Estratégia

Extrair em etapas pequenas, do menos acoplado para o mais acoplado. Cada etapa:
1. Cria branch `refatoracao/scene-<nome>` a partir de `main`.
2. Cria o módulo em `src/systems/` com interface de `host` (callbacks estreitos).
3. `GameScene` delega para o módulo (mantém apenas delegação/estado que não cabe fora).
4. Adiciona ou reusa testes unitários.
5. Rode `npm test`, `npm run build`, `git diff --check`.
6. Commit em português, push da branch (sem merge).
7. Reporte ao Gerente antes da próxima etapa.

## Etapas (ordem proposta)

| Etapa | Módulo | Conteúdo | Linhas aproximadas removidas |
|-------|--------|----------|------------------------------|
| 1 | `SceneAudio` | `startMusic`, `toggleAudio`, `playCombat`, `playSound` | ~25 |
| 2 | `SceneDev` | `devTravel`, `devItem`, `devAmmo`, `restoreHero`, `toggleFlight`, `findLandingTile` | ~65 |
| 3 | `SceneGetters` | getters `position`, `minimap`, `isBoss`, `bossStatus`, `damage`, `defense`, `rangedWeapon`, `selectedAmmo`, `attackCooldown` | ~35 |
| 4 | `SceneVisuals` | `updateMovementVisuals`, `applyHeroAttackBody`, `markTrail`, `placeSign`, `actor`, `objectTile`, `animate`, `pose`, `float`, `hitSparks`, `stepInDirection`, `isWalkable`, `isLandingTile` | ~115 |
| 5 | `SceneCombatResolution` | `damageMonster`, `rareSword` | ~98 |
| 6 | `SceneDrops` | `clearDrops`, `drop`, `pickup` | ~45 |
| 7 | `SceneTarget` | `targetAtPointer`, `selectTarget`, `interact`, `uiBlocksMovement` | ~40 |
| 8 | `SceneSaveTravel` | `save`, `travel`, `changeScene` | ~25 |

Total estimado removido: ~448 → GameScene ~593 linhas (alvo <600 atingido na etapa 8 ou antes).

## Dependências entre etapas

- `SceneAudio` é usada por `SceneCombatResolution` (playCombat, startMusic) e por WorldSceneSetup/PlayerCombat/EnemyCombat via host. Extrair primeiro.
- `SceneDrops` é usada por `SceneCombatResolution` (drop) e por WorldSceneSetup (host.drop). Extrair antes ou junto com combate.
- `SceneVisuals` é usada por `update` e por `hurtPlayer` (pose, float, hitSparks). Extrair antes do ciclo de update.
- `SceneCombatResolution` usa `SceneDrops.drop` e getters de `SceneGetters` (defense, isBoss).

## Critério de parada

`GameScene.ts` com menos de 600 linhas, `npm test` verde, `npm run build` verde, `git diff --check` limpo, comportamento preservado (validação manual do fluxo acessível).
