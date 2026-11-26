# Validação do movimento

Gravações do cavaleiro andando em volta de um trecho livre da vila. [Antes](movimento-antes.webm) · [Depois](movimento-depois.webm)

| Ponto | Diagnóstico | Correção |
| --- | --- | --- |
| Caminhada em linha reta | Em três segundos, houve 13 quadros sem deslocamento para cima e 13 para a esquerda. Mesmo para baixo e direita, o passo perdia a parte restante do delta na divisa. | O Grid Engine 2.48.2 usa a direção recebida durante o movimento ao cruzar o tile. A cena fornece essa direção em `PRE_UPDATE` e interrompe a sequência para portais, ataques e esquivas solicitadas. |
| Ciclo e esquiva | A caminhada do herói podia entrar na pose de repouso por um quadro entre tiles. A esquiva de um tile a 10 tiles/s terminava em cerca de 100 ms, enquanto o botão de movimento ainda esperava a janela de 145 ms. | `WalkAnimator` acumula distância e espera 45 ms para entrar em repouso. A caminhada pode continuar no próximo tile da esquiva já com velocidade de 5 tiles/s. A janela de invulnerabilidade continua em 145 ms. |
| Monstros e NPCs | A animação de caminhada era fixa em 10 FPS e reiniciava com os eventos de início e fim. Um monstro lento percorria 60% da distância no mesmo tempo sem reduzir a animação. | O quadro segue a distância em todas as velocidades. As folhas atuais do ferreiro e dos guardas só têm repouso. Varkhaz luta parado e Velak se teleporta, com poses próprias. |
| Câmera e profundidade | O zoom interno medido era 0,888×. A ordenação por altura dos pés já era calculada depois do movimento. | Zoom interno inteiro com seguimento direto. Nas quatro direções, o teste mediu 0 px de diferença entre o scroll observado e a posição esperada dentro dos limites da câmera. |
| Som, sombra e equipamento | A sombra era atualizada antes do deslocamento visual do Grid Engine. A armadura arredondava a posição de forma diferente do sprite. O passo alternava afinação a cada tile. | Sombra e equipamento seguem a mesma posição visual do cavaleiro. O som acompanha os contatos de pé, com pan alternado de ±0,16. Poeira discreta no início e fim da caminhada na vila. |
| Online | O tween de 145 ms terminava antes do próximo tile a 5 tiles/s, mesmo antes de considerar a transmissão em intervalos de 100 ms. | A posição remota usa um buffer de 340 ms e o mesmo ciclo por distância. Saltos acima de dois tiles são aplicados diretamente. |

## Medições

| Direção | Quadros parados antes → depois | Erro máximo de deslocamento, em pixels |
| --- | ---: | ---: |
| Direita | 0 → 0 | 1,67 → 0,80 |
| Baixo | 0 → 0 | 1,67 → 0,80 |
| Esquerda | 13 → 0 | 2,67 → 0,93 |
| Cima | 13 → 0 | 2,67 → 0,93 |

O erro é a diferença absoluta entre o deslocamento em tela e a distância esperada para o delta. O adaptador Phaser do Grid Engine publica a posição lógica do quadro anterior. O teste simulado atribui a essa posição o delta correspondente.

| Mapa | Antes, FPS médios | Depois, FPS médios |
| --- | ---: | ---: |
| Vila | 42,5 | 44,4 |
| Ruínas | 40,0 | 39,9 |
| Cume | 36,7 | 39,2 |
| Sonho | 36,9 | 37,5 |

Medições de `arte:fps` no Chromium headless com renderização por software. O teste `arte:movimento` falhou na versão anterior e passou após a mudança. Inclui toque curto, prioridade da última tecla, viradas, esquiva, perda de foco, quedas simuladas de 67 ms, 30/60/120/144 FPS e tamanhos de janela de 1280×720, 1366×768, 1920×1080 e tela cheia.

`arte:capturas` e `arte:diff` passaram. As máscaras de colisão tiveram zero pixels diferentes nos quatro mapas e os registros de geometria e objetos coincidiram. As capturas de cena mudaram com o enquadramento inteiro de 1× e as animações de ambiente.

Uma sessão de teste em duas abas conectadas ao Colyseus com os mapas atuais registrou cerca de 212 px de movimento remoto sem quadros parados no interior do percurso. No navegador, também foram verificados a entrada no portal da vila com a tecla pressionada, dano em inimigo nas Ruínas, ativação de Varkhaz e Velak e voo dev nas duas arenas.

## Ajustes

`src/config/movimento.ts` concentra o tamanho do tile de 32 px, a velocidade normal de 5 tiles/s, a esquiva de 10 tiles/s por um tile, a invulnerabilidade de 145 ms, o buffer de entrada de 235 ms e a tolerância de repouso de 45 ms. Os ciclos duram dois tiles para seis quadros do cavaleiro e um tile para quatro quadros dos inimigos comuns. A interpolação usa 340 ms de atraso e aceita até dois tiles antes de posicionar direto. O seguimento de câmera usa lerp 1 e o deslocamento vertical adicional do herói ficou desativado para preservar o alinhamento dos sprites.
