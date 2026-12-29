import './polyfill.ts';
import { Client as Colyseus, type Room } from '@colyseus/sdk';
import { PROTOCOL, readInvite, type Command, type GameEvent, type HelloOk, type Snapshot } from '@threshold/shared';
import type { Session } from '../contracts.ts';

export const DEFAULT_PORT = 2567;
export interface RemoteOptions {
  /** '' = same origin; otherwise host, host:port or a full http(s) URL */
  address: string; code?: string;
  create?: { saveId: string | null; name: string };
  playerName: string; playerKey: string;
}
export interface RemoteSession extends Session {
  /** Connection trouble and recovery, for a HUD notice. */
  onStatus: ((s: 'reconnecting' | 'connected') => void) | null;
  /** Last measured round trip in ms, or null. */
  readonly ping: number | null;
}
/** Error whose message is ready to show to the player. */
export class ConnectError extends Error {}

export function parseAddress(raw: string): string {
  const a = raw.trim().replace(/^ws/i, 'http');
  if (!a) {
    if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) return location.origin;
    throw new ConnectError('Enter the address of the host, for example 192.168.1.20.');
  }
  if (typeof location !== 'undefined' && a === location.host) return location.origin; // the server that served this page
  const hasScheme = /^https?:\/\//i.test(a);
  const secure = !hasScheme && typeof location !== 'undefined' && location.protocol === 'https:';
  let u: URL;
  try { u = new URL(hasScheme ? a : `${secure ? 'https' : 'http'}://${/^[0-9a-f:]*:[0-9a-f:]*:[0-9a-f:]*$/i.test(a) ? `[${a}]` : a}`); }
  catch { throw new ConnectError(`"${raw.trim()}" is not an address THRESHOLD understands. Use something like 192.168.1.20 or 192.168.1.20:${DEFAULT_PORT}.`); }
  if (!hasScheme && !secure && !/:\d+\/?$/.test(a)) u.port = String(DEFAULT_PORT);
  return u.origin;
}
/** Codes never contain look-alikes, so a misread letter can be corrected. */
export const normaliseCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

function explain(e: unknown, origin: string, code?: string): ConnectError {
  const x = e as { code?: number; message?: string };
  const msg = x?.message ?? '';
  if (e instanceof ConnectError) return e;
  if (x?.code === 4400 && msg) return new ConnectError(msg);
  if (/not found|disposed|no rooms/i.test(msg)) return new ConnectError(`There is no lobby ${code ?? ''} at ${origin}. Codes change every time a lobby opens, so ask the host for the current one.`);
  if (/locked|full/i.test(msg)) return new ConnectError('That lobby is full.');
  if (/shutting down/i.test(msg)) return new ConnectError('That server is shutting down.');
  if (/fetch|network|refused|offline|ENOTFOUND|EHOSTUNREACH|timed? ?out|abort/i.test(msg) || x?.code === undefined || x.code === 1006) return new ConnectError(`Could not reach ${origin}. Check the address, that the host is running, and that their firewall allows the port.`);
  return new ConnectError(`Could not join: ${msg || `error ${x.code}`}`);
}
function timeout<T>(p: Promise<T>, ms: number, late?: (v: T) => void): Promise<T> {
  return new Promise((ok, bad) => {
    let done = false;
    const h = setTimeout(() => { done = true; bad(new Error('timed out')); }, ms);
    p.then(v => { clearTimeout(h); if (done) late?.(v); else ok(v); }, e => { clearTimeout(h); bad(e); });
  });
}

