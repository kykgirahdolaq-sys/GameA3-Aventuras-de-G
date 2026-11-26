// Aplicativo de desktop do Aventuras de G (Electron).
// Serve o build do Vite (pasta dist/) por um protocolo próprio, sem servidor nem navegador.
const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const pastaJogo = path.join(__dirname, '..', 'dist');

// "app://jogo/" funciona como uma origem segura: o localStorage (save) e o fetch dos assets funcionam normalmente.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

// Impede duas cópias do jogo abertas ao mesmo tempo (o save seria sobrescrito).
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let janela = null;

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

  janela.loadURL('app://jogo/index.html');
}

app.on('second-instance', () => {
  if (!janela) return;
  if (janela.isMinimized()) janela.restore();
  janela.focus();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  protocol.handle('app', (pedido) => {
    const { pathname } = new URL(pedido.url);
    const arquivo = path.normalize(path.join(pastaJogo, decodeURIComponent(pathname)));
    // Bloqueia caminhos que tentem sair da pasta do jogo.
    if (!arquivo.startsWith(pastaJogo)) {
      return new Response('Não encontrado', { status: 404 });
    }
    return net.fetch(pathToFileURL(arquivo).toString());
  });

  criarJanela();
});

app.on('window-all-closed', () => app.quit());
