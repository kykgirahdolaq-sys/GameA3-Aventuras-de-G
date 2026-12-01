// Teste do launcher gráfico (Playwright + Electron), uma abertura por simulação (AVENTURAS_SIMULAR=atual|offline).
// Uso: npm run testar:launcher [-- --instalado]  (--instalado: abre a cópia instalada como o atalho do Menu Iniciar faria)     Saída: ✓/✗ por passo; capturas em .capturas/launcher/. Exit 1 se algo falhou.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const versao = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const pasta = join(root, '.capturas', 'launcher');
mkdirSync(pasta, { recursive: true });

const modoInstalado = process.argv.includes('--instalado');
const resultados = [];
async function passo(nome, fn) {
  try { await fn(); resultados.push({ nome, ok: true }); }
  catch (e) { resultados.push({ nome, ok: false, erro: String(e.message).split('\n')[0] }); }
}
const igual = (a, b, msg) => { if (a !== b) throw new Error(`${msg}: esperado "${b}", veio "${a}"`); };

async function abrir(simular) {
  const env = { ...process.env, AVENTURAS_SIMULAR: simular };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({
    executablePath: createRequire(import.meta.url)('electron'),
    args: ['.', '--launcher'],
    cwd: root,
    env
  });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return { app, page };
}

const texto = (page, id) => page.locator(id).innerText();


// 0) Modo instalado: lê alvo/argumentos do .lnk do Menu Iniciar e abre o exe instalado como o atalho faria.
if (modoInstalado) {
  const lnk = join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Aventuras de G.lnk');
  const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}'); $s.TargetPath; $s.Arguments`;
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' });
  const [alvo, ...resto] = r.stdout.trim().split('\n').map((l) => l.trim());
  const argumentos = resto.join(' ').trim();
  console.log(`atalho: ${alvo} ${argumentos}`);
  const pastaApp = join(alvo, '..', 'resources', 'app');
  const pastaInst = join(pasta, 'instalado');
  mkdirSync(pastaInst, { recursive: true });
  let app;
  try {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    app = await electron.launch({ executablePath: alvo, args: argumentos ? argumentos.split(' ') : [], env });
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    const versaoInst = JSON.parse(readFileSync(join(pastaApp, 'package.json'), 'utf8')).version;
    await passo('instalado: é o launcher (app://launcher)', async () => igual(new URL(page.url()).host, 'launcher', 'origem'));
    const hashInst = readFileSync(join(pastaApp, '.aventuras-versao'), 'utf8').trim().slice(0, 7);
    await passo('instalado: versão = v + package.json + commit instalado', async () => {
      const mostrada = (await texto(page, '#versao')).trim();
      if (!mostrada.startsWith(`v${versaoInst} · ${hashInst} · `)) throw new Error(`#versao mostrou "${mostrada}"`);
    });
    await passo('instalado: botões ATUALIZAR e JOGAR existem', async () => {
      await page.locator('#btn-atualizar').waitFor({ timeout: 5000 });
      await page.locator('#btn-jogar').waitFor({ timeout: 5000 });
      await page.screenshot({ path: join(pastaInst, '1-launcher.png') });
    });
    await passo('instalado: espera a verificação inicial terminar', async () => {
      await page.waitForFunction(() => !document.querySelector('#btn-atualizar')?.disabled, null, { timeout: 60000 });
      await page.screenshot({ path: join(pastaInst, '2-verificado.png') });
    });
    await passo('instalado: ATUALIZAR → "Seu jogo está atualizado"', async () => {
      await page.locator('#btn-atualizar').click();
      await page.waitForFunction(() => document.querySelector('#mensagem')?.textContent.includes('Seu jogo está atualizado'), null, { timeout: 60000 });
      await page.screenshot({ path: join(pastaInst, '3-atualizado.png') });
    });
    await passo('instalado: JOGAR abre o jogo', async () => {
      const nova = app.waitForEvent('window', { timeout: 30000 });
      await page.locator('#btn-jogar').click();
      const jogo = await nova;
      await jogo.waitForLoadState('domcontentloaded');
      igual(new URL(jogo.url()).host, 'jogo', 'origem do jogo');
      await jogo.waitForSelector('canvas', { timeout: 30000 });
      await jogo.waitForTimeout(4000);
      await jogo.screenshot({ path: join(pastaInst, '4-jogo-menu.png') });
    });
  } catch (e) {
    resultados.push({ nome: 'abrir instalado', ok: false, erro: String(e.message).split('\n')[0] });
  } finally {
    await app?.close().catch(() => {});
  }
  for (const r of resultados) console.log(`${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : ` — ${r.erro}`}`);
  console.log(`capturas: ${pastaInst}`);
  process.exit(resultados.every((r) => r.ok) ? 0 : 1);
}

