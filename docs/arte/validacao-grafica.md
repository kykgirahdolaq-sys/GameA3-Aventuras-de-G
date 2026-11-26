# Validação gráfica

As capturas lado a lado ficam em [antes](antes-depois/antes), [depois](antes-depois/depois) e [diferenças](antes-depois/diff). O roteiro percorre as regiões em sessão dev, abre os menus e captura HUD, loja, equipamento, registro, combate, Varkhaz e Velak com a mesma seed. As estruturas ao lado de cada máscara registram os objetos Tiled e os bloqueios.

| Mapa | Pixels de colisão alterados | FPS médio | Menor amostra |
| --- | ---: | ---: | ---: |
| Vila do Carvalho | 0 | 44,5 | 43,5 |
| Cripta do Vigia | 0 | 47,4 | 46,1 |
| Pico das Cinzas | 0 | 48,7 | 47,8 |
| Covil do Sonho | 0 | 47,7 | 47,3 |

Desempenho medido no Chromium headless no Linux com WebGL por software (SwiftShader), qualidade Média, zoom 2× e painel Stats aberto. Cada cenário usou oito amostras da métrica de FPS do Phaser, com 241 ms de intervalo. A meta de 60 FPS em Electron com aceleração de hardware permanece por medir.

- O Playwright verificou os zooms 1× e 2×, posição inteira da moldura, persistência da qualidade e da opção de tremor, abertura do painel F10 e mudança de GID nas animações dos quatro mapas.
- A comparação estrutural verificou colisões, portais, pontos de surgimento e NPCs.
- Dois clientes Colyseus por mapa entraram na mesma sala e receberam a posição publicada pelo primeiro cliente.
- Tweakpane e stats.js são carregados por importação dinâmica em desenvolvimento. A saída de produção não contém o painel ou os módulos de ajuste.
- A regeneração completa produziu arquivos idênticos por SHA-256. O build rápido do atualizador abriu no Chromium com o atlas e sem o painel F10.
- Após integrar o áudio de combate da main, o build, o validador e o comparativo visual passaram novamente.
