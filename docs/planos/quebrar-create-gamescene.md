# Plano: quebrar o `create()` do GameScene

Complementa `docs/planos/reduzir-gamescene-600.md`. Base: `main` em `13a7baf` (26/11/2026), `GameScene.ts` com 857 linhas,
`create()` nas linhas 115–498 (~385 linhas). Execução **depois** das etapas 4, 6, 7 e 8 daquele plano, com uma exceção:
o **Passo 0** é correção de bug e vem antes de tudo.

Meta: `create()` com ~30 linhas e `GameScene.ts` abaixo de 600, sem mudar comportamento, regra ou save.

## 0. Achado: o `main` atual não abre o jogo

Provado no navegador com cópia limpa do `main` (`13a7baf`): tela verde vazia e
`Uncaught TypeError: Cannot read properties of undefined (reading 'invulnerableUntil')` em `GameScene.create()`.
Origem: commit `c0e8230`. `npm test` e `npm run build` passam porque nenhum teste cobre o `GameScene`.

Causa única: os hosts de `SceneAudio`, `SceneVisuals` e `SceneCombat` recebem **cópias de valor** tiradas no meio do `create()`,
em vez de funções que leem o valor atual. Lista completa:

| Módulo | Campo copiado | Efeito |
|--------|---------------|--------|
| `SceneVisuals` | `heroMovement: { invulnerableUntil: this.heroMovement.invulnerableUntil }` | **crash** no 1º `create()` (heroMovement ainda não existe); nas trocas de mapa lê o objeto da cena anterior |
| `SceneVisuals` | `playerCombat: { attack: this.playerCombat.attack }` | mesmo crash; depois, animação de corpo do ataque nunca aplica |
| `SceneVisuals` | `playTime`, `flying`, `transitioning`, `playing`, `walkingOnDirt` | passos não tocam após troca de mapa (`transitioning` era `true` na cópia); voo não reseta passo |
| `SceneVisuals` | `cameras.main.worldView`, `progress.mapa/equipamento` | atmosfera usa referência antiga; equipamento só funciona porque o objeto não é trocado |
| `SceneAudio` | `muted` | ligar/desligar som só funciona uma vez (`host.muted` nunca muda) |
| `SceneAudio` | `transitioning` (copiado **antes** de `this.transitioning = false`) | sons de combate mudos depois de qualquer troca de mapa |
| `SceneAudio` | `velakFight`, `varkhazMusic`, `velakMusic` (copiados antes do mundo existir, sempre `undefined`) | música normal toca por cima da luta de chefe; mudo não silencia música de chefe |
| `SceneCombat` | `target` (sempre `undefined`) | marcador de alvo não some ao matar o alvo |
| `SceneCombat` | `playTime` (sempre 0) | `velakFight.onDamage(0)`: tempo errado na luta de Velak |
| `SceneCombat` | `host.dragonFight = undefined` etc. | escreve na cópia; a cena continua com `dragonFight`/`velakFight` antigos |
| `SceneCombat` | `host.cameras` (não existe no host) | **crash** em todo golpe com 12+ de dano (todos os mapas têm `shake`) |
| `SceneDev` | `devMode`, `transitioning`, `playing` | sem efeito hoje (usa os `get…()`), mas são campos mortos: remover |
| `WorldSceneSetup` | `muted`, `devMode` | ok hoje (não mudam durante a montagem), trocar por função por coerência |

Regra para todos os passos: **host nunca recebe valor mutável copiado; recebe função (`() => this.x`) ou o objeto vivo que
é o dono do estado.** `SceneGetters` (`13a7baf`) já segue essa regra e é o modelo.

## 1. O que o `create()` faz hoje, em blocos

