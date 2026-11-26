# Ferramentas de arte

Versões estáveis consultadas no registro npm e no GitHub. As ferramentas de Node foram instaladas como dependências de desenvolvimento e executadas no Node 24.22.3. Os requisitos declarados no npm são compatíveis com Node 22.12. O validador também passou com Node 22.23.5. Tiled roda como aplicativo independente. O runtime validado usa Phaser 3.90.

| Projeto | Versão | Licença | Uso |
| --- | --- | --- | --- |
| [sharp](https://github.com/lovell/sharp) | 0.35.5 | Apache-2.0 | Decodificação JPG/PNG e minimapas com nearest neighbor |
| [image-q](https://github.com/ibezkrovnyi/image-quantization) | 4.0.0 | MIT | Remapeamento perceptual EuclideanBT709 |
| [pngjs](https://github.com/pngjs/pngjs) | 7.0.0 | MIT | Validação de canais e dimensões, máscaras e diff |
| [UPNG.js](https://github.com/photopea/UPNG.js) | 2.1.0 | MIT | PNG indexado sem perda após aplicação da paleta |
| [free-tex-packer-core](https://github.com/odrick/free-tex-packer-core) | 0.5.0 | MIT | Exportação Phaser 3 com margem de 2 px, extrusão de 1 px e quadros inteiros |
| [Tiled](https://github.com/mapeditor/tiled) | 1.12.2 | GPL-2.0-or-later | Formato JSON, imagens, tiles e animações. O AppImage Linux foi extraído |
| [phaser-animated-tiles](https://github.com/nkholski/phaser-animated-tiles) | 2.0.2 | MIT | Avaliação de compatibilidade do pacote |
| [Playwright](https://github.com/microsoft/playwright) | 1.65.1 | Apache-2.0 | Chromium, captura, resize, opções e FPS |
| [pixelmatch](https://github.com/mapbox/pixelmatch) | 8.0.0 | ISC | Diferença visual e igualdade das máscaras |
| [Tweakpane](https://github.com/cocopon/tweakpane) | 4.0.5 | MIT | F10 no modo dev do servidor Vite |
| [stats.js](https://github.com/mrdoob/stats.js) | 0.17.0 | MIT | FPS no painel de desenvolvimento |

O pacote publicado de `phaser-animated-tiles` aponta para `src/main.js`, ausente no tarball (erro `ERR_MODULE_NOT_FOUND`). O bundle legado também retém os mapas no encerramento da cena. `TileAnimation.ts` lê `tileData.animation` no Phaser 3.90 e atualiza exclusivamente as camadas visuais. O teste confirma mudança de GID ao longo do tempo nas quatro regiões.

Tiled 1.12.2 para Linux contém o plugin Qt `xcb` e requer uma sessão gráfica. O ambiente sem display retornou erro de inicialização, então a validação estrutural foi feita por `arte:check`. O atlas empacota folhas inteiras. O tileset é carregado separadamente porque o renderizador do Tilemap usa a origem da imagem para resolver os UVs da grade.

## Reprodução

1. `npm run arte:paleta && npm run arte:mapas && npm run arte:efeitos && npm run arte:atlas`
2. `npm run arte:check`
3. Inicie o Vite com `npm run dev`. Use `npx playwright install chromium` ou aponte `CHROMIUM_PATH` para um Chromium instalado.
4. `npm run arte:capturas` gera o depois em `docs/arte/antes-depois/`. A forma `npm run arte:capturas -- antes URL` usa uma instância Vite do commit de referência.
5. `npm run arte:diff` compara os PNGs e as estruturas Tiled. `npm run arte:fps` testa escala, opções, animação de tile e desempenho.

Para substituir uma folha existente, use o mesmo nome e a mesma grade em `public/assets/pacotes/` ou `public/assets/velak/`, depois execute `arte:paleta` e `arte:atlas`. Para adicionar outra chave, registre a folha e as dimensões em `src/config/texturas.json`.
