# Armas do cavaleiro

A referência é a folha 64 × 64 do cavaleiro com luz no topo esquerdo e contorno seletivo azul-ferro `#151b2b`. As armas em mão são desenhadas na resolução do corpo. O método de composição por camadas segue o Universal LPC Spritesheet Character Generator e lpctools.

| Arma | Silhueta e comprimento em mão | Material e contraste |
| --- | --- | --- |
| Espada de ferro | 25 px, lâmina reta com guarda curta | Ferro `#536a80`, fio `#dce6e9`, guarda `#b68c56` |
| Lança de vigia | 38 px, haste longa com losango estreito | Carvalho `#51382b` e `#b68c56`, ponta `#91a9b7` |
| Alabarda da cripta | 38 px, cabeçote com meia-lâmina lateral | Aço `#536a80` e `#91a9b7`, faixa vinho `#663341` |
| Lança de Varkhaz | 39 px, ponta farpada e núcleo de brasa | Metal `#29364c`, brasa `#eb6940` e `#ffe28a` |
| Arco de caça | 24 px, madeira curva e corda fina | Madeira `#80603d` e `#ebc779`, corda `#cbbaa4` |
| Besta do vigia | 19 px, coronha e braços largos | Madeira `#754236`, aço `#91a9b7` |
| Azagaias | 28 px, dardo com ponta triangular e amarra | Haste `#80603d`, ferro `#91a9b7`, faixa `#da8a6c` |
| Adaga do Sonho | 16 px, ponta curva e pomo violeta | Cristal `#b9eff4` e `#6257a9`, rastro `#a6f5ff` no jogo |

As armas, os ícones e as poses novas são arte original do projeto. O corpo deriva da folha de cavaleiro fornecida pelo usuário. Consultamos os projetos LPC para o método de camadas e registro de poses.

- [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator)
- [lpctools](https://github.com/jrconway3/lpctools)

## Diagnóstico da versão 08a3d60

| Evidência | Correção |
| --- | --- |
| `HeroEquipment` esticava o ícone de 16 px para 20–35 px e girava o sprite em tempo real. As hastes nos índices 6–8 e 11 quase desapareciam em diagonais. | Folhas de arma em mão, com contorno, espessura e brilho próprios. |
| A folha sem arma mostrava fragmentos claros perto da luva na frente e no perfil. O escudo marrom continuava nas costas, frente e perfis em vários quadros e podia sobrepor a camada adicionada pelo equipamento. | Retoque da folha e uma camada de escudo ligada ao item equipado. |
| A arma ficava sempre acima do cavaleiro. O ataque reaproveitava quadros da caminhada. | Profundidade registrada por pose e quatro quadros de ataque em cada direção e família. |
| A Adaga do Sonho trocava o corpo durante o ataque. O virote e o dardo eram pouco distintos das flechas. | Mantenha a silhueta do cavaleiro e diferencie virote curto e dardo espesso. |

## Pranchas e reprodução

- [Oito pranchas da referência](antes-depois/armas-antes)
- [Oito pranchas das armas novas](antes-depois/armas-depois)

As linhas mostram frente, esquerda, direita e costas. As colunas mostram parado, dois passos da caminhada, quatro quadros de ataque e a pose com escudo equipado. A prancha recompõe as camadas que o Phaser aplicou àquele quadro, ampliadas 4× sem suavização. A azagaia desaparece da mão no quadro em que sai como projétil.

Para gerar a arte, rode `npm run arte:desenhar-armas`, `npm run arte:paleta`, `npm run arte:mapas` e `npm run arte:atlas` nessa ordem. O atlas inclui as páginas em um único manifesto. O corpo retocado em `pacotes/cavaleiro-sem-arma.png` é a fonte das poses do cavaleiro e das manoplas.

## Comportamento verificado

- As oito armas passaram pela inspeção de paleta, pega, posição, profundidade, escala e rotação em 64 × 64. O escudo equipado tem uma camada visível por vez.
- O Playwright verificou a lança durante a caminhada, as seis munições no quadro de soltura, o retorno à pose de caminhada ou inatividade, o inventário, o ferreiro e o acerto da Adaga do Sonho contra Velak. A recarga continua em 500 ms. Cada disparo consumiu uma munição.
- O projétil parte da manopla. O corpo e a arma permanecem sincronizados e o dano de distância é aplicado quando o projétil chega ao alvo.
- O comparativo visual manteve zero pixels de diferença nas máscaras de colisão de Vila, Cripta, Pico e Covil.
- A mensagem Colyseus transmite posição e direção. A aparência da arma dos outros jogadores continua limitada à folha padrão até o protocolo enviar o equipamento.

## Build e desempenho

`arte:check`, `arte:capturas`, `arte:diff` e `arte:fps` passaram na referência e na atualização. O build de produção também passou. A medição foi feita no Chromium headless com WebGL por software, qualidade Média e zoom 2×.

| Região | FPS antes | FPS depois |
| --- | ---: | ---: |
| Vila | 44,7 | 42,6 |
| Cripta | 47,3 | 45,3 |
| Pico | 48,7 | 46,8 |
| Covil | 48,8 | 47,3 |

O teste no computador Windows do jogador permanece pendente.

O resultado final incorpora a caminhada fluida da main. A camada lê o quadro que o WalkAnimator acabou de aplicar ao corpo. Durante o ataque, a fase visual avança junto com a distância percorrida para que a caminhada volte à posição certa. `arte:movimento` passou com as quatro setas e nas simulações de 30, 60, 120 e 144 FPS.
