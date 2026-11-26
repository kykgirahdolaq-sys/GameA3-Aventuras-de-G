# Plano de desenvolvimento – Aventuras de G

> **Para o Codex:** este é o plano mestre do jogo. Leia junto com o `AGENTS.md` antes de cada tarefa.
> O passo a passo detalhado do que falta (mecânicas, conteúdo e polimento) está em
> [`MECANICAS-FALTANTES.md`](MECANICAS-FALTANTES.md). Trabalhe **uma etapa por vez**, na ordem dos marcos.
>
> Documento montado em 25/11/2026 a partir do repositório (versão 0.9.0, commit `08a3d60`) e do
> histórico de todos os chats do projeto, que serão apagados. Tudo o que importava neles está aqui
> ou em `docs/prompts/`.

---

## 1. Visão do jogo

- **Gênero:** RPG 2D de visão de cima (3/4), em pixel art, com movimento em grade tile a tile, no
  estilo dos RPGs online clássicos. Herói: um guerreiro.
- **Tom e estilo:** fantasia medieval sombria e épica. Pixel art nítido, paleta mestra de 58 cores
  (`public/assets/paleta.*`), luz vinda de cima à esquerda e contorno colorido (nunca preto puro).
  As regras completas estão em `docs/arte/biblia-visual.md`.
- **Visão nova (aprovada pelo usuário em 26/11/2026): jogo de arenas com chefes.** A vila vira a
  **Vila de Adriel** (id `cidade`), com uma **praça de 12 portais**: 3 ativos e 9 trancados ("em breve").
  Cada portal leva a uma **arena instanciada e espaçosa** (ao entrar tudo renasce): área dos monstros →
  passagem que só abre quando todos morrem → sala do chefe → luta. **Vencer** dá recompensa, abre um portal
  de volta e destrava a próxima arena (salvo no save). **Morrer** volta à vila e a arena reinicia.
  Não existe mais caminho pelas bordas entre os mapas.
- **Chefes enormes**, cada um com barra própria (nome, título, marcas de fase), animação de entrada e de
  saída e de 1 a 4 fases configuráveis. A mecânica única de cada chefe fica para depois (por ora, os ataques
  atuais). Gráfico provisório: o foco é código robusto e mecânica.
- **Jornada por portais:**

  | Portal | Arena (mapa) | Chefe |
  | --- | --- | --- |
  | 1 | Cripta (`ruinas`) | Troll (visual novo: troll gigante de pele azul, cristais de gelo, machado com cabeça de dragão de gelo) |
  | 2 | Pico das Cinzas (`cume`) | Varkhaz, o Dragão das Cinzas (mesmo visual, maior) |
  | 3 | Covil do Sonho (`sonho`) | Velak, o Dragão do Sonho (mesmo visual, maior) |
  | 4–12 | trancados, "em breve" | a definir (molde em `docs/planos/molde-arena-chefe.md`) |

- **Jornada antiga (até v0.9.0, substituída pelo Marco A):** Vila do Carvalho → Cripta do Vigia → Pico das
  Cinzas (Varkhaz) → Covil do Sonho (Velak), regiões ligadas pelas bordas.
- **Velak (chefe final):** o dragão do sonho, enorme e terrível. Quando o corpo morre, sai dele um
  espírito maligno com uma capa gigantesca que solta fumaça preta e empunha a lendária
  **Adaga do Sonho**. No jogo, a luta ficou com quatro fases.
- **Ambições citadas nos chats** (ainda não feitas):
  - mais chefes dragões da mesma "família": glacial, peçonhento, da tempestade, rochoso, sombrio e
    dourado (este como chefe secreto) — candidatos aos portais 4 a 12;
  - ~~o troll como mini-chefe~~ (virou o chefe da arena 1 no Marco A);
  - um catálogo maior de espadas, escudos, lanças e arcos, com raridades;
  - uma barra de chefe ornamentada, em camadas;
  - multiplayer de verdade, com Colyseus. Hoje o servidor só sincroniza a presença e a posição.
