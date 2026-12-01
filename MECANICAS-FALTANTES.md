# Passo a passo: o que falta no jogo

> **Decisão do usuário:** o online NÃO fará parte do jogo final (só single player). Se voltar, a etapa é refeita do zero.

> Execute **uma etapa por vez**, na ordem. Ao terminar, troque `[ ]` por `[x]` na etapa e anote o hash do commit.

---

## Marco A: Arenas (vem antes do Marco 2)

> Visão aprovada pelo usuário em 26/11/2026: o plano prevê 12 portais na Vila de Adriel. Cada portal leva a
> uma arena instanciada (monstros → passagem → chefe). Plano técnico: `docs/planos/marco-a-arenas.md`.
> Arenas 4 a 12: `docs/planos/molde-arena-chefe.md`. Gráfico provisório: o foco é código robusto e mecânica.
> Regras de todas as etapas: `GameScene`/`UIScene` não crescem, números em `src/config/`, save antigo carrega.

### [x] A.0 Visão, plano e molde
- **Resumo:** documentação e plano técnico (este bloco, o plano mestre, os dois planos em `docs/planos/`).

### [x] A.1 Vila de Adriel e portais das arenas (2a2ca6e, fa51bef, 72d675d)

- A vila nos penhascos ocupa 65 × 37 tiles e mantém o identificador `cidade`. A loja e a forja ficam no largo. As escadas à direita levam aos três arcos animados.
- O primeiro arco leva à Cripta de Grakkar. Vencer a Cripta abre o Pico das Cinzas, de Varkhaz. Vencer o Pico abre o Covil do Sonho, de Velak. Uma arena vencida pode ser repetida.
- O mapa geral (**M**) mostra o estado das três arenas e os nove espaços “Em breve”. As arenas 4 a 12 continuam previstas na etapa 3.5.
- A migração para o layout 3 reposiciona na vila quem salvou no traçado antigo e preserva as vitórias registradas.

### [x] A.2 (e8b1c8e, 3538d09) Molde de arena
- **Resumo:** arena orientada a dados (`src/config/arenas.ts` + camada `arena` no Tiled: `entrada`, `passagem`,
  `sala-chefe`, `chefe`, `saida`). Fluxo: portal → área dos monstros → passagem que abre ao matar todos → sala do
  chefe (entrar dispara o chefe) → luta → **vitória** (recompensa, portal de volta para a vila, próxima arena
  destravada no save) ou **morte** (volta à vila, a arena reinicia). Instanciada: ao entrar tudo renasce. Save
  aberto dentro de uma arena carrega na vila. Usa os mapas no tamanho atual (ampliar é A.4).
- **Arquivos prováveis:** Back: `src/systems/ArenaRun.ts`, `src/systems/wiring/arenaWiring.ts`, `SceneCombat.ts`
  (morte do chefe vira evento), `GameScene.ts` (morte do herói vira `arenaRun.heroiCaiu()`), `progress.ts`.
  Front: camada `arena` em `ruinas.json`, `cume.json`, `sonho.json`; visual da passagem (fechada/abrindo) e do
  portal de volta.
- **Aceite:** teste do `ArenaRun` com host falso cobre os 5 estados e a morte em cada um; passagem só abre com
  todos os monstros mortos; vencer grava `arenasVencidas` e destrava a próxima; morrer e voltar recria monstros e
  chefe; nenhum `if` com nome de arena ou chefe no `GameScene`.

### [x] A.3 (7b4f06c, 8a182d1) Molde de chefe
- **Resumo:** chefe orientado a dados (`src/config/chefes.ts`): barra própria (nome, título, vida, marcas de fase,
  cor), animação de entrada ao aparecer (invulnerável durante ela) e de saída ao morrer, 1 a 4 fases configuráveis
  pela fração de vida, escala enorme (inteira) com colisão e alcance coerentes com a área em tiles. Varkhaz e Velak
  passam pelo molde mantendo os ataques atuais (`DragonFight`, `VelakFight` viram "cérebros").
- **Arquivos prováveis:** Back: `src/systems/BossEncounter.ts`, `src/systems/bossFootprint.ts`, `SceneGetters.ts`
  (`BossStatus` genérico), `PlayerCombat.ts`/`EnemyCombat.ts` (alcance pela área), `WorldSceneSetup.ts` (cria o
  chefe pela config). Front: `src/ui/BossBar.ts` (substitui a barra do Varkhaz e o `VelakHud`),
  `src/ui/BossCinematics.ts` (tira o véu de `SceneVisuals.updateBossVisuals`), `UIScene.ts`.
