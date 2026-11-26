# Plano técnico: Marco A (Arenas)

> Para G-Back e G-Front. Escrito pelo Arquiteto (passo A.0) a partir do código em `141288a`.
> Checklist das etapas: `MECANICAS-FALTANTES.md`, seção "Marco A". Como criar as arenas 4 a 12:
> `docs/planos/molde-arena-chefe.md`.

## 1. O que muda, em uma frase

A `cidade` vira a **Vila de Adriel**, com uma praça de **12 portais**. Cada portal abre uma **arena instanciada**:
área dos monstros → passagem que abre quando todos morrem → sala do chefe → luta → vitória (recompensa, portal
de volta, próxima arena destravada no save) ou morte (volta à vila e a arena reinicia). Não existe mais caminho
pelas bordas entre os mapas.

| # | Arena | `mapa` | Chefe | Visual do chefe |
|---|---|---|---|---|
| 1 | Cripta | `ruinas` | Troll (novo chefe) | novo: troll gigante azul, cristais de gelo, machado com cabeça de dragão de gelo. Referência: `docs/arte/referencias/troll-arena/troll-referencia.jpg` (só para nós, não vai para o jogo) |
| 2 | Pico das Cinzas | `cume` | Varkhaz | o mesmo, só maior |
| 3 | Covil do Sonho | `sonho` | Velak | o mesmo, só maior |
| 4–12 | "Em breve" | — | — | portal trancado |

## 2. Como o código funciona hoje (o que importa para o Marco A)

- **Troca de mapa = reinício da cena** (`SceneTravel.travel` → `scene.restart`). Tudo é recriado a cada entrada:
  a arena já nasce "instanciada" de graça. Não guarde estado da arena fora do `RunState`.
- **Portais** são objetos da camada `portais` do Tiled (`destino`, `chegadaX/Y`, `trilhaInicio`), lidos em
  `WorldSceneSetup.setup()` (linhas ~199–220). `trilhaInicio` desenha as setas das bordas (`SceneVisuals.markTrail`).
- **Bloqueio do Covil** está fixo no `GameScene` em dois lugares (`destination !== 'sonho' || dragaoDerrotado`,
  linhas ~320 e ~528).
- **Chefes** são casos especiais espalhados: `WorldSceneSetup` (cria `dragon`/`velak` e seus `*Fight`),
  `SceneGetters.isBoss` e `bossStatus` (só `'dragao' | 'velak'`), `SceneCombat` (morte do chefe, linhas ~117–170),
  `SceneVisuals.updateBossVisuals` (véu com o nome), `UIScene` (barra só do Varkhaz, linhas ~293–302 e ~431–438),
  `VelakHud` (barra do Velak), `PlayerCombat` (alcance `isBoss ? 2 : 1`, linha ~333).
- **Morte do herói**: `GameScene.hurtPlayer` (linhas ~429–435) põe `mapa = 'cidade'` e reinicia a cena.
- **Save**: `progress.ts`, chave `aventuras-de-g:1`, `version: 1`. Campos `dragaoDerrotado`, `velakDerrotado`,
  `brasaPendente`, `fogoPendente`, `sonhoPendente` (itens deixados no chão do mapa do chefe).
- **grid-engine 2.48** aceita personagem maior que 1 tile (`tileWidth`/`tileHeight` no `addCharacter`).

## 3. Desenho dos moldes

Regra: **posições ficam no mapa do Tiled; regras e números ficam em `src/config/`**. Assim, mexer no mapa não
exige mexer no código, e cada arena nova é "um mapa + uma entrada na config".

### 3.1 Config (G-Back escreve primeiro, num commit pequeno, para o G-Front importar os tipos)

`src/config/arenas.ts`
```ts
import type { MapId } from './world';
import type { BossId } from './chefes';

export type ArenaId = 'cripta' | 'pico' | 'covil';

export interface ArenaReward {
  ouro: number;
  xp: number;
  /** Item dado só na primeira vitória (vai direto para a mochila). */
  itemPrimeiraVez?: string;
}

export interface ArenaConfig {
  id: ArenaId;
  ordem: number;          // 1..12, define o portal da praça e a ordem de desbloqueio
  nome: string;           // "Cripta"
  mapa: MapId;            // mapa do Tiled da arena
  chefe: BossId;
  recompensa: ArenaReward;
  musica?: string;        // chave de áudio; se faltar, usa a trilha do mapa
}

export const arenas: readonly ArenaConfig[];          // as 3 arenas, em ordem
export const totalPortais = 12;
/** Os 12 lugares da praça: arena ativa ou "em breve". */
export const portaisDaPraca: readonly { ordem: number; arena?: ArenaId; rotulo: string }[];
export const arenaPorMapa: (mapa: MapId) => ArenaConfig | undefined;
```

