import {
  pushOut, topAt, type Standing,
  BASE_CAPACITY, MAX_PLAYERS, Rng, SCHEMA_VERSION, SPOIL, WEIGHT_CAP, WEIGHT_COMFORT, canPlace, findSpot, canStack, clamp, dist, doorPassable, doorPos,
  forward, hubMid, freshness, insert, loadSave, mergeSpoil, propDef, setSpoilMult, sizeOf, stepMovement, waterDepthAt, weightOf, wrapAngle, yawTo, clearLine, cachedColliders,
  type BaseView, type Command, type Container, type ContainerRef, type DoorInst, type FloorDef, type GameEvent, type InputCmd, type ItemStack, type LootContainerKind, type MoveEnv, type Obb, type PlayerSave,
  type RoomInst, type RunSummary, type SaveGame, type Snapshot, type SoundKey, type Target, type Tone, type FrameFault,
} from '@threshold/shared';
import { fixtureOf } from '@threshold/shared';
import { ENTITIES, ARCHIVE, CONTENT_VERSION, FLOORS, ITEMS, itemDef } from '@threshold/content';
import type { Action, Entity, Ground, LootBox, Player, Run } from './state.ts';
import { generate, isAsymmetric, reshape, rewire, wayBack, type Rooms } from './worldgen.ts';
import { field, fieldDist, freeSpot, offAxis, sees, keepClear } from './nav.ts';
import { damageEntity, hearNoise, spawn, stun, tickEntities } from './ai.ts';
import * as Hub from './hub.ts';
import * as Trail from './trail.ts';
import * as Gear from './gear.ts';
import type { LootEntry, WeaponDef } from '@threshold/shared';
import * as Jobs from './jobs.ts';
import * as Console from './console.ts';
import * as Route from './route.ts';
import * as Emotes from './emotes.ts';

const defs = (id: string) => itemDef(id);
/** Pace of two people sharing one load, whichever end they have. */
const TEAM_HAUL = 0.72;
const FOOD_MIN = 75, WATER_MIN = 55;     // minutes to empty at rest on an expedition
const SEALING_AT = 90;                   // seconds before the seal when the threshold starts to fail
/** How long a threshold holds, in seconds. Drawn afresh each time it opens; nobody is told. */
export const HOLDS = [15 * 60, 30 * 60] as const;
/** With the time limit switched off. Finite, so it survives being sent as JSON. */
const FOREVER = 1e9;
let uidN = 0;
/** Animation key for a timed action, from its label. */
const actKind = (l: string) => /reviv/i.test(l) ? 'revive' : /search|develop/i.test(l) ? 'search' : /drink/i.test(l) ? 'drink' : /eat/i.test(l) ? 'eat' : /^reading/i.test(l) ? 'read' : /^treating/i.test(l) ? 'bandage' : /build/i.test(l) ? 'build' : /^making|cook/i.test(l) ? 'craft' : /reload/i.test(l) ? 'reload' : /pick|lift/i.test(l) ? 'pickup' : /pry|forc|clear|dig/i.test(l) ? 'pry' : /rest|sit/i.test(l) ? 'rest' : 'use';

/** A picture of a body is worth this share of what full documentation asks for, so it can only ever be partial. */
const REMAINS = 0.9;
const NEEDS_VIDEO = new Set([...ENTITIES.values()].filter(e => e.doc.needsVideo).map(e => e.doc.archive));
interface Framed { subject: string; title: string; q: number; alerts?: Entity; why?: FrameFault; dead?: boolean }
/** Whether the sky of an open level is bright enough to see and photograph by. */
export const daylight = (f: FloorDef): boolean => {
  const s = f.palette.sky; if (!s) return false;
  const lum = (((s.low >> 16) & 255) * 0.3 + ((s.low >> 8) & 255) * 0.59 + (s.low & 255) * 0.11) / 255;
  return lum * f.palette.ambient > 0.3 || (s.sun?.k ?? 0) >= 1;
};

export class World {
  save: SaveGame; time: number; rng: Rng; route: Route.RouteState;
  players = new Map<string, Player>();
  hub: RoomInst; hubGround: Ground[] = [];
  run: Run | null = null; lastRun: Run | null = null; runN = 0;
  power: BaseView['power'] = { stored: 0, capacity: BASE_CAPACITY, generation: 0, draw: 0, state: 'ok', burn: 0, held: false, shed: false };
  /** when each motion sensor last saw somebody */
  sensed = new Map<string, number>();
  powered = new Map<string, { powered: boolean; volt: number }>();
  baseRev = 1; dirty = false; selected: string | null = null;
  private slow = 0; hubObbs: Obb[] = []; breachAt = 0;

  /** Host's console: nothing new arrives. */
  peace = false;
  /** counts changes of the shop's catalogue, which is only sent when it differs */
  catRev = 1;
  /** Which of the base's fixtures are being carried just now. */
  away = '';
  constructor(save: SaveGame) {
    this.save = save; this.time = save.worldTime; this.rng = new Rng(`${save.seed}:${Math.floor(save.worldTime)}`); this.route = Route.newRoute(() => this.rng.next());
    this.hubGround = (save.base.ground ?? []).map(g => ({ id: `g${g.item.uid}`, room: 'hub', x: g.x, z: g.z, item: structuredClone(g.item) }));
    this.hub = Hub.buildHub(save); Hub.tidyLeads(this); Hub.refresh(this); Hub.tickPower(this, 0);
    if (!save.economy.catalog.length) Hub.rollCatalog(this);
  }
  static newSave(name: string, seed = Math.floor(Math.random() * 1e9)): SaveGame { return Hub.newSave(name, seed); }
  static load(raw: unknown): World { return new World(loadSave(raw, ITEMS, Hub.newSave('Base', 1))); }
  toSave(): SaveGame {
    this.dirty = false;
    const s = this.save;
    s.base.ground = this.hubGround.map(g => ({ x: g.x, z: g.z, item: g.item })); s.schemaVersion = SCHEMA_VERSION; s.contentVersion = CONTENT_VERSION; s.worldTime = this.time; s.updatedAt = new Date().toISOString(); s.base.power = this.power.stored;
    for (const p of this.players.values()) s.players[p.key] = p.checkpoint && p.state !== 'dead' ? p.checkpoint : p.g;
    return structuredClone(s);
  }
  uid(): string { return `u${this.time.toFixed(0)}-${(uidN++).toString(36)}${this.rng.int(0, 1295).toString(36)}`; }
  make(itemId: string, count = 1): ItemStack {
    const d = defs(itemId), s: ItemStack = { uid: this.uid(), itemId, count, x: 0, y: 0, rot: 0 };
    if (d?.spoilageRate) s.spoil = { used: 0, at: this.time, mult: SPOIL.carried * this.save.difficulty.spoilage };
    if (d?.weapon) { s.dur = d.weapon.durability; if (d.weapon.mag) s.ammo = 0; }
    if (d?.device) s.dur = d.device.charge;
    if (d?.wear?.filter) s.dur = d.wear.filter;
    return s;
  }

  // ---------------------------------------------------------------- players
  join(id: string, key: string, name: string, isHost: boolean): { ok: true } | { ok: false; reason: string } {
    if (this.players.size >= MAX_PLAYERS) return { ok: false, reason: `This lobby is full (${MAX_PLAYERS} players).` };
    if ([...this.players.values()].some(p => p.key === key)) return { ok: false, reason: 'You are already in this lobby.' };
    const g = structuredClone(this.save.players[key] ?? Hub.newPlayer(this, name)); g.name = name;
    const p: Player = {
      id, key, name, hue: (this.players.size * 67 + 28) % 360, isHost, online: true,
      m: { room: 'hub', x: -0.8 + this.players.size * 0.5, z: hubMid(this.save.base.tier) + 0.6, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: false, sprinting: false }, ack: 0, queue: [], budget: 0.3,
      state: 'alive', bleedout: 0, deadAt: 0, downCause: '', g, stamina: 100, breath: 1, light: false, camera: false, zoom: 1, recording: null, frame: null, action: null, open: null, station: null, hiding: null,
      carrying: null, helper: null, helping: null, inRun: false, enteredAt: -1, checkpoint: null, emote: null, cooldown: 0, swing: -9, idShown: 0, talking: 0, stepAcc: 0, moving: 0,
      events: [], sent: new Map(), sentInv: -1, sentBase: -1, sentCat: -1, invRev: 1, field: null, fieldAt: 0, prox: 0, waterTime: 0, lastHurt: -99, unsealed: false,
      phantoms: { until: 0, players: [], entities: [], ground: [] }, bad: 0, rope: null, cord: null, bar: [], leaving: 0, aim: false, god: false, unseen: false, boost: 1,
    };
    Gear.issue(this, p, !!this.save.players[key]);
    if (g.health <= 0) g.health = 40;
    for (const c of this.packs(p)) for (const it of c.items) setSpoilMult(it, this.carriedRate(), this.time);
    this.players.set(id, p); this.dirty = true; this.reserve(p);
    this.all({ e: 'toast', text: `${name} is at the base.`, tone: 'info' });
    this.hint(p, 'start', 'The big lever by the sealed door opens it, onto anywhere. Your stash is on the other side of it.');
    return { ok: true };
  }
  setHost(id: string) { for (const p of this.players.values()) p.isHost = p.id === id; }
  leave(id: string) {
    const p = this.players.get(id);
    if (!p) return;
    this.endAction(p); this.releaseHelpers(p);
    if (p.carrying && p.m.room === 'hub') Hub.install(this, p, p.m.x, p.m.z, 0);
    const others = [...this.players.values()].some(q => q !== p && this.run?.rooms.has(q.m.room) && q.state !== 'dead');
    if (this.run?.rooms.has(p.m.room) && p.state !== 'dead' && others) this.dropCache(p);
    else if (p.checkpoint) p.g = p.checkpoint;
    this.save.players[p.key] = p.g; this.players.delete(id); this.dirty = true;
    this.all({ e: 'toast', text: `${p.name} is gone.`, tone: 'warn' });
  }
  emit(p: Player, ev: GameEvent) { if (p.events.length < 200) p.events.push(ev); }
  all(ev: GameEvent) { for (const p of this.players.values()) this.emit(p, ev); }
  toast(p: Player, text: string, tone: Tone = 'info') { this.emit(p, { e: 'toast', text, tone }); }
  /** One-time guidance, remembered per save and per player. */
  hint(p: Player, key: string, text: string) { const k = `hint:${key}:${p.key}`; if (this.save.stats[k]) return; this.save.stats[k] = 1; this.dirty = true; this.toast(p, text, 'info'); }
  near(at: { room: string; x: number; z: number }, max: number): Player[] {
    return [...this.players.values()].filter(p => p.m.room === at.room ? dist(p.m.x, p.m.z, at.x, at.z) < max : !!p.field && fieldDist(p.field, at.room, at.x, at.z) < max);
  }
  toastNear(at: { room: string; x: number; z: number }, text: string, tone: Tone) { for (const p of this.near(at, 18)) this.toast(p, text, tone); }
  sound(key: SoundKey, room: string, x: number, z: number, vol = 1) { for (const p of this.near({ room, x, z }, 40)) this.emit(p, { e: 'sound', key, room, x, z, vol }); }
  noise(p: Player, radius: number) { hearNoise(this, p.m.room, p.m.x, p.m.z, radius, p.id); }
  roomOf(id: string): RoomInst | undefined { return id === 'hub' ? this.hub : this.run?.rooms.get(id); }
  get rooms(): { get(id: string): RoomInst | undefined } { return { get: id => this.roomOf(id) }; }
  /** Hub plus the open level as one graph, for walking-distance queries. */
  roomMap(): Rooms { const m: Rooms = new Map(this.run?.rooms ?? []); m.set('hub', this.hub); return m; }
  carriedRate() { return SPOIL.carried * this.save.difficulty.spoilage; }

