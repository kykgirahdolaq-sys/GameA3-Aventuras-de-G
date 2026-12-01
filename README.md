# GameA3 – Aventuras de G

RPG 2D em pixel art com combate em grade. Você começa na Vila de Adriel. Use o portal da Cripta para enfrentar Grakkar e recolher o Lamento da Floresta. Ao voltar à vila, leve a arma à forja de Bram.

## Instalar como aplicativo do Windows

O jogo também roda como app de desktop (Electron), sem navegador nem servidor.

Se recebeu o ZIP do instalador, extraia tudo e abra `Instalar-Rapido.cmd`. O pacote já inclui o código do jogo. Instale o Git para Windows e o Node.js 24 se ainda faltarem. Na primeira instalação, mantenha a internet conectada enquanto as dependências são baixadas. O instalador guarda sua própria cópia em `%LOCALAPPDATA%\AventurasDeG-Instalador\jogo`. Depois, abra o jogo pelo atalho. O launcher consulta a `main` do GitHub para as próximas atualizações. Para instalar outra versão distribuída em ZIP, repita os mesmos dois cliques no novo pacote.

Para distribuir um commit, execute `node scripts/empacotar-instalador.mjs <diretório-novo>` na raiz e compacte o conteúdo do diretório em ZIP.

1. Com Node.js e Git instalados, dê dois cliques em `Instalar-Rapido.cmd`. Ele baixa a versão mais recente da `main`, instala a atualização e abre o jogo.
2. Execute o mesmo script para atualizar. Mudanças só no jogo substituem os arquivos web. A primeira instalação, a migração de `app.asar` e mudanças em `electron/`, `package.json` ou `package-lock.json` usam o instalador completo.
3. Você também pode abrir **Aventuras de G** pela Área de Trabalho ou pelo Menu Iniciar. F11 alterna a tela cheia. O progresso fica em `%APPDATA%\aventuras-de-g`.

Para automação, execute `Instalar-Rapido.cmd /auto`. Em caso de erro, o script retorna um código diferente de zero e mostra o log.

Para desenvolvedores: `npm run app` abre o app a partir do código, e `npm run app:instalador` só gera o instalador.

## Iniciar no navegador (modo de desenvolvimento)

1. Instale o Node.js 22.12+ (ou Node.js 24) com npm.
2. Atualize sua cópia do repositório e dê dois cliques em `Criar-Atalho.cmd`, na raiz do projeto.
3. Abra **Aventuras de G** na Área de Trabalho. O launcher instala as dependências na primeira abertura e quando o arquivo de dependências muda, depois abre o jogo em uma janela própria de app (Edge ou Chrome, sem abas nem barra de endereço). A cada abertura o launcher também roda `git pull` para baixar a versão mais recente.

O launcher fica minimizado na barra de tarefas; feche a janela do jogo para encerrar tudo. O progresso fica salvo no perfil próprio do jogo (`%LOCALAPPDATA%\AventurasDeG`). Sem Edge ou Chrome instalado, o jogo abre no navegador padrão e a janela do launcher deve ficar aberta. Se mover a pasta do jogo, crie o atalho novamente após excluir o atalho antigo.

## Rodar o jogo no terminal

Com Node.js 22.12+ (ou Node.js 24) e npm instalados:

