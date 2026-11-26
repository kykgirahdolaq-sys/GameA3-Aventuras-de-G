# Molde: como criar a arena N e o chefe N (portais 4 a 12)

> Vale depois do Marco A pronto (moldes A.2 e A.3 no código). Desenho técnico: `docs/planos/marco-a-arenas.md`.
> Uma arena nova = **um mapa + uma entrada em `arenas.ts` + uma em `chefes.ts` + stats em `world.ts`**.
> Se precisar mexer em `GameScene`, `UIScene`, `WorldSceneSetup` ou `SceneCombat` para uma arena nova,
> o molde está furado: pare e chame o Arquiteto.

Exemplo usado abaixo: arena 4, `glacial`, chefe `dragao-glacial` (os nomes reais são decisão do usuário).

## Divisão
| Passo | Quem |
|---|---|
| 1 mapa, 6 sprite, 9 barra/entrada visual | G-Front |
| 2–5 config e stats, 7 fases, 10 teste, 11 F8 | G-Back |
| 12 conferência | G-QA |

## 1. Mapa (Tiled)
- Copie um mapa de arena pronto (`public/assets/maps/ruinas.json`) para `public/assets/maps/<mapa>.json`.
- Tamanho de referência: o das arenas do Marco A (área dos monstros ~60%, corredor, sala do chefe ~30×20 tiles).
- Camadas obrigatórias: `chao`, `objetos` (colisão com `ge_collide`), `acima`, `monstros`, `arena`.
- Camada `arena`: `entrada` (ponto), `passagem` (retângulo), `sala-chefe` (retângulo), `chefe` (ponto),
  `saida` (ponto). Sem `portais` nas bordas.
- Camada `monstros`: um objeto por monstro comum (nome = espécie de `world.ts`). O chefe **não** vai aqui.
- A sala do chefe precisa caber a `area` do chefe com folga de 3 tiles em volta; o ponto `chefe` fica dentro da
  `sala-chefe` (o código encosta a área do chefe dentro da sala).
- O `BootScene` não precisa de mudança: ele carrega, para cada chave de `maps` (`world.ts`),
  `maps/<mapa>.json`, `audio/tema-<mapa>.ogg`, `arte/<mapa>.png` e `arte/<mapa>-mini.png`. **Os quatro arquivos
  precisam existir** (arquivo faltando = erro no console = smoke falha).
- Visão: a tela mostra ~15×8 tiles. O herói entra na sala longe do ponto `chefe` (8–12 tiles nas 3 arenas atuais);
  a entrada do chefe só fica visível com a pendência P2 resolvida (câmera vai até o chefe).

## 2. Mapa na config
- `src/config/world.ts`: `maps.<mapa> = 'Nome da região'`. Nunca renomeie um id existente (está no save).
- `src/config/visual.ts`: entrada do mapa novo (cor da borda, atmosfera).

## 3. Arena na config
Em `src/config/arenas.ts`, acrescente ao tipo `ArenaId` e à lista `arenas`:
```ts
{ id: 'glacial', ordem: 4, nome: 'Geleira Uivante', mapa: 'glacial', chefe: 'dragao-glacial',
  recompensa: { ouro: 400, xp: 500, itemPrimeiraVez: 'lanca-gelo' } }
```
Em `portaisDaPraca`, troque o lugar 4 de "em breve" para `arena: 'glacial'`. A ordem define o desbloqueio
(vencer a 3 abre a 4); não precisa de outro código.

## 4. Stats do chefe
`src/config/world.ts`, em `enemies`: `'dragao-glacial': { name, health, damage, speed, sight, xp, gold }`.
Siga a curva: vida e dano um degrau acima do chefe anterior (números finais são decisão do usuário).

## 5. Chefe na config
Em `src/config/chefes.ts`, acrescente ao tipo `BossId` e ao registro `chefes`:
```ts
'dragao-glacial': {
  id: 'dragao-glacial', especie: 'dragao-glacial', nome: 'NOME', titulo: 'O Dragão Glacial',
  textura: 'dragao-glacial', escala: 2, area: { largura: 4, altura: 3 },
  fases: [{ aPartirDe: 1 }, { aPartirDe: 0.6, danoMult: 1.2 }, { aPartirDe: 0.25, velocidadeMult: 1.3 }],
  entrada: { tipo: 'queda', duracaoMs: 1400 }, saida: { tipo: 'dissolver', duracaoMs: 900 },
  cor: { barra: 0x8fd3ff, titulo: 0xd8f1ff }, cerebro: 'basico',
  offsetY: 4,                                            // px, ajuste fino dos pés do sprite
  clique: { x: 5, y: 4, largura: 54, recuoBaixo: 8 }     // área de clique na textura, antes da escala
}
```
- `escala` sempre inteira. `area` em tiles = colisão e alcance; confira que o sprite cobre a área.
- `offsetY` e `clique` são obrigatórios: copie os do `troll-chefe` (quadro 64×64) e ajuste no jogo.
- `cerebro`: use `'basico'` até a mecânica única do chefe ser pedida (ela vira um cérebro novo em `src/systems/`).