- **Aceite:** os dois chefes atuais usam a mesma barra e a mesma entrada/saída; mudar `fases` na config muda as
  marcas e as trocas de fase sem tocar em código; um chefe 3×3 é atingido de qualquer tile vizinho da área e não
  atravessa paredes; `isBoss` e `bossStatus` não citam espécies; `UIScene` encolhe.

### [x] A.4 (5082d47, e6f853f, da386e5) As 3 arenas
- **Resumo:** ampliar `ruinas` (Cripta), `cume` (Pico das Cinzas) e `sonho` (Covil do Sonho) para arenas
  espaçosas (área dos monstros, corredor, sala do chefe), distribuir os monstros existentes (proposta: Cripta =
  rato, goblin, esqueleto; Pico = lobo, orc, goblin; Covil = esqueleto, orc, troll comum) e criar o **Troll-chefe**
  da Cripta (troll gigante de pele azul, cristais de gelo, cabelo e barba pretos, presas, correntes, machado com
  cabeça de dragão de gelo; referência `docs/arte/referencias/troll-arena/troll-referencia.jpg`; esboço simples
  vale). Varkhaz e Velak só mudam de tamanho. Mapas grandes usam só tiles (o fundo pintado não cobre).
- **Arquivos prováveis:** Front: os 3 mapas `.json`, sprite do Troll-chefe + `BootScene.ts`,
  `CREDITS.txt` se houver terceiros. Back: `src/config/arenas.ts`, `chefes.ts`, `world.ts` (`troll-chefe`),
  `WorldSceneSetup.ts` (fundo pintado opcional).
- **Aceite:** as 3 arenas jogáveis do portal até a vitória; `arte:check` e `arte:fps` passando; nome, título,
  recompensa e números do Troll vêm só da config (nome final é decisão do usuário).

### [x] A.5 Save e qualidade
- **Resumo:** fechar a migração (`arenasVencidas`, `layoutVila`, itens pendentes `*Pendente` conforme a decisão
  D2 do plano técnico), atalhos F8 (ir a cada arena, ir direto à sala do chefe, destravar todas), testes novos e
  smoke atualizado (portal da praça → arena → sala do chefe → volta).
- **Arquivos prováveis:** Back: `progress.ts`, `arenaProgress.ts`, `SceneDev.ts`, `scripts/smoke-jogo.mjs`,
  testes `*.test.ts`. Front: `src/ui/DevToolsPanel.ts`.
- **Aceite:** testes de desbloqueio, do molde de arena (estados e config válida dos 3 mapas), do molde de chefe
  (fases, footprint) e da migração (save sem nada, com Varkhaz, com Velak, salvo dentro de arena, com item
  pendente); `npm test`, `build`, `smoke`, `arte:check` passando; revisão final do Arquiteto `PRONTO`.

### [x] A.6 Refino da Vila de Adriel (arte e colisão) (e73d21f)
- **Resumo:** praça de pedra com variações, musgo e caminho marcado; 3 portais reconhecíveis de longe com sinal de aberto, trancado e vencido; casas com adereços e placas, NPCs na frente do próprio prédio; janelas e lanternas acesas, fumaça na forja, bandeiras; bordas fechadas, casas com colisão; minimapa e guia visual (Vila de Adriel).
- **Arquivos:** `scripts/arte/vila-adriel.mjs`, `public/assets/arte/vila-*.png`, `public/assets/maps/cidade*.json`, `src/ui/PortalPlaza.ts`, `src/ui/VilaAmbiente.ts`, `docs/arte/biblia-visual.md`, roteiro `scripts/roteiros/A.6-front.mjs`.
- **Aceite:** roteiro A.6 (praça, portais, forja, mercado; casa e borda barram o herói; save antigo mostra portal vencido e abre; volta da arena nasce livre) + `npm run revisar`.

---

## Marco 1: Polimento do que já existe

