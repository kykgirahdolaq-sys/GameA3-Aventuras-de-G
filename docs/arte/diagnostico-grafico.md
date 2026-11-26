# Diagnóstico gráfico

Referência registrada no commit `0200d53` em [antes-depois/antes](antes-depois/antes). As capturas usam o Chromium, a sessão dev e um viewport de 960 × 540.

- Os quatro fundos JPG cobriam a grade com arte pintada em diferentes densidades. As camadas Tiled `chao`, `objetos` e `acima` eram invisíveis no Phaser. A terceira camada estava vazia nos quatro mapas.
- A versão capturada já usava `Scale.RESIZE`, que redimensionava o buffer e deixava a escala do HUD dependente da janela. O acabamento atual mantém o buffer fixo em 480 × 270 e usa o maior zoom inteiro que cabe. Em uma janela menor que o buffer, o zoom permanece em 1×.
- Os sprites e as molduras dos vários pacotes usavam valores de cor e transparência diferentes. O fundo recebia um tint multiplicativo uniforme e a sombra borrada do título de Velak quebrava a nitidez do restante do HUD.
- `WorldAtmosphere` reconstruía traçados para partículas e sombras a cada quadro. Os efeitos atuais reaproveitam objetos e texturas pequenas.
- A máscara inicial considera o GID com `ge_collide`. O registro estrutural guarda também os objetos Tiled, incluindo spawns, portais, NPCs e pontos dos chefes. O comparador exige igualdade dessas estruturas e zero pixels alterados na máscara.
