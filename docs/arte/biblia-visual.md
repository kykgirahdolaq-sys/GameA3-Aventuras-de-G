# Bíblia visual de Aventuras de G

A tela interna tem 480 × 270 pixels. Os tiles medem 32 × 32 e os personagens comuns usam quadros de 64 × 64. As folhas maiores dos chefes preservam seu tamanho e sua âncora. A câmera arredonda os pixels e a janela usa um fator inteiro de escala.

A [paleta mestra](../../public/assets/paleta.hex) tem 58 cores. As rampas de pele, metal, couro, madeira, pedra, grama, água e osso têm cinco tons. Lava, sonho e céu têm seis. Os formatos PNG e GPL ficam ao lado do HEX.

| Região | Ambiente | Acentos |
| --- | --- | --- |
| Vila do Carvalho | Verde e terra aquecida | Flores, lanternas e dourado de madeira |
| Cripta do Vigia | Pedra fria e verde-azulado úmido | Âmbar das tochas e reflexos discretos |
| Pico das Cinzas | Carvão, vermelho e laranja | Brasas e margens acesas |
| Covil do Sonho | Azul e violeta | Cristais, névoa e brilho lilás |

- Coloque a luz acima e à esquerda. Desloque a cor da sombra para azul ou roxo e aqueça as áreas iluminadas.
- Use contornos seletivos. Reserve o tom escuro para o lado oposto à luz e evite preto puro. Desenhe volumes em três ou quatro tons com grupos de dois a quatro pixels.
- Preserve a linha dos pés e a posição das mãos nos quadros de animação. Use os tamanhos e a ordem de quadros de `src/config/texturas.json`.
- Faça quatro variações de chão por região e confira as junções das bordas. Preserve a silhueta das passagens e a legibilidade das áreas de perigo.
- Use alfa binário nos PNGs. Aplique padrões ordenados apenas em efeitos como luz e neblina. A saída usa PNG indexado e o atlas preserva dimensões, margens e quadros.
- Rode `npm run arte:check` para conferir cores, transparência, pixels isolados e deslocamentos grandes na linha dos pés. Revise direção de luz, agrupamento e silhuetas nas capturas.