### [x] 1.1 (a7ba2d9) Movimento fluido
Veja os requisitos desta etapa na descrição acima.
- **Resumo:** sem pausa entre tiles, animação de passos pela distância (`src/systems/WalkAnimator.ts`),
  números em `src/config/movimento.ts`, câmera sem tremido, monstros sem pés deslizando e interpolação
  dos jogadores online.
- **Aceite:** o teste `npm run arte:movimento` falha antes e passa depois. O visual parado não muda
  (`arte:diff`).

### [x] 1.2 Gráfico e ataque das armas (conferida; `arte:armas` consertado, 5fdd10d)
Use o prompt completo **"2. Gráfico das armas"** do mesmo arquivo. Faça depois da etapa 1.1.
- **Resumo:** arma em mão na escala 1:1 (sem `setDisplaySize` fracionário nem rotação livre), camada
  atrás ou na frente do corpo conforme o quadro, um único escudo, animação de ataque por família de
  arma, dano e projétil saindo no quadro de impacto, ícones 16×16 legíveis e Adaga do Sonho no corpo
  do herói.
- **Aceite:** `npm run arte:armas` gera as pranchas e falha com escala não inteira, cor fora da paleta,
  arma descolada da mão ou escudo duplicado.

---

## Marco 2: Núcleo de RPG

### [x] 2.1 Consumíveis e barra de atalhos (303246d, e9437c1)
**Hoje:** não existe nenhum item de uso. A vida só volta +1 por ciclo fora de combate ou ao morrer.
- Novo tipo de item `consumivel` em `src/config/items.ts`: Poção de vida pequena e grande, Poção de
  mana e Antídoto (cura o veneno, que deve passar a afetar o herói também). Itens empilháveis
  (quantidade por espaço da mochila).
- Alda vende os consumíveis. Os monstros podem derrubá-los.
- Teclas (decisão do usuário, 26/11/2026): as **habilidades passam a ser 1, 2, 3, 4** (antes F1–F4;
  remapear tudo, inclusive ícones, legendas e dicas na tela). As **poções ficam numa barra de atalhos de
  5 espaços nas teclas F1–F5**. Arraste da mochila para o atalho.
- Recarga própria das poções (por exemplo, 1,5 s), separada da recarga de ataque.
- **Aceite:** usar uma poção cura, toca um som e um efeito, gasta uma unidade e salva. Funciona no
  catálogo do modo dev. Habilidades respondem a 1–4 e poções a F1–F5, sem conflito.
  **Save antigo:** não precisa ser mantido nesta etapa (decisão do usuário); o formato pode mudar e o
  usuário apaga o save antigo.

### [x] 2.2 Mana, atributos e tela de status (hashes 0d670c8 + 88796d1)
**Hoje:** `maxMana = 24` fixa. O nível só aumenta a vida e o dano. A defesa vem só dos itens.
- Mana máxima cresce com o nível (por exemplo, `24 + (n-1)·4`). Regeneração definida em `src/config/`.
- Ao subir de nível, o herói ganha **3 pontos** para distribuir em Força (dano), Vitalidade (vida),
  Espírito (mana e regeneração) e Agilidade (recarga da esquiva e chance de crítico). Os pontos são
  salvos no progresso.
- Tela de status (tecla **C**) com os atributos, o dano e a defesa calculados e o XP até o próximo nível.
- Efeito visual e sonoro ao subir de nível.
- **Aceite:** a fórmula de dano e defesa fica num lugar só (`src/systems/stats.ts`). Os valores
  aparecem iguais no HUD, na tela de status e no combate.

### [ ] 2.3 Reaparecimento de monstros e áreas de caça
> **Muda com o Marco A:** a arena já reinicia a cada entrada. Esta etapa fica só para áreas de caça fora das
> arenas (se o usuário quiser) ou reaparecimento dentro da arena; revisar antes de começar.

**Hoje:** as três arenas têm monstros comuns. Eles voltam quando o jogador entra novamente na arena. O reaparecimento por tempo continua pendente.
- Camada `monstros` do Tiled com objetos de **área de spawn** (retângulo + propriedades `tipo`,
  `quantidade`, `tempoRespawn`).
- O monstro morto reaparece depois do tempo definido, fora da visão do jogador e longe dele.
- Monstros presos à área (voltam se forem puxados para longe demais).
- **Aceite:** matar e esperar faz o monstro voltar. Trocar de mapa não duplica monstros. O FPS não cai
  (`arte:fps`).