  // ---------------------------------------------------------------- containers
  packs(p: Player): Container[] { return [p.g.pockets, p.g.rig, p.g.backpack, p.g.secure].filter((c): c is Container => !!c); }
  container(p: Player, ref: ContainerRef): Container | null {
    if (ref === 'pockets' || ref === 'rig' || ref === 'backpack' || ref === 'secure') return p.g[ref];
    if (ref.startsWith('c:')) { if (p.m.room !== 'hub') return null; const k = ref.slice(2); return k === 'stash' ? this.save.stash : this.save.containers[k] ?? null; }
    const b = this.run?.boxes.get(ref.slice(5));
    return b && p.open === ref && b.room === p.m.room ? b.c : null;
  }
  findCarried(p: Player, uid: string): { c: Container; it: ItemStack; ref: ContainerRef } | null {
    for (const ref of ['pockets', 'rig', 'backpack', 'secure'] as const) { const c = p.g[ref], it = c?.items.find(i => i.uid === uid); if (c && it) return { c, it, ref }; }
    return null;
  }
  findAny(p: Player, uid: string): { c: Container; it: ItemStack; ref: ContainerRef } | null {
    const f = this.findCarried(p, uid);
    if (f) return f;
    const refs: ContainerRef[] = [...(p.open ? [p.open] : []), ...(p.m.room === 'hub' ? (['stash', ...Object.keys(this.save.containers)].map(k => `c:${k}`) as ContainerRef[]) : [])];
    for (const ref of refs) { const c = this.container(p, ref), it = c?.items.find(i => i.uid === uid); if (c && it) return { c, it, ref }; }
    return null;
  }
  remove(c: Container, it: ItemStack) { const i = c.items.indexOf(it); if (i >= 0) c.items.splice(i, 1); }
  consume(c: Container, it: ItemStack, n = 1) { it.count -= n; if (it.count <= 0) this.remove(c, it); }
  touchInv(p: Player) { p.invRev++; this.dirty = true; this.reserve(p); this.relink(p); }
  /** What you hold keeps its squares in your bag, and gets some as soon as there is room. */
  private reserve(p: Player) {
    const h = p.g.hands, bags = this.packs(p); let has = false;
    for (const c of bags) if (c.held) { if (c.held.uid !== h?.uid || has) delete c.held; else has = true; }
    if (h && !has) for (const c of bags) { const at = findSpot(c, defs, h.itemId); if (at) { c.held = { uid: h.uid, itemId: h.itemId, ...at }; return; } }
  }
  /** Put what is held back where it came from, or anywhere it fits. False if there is nowhere, and then it stays in hand. */
  private putAway(p: Player): boolean {
    const h = p.g.hands; if (!h) return true; const c = this.packs(p).find(c => c.held?.uid === h.uid), at = c?.held;
    if (c && at && canPlace(c, defs, h.itemId, at.x, at.y, at.rot, h.uid)) { delete c.held; Object.assign(h, { x: at.x, y: at.y, rot: at.rot }); c.items.push(h); p.g.hands = null; return true; }
    for (const q of this.packs(p)) if (insert(q, defs, h, this.time, () => this.uid())) { p.g.hands = null; return true; }
    if (p.m.room === 'hub') { p.g.hands = null; this.give(p, h); return true; }
    return false;
  }
  private noRoom(p: Player) { this.toast(p, `No room to put the ${(defs(p.g.hands?.itemId ?? '')?.name ?? 'thing').toLowerCase()} away. Drop it or make space first.`, 'warn'); this.emit(p, { e: 'sound', key: 'reject' }); this.touchInv(p); }
  /** A hotbar slot follows the kind of thing in it: when its stack is merged into another or used up, it moves on to the next stack of the same. */
  private relink(p: Player) {
    const g = p.g; for (let i = 0; i < g.hotbar.length; i++) {
      const u = g.hotbar[i]; if (!u) { p.bar[i] = null; continue; } const it = g.hands?.uid === u ? g.hands : this.findCarried(p, u)?.it; if (it) { p.bar[i] = it.itemId; continue; }
      const next = p.bar[i] && [g.hands, ...this.packs(p).flatMap(c => c.items)].find(q => q?.itemId === p.bar[i] && !g.hotbar.includes(q!.uid)); if (next) g.hotbar[i] = next.uid;
    }
  }
  touchBase() { this.baseRev++; this.dirty = true; }
  /** Put an item wherever it fits; drop it at the feet otherwise. */
  give(p: Player, it: ItemStack, o: { stashFirst?: boolean } = {}): boolean {
    if (it.spoil) setSpoilMult(it, this.carriedRate(), this.time);
    const order = o.stashFirst && p.m.room === 'hub' ? [this.save.stash, p.g.backpack, p.g.rig, p.g.pockets] : [p.g.pockets, p.g.rig, p.g.backpack, ...(p.m.room === 'hub' ? [this.save.stash] : [])];
    const d = defs(it.itemId);
    if (!o.stashFirst && d && ['key', 'food', 'junk', 'gear', 'component', 'research', 'blueprint', 'furniture'].includes(d.category)) order.sort((a, b) => +(b === p.g.backpack) - +(a === p.g.backpack));
    const uid = it.uid;
    for (const c of order) if (c && insert(c, defs, it, this.time, () => this.uid())) { this.autoHotbar(p, uid); this.touchInv(p); this.touchBase(); return true; }
    this.touchInv(p); this.dropAt(p, it); return false;
  }
  autoHotbar(p: Player, uid: string) {
    const f = this.findCarried(p, uid), d = f && defs(f.it.itemId);
    if (!d || p.g.hotbar.includes(uid) || !(d.weapon || d.device || ['tool', 'medical', 'tech', 'water', 'food'].includes(d.category))) return;
    const i = p.g.hotbar.indexOf(null); if (i >= 0) p.g.hotbar[i] = uid;
  }
  groundOf(room: string): Ground[] { return room === 'hub' ? this.hubGround : this.run?.ground ?? []; }
  dropAt(p: Player, it: ItemStack) {
    const f = forward(p.m.yaw), r = this.roomOf(p.m.room)!;
    // facing a table, it goes on the table, beside whatever is there already
    const tops: Standing[] = p.m.room === 'hub' ? this.save.base.furniture.flatMap(q => { const d = itemDef(q.itemId)?.furniture; return d ? [{ kind: d.prop, x: q.x, z: q.z, rot: q.rot }] : []; }) : r.props;
    const spot = p.state === 'alive' ? [0.75, 0.9, 1.05, 1.2].flatMap(k => [0, 0.28, -0.28].map(s => ({ x: p.m.x + f.x * k + f.z * s, z: p.m.z + f.z * k - f.x * s }))).find(q => topAt(tops, q.x, q.z, 0.1) > 0 && !this.groundOf(p.m.room).some(g => g.room === p.m.room && Math.hypot(g.x - q.x, g.z - q.z) < 0.2)) : undefined;
    const at = spot ?? { x: p.m.x + f.x * 0.6, z: p.m.z + f.z * 0.6 }; if (!spot) keepClear(r, at, 0.25); const { x, z } = at;
    this.groundOf(p.m.room).push({ id: `g${it.uid}`, room: p.m.room, x, z, item: it });
    this.sound('drop', p.m.room, x, z, 0.5);
  }
  dropNew(run: Run, itemId: string, count: number, room: string, x: number, z: number) { if (ITEMS.has(itemId)) { const item = this.make(itemId, count); const at = { x, z }, r = run.rooms.get(room); if (r) keepClear(r, at, 0.25); run.ground.push({ id: `g${item.uid}`, room, ...at, item }); } }
  weight(p: Player): number {
    const g = p.g; let w = 0;
    for (const c of this.packs(p)) w += weightOf(c, defs);
    for (const id of [g.rigItem, g.packItem, g.hands?.itemId]) if (id) w += defs(id)?.weight ?? 0;
    for (const it of Object.values(g.wear)) if (it) w += (defs(it.itemId)?.weight ?? 0) * 0.5; // worn weight sits better than carried weight
    return w;
  }
  /** Two people on one load go at the pace of the slower, so neither end is dragged. */
  speed(p: Player): number { return this.gait(p) * p.boost; }
  private gait(p: Player): number { const o = this.players.get(p.helper ?? p.helping ?? ''); return o ? Math.min(this.pace(p), this.pace(o)) * TEAM_HAUL : this.pace(p); }
  private pace(p: Player): number {
    if (p.state !== 'alive') return p.state === 'downed' ? 0.12 : 0;
    if (p.hiding) return 0;
    const w = this.weight(p); let s = w > WEIGHT_CAP ? 0.1 : 1 - 0.4 * Math.pow(clamp((w - WEIGHT_COMFORT) / (WEIGHT_CAP - WEIGHT_COMFORT)), 1.3);
    if (p.carrying && !p.helper) { const d = defs(p.carrying.itemId); s *= d?.furniture?.twoPlayer ? 0.3 : clamp(1 - (d?.weight ?? 10) / 45, 0.45, 0.9); }
    s *= Gear.stats(p).speed;
    if (p.camera) s *= 0.5; else if (p.aim) s *= 0.6;
    if (p.g.food < 25) s *= 0.95; if (p.stamina < 8) s *= 0.75;
    if (p.recording) s *= 0.85;
    return s;
  }
  canSprint(p: Player) { return p.state === 'alive' && p.stamina > 6 && !p.aim && !p.action?.walk && !p.carrying && !p.helping && !p.camera && this.weight(p) <= WEIGHT_CAP; }
  canJump(p: Player) { return p.state === 'alive' && p.stamina > 12 && !p.carrying && !p.helping && !p.hiding && !p.action && this.weight(p) <= WEIGHT_CAP; }
  env(p: Player): MoveEnv {
    return { rooms: this.rooms, speed: this.speed(p), canSprint: this.canSprint(p), canJump: this.canJump(p), canPass: (r, d) => this.canPass(p, r, d), extra: id => (id === 'hub' ? this.hubObbs : []), ...(this.run?.hazard?.on && this.run.rooms.has(p.m.room) ? { gravity: this.run.hazard.def.gravity ?? 1, belts: this.run.hazard.def.belts ?? 1 } : {}) };
  }
  canPass(p: Player, r: RoomInst, d: DoorInst): boolean {
    if (!doorPassable(d)) return false;
    if (d.kind !== 'threshold' || r.id !== 'hub' || !this.run) return true;
    return this.run.phase !== 'sealed'; // in and out as often as you like, for as long as it stands open
  }
  signalOf(p: Player): boolean {
    if (p.light || p.recording || p.camera) return true;
    return this.hasRadio(p);
  }
  /** Radios need the door's signal at both ends. */
  covered(p: Player) { return !this.run || !this.run.rooms.has(p.m.room) || Trail.coverage(this.run).has(p.m.room); }
  hasRadio(p: Player) { return this.packs(p).some(c => c.items.some(i => i.itemId === 'item.tech.radio' && i.on && (i.dur ?? 0) > 0)); }
  roomLit(r: RoomInst): boolean {
    if (r.id === 'hub') return this.power.state !== 'blackout';
    if (r.features.outdoor && !r.features.dark && this.run && daylight(this.run.floor)) return true; // no fuse for the sun
    if (this.run && this.run.blackoutUntil > this.run.t) return false;
    return !r.features.dark && r.lights.some(l => !l.broken);
  }
  dead(floor: FloorDef | undefined) { return !!floor?.quirks.includes('electronics_dead'); }

  // ---------------------------------------------------------------- commands
  command(id: string, c: Command): void {
    const p = this.players.get(id);
    if (!p) return;
    try { this.exec(p, c); } catch (err) { console.error('[sim] command failed', (c as { t?: string })?.t, err); }
  }
  private exec(p: Player, c: Command) {
    const alive = p.state === 'alive', inHub = p.m.room === 'hub';
    if (p.emote && Emotes.ENDS.has(c.t)) p.emote = null;
    switch (c.t) {
      case 'input': for (const i of c.i.slice(0, 30)) if (i.seq > p.ack && p.queue.length < 60 && [i.mx, i.mz, i.yaw, i.pitch, i.dt].every(Number.isFinite)) p.queue.push({ ...i, mx: clamp(i.mx, -1, 1), mz: clamp(i.mz, -1, 1), dt: clamp(i.dt, 0, 0.1) }); return;
      case 'console': Console.run(this, p, c.text); return;
      case 'chat': { const text = String(c.text).slice(0, 240).trim(); if (!text) return; const radio = this.hasRadio(p); for (const q of this.players.values()) { const d = q === p ? 0 : this.gap(p, q); const via = radio && this.hasRadio(q) && this.run?.floor.radio !== 'blocked'; if (d < 26 || via || (!this.run)) this.emit(q, { e: 'chat', from: p.id, name: p.name, text, ...(d >= 26 ? { radio: true } : {}) }); } return; }
      case 'voice': { const q = this.players.get(c.to); if (q) this.emit(q, { e: 'voice', from: p.id, data: c.data }); return; }
      case 'talking': p.talking = clamp(Number(c.level) || 0); return;
      case 'ping': for (const q of this.near(p.m, 30)) this.emit(q, { e: 'ping', from: p.id, room: p.m.room, x: p.m.x + forward(p.m.yaw).x * 2, z: p.m.z + forward(p.m.yaw).z * 2 }); return;
      case 'cancel': p.hiding = null; this.endAction(p); p.station = null; this.closeBox(p); return;
      case 'respawn': if (p.state === 'dead' && this.time - p.deadAt > 2) this.respawn(p); return;
      case 'hotbar': if (c.slot >= 0 && c.slot < 6) { p.g.hotbar = p.g.hotbar.map(u => (u === c.uid ? null : u)); p.g.hotbar[c.slot] = c.uid; this.touchInv(p); } return;
      case 'giveup': if (p.state === 'downed') { p.god = false; this.die(p, 'You let go.'); } return;
      case 'use': if (alive || p.state === 'downed') this.use(p, c.uid); return;
    }
    if (!alive) return;
    if (p.hiding && c.t === 'interact') { p.hiding = null; return; }
    switch (c.t) {
      case 'interact': this.interact(p, c.target, !!c.alt); return;
      case 'zoom': p.zoom = p.camera ? clamp(c.v, 1, 3) : 1; return;
      case 'move': this.moveItem(p, c); return;
      case 'equip': this.equip(p, c.uid); return;
      case 'unequip': this.unequip(p); return;
      case 'takeoff': Gear.takeOff(this, p, c.slot); return;
      case 'drop': this.drop(p, c.uid, c.count); return;
      case 'slot': { const u = p.g.hotbar[c.slot]; if (!u) { if (c.slot >= 0) this.unequip(p); return; } if (p.g.hands?.uid === u) { this.unequip(p); return; } const f = this.findCarried(p, u); if (!f) return; const d = defs(f.it.itemId); if (d?.weapon && d.weapon.kind !== 'thrown' || d?.device || d?.cable || c.hold) this.equip(p, u, c.hold === true); else this.use(p, u); return; }
      case 'attack': this.attack(p); return;
      case 'reload': this.reload(p); return;
      case 'aim': p.aim = c.on && p.state === 'alive' && defs(p.g.hands?.itemId ?? '')?.weapon?.kind === 'gun'; return;
      case 'light': this.toggleLight(p, c.on); return;
      case 'camera': p.zoom = 1; p.camera = c.raised && !!p.g.hands && ['camera', 'video', 'scanner'].includes(defs(p.g.hands.itemId)?.device?.kind ?? ''); if (!p.camera) this.stopRecording(p); return;
      case 'capture': this.capture(p, c.on); return;
      case 'emote': Emotes.start(this, p, c.id); return;
      case 'showid': p.idShown = this.time + 5; return;
      case 'sort': { const box = this.container(p, c.ref); if (box) { if (!this.sort(box)) this.toast(p, 'It is packed too tightly to rearrange. Nothing was moved.', 'warn'); this.touchInv(p); this.touchBase(); } return; }
      case 'putdown': this.putdown(p, c.x, c.z, c.rot); return;
      case 'seal': if (this.run && inHub && (p.isHost || !this.anyInside())) this.endRun('The threshold was closed.'); else if (this.run) this.toast(p, 'Someone is still in there.', 'warn'); return;
    }
    if (!inHub) return;
    switch (c.t) {
      case 'power': Hub.breaker(this, p, c.id, c.on); return;
      case 'route': Route.command(this, p, c); return;
      case 'open': this.openThreshold(p); return;
      case 'look': { const l = c.look; if (l) { p.g.look = { body: l.body === 'b' ? 'b' : 'a', skin: clamp(+l.skin || 0), height: clamp(+l.height || 0) }; this.touchInv(p); } return; }
      case 'difficulty': if (p.isHost && !this.run) { const d = c.d; this.save.difficulty = { sealTimer: d.sealTimer === 0 ? 0 : clamp(+d.sealTimer || 1, 0.5, 3), aggression: clamp(+d.aggression || 0, 0, 2), spoilage: clamp(+d.spoilage || 0, 0, 2), drain: clamp(+d.drain || 0, 0.25, 2), routing: d.routing === 0 ? 0 : 1 }; this.touchBase(); } return;
      default: Hub.command(this, p, c);
    }
  }
  gap(a: Player, b: Player): number { return a.m.room === b.m.room ? dist(a.m.x, a.m.z, b.m.x, b.m.z) : a.field ? fieldDist(a.field, b.m.room, b.m.x, b.m.z) : Infinity; }

  // ---------------------------------------------------------------- timed actions
  act(p: Player, label: string, dur: number, done: () => void, held?: string) {
    this.endAction(p);
    p.action = { label, kind: actKind(label), start: this.time, dur, x: p.m.x, z: p.m.z, done, ...(held ? { held } : {}) } satisfies Action;
    if (held) { const g = this.groundOf(p.m.room).find(g => g.id === held); if (g) { g.held = p.id; g.heldUntil = this.time + dur + 1; } }
  }
  endAction(p: Player) { p.action = null; }

