import { Room, ServerError, matchMaker, type Client, type AuthContext, type Deferred } from '@colyseus/core';
import { randomUUID } from 'node:crypto';
import { MAX_PLAYERS, PROTOCOL, SaveError, TICK_HZ, type Command, type HelloOk, type RoomInst, type SaveGame, type Snapshot } from '@threshold/shared';
import { roomCode } from './codes.ts';
import { TokenBucket, cleanName, cleanText, parseCommand, validKey } from './guard.ts';
import type { Store } from './store.ts';

export interface WorldLike {
  join(playerId: string, playerKey: string, name: string, isHost: boolean): { ok: true } | { ok: false; reason: string };
  leave(playerId: string): void;
  command(playerId: string, c: Command): void;
  tick(dt: number): void;
  snapshot(playerId: string): Snapshot;
  toSave(): SaveGame;
  dirty: boolean;
  /** optional: hand the host role over without a leave/join cycle */
  setHost?(playerId: string): void;
  /** the simulation's live players; used to move the host flag while it has no setHost */
  players?: Map<string, { isHost?: boolean }>;
}
function setHost(w: WorldLike, id: string) {
  if (w.setHost) w.setHost(id);
  else if (w.players instanceof Map) for (const [k, p] of w.players) p.isHost = k === id;
}
export interface WorldCtor { newSave(name: string, seed?: number): SaveGame; load(raw: unknown): WorldLike }

export const SNAPSHOT_HZ = 15;
/** Process-wide because Colyseus' matchmaker is too. Set by startServer. */
export interface LobbyContext { store: Store; World: WorldCtor; graceSeconds: number; autosaveMs: number; maxLobbies: number; log(msg: string): void }
let ctx: LobbyContext | null = null;
export const setLobbyContext = (c: LobbyContext | null) => { ctx = c; };
export const lobbies = new Set<Lobby>();

export interface JoinOptions { protocol: number; playerName: string; playerKey: string; create?: { saveId: string | null; name: string } }
interface Auth { key: string; name: string }
/** 4100+: closes the client must not try to recover from. */
export const CLOSE_KICKED = 4100, CLOSE_REPLACED = 4101, CLOSE_FLOOD = 4102;
/** Friendly text travels to the player unchanged; the client recognises this code. */
export const FRIENDLY = 4400;
export const friendly = (m: string) => new ServerError(FRIENDLY, m);

interface Member {
  id: string; key: string; name: string; client: Client | null; ready: boolean;
  bucket: TokenBucket; reconnection: Deferred<Client> | null;
  /** last full state sent, so a reconnecting or reloading client can be brought up to date */
  rooms: Map<string, RoomInst>; inv?: Snapshot['inv']; base?: Snapshot['base']; full: boolean; pending: Snapshot['events'];
}

export class Lobby extends Room {
  private world!: WorldLike;
  saveId = '';
  private hostKey = '';
  private members = new Map<string, Member>();      // by playerId
  private acc = 0; private stepped = performance.now(); private inRun = false; private saveSoon = 0; private errors = 0; private closed = false;

  static override async onAuth(_token: string, o: JoinOptions, context: AuthContext): Promise<Auth> {
    if (!ctx) throw friendly('The server is not ready yet. Try again in a moment.');
    if (!o || typeof o !== 'object' || !Number.isInteger(o.protocol)) throw friendly('That client did not introduce itself properly.');
    if (o.protocol !== PROTOCOL) throw friendly(o.protocol < PROTOCOL ? 'Your game is older than this host. Update THRESHOLD and try again.' : 'This host runs an older version of THRESHOLD. Ask them to update.');
    if (!validKey(o.playerKey)) throw friendly('Your player key is missing or malformed. Reopen the game to get a new one.');
    if (o.create) {
      const sid = o.create.saveId;
      if (lobbies.size >= ctx.maxLobbies) throw friendly('This server has no room for another lobby right now.');
      if (sid != null) {
        const json = typeof sid === 'string' && sid.length <= 128 ? ctx.store.json(sid) : null;
        if (!json) throw friendly('That save no longer exists on this server.');
        // Opening an existing base needs either the machine itself or someone who has lived in it.
        const local = new Headers(context.headers as HeadersInit).get('x-threshold-local') === '1';
        if (!local && !Object.hasOwn(JSON.parse(json).players ?? {}, o.playerKey)) throw friendly('Only players who belong to that base can open it.');
      }
    }
    return { key: o.playerKey, name: cleanName(o.playerName) };
  }

