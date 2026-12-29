import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCHEMA_VERSION, SOUND_KEYS, type Command, type Snapshot } from '../packages/shared/src/index.ts';
import { connectRemote, normaliseCode, parseAddress, type RemoteSession } from '../packages/client/src/net/remote.ts';
import { TokenBucket, cleanName, parseCommand } from '../packages/server/src/guard.ts';
import { startServer, Store, type RunningServer, type ServerOptions, type WorldCtor } from '../packages/server/src/lib.ts';
import { FakeWorld } from './fake-world.ts';

let dir = '', server: RunningServer | null = null;
const sessions: RemoteSession[] = [];
const seen = new Map<RemoteSession, Snapshot[]>();
const addr = () => `127.0.0.1:${server!.port}`;
const boot = async (o: ServerOptions = {}) => (server = await startServer({ port: 0, dataDir: dir, clientDir: null, World: FakeWorld as unknown as WorldCtor, ...o }));
async function connect(who: string, o: { code?: string; create?: { saveId: string | null; name: string } }) {
  const s = await connectRemote({ address: addr(), playerName: who, playerKey: `key-${who}-0000`, ...o });
  const log: Snapshot[] = []; seen.set(s, log); s.onSnapshot = x => log.push(x); sessions.push(s);
  return s;
}
const host = (name = 'Base') => connect('host', { create: { saveId: null, name } });
const until = (f: () => unknown, ms = 4000) => vi.waitFor(() => { if (!f()) throw new Error(`not yet: ${f}`); }, { timeout: ms, interval: 15 });
const last = (s: RemoteSession) => seen.get(s)!.at(-1);
const api = (path: string, init?: RequestInit) => fetch(`http://${addr()}${path}`, init);
/** fetch() forbids setting Host, node:http does not */
const rawGet = (path: string, headers: Record<string, string> = {}) => new Promise<{ status: number; body: string }>((ok, bad) => {
  http.get({ host: '127.0.0.1', port: server!.port, path, headers, agent: false }, r => { let b = ''; r.on('data', d => (b += d)); r.on('end', () => ok({ status: r.statusCode!, body: b })); }).on('error', bad);
});

beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'threshold-')); FakeWorld.instances = []; });
afterEach(async () => {
  await Promise.all(sessions.splice(0).map(s => s.close()));
  await server?.close(); server = null; seen.clear();
  rmSync(dir, { recursive: true, force: true });
});

