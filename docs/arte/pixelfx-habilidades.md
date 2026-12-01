# PixelFX na árvore de habilidades

A árvore usa 31 animações exportadas do [PixelFX](https://github.com/patch-gg/pixelfx) na revisão `5294518ce7c72e48b6100a744596e0acf57f2826`. Os efeitos entram na cena no quadro de impacto da habilidade ou quando a flecha chega ao destino.

- **Guerreiro** ganha cortes direcionais, estocadas, giros e rachaduras no chão.
- **Mago** usa centelhas, rupturas arcanas, gelo, plasma e meteoros.
- **Bruxo** ganha selos, explosões sombrias, drenos e um buraco negro.
- **Ladino** usa sequências de adagas, ceifas e fumaça de furtividade.
- **Arqueiro** ganha impactos de flecha, chuvas de projéteis e rajadas de vento. O projétil em voo ainda mostra a munição equipada.

A **Forja Ígnea** acende brasas e dá um rastro quente aos golpes de espada enquanto a imbuíção está ativa. O **Mago de Batalha** usa cortes arcanos de curto alcance. O **Manto das Sombras de Fogo** combina um anel de chamas e fumaça.

## Regenerar os efeitos

Com as dependências atuais do jogo instaladas, execute na raiz do repositório:

```sh
node scripts/arte/pixelfx.mjs
```

O script busca a revisão fixada do PixelFX, exporta os efeitos com as ferramentas originais e monta o atlas para o Phaser. É possível passar o caminho de um checkout local limpo do PixelFX nessa revisão. Os atlas WebP sem perda, o manifesto e os avisos de licença ficam em `public/assets/pixelfx/` e acompanham o build do jogo. A fonte da galeria e os personagens de demonstração ficam no projeto original.

Para alterar a associação entre uma habilidade e seu efeito, edite `src/config/skillEffects.ts`. As receitas de exportação e as paletas ficam em `scripts/arte/pixelfx.mjs`. Os direitos autorais de Patch e Hugo Duprez constam em `public/assets/pixelfx/LICENSE` e `NOTICE.md`.