| Bloco | Linhas (13a7baf) | Conteúdo |
|-------|------------------|----------|
| A. Reset da execução | 116–172 | lê `RunOptions`, zera ~25 campos e coleções, cria `CombatAudio`, `SceneGetters`, `SceneAudio` |
| B. Montagem do mundo | 174–217 | `WorldSceneSetup` + 16 atribuições de volta (`board`, `player`, `monsters`, chefes…) |
| C. Fiação dos sistemas | 219–448 | hosts de `SceneDev`, `SceneVisuals`, `SceneCombat`, `InventoryActions`, `PlayerCombat`, `EnemyCombat`, `HeroMovement`; `WalkAnimator` por sprite |
| D. Ciclo de vida | 449–486 | assinaturas do grid (passo/portal), timers de save e recuperação, `POST_UPDATE`, `pagehide`/`beforeunload`/`visibilitychange`, teardown em `SHUTDOWN` |
| E. Início da partida | 488–497 | `scene.launch('UI')`, fade, música, sessão online |

Bloco C é ~60% do `create()`: quase só objetos literais de host. É o que mais reduz e o de menor risco lógico.

## 2. Estrutura alvo (4 módulos novos)

```
src/systems/RunState.ts          estado mutável de uma execução + reset(data)        (~90 linhas)
src/systems/wiring/combatWiring.ts   hosts de SceneCombat, PlayerCombat, EnemyCombat (~150)
src/systems/wiring/sceneWiring.ts    hosts de SceneAudio, SceneDev, SceneVisuals,
                                     InventoryActions, HeroMovement                  (~190)
src/systems/SceneLifecycle.ts    assinaturas, timers, listeners e teardown           (~80)
src/systems/OnlinePresence.ts    sessão online + showGuests                          (~60)
```

`create()` final (alvo):

```ts
create(data: RunOptions = {}): void {
  this.runtime?.enemyCombat.clear();
  this.state.reset(data);                                   // RunState
  this.state.world = new WorldSceneSetup(this, worldHost(this, this.state, this.actions)).setup();
  this.runtime = createSceneRuntime(this, this.state, this.actions);   // sceneWiring + combatWiring
  bindSceneLifecycle(this, this.state, this.runtime, this.actions);    // SceneLifecycle
  this.scene.launch('UI', { world: this });
  if (this.state.playing) this.beginRun();                  // fade, música, OnlinePresence
}
```

### Interfaces

**`RunState`** (classe, dona do estado; passada por referência, nunca copiada):
`progress`, `messages`, `location`, `playing`, `transitioning`, `devMode`, `flying`, `muted`, `playTime`, `lastBossPhase`,
`stepEndsAtPortal`, `walkingOnDirt`, `onlineStatus`, `target?`, `music?`, as coleções `sprites`, `walks`, `guests`,
`performing`, `drops` e `world?: WorldPieces` (o objeto devolvido por `WorldSceneSetup.setup()`).
Método `reset(data: RunOptions)` com exatamente a lógica das linhas 116–172 (ordem preservada: `transitioning = false`
**antes** de qualquer leitura). Coleções são esvaziadas com `.clear()`, não recriadas (módulos podem guardar a referência).

`GameScene` mantém a API pública lida por `UIScene`, `InventoryPanel`, `DevToolsPanel` e `debugVisual` como getters de
uma linha sobre `this.state` (`playing`, `progress`, `muted`, `devMode`, `flying`, `messages`, `location`, `onlineStatus`).
Nenhum arquivo de UI muda.

**`WorldPieces` no estado**: `SceneCombat` passa a limpar o chefe em `state.world.dragonFight = undefined` (objeto
compartilhado), o que elimina o bug de escrita em cópia sem setters extras.

**`SceneActions`** (interface; `GameScene` cria uma vez num getter privado `actions`): só os métodos da cena que os
módulos chamam de volta — `say`, `save`, `travel`, `changeScene`, `hurtPlayer`, `selectTarget`, `interact`, `drop`,
`clearDrops`, `pose`, `float`, `hitSparks`, `actor`, `placeSign`, `markTrail`, `uiBlocksMovement`, `isWalkable`,
`isLandingTile`, `stepInDirection`, `cycleAmmo`, `recover`. Depois das etapas 4/6/7/8 vários deles já serão delegações a
módulos; o `actions` apenas aponta para eles.

