// Aplicativo de desktop do Aventuras de G (Electron).
// Serve o build do Vite (pasta dist/) por um protocolo próprio, sem servidor nem navegador.
const { app, BrowserWindow, Menu, ipcMain, net, protocol, shell, utilityProcess } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const raiz = path.join(__dirname, '..');
const pastaJogo = path.join(raiz, 'dist');
const pastaLauncher = path.join(__dirname, 'launcher');
// Modo launcher: o exe instalado (app.isPackaged) abre o launcher por padrão, assim o atalho do Menu Iniciar e o da Área de
// Trabalho abrem o launcher. `--launcher` força o launcher; `--jogo` abre o jogo direto. `electron .` (npm run app) abre o jogo.
const modoLauncher = process.argv.includes('--launcher') || (app.isPackaged && !process.argv.includes('--jogo'));

// "app://jogo/" funciona como uma origem segura: o localStorage (save) e o fetch dos assets funcionam normalmente.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

// Impede duas cópias do jogo abertas ao mesmo tempo (o save seria sobrescrito).
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let janela = null; // janela do jogo
let janelaLauncher = null;

function criarJanela() {
  janela = new BrowserWindow({
    width: 1440,
    height: 810,
    useContentSize: true,
    minWidth: 480,
    minHeight: 270,
    backgroundColor: '#101a18',
    title: 'Aventuras de G',
    icon: path.join(__dirname, '..', 'icone.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  janela.once('ready-to-show', () => janela.show());

  // Links externos abrem no navegador padrão, nunca dentro do jogo.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });

  // F11 alterna a tela cheia.
  janela.webContents.on('before-input-event', (evento, tecla) => {
    if (tecla.type === 'keyDown' && tecla.key === 'F11') {
      janela.setFullScreen(!janela.isFullScreen());
      evento.preventDefault();
    }
  });

  janela.on('closed', () => {
    janela = null;
    if (modoLauncher) mudarEstado({ jogoAberto: false });
  });

  janela.loadURL('app://jogo/index.html');
}

// ---------- Launcher ----------
let estadoMod = null; // scripts/launcher-estado.mjs (ESM, carregado sob demanda)
let estado = null;
let atualizando = null; // promessa da atualização em andamento

const carregarEstadoMod = async () => {
  estadoMod ??= await import(pathToFileURL(path.join(raiz, 'scripts', 'launcher-estado.mjs')).href);
  return estadoMod;
};

/** Atualiza o estado, relê a versão do disco e avisa a janela do launcher. */
function mudarEstado(parte) {
  if (!estadoMod) return estado;
  const base = estado ?? estadoMod.montarEstado('pronto');
  estado = {
    ...base,
    ...parte,
    versao: estadoMod.lerVersao(raiz),
    jogoAberto: parte.jogoAberto ?? (janela !== null)
  };
  if (janelaLauncher && !janelaLauncher.isDestroyed()) janelaLauncher.webContents.send('launcher:estado', estado);
  return estado;
}

const mudarFase = (fase, opcoes = {}) => mudarEstado(estadoMod.montarEstado(fase, { jogoAberto: janela !== null, ...opcoes }));

function rodarAtualizador(automatico) {
  return new Promise((resolve) => {
    const filho = utilityProcess.fork(path.join(__dirname, 'atualizador.mjs'), [], {
      env: { ...process.env, AVENTURAS_ROOT: raiz, AVENTURAS_INSTALADO: app.isPackaged ? '1' : '', AVENTURAS_AUTOMATICO: automatico ? '1' : '' },
      serviceName: 'Atualizador do Aventuras de G'
    });
    let fim = false;
    const terminar = (resultado) => {
      if (fim) return;
      fim = true;
      resolve(resultado);
    };
    filho.on('message', (msg) => {
      if (msg?.tipo === 'fase') mudarFase(msg.fase);
      if (msg?.tipo === 'fim') { terminar(msg.resultado); filho.kill(); }
    });
    filho.on('exit', () => terminar({ estado: 'erro' }));
  });
}

async function simular(modo) {
  mudarFase('verificando');
  await new Promise((r) => setTimeout(r, 400));
  if (modo === 'atualizado') {
    mudarFase('atualizando');
    await new Promise((r) => setTimeout(r, 400));
  }
  return { estado: modo };
}

/** `automatico`: conferência feita ao abrir o launcher (não repete sozinha uma instalação que acabou de falhar). */
function atualizarJogo(automatico = false) {
  if (!estadoMod) return Promise.resolve(estado);
  if (janela || atualizando) return atualizando ?? Promise.resolve(estado);
  atualizando = (async () => {
    mudarFase('verificando');
    const simulado = process.env.AVENTURAS_SIMULAR;
    const resultado = ['atual', 'offline', 'atualizado'].includes(simulado) ? await simular(simulado) : await rodarAtualizador(automatico);
    // A instalação terminou com o launcher ainda aberto: reabre para usar os arquivos novos.
    if (resultado.reabrir) { app.relaunch(); app.exit(0); return estado; }
    const novo = estadoMod.estadoDoResultado(resultado, estadoMod.lerVersao(raiz), janela !== null);
    mudarEstado(novo);
    if (novo.fase === 'reiniciar') setTimeout(() => app.exit(75), 1800);
    return estado;
  })().finally(() => { atualizando = null; });
  return atualizando;
}

function criarLauncher() {
  janelaLauncher = new BrowserWindow({
    width: 960,
    height: 540,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    backgroundColor: '#101a18',
    title: 'Aventuras de G',
    icon: path.join(__dirname, '..', 'icone.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload-launcher.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  janelaLauncher.once('ready-to-show', () => janelaLauncher.show());
  janelaLauncher.on('closed', () => { janelaLauncher = null; });
  janelaLauncher.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Ao abrir, já confere se há atualização.
  janelaLauncher.webContents.once('did-finish-load', () => { atualizarJogo(true); });
  janelaLauncher.loadURL('app://launcher/index.html');
}

function registrarCanaisLauncher() {
  ipcMain.handle('launcher:info', () => mudarEstado({}));
  ipcMain.handle('launcher:atualizar', () => atualizarJogo());
  ipcMain.handle('launcher:jogar', () => {
    if (janela) {
      if (janela.isMinimized()) janela.restore();
      janela.focus();
      return { ok: true };
    }
    if (estado?.ocupado) return { ok: false, mensagem: 'Aguarde a atualização terminar.' };
    if (!require('node:fs').existsSync(path.join(pastaJogo, 'index.html'))) {
      return { ok: false, mensagem: 'O jogo ainda não foi preparado. Feche e abra o launcher de novo.' };
    }
    criarJanela();
    mudarEstado({ jogoAberto: true });
    return { ok: true };
  });
}

app.on('second-instance', () => {
  const alvo = janela ?? janelaLauncher;
  if (!alvo) return;
  if (alvo.isMinimized()) alvo.restore();
  alvo.focus();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  protocol.handle('app', (pedido) => {
    const { host, pathname } = new URL(pedido.url);
    // app://jogo/ = build do Vite (mesma origem de sempre: o save fica intacto); app://launcher/ = janela do launcher.
    const pasta = host === 'launcher' && modoLauncher ? pastaLauncher : pastaJogo;
    const arquivo = path.normalize(path.join(pasta, decodeURIComponent(pathname)));
    // Bloqueia caminhos que tentem sair da pasta servida.
    if (arquivo !== pasta && !arquivo.startsWith(pasta + path.sep)) {
      return new Response('Não encontrado', { status: 404 });
    }
    return net.fetch(pathToFileURL(arquivo).toString());
  });

  if (modoLauncher) {
    carregarEstadoMod().then(() => {
      mudarFase('pronto');
      registrarCanaisLauncher();
      criarLauncher();
    });
  } else {
    criarJanela();
  }
});

app.on('window-all-closed', () => app.quit());