  // ---------------------------------------------------------------- items
  private moveItem(p: Player, c: Extract<Command, { t: 'move' }>) {
    const to = this.container(p, c.to);
    if (!to) return;
    let from: Container | null = null, it: ItemStack | undefined;
    if (c.from === 'hands') { it = p.g.hands ?? undefined; if (it?.uid !== c.uid) return; }
    else { from = this.container(p, c.from); it = from?.items.find(i => i.uid === c.uid); }
    if (!it) return;
    const d = defs(it.itemId);
    // food only belongs in a fridge if it is food
    const n = clamp(Math.floor(c.count ?? it.count), 1, it.count);
    const rate = () => (c.to.startsWith('c:') ? Hub.storageRate(this, c.to.slice(2)) : this.carriedRate());
    const settle = (s: ItemStack) => { if (s.spoil) setSpoilMult(s, rate(), this.time); };
    const detach = () => { if (from) this.remove(from, it!); else p.g.hands = null; };
    let ok = false;
    if (c.x !== undefined && c.y !== undefined) {
      const rot = c.rot ?? it.rot, target = to.items.find(o => { const s = sizeOf(defs(o.itemId), o.rot); return c.x! >= o.x && c.x! < o.x + s.w && c.y! >= o.y && c.y! < o.y + s.h; });
      if (target && target !== it && canStack(target, it, d)) {
        const k = Math.min(n, d!.maxStack - target.count); mergeSpoil(target, it, k, this.time); target.count += k; it.count -= k; if (it.count <= 0) detach(); ok = k > 0;
      } else if (n === it.count) {
        if (canPlace(to, defs, it.itemId, c.x, c.y, rot, from === to || !from ? it.uid : undefined)) { detach(); if (to.held?.uid === it.uid) delete to.held; it.x = c.x; it.y = c.y; it.rot = rot; to.items.push(it); settle(it); ok = true; }
      } else if (canPlace(to, defs, it.itemId, c.x, c.y, rot)) { it.count -= n; const s = { ...structuredClone(it), uid: this.uid(), count: n, x: c.x, y: c.y, rot }; settle(s); to.items.push(s); ok = true; }
    } else {
      const part = n < it.count ? { ...structuredClone(it), uid: this.uid(), count: n } : structuredClone(it);
      const spare = structuredClone(to.items);
      settle(part);
      if (from === to) return;
      if (insert(to, defs, part, this.time, () => this.uid())) { if (n < it.count) it.count -= n; else detach(); ok = true; }
      else if (part.count < n) { it.count -= n - part.count; ok = true; } else to.items = spare;
    }
    if (!ok) { this.emit(p, { e: 'sound', key: 'reject' }); return; }
    if (c.to !== 'pockets' && c.to !== 'rig' && c.to !== 'backpack' && c.to !== 'secure') p.g.hotbar = p.g.hotbar.map(u => (u && !this.findCarried(p, u) && p.g.hands?.uid !== u ? null : u)); else this.autoHotbar(p, c.uid);
    this.touchInv(p); this.touchBase(); this.emit(p, { e: 'sound', key: 'pickup', vol: 0.4 });
    if (c.from.startsWith('loot:') || c.to.startsWith('loot:')) this.resource(p, it.itemId);
  }
  /** Tidy a container. Worked out on a copy first, so it either all fits or nothing moves; the list and the items in it stay the same objects, because an open cache or a job in progress may be holding on to them. */
  sort(c: Container): boolean {
    const cells = (i: ItemStack) => { const g = defs(i.itemId)?.gridSize; return (g?.w ?? 1) * (g?.h ?? 1); }, cat = (i: ItemStack) => defs(i.itemId)?.category ?? '', long = (i: ItemStack) => { const g = defs(i.itemId)?.gridSize; return Math.max(g?.w ?? 1, g?.h ?? 1); };
    const orders: ((a: ItemStack, b: ItemStack) => number)[] = [(a, b) => cells(b) - cells(a) || cat(a).localeCompare(cat(b)) || a.itemId.localeCompare(b.itemId), (a, b) => long(b) - long(a) || cells(b) - cells(a) || a.itemId.localeCompare(b.itemId)];
    for (const by of orders) {
      const H = c.held, keep = H ? [{ uid: H.uid, itemId: H.itemId, count: 1, x: H.x, y: H.y, rot: H.rot, dur: 0 } as ItemStack] : [], next: Container = { ...c, items: [] }; delete next.held; if (![...structuredClone(c.items), ...keep].sort(by).every(it => insert(next, defs, it, this.time, () => this.uid()))) continue;
      if (H) { const n = next.items.findIndex(i => i.uid === H.uid), [q] = next.items.splice(n, 1); c.held = { ...H, x: q!.x, y: q!.y, rot: q!.rot }; }
      const was = new Map(c.items.map(i => [i.uid, i])); c.items.splice(0, c.items.length, ...next.items.map(n => { const o = was.get(n.uid); return o ? Object.assign(o, n) : n; })); return true;
    }
    return false;
  }
  /** Put a rig or backpack on and move everything across from the old one. */
  private shoulder(p: Player, f: { c: Container; it: ItemStack }): boolean {
    const d = defs(f.it.itemId)!;
      const slot = d.pack!.slot, old = p.g[slot], oldItem = slot === 'rig' ? p.g.rigItem : p.g.packItem;
      const next: Container = { w: d.pack!.w, h: d.pack!.h, items: [] };
      if (f.c === old) this.remove(f.c, f.it);
      for (const it of structuredClone(old?.items ?? []).sort((a, b) => { const s = (i: ItemStack) => { const g = defs(i.itemId)?.gridSize; return (g?.w ?? 1) * (g?.h ?? 1); }; return s(b) - s(a); })) if (!insert(next, defs, it, this.time, () => this.uid())) { if (f.c === old) old!.items.push(f.it); this.toast(p, 'Your things will not fit in that. Empty some first.', 'warn'); return false; }
      if (f.c !== old) this.consume(f.c, f.it);
      p.g[slot] = next; if (slot === 'rig') p.g.rigItem = d.id; else p.g.packItem = d.id;
      if (oldItem) this.give(p, this.make(oldItem));
    return true;
  }
  /** Wear, shoulder or hold something straight off the floor. It stays where it was if it will not go on. */
  private don(p: Player, g: Ground, only: 'any' | 'empty'): boolean {
    const d = defs(g.item.itemId), list = this.groundOf(g.room), i = list.indexOf(g); if (!d || i < 0) return false; const box: Container = { w: 99, h: 99, items: [g.item] }, f = { c: box, it: g.item };
    if (d.pack) { if (only === 'empty' && p.g[d.pack.slot]) return false; list.splice(i, 1); if (!this.shoulder(p, f)) { list.push(g); return false; } }
    else if (d.wear) { if (only === 'empty' && !Gear.free(p, d.wear.slot)) return false; list.splice(i, 1); if (!Gear.wearNow(this, p, f)) { list.push(g); return false; } }
    else if ((d.weapon || d.device || d.cable || d.use?.special === 'repair') && !p.g.hands && !p.carrying) { list.splice(i, 1); p.g.hands = g.item; const n = p.g.hotbar.indexOf(null); if (n >= 0) p.g.hotbar[n] = g.item.uid; }
    else return false;
    this.sound('pickup', p.m.room, p.m.x, p.m.z, 0.5); this.resource(p, g.item.itemId); this.touchInv(p); this.touchBase(); return true;
  }
  equip(p: Player, uid: string, hold = false) {
    const f = this.findAny(p, uid);
    if (!f) return;
    const d = defs(f.it.itemId);
    if (hold && (d?.wear || d?.pack)) return;
    if (d?.wear) { Gear.put(this, p, uid); return; }
    if (d?.pack) { if (!this.shoulder(p, f)) return;
    } else if (d?.weapon || d?.device || d?.cable || d?.use?.special === 'repair' || hold) {
      if (p.carrying) { this.toast(p, 'Your hands are full of furniture.', 'warn'); return; }
      p.camera = false; this.stopRecording(p); this.remove(f.c, f.it); const bag = this.packs(p).includes(f.c);
      if (!this.putAway(p)) { f.c.items.push(f.it); this.noRoom(p); return; }
      p.g.hands = f.it; if (bag && canPlace(f.c, defs, f.it.itemId, f.it.x, f.it.y, f.it.rot)) f.c.held = { uid: f.it.uid, itemId: f.it.itemId, x: f.it.x, y: f.it.y, rot: f.it.rot };
      if (!p.g.hotbar.includes(uid)) { const i = p.g.hotbar.indexOf(null); if (i >= 0) p.g.hotbar[i] = uid; }
    } else { this.use(p, uid); return; }
    this.touchInv(p); this.touchBase(); this.emit(p, { e: 'sound', key: 'pickup', vol: 0.6 });
  }
  /** `must`: the hands are needed, so if it will not go in a bag it goes on the floor. */
  unequip(p: Player, must = false) { const h = p.g.hands; if (!h) return; p.camera = false; this.stopRecording(p); if (this.putAway(p)) this.touchInv(p); else if (must) { p.g.hands = null; this.give(p, h); } else this.noRoom(p); }
  drop(p: Player, uid: string, count?: number) {
    let it: ItemStack | null = null;
    if (p.g.hands?.uid === uid) { it = p.g.hands; p.g.hands = null; p.camera = false; }
    else {
      const f = this.findAny(p, uid); if (!f) return;
      const n = clamp(Math.floor(count ?? f.it.count), 1, f.it.count);
      if (n < f.it.count) { f.it.count -= n; it = { ...structuredClone(f.it), uid: this.uid(), count: n }; } else { this.remove(f.c, f.it); it = f.it; }
    }
    p.g.hotbar = p.g.hotbar.map(u => (u === uid && it!.uid === uid ? null : u));
    if (it.spoil) setSpoilMult(it, this.carriedRate(), this.time);
    this.dropAt(p, it); this.touchInv(p); this.touchBase(); this.noise(p, 4);
  }
  toggleLight(p: Player, on: boolean) {
    if (!on) { p.light = false; return; }
    if (this.dead(this.run?.rooms.has(p.m.room) ? this.run.floor : undefined)) { this.toast(p, 'It clicks. Nothing happens. Nothing works here.', 'eerie'); return; }
    const l = this.lightItem(p) ?? Gear.lamp(p);
    if (!l) { this.toast(p, 'No working flashlight.', 'warn'); return; }
    p.light = true; this.emit(p, { e: 'sound', key: 'click' });
  }
  lightItem(p: Player): ItemStack | undefined { return [p.g.hands, ...this.packs(p).flatMap(c => c.items)].find((i): i is ItemStack => !!i && ['flashlight', 'lantern'].includes(defs(i.itemId)?.device?.kind ?? '') && (i.dur ?? 0) > 0); }

  use(p: Player, uid: string) {
    const f = this.findAny(p, uid) ?? (p.g.hands?.uid === uid ? { c: { w: 1, h: 1, items: [p.g.hands] } as Container, it: p.g.hands, ref: 'pockets' as ContainerRef } : null);
    if (!f) return; const inHand = p.g.hands === f.it;
    const d = defs(f.it.itemId), u = d?.use;
    if (!d) return;
    if (d.device?.kind === 'radio') { f.it.on = !f.it.on; this.toast(p, f.it.on ? 'Radio on.' : 'Radio off.'); this.touchInv(p); return; }
    if (d.device?.kind === 'flashlight' || d.device?.kind === 'lantern') { this.toggleLight(p, !p.light); return; }
    if (d.wear) { Gear.put(this, p, uid); return; }
    if (d.key) { this.toast(p, `Keyed to ${FLOORS.get(d.key.floorId)?.name ?? 'somewhere'}. Use it at the Archive in the base.`); return; }
    if (d.weapon?.kind === 'thrown' || u?.special && ['firesalt', 'greekfire', 'chlorine', 'noise', 'cake', 'spray'].includes(u.special)) { if (p.state === 'alive') { const held = p.g.hands === f.it; this.throwItem(p, f.c, f.it); if (held && !f.c.items.includes(f.it)) { p.g.hands = null; this.touchInv(p); } } return; }
    if (!u) return;
    if (u.special && ['glow', 'chalk', 'extender', 'rope'].includes(u.special)) { if (p.state !== 'alive') return; const go = () => { const n = Trail.lay(this, p, f.it, u.special!); if (n) this.useUp(p, f.it); this.touchInv(p); }; if (u.time <= 0.5) go(); else this.act(p, 'Working', u.time, go); return; }
    if (p.state === 'downed' && !(u.health && u.health >= 30)) return;
    const still = () => f.c.items.includes(f.it) && f.it.count > 0 && (!inHand || p.g.hands === f.it);
    this.act(p, u.special === 'read' ? 'Reading' : u.special ? 'Working' : d.category === 'water' ? 'Drinking' : d.category === 'medical' ? 'Treating' : 'Eating', u.time, () => {
      if (!still()) return;
      if (u.special) { if (!this.special(p, f.c, f.it, u.special)) return; if (!u.keep) this.consume(f.c, f.it); else if (f.it.dur !== undefined && --f.it.dur <= 0) this.consume(f.c, f.it); }
      else {
        const fr = freshness(f.it, d, this.time), spoiled = fr <= 0, k = spoiled ? 0.4 : fr < 0.3 ? 0.8 : 1, g = p.g;
        g.food = clamp(g.food + (u.food ?? 0) * k, 0, 100); g.water = clamp(g.water + (u.water ?? 0) * k, 0, 100);
        g.health = clamp(g.health + (u.health ?? 0), 0, 100); g.sanity = clamp(g.sanity + (u.sanity ?? 0) - (spoiled ? 8 : 0), 0, 100); p.stamina = clamp(p.stamina + (u.stamina ?? 0), 0, 100);
        if (this.rng.chance(clamp(((u.sick ?? 0) + (spoiled ? 0.6 : 0))))) { g.sick = 240; this.toast(p, 'That was a mistake. You feel sick.', 'bad'); }
        if (u.curesSick && g.sick > 0) { g.sick = 0; this.toast(p, 'Your stomach settles.', 'good'); }
        this.emit(p, { e: 'sound', key: d.category === 'water' ? 'drink' : d.category === 'medical' ? 'heal' : 'eat' });
        if (p.state === 'downed' && (u.health ?? 0) >= 30) { p.state = 'alive'; g.health = Math.min(g.health, 35); this.toast(p, 'You get back up.', 'good'); }
        this.consume(f.c, f.it); if (u.returns) this.give(p, this.make(u.returns));
      }
      if (p.g.hands && p.g.hands.count <= 0) p.g.hands = null; this.touchInv(p); this.touchBase();
    });
    if (p.action) { p.action.item = d.id; p.action.walk = d.category !== 'medical' && (!u.special || u.special === 'read'); } // you can eat, drink and read on your feet
  }
  private special(p: Player, c: Container, it: ItemStack, s: string): boolean {
    const run = this.run, r = this.roomOf(p.m.room)!;
    switch (s) {
      case 'beacon': {
        if (!run || r.id === 'hub') { this.toast(p, 'The base is already held in place.', 'warn'); return false; }
        r.anchored = true; r.rev++; run.cover = null; run.patches.push({ id: this.uid(), kind: 'beacon', room: r.id, x: p.m.x, z: p.m.z, r: 1, until: Infinity, owner: p.id }); this.sound('beacon', r.id, p.m.x, p.m.z); this.toast(p, 'Anchored. The signal is strong from here.', 'good'); return true;
      }
      case 'purify': {
        const dirty = this.packs(p).concat(p.m.room === 'hub' ? [this.save.stash] : []).flatMap(c => c.items.map(i => ({ c, i }))).find(q => q.i.itemId === 'item.water.dirty_bottle');
        if (!dirty) { this.toast(p, 'No dirty water to treat.', 'warn'); return false; }
        this.consume(dirty.c, dirty.i); this.give(p, this.make('item.water.clean_bottle')); return true;
      }
      case 'repair': case 'battery': case 'film': {
        const h = p.g.hands, hd = h && defs(h.itemId);
        const pool = [h, ...this.packs(p).flatMap(q => q.items)].filter((i): i is ItemStack => !!i && i !== it);
        const max = (i: ItemStack) => { const q = defs(i.itemId); return q?.device?.charge ?? q?.weapon?.durability ?? 0; };
        const fits = (i: ItemStack) => { const q = defs(i.itemId); if (s === 'repair') return !!q?.weapon && q.weapon.kind !== 'thrown'; if (s === 'film') return q?.device?.kind === 'camera'; return !!q?.device && q.device.kind !== 'camera'; };
        const t = h && hd && fits(h) && (h.dur ?? 0) < max(h) ? h : pool.filter(i => fits(i) && (i.dur ?? 0) < max(i)).sort((a, b) => (a.dur ?? 0) / max(a) - (b.dur ?? 0) / max(b))[0];
        if (!t) { this.toast(p, s === 'repair' ? 'Nothing you carry needs repair.' : s === 'film' ? 'No camera that needs film.' : 'Nothing you carry needs power.', 'warn'); return false; }
        t.dur = s === 'repair' ? Math.min(max(t), (t.dur ?? 0) + max(t) * 0.6) : max(t);
        this.toast(p, `${defs(t.itemId)?.name}: ${s === 'repair' ? 'patched up' : 'full again'}.`, 'good'); return true;
      }
      case 'read': {
        const d = defs(it.itemId), known = this.save.research.blueprints;
        if (d?.blueprint) { if (known.includes(d.id)) { this.toast(p, 'You already know this one.', 'warn'); return false; } known.push(d.id); this.toast(p, `Learned: ${d.name}.`, 'good'); this.emit(p, { e: 'sound', key: 'unlock' }); }
        else { const rp = Math.max(3, Math.round((d?.value ?? 10) / 5)); this.save.research.rp += rp; this.toast(p, `Someone else's bad week, in detail. +${rp} RP.`, 'info'); this.emit(p, { e: 'sound', key: 'page' }); }
        this.touchBase(); return true;
      }
      case 'outlet': return Hub.addOutlet(this, p);
      case 'filter': { const h = p.g.wear.head, max = Gear.wearDef(h)?.filter; if (!h || !max || (h.dur ?? 0) > max * 0.9) { this.toast(p, 'Your filter is still good.', 'warn'); return false; } h.dur = max; this.toast(p, 'New filter. The air tastes of nothing at all.', 'good'); return true; }
      case 'stove': {
        const raw = this.packs(p).flatMap(q => q.items.map(i => ({ q, i }))).find(o => defs(o.i.itemId)?.cooked);
        if (!raw) { this.toast(p, 'Nothing raw to cook.', 'warn'); return false; }
        const out = defs(raw.i.itemId)!.cooked!; this.consume(raw.q, raw.i); this.give(p, this.make(out)); this.noise(p, 6); return true;
      }
      case 'relay': return this.relay(p);
      case 'cutkey': { const got = new Set([...this.players.values()].flatMap(q => this.packs(q)).concat(this.save.stash, ...Object.values(this.save.containers)).flatMap(c => c.items.map(i => i.itemId))), fresh = [...ITEMS.values()].filter(i => i.key && FLOORS.has(i.key.floorId) && !this.save.research.unlocked.includes(i.key.floorId) && !got.has(i.id)); if (!fresh.length) { this.toast(p, 'It warms up, thinks, and stays blank. You have every key there is.', 'info'); return false; } const k = this.rng.pick(fresh); this.give(p, this.make(k.id)); this.toast(p, `Teeth. It is the ${k.name}.`, 'eerie'); return true; }
    }
    return false;
  }
  private throwItem(p: Player, c: Container, it: ItemStack) {
    const d = defs(it.itemId)!, run = this.run, s = d.use?.special ?? 'chlorine';
    if (!run || p.m.room === 'hub') { this.toast(p, 'Not in the house.', 'warn'); return; }
    const y = p.m.yaw, f = forward(y);
    if (s === 'spray') {
      if (it.dur !== undefined) { it.dur--; if (it.dur <= 0) this.consume(c, it); } else this.consume(c, it);
      this.sound('spray', p.m.room, p.m.x, p.m.z);
      for (const e of run.entities) { const v = sees(run.rooms, p.m.room, p.m.x, p.m.z, e.room, e.x, e.z); if (v && v.d < 6 && offAxis(y, p.m.x, p.m.z, v.x, v.z) < 0.6 && e.state !== 'dead') stun(this, e, e.def.repelledBy.includes('spray') ? 9 : 4, p.m.room === e.room ? p.m : undefined); }
    } else {
      this.consume(c, it);
      const r = run.rooms.get(p.m.room)!, reach = s === 'firesalt' ? 2 : 6; let x = p.m.x, z = p.m.z;
      for (let k = 0; k < reach; k += 0.3) { const nx = x + f.x * 0.3, nz = z + f.z * 0.3; if (Math.abs(nx) > r.w / 2 - 0.3 || Math.abs(nz) > r.d / 2 - 0.3 || !clearLine(cachedColliders(r), x, z, nx, nz, 1)) break; x = nx; z = nz; }
      const kind = s === 'firesalt' ? 'salt' : s === 'greekfire' ? 'fire' : s === 'chlorine' ? 'gas' : s === 'cake' ? 'cake' : 'noise';
      const [rad, dur] = { salt: [4, 7], fire: [2.2, 14], gas: [3.2, 12], cake: [0.6, 25], noise: [0.4, 14] }[kind] as [number, number];
      run.patches.push({ id: this.uid(), kind, room: r.id, x, z, r: rad, until: this.time + dur, owner: p.id });
      this.sound(kind === 'noise' ? 'noise' : kind === 'cake' ? 'drop' : 'fire', r.id, x, z); if (kind !== 'cake') hearNoise(this, r.id, x, z, kind === 'noise' ? 30 : 12, null);
    }
    p.swing = this.time; this.touchInv(p);
  }