export async function connectRemote(o: RemoteOptions): Promise<RemoteSession> {
  const origin = parseAddress(o.address);
  const code = o.code === undefined ? undefined : normaliseCode(o.code);
  if (!o.create && !code) throw new ConnectError('Enter the five-character lobby code.');
  const opts = { protocol: PROTOCOL, playerName: o.playerName, playerKey: o.playerKey, ...(o.create ? { create: o.create } : {}) };
  let room: Room;
  try {
    const client = new Colyseus(origin);
    room = await timeout<Room>(o.create ? client.create('lobby', opts) : client.joinById(code!, opts), 12_000, r => void r.leave());
  } catch (e) { throw explain(e, origin, code); }

  Object.assign(room.reconnection, { minUptime: 0, maxRetries: 14, maxDelay: 4000, maxEnqueuedMessages: 0 }); // about 45 s of trying; the host holds the seat for 60
  let bye = '', over = false, dropped = false, ping: number | null = null;
  let sink: Session['onSnapshot'] = null;
  let queue: Snapshot[] = [];
  const closeOnce = (reason: string) => { if (over) return; over = true; clearInterval(pinger); session.onClose?.(reason); };
  const pinger = setInterval(() => { if (!dropped) room.ping(ms => { ping = ms; }); }, 3000);

  const session: RemoteSession = {
    mode: o.create ? 'host' : 'client', roomCode: room.roomId, address: origin, playerId: '',
    send(c: Command) { if (!over && !dropped) room.send('c', c); },
    get onSnapshot() { return sink; },
    set onSnapshot(f) { sink = f; if (f && queue.length) { const q = queue; queue = []; for (const s of q) f(s); } },
    onClose: null, onStatus: null,
    get ping() { return ping; },
    async close() {
      if (over) return;
      over = true; clearInterval(pinger);
      try { await timeout(room.leave(true), 1500); } catch { /* already gone */ }
    },
  };
  room.onMessage('s', (s: Snapshot) => {
    if (sink) { sink(s); return; }
    queue.push(s);                                 // main.ts may attach its handler a little later: lose nothing
    if (queue.length > 300) queue.splice(1, 1);
  });
  room.onMessage('bye', (reason: string) => { bye = String(reason); });
  room.onDrop(() => { dropped = true; session.onStatus?.('reconnecting'); });
  room.onReconnect(() => { dropped = false; session.onStatus?.('connected'); });
  room.onLeave((c: number, reason?: string) => closeOnce(bye || (c >= 4100 && c < 4200 && reason) || (c === 4000 ? 'You left the lobby.' : c === 4001 ? 'The host closed the lobby.' : 'The connection to the host was lost.')));
  room.onError((c: number, m?: string) => console.warn('[net]', c, m));

  try {
    const hello = await timeout(new Promise<HelloOk>((ok, bad) => {
      room.onMessage('hello', ok);
      room.onLeave(() => bad(new ConnectError(bye || 'The host closed the connection while joining.')));
      room.send('ready');
    }), 10_000);
    session.playerId = hello.playerId; session.roomCode = hello.roomCode;
    if (hello.isHost) session.mode = 'host';
  } catch (e) { void session.close(); throw explain(e, origin, code); }
  return session;
}
/** Join by invite or by address and code. An invite can hold two ways in (internet and local network): whichever answers first is tried first. */
export async function joinRemote(o: RemoteOptions & { code: string }): Promise<RemoteSession> {
  const inv = readInvite(o.code);
  if (!inv) {
    if (normaliseCode(o.code).length > 6) throw new ConnectError('That invite has a mistake in it. Ask the host to copy it again from their pause menu.');
    return connectRemote(o);
  }
  const answered: string[] = [];
  await new Promise<void>(done => { let left = inv.hosts.length; for (const h of inv.hosts) void fetch(`http://${h}/health`, { signal: AbortSignal.timeout(7000) }).then(async r => { if ((await r.json() as { game?: string }).game === 'threshold') { answered.push(h); done(); } }).catch(() => {}).finally(() => { if (!--left) done(); }); });
  if (!answered.length) throw new ConnectError(`Nobody answered at ${inv.hosts.join(' or ')}. The host's router or firewall is not letting you in. Ask them what their pause menu says under the invite.`);
  let last: unknown;
  for (const h of [...answered, ...inv.hosts.filter(x => !answered.includes(x))]) try { return await connectRemote({ ...o, address: h, code: inv.room }); } catch (e) { last ??= e; }
  throw last;
}
/** Events carried by a snapshot that belong to voice chat. */
export const isVoice = (e: GameEvent): e is Extract<GameEvent, { e: 'voice' }> => e.e === 'voice';