```sh
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite. Para verificar o TypeScript, checar o servidor e compilar a versão de produção, use `npm run build`. Para servir o build localmente, use `npm run preview`.

| Controle | Ação |
| --- | --- |
| Setas ou WASD | Andar um tile por vez |
| Clique esquerdo ou Espaço | Atacar. O clique mira na direção do cursor e o Espaço usa o alvo marcado ou a direção do guerreiro |
| Shift | Esquivar um tile na direção do movimento ou para onde o guerreiro está virado |
| Botão direito no monstro | Marcar ou desmarcar o alvo para mirar e usar habilidades |
| Botão esquerdo em um item no chão | Recolher o item se estiver ao alcance |
| I ou clique no retrato | Abrir a mochila. Feche com I ou pelo botão Fechar. Arraste um item para equipá-lo. Selecione um equipamento e clique em Retirar para guardá-lo. Veja os status abaixo do retrato e distribua pontos de atributo abaixo da descrição do item na aba Mochila |
| E ou clique em Alda/Bram | Negociar quando estiver no tile adjacente |
| F | Abrir a forja quando estiver ao lado de Bram |
| 1–4 | Golpe pesado, Lâmina de vento, Investida e Golpe final. Cada habilidade consome mana |
| F1–F3 | Usar poções ou antídotos. Abra a aljava na mochila e arraste o consumível para um atalho |
| T | Alternar entre as munições compatíveis em estoque |
| M ou clique no minimapa | Abrir o mapa geral e ver as regiões descobertas |
| Esc | Pausar o jogo ou fechar o painel atual |

O progresso normal é salvo a cada dez segundos, ao sair e após ações como comprar ou equipar itens. Ao cair, você acorda na vila com seu equipamento e progresso. Se fechar o jogo durante uma arena, **Continuar** retoma na Vila de Adriel. As relíquias derrubadas e ainda não recolhidas também podem ser encontradas junto aos portais da vila.

O minimapa circular acompanha o jogador com uma seta clara e mostra lojas em verde, inimigos em vermelho e saídas em dourado. Na arena, saia dos tiles marcados antes do impacto. A segunda fase alterna o sopro com ondas de brasas ao redor do dragão.

## Exploração e pausa

Siga as trilhas com setas douradas até a borda para mudar de região. O norte leva da vila à cripta e depois ao Pico das Cinzas. Após derrotar Varkhaz, a trilha ao norte do pico leva ao Templo dos Sonhos. As trilhas ao sul permitem voltar. O mapa geral, aberto com **M** ou pelo minimapa, revela cada região assim que você chega e guarda as descobertas no save.

Com o jogo aberto, **Esc** pausa o combate. No menu de pausa, você pode alternar o som e a tela cheia, continuar ou escolher **Menu inicial**. Seu progresso normal é salvo antes de voltar, e o **Modo dev** continua disponível no menu inicial.

## Movimento e combate

O guerreiro anda em quatro direções. Segurar duas direções perpendiculares alterna os passos e mostra a pose diagonal. Um toque breve durante o passo fica na fila para a próxima casa. Use o **clique esquerdo** ou **Espaço** para atacar e **Shift** para esquivar. Golpes, disparos e habilidades do jogador compartilham uma recarga de 0,5 segundo. Durante a recarga, a sombra sobre os quatro atalhos de ataque recua. A esquiva respeita paredes e inimigos e protege contra dano durante o avanço. Os inimigos comuns sinalizam o tile do ataque antes do impacto.

O visual do guerreiro acompanha a arma e os equipamentos que você veste. O cenário preenche a janela, e a interface compacta se ajusta sem esticar. Use **L** para expandir as mensagens.

## Forja de Bram

Pressione **F** ao lado de Bram para melhorar uma arma que você possui. Cada relíquia cai no nível 1 e recebe quatro melhorias por 20, 35, 55 e 80 moedas. Cada melhoria soma 1 ponto de ataque. A arma conserva o nível ao ser desequipada. A Espada da Cripta continua com a forja própria de dez níveis.

| Chefe | Arma equipada exigida | Relíquia no chão após a vitória |
| --- | --- | --- |
| Grakkar | Nenhuma | Lamento da Floresta |
| Varkhaz | Lamento da Floresta | Chama do Abismo |
| Velak | Chama do Abismo | Adaga do Sonho |

Entrar na arena de Varkhaz ou Velak sem a arma exigida provoca morte imediata. O requisito vale em qualquer nível de melhoria. Bram oferece apenas a forja, e Alda vende poções de vida pequena, vida grande e mana.

## Combate à distância

Equipe a arma pela mochila e use o ícone de munição da mochila ou **T** para escolher o tipo. O HUD mostra o tipo carregado e a quantidade restante.

| Arma | Alcance em tiles | Munição |
| --- | --- | --- |
| Arco de caça | 6 | Flechas de ferro, fogo, gelo e veneno |
| Besta do vigia | 7 | Virotes de aço |
| Azagaias | 4 | Dardos de arremesso |

Cada disparo consome uma unidade, inclusive se o alvo se mover antes do impacto. A arma precisa de linha de tiro livre. O fogo dá dano adicional, o gelo reduz a velocidade dos inimigos comuns e o veneno causa dano após o impacto. Com arma à distância equipada, as teclas 1–4 são disparos especiais que gastam mana e munição. Estoque e seleção são salvos junto com o equipamento.

## Velak, o chefe final

Derrote Varkhaz e atravesse o portal **Templo dos Sonhos** na praça da Vila de Adriel com a **Chama do Abismo** equipada. Velak tem quatro fases. Primeiro, desvie do sopro e das asas do dragão. O espírito passa a se teleportar e atacar com a adaga. Nas duas últimas fases, o ataque deixa um eco que marca novos tiles. Continue se movendo até o segundo impacto.

A **Adaga do Sonho** cai no chão após a vitória. Aproxime-se e clique para recolher. Se a mochila estiver cheia ou você voltar depois, a relíquia também pode ser recolhida na vila. Ela começa com 72 de ataque e 12 de defesa.

A trilha fornecida usa três loops com sobreposição nas emendas. A fase do dragão usa os primeiros 22 segundos, as fases 2 e 3 compartilham o trecho de 0:22 a 1:00, e a fase final usa o restante da música.

## Modo dev

Escolha **Modo dev** no menu inicial para jogar com invulnerabilidade. A sessão tem sua própria mochila, ouro para testar compras e ferramentas que ficam disponíveis apenas enquanto você está nesse modo.

- **F8** abre o painel para teleportar entre os quatro mapas, restaurar vida e mana, testar ou reiniciar Varkhaz e Velak ou sair da arena.
- **F8 → Itens de teste** abre um catálogo com todas as armas, equipamentos e munições. Escolha um item para equipá-lo direto ou adicionar uma cópia à mochila. Armas à distância recebem 30 unidades de cada munição compatível se o estoque for menor. Na aba **Munição**, você também pode carregar lotes de 30.
- **F9** liga ou desliga o voo. Use WASD ou as setas para atravessar o cenário. Ao desligar, o guerreiro pousa em um tile livre.
- **Voltar ao menu** encerra a sessão de teste. Use **Continuar** para retomar o progresso normal.

Cada região tem uma trilha instrumental própria: harpa na Vila do Carvalho, sinos na Cripta do Vigia,
percussão e metais no Pico das Cinzas e timbres de vidro no Templo dos Sonhos. Durante a luta com Velak,
a música acompanha as fases do chefe. Use o botão **Som** para silenciar o jogo.

## Modo online

Em um terminal, rode:

```sh
npm run online
```

Em outro terminal, crie um arquivo `.env.local` com o endereço do Colyseus e rode `npm run dev`:

```dotenv
VITE_ONLINE_URL=ws://localhost:2567
```

Abra o jogo em duas abas e entre no mesmo mapa para ver o outro guerreiro se mover. O Colyseus sincroniza a presença e a posição dos jogadores. Combate, inventário e progresso são locais a cada jogador. Para configurar o servidor em outro host, ajuste `HOST`, `PORT` e `VITE_ONLINE_URL`. Em uma publicação HTTPS, forneça um endpoint `wss://` e defina a variável do Vite na compilação.