  // ---------------------------------------------------------------- combat
  /** Take one from a stack wherever it is held. */
  useUp(p: Player, it: ItemStack) { if (p.g.hands === it) { if (--it.count <= 0) p.g.hands = null; } else { const f = this.findAny(p, it.uid); if (f) this.consume(f.c, f.it); } this.touchInv(p); }
  private attack(p: Player) {
    if (p.cooldown > 0 || p.camera || p.carrying || p.helping) return;
    if (p.g.hands && ['glow', 'chalk', 'extender', 'rope'].includes(defs(p.g.hands.itemId)?.use?.special ?? '')) { p.cooldown = 0.35; if (!p.action) this.use(p, p.g.hands.uid); return; }
    const h = p.g.hands, w = h && defs(h.itemId)?.weapon;
    if (h && !w) { p.cooldown = 0.4; if (!p.action && !['camera', 'video', 'scanner'].includes(defs(h.itemId)?.device?.kind ?? '')) this.use(p, h.uid); return; } // things that are not weapons are used, not shoved
    const kind = w ?? { kind: 'melee' as const, damage: 6, reach: 1.3, cooldown: 0.7, stamina: 6, noise: 4, durability: 0 };
    if (w?.kind === 'thrown') { const hold = { w: 1, h: 1, items: [h!] }; this.throwItem(p, hold, h!); if (!hold.items.length) p.g.hands = null; this.touchInv(p); return; }
    this.endAction(p); p.cooldown = kind.cooldown; p.swing = this.time;
    const run = this.run;
    if (kind.kind === 'gun') {
      if ((h!.ammo ?? 0) <= 0) { p.cooldown = 0.35; this.emit(p, { e: 'sound', key: 'dry' }); return; } // a click is all it tells you
      h!.ammo!--; this.sound(w!.pellets ? 'shotgun' : /rifle|carbine/.test(h!.itemId) ? 'rifle' : 'gun', p.m.room, p.m.x, p.m.z, 1); this.noise(p, kind.noise);
    } else {
      if (p.stamina < kind.stamina * 0.5) return;
      p.stamina = Math.max(0, p.stamina - kind.stamina); this.sound('swing', p.m.room, p.m.x, p.m.z, 0.6);
    }
    /** Only a blow that lands wears a weapon out. A gun wears by being fired. */
    const wear = () => { if (h?.dur === undefined || !w || p.g.hands !== h) return; h.dur -= w.unstable ? this.rng.int(1, 4) : 1; if (h.dur <= 0) { p.g.hands = null; this.toast(p, `Your ${defs(h.itemId)?.name.toLowerCase()} breaks.`, 'bad'); this.emit(p, { e: 'sound', key: 'break' }); } this.touchInv(p); };
    if (kind.kind === 'gun') { wear(); this.touchInv(p); }
    if (!run || p.m.room === 'hub') { if (this.breachHit(p, kind.damage * (w?.pellets ? w.pellets * 0.6 : 1), kind.reach)) { if (kind.kind === 'melee') wear(); } else if (kind.kind === 'melee') this.clank(p, kind.reach); return; }
    if (kind.kind === 'gun') { this.fire(run, p, w!); return; }
    type Mark = { e: Entity; d: number }; let best = null as Mark | null, second = null as Mark | null; const arc = w?.arc ?? 0.75;
    for (const e of run.entities) {
      if (e.state === 'dead') continue;
      const v = sees(run.rooms, p.m.room, p.m.x, p.m.z, e.room, e.x, e.z, 0.9);
      if (v && v.d - e.def.radius < kind.reach && offAxis(p.m.yaw, p.m.x, p.m.z, v.x, v.z) < arc + (v.d < 1 ? 0.35 : 0)) { if (!best || v.d < best.d) { second = best; best = { e, d: v.d }; } else if (!second || v.d < second.d) second = { e, d: v.d }; }
    }
    let dmg = kind.damage;
    if (w?.unstable) { const roll = this.rng.next(); if (roll < 0.12) { this.hurt(p, 8, 'your own weapon'); dmg = 0; } else if (roll > 0.8) dmg *= 3; }
    if (best) { damageEntity(this, run, best.e, dmg * (w?.bonus?.[best.e.def.id] ?? 1), p); if (second && arc >= 0.8) damageEntity(this, run, second.e, dmg * 0.6 * (w?.bonus?.[second.e.def.id] ?? 1), p); this.noise(p, kind.noise); wear(); return; }
    { const t = this.doorAhead(p, 1.6); if (t && t.d.kind === 'barricade') { this.noise(p, kind.noise * 1.5); const at = doorPos(t.r, t.d); wear(); this.blow(p, null, 'door', at.x, at.z, 0.6); const k = `${t.r.id}:${t.d.i}`; const hp = (run.shifted.get(k) ?? 100) - (w?.breach ? 40 : 12); run.shifted.set(k, hp); if (hp <= 0) this.openDoor(t.r, t.d); } else this.clank(p, kind.reach); }
  }
  /** Every shot goes somewhere: pointing, moving and distance all count, and what is nearest along the line takes it. */
  private fire(run: Run, p: Player, w: WeaponDef) {
    const shots = w.pellets ?? 1, sway = (p.aim ? 0.35 : 1) * (p.m.crouch ? 0.75 : 1) * (p.moving === 2 ? 2.6 : p.moving ? 1.5 : 1), wide = (w.pellets ? w.spread ?? 0.08 : ((w.spread ?? 0.03) + (p.aim ? 0 : 0.012)) * sway);
    const marks = run.entities.flatMap(e => { if (e.state === 'dead') return []; const v = sees(run.rooms, p.m.room, p.m.x, p.m.z, e.room, e.x, e.z, 0.9); if (!v || v.d > w.reach + e.def.radius) return []; const at = 1.6 + Math.tan(clamp(p.m.pitch, -1.2, 1.2)) * v.d; if (at < -1 - 0.05 * v.d || at > e.def.height + 1.1 + 0.05 * v.d) return []; return [{ e, d: v.d, a: wrapAngle(Math.atan2(-(v.x - p.m.x), -(v.z - p.m.z)) - p.m.yaw), half: Math.atan2(e.def.radius + 0.12, Math.max(0.5, v.d)) }]; }).sort((a, b) => a.d - b.d);
    const took = new Map<Entity, number>();
    for (let i = 0; i < shots; i++) { const off = (this.rng.next() + this.rng.next() - 1) * wide, m = marks.find(m => Math.abs(wrapAngle(m.a - off)) < m.half); if (m) took.set(m.e, (took.get(m.e) ?? 0) + w.damage * (1 - 0.5 * clamp((m.d / w.reach - 0.45) / 0.55)) * (w.bonus?.[m.e.def.id] ?? 1)); }
    for (const [e, n] of took) damageEntity(this, run, e, n, p); if (took.size) return;
    const t = this.doorAhead(p, w.pellets ? 4 : 0); if (t && t.d.kind === 'locked') this.openDoor(t.r, t.d); else this.clank(p, Math.min(w.reach, 14));
  }
  private breachHit(p: Player, dmg: number, reach: number): boolean {
    let any = false; for (const e of this.breach) if (dist(e.x, e.z, p.m.x, p.m.z) < reach + 0.6) { any = true; e.hp -= dmg; e.heat = 1; this.sound('hit', 'hub', e.x, e.z); const gone = e.hp <= 0 || e.def.hp > 500; this.blow(p, e, gone ? 'kill' : 'hit', e.x, e.z, clamp(dmg / 40, 0.25, 1)); if (gone) e.ttl = 0.1; } return any;
  }
  /** Tell everyone who could see it that something was struck, so it can flinch on their screens too. */
  blow(p: Player | null, e: Entity | null, kind: 'hit' | 'kill' | 'stop' | 'wall' | 'door', x: number, z: number, power: number) {
    const room = e?.room ?? p?.m.room ?? 'hub'; if (kind === 'wall' || kind === 'door' || kind === 'stop') this.sound('clank', room, x, z, 0.5 + power * 0.5);
    for (const q of this.near({ room, x, z }, 40)) this.emit(q, { e: 'blow', kind, room, x, z, power, ...(e ? { id: e.id, y: clamp(e.def.height * 0.6, 0.3, 1.3) } : {}), ...(p ? { fx: p.m.x, fz: p.m.z, same: p.m.room === room } : {}), mine: q === p });
  }
  /** The swing found a wall or something solid. It rings, and that is all. */
  private clank(p: Player, reach: number) {
    const r = this.roomOf(p.m.room); if (!r) return; const cols = [...cachedColliders(r), ...(r.id === 'hub' ? this.hubObbs : [])];
    for (let d = 0.4; d < reach; d += 0.15) { const x = p.m.x - Math.sin(p.m.yaw) * d, z = p.m.z - Math.cos(p.m.yaw) * d, out = Math.abs(x) > r.w / 2 || Math.abs(z) > r.d / 2; if (out && (r.features.outdoor || r.doors.some(q => doorPassable(q) && dist(doorPos(r, q).x, doorPos(r, q).z, x, z) < 0.8))) return; if (out || cols.some(c => pushOut(x, z, 0.02, c))) { this.blow(p, null, 'wall', x, z, 0.35); return; } }
  }
  breach: Entity[] = [];
  private doorAhead(p: Player, max: number): { r: RoomInst; d: DoorInst } | null {
    const r = this.roomOf(p.m.room); if (!r) return null;
    for (const d of r.doors) { const at = doorPos(r, d); if (dist(p.m.x, p.m.z, at.x, at.z) < max && offAxis(p.m.yaw, p.m.x, p.m.z, at.x, at.z) < 0.9) return { r, d }; }
    return null;
  }
  reload(p: Player) {
    const h = p.g.hands, w = h && defs(h.itemId)?.weapon;
    if (!h || !w?.ammo || !w.mag || (h.ammo ?? 0) >= w.mag) return;
    const have = () => this.packs(p).flatMap(c => c.items.map(i => ({ c, i }))).find(q => q.i.itemId === w.ammo);
    if (!have()) { this.toast(p, `No ${defs(w.ammo)?.name.toLowerCase() ?? 'ammo'}.`, 'warn'); return; }
    const step = () => {
      this.emit(p, { e: 'sound', key: 'reload' }); p.aim = false;
      this.act(p, 'Reloading', w.reload ?? 2, () => { if (p.g.hands !== h) return; let q, n = w.single ? 1 : w.mag!; while (n-- > 0 && (h.ammo ?? 0) < w.mag! && (q = have())) { this.consume(q.c, q.i); h.ammo = (h.ammo ?? 0) + 1; } this.touchInv(p); if (w.single && h.ammo! < w.mag! && have()) step(); }); // one at a time, and firing stops it
      if (p.action) p.action.walk = true;
    }; step();
  }
  hurt(p: Player, amount: number, from?: string, quiet = false) {
    if (p.god && p.state === 'alive') return;
    if (p.state !== 'alive') { if (p.state === 'downed') p.bleedout -= amount * 0.4; return; }
    if (!quiet) amount *= 1 - Gear.stats(p).armor;
    p.g.health -= amount; p.lastHurt = this.time;
    if (!quiet) { p.hiding = null; p.emote = null; this.endAction(p); this.emit(p, { e: 'hurt', amount, ...(from ? { from } : {}) }); this.sound('hurt', p.m.room, p.m.x, p.m.z, 0.8); p.g.sanity = Math.max(0, p.g.sanity - amount * 0.12); }
    if (p.g.health <= 0) {
      p.g.health = 0; p.state = 'downed'; p.hiding = null; p.emote = null; p.downCause = from ?? 'exhaustion'; const solo = this.players.size === 1; p.bleedout = solo ? 14 : 60;
      this.endAction(p); p.camera = false; this.stopRecording(p); this.releaseHelpers(p); if (p.carrying) this.putdown(p); this.closeBox(p); p.station = null;
      this.sound('down', p.m.room, p.m.x, p.m.z); for (const q of this.players.values()) if (q !== p) this.toast(q, `${p.name} is down.`, 'bad');
    }
  }
  stealHotbar(p: Player) {
    const picks = p.g.hotbar.map((u, i) => ({ u, i })).filter(q => q.u && this.findCarried(p, q.u));
    if (!picks.length) return;
    const q = this.rng.pick(picks), f = this.findCarried(p, q.u!)!; this.remove(f.c, f.it); p.g.hotbar[q.i] = null; this.touchInv(p);
    this.run?.ground.push({ id: `g${f.it.uid}`, room: this.farRoom(this.run, false) ?? p.m.room, x: 0, z: 0, item: f.it });
    this.toast(p, `It took your ${defs(f.it.itemId)?.name.toLowerCase()}.`, 'bad');
  }
  die(p: Player, text?: string) {
    if (p.state === 'dead' || p.god) return;
    p.state = 'dead'; p.deadAt = this.time; p.light = false; this.save.stats.deaths = (this.save.stats.deaths ?? 0) + 1;
    if (this.run?.rooms.has(p.m.room)) { this.run.lost.add(p.name); this.dropCache(p); }
    p.checkpoint = null; this.emit(p, { e: 'died', text: text ?? `Killed by ${p.downCause}.` }); this.sound('die', p.m.room, p.m.x, p.m.z); this.touchInv(p);
  }
  /** Everything carried except the secure container ends up in a cache on the floor of this level. */
  dropCache(p: Player) {
    const run = this.run!, g = p.g, items: ItemStack[] = [];
    if (g.hands) items.push(g.hands);
    for (const slot of ['pockets', 'rig', 'backpack'] as const) { items.push(...(g[slot]?.items ?? [])); if (g[slot]) g[slot]!.items = []; }
    for (const id of [g.rigItem, g.packItem]) if (id) items.push(this.make(id));
    items.push(...Gear.strip(p)); Gear.issue(this, p);
    g.hands = null; g.rig = null; g.rigItem = null; g.backpack = null; g.packItem = null; g.hotbar = Array(6).fill(null);
    if (p.carrying) { this.putdown(p); }
    if (!items.length) return;
    const id = `cache-${this.uid()}`, r = run.rooms.get(p.m.room)!;
    this.save.caches.push({ id, floorId: run.floor.id, seed: run.seed, room: p.m.room, depth: r.depth, x: p.m.x, z: p.m.z, owner: p.name, items, at: this.time });
    this.placeCache(run, id, p.name, items, r.id, p.m.x, p.m.z); this.touchBase();
  }
  private placeCache(run: Run, id: string, owner: string, items: ItemStack[], room: string, x: number, z: number) {
    const c: Container = { w: 10, h: 12, items: [] };
    for (const it of items) if (!insert(c, defs, it, this.time, () => this.uid())) { c.h += 6; insert(c, defs, it, this.time, () => this.uid()); }
    run.boxes.set(id, { id, room, x, z, title: `${owner}'s cache`, c, user: null, userUntil: 0, cache: owner, cacheId: id });
  }
  respawn(p: Player) {
    const g = p.g; g.health = 60; g.food = Math.max(g.food, 40); g.water = Math.max(g.water, 45); g.sanity = Math.max(g.sanity, 45); g.sick = 0;
    if (!g.backpack) { g.packItem = 'item.pack.backpack_school'; const d = defs(g.packItem)?.pack; g.backpack = { w: d?.w ?? 4, h: d?.h ?? 5, items: [] }; }
    Gear.issue(this, p); p.state = 'alive'; p.stamina = 100; p.breath = 1; p.inRun = false; Object.assign(p.m, { room: 'hub', x: 0, z: hubMid(this.save.base.tier) + 1, yaw: 0, vx: 0, vz: 0 });
    this.emit(p, { e: 'respawned' }); this.touchInv(p);
  }