`src/config/chefes.ts`
```ts
import type { EnemyId } from './world';

export type BossId = 'troll-chefe' | 'dragao' | 'velak';
export type BossBrain = 'basico' | 'varkhaz' | 'velak';   // qual lógica de ataque usar (a de hoje)

export interface BossPhase {
  /** A fase começa quando a vida cai a esta fração (1 = início). Ex.: [1, 0.5]. */
  aPartirDe: number;
  nome?: string;
  danoMult?: number;      // multiplicadores simples enquanto não há mecânica única
  velocidadeMult?: number;
}

export interface BossConfig {
  id: BossId;
  especie: EnemyId;       // stats base em world.ts (vida, dano, xp, ouro)
  nome: string;           // "VARKHAZ"
  titulo: string;         // "O Dragão das Cinzas"
  textura: string;        // chave do sprite
  escala: number;         // inteiro (regra da pixel art)
  area: { largura: number; altura: number };  // tiles ocupados (colisão e alcance)
  fases: BossPhase[];     // 1 a 4
  entrada: { tipo: 'queda' | 'surgir' | 'rugido'; duracaoMs: number };
  saida: { tipo: 'desabar' | 'dissolver'; duracaoMs: number };
  cor: { barra: number; titulo: number };
  cerebro: BossBrain;
}

export const chefes: Record<BossId, BossConfig>;
```
- `world.ts` ganha a espécie `'troll-chefe'` em `enemies` (stats), mais tarde o mapa novo de cada arena em `maps`.
- `maps.cidade` passa a ser `'Vila de Adriel'`. **Não renomeie os ids** (`cidade`, `ruinas`, `cume`, `sonho`):
  eles estão no save.

### 3.2 Objetos novos no Tiled (camada `arena`, em cada mapa de arena)

| Objeto | Tipo | Uso |
|---|---|---|
| `entrada` | ponto | onde o herói nasce ao entrar (substitui `spawns/player` nas arenas) |
| `passagem` | retângulo | tiles bloqueados até matar todos os monstros |
| `sala-chefe` | retângulo | entrar nele dispara a entrada do chefe; F8 "ir à sala do chefe" usa o canto de entrada |
| `chefe` | ponto | onde o chefe aparece (a camada `monstros` deixa de ter `dragao`/`velak`) |
| `saida` | ponto | onde nasce o portal de volta depois da vitória |

Na `cidade`, a camada `portais` ganha 12 objetos `praca-1` … `praca-12` com a propriedade `ordem` (1..12).
O destino vem da config, não do mapa.

### 3.3 Sistemas (G-Back)

| Arquivo novo | Responsabilidade | Testável sem Phaser |
|---|---|---|
| `src/systems/arenaProgress.ts` | funções puras: `arenaDesbloqueada(progress, id)`, `registrarVitoria(progress, id)`, `proximaArena(id)`, `migrarArenas(saved, progress)` | sim |
| `src/systems/ArenaRun.ts` | máquina de estados de uma entrada: `monstros → passagem-aberta → chefe-entrando → luta → vitoria`. Recebe eventos (`monstroMorreu`, `heroiEntrou(tile)`, `chefeMorreu`) e chama o host (`abrirPassagem`, `iniciarChefe`, `mostrarPortalDeVolta`, `darRecompensa`) | sim (host falso) |
| `src/systems/ArenaGate.ts` | decide se um portal leva a algum lugar e a mensagem quando trancado; substitui os dois `if` fixos do `GameScene` | sim |
| `src/systems/BossEncounter.ts` | molde do chefe: fase pela fração de vida (`fases[].aPartirDe`), invulnerável durante a entrada, chama o cérebro (`DragonFight`, `VelakFight` ou básico), publica o `BossStatus` genérico | sim (relógio falso) |
| `src/systems/bossFootprint.ts` | `distanciaAoChefe(tile, origem, area)`, `tilesDoChefe(...)`; usado no alcance do `PlayerCombat` e nos acertos do `EnemyCombat` | sim |
| `src/systems/wiring/arenaWiring.ts` | conecta `ArenaRun`/`BossEncounter` à cena (no estilo de `combatWiring.ts`), para o `GameScene` só chamar uma linha | — |

Novo `BossStatus` (em `SceneGetters.ts`, lido pela barra):
```ts
export interface BossStatus {
  id: BossId; nome: string; titulo: string;
  life: number; total: number;
  phase: number; phases: number;      // fase atual e total (1..4)
  marks: number[];                    // frações onde mudam as fases, para as marcas da barra
  cor: { barra: number; titulo: number };
}
```
O Velak continua com a barra "por fase" (zera e enche a cada fase): o `BossEncounter` deixa o cérebro informar
`life/total` quando ele quiser (`VelakFight.displayLife`/`phaseTotal`).

