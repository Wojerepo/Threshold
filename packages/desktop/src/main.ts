/**
 * THRESHOLD desktop. The game server runs inside this process: loopback-only until the player hosts, then also on the LAN.
 * The window loads the client from that server, so the page is an ordinary same-origin web client with no Node access.
 */
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell, type IpcMainInvokeEvent } from 'electron';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Opening, openPort, RunningServer, ServerOptions } from '../../server/src/lib.ts';

// Solo saves and settings live in the page's own storage, which belongs to its origin: the port must not change between launches.
const HOME_PORTS = [47825, 47826, 47827, 47828];
const LAN_PORT = 2567, smoke = process.argv.includes('--smoke-test');
const resources = app.isPackaged ? process.resourcesPath : join(__dirname, 'resources');
let lib: { startServer(o: ServerOptions): Promise<RunningServer>; openPort: typeof openPort };
let server: RunningServer | null = null, hosting: Promise<{ address: string; port: number }> | null = null, way: Promise<Opening> | null = null, shut: Promise<void> = Promise.resolve(), win: BrowserWindow | null = null, origin = '';

function lanAddresses(): string[] {
  const rank = (a: string) => a.startsWith('192.168.') ? 0 : a.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(a) ? 2 : 3;
  return Object.values(networkInterfaces()).flat().filter(n => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map(n => n!.address).sort((a, b) => rank(a) - rank(b));
}
function host() {
  return hosting ??= (async () => {
    if (!server) throw new Error('The local server is not running.');
    let port: number;
    try { port = await server.listen('0.0.0.0', LAN_PORT); }
    catch { port = await server.listen('0.0.0.0', 0); } // 2567 is taken, perhaps by a dedicated server
    return { address: lanAddresses()[0] ?? '127.0.0.1', port };
  })().catch(e => { hosting = null; throw e; });
}
/** Ask the router to let friends in from the internet. Takes a few seconds, so the lobby opens first and this follows. */
async function reach() {
  const { address, port } = await host(), o = await (way ??= shut.then(() => lib.openPort({ port, lan: lanAddresses() })));
  return { reach: o.reach, publicIp: o.publicIp, port: o.port, address, localPort: port };
}
function unreach() { const w = way; way = null; return w ? (shut = w.then(o => o.close()).catch(() => {})) : shut; }
const ours = (url: string) => { try { return new URL(url).origin === origin; } catch { return false; } };
const external = (url: string) => { if (/^https:\/\//i.test(url)) void shell.openExternal(url); };

async function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 860, minWidth: 960, minHeight: 600, backgroundColor: '#0b0a07', show: false, title: 'THRESHOLD', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', devTools: !app.isPackaged || process.argv.includes('--devtools') },
  });
  win.once('ready-to-show', () => win?.show());
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  const stay = (e: { preventDefault(): void }, url: string) => { if (!ours(url)) { e.preventDefault(); external(url); } };
  win.webContents.on('will-navigate', e => stay(e, e.url));
  win.webContents.on('will-redirect', e => stay(e, e.url));
  win.webContents.on('will-attach-webview', e => e.preventDefault());
  win.webContents.on('before-input-event', (_e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win?.setFullScreen(!win.isFullScreen()); });
  win.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') win?.reload(); }); // the world lives in this process, so a renderer crash only costs a reconnect
  await win.loadURL(origin);
}

async function start() {
  // the microphone, pointer lock and full screen are all the game ever needs
  const allow = new Set(['pointerLock', 'fullscreen', 'keyboardLock']);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((wc, perm, cb, d) => {
    if (!ours(d.requestingUrl ?? wc?.getURL() ?? '')) return cb(false);
    if (perm === 'media') { const t = (d as { mediaTypes?: string[] }).mediaTypes ?? []; return cb(t.length > 0 && t.every(m => m === 'audio')); }
    cb(allow.has(perm));
  });
  ses.setPermissionCheckHandler((_wc, perm, from, d) => ours(from) && (perm === 'media' ? d.mediaType === 'audio' : allow.has(perm)));

  lib = await import(pathToFileURL(join(resources, 'server', 'lib.mjs')).href) as typeof lib;
  for (const port of [...HOME_PORTS, 0]) {
    try { server = await lib.startServer({ port, host: '127.0.0.1', dataDir: join(app.getPath('userData'), 'saves'), clientDir: join(resources, 'client') }); break; }
    catch (e) { if (!['EADDRINUSE', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '') || !port) throw e; }
  }
  if (!server) throw new Error('No local port is available.');
  if (server.port !== HOME_PORTS[0] && !smoke) await dialog.showMessageBox({ type: 'warning', message: 'Your usual bases may not be listed', detail: `Another program is using port ${HOME_PORTS[0]}, where THRESHOLD keeps its solo saves. Nothing is lost: close that program and restart THRESHOLD to see them again.`, buttons: ['Continue'] });
  origin = `http://127.0.0.1:${server.port}`;

  const guard = <T>(f: () => T) => (e: IpcMainInvokeEvent) => { if (!ours(e.senderFrame?.url ?? '')) throw new Error('Refused'); return f(); };
  ipcMain.handle('threshold:host', guard(host));
  ipcMain.handle('threshold:reach', guard(reach)); ipcMain.handle('threshold:unreach', guard(unreach));
  ipcMain.handle('threshold:lan', guard(lanAddresses));
  ipcMain.handle('threshold:quit', guard(() => { app.quit(); }));
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  await createWindow();

  if (smoke) { // CI: prove the packaged app boots, serves, bridges and hosts
    const r = await win!.webContents.executeJavaScript(`(async()=>{const h=await (await fetch('/health')).json();const d=window.thresholdDesktop;return {title:document.title,version:d&&d.version,health:h,host:await d.host(),lan:await d.lanAddresses(),node:typeof process+typeof require,scripts:document.scripts.length}})()`) as object;
    console.log('SMOKE ' + JSON.stringify(r));
    app.quit();
  }
}

if (!smoke && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(start).catch(e => {
    console.error(e);
    if (!smoke) dialog.showErrorBox('THRESHOLD could not start', String((e as Error)?.message ?? e));
    app.exit(1);
  });
  app.on('activate', () => { if (!win && server) void createWindow(); });
  app.on('window-all-closed', () => app.quit());
  // finish writing saves before the process goes away
  let closed = false;
  app.on('will-quit', e => {
    if (closed || !server) return;
    e.preventDefault();
    const done = () => { closed = true; app.exit(0); };
    const t = setTimeout(done, 6000);
    void unreach(); // the router forgets by itself after two hours if this does not make it
    server.close().then(() => shut).catch(err => console.error(err)).finally(() => { clearTimeout(t); done(); });
  });
}