  // ---------------------------------------------------------------- interaction
  private reachable(p: Player, room: string, x: number, z: number, max: number): boolean {
    if (room === p.m.room) return dist(p.m.x, p.m.z, x, z) < max;
    const v = sees(this.roomMap(), p.m.room, p.m.x, p.m.z, room, x, z, 2.5); return !!v && v.d < max;
  }
  private interact(p: Player, t: Target, alt: boolean) {
    if (!t || typeof t.id !== 'string') return;
    const run = this.run, room = this.roomOf(p.m.room)!;
    if (p.helping) { this.releaseHelpers(this.players.get(p.helping)); p.helping = null; return; }
    if (t.kind === 'ground') {
      const gp = p.phantoms.ground.findIndex(g => g.id === t.id);
      if (gp >= 0) { p.phantoms.ground.splice(gp, 1); this.toast(p, 'There was nothing there.', 'eerie'); return; }
      const box = run?.boxes.get(t.id); if (box?.cache) { this.openBox(p, box); return; }
      const g = this.groundOf(p.m.room).find(g => g.id === t.id) ?? run?.ground.find(g => g.id === t.id);
      if (!g || !this.reachable(p, g.room, g.x, g.z, 2.8)) return;
      if (g.held && g.held !== p.id && (g.heldUntil ?? 0) > this.time) { this.toast(p, 'Someone else is reaching for that.', 'warn'); return; }
      const wearable = defs(g.item.itemId); if (alt && (wearable?.wear || wearable?.pack)) { this.act(p, wearable.wear?.slot === 'body' ? 'Changing' : 'Putting it on', wearable.wear?.slot === 'body' ? 3.5 : 1.2, () => { this.don(p, g, 'any'); }, g.id); return; }
      this.act(p, 'Picking up', 0.25, () => {
        const list = this.groundOf(g.room), i = list.indexOf(g); if (i < 0) return;
        const n = g.item.count, copy = structuredClone(g.item); list.splice(i, 1);
        if (defs(copy.itemId)?.carryItem) return;
        const order = [p.g.pockets, p.g.rig, p.g.backpack]; if (defs(copy.itemId)?.category !== 'medical') order.reverse();
        for (const c of order) if (c && insert(c, defs, copy, this.time, () => this.uid())) { copy.count = 0; break; }
        if (copy.count > 0) { g.item.count = copy.count; list.push(g); if (copy.count === n && this.don(p, g, 'empty')) return; this.toast(p, copy.count < n ? 'Took what fits.' : wearable?.wear || wearable?.pack ? 'No room to carry that. You could wear it instead.' : 'No room for that.', 'warn'); }
        if (copy.count < n) { this.sound('pickup', p.m.room, p.m.x, p.m.z, 0.5); this.resource(p, g.item.itemId); if (g.item.spoil) for (const c of this.packs(p)) for (const it of c.items) setSpoilMult(it, this.carriedRate(), this.time); this.autoHotbar(p, copy.uid); }
        this.touchInv(p);
      }, g.id);
      return;
    }
    if (t.kind === 'door') {
      const [rid, di] = t.id.split(':'), r = this.roomOf(rid ?? ''), d = r?.doors[Number(di)];
      if (!r || !d || r !== room || dist(p.m.x, p.m.z, doorPos(r, d).x, doorPos(r, d).z) > 2.8) return;
      if (d.kind === 'false') { this.sound('door', r.id, p.m.x, p.m.z, 0.6); this.toast(p, 'It opens onto a wall.', 'eerie'); p.g.sanity = Math.max(0, p.g.sanity - 1); return; }
      if (d.kind === 'threshold' && !this.run) { this.toast(p, 'Sealed. The selector opens it.', 'info'); return; }
      const pry = this.hasTool(p, 'pry'), axe = this.hasTool(p, 'breach');
      if (d.kind === 'locked') this.act(p, pry ? 'Prying the door' : 'Forcing the door', pry ? 3 : 9, () => this.openDoor(r, d));
      if (d.kind === 'barricade') this.act(p, 'Clearing the boards', axe ? 3.5 : pry ? 6 : 13, () => this.openDoor(r, d));
      if (d.kind === 'locked' || d.kind === 'barricade') this.noise(p, pry || axe ? 13 : 9);
      return;
    }
    if (t.kind === 'player') {
      const q = this.players.get(t.id); if (!q || q === p || !this.reachable(p, q.m.room, q.m.x, q.m.z, 2.6)) return;
      if (q.state === 'downed') {
        const need = q.g.water <= 0 ? 'water' : q.g.food <= 0 ? 'food' : null;
        const item = need && this.packs(p).flatMap(c => c.items.map(i => ({ c, i }))).find(o => (defs(o.i.itemId)?.use?.[need] ?? 0) > 5);
        if (need && !item) { this.toast(p, `${q.name} needs ${need} before anything else.`, 'warn'); return; }
        this.act(p, `Reviving ${q.name}`, 5, () => {
          if (q.state !== 'downed') return;
          if (item) { this.consume(item.c, item.i); const u = defs(item.i.itemId)!.use!; q.g.food = clamp(q.g.food + (u.food ?? 0), 0, 100); q.g.water = clamp(q.g.water + (u.water ?? 0), 0, 100); this.touchInv(p); }
          q.state = 'alive'; q.g.health = 30; this.sound('revive', q.m.room, q.m.x, q.m.z); this.toast(q, `${p.name} got you up.`, 'good');
        }); return;
      }
      if (q.carrying && defs(q.carrying.itemId)?.furniture?.twoPlayer && !q.helper && !p.carrying) { q.helper = p.id; p.helping = q.id; this.toast(q, `${p.name} has the other end.`, 'good'); }
      return;
    }
    if (t.kind === 'prop') {
      const pr = room.props.find(o => o.id === t.id);
      if (!pr || dist(p.m.x, p.m.z, pr.x, pr.z) > 2.6 + Math.max(propDef(pr.kind).w, propDef(pr.kind).d) / 2) return;
      if (pr.job && Jobs.work(this, p, room, pr)) return;
      if (room.id === 'hub') { Hub.fixture(this, p, pr.kind, alt); return; }
      const D = propDef(pr.kind) as { loot?: string; hide?: boolean };
      if (alt && pr.haul) { this.haul(p, pr.haul, pr.condition ?? 0.6, () => { const i = room.props.indexOf(pr); if (i < 0) return false; room.props.splice(i, 1); room.rev++; return true; }); return; }
      if (pr.loot) {
        if (pr.locked) { const pry = this.hasTool(p, 'pry'); this.noise(p, pry ? 10 : 7); this.act(p, pry ? 'Prying it open' : 'Forcing the lock', pry ? 2.5 : 7, () => { delete pr.locked; room.rev++; this.sound('break', room.id, pr.x, pr.z, 0.7); this.lootProp(p, room, pr.id); }); return; }
        if (pr.looted && D.hide) { this.hide(p, pr.id); return; }
        this.act(p, 'Searching', 0.9, () => this.lootProp(p, room, pr.id)); return;
      }
      if (D.hide) { this.hide(p, pr.id); return; }
      if (pr.haul) { this.toast(p, 'You could take that home.', 'info'); return; }
      return;
    }
    if (room.id === 'hub') Hub.interact(this, p, t, alt);
  }
  hide(p: Player, id: string) { this.act(p, 'Hiding', 0.8, () => { p.hiding = id; p.leaving = 0; p.camera = false; p.light = false; }); }
  hasTool(p: Player, k: 'pry' | 'breach') { return [p.g.hands, ...this.packs(p).flatMap(c => c.items)].some(i => i && defs(i.itemId)?.weapon?.[k]); }
  private openDoor(r: RoomInst, d: DoorInst) {
    d.kind = 'open'; r.rev++; const o = d.to && this.run?.rooms.get(d.to.room), od = o ? o.doors[d.to!.door] : undefined;
    if (o && od?.to?.room === r.id && od.kind !== 'threshold') { od.kind = 'open'; o.rev++; }
    this.sound('break', r.id, doorPos(r, d).x, doorPos(r, d).z);
  }
  haul(p: Player, itemId: string, condition: number, take: () => boolean, extra: Partial<NonNullable<Player['carrying']>> = {}) {
    if (p.carrying || !itemDef(itemId)?.furniture) return;
    if (p.m.room !== 'hub') this.noise(p, 9);
    this.act(p, 'Lifting', 1.5 + (defs(itemId)?.weight ?? 10) / 25, () => { if (p.g.hands) this.unequip(p, true); if (!take()) return; p.carrying = { itemId, condition, ...extra }; this.hint(p, 'carry', 'Carry it back through the threshold and set it down in the base.'); if (defs(itemId)?.furniture?.twoPlayer && this.players.size > 1) this.toast(p, 'This is a two-person job. Someone can take the other end.', 'info'); this.touchInv(p); });
  }
  putdown(p: Player, x?: number, z?: number, rot?: number) {
    const c = p.carrying; if (!c) return;
    this.releaseHelpers(p);
    if (p.m.room === 'hub') { const f = forward(p.m.yaw); if (Hub.install(this, p, x ?? p.m.x + f.x * 1.2, z ?? p.m.z + f.z * 1.2, rot ?? wrapAngle(p.m.yaw + Math.PI))) p.carrying = null; return; }
    const r = this.roomOf(p.m.room), fd = defs(c.itemId)?.furniture; if (!r || !fd || fixtureOf(c.itemId)) { p.carrying = null; if (r && fd) this.toast(p, `You let go of the ${fd.effect.toLowerCase()}. It is back at the base, where it was.`, 'eerie'); return; }
    const f = forward(p.m.yaw), o = 0.5 + Math.max(fd.footprint.w, fd.footprint.d) / 2;
    const px = clamp(p.m.x + f.x * o, -r.w / 2 + 0.5, r.w / 2 - 0.5), pz = clamp(p.m.z + f.z * o, -r.d / 2 + 0.5, r.d / 2 - 0.5);
    r.props.push({ id: `${r.id}.d${this.uid()}`, kind: fd.prop, x: px, y: 0, z: pz, rot: p.m.yaw, haul: c.itemId, condition: c.condition }); r.rev++; p.carrying = null; this.sound('drop', r.id, px, pz); this.noise(p, 9);
  }
  releaseHelpers(p?: Player) { if (!p) return; if (p.helper) { const h = this.players.get(p.helper); if (h) h.helping = null; p.helper = null; } if (p.helping) { const c = this.players.get(p.helping); if (c) c.helper = null; p.helping = null; } }