- **Proibido:** usar assets, nomes ou mapas do Tibia (são da CipSoft). Pode haver mecânicas parecidas,
  mas nada de gráficos ou mapas deles.

## 2. Estado atual (v0.9.0)

| Área | O que existe |
| --- | --- |
| Base técnica | Phaser 3.90, TypeScript, Vite 7, grid-engine 2.48.2, phaser3-rex-plugins, mapas do Tiled e app de desktop em Electron 45. Resolução interna de 480×270 com zoom inteiro. |
| Mapas | 4 regiões ligadas pelas bordas (`cidade`, `ruinas`, `cume`, `sonho`), cada uma com fundo pintado, colisão `ge_collide`, camadas `chao/objetos/acima`, tiles animados e mapa geral (M). O Marco A troca as bordas pela praça de portais. |
| Herói | Andar em grade com fila de entrada, esquiva (Shift), ataque por clique ou Espaço com recarga compartilhada de 0,5 s, alvo com o botão direito e as habilidades 1–4 (Golpe pesado, Lâmina de vento, Investida e Golpe final), que gastam mana. |
| Progressão | Nível e XP (`requiredXp = 60 + (n-1)·30`). Vida máxima de `48 + (n-1)·12`, dano de `8 + (n-1)·3 + armas`. Mana fixa em 24. Regenera +1 de mana e +1 de vida (fora de combate) por ciclo. |
| Inimigos | Rato, goblin, esqueleto, lobo, orc e troll, **um de cada, todos na Cripta**. Avisam o tile do ataque antes do golpe. Ao morrer, não reaparecem enquanto você está no mapa. |
| Chefes | Varkhaz (2 fases, arena e marcação no chão) e Velak (4 fases, teleporte, eco dos ataques e trilha musical por fase). |
| Itens | 13 itens: 8 armas (3 à distância) e 5 peças de armadura. Seis slots: elmo, armadura, arma, escudo, calças e botas. Mochila com 20 espaços. Seis munições (fogo, gelo, veneno etc.). Drop aleatório de 65% vindo do estoque do mercador. |
| Lojas | Alda (mercador: armaduras) e Bram (ferreiro: armas e munição). Comprar e vender. |
| NPCs | Alda, Bram e o guarda, que só aparece e **não tem função**. Não há diálogos. |
| Save | localStorage (`aventuras-de-g:1`) a cada 10 s, ao sair e depois de ações importantes. Ao morrer, você acorda na vila sem penalidade. |
| Áudio | Trilha por região, música do Velak por fase e efeitos WAV de combate (gerados com jsfxr e ZzFX). |
| Visual | Atualização gráfica das fases Arte 0–7 concluída: paleta, atlas, luz, partículas, HUD 9-slice, opções de qualidade, F10 com Tweakpane, FPS e regressão visual. |
| Dev | Modo dev: invulnerável, F8 (teleporte, chefes, catálogo de itens) e F9 (voo). |
| Online | `npm run online` (Colyseus) sincroniza só a presença e a posição. Combate, inventário e progresso são locais. |
| Ferramentas | `arte:check/paleta/atlas/capturas/diff/mapas/efeitos/fps`, mais `Instalar-Rapido.cmd` (atualização rápida) e o instalador NSIS. |

## 3. Como trabalhar (regras do fluxo)

1. **O Codex desenvolve** (código, mapas, assets, testes, commit e push). **O Claude** só instala a
   versão publicada (`Instalar-Rapido.cmd /auto`) e escreve prompts. Veja `AGENTS.md` e `CLAUDE.md`.
2. **Uma tarefa por vez.** Prompts grandes geram mais erros. Cada etapa de `MECANICAS-FALTANTES.md`
   vira uma tarefa, um commit e um push.
3. **Definição de pronto** de toda etapa:
   - `npm run build` passa sem erros;
   - `npm run arte:check` passa quando a etapa mexe em arte;
   - o jogo foi testado de verdade (`npm run dev` ou Playwright) no fluxo afetado;
   - o save antigo continua carregando (migração no `progress.ts`, sem perder progresso);
   - o modo dev ganhou o atalho necessário para testar a novidade (por exemplo, no painel F8);
   - o README e este plano foram atualizados (marque a etapa como feita em `MECANICAS-FALTANTES.md`);
   - o commit é descritivo e o push foi confirmado no remoto.