**`createSceneRuntime(scene, state, actions): SceneRuntime`** devolve
`{ getters, combatAudio, sceneAudio, sceneDev, sceneVisuals, sceneCombat, inventoryActions, playerCombat, enemyCombat, heroMovement }`.
Ordem de construção obrigatória: `combatAudio` → `sceneAudio` → `sceneCombat` → `inventoryActions` → `playerCombat` →
`enemyCombat` → `heroMovement` → `sceneDev` → `sceneVisuals`; e `WalkAnimator` por sprite **depois** do mundo montado.
Os hosts leem `state.x`/`runtime.x` por função, então a ordem só importa para construtores com efeito
(`HeroMovement` registra input e `SHUTDOWN` no construtor).

**`bindSceneLifecycle(scene, state, runtime, actions): void`**: tudo do bloco D, com o teardown no mesmo arquivo dos
registros (cada `on` ao lado do seu `off`). Registra o `SHUTDOWN` **depois** do `HeroMovement` (ordem atual).

**`OnlinePresence`** (classe): `connect(endpoint, mapa)`, `send(tile, direction)`, `close()`, e o `showGuests` atual.
Recebe `scene`, `state.guests` e `setStatus`.

## 3. Ordem de execução e responsável

Uma tarefa por vez (todas tocam `GameScene.ts`). Cada uma: branch `refatoracao/create-<nome>` a partir do `main`
atualizado, commit em português, push sem merge, QA, merge fast-forward pelo fluxo de sempre.

| Passo | Quem | O quê | Arquivos | Linhas removidas do GameScene | Estim. |
|-------|------|-------|----------|-------------------------------|--------|
| **0** | **G-Back (já)** | Corrigir as cópias da tabela da seção 0: campos viram funções (`playing: () => this.playing`…); `SceneCombat` ganha `cameraShake(duration, strength)` no host em vez do cast para `cameras`; `setDragonFight`/`setVelak…` ou equivalente para as limpezas de chefe; tirar os campos mortos do `SceneDev`. **Sem** mudar mais nada. | `GameScene.ts`, `SceneAudio.ts`, `SceneVisuals.ts`, `SceneCombat.ts`, `SceneDev.ts`, testes | ~0 | 1–2 h |
| 1 | G-Back | `RunState` + `reset(data)`; `GameScene` passa a usar `this.state`; getters públicos de compatibilidade | `RunState.ts`, `RunState.test.ts`, `GameScene.ts` | ~35 | 2 h |
| 2 | G-Back | `state.world` no lugar dos 16 campos; leituras viram `this.state.world!.x` (ou getter privado curto quando usado 3+ vezes) | `GameScene.ts`, `SceneCombat.ts` | ~40 | 1–2 h |
| 3a | G-Back | `combatWiring.ts`: hosts de `SceneCombat`, `PlayerCombat`, `EnemyCombat` + `SceneActions` | `wiring/combatWiring.ts`, `wiring/SceneActions.ts`, `GameScene.ts` | ~110 | 2 h |
| 3b | G-Front | `sceneWiring.ts`: hosts de `SceneAudio`, `SceneDev`, `SceneVisuals`, `InventoryActions`, `HeroMovement` (inclui o rastro da esquiva) e `createSceneRuntime` | `wiring/sceneWiring.ts`, `GameScene.ts` | ~150 | 2–3 h |
| 4 | G-Back | `SceneLifecycle.ts` (bloco D) | `SceneLifecycle.ts`, `SceneLifecycle.test.ts`, `GameScene.ts` | ~40 | 1–2 h |
| 5 | G-Front | `OnlinePresence.ts` (sessão online + `showGuests`) e `beginRun()` | `OnlinePresence.ts`, `GameScene.ts` | ~30 | 1 h |