## 6. Sprite do chefe
- Pixel art na paleta do jogo (`public/assets/paleta.png`), fundo transparente, mesmo formato de quadros do
  `pacotes/troll-chefe.png`.
- Proibido asset/nome do Tibia. Arte de terceiros: crédito em `public/assets/characters/CREDITS.txt`.
- Registre em `src/config/texturas.json`: `"<textura>": ["pacotes/<arquivo>.png", larguraQuadro, alturaQuadro]`.
  O `BootScene` para o jogo com erro se um chefe da config não tiver textura. Rode `npm run arte:check`.
- Se a arte boa ainda não existe: esboço simples + prompt do Nano Banana em `docs/arte/` (regra do plano).

## 7. Fases
- 1 a 4 entradas em `fases`, em ordem decrescente de `aPartirDe` (a primeira é sempre `1`).
- As marcas da barra saem sozinhas destas frações. Teste: cada fase começa na fração certa (passo 10).

## 8. Entrada e saída
- Só config: `entrada.tipo` (`queda`, `surgir`, `rugido`) e `saida.tipo` (`desabar`, `dissolver`) + duração.
- Durante a entrada o chefe é invulnerável e não ataca; a barra aparece no fim da entrada.
- Tipo novo de animação = função nova em `src/ui/BossCinematics.ts` (G-Front), nunca no `GameScene`.

## 9. Barra
- Nada a fazer além de `nome`, `titulo` e `cor`: `src/ui/BossBar.ts` lê o `BossStatus`.
- Confira no jogo que nome e título cabem (480 px de largura interna).

## 10. Teste (vitest)
`src/systems/moldeArenas.test.ts` roda sozinho para cada arena de `arenas` (não precisa escrever caso novo):
objetos da camada `arena`, chefe em `chefes.ts` com espécie e textura, `escala` inteira, `fases` válidas
(1–4, decrescentes, começam em 1), itens da recompensa existem, praça com o portal no lugar certo.
O desbloqueio pela `ordem` está em `arenaProgress.test.ts`. Ainda **não** coberto: "a sala cabe a `area` do chefe"
e "o `chefe` está dentro da `sala-chefe`" (pendência P4): confira à mão até entrar no teste.

## 11. Atalho F8
**Hoje não é automático** (pendência P1): `src/ui/DevToolsPanel.ts` tem os rótulos dos mapas fixos
(`Arena 1..3`) e botões "Testar Varkhaz/Velak"; `SceneDev.devTravel` tem entradas fixas de `cume`/`sonho`.
Até P1 ser resolvida, a arena nova exige mexer nesses dois arquivos. Confira "Sala do chefe", "Matar chefe" e
"Destravar todas".

## 12. Pronto quando
- `npm test`, `npm run build`, `npm run arte:check`, `npm run smoke` passando; `git diff --check` limpo.
- Jogando: portal da praça abre só depois da arena anterior; passagem abre ao matar todos; entrada, fases, barra e
  saída do chefe funcionam; vitória dá recompensa, portal de volta e destrava a próxima; morrer volta à vila e
  a arena reinicia.
- Save antigo carrega. Checklist da arena marcado em `MECANICAS-FALTANTES.md` com o hash.

## Pendências conhecidas do molde (revisão final do Marco A, 26/11/2026)
Resolver antes da arena 4:
- **P1 (Front + Back):** F8 gerado a partir de `arenas` (grade que cabe 12) e `devTravel` sem entradas fixas.
- **P2 (Front):** entrada do chefe fora da tela: `BossCinematics.entrada` leva a câmera até o chefe e volta ao herói.
- **P3 (Back):** item único com mochila cheia: só `brasa`, `espada-fogo-dourado` e `adaga-sonho` têm `*Pendente`
  no save; o item de uma arena nova que ficar no chão e não for pego se perde. Trocar os três booleanos por uma
  lista genérica de itens pendentes (com migração).
- **P4 (Back):** `moldeArenas.test.ts` conferir que o `chefe` está na `sala-chefe` e que a sala cabe a `area` + 3.