// 1) Simulação "atual"
{
  let l;
  try {
    l = await abrir('atual');
    const { app, page } = l;
    await passo('atual: mostra "Seu jogo está atualizado"', async () => {
      await page.waitForFunction(() => document.querySelector('#mensagem')?.textContent.includes('Seu jogo está atualizado'), null, { timeout: 15000 });
      await page.screenshot({ path: join(pasta, 'atual.png') });
    });
    await passo('versão do launcher = v + package.json', async () => igual((await texto(page, '#versao')).trim(), `v${versao}`, '#versao'));
    await passo('botões ligados depois de verificar', async () => {
      igual(await page.locator('#btn-atualizar').isDisabled(), false, 'ATUALIZAR desligado');
      igual(await page.locator('#btn-jogar').isDisabled(), false, 'JOGAR desligado');
    });
    await passo('JOGAR abre a janela do jogo e desliga ATUALIZAR', async () => {
      const nova = app.waitForEvent('window', { timeout: 20000 });
      await page.locator('#btn-jogar').click();
      const jogo = await nova;
      await jogo.waitForLoadState('domcontentloaded');
      igual(new URL(jogo.url()).host, 'jogo', 'origem do jogo');
      await page.waitForFunction(() => document.querySelector('#btn-atualizar')?.disabled === true, null, { timeout: 10000 });
      await page.screenshot({ path: join(pasta, 'jogo-aberto.png') });
      await jogo.close();
    });
    await passo('fechar o jogo liga ATUALIZAR de novo', async () => {
      await page.waitForFunction(() => document.querySelector('#btn-atualizar')?.disabled === false, null, { timeout: 10000 });
    });
  } catch (e) {
    resultados.push({ nome: 'simulação atual', ok: false, erro: String(e.message).split('\n')[0] });
  } finally {
    await l?.app.close().catch(() => {});
  }
}

// 2) Simulação "offline"
{
  let l;
  try {
    l = await abrir('offline');
    const { page } = l;
    await passo('offline: mensagem amigável', async () => {
      await page.waitForFunction(() => /Sem internet/.test(document.querySelector('#mensagem')?.textContent ?? ''), null, { timeout: 15000 });
      await page.screenshot({ path: join(pasta, 'offline.png') });
    });
    await passo('offline: botões ligados', async () => {
      igual(await page.locator('#btn-atualizar').isDisabled(), false, 'ATUALIZAR desligado');
      igual(await page.locator('#btn-jogar').isDisabled(), false, 'JOGAR desligado');
    });
  } catch (e) {
    resultados.push({ nome: 'simulação offline', ok: false, erro: String(e.message).split('\n')[0] });
  } finally {
    await l?.app.close().catch(() => {});
  }
}

for (const r of resultados) console.log(`${r.ok ? '✓' : '✗'} ${r.nome}${r.ok ? '' : ` — ${r.erro}`}`);
console.log(`capturas: ${pasta}`);
process.exit(resultados.every((r) => r.ok) ? 0 : 1);
