/** Embeddable server: used by the dedicated CLI, the desktop app and the tests. */
import http from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AddressInfo } from 'node:net';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { TokenBucket } from './guard.ts';
import { createHandler, isLocal } from './http.ts';
import { Lobby, lobbies, setLobbyContext, type WorldCtor } from './lobby.ts';
import { Store } from './store.ts';

export { Store } from './store.ts';
export type { WorldCtor, WorldLike } from './lobby.ts';
export const VERSION = '0.1.0';

export interface ServerOptions {
  port?: number;                       // default 2567; 0 = any free port
  host?: string;                       // default 127.0.0.1 (the CLI passes 0.0.0.0)
  dataDir?: string;
  clientDir?: string | null;           // built web client; null = do not serve; default: auto-detect
  adminToken?: string;
  graceSeconds?: number; autosaveMs?: number; maxLobbies?: number;
  World?: WorldCtor;                   // tests
  log?: (msg: string) => void;
}
export { openPort, isPrivate, type Opening, type Reach } from './nat.ts';
export interface RunningServer {
  port: number;
  /** Additionally accept connections on another interface (desktop: go from loopback-only to LAN). Returns the bound port. */
  listen(host: string, port: number): Promise<number>;
  /** Write every open lobby to disk now. */
  flush(): void;
  close(): Promise<void>;
}
function findClient(): string | null {
  const here = dirname(fileURLToPath(import.meta.url));
  for (const d of [process.env.THRESHOLD_CLIENT_DIR, join(here, 'public'), join(here, '../../client/dist')]) if (d && existsSync(join(d, 'index.html'))) return resolve(d);
  return null;
}
let running = false;

export async function startServer(opts: ServerOptions = {}): Promise<RunningServer> {
  if (running) throw new Error('A THRESHOLD server is already running in this process');
  running = true;
  let store: Store | undefined;
  const fronts: http.Server[] = [];
  try {
    store = new Store(opts.dataDir ?? process.env.THRESHOLD_DATA ?? resolve('data'));
    const World = opts.World ?? ((await import('@threshold/sim')).World as unknown as WorldCtor);
    const log = opts.log ?? (() => {});
    setLobbyContext({ store, World, log, graceSeconds: opts.graceSeconds ?? 60, autosaveMs: opts.autosaveMs ?? 30_000, maxLobbies: opts.maxLobbies ?? 64 });

    // Colyseus answers on an internal http.Server that never binds; the listeners below decide what reaches it.
    const inner = http.createServer();
    const server = new Server({ greet: false, gracefullyShutdown: false, transport: new WebSocketTransport({ server: inner, maxPayload: 48 * 1024, pingInterval: 5000, pingMaxRetries: 3 }) });
    server.define('lobby', Lobby);
    await server.serverless();
    inner.emit('listening');           // starts the transport's heartbeat

    const web = createHandler({ store, World, clientDir: opts.clientDir === undefined ? findClient() : opts.clientDir, adminToken: opts.adminToken ?? (process.env.THRESHOLD_ADMIN_TOKEN || undefined), version: VERSION });
    const doors = new Map<string, TokenBucket>(); // matchmaking rate per address: makes guessing room codes hopeless
    const gate = (req: http.IncomingMessage) => {
      const ip = req.socket.remoteAddress ?? '';
      if (doors.size > 5000) doors.clear();
      let b = doors.get(ip); if (!b) doors.set(ip, (b = new TokenBucket(40, 1)));
      return b.take();
    };
    const listen = (host: string, port: number) => new Promise<number>((ok, bad) => {
      const s = http.createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, (req, res) => {
        if (!req.url?.startsWith('/matchmake/')) { void web(req, res); return; }
        const refuse = (status: number, error: string) => { res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', connection: 'close' }); res.end(JSON.stringify({ code: 4400, error })); };
        if (req.method === 'POST') {
          const n = req.headers['content-length'];
          if (n === undefined || Number(n) > 4096) return refuse(413, 'Request too large.');
          if (!gate(req)) return refuse(429, 'Too many attempts. Wait a few seconds and try again.');
        }
        if (isLocal(req)) req.headers['x-threshold-local'] = '1'; else delete req.headers['x-threshold-local'];
        inner.emit('request', req, res);
      });
      s.on('upgrade', (req, socket, head) => { inner.emit('upgrade', req, socket, head); });
      s.on('clientError', (e: NodeJS.ErrnoException, socket) => { // browsers open spare connections; one that idles out is closed quietly, or its next request would read this as the answer
        if (e.code === 'ERR_HTTP_REQUEST_TIMEOUT' || e.code === 'ECONNRESET') { socket.destroy(); return; } if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); });
      s.once('error', bad);
      s.listen(port, host, () => { s.off('error', bad); s.on('error', e => console.error('[http]', e)); fronts.push(s); ok((s.address() as AddressInfo).port); });
    });
    const port = await listen(opts.host ?? '127.0.0.1', opts.port ?? 2567);
    const st = store;
    let closing: Promise<void> | null = null;
    return {
      port, listen,
      flush() { for (const l of lobbies) l.persist(true); },
      close: () => closing ??= (async () => {
        for (const l of lobbies) l.persist(true);  // data first, manners second
        await server.gracefullyShutdown(false);
        inner.emit('close');
        await Promise.all(fronts.map(s => new Promise<void>(r => { s.close(() => r()); s.closeAllConnections(); })));
        setLobbyContext(null); st.close(); running = false;
      })(),
    };
  } catch (e) {
    for (const s of fronts) s.close();
    setLobbyContext(null); store?.close(); running = false;
    throw e;
  }
}