describe('lobby', () => {
  it('creates a lobby, joins by code, streams snapshots and refuses a seventh player', async () => {
    await boot();
    const h = await host();
    expect(h.mode).toBe('host'); expect(h.roomCode).toMatch(/^[ACDEFGHJKMNPQRTWXY34679]{5}$/);
    const others: RemoteSession[] = [];
    for (let i = 1; i < 6; i++) others.push(await connect(`p${i}`, { code: ` ${h.roomCode!.toLowerCase()} ` }));
    expect(others.every(s => s.mode === 'client')).toBe(true);
    await until(() => last(h)?.players.length === 5 && others.every(s => last(s)?.players.length === 5));
    expect(seen.get(h)![0]!.rooms).toHaveLength(1);
    expect(last(h)!.self.isHost).toBe(true);
    await expect(connect('p7', { code: h.roomCode! })).rejects.toThrow(/full/i);
    const n = seen.get(h)!.length, t0 = performance.now(), w0 = last(h)!.t;
    await until(() => seen.get(h)!.length >= n + 15);
    const secs = (performance.now() - t0) / 1000, hz = 15 / secs;
    expect((last(h)!.t - w0) / secs).toBeGreaterThan(0.75); expect((last(h)!.t - w0) / secs).toBeLessThan(1.25); // world time is wall time
    expect(hz).toBeGreaterThan(8); expect(hz).toBeLessThan(22);
    h.send({ t: 'chat', text: 'hello' });
    await until(() => seen.get(others[4]!)!.some(s => s.events.some(e => e.e === 'chat' && e.text === 'hello')));
  }, 15000);

  it('ignores malformed commands and survives floods', async () => {
    await boot();
    const h = await host();
    const bad = [null, 5, 'x', {}, { t: 'nope' }, { t: '__proto__' }, { t: 'use' }, { t: 'use', uid: 'x'.repeat(5000) }, { t: 'input', i: [{ seq: 1, dt: NaN }] }, { t: 'nudge', uid: 'a', x: Infinity, z: 0, rot: 0 }];
    for (const b of bad) h.send(b as Command);
    for (let i = 0; i < 300; i++) h.send({ t: 'attack' });
    h.send({ t: 'attack' });
    await until(() => FakeWorld.instances[0]!.commands.length > 50);
    await new Promise(r => setTimeout(r, 1200));   // bucket refills
    h.send({ t: 'chat', text: 'still here' });
    await until(() => seen.get(h)!.some(s => s.events.some(e => e.e === 'chat')));
    const got = FakeWorld.instances[0]!.commands;
    expect(got.filter(c => c.c.t === 'attack').length).toBeLessThan(290);
    expect(got.every(c => c.c.t === 'attack' || c.c.t === 'chat')).toBe(true);
  }, 10000);

  it('explains protocol mismatch, unknown codes and unreachable hosts', async () => {
    await boot();
    const h = await host();
    const r = await api(`/matchmake/joinById/${h.roomCode}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ protocol: 99, playerKey: 'abcdefgh', playerName: 'x' }) });
    expect(r.ok).toBe(false); expect(await r.text()).toMatch(/older version of THRESHOLD/);
    await expect(connect('x', { code: 'AAAAA' })).rejects.toThrow(/no lobby AAAAA/i);
    await expect(connectRemote({ address: '127.0.0.1:1', code: 'AAAAA', playerName: 'x', playerKey: 'abcdefgh' })).rejects.toThrow(/could not reach/i);
  });

  it('promotes the next player when the host leaves and gives the role back on return', async () => {
    await boot();
    const h = await host(), b = await connect('bee', { code: h.roomCode! });
    await h.close();
    await until(() => last(b)?.self.isHost);
    const again = await connect('host', { code: h.roomCode! });
    expect(again.mode).toBe('host');
    await until(() => last(again)?.self.isHost && last(b)?.self.isHost === false);
  });

  it('keeps the seat through a dropped connection and resends full state', async () => {
    await boot();
    const h = await host(), b = await connect('bee', { code: h.roomCode! });
    await until(() => last(b));
    const status: string[] = []; b.onStatus = s => status.push(s);
    const before = seen.get(b)!.length;
    // cut every socket under the server's feet, as a flaky network would
    const { matchMaker } = await import('../packages/server/node_modules/@colyseus/core/build/index.mjs' as string) as { matchMaker: { getLocalRoomById(id: string): unknown } };
    const room = matchMaker.getLocalRoomById(h.roomCode!) as unknown as { clients: { sessionId: string; ref: { terminate(): void } }[] };
    for (const c of [...room.clients]) c.ref.terminate();
    await until(() => status.includes('connected'), 6000);
    await until(() => seen.get(b)!.slice(before).some(s => s.rooms?.length));
    expect(FakeWorld.instances[0]!.players.has(b.playerId)).toBe(true);
    expect(FakeWorld.instances[0]!.players.size).toBe(2);
  }, 10000);

  it('lets a reloaded page take over its own body even in a full lobby', async () => {
    await boot();
    const h = await host();
    for (let i = 1; i < 6; i++) await connect(`p${i}`, { code: h.roomCode! });
    const old = sessions[3]!; let closed = ''; old.onClose = r => { closed = r; };
    const neu = await connect('p3', { code: h.roomCode! });
    expect(neu.playerId).toBe(old.playerId);
    await until(() => closed); expect(closed).toMatch(/another window/);
    await until(() => last(neu)?.rooms?.length || seen.get(neu)!.some(s => s.rooms?.length));
  }, 10000);
});

describe('persistence', () => {
  it('saves when the last player leaves and reloads in a new process', async () => {
    await boot();
    const h = await host('Yellow House');
    h.send({ t: 'chat', text: 'one' });
    await until(() => FakeWorld.instances[0]!.save.stats.chats === 1);
    await h.close();
    await until(async () => true);
    await vi.waitFor(async () => expect(((await (await api('/health')).json()) as { lobbies: number }).lobbies).toBe(0), { timeout: 3000 });
    const list = await (await api('/api/saves')).json() as { id: string; name: string; tier: number }[];
    expect(list).toHaveLength(1); expect(list[0]).toMatchObject({ name: 'Yellow House', tier: 1 });
    await server!.close(); await boot();
    const h2 = await connect('host', { create: { saveId: list[0]!.id, name: '' } });
    expect(FakeWorld.instances.at(-1)!.save.stats.chats).toBe(1);
    expect(h2.mode).toBe('host');
    await expect(connect('other', { create: { saveId: list[0]!.id, name: '' } })).rejects.toThrow(/already open/);
    expect((await api(`/api/saves/${list[0]!.id}`, { method: 'DELETE' })).status).toBe(409);
  }, 10000);

  it('flushes open lobbies on shutdown and tells the players', async () => {
    await boot();
    const h = await host(); let why = ''; h.onClose = r => { why = r; };
    h.send({ t: 'chat', text: 'x' });
    await until(() => FakeWorld.instances[0]!.save.stats.chats === 1);
    await server!.close(); server = null;
    await until(() => why); expect(why).toMatch(/closed/);
    const st = new Store(dir); const row = JSON.parse(st.json(st.list()[0]!.id)!); st.close();
    expect(row.stats.chats).toBe(1);
  });

  it('backs up the original before a migrated save is overwritten and keeps ten backups', async () => {
    const v1 = { schemaVersion: 1, id: 'old-base', name: 'Old', worldTime: 7200, base: { tier: 2, furniture: [] }, stash: { items: [] }, players: {}, research: {} };
    let st = new Store(dir); st.putRaw('old-base', 'Old', 1, JSON.stringify(v1)); st.close();
    await boot();
    const h = await connect('host', { create: { saveId: 'old-base', name: '' } });
    await h.close(); await server!.close(); server = null;
    st = new Store(dir);
    expect(JSON.parse(st.json('old-base')!).schemaVersion).toBe(SCHEMA_VERSION);
    expect(JSON.parse(st.backups('old-base').find(b => b.reason === 'migration')!.json)).toEqual(v1);
    const s = JSON.parse(st.json('old-base')!);
    for (let i = 0; i < 14; i++) { st.open('old-base'); st.put(s); }
    const b = st.backups('old-base');
    expect(b).toHaveLength(11); expect(b.at(-1)!.reason).toBe('migration'); // ten newest plus the pre-migration original
    st.close();
  });
});

describe('http', () => {
  it('imports, exports and deletes saves; refuses garbage, newer saves and foreign origins', async () => {
    await boot({ adminToken: 'sesame' });
    const save = FakeWorld.newSave('Shared');
    const post = (body: string, q = '') => api(`/api/saves/import${q}`, { method: 'POST', body });
    const a = await (await post(JSON.stringify(save))).json() as { id: string }, b = await (await post(JSON.stringify(save), '?copy=1')).json() as { id: string };
    expect(a.id).toBe(save.id); expect(b.id).not.toBe(save.id);
    // the same base again: newer replaces older, older never replaces newer
    const stored = async () => JSON.parse(await (await api(`/api/saves/${save.id}/export`)).text()).stats.v;
    await post(JSON.stringify({ ...save, updatedAt: '2026-01-02T00:00:00Z', stats: { v: 2 } })); expect(await stored()).toBe(2);
    expect(await (await post(JSON.stringify({ ...save, updatedAt: '2026-01-01T00:00:00Z', stats: { v: 1 } }))).json()).toMatchObject({ kept: true }); expect(await stored()).toBe(2);
    expect((await post('{nope')).status).toBe(400);
    const newer = await post(JSON.stringify({ ...save, schemaVersion: SCHEMA_VERSION + 1 }));
    expect(newer.status).toBe(400); expect(await newer.text()).toMatch(/newer version/);
    expect((await post('x'.repeat(9 * 1024 * 1024)).catch(() => ({ status: 413 }))).status).toBe(413);
    expect(JSON.parse(await (await api(`/api/saves/${a.id}/export`)).text()).name).toBe('Shared');
    expect((await api(`/api/saves/${a.id}`, { method: 'DELETE' })).status).toBe(200);
    expect((await api(`/api/saves/${a.id}/export`)).status).toBe(404);
    expect((await api('/api/saves', { headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect((await rawGet('/api/saves', { host: 'evil.example' })).status).toBe(403);
    expect((await rawGet('/api/saves', { 'x-forwarded-for': '8.8.8.8' })).status).toBe(403);
    expect((await rawGet('/api/saves', { 'x-forwarded-for': '8.8.8.8', authorization: 'Bearer sesame' })).status).toBe(200);
    expect((await rawGet('/api/saves', { 'x-forwarded-for': '8.8.8.8', authorization: 'Bearer wrong' })).status).toBe(403);
  });

  it('serves the client without leaking files outside it', async () => {
    const pub = join(dir, 'pub'); mkdirSync(join(pub, 'assets'), { recursive: true });
    writeFileSync(join(pub, 'index.html'), '<title>T</title>'); writeFileSync(join(pub, 'assets/a.js'), '1'); writeFileSync(join(dir, 'secret.txt'), 'secret');
    await boot({ clientDir: pub });
    expect((await api('/')).headers.get('content-type')).toMatch(/html/);
    expect((await api('/assets/a.js')).headers.get('content-type')).toMatch(/javascript/);
    expect(await (await api('/some/route')).text()).toMatch(/<title>/);
    expect((await api('/missing.js')).status).toBe(404);
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/..%5c..%5c..%5csecret.txt', '//secret.txt', '/%00']) expect((await rawGet(p)).body).not.toContain('secret');
  });
});

describe('units', () => {
  it('guards commands, names, addresses and rates', () => {
    expect(parseCommand({ t: 'move', from: 'hands', uid: 'a', to: 'c:stash' })).toBeTruthy();
    expect(parseCommand({ t: 'move', from: 'hands', uid: 'a', to: 'elsewhere' })).toBeNull();
    expect(parseCommand({ t: 'chat', text: '  \u202ehi\n\n there ' })).toEqual({ t: 'chat', text: 'hi there' });
    expect(parseCommand({ t: 'voice', to: 'x', data: { sdp: 'y'.repeat(20000) } })).toBeNull();
    expect(cleanName('\u0000')).toBe('Wanderer'); expect(cleanName('a'.repeat(99))).toHaveLength(20);
    expect(parseAddress('10.0.0.2')).toBe('http://10.0.0.2:2567'); expect(parseAddress('play.example.com:80/')).toBe('http://play.example.com');
    expect(parseAddress('https://play.example.com/x')).toBe('https://play.example.com'); expect(() => parseAddress('not an address')).toThrow();
    expect(normaliseCode(' ab-c3d ')).toBe('ABC3D');
    const b = new TokenBucket(2, 1); expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    expect(SOUND_KEYS.length).toBeGreaterThan(40);
  });
});

// The real simulation behind the real server.
const sim = new URL('../packages/sim/src/index.ts', import.meta.url);
describe.skipIf(!existsSync(sim) || !/export (class|\{[^}]*\b)\s*World\b/.test(readFileSync(sim, 'utf8')))('with the real simulation', () => {
  it('plays: two players in a hub, movement acknowledged, save round trip', async () => {
    await boot({ World: undefined });
    const h = await host('Real'), b = await connect('bee', { code: h.roomCode! });
    await until(() => last(h)?.players.length === 1 && last(b)?.players.length === 1);
    expect(seen.get(b)![0]!.rooms!.length).toBeGreaterThan(0);
    expect(last(h)!.self.isHost).toBe(true); expect(last(b)!.self.isHost).toBe(false);
    for (let i = 1; i <= 20; i++) h.send({ t: 'input', i: [{ seq: i, dt: 0.05, mx: 0, mz: 1, yaw: 0, pitch: 0, sprint: false, crouch: false }] });
    await until(() => last(h)!.self.ack === 20);
    b.send({ t: 'voice', to: h.playerId, data: { hello: 1 } });
    await until(() => seen.get(h)!.some(s => s.events.some(e => e.e === 'voice')));
    await h.close();
    await until(() => last(b)!.self.isHost);
    await b.close();
    await vi.waitFor(async () => expect(((await (await api('/health')).json()) as { lobbies: number }).lobbies).toBe(0), { timeout: 3000 });
    const [row] = await (await api('/api/saves')).json() as { id: string }[];
    const again = await connect('host', { create: { saveId: row!.id, name: '' } });
    await until(() => last(again));
  }, 20000);
});