## Sons de combate

Passos, esquiva, preparo, disparo e impacto têm efeitos distintos. Os avisos sonoros dos inimigos e chefes acompanham a marcação no chão. O botão **Som** desativa os efeitos junto com a música.

Para regenerar os arquivos WAV em `public/assets/audio/combate/`, instale as ferramentas de geração em um diretório separado e execute:

```sh
npm install --prefix ../ferramentas-audio jsfxr@1.4.1 zzfx@1.4.0 node-web-audio-api@2.3.0 wavefile@11.0.0
node scripts/gerar-sons-combate.mjs ../ferramentas-audio
```

O jogo e o instalador usam os WAVs já versionados. As dependências de geração só são necessárias ao refazer os efeitos.

## Editar mapas e arte

Abra `cidade.json`, `ruinas.json`, `cume.json` ou `sonho.json` em `public/assets/maps/` no Tiled. Cada cenário usa uma imagem do pacote fornecido e uma grade de colisão invisível de 32×32. Ajuste `ge_collide` na camada `objetos` para alinhar os caminhos à arte. As camadas de objetos registram `spawns`, `monstros`, `npcs` e `portais`. Use um ponto chamado `player` para o nascimento e a propriedade textual `destino` nos portais de borda. `chegadaX` e `chegadaY` indicam o tile de chegada na outra região, e `trilhaInicio` marca o início da trilha até a borda.

Os cenários, personagens, ornamentos e efeitos ativos vêm dos pacotes fornecidos e ficam em `public/assets/pacotes/`. As folhas JPEG foram recortadas em quadros e tiveram o fundo magenta removido para transparência. O dragão usa quadros maiores que os personagens comuns. A tela **Créditos** lê `public/assets/characters/CREDITS.txt`.

Para executar os testes automatizados de compatibilidade do save, use `npm test`.
