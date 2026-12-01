# Lago, estrada e montanha de Adriel

A vila atual tem 50 × 30 tiles de 32 px. A reforma usa as posições desse
mapa compacto. Os arcos, as construções, os personagens e os pontos de entrada
e de saída mantêm as coordenadas originais.

- A estrada parte da caravana, passa pelo ponto inicial e liga acampamento,
  templo, Bram, fonte, Alda e treino. O caminho de pedra sobe para os portais
  em (14, 6), (25, 6) e (36, 6).
- O lago fica entre o templo e a forja, a oeste de Bram. A margem a sudeste
  tem acesso pelo tile (17, 15). A água acrescenta 18 bloqueios ao mapa.
- A versão do layout passa de 7 para 8 para que uma posição salva na vila
  antes da reforma não carregue dentro do lago. O carregamento usa a regra
  de migração de posição que o jogo já tinha.

A arte vem da [folha fornecida pelo usuário](../recebidos/adriel-terreno/folha-terreno.webp).
O gerador recorta as peças e exporta duas metades de 800 × 960 px, a folha de
quatro quadros de brilho e as duas miniaturas.

```sh
node scripts/arte/adriel-terreno.mjs
```

As pastas [antes](antes/) e [depois](depois/) mostram as mesmas seis vistas
do jogo. Com o Vite na porta 5177, o roteiro de captura aceita `antes` ou
`depois`. A segunda opção também percorre a vila pelo modo dev e tenta
entrar na água pela margem.

```sh
node scripts/arte/capturar-adriel-terreno.mjs depois
```