Save (`progress.ts`, sem trocar a chave nem a `version`):
```ts
arenasVencidas: ArenaId[];   // novo; desbloqueio = arena anterior vencida (deriva de `ordem`)
layoutVila: number;          // novo; se ≠ 2, `posicao` na cidade vira null (a praça mudou de lugar)
```
- `dragaoDerrotado` e `velakDerrotado` **ficam** (espelho, escritos junto com `arenasVencidas`) para não quebrar
  quem lê. As leituras novas usam `arenaProgress`.
- Migração (`migrarArenas`): `descobertos` inclui `cume` **ou** `dragaoDerrotado` ⇒ `cripta` vencida;
  `dragaoDerrotado` ⇒ `pico` vencida; `velakDerrotado` ⇒ `covil` vencida.
- Save aberto **dentro** de uma arena (`mapa` é de arena) ⇒ carrega na vila, `posicao = null` (a arena não é salva no meio).
- Itens pendentes (`brasaPendente`, `fogoPendente`, `sonhoPendente`): ver decisão D2 abaixo.

### 3.4 Interface e mapas (G-Front)

| Arquivo | Responsabilidade |
|---|---|
| `src/ui/BossBar.ts` | barra genérica: nome, título, vida, marcas de fase, "FASE n/N", cor da config; substitui a barra do Varkhaz no `UIScene` e o `VelakHud` (o `UIScene` encolhe) |
| `src/ui/BossCinematics.ts` | entrada (véu + nome/título + `queda`/`surgir`/`rugido`, tremor de câmera) e saída (`desabar`/`dissolver`) com a duração da config; tira o véu de hoje de `SceneVisuals.updateBossVisuals` |
| `src/ui/PortalPlaza.ts` | desenha os 12 portais da praça: aberto (anel animado + nome), trancado (cadeado + "vença X"), em breve (apagado + "EM BREVE"); recebe o estado pronto de `arenaProgress` |
| `src/ui/WorldMapPanel.ts` | o mapa geral (M) sai do `UIScene`: Vila + lista das arenas (vencida / aberta / trancada), sem "regiões descobertas" nem texto das trilhas |
| `public/assets/maps/*.json` | praça na `cidade`; 3 arenas ampliadas com a camada `arena` |
| sprite do Troll-chefe | esboço simples em pixel art, paleta do jogo, registrar em `BootScene`; `arte:check` passando |
| `src/ui/DevToolsPanel.ts` | botões do F8 (as ações ficam em `SceneDev`, do G-Back) |

## 4. Quem toca o quê (sem arquivo em comum quando possível)

| Arquivo | G-Back | G-Front |
|---|---|---|
| `src/config/arenas.ts`, `chefes.ts`, `world.ts` | ✓ escreve | só importa |
| `src/systems/progress.ts`, `arenaProgress.ts`, `ArenaRun.ts`, `ArenaGate.ts`, `BossEncounter.ts`, `bossFootprint.ts`, `wiring/arenaWiring.ts` | ✓ | — |
| `WorldSceneSetup.ts`, `SceneCombat.ts`, `SceneGetters.ts`, `PlayerCombat.ts`, `EnemyCombat.ts`, `SceneDev.ts`, `SceneTravel.ts` | ✓ | — |
| `GameScene.ts` | ✓ (só troca linhas por chamadas; não cresce) | — |
| `src/ui/BossBar.ts`, `BossCinematics.ts`, `PortalPlaza.ts`, `WorldMapPanel.ts`, `DevToolsPanel.ts` | — | ✓ |
| `UIScene.ts`, `SceneVisuals.ts`, `BootScene.ts`, `VelakHud.ts` (some) | — | ✓ |
| mapas `.json`, sprites, `scripts/arte/*` | — | ✓ |
| `scripts/smoke-jogo.mjs` | ✓ | — |

Pontos de contato (únicos): os tipos de `src/config/*` (Back publica antes), o `BossStatus` (Back publica) e os
nomes dos objetos do Tiled da seção 3.2 (Front segue a tabela; Back lê). Se um precisar mudar o arquivo do outro,
pede pelo G-Gerente.

## 5. Ordem e paralelismo