Total estimado: ~400 linhas saem do `GameScene`; com as etapas 4/6/7/8 do outro plano, o arquivo fica em ~350–400 linhas.
O Arquiteto revisa o diff do Passo 0 e do Passo 3a (os de maior risco) antes do QA.

## 4. Riscos

1. **Cópia de valor no host** (a causa do crash atual). Revisão obrigatória: nenhum host recebe `boolean`/`number`/objeto
   de estado mutável por valor. Procurar no diff por `: this.[a-z]+,` dentro de objetos de host.
2. **Ordem do `reset`**: `transitioning = false` e o `clear()` das coleções antes de montar o mundo; `WalkAnimator` depois.
3. **Coleções recriadas**: `WorldSceneSetup` devolve um `Map` novo de `monsters`; quem precisar dele lê
   `state.world.monsters` por função, nunca guarda o `Map` do `reset`.
4. **Listeners duplicados em troca de mapa**: `create()` roda de novo na mesma instância. Cada `window.addEventListener`,
   `events.on` e `subscribe` precisa do seu par no `SHUTDOWN`.
5. **Ordem dos handlers de `SHUTDOWN`** (`HeroMovement` antes do teardown da cena): manter.
6. **`this.save` como callback de timer** usa `callbackScope: this`; ao mover, usar `() => actions.save()`.
7. **API pública**: `UIScene`, `InventoryPanel`, `DevToolsPanel`, `debugVisual` e `main.ts` não podem mudar.
8. **Scripts `npm run arte:*`** leem campos privados em tempo de execução (`velak`, `dragon`, `board`, `monsters`,
   `heroEquipment`, `player`, `playTime`…) e já estão parcialmente desatualizados (`heroAttack`, `beginHeroAttack` não
   existem mais). Não gastar linhas do `GameScene` com aliases: tarefa separada para G-QA atualizar os scripts depois do
   Passo 2.
9. Save: nenhuma mudança em `Progress` nem em `storeProgress`.

## 5. Validação de cada passo

Automática (obrigatória): `npm test`, `npm run build`, `git diff --check`.

**Teste de fumaça novo, no Passo 0**, porque test/build não pegaram o crash: rodar `npm run dev`, abrir o jogo e conferir
no console do navegador **zero** `Uncaught`. Se der, adicionar um teste Vitest por módulo que constrói o host com um
estado falso, muda o valor depois da construção e confere que o módulo enxerga o valor novo
(ex.: `SceneAudio` com `muted` alternado duas vezes; `SceneVisuals` lendo `attack` criado depois).

Testes unitários por passo:
- Passo 1: `RunState.reset` com `{}` e com `progress/messages/muted/dev`; coleções mantêm a mesma instância.
- Passo 4: contar `add`/`remove` de listeners com `window`/`document` falsos; dois ciclos create→shutdown deixam zero.

Roteiro manual (mesmo para todos os passos, ~5 min, `startDev` e partida normal):
1. Menu abre; “Novo jogo” entra na vila sem erro no console.
2. Andar (passos com som), esquivar, abrir/fechar mochila, comprar com Alda.
3. Atacar um inimigo: animação de ataque, número de dano, inimigo morre, marcador de alvo some, drop aparece e é coletado.
4. Golpe forte (12+) treme a câmera sem erro.
5. Desligar e religar o som (M ou botão) duas vezes.
6. Atravessar um portal e repetir 2 e 3 no mapa novo (sons de combate presentes).
7. F8: viajar para `cume`; barra do chefe aparece; música da luta não sobrepõe a música do mapa.
8. Voltar ao menu e entrar de novo: loja abre uma vez só (sem listener duplicado).

Critério de pronto do plano: `create()` ≤ 40 linhas, `GameScene.ts` < 600, módulos novos < 400, roteiro manual completo
sem erro no console, nenhum arquivo de UI ou save alterado.