  // ---------------------------------------------------------------- loot
  private lootProp(p: Player, room: RoomInst, pid: string) {
    const run = this.run, pr = room.props.find(o => o.id === pid); if (!run || !pr) return;
    let box = run.boxes.get(pid);
    if (!box) {
      const c: Container = { w: 5, h: pr.loot === 'armory' || pr.loot === 'kit' ? 8 : 4, items: [] };
      const won = Jobs.prizeOf(run, pid); if (!pr.looted) for (const [id, n] of won ? this.winnings(won) : this.rollLoot(run, pr.loot as LootContainerKind, room.depth)) insert(c, defs, this.make(id, n), this.time, () => this.uid());
      for (const it of c.items) this.wear(it, run);
      box = { id: pid, room: room.id, x: pr.x, z: pr.z, title: Jobs.prizeOf(run, pid)?.name ?? pr.kind.replaceAll('_', ' '), c, user: null, userUntil: 0 }; run.boxes.set(pid, box);
      pr.looted = true; room.rev++; this.save.stats.searched = (this.save.stats.searched ?? 0) + 1;
      if (!c.items.length) this.toast(p, this.rng.pick(['Empty.', 'Nothing. Someone was here first.', 'Dust and a paperclip. You leave the paperclip.']), 'info');
    }
    this.openBox(p, box);
  }
  private openBox(p: Player, b: LootBox) {
    if (dist(p.m.x, p.m.z, b.x, b.z) > 3.6 || b.room !== p.m.room) return;
    if (b.user && b.user !== p.id && b.userUntil > this.time) { this.toast(p, `${this.players.get(b.user)?.name ?? 'Someone'} is going through it.`, 'warn'); return; }
    this.closeBox(p); b.user = p.id; b.userUntil = this.time + 20; p.open = `loot:${b.id}`; this.sound('open_container', b.room, b.x, b.z, 0.6); this.touchInv(p);
  }
  closeBox(p: Player) {
    if (p.open?.startsWith('loot:')) { const b = this.run?.boxes.get(p.open.slice(5)); if (b) { b.user = null; if (b.cacheId) { const c = this.save.caches.find(c => c.id === b.cacheId); if (c) { c.items = b.c.items; if (!c.items.length) { this.save.caches.splice(this.save.caches.indexOf(c), 1); this.run!.boxes.delete(b.id); } } this.touchBase(); } } }
    if (p.open) { p.open = null; p.invRev++; }
  }
  private winnings(z: { loot: LootEntry[]; rolls: [number, number] }): [string, number][] { const out: [string, number][] = [], pool = z.loot.filter(e => ITEMS.has(e.id)); for (let i = this.rng.int(z.rolls[0], z.rolls[1]); i > 0; i--) { const e = this.rng.weighted(pool, e => e.weight); if (!e) break; out.push([e.id, this.rng.int(e.min ?? 1, e.max ?? 1)]); const a = defs(e.id)?.weapon?.ammo; if (a) out.push([a, Math.max(2, Math.round((defs(e.id)!.weapon!.mag ?? 4) * this.rng.range(0.8, 1.8)))]); } return out; }
  rollLoot(run: Run, kind: LootContainerKind, depth: number): [string, number][] {
    const table = (run.floor.loot[kind] ?? run.floor.loot.floor ?? []).filter(e => depth >= (e.minDepth ?? 0) && ITEMS.has(e.id));
    if (!table.length) return [];
    const extra = kind === 'meg' ? 2 : 0, n = Math.round(this.rng.range(0.4, 3.2) * (1.25 - run.floor.scarcity) + Math.min(1.3, depth * 0.11)) + extra;
    const out: [string, number][] = [];
    // depth tilts the odds toward the rare end: distance is reward is risk
    for (let i = 0; i < n; i++) { const e = this.rng.weighted(table, e => (e.weight <= 0 ? 0 : Math.pow(e.weight, 1 - Math.min(0.45, depth * 0.045)))); if (e) out.push([e.id, this.rng.int(e.min ?? 1, e.max ?? 1)]); }
    return out;
  }
  private wear(it: ItemStack, run: Run) {
    if (it.dur !== undefined) it.dur = Math.max(1, Math.round(it.dur * this.rng.range(0.35, 1)));
    if (it.spoil) { const d = defs(it.itemId)!; it.spoil.used = this.rng.range(0.05, 0.45) / d.spoilageRate; }
    const w = defs(it.itemId)?.weapon; if (w?.mag) it.ammo = this.rng.int(0, w.mag);
    void run;
  }

  // ---------------------------------------------------------------- documentation
  private subjectFor(p: Player): Framed | null {
    const run = this.run, h = p.g.hands; if (!run || !h) return null;
    const r = run.rooms.get(p.m.room); if (!r) return null;
    const kind = defs(h.itemId)?.device?.kind, lit = this.roomLit(r) || p.light;
    let fault: FrameFault | undefined;
    // full marks from most of a room away; a zoomed lens reaches further but has to be pointed better
    const score = (vx: number, vz: number, d: number, size: number, bright: boolean) => {
      const zoom = p.zoom, off = offAxis(p.m.yaw, p.m.x, p.m.z, vx, vz) * (1 + (zoom - 1) * 0.6); if (off > 0.5) return 0;
      const fill = clamp((size / Math.max(0.6, d)) * 5 * zoom), aim = 1 - (off / 0.62) ** 2, lit = bright ? 1 : 0.55, still = p.moving === 2 ? 0.55 : p.moving ? 0.92 : 1;
      const parts: [FrameFault, number][] = [['far', fill], ['off', aim], ['dark', lit], ['moving', still]], worst = parts.sort((x, y) => x[1] - y[1])[0]!; fault = worst[1] < 0.9 ? worst[0] : undefined; return clamp(fill * aim * lit * still);
    };
    let best: Framed | null = null;
    const offer = (subject: string | undefined, q: number, alerts?: Entity, dead = false) => { const why = fault; fault = undefined; if (!subject || q < 0.08) return; const a = ARCHIVE.get(subject); if (a && (!best || q > best.q)) best = { subject, title: a.title, q, ...(alerts ? { alerts } : {}), ...(why ? { why } : {}), ...(dead ? { dead } : {}) }; };
    if (kind === 'scanner') {
      for (const g of run.ground) if (g.room === r.id) offer(`archive.resource.${g.item.itemId.replace(/^item\./, '')}`, dist(p.m.x, p.m.z, g.x, g.z) < 3.5 ? score(g.x, g.z, 1.5, 1, true) : 0);
    } else for (const e of run.entities) {
      const v = sees(run.rooms, p.m.room, p.m.x, p.m.z, e.room, e.x, e.z, 1.2); if (!v || v.d > 26 + 14 * (p.zoom - 1)) continue;
      const er = run.rooms.get(e.room)!;
      if (e.state === 'dead') { if (e.def.doc.archive) offer(e.def.doc.archive, Math.min(REMAINS * (e.def.doc.minQuality || 0.45), score(v.x, v.z, v.d, 1.6, this.roomLit(er) || p.light)), undefined, true); continue; } // a body tells you what it was, not what it does
      offer(e.def.doc.archive, score(v.x, v.z, v.d, Math.max(1.6, e.def.height) * 1.25, this.roomLit(er) || p.light || !!e.def.look.glow) * (e.disguise ? 0.5 : 1), e);
    }
    if (best) return best;
    for (const pr of r.props) if (pr.subject) offer(pr.subject, score(pr.x, pr.z, dist(p.m.x, p.m.z, pr.x, pr.z), 2.2, true));
    for (const d of r.doors) { const at = doorPos(r, d), q = score(at.x, at.z, dist(p.m.x, p.m.z, at.x, at.z), 1.8, lit); if (d.kind === 'threshold') offer('archive.anomaly.threshold', q); else if (isAsymmetric(run.rooms, r, d) && run.visited.has(`${p.id}:${d.to!.room}`)) offer('archive.anomaly.asymmetric_door', q); else if (d.to?.room === r.id) offer('archive.anomaly.looping_hall', q); }
    if (best) return best;
    if (run.visits > 1 && r.depth > 0 && r.depth <= 2) offer('archive.anomaly.rearrangement', lit ? 0.8 : 0.3);
    if (this.dead(run.floor)) offer('archive.anomaly.dead_light', 0.7);
    if (run.floor.quirks.includes('isolation') && r.depth >= 3) offer('archive.anomaly.phenomenon_15', 0.55);
    const has = (id?: string) => id && (this.save.research.archive[id]?.level ?? 0) >= 2;
    if (!best || has((best as { subject: string }).subject)) { if (r.subject) { best = null; const c = dist(p.m.x, p.m.z, 0, 0), back = c / Math.hypot(r.w / 2, r.d / 2), inward = c < 0.8 ? 1 : 1 - offAxis(p.m.yaw, p.m.x, p.m.z, 0, 0) / Math.PI; offer(r.subject, clamp((0.45 + 0.55 * back) * inward) * (lit ? 1 : 0.35)); } }
    return best;
  }
  private capture(p: Player, on: boolean) {
    const h = p.g.hands, dev = h && defs(h.itemId)?.device; if (!h || !dev || !p.camera) return;
    if (!on) { this.stopRecording(p); return; }
    if (this.dead(this.run?.floor) && dev.kind !== 'camera') { this.toast(p, 'It does not power on. The still camera is mechanical, at least.', 'eerie'); return; }
    if ((h.dur ?? 0) <= 0) { this.toast(p, dev.kind === 'camera' ? 'Out of film.' : 'Battery is flat.', 'warn'); return; }
    if (dev.kind === 'video') { p.recording = { subject: '', t: 0, q: 0, total: 0 }; this.emit(p, { e: 'sound', key: 'record' }); return; }
    if (p.cooldown > 0) return;
    p.cooldown = 1.1; h.dur!--; this.sound(dev.kind === 'camera' ? 'shutter' : 'scan', p.m.room, p.m.x, p.m.z, 0.7); this.noise(p, 7);
    const s = this.subjectFor(p);
    if (s) this.addShot(p, h, s.subject, s.q, dev.kind === 'camera' ? 'photo' : 'scan', s.title); else this.toast(p, dev.kind === 'camera' ? 'A picture of nothing in particular.' : 'No reading.', 'info');
    if (s?.alerts?.def.doc.alertsOnFlash && dev.kind === 'camera') { s.alerts.known = { room: p.m.room, x: p.m.x, z: p.m.z }; s.alerts.target = p.id; s.alerts.timer = 8; if (s.alerts.state !== 'stunned') s.alerts.state = 'hunting'; if (s.alerts.def.behavior === 'faceling') s.alerts.mem.hostile = 0; }
    this.touchInv(p);
  }
  private addShot(p: Player, h: ItemStack, subject: string, q: number, kind: 'photo' | 'video' | 'scan', title: string) {
    const shots = (h.shots ??= []), old = shots.find(s => s.subject === subject && s.kind === kind), shot = { subject, q: Math.round(q * 100) / 100, kind, at: this.time };
    if (old) { if (q > old.q) old.q = shot.q; } else shots.push(shot);
    this.emit(p, { e: 'shot', shot, title });
    if (this.run) this.run.docs++;
  }
  stopRecording(p: Player) { const r = p.recording, h = p.g.hands; p.recording = null; if (r && h && r.subject && r.t > 1.5) { const dur = clamp(r.t / 5, 0.3, 1); this.addShot(p, h, r.subject, clamp((r.q / r.t) * (0.55 + 0.45 * dur) + 0.12 * dur), 'video', ARCHIVE.get(r.subject)?.title ?? ''); this.touchInv(p); } }
  /** First time a resource passes through your hands it is logged as a stub; a scan fills it in. */
  resource(p: Player, itemId: string) { const id = `archive.resource.${itemId.replace(/^item\./, '')}`, a = ARCHIVE.get(id); if (a && !this.save.research.archive[id]) Hub.document(this, id, 1, p); }

  // ---------------------------------------------------------------- expedition
  anyInside() { return [...this.players.values()].some(p => this.run?.rooms.has(p.m.room) && p.state !== 'dead'); }
  farRoom(run: Run, unseen: boolean): string | null {
    const near = new Set<string>(); for (const p of this.players.values()) if (p.field) for (const [id, e] of p.field.map) if (e.steps <= (unseen ? 1 : 2)) near.add(id);
    const c = [...run.rooms.values()].filter(r => !near.has(r.id) && r.depth > 1); return c.length ? this.rng.pick(c).id : null;
  }
  /** `to`: the host's console says where, and nobody pays. */
  openThreshold(p: Player, to?: FloorDef | 'random') {
    if (this.run) return; const aimed = to ? (to === 'random' ? undefined : to) : this.selected ? FLOORS.get(this.selected) : undefined, cost = to ? 0 : aimed ? aimed.powerCost : Route.BLIND_COST;
    if (this.power.stored < cost) { this.toast(p, `The threshold needs ${cost} units. The bank holds ${Math.floor(this.power.stored)}.`, 'warn'); this.emit(p, { e: 'sound', key: 'reject' }); return; }
    const f = aimed ?? Route.blind(this); this.power.stored -= cost; this.selected = null; this.route = Route.newRoute(() => this.rng.next(), f.id); const seen = (this.save.research.recent ??= []); seen.push(f.id); if (seen.length > 40) seen.shift();
    const mem = (this.save.floors[f.id] ??= { seed: 0, visits: 0 });
    // it is never the same place twice; what was left behind is in there somewhere
    const caches = this.save.caches.filter(c => c.floorId === f.id); mem.seed = this.rng.int(1, 2 ** 31 - 1);
    mem.visits++;
    const lv = generate(f, mem.seed, `n${++this.runN}`), at = (d: number) => [...lv.rooms.values()].filter(r => r.depth >= d - 1 && r.id !== lv.start);
    const run: Run = {
      floor: f, seed: mem.seed, rooms: lv.rooms, start: lv.start, phase: 'open', blind: !aimed, t: 0, total: this.save.difficulty.sealTimer > 0 ? Math.round(this.rng.range(HOLDS[0], HOLDS[1]) * this.save.difficulty.sealTimer) : FOREVER, blackoutUntil: 0, nextBlackout: this.rng.range(140, 320), nextSpawn: 70,
      nextShift: 0, cover: null, visits: mem.visits, sealedFor: 0, entities: [], ground: [], boxes: new Map(), patches: [], lastSeen: new Map(), shifted: new Map(), visited: new Set(), extracted: new Set(), lost: new Set(), jobs: [], hazard: null, hazardAt: [], docs: 0, anyEntered: false, reopened: false,
    };
    this.run = run; Jobs.setup(this, run);
    for (const c of caches) { const near = at(c.depth).filter(r => r.depth <= c.depth + 1), r = this.rng.pick(near.length ? near : at(1)), q = freeSpot(r, () => this.rng.next()); this.placeCache(run, c.id, c.owner, c.items, r.id, q.x, q.z); }
    for (const r of lv.rooms.values()) if (r.id !== lv.start) for (let i = 0; i < 2; i++) if (this.rng.chance(0.3 * (1.2 - f.scarcity))) for (const [id, n] of this.rollLoot(run, 'floor', r.depth).slice(0, 1)) { const s = freeSpot(r, () => this.rng.next()); this.dropNew(run, id, n, r.id, s.x, s.z); this.wear(run.ground.at(-1)!.item, run); }
    const hd = this.hub.doors[0]!, ld = lv.rooms.get(lv.start)!.doors[0]!;
    Object.assign(hd, { to: { room: lv.start, door: 0 }, kind: 'threshold' }); Object.assign(ld, { to: { room: 'hub', door: 0 }, kind: 'threshold' }); this.hub.rev++; this.hub.name = 'Anchor base';
    for (const q of this.players.values()) { q.enteredAt = -1; q.sent.clear(); }
    for (let i = 0; i < 1 + Math.ceil(f.danger / 2); i++) this.director(run, true);
    this.all({ e: 'runStart', floorId: f.id }); for (const q of this.players.values()) this.hint(q, 'open', 'The threshold is open. Pack food, water and a light, then walk through.'); this.sound('threshold_open', 'hub', 0, -this.hub.d / 2); this.save.stats.runs = (this.save.stats.runs ?? 0) + 1; this.touchBase();
    if (caches.length) this.all({ e: 'toast', text: 'Something of yours is still in there.', tone: 'eerie' });
  }
  private relay(p: Player): boolean {
    const cost = 60; if (p.m.room !== 'hub') { this.toast(p, 'The relay only works from the base side.', 'warn'); return false; }
    if (this.run && this.run.phase !== 'sealed') { this.toast(p, 'The threshold is still open.', 'warn'); return false; }
    if (this.power.stored < cost) { this.toast(p, `The relay needs ${cost} units.`, 'warn'); return false; }
    const run = this.run ?? this.lastRun; if (!run) { this.toast(p, 'Nothing to reopen.', 'warn'); return false; }
    this.power.stored -= cost; this.run = run; this.lastRun = null; run.phase = 'open'; run.total = run.t + 150; run.reopened = true; run.sealedFor = 0; run.anyEntered = false;
    for (const e of run.entities) delete e.hyper;
    Object.assign(this.hub.doors[0]!, { to: { room: run.start, door: 0 }, kind: 'threshold' }); Object.assign(run.rooms.get(run.start)!.doors[0]!, { to: { room: 'hub', door: 0 }, kind: 'threshold' }); this.hub.rev++; run.rooms.get(run.start)!.rev++;
    for (const q of this.players.values()) { q.unsealed = true; q.sent.clear(); }
    this.all({ e: 'toast', text: 'The threshold is open again. It will not hold long.', tone: 'eerie' }); this.sound('threshold_open', 'hub', 0, -this.hub.d / 2); return true;
  }
  endRun(reason: string) {
    const run = this.run; if (!run) return;
    for (const p of this.players.values()) if (run.rooms.has(p.m.room)) { if (p.state !== 'dead') { p.downCause = run.floor.name; this.die(p, run.floor.killEvent.text); } }
    for (const p of this.players.values()) { this.closeBox(p); p.inRun = false; p.enteredAt = -1; p.checkpoint = null; p.unsealed = false; p.sent.clear(); if (run.rooms.has(p.m.room)) Object.assign(p.m, { room: 'hub', x: 0, z: hubMid(this.save.base.tier) + 1.5 }); p.phantoms = { until: 0, players: [], entities: [], ground: [] }; }
    // whatever is left behind in caches belongs to the level now
    for (const b of run.boxes.values()) if (b.cacheId) { const c = this.save.caches.find(c => c.id === b.cacheId); if (c) { c.items = b.c.items; c.room = b.room; c.x = b.x; c.z = b.z; c.seed = run.shifted.size > 3 ? 0 : run.seed; } }
    Object.assign(this.hub.doors[0]!, { to: null, kind: 'threshold' }); this.hub.rev++; this.run = null; this.lastRun = run;
    const summary: RunSummary = { floorId: run.floor.id, seconds: Math.round(run.t), extracted: [...run.extracted].filter(n => !run.lost.has(n)), lost: [...run.lost], rooms: new Set([...run.visited].map(v => v.split(':')[1])).size, docs: run.docs, reason };
    if (run.anyEntered || run.reopened) { this.all({ e: 'runEnd', summary }); if (run.extracted.size) this.save.stats.extractions = (this.save.stats.extractions ?? 0) + 1; Hub.rollCatalog(this); }
    this.sound('threshold_seal', 'hub', 0, -this.hub.d / 2); this.touchBase();
  }
  /** Test hook. */
  testSpawn(id: string, room: string, x: number, z: number) { return this.run ? spawn(this, this.run, id, room, { x, z }) : null; }
  private director(run: Run, initial = false) {
    const minSan = Math.min(100, ...[...this.players.values()].filter(p => p.inRun && p.state === 'alive').map(p => p.g.sanity));
    const late = run.t > run.total * 0.6, black = run.blackoutUntil > run.t;
    const rules = run.floor.spawns.filter(r => {
      if (r.when === 'lowSanity' && minSan > 48) return false; if (r.when === 'late' && !late) return false;
      return run.entities.filter(e => e.def.id === r.entity && e.state !== 'dead').length < r.max * (black ? 1.5 : 1);
    });
    const r = this.rng.weighted(rules, r => r.weight); if (!r) return;
    const near = new Set<string>(); for (const p of this.players.values()) if (p.field) for (const [id, e] of p.field.map) if (e.steps <= 1) near.add(id);
    const rooms = [...run.rooms.values()].filter(q => q.id !== run.start && q.depth >= (initial ? Math.max(3, r.minDepth) : r.minDepth) && !near.has(q.id) && (
      r.when === 'water' ? !!q.features.water : r.when === 'vents' ? !!q.features.vents?.length : r.when === 'boundary' ? !!q.features.boundary : r.when === 'dark' ? !this.roomLit(q) || initial : true));
    if (!rooms.length) return;
    if (r.when === 'lowSanity') { const t = [...this.players.values()].filter(p => p.inRun && p.state === 'alive').sort((a, b) => a.g.sanity - b.g.sanity)[0]; const adj = t?.field && rooms.filter(q => (t.field!.map.get(q.id)?.steps ?? 9) <= 3); if (adj?.length) { spawn(this, run, r.entity, this.rng.pick(adj).id); return; } }
    spawn(this, run, r.entity, this.rng.pick(rooms).id);
  }
  /** Rooms nobody is looking at do not hold still. */
  private shift(run: Run) {
    if (run.floor.quirks.includes('no_live_shift')) return;
    const watched = new Set<string>([run.start]), occupied = new Set([...this.players.values()].map(p => p.m.room));
    const full = this.roomMap();
    for (const id of occupied) for (const [r, s] of reachableWithin(full, id, 2)) if (s <= 2) { watched.add(r); run.lastSeen.set(r, run.t); }
    const free = [...run.rooms.values()].filter(r => !watched.has(r.id) && !r.anchored && run.t - (run.lastSeen.get(r.id) ?? -99) > 10).map(r => r.id);
    if (!free.length) return;
    const fast = run.floor.quirks.includes('fast_shift'), touched = new Set<string>();
    for (let i = 0; i < (fast ? 3 : 1); i++) for (const id of rewire(run.rooms, run.start, free, this.rng)) touched.add(id);
    const visited = free.filter(id => [...run.visited].some(v => v.endsWith(`:${id}`)));
    for (const id of [this.rng.pick(free), ...(visited.length ? [this.rng.pick(visited)] : [])]) {
      const room = run.rooms.get(id)!, map = reshape(room, this.rng.chance(0.5), this.rng.int(0, 3)); touched.add(id);
      for (const o of [...run.ground, ...run.patches, ...run.boxes.values(), ...run.entities] as { room: string; x: number; z: number }[]) if (o.room === id) { const q = map(o.x, o.z, 0); o.x = q.x; o.z = q.z; }
      for (const pr of room.props) if (!pr.loot && !pr.subject && !pr.haul && !propDef(pr.kind).solid && this.rng.chance(0.25)) Object.assign(pr, freeSpot(room, () => this.rng.next()));
    }
    for (const id of touched) { run.shifted.set(id, run.t); for (const p of this.players.values()) { if (run.visited.has(`${p.id}:${id}`)) run.visited.add(`${p.id}:${id}:old`); const s = p.field?.map.get(id); if (s && s.steps <= 4) this.emit(p, { e: 'shift' }); } }
  }

