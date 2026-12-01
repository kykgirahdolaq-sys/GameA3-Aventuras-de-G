# Árvore de habilidades de Aventuras de G

Abra a árvore com **K**. Todo personagem começa sem caminho principal e pode jogar com as habilidades clássicas. Escolha entre os cinco caminhos e combine habilidades de outros caminhos. O botão **Resetar árvore**, fora de combate, devolve os pontos e permite escolher outro caminho.

| Caminho | Evolução |
| --- | --- |
| Guerreiro | Mestre de Armas |
| Mago | Arquimago |
| Bruxo | Tecelão do Abismo |
| Ladino | Lâmina Sombria |
| Arqueiro | Olho da Tempestade |

Cada caminho tem **7 ativas base**. Cada evolução oferece exatamente **3 ativas**, **4 passivas** e **3 ultimates**. Os marcos contam apenas ativas aprendidas do caminho principal, mesmo quando elas estão fora da barra.

| Ativas do caminho principal | Desbloqueio |
| --- | --- |
| 4 da base | Evolução e suas 3 ativas |
| 6 | Passivas |
| 8 | Uma habilidade híbrida exclusiva da combinação escolhida |
| 10 | As 3 ultimates da evolução ficam disponíveis para aprender |

Cada nível concede 1 ponto de habilidade, separado dos pontos de atributo. As ultimates custam 2 pontos cada e as demais habilidades custam 1. Personagens antigos recebem os pontos correspondentes ao nível atual.

É possível aprender **1 ativa e 1 passiva de outros caminhos**, além de **1 híbrida**. A ativa e a passiva podem vir de caminhos diferentes. A híbrida também aparece na aba do caminho de origem e funciona com o caminho principal específico.

- **Guerreiro + Mago** aprende **Forja Ígnea**. Com uma espada equipada, pode imbuí-la com fogo por 7 segundos e aumentar o dano dos golpes com ela em 40%.
- **Mago + Guerreiro** aprende **Mago de Batalha**. As magias ofensivas do Mago passam a atingir a até uma casa e ganham 35% de dano. A transformação vale enquanto essa for a híbrida escolhida.
- **Ladino + Mago** aprende **Manto das Sombras de Fogo**. Causa dano de fogo ao redor do Ladino e concede 3,8 segundos de invisibilidade diante de inimigos comuns.

Use **1–4** para as ativas, **R** para a ultimate equipada e **H** para a híbrida quando ela for uma ação. Dá para equipar até 3 passivas e 1 ultimate por vez. Habilidades clássicas ocupam os atalhos 1–4 que estiverem livres na árvore. As poções continuam em **F1–F5**.

O catálogo fica em `src/config/skillTree.ts`. As regras de compra, equipagem e leitura do save ficam em `src/systems/SkillTree.ts`. `ClassCombat.ts` aplica os efeitos pelo mesmo combate que resolve dano, chefes e recompensas. O save antigo continua compatível com a versão 1 e ganha a árvore ao ser salvo novamente.