### [x] 2.4 Morte com penalidade leve (Back 1e35371 + b608549, Front 7bb590b + correção 26ccf81)
> **Muda com o Marco A:** morrer na arena já volta à vila e reinicia a arena (A.2). Aqui fica só a penalidade.

**Hoje:** ao cair, você acorda na vila com tudo.
- Ao morrer: perde 10% do XP do nível atual (nunca perde nível) e 10% do ouro carregado (`src/config/death.ts`).
- Tela "VOCÊ MORREU" (letreiro em imagem, com música — 2.4b), com o botão **Voltar à vila**.
- Debuff **Marca da Queda**: ícone de caveira vermelha perto da barra de vida, sem efeito por enquanto, nenhuma poção
  remove, permanente; morrer de novo não duplica (`progress.debuffs`).
- Modo dev continua imortal (sem penalidade nem debuff). O chefe reinicia a luta como hoje.
- **2.4b (Front, e3c097e):** letreiro agora é a imagem do usuário sem fundo rosa (`public/assets/ui/letreiro-morte.png`, originais em `docs/arte/recebidos/tela-morte/`); a tela escurece aos poucos, o letreiro entra com fade+zoom e brilho pulsando, brasas; música `audio/morte.mp3` toca 1x por morte (respeita Som/Mudo); tempos em `telaMorte` (`src/config/death.ts`); `scripts/arte/letreiro-morte.py` refaz o recorte.
- **Aceite:** os números ficam em `src/config/`. Fechar o jogo durante a tela de morte não duplica
  nem apaga a penalidade.

### [x] 2.4c Áudio de chefes e Vila (0639045)
> Pedido: música da Vila e das lutas sem emenda, sons dos chefes e Velak com a música da fase 4.

- Vila de Adriel: Cântico das Ruínas em loop sem silêncio na volta. Arena do Varkhaz: rugido na entrada, música da luta em loop só na arena (para ao sair), som "Varkhaz Die" ao morrer.
- Velak: morte da forma de dragão da fase 1 toca o som próprio; o dragão não encolhe depois; fases 2, 3 e 4 tocam a música da fase 4.
- **Aceite:** roteiros `2.4c-front.mjs` e `2.4c-qa.mjs` passam no `revisar` e no instalado.

### [x] L.1 Launcher novo (pedido do usuário, 26/11/2026; ligada à 6.2; fazer antes da 2.5) — feito em 0f9d222 + 489e990 + 98e793b + 9aae2c4
- Launcher = app de desktop (Electron), janela gráfica simples com a arte do jogo (pixel art, logo, fundo).
- Mostra a versão do jogo, botão ATUALIZAR e, ao lado, botão JOGAR. Mensagens: "Verificando…", "Atualizando…",
  "Seu jogo está atualizado", erro amigável sem internet. Atualização vem do GitHub (kykgirahdolaq-sys/GameA3-Aventuras-de-G, main),
  reaproveitando scripts/atualizar-repo.mjs. Jogo aberto = ATUALIZAR desligado.
- Versão numa fonte única (package.json → config), igual no launcher e no menu do jogo (arquivo novo em src/ui/ ou src/config/).
- Jogar.cmd e Criar-Atalho.cmd abrem o launcher novo; o caminho antigo (scripts/launcher.mjs) continua como alternativa.
- **Aceite:** versão igual no launcher e no menu; "Seu jogo está atualizado" coberto em teste automático; save intacto.
### [ ] 2.5 Loot por monstro e raridade
**Hoje:** 65% de chance de derrubar um item aleatório do estoque do mercador.
- Tabela de loot por inimigo em `src/config/loot.ts` (item, chance e quantidade), incluindo ouro
  variável, munição e consumíveis.
- Raridades (comum, incomum, raro, épico e lendário) com cor no nome, borda no espaço e brilho no
  chão. Use as bordas de raridade já definidas na bíblia visual.
- Variação de atributos nos itens raros (por exemplo, +1 a +3 de ataque). Isso exige salvar instâncias
  de item, não só o `id`. **Faça a migração do save.**
- **Aceite:** cada inimigo tem um loot coerente com a região. O catálogo do modo dev permite gerar
  itens de cada raridade.

