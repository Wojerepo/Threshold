import type { IncomingMessage, ServerResponse } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { PROTOCOL, SCHEMA_VERSION, SaveError } from '@threshold/shared';
import { lobbies, type WorldCtor } from './lobby.ts';
import type { Store } from './store.ts';

export const MAX_IMPORT = 8 * 1024 * 1024;
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8',
};
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: mediastream:; font-src 'self' data:; connect-src * blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

const LOOP = /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;
const loopHost = (h: string) => { try { return /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(new URL(`http://${h}`).hostname); } catch { return false; } };
/** Truly this machine: the socket is loopback, nothing says it was proxied, and the browser thinks so too (defeats DNS rebinding). */
export function isLocal(req: IncomingMessage): boolean {
  const h = req.headers;
  if (!LOOP.test(req.socket.remoteAddress ?? '') || h['x-forwarded-for'] || h.forwarded || h['x-real-ip'] || h['cf-connecting-ip']) return false;
  if (!loopHost(h.host ?? '')) return false;
  if (h.origin) { try { return loopHost(new URL(h.origin).host); } catch { return false; } }
  return true;
}
const sha = (s: string) => createHash('sha256').update(s).digest();
function isAdmin(req: IncomingMessage, token: string | undefined) {
  if (!token) return false;
  const given = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
  return !!given && timingSafeEqual(sha(given), sha(token));
}
const json = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body));
};
class TooBig extends Error {}
async function body(req: IncomingMessage, max: number): Promise<string> {
  if (Number(req.headers['content-length'] ?? 0) > max) throw new TooBig();
  const parts: Buffer[] = []; let n = 0;
  for await (const c of req as AsyncIterable<Buffer>) { n += c.length; if (n > max) throw new TooBig(); parts.push(c); }
  return Buffer.concat(parts).toString('utf8');
}

export function createHandler(o: { store: Store; World: WorldCtor; clientDir: string | null; adminToken?: string; version: string }) {
  async function api(req: IncomingMessage, res: ServerResponse, path: string) {
    // CORS: a Vite dev server on this machine may call the API; other origins may not read it.
    const origin = req.headers.origin;
    let sameMachine = false;
    if (origin) { try { sameMachine = loopHost(new URL(origin).host); } catch { /* opaque origin */ } }
    if (origin && sameMachine) {
      res.setHeader('access-control-allow-origin', origin); res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'authorization, content-type'); res.setHeader('access-control-allow-methods', 'GET, POST, DELETE');
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (!isLocal(req) && !isAdmin(req, o.adminToken)) return json(res, 403, { error: 'Saves can only be managed from the machine that hosts them.' });
    if (path === '/api/saves' && req.method === 'GET') return json(res, 200, o.store.list());
    if (path === '/api/saves/import' && req.method === 'POST') {
      let raw: unknown;
      try { raw = JSON.parse(await body(req, MAX_IMPORT)); }
      catch (e) {
        if (e instanceof TooBig) { res.setHeader('connection', 'close'); return json(res, 413, { error: 'That file is too large to be a save.' }); }
        return json(res, 400, { error: 'That file is not a THRESHOLD save (invalid JSON).' });
      }
      try {
        const s = o.World.load(raw).toSave();
        if (typeof s.id !== 'string' || !/^[\w.:-]{1,100}$/.test(s.id)) s.id = o.store.freshId();
        if (o.store.has(s.id)) {
          if (new URL(req.url!, 'http://x').searchParams.has('copy')) s.id = o.store.freshId();
          else {
            // Same base coming back from a client: the newer of the two wins, and what gets replaced goes to save_backups.
            [...lobbies].find(l => l.saveId === s.id)?.persist(false);
            const mine = Date.parse(JSON.parse(o.store.json(s.id)!).updatedAt ?? '') || 0, theirs = Date.parse((raw as { updatedAt?: string }).updatedAt ?? '') || 0;
            if (mine > theirs || [...lobbies].some(l => l.saveId === s.id)) return json(res, 200, { id: s.id, name: s.name, kept: true });
            o.store.open(s.id);
          }
        }
        s.name = String(s.name || 'Imported base').slice(0, 60);
        o.store.put(s);
        return json(res, 200, { id: s.id, name: s.name });
      } catch (e) { return json(res, 400, { error: e instanceof SaveError ? e.message : 'That save could not be read.' }); }
    }
    const m = /^\/api\/saves\/([^/]{1,128})(\/export)?$/.exec(path);
    if (m) {
      const id = m[1]!, open = [...lobbies].find(l => l.saveId === id);
      if (m[2] && req.method === 'GET') {
        open?.persist(false);
        const text = o.store.json(id);
        if (!text) return json(res, 404, { error: 'No such save.' });
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="threshold-${id.replace(/[^\w-]/g, '').slice(0, 40)}.json"` });
        res.end(text); return;
      }
      if (!m[2] && req.method === 'DELETE') {
        if (open) return json(res, 409, { error: 'That base is open in a lobby right now.' });
        return o.store.delete(id) ? json(res, 200, { ok: true }) : json(res, 404, { error: 'No such save.' });
      }
    }
    return json(res, 404, { error: 'Not found' });
  }

  function file(req: IncomingMessage, res: ServerResponse, path: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
    if (!o.clientDir) { res.writeHead(200, { 'content-type': 'text/plain' }); res.end('THRESHOLD server is running. Connect with the game client.'); return; }
    const root = resolve(o.clientDir);
    let full = resolve(join(root, normalize('/' + path)));
    if (path.includes('\0') || (full !== root && !full.startsWith(root + sep)) || /(^|[\\/])\./.test(path)) return json(res, 404, { error: 'Not found' });
    let st = statSync(full, { throwIfNoEntry: false });
    if (!st?.isFile()) {
      if (extname(path) && path !== '/') return json(res, 404, { error: 'Not found' });
      full = join(root, 'index.html'); st = statSync(full, { throwIfNoEntry: false });
      if (!st?.isFile()) return json(res, 404, { error: 'The client has not been built. Run: pnpm build' });
    }
    const html = full.endsWith('.html');
    res.writeHead(200, {
      'content-type': MIME[extname(full).toLowerCase()] ?? 'application/octet-stream', 'content-length': st.size,
      'cache-control': /[\\/]assets[\\/]/.test(full) ? 'public, max-age=31536000, immutable' : 'no-cache',
      ...(html ? { 'content-security-policy': CSP } : {}),
    });
    if (req.method === 'HEAD') { res.end(); return; }
    createReadStream(full).on('error', () => res.destroy()).pipe(res);
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer');
      let path: string;
      try { path = decodeURIComponent((req.url ?? '/').split('?')[0]!); } catch { return json(res, 400, { error: 'Bad request' }); }
      if (path === '/health') {
        res.setHeader('access-control-allow-origin', '*');
        return json(res, 200, { ok: true, game: 'threshold', version: o.version, protocol: PROTOCOL, schema: SCHEMA_VERSION, lobbies: lobbies.size, players: [...lobbies].reduce((a, l) => a + l.clients.length, 0) });
      }
      if (path.startsWith('/api/')) return await api(req, res, path);
      return file(req, res, path);
    } catch (e) {
      console.error('[http]', e);
      if (!res.headersSent) json(res, 500, { error: 'Something went wrong on the server.' }); else res.destroy();
    }
  };
}