  override async onCreate(o: JoinOptions) {
    const c = ctx!;
    if (!o.create) throw friendly('No lobby with that code. Codes change every time a lobby opens.');
    this.maxClients = MAX_PLAYERS + 2;              // spare seats let a crashed player reclaim their place; onJoin enforces MAX_PLAYERS
    this.maxMessagesPerSecond = 400;                // hard stop; the per-client bucket below drops long before this
    this.patchRate = null;
    this.seatReservationTimeout = 15;
    this.roomId = roomCode(code => !!matchMaker.getLocalRoomById(code));
    let save: unknown;
    if (o.create.saveId) {
      const id = o.create.saveId;
      const other = [...lobbies].find(l => l.saveId === id);
      if (other) {
        if ([...other.members.values()].some(m => m.client)) throw friendly(`That base is already open in lobby ${other.roomId}.`);
        await other.shut('The base was reopened in a new lobby.');
      }
      this.saveId = id;
      save = JSON.parse(c.store.json(id) ?? 'null');
      c.store.open(id);
    } else {
      save = c.World.newSave(cleanText(o.create.name, 40) || 'Anchor Base');
    }
    try { this.world = c.World.load(save); }
    catch (e) { throw e instanceof SaveError ? friendly(e.message) : e; }
    if (!o.create.saveId) { const s = this.world.toSave(); this.saveId = s.id; c.store.put(s); }
    this.hostKey = o.playerKey;
    lobbies.add(this);
    await this.setPrivate(true);                    // joinable by code only

    this.onMessage('c', (client: Client, raw: unknown) => this.receive(client, raw));
    this.onMessage('ready', (client: Client) => {
      const m = this.memberOf(client); if (!m) return;
      const hello: HelloOk = { playerId: m.id, roomCode: this.roomId, isHost: this.host()?.id === m.id, protocol: PROTOCOL };
      client.send('hello', hello);
      m.ready = true; m.full = true;
    });
    this.onMessage('*', () => {});
    this.setSimulationInterval(() => this.step(), 1000 / TICK_HZ);
    this.clock.setInterval(() => this.sendSnapshots(), 1000 / SNAPSHOT_HZ);
    this.clock.setInterval(() => { for (const m of this.members.values()) if (!m.client || !m.ready) this.collect(m); }, 1000);
    this.clock.setInterval(() => this.persist(false), c.autosaveMs);
    c.log(`lobby ${this.roomId} opened`);
  }

  private memberOf(client: Client) { const m = this.members.get((client.userData as { pid?: string } | undefined)?.pid ?? ''); return m?.client === client ? m : undefined; }
  private host() { const all = [...this.members.values()]; return all.find(m => m.key === this.hostKey) ?? all[0]; }

  override onJoin(client: Client, _o: JoinOptions, auth: Auth) {
    if (this.closed) throw friendly('That lobby just closed.');
    const known = [...this.members.values()].find(m => m.key === auth.key);
    if (known) {                                    // page reload or second window: take over the same body
      const old = known.client, rec = known.reconnection;
      known.client = client; known.ready = false; known.full = true; known.reconnection = null;
      client.userData = { pid: known.id };
      rec?.reject(new Error('replaced'));
      if (old) old.leave(CLOSE_REPLACED, 'You joined this lobby from another window.');
      return;
    }
    if (this.members.size >= MAX_PLAYERS) throw friendly(`That lobby is full (${MAX_PLAYERS} of ${MAX_PLAYERS}).`);
    const id = randomUUID().slice(0, 8);
    const hostNow = auth.key === this.hostKey || this.members.size === 0;
    const r = this.world.join(id, auth.key, auth.name, hostNow);
    if (!r.ok) throw friendly(r.reason);
    this.members.set(id, { id, key: auth.key, name: auth.name, client, ready: false, bucket: new TokenBucket(150, 90), reconnection: null, rooms: new Map(), full: true, pending: [] });
    client.userData = { pid: id };
    if (hostNow) setHost(this.world, id);
    ctx?.log(`lobby ${this.roomId}: ${this.members.size}/${MAX_PLAYERS} players`);
  }

  override onDrop(client: Client) {
    const m = this.memberOf(client);
    if (!m || this.closed) return;
    m.client = null;
    const rec = this.allowReconnection(client, ctx?.graceSeconds ?? 60);
    m.reconnection = rec;
    rec.then(() => {}, () => { if (m.reconnection === rec && !m.client) this.remove(m); });
  }
  override onReconnect(client: Client) {
    const m = this.members.get((client.userData as { pid?: string } | undefined)?.pid ?? '');
    if (!m) throw friendly('Your place in the lobby has expired.');
    m.client = client; m.reconnection = null; m.ready = true; m.full = true;
  }
  override onLeave(client: Client) { const m = this.memberOf(client); if (m) this.remove(m); }