### [ ] 2.6 Diálogos de NPC
**Hoje:** Alda e Bram só abrem a loja, e o guarda não tem função.
- Sistema de diálogo em `src/systems/Dialogue.ts` com caixa de texto, retrato, opções de resposta e
  falas guardadas em `src/config/dialogos.ts`, em português.
- O guarda apresenta a história (a Cripta, Varkhaz e o sonho de Velak) e dá a primeira missão.
- Alda e Bram ganham falas antes da loja ("Negociar", "Conversar" e "Sair").
- **Aceite:** **E** ou um clique abrem o diálogo. Esc fecha. As falas mudam conforme o progresso
  (antes e depois de cada chefe).

### [ ] 2.7 Missões
- Sistema de missões (`src/systems/Quests.ts`): matar X, coletar Y, falar com Z e chegar a um lugar,
  com recompensas de XP, ouro e itens, guardadas no save.
- Diário de missões (tecla **J**) e marcador de objetivo no minimapa.
- Linha principal (**revisar com o Marco A**: passa a seguir a ordem das arenas da praça): guarda → vencer a
  Cripta (Troll) → vencer o Pico (Varkhaz) → vencer o Covil (Velak).
  Missões secundárias: caçar lobos para Alda, levar minério para Bram.
- **Aceite:** as missões avançam sozinhas pelos eventos de jogo, sem checagens espalhadas no
  `GameScene`. Saves antigos começam com as missões já cumpridas marcadas conforme
  `dragaoDerrotado/velakDerrotado`.

---

## Marco 3: Conteúdo e progressão

### [—] 3.1 Povoar as regiões (sai: absorvida pela A.4)
> **Sai com o Marco A:** não há mais regiões ligadas; os monstros de cada arena são distribuídos na A.4.
> Fica só a curva de dificuldade abaixo, que passa a valer por arena.

- Curva de dificuldade: o jogador chega a Varkhaz por volta do nível 6 e a Velak por volta do nível 10.
  Documente a curva em `docs/balanceamento.md`.

### [—] 3.2 Troll, o mini-chefe (sai: virou o chefe da arena 1 na A.4)
> **Sai com o Marco A:** o Troll é o chefe da Cripta. A mecânica única dele (ataque em área etc.) vira tarefa
> própria depois do Marco A. Texto antigo mantido só como ideia:

- O troll vira mini-chefe da Cripta: área própria, ataque em área com aviso no chão, barra de vida de
  chefe e recompensa garantida (por exemplo, um escudo raro).
- Reaparece só depois de um tempo longo ou uma vez por sessão.

### [ ] 3.3 Forja de Bram (melhoria de armas)
- A aba **Forja** na loja de Bram melhora a arma equipada de +1 até +5, gastando ouro e materiais
  (minério e escamas que os monstros derrubam).
- Chance de falha a partir de +3, sem destruir o item. O nível de melhoria aparece no nome e no tooltip.
- **Aceite:** o bônus entra na fórmula única de dano (etapa 2.2) e é salvo na instância do item (etapa 2.5).

### [x] 3.4a Árvore de habilidades, efeitos e ícones (c3e5c5c, b216b6f, 9702be8)

- **Árvore (K).** O jogador escolhe entre Guerreiro, Mago, Bruxo, Ladino e Arqueiro. Cada nível concede um ponto para aprender habilidades. Uma ultimate custa dois pontos e as demais habilidades custam um.
- **Progressão.** Quatro ativas base do caminho principal liberam sua evolução. Com seis ativas do caminho, abrem-se as passivas. Com oito, o jogador pode escolher uma híbrida. Com dez, pode aprender ultimates.
- **Equipamento.** Há quatro atalhos para ativas (**1–4**), três espaços de passivas e um atalho para a ultimate (**U**). A híbrida usa **H**, exceto Mago de Batalha, que modifica as magias automaticamente. A árvore pode ser redefinida fora de combate para devolver os pontos.
- **Arte no jogo.** As técnicas usam animações PixelFX em combate. Na árvore, 111 desenhos identificam as 132 habilidades das seis classes. Híbridas da mesma afinidade compartilham o desenho. O ícone da habilidade aparece na lista, no painel de detalhes e no atalho equipado.
- **Como conferir.** Abra **K**, selecione Corte de Guarda e equipe a técnica em **1**. Feche a árvore e confira o mesmo ícone no atalho. Use a técnica em combate para ver a animação do golpe.