4. **Números de balanceamento** ficam em `src/config/` (nunca espalhados no `GameScene.ts`).
5. **O `GameScene.ts` já tem cerca de 1.450 linhas.** Toda mecânica nova vai para `src/systems/` ou
   `src/entities/`. O `GameScene` só conecta as peças.
6. **Arte que o Codex não conseguir fazer bem** não vira placeholder feio. O Codex mantém o asset atual,
   escreve o prompt do Nano Banana em `docs/arte/` e deixa o código pronto para receber o PNG.
7. **Licenças:** registre a origem e os créditos de todo asset ou código de terceiros em
   `public/assets/characters/CREDITS.txt`. É obrigatório para os sprites LPC.

## 4. Marcos (roadmap)

A ordem importa: cada marco se apoia no anterior. O detalhe de cada item está em
`MECANICAS-FALTANTES.md`. Ordem atual: **Marco A (Arenas) → Marco 2 → Marco 3 …**; o Marco 1 (polimento)
pode correr em paralelo quando não tocar nos mesmos arquivos.

### Marco A: Arenas (prioridade; vem antes do Marco 2)
- A.0 Visão, plano e molde (feito). A.1 Vila de Adriel e praça dos 12 portais, sem troca pelas bordas.
  A.2 Molde de arena (dados em `src/config/arenas.ts`). A.3 Molde de chefe (barra, entrada/saída, 1–4 fases,
  escala enorme). A.4 As 3 arenas e o Troll-chefe. A.5 Save, atalhos F8 e testes.
- Plano técnico: `docs/planos/marco-a-arenas.md`. Arenas 4 a 12: `docs/planos/molde-arena-chefe.md`.

### Marco 1: Polimento do que já existe (prompts prontos)
- 1.1 Movimento fluido de todos os personagens (`WalkAnimator`, câmera, interpolação online).
- 1.2 Gráfico e animações de ataque das armas (arma em mão 1:1, camadas por direção, escudo único).
- Os dois prompts completos estão em `docs/prompts/movimento-fluido-e-armas.md`. Rode-os nessa ordem.

### Marco 2: Núcleo de RPG (o que falta para o jogo "ter loop")
- Consumíveis (poções de vida e mana) e barra de atalhos.
- Reaparecimento de monstros, áreas de caça e penalidade leve ao morrer. **Muda com o Marco A:** a arena já
  reinicia a cada entrada e a morte já volta à vila; sobra a penalidade e, se o usuário quiser, caça fora das arenas.
- Mana e atributos que crescem com o nível, com tela de status completa.
- Tabelas de loot por monstro, raridade dos itens e ouro com uso real.
- Diálogos de NPC (o guarda ganha função) e sistema de missões. **Muda:** a linha principal segue a ordem
  das arenas.

### Marco 3: Conteúdo e progressão
- ~~Povoar as regiões com grupos de monstros (3.1)~~ **sai**: os monstros de cada arena são distribuídos na A.4.
- ~~Troll como mini-chefe (3.2)~~ **sai**: o Troll é o chefe da arena 1 (A.4); a mecânica única dele vira tarefa
  própria depois.
- Forja de Bram: melhorar armas (o README já promete "prepare sua arma na forja").
- **Muda:** "novas regiões e dragões" vira **nova arena + chefe por portal (4 a 12)**, seguindo o molde.
- Mecânica única de cada chefe (Troll, Varkhaz, Velak e os novos), uma tarefa por chefe.
- Pós-jogo: revisar quando houver 12 arenas (o fim deixa de ser o Velak).

### Marco 4: Interface e qualidade de vida
- Barra de chefe em camadas (arte do Nano Banana; **muda:** a barra genérica já nasce na A.3), tooltips
  comparativos e opções de controle.