  // ---------------------------------------------------------------- tick
  tick(dt: number) {
    dt = clamp(dt, 0, 0.25); this.time += dt; this.slow += dt;
    for (const p of this.players.values()) { this.tickPlayer(p, dt); if (p.rope) Trail.payOut(this, p); if (p.cord) Hub.tickCord(this, p); }
    if (Hub.lifted(this) !== this.away) Hub.refit(this);
    if (this.run) this.tickRun(this.run, dt); Route.tick(this, dt);
    if (this.breach.length) { const ghost = { entities: this.breach } as unknown as Run; const b = [...this.breach]; tickEntities(this, { ...(this.run ?? { rooms: new Map(), patches: [], ground: [] }), ...ghost } as Run, dt); for (const e of b) if ((e.ttl ?? 1) <= 0) this.breach = this.breach.filter(q => q !== e); }
    if (this.slow >= 1) { Hub.tickPower(this, this.slow); this.slow = 0; }
  }
  private tickPlayer(p: Player, dt: number) {
    p.budget = Math.min(0.5, p.budget + dt); p.cooldown -= dt;
    if (p.state === 'dead') { p.queue.length = 0; if (this.time - p.deadAt > 12) this.respawn(p); return; }
    const g = p.g; let moved = 0;
    const helped = p.helping ? this.players.get(p.helping) : undefined;
    while (p.queue.length && p.budget > 0) {
      const i: InputCmd = p.queue.shift()!; p.budget -= i.dt; p.ack = i.seq;
      if (p.state === 'downed') { i.sprint = false; i.crouch = true; }
      if (p.emote && Emotes.moved(p, i)) p.emote = null;
      if (p.hiding) { p.leaving = Math.abs(i.mx) + Math.abs(i.mz) > 0.3 ? p.leaving + i.dt : 0; if (p.leaving > 0.35) { p.hiding = null; p.leaving = 0; } } // walking off is a way out too
      const res = stepMovement(p.m, i, this.env(p)); moved += res.moved;
      if (res.jumped) p.stamina = Math.max(0, p.stamina - 6);
      if (res.landed > 1.5) this.noise(p, (4 + res.landed) * Gear.stats(p).noise + this.weight(p) * 0.1);
      if (res.crossed) this.crossed(p, res.crossed.from, res.crossed.to);
    }
    p.moving = moved > dt * 0.25 ? (p.m.sprinting ? 2 : 1) : 0;
    if (helped && this.gap(p, helped) > 4.2) { this.releaseHelpers(p); this.toast(helped, 'You lost the other end.', 'warn'); }
    if (p.state === 'downed') { p.bleedout -= dt; if (p.bleedout <= 0) this.die(p); return; }
    if (p.open?.startsWith('loot:')) { const b = this.run?.boxes.get(p.open.slice(5)); if (!b || b.room !== p.m.room || dist(b.x, b.z, p.m.x, p.m.z) > 3.8) this.closeBox(p); else b.userUntil = this.time + 20; }
    if (p.station && p.moving === 2) p.station = null;
    if (p.hiding && !this.roomOf(p.m.room)?.props.some(q => q.id === p.hiding)) { p.hiding = null; this.toast(p, 'Your hiding place is gone.', 'warn'); }
    if (p.action) {
      const a = p.action; if (!a.walk && dist(a.x, a.z, p.m.x, p.m.z) > 0.7) this.endAction(p);
      else if (this.time - a.start >= a.dur) { p.action = null; a.done(); }
    }
    Emotes.tick(this, p);
    const run = this.run?.rooms.has(p.m.room) ? this.run : null, r = this.roomOf(p.m.room)!, q = run?.floor.quirks ?? [], D = this.save.difficulty;
    // footsteps and voices carry
    p.stepAcc += moved;
    if (p.stepAcc > (p.moving === 2 ? 2.1 : 1.5)) { p.stepAcc = 0; if (run) { const wear0 = Gear.stats(p), soft = ['carpet', 'snow'].includes(run.floor.ambience.footstep) ? 0.7 : 1; this.noise(p, (p.m.crouch ? 1.5 : p.moving === 2 ? 11 : 5) * soft * wear0.noise + this.weight(p) * 0.08); } }
    if (p.talking > 0.15 && run && this.rng.chance(dt * 3)) this.noise(p, p.talking * 13);
    // vitals
    const load = clamp((this.weight(p) - WEIGHT_COMFORT) / (WEIGHT_CAP - WEIGHT_COMFORT)), wear = Gear.stats(p), work = p.moving === 2 ? 1.4 : 1 + load * 0.3, home = run ? 1 : 0.2;
    g.food = Math.max(0, g.food - (100 / (FOOD_MIN * 60)) * dt * home * work * (q.includes('cold') ? 1.5 - 0.5 * wear.cold : 1) * D.drain);
    g.water = Math.max(0, g.water - (100 / (WATER_MIN * 60)) * dt * home * (p.moving === 2 ? 1.6 : 1 + load * 0.3) * (q.includes('heat') ? 1.35 : 1) * (run ? wear.thirst : 1) * (g.sick > 0 ? 1.7 : 1) * D.drain);
    if (g.sick > 0) { g.sick -= dt; if (this.rng.chance(dt / 40)) { g.food = Math.max(0, g.food - 6); p.stamina *= 0.5; this.emit(p, { e: 'caption', text: '[you retch]' }); } }
    if (p.god) { Object.assign(g, { food: 100, water: 100, sanity: 100, health: 100, sick: 0 }); p.stamina = 100; p.breath = 1; }
    if (g.food <= 0) this.hurt(p, 0.55 * dt, 'starvation', true);
    if (g.water <= 0) this.hurt(p, 1.1 * dt, 'dehydration', true);
    if (p.state !== 'alive') return;
    if (g.food > 45 && g.water > 45 && this.time - p.lastHurt > 12) g.health = Math.min(100, g.health + (run ? 0.12 : 0.6) * dt);
    const cap = g.food < 25 || g.water < 25 ? 0.5 : 1;
    if (p.moving === 2) p.stamina = Math.max(0, p.stamina - (4 + load * 5) * dt); else p.stamina = Math.min(100, p.stamina + (p.moving ? 9 : 17) * cap * (1 - load * 0.4) * dt);
    if (p.carrying) p.stamina = Math.max(0, p.stamina - (p.moving ? 2.5 : 0) * dt);
    // water
    const depth = waterDepthAt(r, p.m.x, p.m.z, p.m.y), under = depth > 1.3 && (p.m.crouch || depth > 1.75);
    if (under && p.stamina < 12 || depth > 1.3 && p.m.crouch || depth > 1.75 && r.features.water?.dark) p.breath = Math.max(0, p.breath - dt / (16 + wear.air)); else p.breath = Math.min(1, p.breath + dt / 3);
    if (depth > 1.3) p.stamina = Math.max(0, p.stamina - 9 * dt);
    if (p.breath <= 0) this.hurt(p, 12 * dt, 'drowning', true);
    if (depth > 0.3 && q.includes('cold')) this.hurt(p, 0.7 * (1 - wear.cold) * (1 - wear.sealed * 0.6) * dt, 'the cold', true);
    if (p.state !== 'alive') return;
    for (const pt of run?.patches ?? []) if (pt.room === r.id && dist(pt.x, pt.z, p.m.x, p.m.z) < pt.r) { if (pt.kind === 'fire') this.hurt(p, 10 * (1 - wear.heat) * dt, 'fire', true); }
    p.bad = Gear.badAir(run, r, p); Gear.breathe(this, p, p.bad, wear.gas, dt);
    // standing in contaminated water without a sealed suit is a slow lottery
    if (depth > 0.2 && q.includes('contaminated_water') && g.sick <= 0 && this.rng.chance((dt / (r.floorId === 'floor.level_37' ? 260 : 70)) * (1 - wear.sealed))) { g.sick = 180; this.toast(p, 'The water has got into something. You feel ill.', 'bad'); }
    // light and electronics
    if (p.light) { const lampOn = Gear.lamp(p), l = lampOn ?? this.lightItem(p); if (!l || this.dead(run?.floor)) { p.light = false; this.toast(p, l ? 'Your light goes out. So does everything else.' : 'The flashlight dies.', 'eerie'); this.touchInv(p); } else if (!lampOn) { l.dur = Math.max(0, (l.dur ?? 0) - dt); } }
    for (const c of this.packs(p)) for (const it of c.items) if (it.on && it.itemId === 'item.tech.radio') { it.dur = Math.max(0, (it.dur ?? 0) - dt); if (!it.dur) { it.on = false; this.touchInv(p); } }
    if (p.camera && !p.g.hands) p.camera = false;
    if (this.time - p.fieldAt > 0.25 || p.field?.room !== p.m.room) { p.field = field(this.roomMap(), p.m.room, p.m.x, p.m.z, 60, (_r, d) => doorPassable(d)); p.fieldAt = this.time; p.frame = p.camera ? this.subjectFor(p) : null; if (p.frame) p.frame = { subject: p.frame.subject, title: (this.save.research.archive[p.frame.subject]?.level ?? 0) > 0 ? p.frame.title : 'Unknown subject', q: p.frame.q, ...(p.frame.why ? { why: p.frame.why } : {}), ...(p.frame.dead ? { dead: true } : {}), ...(!p.frame.dead && NEEDS_VIDEO.has(p.frame.subject) && defs(p.g.hands?.itemId ?? '')?.device?.kind !== 'video' ? { film: true } : {}) }; }
    if (p.recording && p.g.hands) {
      const h = p.g.hands; h.dur = Math.max(0, (h.dur ?? 0) - dt); p.recording.total += dt; const s = this.subjectFor(p);
      if (s && s.subject !== p.recording.subject && s.q > 0.2) { if (p.recording.t > 1.5) { const total = p.recording.total; this.stopRecording(p); p.recording = { subject: s.subject, t: 0, q: 0, total }; } else Object.assign(p.recording, { subject: s.subject, t: 0, q: 0 }); }
      if (s && s.subject === p.recording.subject) { p.recording.t += dt; p.recording.q += s.q * dt; }
      if (s?.alerts?.def.doc.alertsOnFlash && this.rng.chance(dt * 0.12)) { s.alerts.known = { room: p.m.room, x: p.m.x, z: p.m.z }; s.alerts.timer = 6; if (s.alerts.state === 'idle') s.alerts.state = 'alerted'; }
      if (h.dur <= 0) this.stopRecording(p);
    }
    this.sanity(p, run, r, dt);
  }
  private sanity(p: Player, run: Run | null, r: RoomInst, dt: number) {
    const g = p.g; let d = 0;
    if (!run) { const ok = this.power.state === 'ok'; d += this.power.state === 'blackout' ? -0.05 : ok ? 0.55 : 0.3; d += Hub.comfort(this); p.prox = this.breach.length ? 0.8 : 0; }
    else {
      const lit = this.roomLit(r) || p.light, q = run.floor.quirks;
      d -= 0.012 + Math.min(0.015, r.depth * 0.0015); if (!lit) d -= 0.08; if (q.includes('sanity_drain')) d -= 0.04; if (p.hiding) d -= 0.02;
      if (g.food < 25) d -= 0.07; if (g.water < 25) d -= 0.1;
      let near = 0; for (const e of run.entities) if (e.state !== 'dead' && p.field) { const s = fieldDist(p.field, e.room, e.x, e.z); if (s < 14) near = Math.max(near, (1 - s / 14) * (0.3 + e.def.threat * 0.14)); }
      p.prox += (near - p.prox) * Math.min(1, dt * 3); d -= near * 0.4;
      const mates = [...this.players.values()].filter(o => o !== p && o.state === 'alive' && o.inRun);
      if (this.isolated(p)) d -= 0.025; else if (mates.some(o => this.gap(p, o) < 9)) d += 0.12; else if (mates.length) d -= 0.05;
      if (r.role === 'outpost') d += 0.35;
    }
    g.sanity = clamp(g.sanity + d * dt * (d < 0 ? this.save.difficulty.drain * Gear.stats(p).sanity : 1), 0, 100);
    // hallucinations: only this player ever sees them
    if (run && g.sanity < 28 && this.time > p.phantoms.until) {
      p.phantoms = { until: this.time + this.rng.range(7, 16), players: [], entities: [], ground: [] };
      if (this.rng.chance(0.6)) {
        const f = p.field ? [...p.field.map].filter(([id, e]) => e.steps <= 1 && id !== 'hub').map(([id]) => id) : [r.id], pr = run.rooms.get(this.rng.pick(f)) ?? r, s = freeSpot(pr, () => this.rng.next()), roll = this.rng.next(), id = `ph${this.uid()}`;
        const other = [...this.players.values()].find(o => o !== p);
        if (roll < 0.4) p.phantoms.ground.push({ id, room: pr.id, x: s.x, z: s.z, itemId: this.rng.pick(['item.water.almond', 'item.food.canned_beans', 'item.tech.radio']), count: 1 });
        else if (roll < 0.7) p.phantoms.players.push({ id, name: other?.name ?? 'You', hue: other?.hue ?? p.hue, room: pr.id, x: s.x, z: s.z, yaw: this.rng.range(-3, 3), pitch: 0, crouch: false, state: 'alive', hands: null, light: false, radio: false, camera: false, carrying: null, carryHelper: false, moving: 0, swing: -9, idShown: 0, talking: 0, wear: Gear.worn(other ?? p), look: (other ?? p).g.look, act: null, hiding: false });
        else p.phantoms.entities.push({ id, def: 'entity.duller', room: pr.id, x: s.x, z: s.z, yaw: 0, state: 'idle', heat: 0.6, phase: 3 });
      }
    }
  }
  /** Phenomenon 15: past the first room of Level 0, nobody can find anybody. */
  isolated(p: Player) { return !!this.run?.floor.quirks.includes('isolation') && this.run.rooms.has(p.m.room) && p.m.room !== this.run.start; }
  crossed(p: Player, from: string, to: string) {
    this.emit(p, { e: 'transit' }); const run = this.run; if (!run) return;
    this.closeBox(p); p.station = null; run.visited.add(`${p.id}:${to}`); Trail.throughDoor(this, p, from, to);
    if (from === 'hub') { p.inRun = true; if (p.enteredAt < 0) p.enteredAt = run.t; run.anyEntered = true; run.lost.delete(p.name); p.checkpoint = structuredClone(p.g); this.touchInv(p); this.hint(p, 'inside', 'You leave by this same door, and only this one. The compass points back to it. It stays open until you close it at the console at home, or until its light starts to race and it fails by itself.'); }
    if (to === 'hub') { p.inRun = false; p.checkpoint = null; run.extracted.add(p.name); run.visited.delete(`${p.id}:hub`); this.touchInv(p); this.toast(p, run.phase === 'sealing' ? 'Out. Barely.' : 'Back in the warm.', 'good'); this.hint(p, 'home', 'Stash what you found. Develop footage at the Archive, sell what you do not want at the terminal, and keep the generator fuelled.'); this.dirty = true; }
  }
  private tickRun(run: Run, dt: number) {
    run.t += dt; const left = run.total - run.t;
    if (run.phase === 'open' && left <= SEALING_AT) { run.phase = 'sealing'; this.all({ e: 'toast', text: 'The threshold is failing.', tone: 'eerie' }); }
    if (run.phase !== 'sealed' && this.rng.chance(dt / Math.max(0.5, left / 60))) this.sound('threshold_pulse', run.start, 0, -run.rooms.get(run.start)!.d / 2, 0.7);
    if (run.phase !== 'sealed' && left <= 0) {
      run.phase = 'sealed'; const s = run.rooms.get(run.start)!, d = s.doors[0]!; d.to = null; s.rev++; const h = this.hub.doors[0]!; h.to = null; this.hub.rev++;
      this.sound('threshold_seal', run.start, 0, -s.d / 2); this.sound('threshold_seal', 'hub', 0, -this.hub.d / 2);
      const inside = [...this.players.values()].filter(p => run.rooms.has(p.m.room) && p.state !== 'dead');
      if (!inside.length) { this.endRun('The threshold sealed.'); return; }
      for (const p of inside) this.toast(p, run.floor.killEvent.text, 'bad');
      run.blackoutUntil = Infinity;
      for (const e of run.entities) { e.hyper = true; e.stun = 0; }
      const hunters = run.floor.spawns.map(s => s.entity);
      if (hunters.length) for (const p of inside) for (let i = 0; i < 3; i++) { const near = [...(p.field?.map ?? [])].filter(([id, e]) => e.steps === 1 && id !== 'hub').map(([id]) => id); const e = spawn(this, run, this.rng.pick(hunters), near.length ? this.rng.pick(near) : p.m.room); if (e) { e.hyper = true; e.target = p.id; } }
    }
    if (run.phase === 'sealed') { run.sealedFor += dt; for (const p of this.players.values()) if (run.rooms.has(p.m.room) && p.state !== 'dead' && run.sealedFor > 5) { if (run.sealedFor > 24) this.die(p, run.floor.killEvent.text); else this.hurt(p, (3 + run.sealedFor * 0.6) * dt, 'the level itself', true); } }
    // lights
    if (run.floor.quirks.includes('blackouts') && run.t > run.nextBlackout) { run.blackoutUntil = run.t + this.rng.range(35, 80); run.nextBlackout = run.blackoutUntil + this.rng.range(150, 330); for (const p of this.players.values()) if (p.inRun) { this.emit(p, { e: 'sound', key: 'blackout' }); this.toast(p, 'The lights go, all at once, all the way down.', 'eerie'); } }
    run.patches = run.patches.filter(p => p.until > this.time);
    for (const p of run.patches) if (p.kind === 'noise' && this.rng.chance(dt * 2)) hearNoise(this, p.room, p.x, p.z, 26, null);
    if (run.t > run.nextSpawn && !this.peace && this.save.difficulty.aggression > 0) { run.nextSpawn = run.t + this.rng.range(38, 75) / (0.6 + this.save.difficulty.aggression * 0.4); if (run.entities.length < 9) this.director(run); }
    if (run.phase === 'sealed' && run.t > run.nextShift) { run.nextShift = run.t + this.rng.range(3, 6); this.shift(run); run.cover = null; } // rooms hold still while the door is open; once it is gone, nothing holds them
    Jobs.tick(this, run, dt); tickEntities(this, run, dt);
    const inside = this.anyInside();
    if (!inside && run.anyEntered) {
      if (run.phase === 'sealed') { this.endRun('The threshold sealed.'); return; }
    }
  }