### [ ] 3.4b Melhorias alternativas por habilidade

- Continua pendente a escolha entre duas melhorias para uma mesma técnica em determinados níveis. O exemplo previsto é escolher se a Investida atordoa o alvo ou o atravessa.

### [ ] 3.5 Nova arena e novo chefe (repita para cada portal, do 4º ao 12º)
> **Muda com o Marco A:** cada chefe novo é uma arena da praça e segue `docs/planos/molde-arena-chefe.md`.
> Quais chefes ocupam os portais 4–12 é decisão do usuário; os dragões abaixo são a ideia antiga.

Ordem sugerida, tirada dos chats: **Glacial → Peçonhento → Tempestade → Rochoso → Sombrio →
Dourado (secreto)**.

Cada chefe é uma tarefa própria. Cada um inclui:
- um mapa de arena no Tiled (camada `arena`) e a entrada em `src/config/arenas.ts`;
- uma trilha musical e uma atmosfera próprias;
- 2 ou 3 monstros comuns da região;
- uma luta de chefe pelo molde de chefe da A.3 (`src/config/chefes.ts` + cérebro próprio quando houver
  mecânica única);
- uma arma lendária de recompensa.



### [ ] 3.6 Pós-jogo
> **Muda com o Marco A:** o "fim" passa a ser o último portal ativo da praça; revisar quando houver 12 arenas.

- Depois de Velak: **Novo Jogo+** (inimigos mais fortes e loot melhor, mantendo o nível e os itens) ou
  arena de desafio com ondas de monstros e um placar local.

---

## Marco 4: Interface e qualidade de vida

> **Escopo:** esta atualização cobre a interface inteira do jogo (menus, HUD, janelas e mochila), além da barra de vida dos chefes (etapa 4.1).

### [ ] 4.1 Barra de chefe em camadas
> **Muda com o Marco A:** a barra genérica (nome, título, marcas de fase) nasce na A.3 em `src/ui/BossBar.ts`.
> Aqui fica só a arte em camadas e o "dano atrasado".

- Moldura, fundo, preenchimento e "dano atrasado" (desce 0,5 s depois do golpe), marcadores de fase e
  medalhão com o retrato do chefe. Variação de cor por dragão.
- A arte está no prompt mestre (`ui/boss_bar/`). Até ela chegar, use o kit 9-slice atual.

### [ ] 4.2 Tooltips e comparação
- O tooltip do item mostra a diferença em relação ao equipado (+3 ataque em verde, −1 defesa em
  vermelho), a raridade, o preço de venda e o nível de melhoria.

### [ ] 4.3 Tutorial inicial
- Primeiros minutos guiados pelo guarda: andar, atacar, esquivar, abrir a mochila e comprar.
- Pode ser pulado e não aparece de novo depois de concluído.

### [ ] 4.4 Opções de controle e acessibilidade
- Remapear teclas, ajustar o volume da música e dos efeitos separadamente, escolher o tamanho do texto
  do registro e uma opção para reduzir os flashes.
- Tudo salvo em `settings.ts`.

### [ ] 4.5 Saves
- Três espaços de save no menu inicial, com nível, região e tempo de jogo.
- Exportar e importar o save em arquivo (Electron), mais um backup automático do último save válido.

---

## Marco 6: Lançamento

### [ ] 6.1 Balanceamento e testes
- Teste automatizado com Playwright do loop principal: novo jogo → loja → Cripta → Varkhaz → Velak,
  usando atalhos do modo dev.
- Revisão de todos os números em `src/config/`.

### [ ] 6.2 Créditos e versão
- Tela de créditos completa (LPC, pacotes, ferramentas de áudio), número de versão visível no menu e
  notas de atualização.
- Instalador final (`npm run app:instalador`) testado com `Instalar-Rapido.cmd /auto`.

---

## Arte que falta produzir (paralelo aos marcos)

Arte a produzir e integrar:
- tilesets por região e folhas de 56 quadros por personagem (`docs/arte/atualizacao-grafica-prompts.md`);
- ícones de poções e consumíveis, bordas de raridade e barra de atalhos (etapas 2.1 e 2.5);
- retratos dos NPCs para a caixa de diálogo (etapa 2.6);
- moldura e camadas da barra de chefe (etapa 4.1);
- cada dragão novo com a sua região (etapa 3.5).