  private remove(m: Member) {
    if (!this.members.delete(m.id)) return;
    try { this.world.leave(m.id); } catch (e) { this.fail('leave', e); }
    const next = this.host();
    // hostKey stays with the creator so they reclaim the role on return; until then the longest-present player holds it.
    if (next) setHost(this.world, next.id);
    if (!this.members.size) this.persist(true);
    ctx?.log(`lobby ${this.roomId}: ${this.members.size}/${MAX_PLAYERS} players`);
  }

  private receive(client: Client, raw: unknown) {
    const m = this.memberOf(client);
    if (!m) return;
    if (!m.bucket.take()) { if (m.bucket.refused > 600) client.leave(CLOSE_FLOOD, 'Too many messages.'); return; }
    const c = parseCommand(raw);
    if (!c) return;
    try { this.world.command(m.id, c); } catch (e) { this.fail(`command ${c.t}`, e); }
  }
  private step() {
    // measured here: Colyseus' deltaTime is shared with its other clock timers and under-reports
    const dt = 1 / TICK_HZ, now = performance.now();
    this.acc = Math.min(this.acc + (now - this.stepped) / 1000, dt * 6); this.stepped = now; // never spiral after a stall
    while (this.acc >= dt - 1e-4) { this.acc -= dt; try { this.world.tick(dt); } catch (e) { this.fail('tick', e); } }
    if (this.saveSoon && performance.now() > this.saveSoon) { this.saveSoon = 0; this.persist(false); }
  }
  /** Pull a player's snapshot and remember the slow-changing parts. */
  private collect(m: Member): Snapshot | null {
    let s: Snapshot;
    try { s = this.world.snapshot(m.id); } catch (e) { this.fail('snapshot', e); return null; }
    for (const r of s.rooms ?? []) m.rooms.set(r.id, r);
    for (const id of s.dropRooms ?? []) m.rooms.delete(id);
    if (s.inv) m.inv = s.inv;
    if (s.base) m.base = s.base.catalog ? s.base : { ...s.base, catalog: m.base?.catalog ?? [] };
    if (this.inRun && !s.run) this.saveSoon = performance.now() + 500; // a run just ended: worth keeping right away
    this.inRun = !!s.run;
    if (!m.client || !m.ready) { // keep only what still matters when they are back
      m.pending.push(...s.events.filter(e => e.e === 'runEnd' || e.e === 'died' || e.e === 'chat' || e.e === 'milestone' || e.e === 'doc' || e.e === 'kick'));
      if (m.pending.length > 40) m.pending.splice(0, m.pending.length - 40);
    }
    return s;
  }
  private sendSnapshots() {
    for (const m of [...this.members.values()]) {
      if (!m.client || !m.ready) continue;
      let s = this.collect(m);
      if (!s) continue;
      if (m.full) {
        s = { ...s, rooms: [...m.rooms.values()], inv: m.inv, base: m.base, events: [...m.pending, ...s.events] };
        m.full = false; m.pending = [];
      }
      m.client.send('s', s);
      const kick = s.events.find(e => e.e === 'kick');
      if (kick) { const c = m.client; this.remove(m); c.leave(CLOSE_KICKED, kick.reason.slice(0, 100)); }
    }
  }
  persist(force: boolean) {
    if (!this.world || !ctx || (!force && !this.world.dirty)) return;
    try { const s = this.world.toSave(); s.id = this.saveId; ctx.store.put(s); } catch (e) { this.fail('save', e); }
  }
  private fail(where: string, e: unknown) {
    if (this.errors++ < 20 || this.errors % 500 === 0) console.error(`[lobby ${this.roomId}] ${where} failed (${this.errors})`, e);
  }
  /** Save, tell everyone, dispose. */
  async shut(reason: string) {
    if (this.closed) return;
    this.closed = true;
    this.persist(true);
    lobbies.delete(this);
    this.broadcast('bye', reason);
    for (const m of this.members.values()) m.reconnection?.reject(new Error('closing'));
    await this.disconnect();
  }
  override onBeforeShutdown() { void this.shut('The host closed the lobby.'); }
  override onDispose() {
    if (this.world && !this.closed) this.persist(true);
    this.closed = true;
    lobbies.delete(this);
    ctx?.log(`lobby ${this.roomId} closed`);
  }
}