- Tutorial inicial curto, diário de missões e indicadores no minimapa (**muda:** o minimapa da arena mostra
  passagem e sala do chefe).
- Vários slots de save e exportar ou importar o save.

### Marco 5: Online de verdade (só depois que o single player estiver redondo)
- Servidor autoritativo com Colyseus para monstros, dano e drops.
- Grupo (party), chat e troca de itens. Persistência no servidor.

### Marco 6: Lançamento
- Balanceamento completo, testes automatizados do loop principal e build do instalador.
- Tela de créditos completa e página do jogo.

## 5. Ferramentas e repositórios de referência (vindos dos chats)

Já instaladas no projeto: sharp, image-q, pngjs, UPNG.js, free-tex-packer-core,
phaser-animated-tiles, Playwright, pixelmatch, Tweakpane, stats.js, jsfxr, ZzFX, node-web-audio-api
e wavefile.

Consulte antes de implementar:

| Para quê | Repositório |
| --- | --- |
| Base do jogo | https://github.com/phaserjs/phaser · https://github.com/Annoraaq/grid-engine · https://github.com/mapeditor/tiled · https://github.com/rexrainbow/phaser3-rex-notes |
| Exemplos de RPG/MMO para estudar (sem copiar arte) | https://github.com/RSamaium/RPG-JS · https://github.com/damian-pastorini/reldens (Phaser + Colyseus: combate, inventário e servidor) · https://github.com/Kaetram/Kaetram-Open (MPL-2.0: código copiado continua aberto) |
| Sprites e animação | https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator · https://github.com/bluecarrot16/lpctools · https://github.com/aseprite/aseprite · https://github.com/LibreSprite/LibreSprite · https://github.com/Orama-Interactive/Pixelorama · https://github.com/piskelapp/piskel · https://github.com/phaserjs/examples |
| Áudio | https://github.com/chr15m/jsfxr · https://github.com/KilledByAPixel/ZzFX · https://github.com/keithclark/ZzFXM · https://github.com/Tonejs/Tone.js · https://github.com/Tonejs/Midi · https://github.com/scribbletune/scribbletune · https://github.com/FluidSynth/fluidsynth · https://github.com/rochars/wavefile · https://github.com/eugeneware/ffmpeg-static |
| Online | https://github.com/colyseus/colyseus |

Cuidados levantados nos chats:
- O **audiocraft/MusicGen** não pode ser usado em projeto comercial. O stable-audio-tools e o
  audiocraft exigem Python e placa de vídeo.
- O **html5-tibia-engine** não tem licença e o **opentibiabr/canary** é GPL. Sirvam só para estudar a lógica.
- O **Pixel Agents** não serve para o jogo (é um escritório de agentes de IA).

## 6. Prompts e documentos guardados

| Arquivo | Conteúdo |
| --- | --- |
| `docs/prompts/movimento-fluido-e-armas.md` | Os dois prompts pesados do Marco 1, ainda não executados. |
| `docs/prompts/nano-banana-assets.md` | Prompts de sprites por entidade e o prompt mestre do modo agente: personagens, monstros, 7 dragões, itens, interface e barra de chefe. |
| `docs/arte/velak-prompts.md` | 26 prompts de arte do Velak, do espírito e da Adaga do Sonho. |
| `docs/arte/atualizacao-grafica-prompts.md` | Arte de substituição que ainda precisa de desenho: tilesets por região, folhas de 56 quadros e chefes. |
| `docs/arte/biblia-visual.md`, `diagnostico-grafico.md`, `validacao-grafica.md`, `ferramentas.md` | Regras e resultados da atualização gráfica. |
| `PROMPT-CODEX.md` | Prompt antigo do launcher. A instalação atual usa `Instalar-Rapido.cmd`. |

**Dica do Nano Banana:** gere primeiro a ficha ou o personagem-âncora e anexe-o (com `paleta.png`) em
todos os pedidos seguintes. Fundo magenta `#FF00FF`. Reduza com *nearest neighbor* para 64 px
(personagens), 96 px (troll), 128–192 px (dragões) e 32 px (ícones).