  // ---------------------------------------------------------------- views
  snapshot(id: string): Snapshot {
    const p = this.players.get(id)!, run = this.run, m = p.m, hubSide = m.room === 'hub';
    const map = this.roomMap(), vis = reachableWithin(map, m.room, 3);
    const rooms: RoomInst[] = [], drop: string[] = [];
    for (const rid of vis.keys()) { const r = map.get(rid)!; if (p.sent.get(rid) !== r.rev) { p.sent.set(rid, r.rev); rooms.push(structuredClone(r)); } }
    for (const rid of p.sent.keys()) if (!map.has(rid)) { p.sent.delete(rid); drop.push(rid); }
    const iso = this.isolated(p), g = p.g, here = this.roomOf(m.room)!;
    const inside = !!run?.rooms.has(m.room);
    let signal: Snapshot['self']['signal'] = null;
    if (inside && run) {
      signal = Trail.compass(this, p, run);
      if (!signal.strength && run.phase !== 'sealed') this.hint(p, 'nosignal', 'The compass has lost the door. Signal extenders carry it further in. Rope, chalk and glowsticks work without one.');
    }
    const stability = inside && run ? clamp(here.depth * 0.055 + (here.role === 'anomaly' ? 0.35 : 0) + (here.role === 'deep' ? 0.2 : 0) + (run.phase !== 'open' ? 0.3 : 0) - (here.anchored ? 0.4 : 0)) : 0;
    const w = this.weight(p);
    const snap: Snapshot = {
      t: this.time,
      self: {
        id, ack: p.ack, room: m.room, x: m.x, z: m.z, yaw: m.yaw, pitch: m.pitch, vx: m.vx, vz: m.vz, crouch: m.crouch, y: m.y ?? 0, vy: m.vy ?? 0, canJump: this.canJump(p), state: p.state, bleedout: p.bleedout,
        health: g.health, food: g.food, water: g.water, stamina: p.stamina, weight: w, cap: WEIGHT_CAP, speed: this.speed(p), canSprint: this.canSprint(p), sick: g.sick > 0, breath: p.breath,
        corruption: { sanity: clamp((62 - g.sanity) / 62), stability, proximity: clamp(p.prox), health: clamp((45 - g.health) / 45), base: hubSide && this.power.state !== 'ok' ? (this.power.state === 'blackout' ? 0.35 : 0.12) : 0 },
        signal, action: p.action ? { label: p.action.label, start: p.action.start, dur: p.action.dur, ...(p.action.item ? { item: p.action.item } : {}) } : null, cord: p.cord, hands: g.hands, carrying: p.carrying ? { itemId: p.carrying.itemId, condition: p.carrying.condition } : null,
        wear: Gear.worn(p), look: g.look, filter: Gear.filterLeft(p), badAir: p.bad > 0, light: p.light, camera: p.camera, recording: p.recording?.total ?? 0, frame: p.frame, open: p.open, station: p.station, ...(p.station === 'selector' ? { route: Route.view(this) } : {}), hiding: !!p.hiding, ...Emotes.view(p), isHost: p.isHost,
      },
      players: [...[...this.players.values()].filter(o => o !== p && !(iso || this.isolated(o) && !hubSide)).map(o => ({
        id: o.id, name: o.name, hue: o.hue, room: o.m.room, x: o.m.x, z: o.m.z, yaw: o.m.yaw, pitch: o.m.pitch, crouch: o.m.crouch || !!o.hiding, ...((o.m.y ?? 0) > 0.01 ? { y: o.m.y! } : {}), state: o.state, hands: o.action?.item ?? o.g.hands?.itemId ?? null, light: o.light,
        radio: this.hasRadio(o) && this.hasRadio(p) && this.covered(o) && this.covered(p) && run?.floor.radio !== 'blocked', camera: o.camera, carrying: o.carrying?.itemId ?? null, ...(o.cord ? { cord: o.cord.uid } : {}), carryHelper: !!o.helping, moving: o.moving, swing: o.swing, idShown: o.idShown, talking: o.talking, wear: Gear.worn(o), look: o.g.look, act: o.recording ? 'film' : o.action?.kind ?? null, ...(o.action?.item ? { using: o.action.item } : {}), hiding: !!o.hiding, ...(o.hiding ? { spot: o.hiding } : {}), ...Emotes.view(o),
      })), ...p.phantoms.players],
      entities: [...[...(run?.entities ?? []), ...this.breach].filter(e => vis.has(e.room)).map(e => ({ id: e.id, def: e.def.id, room: e.room, x: e.x, z: e.z, yaw: e.yaw, state: e.state, heat: e.heat, phase: e.phase, ...(e.disguise ? { disguise: e.disguise } : {}) })), ...p.phantoms.entities],
      ground: [
        ...[...this.hubGround, ...(run?.ground ?? [])].filter(o => vis.has(o.room)).map(o => ({ id: o.id, room: o.room, x: o.x, z: o.z, itemId: o.item.itemId, count: o.item.count, ...(o.held && (o.heldUntil ?? 0) > this.time ? { held: o.held } : {}) })),
        ...[...(run?.boxes.values() ?? [])].filter(b => b.cache && vis.has(b.room)).map(b => ({ id: b.id, room: b.room, x: b.x, z: b.z, itemId: 'item.pack.backpack_school', count: 1, cache: b.cache! })), ...p.phantoms.ground],
      patches: (run?.patches ?? []).filter(q => vis.has(q.room)).map(({ owner: _o, ...q }) => ({ ...q, until: Number.isFinite(q.until) ? q.until : 1e12 })),
      run: run ? { floorId: run.floor.id, blind: run.blind && !run.anyEntered, phase: run.phase, t: run.t, total: run.total, blackout: run.blackoutUntil > run.t || (!!run.hazard?.on && run.hazard.def.look === 'dark'), jobs: run.jobs.filter(j => j.known && !j.done).map(j => ({ id: j.def.id, title: j.def.title, done: j.total - j.left.length, total: j.total })), hazard: run.hazard ? { id: run.hazard.def.id, on: run.hazard.on, look: run.hazard.def.look ?? null } : null, inside: [...this.players.values()].filter(o => run.rooms.has(o.m.room) && o.state !== 'dead').map(o => o.id) } : null,
      events: p.events,
    };
    p.events = [];
    if (rooms.length) snap.rooms = rooms; if (drop.length) snap.dropRooms = drop;
    const openRev = p.open?.startsWith('c:') ? this.baseRev : 0;
    if (p.sentInv !== p.invRev * 1e6 + openRev) {
      p.sentInv = p.invRev * 1e6 + openRev; const oc = p.open ? this.container(p, p.open) : null;
      snap.inv = structuredClone({ rev: p.sentInv, pockets: g.pockets, rig: g.rig, backpack: g.backpack, secure: g.secure, rigItem: g.rigItem, packItem: g.packItem, hotbar: g.hotbar, wear: g.wear, openContainer: oc ? { ref: p.open!, title: p.open!.startsWith('loot:') ? this.run?.boxes.get(p.open!.slice(5))?.title ?? '' : Hub.containerTitle(this, p.open!.slice(2)), c: oc } : null });
    }
    if (p.sentBase !== this.baseRev && (hubSide || p.sentBase < 0 || this.time % 5 < 0.1)) { const first = p.sentBase < 0; p.sentBase = this.baseRev; const b = snap.base = Hub.view(this); if (!first && p.sentCat === this.catRev) delete (b as Partial<typeof b>).catalog; p.sentCat = this.catRev; }
    return snap;
  }
}
export function reachableWithin(rooms: Rooms, from: string, max: number): Map<string, number> {
  const out = new Map([[from, 0]]), q = [from];
  for (let i = 0; i < q.length; i++) { const s = out.get(q[i]!)!; if (s >= max) continue; for (const d of rooms.get(q[i]!)?.doors ?? []) if (doorPassable(d) && rooms.has(d.to!.room) && !out.has(d.to!.room)) { out.set(d.to!.room, s + 1); q.push(d.to!.room); } }
  return out;
}
