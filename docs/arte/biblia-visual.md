# Bíblia visual de Aventuras de G

A tela interna tem 480 × 270 pixels. Os tiles medem 32 × 32 e os personagens comuns usam quadros de 64 × 64. As folhas maiores dos chefes preservam seu tamanho e sua âncora. A câmera arredonda os pixels e a janela usa um fator inteiro de escala.

A [paleta mestra](../../public/assets/paleta.hex) tem 86 cores, incluindo 28 tons para as clareiras. As rampas de pele, metal, couro, madeira, pedra, grama, água e osso têm cinco tons. Lava, sonho e céu têm seis. Os formatos PNG e GPL ficam ao lado do HEX.

| Região | Ambiente | Acentos |
| --- | --- | --- |
| Vila de Adriel | Gótico: pedra e ardósia azulada, telhados azulados e grama escura | Âmbar da forja de Bram, janelas e lanternas acesas; verde, laranja e violeta dos três portais |
| Cripta do Vigia | Pedra fria e verde-azulado úmido | Âmbar das tochas e reflexos discretos |
| Pico das Cinzas | Carvão, vermelho e laranja | Brasas e margens acesas |
| Covil do Sonho | Azul e violeta | Cristais, névoa e brilho lilás |

- Coloque a luz acima e à esquerda. Desloque a cor da sombra para azul ou roxo e aqueça as áreas iluminadas.
- Use contornos seletivos. Reserve o tom escuro para o lado oposto à luz e evite preto puro. Desenhe volumes em três ou quatro tons com grupos de dois a quatro pixels.
- Preserve a linha dos pés e a posição das mãos nos quadros de animação. Use os tamanhos e a ordem de quadros de `src/config/texturas.json`.
- Faça quatro variações de chão por região e confira as junções das bordas. Preserve a silhueta das passagens e a legibilidade das áreas de perigo.
- Use alfa binário nos PNGs. Aplique padrões ordenados apenas em efeitos como luz e neblina. A saída usa PNG indexado e o atlas preserva dimensões, margens e quadros.
- Rode `npm run arte:check` para conferir cores, transparência, pixels isolados e deslocamentos grandes na linha dos pés. Revise direção de luz, agrupamento e silhuetas nas capturas.

## Vila de Adriel (A.6)

O chão, os adereços e os galhos da vila são gerados por `scripts/arte/vila-adriel.mjs` (reproduzível, sem asset de terceiros novo): `vila-chao.png` (pedra em 4 variações — gasta, normal, musgosa e rachada —, caminho marcado de lajes claras, borda de penhasco e mata), `vila-frente.png` (barris, caixotes, cercas, postes, cristais e basalto dos portais) e `vila-copas.png` (galhos que passam por cima do herói). Luzes, fumaça, chispas, bandeiras e placas ficam em `cidade-ambiente.json` e são animadas por `src/ui/VilaAmbiente.ts`. Cada portal se reconhece de longe: Cripta = pedra com musgo, runas e fios verdes; Pico = basalto com brasas; Covil = cristal e névoa violeta. Estados: aberta = anel pulsando; trancada = véu, cadeado e correntes; vencida = selo dourado.

## Praça dos Portais

Cada clareira usa o JPG do jogador em `docs/arte/referencias/praca-portais/alvo/`. O gerador mede a frequência e a fase das bordas do pixel art, seleciona a cor predominante de cada bloco e remapeia a imagem para a paleta. Os 28 tons adicionais cobrem mata, sombra violeta, névoa verde e lava. A escala de cada clareira vem das dimensões do arco correspondente no tileset de Adriel.

| Clareira | Elementos para conferir no jogo |
| --- | --- |
| Grakkar | Copas e troncos nas laterais, pinheiro azul atrás do arco, lápides com musgo, cogumelos e raízes junto aos degraus. O vulto e a árvore aparecem dentro do vórtice verde e roxo. As rachaduras verdes chegam ao anel. |
| Varkhaz | Fumaça sobre os chifres, vórtice de fogo e chamas entre as raízes queimadas. Caveiras e moedas ocupam as laterais da base. A lava atravessa as lajes diante dos degraus. |
| Velak | Lua sobre a espiral roxa, fumaça no alto, cristais e raízes junto às colunas. Lápides ladeiam a clareira e a luz violeta percorre as juntas das lajes. |

O caminho dianteiro liga as três clareiras à escada. O gerador confere o acesso a partir do spawn. A composição usa chão, adereços laterais e copas, com a moldura tirada do tileset original. A espiral usa doze quadros. O estado selado reduz a velocidade e o brilho e acrescenta cadeado e correntes. O selo dourado indica vitória.

Execute `node scripts/arte/praca-portais.mjs` na raiz para gerar camadas, vórtices, colisão e minimapa. Execute `node scripts/arte/comparar-praca.mjs` com o navegador de testes configurado para gravar a vista de cada portal em escala nativa, os estados e as montagens de comparação.
