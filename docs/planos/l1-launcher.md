# L.1 Launcher novo: plano (Arquiteto, 26/11/2026)

Duas tarefas em paralelo, **sem arquivo em comum**. Só commit local. Fim: `npm run checar -- --rapido`.

## Contrato (fixo; nenhum lado muda sem avisar o outro)
- Modo launcher = `electron . --launcher`. Sem a flag, o `main.cjs` abre o jogo direto como hoje (app instalado e `npm run app` iguais).
- Páginas: `app://launcher/index.html` → pasta `electron/launcher/`; o jogo segue em `app://jogo/` (mesma origem e mesmo app `aventuras-de-g` = **mesmo save**, que hoje está em `%APPDATA%\aventuras-de-g`). Preload: `electron/preload-launcher.cjs`.
- Canais IPC: `launcher:info`, `launcher:atualizar`, `launcher:jogar` (invoke/handle); `launcher:estado` (main → janela, a cada mudança).
- Preload expõe `window.launcher = { info(): Promise<Estado>, atualizar(): Promise<Estado>, jogar(): Promise<{ok, mensagem?}>, aoMudarEstado(cb) }`.
- `Estado = { fase, mensagem, versao, jogoAberto, ocupado }`; `fase` ∈ `pronto | verificando | atualizando | atual | atualizado | offline | aviso | reiniciar`.
- Textos (só o Back escreve, em `scripts/launcher-estado.mjs`): "Verificando…", "Atualizando…", "Seu jogo está atualizado",
  "Atualizado para a versão X", "Sem internet. Confira a conexão e tente de novo.", aviso = semgit/adiado/sujo/erro (texto amigável),
  reiniciar = "Atualizado! O launcher vai reabrir para concluir.". A janela só mostra `mensagem`.
- Botões: ATUALIZAR desligado se `jogoAberto || ocupado`; JOGAR desligado se `ocupado` (com o jogo aberto, JOGAR só traz o jogo à frente).
- IDs da janela (o teste usa): `#versao` (texto `v0.9.0`), `#mensagem`, `#btn-atualizar`, `#btn-jogar`; `<body data-fase="...">`.
- Versão: fonte única `package.json` (`version`). Launcher lê o arquivo do disco a cada `info` (muda após atualizar). Jogo: `src/config/versao.ts` exporta `VERSAO_JOGO` e `ROTULO_VERSAO` (`v0.9.0`).
- Simulação para teste (sem rede): env `AVENTURAS_SIMULAR=atual|offline|atualizado` faz o main pular o git e emitir as mesmas fases.

## Tarefa Back (G-Back)
Arquivos: `electron/main.cjs`, `electron/atualizador.mjs`, `scripts/atualizar-repo.mjs`, `scripts/launcher-estado.mjs` (+ `.test.mjs`),
`scripts/preparar-jogo.mjs`, `scripts/abrir-launcher.mjs`, `scripts/launcher.mjs`, `scripts/testar-launcher.mjs`, `Jogar.cmd`, `Criar-Atalho.cmd`, `package.json`.
1. `atualizar-repo.mjs`: opção `aoFase('atualizando')` antes do merge; resto e retornos iguais (instalar-rapido e launcher antigo seguem funcionando).
2. `launcher-estado.mjs`: `estadoDoResultado(resultado, versao)` → `Estado` com os textos acima. Teste vitest com repositórios git temporários
   (origin bare + clone): igual → `atual` + "Seu jogo está atualizado"; remoto inválido → `offline`; commit novo no origin → `atualizado`.
3. `atualizador.mjs` roda em `utilityProcess.fork` (nunca `spawnSync` no main: a janela não pode travar): chama `atualizarRepo`, posta fases;
   se atualizou e o `package-lock.json` não mudou, faz o build do Vite (carimbo `dist/.build-hash` = HEAD); se o lock ou `electron/` mudou → `reiniciar`.
4. `main.cjs`: flag `--launcher`, protocolo `app://launcher/`, os 4 canais, janela do jogo pela `criarJanela` atual, `jogoAberto` pelo
   abrir/fechar dela, `reiniciar` = `app.exit(75)`. Single-instance mantido.
5. `preparar-jogo.mjs`: `prepararDependencias` (movido do `launcher.mjs`, que passa a importá-lo) e `prepararBuild` (build se o carimbo ≠ HEAD).
   `abrir-launcher.mjs`: confere Node, prepara deps e build, abre `electron . --launcher`, reabre se sair com 75; se o Electron falhar, cai no `launcher.mjs`.
6. `Jogar.cmd` → `abrir-launcher.mjs`; `Jogar.cmd /antigo` → `launcher.mjs`. `Criar-Atalho.cmd` segue apontando para `Jogar.cmd` (descrição "Abrir o launcher").
   `package.json`: scripts `launcher` e `testar:launcher`; `build` com `node --check` dos .mjs novos. **Não mudar `name` nem `version`.**
7. `testar-launcher.mjs` (Playwright `_electron`, uma abertura por simulação): `atual` → "Seu jogo está atualizado"; `offline` → mensagem amigável e
   botões ligados; JOGAR → janela do jogo abre e `#btn-atualizar` desliga; fechar o jogo → liga; `#versao` = `v` + package.json. Capturas em `.capturas/`.

## Tarefa Front (G-Front)
Arquivos: `electron/launcher/index.html`, `launcher.css`, `launcher.js`, `electron/launcher/arte/*`, `electron/preload-launcher.cjs`,
`src/config/versao.ts` (+ `versao.test.ts`), `tsconfig.json`, `src/scenes/UIScene.ts` (só +2 linhas), `.roteiros/l1-versao.mjs`.
1. Janela 960×540 em pixel art: fundo a partir de `public/assets/arte/pacotes/menu.png` (cópia em `arte/`), título "Aventuras de G",
   `#versao` no canto, `#mensagem` acima dos botões, ATUALIZAR à esquerda e JOGAR (destaque) ao lado. CSS `image-rendering: pixelated`,
   CSP `script-src 'self'`, sem Node no renderer. `launcher.js` só usa `window.launcher` e aplica as regras dos botões do contrato.
2. Preload com `contextBridge` exatamente como no contrato.
3. `versao.ts`: `import { version } from '../../package.json'` (`resolveJsonModule: true` no tsconfig); teste: igual ao package.json e `ROTULO_VERSAO = 'v'+version`.
4. Menu do jogo (`UIScene.menu()`): rótulo `ROTULO_VERSAO` no canto inferior direito, cor `muted`. Roteiro `.roteiros/l1-versao.mjs` confere no menu.

## Teste e aceite
- Cada dev: `npm run checar -- --rapido`. Front: `npm run testar -- .roteiros/l1-versao.mjs`. Quem terminar por último roda `npm run testar:launcher`.
- G-QA: `npm run revisar -- .roteiros/l1-versao.mjs` + `npm run testar:launcher`.
- **Aceite:** mesma versão (`v0.9.0`) no launcher e no menu; "Seu jogo está atualizado" coberto no vitest e no `testar:launcher`;
  sem internet = mensagem amigável sem travar; jogo aberto = ATUALIZAR desligado; `Jogar.cmd`/atalho abrem o launcher e `/antigo` abre o caminho antigo;
  save intacto (mesmo app `aventuras-de-g` e origem `app://jogo`; nada apaga `%APPDATA%\aventuras-de-g`).
- Fora do escopo: importar o save antigo do perfil do Edge (`%LOCALAPPDATA%\AventurasDeG\janela`, usado só pelo `/antigo`).