```mermaid
flowchart LR
  B0["Back: tipos em config/arenas.ts e chefes.ts"] --> B1["A.1 Back: ArenaGate, save arenasVencidas, tira bordas"]
  B0 --> F1["A.1 Front: praça e 12 portais, mapa M, nome da vila"]
  B1 --> B2["A.2 Back: ArenaRun, passagem, vitória e morte"]
  F1 --> F2["A.2 Front: camada arena nos 3 mapas (tamanho atual)"]
  B2 --> B3["A.3 Back: BossEncounter, footprint, BossStatus"]
  B3 --> F3["A.3 Front: BossBar, BossCinematics"]
  F2 --> F4["A.4 Front: mapas grandes, Troll-chefe"]
  B3 --> B4["A.4 Back: config das 3 arenas, troll-chefe em world.ts"]
  F3 --> Q["A.5 testes, F8, smoke, revisão final"]
  F4 --> Q
  B4 --> Q
```
- Cada etapa A.n = um commit do Back e um do Front, em paralelo, depois do passo B0.
- A.2 usa os mapas **no tamanho atual** (só ganha a camada `arena`); ampliar fica para A.4, para a mecânica não
  esperar o mapa.
- O campo `arenasVencidas` e a migração mínima entram já em A.1 (o portal precisa saber se está trancado). A.5
  completa os testes e o F8.

## 6. Riscos

**Save**
1. Save antigo dentro do `cume`/`sonho` sem a vitória: hoje já é empurrado para trás; agora vai sempre para a vila.
   Teste com um JSON antigo de cada caso.
2. Posição salva na vila antiga cai em parede/portal da praça nova: `layoutVila` zera a posição uma vez.
3. Itens pendentes no chão do mapa do chefe (`*Pendente`): a arena reinicia e o chefe renasce no lugar; o drop
   não pode ficar "embaixo" do chefe nem sumir. Ver D2.
4. Modo dev não salva (`SceneTravel.save` ignora `devMode`): "destravar todas" vale só na sessão. É o esperado.
5. Tirar `dragaoDerrotado`/`velakDerrotado` quebraria saves e testes: não tire neste marco.

**GameScene / UIScene**
6. As regras de portal (linhas ~320 e ~528) e a morte (~429–435) estão no `GameScene`: trocar por
   `arenaGate.pode(destino)` e `arenaRun.heroiCaiu()`; o resto vai para `wiring/arenaWiring.ts`. Meta: o arquivo
   **diminui**. O `UIScene` também diminui (barra e mapa M saem para `src/ui/`).
7. Morte durante a entrada do chefe ou com o portal de volta aberto: `ArenaRun` ignora eventos depois de `vitoria`
   e durante `transitioning`.

**Chefes enormes**
8. Alcance e colisão hoje supõem 1 tile (+ gambiarra de alcance 2). Com `area` 3×3 ou 4×4: usar `tileWidth/tileHeight`
   do grid-engine e `bossFootprint` em todo `distance(...)` que envolva o chefe (`PlayerCombat` ~146, ~232, ~268, ~333;
   `VelakFight` teleporte; marcação no chão do `DragonFight`). Teste de alcance com chefe 3×3.
9. Escala só inteira (2×, 3×), senão `arte:check`/pixel art quebram. Vista interna é 480×270: um sprite de 160 px a
   3× já passa da largura da tela. Começar em 2× e ajustar no F10.
10. Retângulo de clique fixo (`Rectangle(10, 4, 140, …)` no `WorldSceneSetup`) e `offsetY: 12` precisam vir da config.

**Mapas e arte**
11. Fundos pintados (`fundo-<mapa>`) têm 1376×768 px (43×24 tiles). Mapa ampliado não é coberto: no Marco A, os mapas
    grandes usam só tiles (o fundo pintado vira opcional se a textura existir).
12. `npm run smoke` hoje testa troca de mapa pelas bordas/teleporte: atualizar para "portal da praça → arena → F8 sala
    do chefe → voltar".
13. Proibido asset do Tibia; a imagem de referência do troll é só referência visual (não copiar, não pôr no jogo).

## 7. Decisões que são do usuário (recomendação entre parênteses)

- **D1. Nome e título do Troll-chefe** (provisório: "GRAKKAR", "O Troll do Gelo Eterno").
- **D2. Recompensa e itens pendentes** (recomendo: o item único vai **direto para a mochila** na primeira vitória;
  se a mochila estiver cheia, cai ao lado do portal de volta. Migração: `*Pendente` = true vira o item na mochila).
- **D3. Repetir arena vencida** (recomendo: pode repetir; repete XP e ouro, nunca o item único).
- **D4. Item do Troll** (recomendo: um item existente como `alabarda` até haver um escudo raro novo).
- **D5. Penalidade ao morrer na arena** (recomendo: nenhuma no Marco A; a etapa 2.4 decide depois).
