# Registro do baseline do arte:diff

Cada regeração de `docs/arte/antes-depois/antes` e `armas-antes` precisa de uma linha aqui, criada só por
`npm run arte:diff -- --aceitar "motivo"` depois de conferir os quadros (`arte:folha`) e as capturas. O `checar` falha sem ela.

| data | commit (HEAD ao aceitar) | hash | motivo |
|---|---|---|---|
| 2026-11-26 | fc7da95 | fda5e9daf96ba1be | registro inicial da trava: baseline herdado da 1.1/1.2, regerado sem conferir os quadros do herói (andar com defeito, ver arteExcecoes) |
| 2026-11-26 | 05bfed1 | fda5e9daf96ba1be | Novo ciclo de caminhada do herói (6 quadros por direção, pernas alternando) |
| 2026-11-26 | 303246d | fda5e9daf96ba1be | Barra de atalhos de poções F1–F5 no HUD, botões de habilidade 1–4 e ícones novos das poções (etapa 2.1) |
| 2026-11-27 | 6b46216 | d51c8d407d0c2c1b | Atualiza a geometria e a máscara de Adriel para os penhascos e os três portais aprovados |
| 2026-11-27 | aae4e1f | 00cb2156a2a27715 | Registra o baseline que ja veio no commit 72d675d (Vila de Adriel nos penhascos), que tinha ficado sem linha |
| 2026-11-27 | c9b807a | 815687abda0d1c32 | A.6 Vila de Adriel: colisão das casas fechada, entradas do ferreiro e do guarda abertas, bordas fechadas, NPCs na frente dos prédios (estrutura-cidade.json) |
| 2026-11-27 | b864d8d | 00d980f1644c3762 | A.6 Vila de Adriel: rua do guarda com 2 casas de largura (o guarda parado não fecha o caminho até a escada) |
| 2026-11-27 | 24d7d9b | 556724916353f3e7 | A.6 Vila de Adriel: ferreiro em (22,22) com bolsão aberto atrás dele (todas as células livres alcançáveis) |

Referência visual local da Praça dos Portais (27/11/2026): quatro vistas pareadas e estado vencido em `docs/arte/antes-depois/praca-portais/`.

## Clareiras individuais · 27/11/2026

Em `antes-depois/praca-portais/`, cada montagem `comparar-*.png` traz o JPG limpo à esquerda e uma captura WebGL à direita. O pixelmatch com tolerância zero e inclusão de bordas suavizadas contou 11.205 de 38.532 pixels diferentes em Grakkar, 13.384 de 77.315 em Varkhaz e 18.250 de 100.284 em Velak. As capturas incluem molduras do tileset, sinais de abertura e efeitos ativos. Os quadros de animação podem mudar a contagem em uma nova execução.
| 2026-11-30 | 1b5cbe5 | 2f8d3f09c076bde9 | Arenas compactas com entradas, colisões e salas de chefe revisadas |
| 2026-11-30 | 354223e | cdab2e6754b5acac | Vila de Adriel compactada para 58 por 34 tiles |
| 2026-11-30 | 6987bcb | e01e1886a546a74a | Salas dos chefes e Vila de Adriel reduzidas |
| 2026-11-30 | 0eaf56d | cac3c3947ed438be | Entrada da Vila com passagem livre nos quatro sentidos |
| 2026-12-01 | 3b612f5 | 9af9013350b11aad | Lago, estrada e montanha de Adriel |
| 2026-12-01 | 3b612f5 | 9af9013350b11aad | Lago, estrada e montanha de Adriel |
