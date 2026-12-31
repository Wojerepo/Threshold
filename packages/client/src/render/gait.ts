/**
 * How creatures carry themselves. Clips give the character of a movement; everything that has to agree with the ground is worked out here.
 *  - Clips are resampled once and blended by hand, legs apart from the rest, so nothing a frame adds is ever left on for the next.
 *  - Every clip is measured: when each foot is down, how fast it passes under the body, and where it rests. Step rate and step length
 *    are then fitted to how fast the thing is really moving, and a planted foot is held to its spot on the floor by two-bone solving.
 *  - Turning, leaning, looking, flinching and winding up are springs on top. All of it runs on time, not on frames.
 * No materials and no scene in here, so it can be checked without a browser.
 */
import * as THREE from 'three';
import { clamp, wrapAngle, type EntityView } from '@threshold/shared';
import { RUN_BONES, RUN_CLIPS, type RunClip } from './runclip.ts';

type Q4 = Float32Array;
/** One clip at even steps: rotations for every joint, positions for the few that move. */
export interface Reel { name: string; dur: number; n: number; loop: boolean; rot: Q4; pos: Map<number, Float32Array>; hit: number; /** joints it says nothing about */ has: Uint8Array }
/** When a foot is down in a clip, as fractions of the cycle, how fast it goes by and where its middle is. */
export interface Tread { from: number; len: number; speed: number; x: number; z: number; low: number }
export interface Pace { reel: Reel; /** speed over the ground this clip was made for */ v: number; duty: number; feet: (Tread | null)[]; /** where in the clip the first foot comes down */ lead: number; ok: boolean }
export interface Leg { a: number; b: number; c: number; low: number }
export type Family = 'biped' | 'hound' | 'legs' | 'clump' | 'moth' | 'swimmer' | 'other';
export interface Body { names: string[]; index: Map<string, number>; parent: Int16Array; restPos: Float32Array; restRot: Q4; reels: Map<string, Reel>; legs: Leg[]; family: Family; /** hip height */ hip: number; paces: Map<string, Pace>; lower: Uint8Array; /** which way the falling clip falls, in the body's own frame */ fall: number }
export interface ClipMeta { loop?: boolean; speed?: number; hit?: number }

const RATE = 30, LOWER = /^(root|hips|thigh|shin|foot|toe|tail)|^l\d+[abc]$/;
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), ax = new THREE.Vector3(), ax2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), q4 = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), na = new THREE.Quaternion(), nb = new THREE.Quaternion(), qi = new THREE.Quaternion(), e1 = new THREE.Euler();
export const bonesOf = (root: THREE.Object3D): THREE.Object3D[] => { const o: THREE.Object3D[] = []; root.traverse(b => { if ((b as THREE.Bone).isBone) o.push(b); }); return o; };

function reelOf(c: THREE.AnimationClip, index: Map<string, number>, restRot: Q4, meta: ClipMeta | undefined): Reel {
  const n = Math.max(2, Math.round(c.duration * RATE) + 1), N = index.size, rot = new Float32Array(n * N * 4), pos = new Map<number, Float32Array>(), has = new Uint8Array(N);
  for (let i = 0; i < n; i++) rot.set(restRot, i * N * 4);
  for (const t of c.tracks) {
    const [bone, prop] = [t.name.slice(0, t.name.lastIndexOf('.')), t.name.slice(t.name.lastIndexOf('.') + 1)], b = index.get(bone.replace(/_\d+$/, '')) ?? index.get(bone); if (b === undefined) continue; const it = (t as unknown as { createInterpolant(): { evaluate(t: number): ArrayLike<number> } }).createInterpolant();
    if (prop === 'quaternion') { has[b] = 1; for (let i = 0; i < n; i++) { const q = it.evaluate((i / (n - 1)) * c.duration * 0.99999); for (let k = 0; k < 4; k++) rot[(i * N + b) * 4 + k] = q[k]!; } }
    else if (prop === 'position') { const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = it.evaluate((i / (n - 1)) * c.duration * 0.99999); for (let k = 0; k < 3; k++) p[i * 3 + k] = q[k]!; } pos.set(b, p); }
  }
  return { name: c.name, dur: c.duration, n, loop: meta?.loop !== false, rot, pos, hit: meta?.hit ?? c.duration * 0.45, has };
}
/** A run lent to bodies that were only ever given a shuffle. Every humanoid shares one rest pose, so only the hips need sizing. */
function lend(name: string, r: RunClip, index: Map<string, number>, base: Reel, hip: number): Reel {
  const N = index.size, n = r.n + 1, rot = new Float32Array(n * N * 4), at = RUN_BONES.map(b => index.get(b) ?? -1), pos = new Map<number, Float32Array>(), p = new Float32Array(n * 3), root = index.get('root') ?? 0, k = hip / r.hip;
  for (let i = 0; i < n; i++) { const j = i % r.n, s = Math.min(base.n - 1, Math.round((i / (n - 1)) * (base.n - 1))); rot.set(base.rot.subarray(s * N * 4, (s + 1) * N * 4), i * N * 4); at.forEach((b, q) => { if (b >= 0) for (let c = 0; c < 4; c++) rot[(i * N + b) * 4 + c] = r.rot[(j * at.length + q) * 4 + c]! / 1000; }); for (let c = 0; c < 3; c++) p[i * 3 + c] = (r.root[j * 3 + c]! / 1000) * k; }
  pos.set(root, p); return { name, dur: r.dur * Math.sqrt(k), n, loop: true, rot, pos, hit: 0, has: new Uint8Array(N).fill(1) };
}

const forward = (b: Body, pose: Q4, pos: Float32Array, wp: Float32Array, wr: Q4) => { // model-space joint positions, no scene needed
  for (let i = 0; i < b.names.length; i++) {
    const p = b.parent[i]!; q1.fromArray(pose, i * 4); v1.fromArray(pos, i * 3); if (p >= 0) { q2.fromArray(wr, p * 4); v1.applyQuaternion(q2).add(v2.fromArray(wp, p * 3)); q1.premultiply(q2); } v1.toArray(wp, i * 3); q1.toArray(wr, i * 4);
  }
};
function measure(b: Body, r: Reel, made: number | undefined): Pace {
  const N = b.names.length, pos = b.restPos.slice(), wp = new Float32Array(N * 3), wr = new Float32Array(N * 4), S = 48, path = b.legs.map(() => new Float32Array(S * 3)), pose = new Float32Array(N * 4);
  for (let s = 0; s < S; s++) { const f = (s / S) * (r.n - 1), i = Math.floor(f), u = f - i; for (let k = 0; k < N; k++) { const a = (i * N + k) * 4, c = (Math.min(r.n - 1, i + 1) * N + k) * 4; q1.fromArray(r.rot, a).slerp(q2.fromArray(r.rot, c), u).toArray(pose, k * 4); } for (const [k, p] of r.pos) for (let c = 0; c < 3; c++) pos[k * 3 + c] = p[i * 3 + c]! * (1 - u) + p[Math.min(r.n - 1, i + 1) * 3 + c]! * u; forward(b, pose, pos, wp, wr); b.legs.forEach((l, q) => { for (let c = 0; c < 3; c++) path[q]![s * 3 + c] = wp[l.c * 3 + c]!; }); }
  const h = r.dur / S, feet = path.map((p, q): Tread | null => {
    let low = 9; for (let s = 0; s < S; s++) low = Math.min(low, p[s * 3 + 1]!); const vz = (s: number) => (p[((s + 1) % S) * 3 + 2]! - p[(s % S) * 3 + 2]!) / h, tol = b.hip * (b.legs.length > 4 ? 0.09 : 0.06), down = (s: number) => p[(s % S) * 3 + 1]! < Math.max(low, b.legs[q]!.low - tol) + tol && vz(s) < -0.02;
    let best = 0, from = 0; for (let s = 0; s < S; s++) if (down(s) && !down(s + S - 1)) { let n = 0; while (n < S && down(s + n)) n++; if (n > best) { best = n; from = s; } } if (best < 3) return null;
    let x = 0, z = 0; for (let k = 0; k < best; k++) { x += p[((from + k) % S) * 3]! / best; z += p[((from + k) % S) * 3 + 2]! / best; } return { from: from / S, len: best / S, speed: -(p[((from + best) % S) * 3 + 2]! - p[from * 3 + 2]!) / (best * h), x, z, low };
  });
  const good = feet.filter((f): f is Tread => !!f), v = good.length ? good.reduce((a, f) => a + f.speed * f.len, 0) / good.reduce((a, f) => a + f.len, 0) : made ?? 1;
  return { reel: r, v: Math.max(0.15, v), duty: good.length ? Math.max(...good.map(f => f.len)) : 0.6, feet, lead: feet[0]?.from ?? 0, ok: good.length === feet.length && good.length > 0 && good.every(f => f.speed > v * 0.45) };
}

/** Everything about one model that does not change: measured once, shared by all that wear it. */
export function bodyOf(scene: THREE.Object3D, clips: THREE.AnimationClip[], meta: Record<string, ClipMeta> = {}): Body {
  const bs = bonesOf(scene), names = bs.map(b => b.name), index = new Map(names.map((n, i) => [n, i])), parent = Int16Array.from(bs, b => bs.indexOf(b.parent!)), restPos = new Float32Array(bs.length * 3), restRot = new Float32Array(bs.length * 4); bs.forEach((b, i) => { b.position.toArray(restPos, i * 3); b.quaternion.toArray(restRot, i * 4); });
  const I = (n: string) => index.get(n)!, has = (n: string) => index.has(n), hound = has('thigh_l') && restPos[I('neck') * 3 + 2]! > restPos[I('neck') * 3 + 1]! * 0.4, family: Family = has('thigh_l') ? (hound ? 'hound' : 'biped') : has('l9c') ? 'clump' : has('wf1_l') ? 'moth' : has('lure0') ? 'swimmer' : has('l0c') ? 'legs' : 'other';
  const b: Body = { names, index, parent, restPos, restRot, reels: new Map(), legs: [], family, hip: 1, paces: new Map(), lower: Uint8Array.from(names, n => (LOWER.test(n) ? 1 : 0)), fall: 0 };
  for (const c of clips) b.reels.set(c.name, reelOf(c, index, restRot, meta[c.name]));
  const wp = new Float32Array(names.length * 3), wr = new Float32Array(names.length * 4); forward(b, restRot, restPos, wp, wr); const top = family === 'legs' || family === 'clump' ? I('l0a') : I('hips') ?? 0; b.hip = Math.max(0.2, wp[top * 3 + 1]!);
  if (family === 'hound') { for (const s of ['l', 'r']) b.lower[I(`upperarm_${s}`)] = b.lower[I(`forearm_${s}`)] = b.lower[I(`hand_${s}`)] = b.lower[I(`shoulder_${s}`)] = 1; }
  const leg = (x: string, y: string, z: string) => { if (has(z)) b.legs.push({ a: I(x), b: I(y), c: I(z), low: wp[I(z) * 3 + 1]! }); };
  if (family === 'biped' || family === 'hound') for (const s of ['l', 'r']) leg(`thigh_${s}`, `shin_${s}`, `foot_${s}`); if (family === 'hound') for (const s of ['l', 'r']) leg(`upperarm_${s}`, `forearm_${s}`, `hand_${s}`); if (family === 'legs' || family === 'clump') for (let i = 0; has(`l${i}c`); i++) leg(`l${i}a`, `l${i}b`, `l${i}c`);
  if (family === 'clump') { const m = b.reels.get('move'); if (m) { const p = measure(b, m, 1); b.legs = b.legs.filter((_, i) => p.feet[i]); } } // some of its arms only ever wave
  if (b.legs.length) { const add = (n: string, r: Reel | undefined) => { if (r) b.paces.set(n, measure(b, r, meta[n]?.speed)); }; add('move', b.reels.get('move')); add('hunt', b.reels.get('hunt')); const h = b.paces.get('hunt'); if (family === 'biped' && h) { const lent = (n: string, k: number, base: Reel) => { const r = lend(n, RUN_CLIPS[k]!, index, base, b.hip); b.reels.set(n, r); add(n, r); }, m = b.paces.get('move'); if (!h.ok || h.v < 2.5) lent('run', b.hip > 1.02 && b.hip < 1.2 ? 1 : 0, h.reel); if (m && m.v < 0.85) lent('walk', 2, m.reel); if (!h.ok) b.paces.delete('hunt'); }
    if (family !== 'biped' && family !== 'hound') b.legs.forEach((l, i) => { for (const p of b.paces.values()) l.low = Math.min(l.low, p.feet[i]?.low ?? 9); }); }
  const d = b.reels.get('die'); if (d) { const N = names.length, pos = restPos.slice(), pose = d.rot.slice((d.n - 1) * N * 4, d.n * N * 4); for (const [k, p] of d.pos) pos.set(p.subarray((d.n - 1) * 3, d.n * 3), k * 3); forward(b, pose, pos, wp, wr); const hd = index.get('head'); if (hd !== undefined && Math.hypot(wp[hd * 3]!, wp[hd * 3 + 2]!) > 0.3) b.fall = Math.atan2(wp[hd * 3]!, wp[hd * 3 + 2]!); }
  return b;
}

// ------------------------------------------------------------------------------------------------ manner
/** What sets one apart from another in the same skin. All small numbers. */
export interface Manner { /** how quickly it comes round, per second */ turn: number; /** arms and back held still while the legs go */ stiff: number; /** rolls from foot to foot */ sway: number; /** pitched into its stride */ lean: number; /** head tilts, as if listening: how often a minute */ tick: number; /** how far behind the eyes the head comes */ heavy: number; /** head carried to one side */ cock: number; bounce: number; /** pace of the legs, 1 = as made */ quick: number }
const PLAIN: Manner = { turn: 9, stiff: 0, sway: 0, lean: 0, tick: 5, heavy: 1, cock: 0, bounce: 0, quick: 1 };
const MANNERS: Record<string, Partial<Manner>> = {
  smiler: { lean: 0.05, tick: 3 }, duller: { stiff: 0.6, tick: 1, turn: 5, heavy: 1.8 }, faceling: { cock: 0.08, tick: 7 }, faceling_hostile: { lean: 0.05, tick: 9 }, skin_stealer: { cock: 0.12, tick: 10, heavy: 1.6 }, partygoer: { sway: 0.07, bounce: 0.03, tick: 6 }, mangled: { sway: 0.06, heavy: 1.3, turn: 7 }, stalker: { tick: 3, heavy: 0.7 }, observer: { turn: 5, tick: 1, heavy: 2 },
  hound: { turn: 10 }, black_shuck: { turn: 7, quick: 0.88, heavy: 1.4 }, toy_hound: { turn: 14, quick: 1.2, bounce: 0.03 }, mouse: { turn: 12, quick: 1.12, tick: 14 }, troglosidae: { turn: 8 }, moon_mite: { turn: 11 }, clump: { turn: 5 }, neighborhood_watch: { turn: 4 }, effulgentine: { turn: 3 }, memory_lurker: { turn: 7 }, the_thing_on_level_7: { turn: 2.6 }, collagen_leviathan: { turn: 3.4 }, biting_balloon: { turn: 6 },
  blue_knight: { stiff: 0.5, turn: 5, tick: 0.5 }, trenchcleaner: { sway: 0.05, heavy: 1.6, turn: 5, quick: 0.9 }, ghoul: { sway: 0.08, cock: 0.16, turn: 6 }, animation: { bounce: 0.05, sway: 0.1, tick: 12, quick: 1.1 }, doll: { stiff: 0.8, cock: 0.2, tick: 11 }, guest_of_honour: { sway: 0.09, turn: 5, heavy: 1.5, quick: 0.85 }, show_host: { sway: 0.05, bounce: 0.03, tick: 8, cock: -0.08 }, attendant: { stiff: 0.45, tick: 1.5 }, shop_assistant: { stiff: 0.25, tick: 9, cock: -0.1 }, other_gnome: { bounce: 0.04, turn: 13, quick: 1.15 },
  paradise_guest: { sway: 0.05, cock: 0.05, heavy: 1.7 }, door_clicker: { tick: 22, heavy: 0.6 }, skeleton_queen: { stiff: 0.3, turn: 5, tick: 2, heavy: 1.5 }, pawn: { stiff: 0.9, turn: 6, tick: 0.5, heavy: 0.8 }, tall_tenant: { turn: 4.5, heavy: 1.8, quick: 0.9, cock: 0.14 }, outline: { stiff: 0.2, tick: 4 }, usher: { stiff: 0.4, lean: 0.03, tick: 2 }, roof_runner: { lean: 0.08, tick: 3 },
};
export const mannerOf = (def: string): Manner => ({ ...PLAIN, ...MANNERS[def.replace(/^entity\./, '')] });

// ------------------------------------------------------------------------------------------------ one of them
interface Hold { down: boolean; x: number; y: number; z: number; /** left over from the last step, faded out through the swing */ ox: number; oy: number; oz: number; /** stepping round on the spot: 0..1, or -1 */ step: number; sx: number; sz: number; age: number; far: number }
interface Layer { up: number; low: number; tu: number; tl: number; t: number }
/** A weight on a spring. */
export class Spring { x = 0; v = 0; constructor(public w: number, public z: number) {} to(target: number, dt: number) { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (this.w * this.w * (target - this.x) - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } }
type Step = 'move' | 'walk' | 'hunt' | 'run'; const STEPS: Step[] = ['move', 'walk', 'hunt', 'run'];
const noise = (t: number, s: number) => Math.sin(t * 0.37 + s) * 0.5 + Math.sin(t * 0.83 + s * 1.7) * 0.32 + Math.sin(t * 1.71 + s * 2.9) * 0.18;
const smooth = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };

export interface Told {
  e: Pick<EntityView, 'state' | 'x' | 'z' | 'yaw' | 'room' | 'phase'>; t: number; dt: number; scale: number; y: number;
  /** whoever it is after, in its own room's coordinates; h = how high their eyes are */ prey: { x: number; z: number; h: number } | null;
  /** from the rules: how far it reaches and how long between blows */ reach: number; every: number; calm: boolean;
}
export class Mover {
  pose: Q4; pos: Float32Array; bones: THREE.Object3D[]; manner: Manner; v = 0; yaw = 0; phase = Math.random(); private spin = 0; private vx = 0; private vz = 0; private px = NaN; private pz = NaN; private room = ''; private go = 0; private gear: Step = 'move'; private acc = new Spring(9, 0.8); private bank = new Spring(8, 0.6);
  private w: Record<Step, number> = { move: 1, walk: 0, hunt: 0, run: 0 }; private layers = new Map<string, Layer>(); private holds: Hold[]; private state = ''; private since = 0; private first = true;
  private act = ''; private actT = 0; private actDue = 0; private struckAt = -9; private triedAt = -9; private hitDone = false; private lastD = 9; private closing = 0; private wound = 0;
  private lookY = new Spring(9, 0.9); private lookP = new Spring(9, 0.9); private tilt = new Spring(16, 0.7); private tickAt = 0; private tickTo = 0;
  private fp = new Spring(13, 0.42); private fr = new Spring(13, 0.42); private fy = new Spring(12, 0.5); private sx = new Spring(11, 0.7); private sz = new Spring(11, 0.7); private sag = new Spring(12, 0.5); private hips = new Spring(14, 0.9);
  private fallYaw = 0; private blowA = NaN; private blowAt = -9; private tail = new Float32Array(6);
  /** Seconds since it last changed its mind, or died. */ get sinceState() { return this.since; }
  /** How far any planted foot slid this frame, in metres a second. Read by the tests. */ slip = 0; planted = 0;
  constructor(public inner: THREE.Object3D, public body: Body, def: string) {
    this.bones = bonesOf(inner); this.pose = new Float32Array(this.bones.length * 4); this.pos = new Float32Array(this.bones.length * 3); this.manner = mannerOf(def); this.holds = body.legs.map(() => ({ down: false, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, step: -1, sx: 0, sz: 0, age: 0, far: 9 }));
  }
  /** It was out of sight for a while: take it as it is, without playing through what was missed. */
  snap() { this.first = true; this.px = NaN; if (this.state === 'dead') this.since = 99; }
  private want(n: string, up: number, low = up) { let l = this.layers.get(n); if (!l) { if (!this.body.reels.has(n)) return; this.layers.set(n, (l = { up: 0, low: 0, tu: 0, tl: 0, t: 0 })); } l.tu += up; l.tl += low; }
  /** Something landed on it. dx, dz point the way the blow was travelling. */
  hit(dx: number, dz: number, power: number, t: number, kill: boolean) {
    const a = this.yaw + Math.PI, s = Math.sin(a), c = Math.cos(a), fw = dx * s + dz * c, sd = dx * c - dz * s, k = 0.5 + power; if (dx || dz) { this.blowA = Math.atan2(dx, dz); this.blowAt = t; }
    this.fp.v += (fw || -0.25) * 5.5 * k; this.fr.v -= sd * 5.5 * k; this.fy.v += (sd > 0 ? 1 : -1) * 3 * k; this.sx.v += dx * 1.5 * k; this.sz.v += dz * 1.5 * k; this.sag.v -= 0.9 * k; if (kill) this.act = '';
    if (this.act && this.actT < this.actDue) { this.act = ''; this.triedAt = t; } // knocked out of its swing: the rules put it off as well
  }
  /** The rules say it has just landed a blow. */
  strike(t: number) { this.struckAt = t; if (this.act && Math.abs(this.actT - this.actDue) < 0.3) return; const r = this.body.reels.get('attack'); if (!r) { this.fp.v += 3; return; } this.act = 'attack'; this.actDue = r.hit; this.actT = r.hit - 0.07; this.hitDone = true; }
  /** Wind up so that the blow, when the rules land it, is the end of a movement and not the start of one. */
  private threaten(o: Told) {
    if (o.e.state !== 'hunting' || !o.prey) { this.closing = 0; this.lastD = 99; return; } const d = Math.hypot(o.prey.x - o.e.x, o.prey.z - o.e.z); if (this.lastD < 50 && o.dt > 0) this.closing += (clamp((this.lastD - d) / o.dt, -8, 8) - this.closing) * (1 - Math.exp(-o.dt * 9)); this.lastD = d;
    if (this.act) return; const reach = o.reach + 0.3, r = this.body.reels.get('attack'); if (!r) return; const far = d > 1.6 * o.scale && this.body.reels.has('reach') ? this.body.reels.get('reach')! : r;
    const ready = this.struckAt + o.every - o.t, near = d <= reach ? 0 : this.closing > 0.3 ? (d - reach) / this.closing : 9, due = Math.max(ready, near); if (due > r.hit || (this.triedAt > this.struckAt && this.v < 0.5 && o.t - this.triedAt < 3) || o.t - this.triedAt < 0.5) return;
    const use = due > 0.6 ? far : r; this.act = use.name; this.actDue = use.hit; this.actT = clamp(use.hit - Math.max(due, 0.16), 0, use.hit); this.hitDone = false;
  }

  update(o: Told) {
    const { e, t, dt } = o, B = this.body, M = this.manner, N = this.bones.length, sc = o.scale, dead = e.state === 'dead', stun = e.state === 'stunned', leg = B.hip * sc;
    // ---- where it is and where it is heading
    if (e.room !== this.room || Number.isNaN(this.px) || Math.hypot(e.x - this.px, e.z - this.pz) > 2.5) { this.room = e.room; this.px = e.x; this.pz = e.z; if (this.first) { this.yaw = e.yaw; this.vx = this.vz = 0; } else { const turned = wrapAngle(e.yaw - this.yaw), c = Math.cos(turned), s = Math.sin(turned), x = this.vx; this.vx = x * c + this.vz * s; this.vz = this.vz * c - x * s; this.yaw = e.yaw; } for (const h of this.holds) { h.down = false; h.ox = h.oy = h.oz = 0; h.step = -1; h.far = 9; } }
    if (dt > 0) { const k = 1 - Math.exp(-dt * 11); this.vx += ((e.x - this.px) / dt - this.vx) * k; this.vz += ((e.z - this.pz) / dt - this.vz) * k; } this.px = e.x; this.pz = e.z; const was = this.v; this.v = Math.hypot(this.vx, this.vz); if (this.v > 12) this.v = this.vx = this.vz = 0;
    if (!dead) { const w = M.turn, err = wrapAngle(e.yaw - this.yaw), n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { this.spin += (w * w * wrapAngle(e.yaw - this.yaw) - 1.9 * w * this.spin) * h; this.spin = clamp(this.spin, -9, 9); this.yaw += this.spin * h; } this.yaw = wrapAngle(this.yaw); void err; } else this.spin *= Math.exp(-dt * 8);
    const a0 = this.yaw + Math.PI, fx = Math.sin(a0), fz = Math.cos(a0), vf = this.vx * fx + this.vz * fz, vs = this.vx * fz - this.vz * fx, s0 = this.v / sc, back = vf < -0.35 * this.v;
    if (e.state !== this.state) { if (dead) { const l = this.layers.get('die'); if (l) l.t = 0; this.act = ''; const dir = t - this.blowAt < 1.2 ? this.blowA : NaN; this.fallYaw = Number.isNaN(dir) ? 0 : clamp(wrapAngle(dir - (a0 + B.fall)), -1.25, 1.25); this.since = this.first ? 99 : 0; } else { this.since = 0; if (stun) { this.fp.v -= 2.4; this.sag.v -= 1; this.act = ''; } if (e.state === 'hunting' && this.state !== 'stunned') { this.sag.v -= 0.55; this.fp.v -= 1; } if (e.state === 'alerted') this.fp.v -= 0.7; } this.state = e.state; } this.since += dt;
    if (!dead && !stun) this.threaten(o); if (this.act && !dead) { this.actT += dt; if (!this.hitDone && this.actT >= this.actDue) { this.hitDone = true; this.triedAt = t; } if (this.actT >= B.reels.get(this.act)!.dur - 0.12) this.act = ''; }
    // ---- which steps, how quick and how long
    const paces = B.paces, mv = paces.get('move'), hu = paces.get('hunt'), ru = paces.get('run'), wa = paces.get('walk'), chase = e.state === 'hunting' || e.state === 'lost', top = (p: Pace) => (B.hip * 1.55) / (p.reel.dur * p.duty), is = (n: Step) => (this.gear === n ? 0.9 : 1); let G: Step = 'move'; // one way of going at a time: half a walk and half a run has no feet to stand on
    if (mv) {
      const fast = s0 > (wa || ru ? 1.95 * B.hip : Math.max(mv.v * 1.6, (hu?.v ?? 9) * 0.45)) * (this.gear === 'run' || this.gear === 'hunt' ? 0.88 : 1);
      if (ru && (chase || fast) && s0 > (hu ? Math.min(top(hu) * 0.8, hu.v * 1.8) : 1.5 * B.hip) * is('run')) G = 'run'; else if (hu && (fast || (chase && s0 > mv.v * 0.85 * is('hunt')))) G = 'hunt'; else if (wa && s0 > mv.v * 1.6 * is('walk')) G = 'walk';
    } if (s0 > 0.15 || this.gear === 'move') this.gear = G; const tm = +(this.gear === 'move'), th = +(this.gear === 'hunt'), tr = +(this.gear === 'run'), tw = +(this.gear === 'walk');
    { const k = 1 - Math.exp(-dt * 7), W = this.w; W.move += (tm - W.move) * k; W.hunt += (th - W.hunt) * k; W.run += (tr - W.run) * k; W.walk += (tw - W.walk) * k; const s = W.move + W.walk + W.hunt + W.run; for (const n of STEPS) W[n] /= s; } const W = this.w;
    const goes = dead || stun ? 0 : smooth((s0 - 0.12) / Math.max(0.2, (mv?.v ?? 1) * 0.45)); this.go += (goes - this.go) * (1 - Math.exp(-dt * (goes > this.go ? 13 : 9))); const go = this.go; let freq = 0, made = 0;
    for (const n of STEPS) { const p = paces.get(n); if (!p || W[n] < 0.001) continue; const r = clamp(Math.pow(Math.max(s0, 0.05) / p.v, 0.55) * M.quick, 0.6, 1.75); freq += (W[n] * r) / p.reel.dur; made += W[n] * p.v * r; } if (!mv) freq = 0.8;
    if (!dead && !stun) this.phase = (((this.phase + dt * freq * (back ? -1 : 1)) % 1) + 1) % 1; const reachK = made > 0 ? s0 / made : 1, main = W.run > 0.5 ? ru : W.hunt > 0.5 ? hu : wa && W.walk > W.move ? wa : mv;
    // ---- clips
    for (const l of this.layers.values()) l.tu = l.tl = 0; const stare = e.state === 'hunting' && this.v < 0.25 && B.reels.has('stare'), watch = e.state === 'alerted' && B.reels.has('look'), rest = stare ? 'stare' : watch ? 'look' : e.state === 'alerted' && B.reels.has('turn') && this.since < B.reels.get('turn')!.dur ? 'turn' : e.state === 'idle' && B.reels.has('away') ? 'away' : B.family === 'moth' && B.reels.has('hover') && e.state !== 'idle' ? 'hover' : 'idle', A = this.act, up = 1 - M.stiff;
    if (dead) this.want(B.reels.has('die') ? 'die' : 'stunned', 1); else if (stun) this.want('stunned', 1);
    else {
      const g = B.legs.length ? go : smooth(s0 / 0.8), hunting = B.legs.length ? 0 : e.state === 'hunting' ? 1 : 0; const over = A ? smooth(this.actT / 0.1) : 0; if (A) this.want(A, over * 1.6, over * (1 - g) * 1.6); this.want(rest, (1 - g * up) * (1 - over), (1 - g) * (1 - over));
      if (B.legs.length) { this.want('move', g * up * (1 - over) * W.move, g * W.move); if (wa) this.want('walk', g * up * (1 - over) * W.walk, g * W.walk); const h = (W.hunt + W.run) * g; if (hu) this.want('hunt', h * up * (1 - over) * (ru ? W.hunt / (W.hunt + W.run + 1e-5) : 1), g * W.hunt); if (ru) this.want('run', g * up * (1 - over) * W.run, g * W.run); } else { this.want('move', g * (1 - hunting) * (1 - over)); this.want('hunt', Math.max(g, 0.5) * hunting * (1 - over)); }
    }
    this.pose.fill(0); this.pos.fill(0); let su = 0, sl = 0; const quick = 1 - Math.exp(-dt * (dead ? 16 : stun ? 14 : 10)); for (const l of this.layers.values()) { if (this.first) { l.up = l.tu; l.low = l.tl; } l.up += (l.tu - l.up) * quick; l.low += (l.tl - l.low) * quick; if (l.up < 0.003) l.up = 0; if (l.low < 0.003) l.low = 0; su += l.up; sl += l.low; }
    for (const [n, l] of this.layers) { if (!l.up && !l.low) { if (!l.tu) l.t = 0; continue; } const r = B.reels.get(n)!, p = paces.get(n); if (p && B.legs.length) l.t = ((this.phase + p.lead) % 1) * r.dur; else if (n === A) l.t = this.actT; else if (n === 'die') l.t = Math.min(this.since, r.dur - 0.001); else if (n === 'run') l.t = this.phase * r.dur; else { l.t += dt * (B.family === 'moth' ? 1 : n === 'idle' ? 0.9 + 0.2 * Math.sin(e.phase) : 1); if (r.loop) l.t %= r.dur; else l.t = Math.min(l.t, r.dur - 0.001); } this.mix(r, l.t, su > 0 ? l.up / su : 0, sl > 0 ? l.low / sl : 0); }
    for (let i = 0; i < N; i++) { const b = this.bones[i]!, k = i * 4, l = Math.hypot(this.pose[k]!, this.pose[k + 1]!, this.pose[k + 2]!, this.pose[k + 3]!); if (l > 1e-4) b.quaternion.set(this.pose[k]! / l, this.pose[k + 1]! / l, this.pose[k + 2]! / l, this.pose[k + 3]! / l); else b.quaternion.fromArray(B.restRot, k); b.position.fromArray(this.pos, i * 3); }
    // ---- weight, attention, pain
    const still = dead ? 0 : 1, turnK = clamp(this.v / 3), acc = this.acc.to(clamp((this.v - was) / Math.max(dt, 1e-3), -8, 8) * 0.022, dt), roll = this.bank.to(clamp(this.spin * (0.02 + 0.045 * turnK), -0.28, 0.28), dt); this.look(o, stun, dead); const T = still * (1 - (stun ? 0.7 : 0)), ly = this.lookY.x * T, lp = this.lookP.x * T, tl = (this.tilt.x + M.cock) * T, bre = o.calm ? 0.5 : 1;
    const fp = this.fp.to(0, dt), fr = this.fr.to(0, dt), fy = this.fy.to(0, dt), sag = this.sag.to(0, dt), D = dead ? Math.max(0, 1 - this.since * 2.5) : 1, foot2 = this.phase * Math.PI * 2, step = Math.sin(foot2), swing = A ? clamp(this.actT / this.actDue) : 0, late = A ? clamp((this.actT - this.actDue) / 0.25) : 0, push = A ? (swing < 1 ? -0.1 * smooth(swing * 1.5) + 0.34 * Math.pow(swing, 6) : 0.24 * (1 - smooth(late))) : 0;
    const f = B.family; if (f === 'biped') { this.add('hips', 0, 0, roll * 0.4 + step * M.sway * go); this.add('spine', acc + M.lean * go + fp * 0.35 * D + push * 0.5, this.spin * 0.03 * still + fy * 0.3 * D, roll * 0.4 + fr * 0.35 * D - step * M.sway * 0.8 * go); this.add('chest', fp * 0.4 * D + push * 0.4 + 0.012 * bre * Math.sin(t * 1.9 + e.phase), ly * 0.18 + fy * 0.3 * D, fr * 0.35 * D); this.add('neck', lp * 0.35 - fp * 0.5 * D, ly * 0.32, tl * 0.4 - fr * 0.4 * D); this.add('head', lp * 0.5 - acc - fp * 0.35 * D, ly * 0.42, tl * 0.7 - roll * 0.5 - fr * 0.3 * D); this.add('jaw', A ? 0.35 * Math.sin(Math.min(1, swing + late) * Math.PI) : fp * 0.2, 0, 0); }
    else if (f === 'hound') { this.add('hips', acc * 0.5 + fp * 0.12 * D, -this.spin * 0.03, roll * 0.5 + fr * 0.4 * D); this.add('spine', push * 0.3, this.spin * 0.05 + fy * 0.4 * D, roll * 0.3 + fr * 0.3 * D); this.add('chest', fp * 0.2 * D, ly * 0.15 + this.spin * 0.03, 0); this.add('neck', lp * 0.4 + fp * 0.5 * D, ly * 0.4, tl * 0.4); this.add('head', lp * 0.45 - fp * 0.3 * D, ly * 0.4, tl * 0.8 + fr * 0.5 * D); this.add('jaw', e.state === 'hunting' ? 0.1 + 0.05 * Math.sin(t * 11) + (A ? 0.4 * Math.sin(Math.min(1, swing) * Math.PI) : 0) : 0, 0, 0); }
    else if (f === 'legs' || f === 'clump') { const n = B.index.has('eye') ? 'body' : f === 'clump' ? 'core' : 'body'; this.add(n, acc * 1.4 + fp * 0.4 * D + push * 0.5, 0, roll * 0.8 + fr * 0.4 * D); if (B.index.has('eye')) this.add('eye', lp * 0.9, ly * 0.95, tl * 0.5); if (B.index.has('abdomen')) { this.tail[0]! += (this.spin * 0.12 - this.tail[0]!) * (1 - Math.exp(-dt * 5)); this.add('abdomen', -acc * 1.5 + 0.05 * Math.sin(t * 1.3 + e.phase) + (e.state === 'alerted' ? 0.18 : 0), -this.tail[0]!, 0); this.add('palp_l', 0.18 * noise(t * 5, 1), 0.1 * noise(t * 4, 2), 0); this.add('palp_r', 0.18 * noise(t * 5, 5), 0.1 * noise(t * 4, 7), 0); } if (f === 'clump') this.add('core', 0.05 * noise(t * 2.2, e.phase), 0.12 * noise(t * 1.1, 3), 0.06 * noise(t * 1.7, 5)); }
    else if (f === 'moth') { this.add('body', clamp(this.v * 0.05, 0, 0.25) + acc * 3 + fp * 0.6 * D + push, 0, roll * 2.4 + fr * 0.8 * D); this.add('head', lp * 0.5, ly * 0.5, tl); this.add('abd1', -acc * 3 - fp * 0.4 * D, -this.spin * 0.05, 0); this.add('abd2', -acc * 2, -this.spin * 0.05, 0); }
    else if (f === 'swimmer') { for (let i = 0; i < 5; i++) { const from = i ? this.tail[i - 1]! : this.spin; this.tail[i]! += (from - this.tail[i]!) * (1 - Math.exp(-dt * 5)); this.add(`s${i}`, fp * 0.06 * D, -(this.tail[i]! * 0.09) + 0.035 * go * Math.sin(t * 2.6 - i * 0.9), 0); } this.add('head', lp * 0.3 + fp * 0.2 * D - push * 0.4, ly * 0.4, fr * 0.2 * D); this.add('jaw', push * 1.2, 0, 0); this.add('lure0', -acc * 2, -this.spin * 0.12, 0.06 * noise(t * 2, 1)); }
    // ---- stand it in the room, then see to the feet
    const root = this.inner.parent!; let y = o.y + (sag * 0.12 - (B.family === 'biped' ? Math.abs(swing < 1 ? 0.05 * smooth(swing * 2) : 0.05 * (1 - late)) : 0)) * sc * D + M.bounce * go * sc * Math.abs(Math.cos(foot2)); if (f === 'moth' && dead) y = o.y;
    const ox = this.sx.to(0, dt) * 0.3 * D + fx * push * leg * 0.7, oz = this.sz.to(0, dt) * 0.3 * D + fz * push * leg * 0.7; root.position.set(e.x + ox, y, e.z + oz); root.rotation.set(0, this.yaw + (dead ? this.fallYaw * smooth(this.since / 0.55) : 0), 0); root.scale.setScalar(sc); this.slip = 0; this.planted = 0;
    if (dead) this.rest(o); else if (B.legs.length) this.walk(o, go, reachK, main, vf, vs, leg); this.first = false;
  }
  private mix(r: Reel, t: number, up: number, low: number) {
    const N = this.bones.length, f = Math.min(r.n - 1.0001, (t / r.dur) * (r.n - 1)), i = Math.floor(f), u = f - i, a = r.rot, P = this.pose, L = this.body.lower;
    for (let b = 0; b < N; b++) { const w = L[b] ? low : up; if (w <= 0) continue; const k = b * 4, p = (i * N + b) * 4, q = p + N * 4; const d = a[p]! * a[q]! + a[p + 1]! * a[q + 1]! + a[p + 2]! * a[q + 2]! + a[p + 3]! * a[q + 3]!, uu = d < 0 ? -u : u, x = a[p]! * (1 - u) + a[q]! * uu, y = a[p + 1]! * (1 - u) + a[q + 1]! * uu, z = a[p + 2]! * (1 - u) + a[q + 2]! * uu, ww = a[p + 3]! * (1 - u) + a[q + 3]! * uu, s = P[k]! * x + P[k + 1]! * y + P[k + 2]! * z + P[k + 3]! * ww < 0 ? -w : w; P[k]! += x * s; P[k + 1]! += y * s; P[k + 2]! += z * s; P[k + 3]! += ww * s;
      const m = r.pos.get(b), R = this.body.restPos; for (let c = 0; c < 3; c++) this.pos[b * 3 + c]! += (m ? m[i * 3 + c]! * (1 - u) + m[(i + 1) * 3 + c]! * u : R[b * 3 + c]!) * w; }
  }
  private add(n: string, x: number, y: number, z: number) { const i = this.body.index.get(n); if (i === undefined || (!x && !y && !z)) return; this.bones[i]!.quaternion.multiply(q1.setFromEuler(e1.set(x, y, z, 'YXZ'))); }
  /** Where the head points: at whoever it is after, or about the room. */
  private look(o: Told, stun: boolean, dead: boolean) {
    const M = this.manner, { t, dt, e } = o; let y = 0, p = 0; const keen = e.state === 'hunting' || e.state === 'alerted', gap = wrapAngle(e.yaw - this.yaw); if (dead) return;
    if (o.prey && keen) { const dx = o.prey.x - e.x, dz = o.prey.z - e.z, d = Math.hypot(dx, dz); y = clamp(wrapAngle(Math.atan2(-dx, -dz) - this.yaw), -1.25, 1.25); if (Math.abs(wrapAngle(Math.atan2(-dx, -dz) - this.yaw)) > 2.3) y = 0; const eye = this.body.family === 'biped' ? this.body.hip * 1.7 : this.body.hip * 1.15; p = clamp(Math.atan2(eye * o.scale - o.prey.h, Math.max(d, 0.6)), -0.5, 0.75); }
    else if (e.state === 'lost') { y = 0.85 * Math.sin(t * 1.35 + e.phase); p = 0.12 * noise(t * 1.5, e.phase); } else { y = clamp(gap * 0.8, -0.8, 0.8) + 0.55 * noise(t * 0.8, e.phase); p = 0.1 * noise(t * 0.7, e.phase + 4); }
    if (stun) { y = 0.4 * Math.sin(t * 7); p = 0.3; } this.lookY.w = this.lookP.w = (keen ? 9 : 4.5) / M.heavy; this.lookY.to(y, dt); this.lookP.to(p, dt);
    if (t > this.tickAt) { this.tickTo = this.tickTo ? 0 : (Math.sin(t * 91.7) > 0 ? 1 : -1) * (0.18 + 0.16 * Math.abs(Math.sin(t * 37))); this.tickAt = t + (this.tickTo ? 0.5 + Math.abs(Math.sin(t * 13)) * 1.2 : (60 / Math.max(0.2, M.tick)) * (0.5 + Math.abs(Math.sin(t * 7.7)))); } this.tilt.to(this.tickTo, dt);
  }
  private walk(o: Told, go: number, k: number, pace: Pace | undefined, vf: number, vs: number, leg: number) {
    const B = this.body, dt = o.dt, sc = o.scale, a0 = this.yaw + Math.PI, S = Math.sin(a0), C = Math.cos(a0), sp = Math.hypot(vf, vs), dirF = sp > 0.05 ? Math.abs(vf) / sp : 1, dirS = sp > 0.05 ? (vs / sp) * (vf < -0.35 * sp ? -1 : 1) : 0, root = this.inner.parent!; root.updateMatrixWorld(true); let drop = 0;
    const lim = leg * (B.family === 'clump' ? 1 : B.legs.length > 4 ? 0.6 : 0.42), moving = go > 0.45, many = B.legs.length;
    for (let i = 0; i < many; i++) { // where each foot wants to be
      const L = B.legs[i]!, h = this.holds[i]!, c = this.bones[L.c]!, T = pace?.feet[i]; v1.setFromMatrixPosition(c.matrixWorld); let x = v1.x, z = v1.z; const y = v1.y;
      if (T && go > 0.02) { const dx = (x - o.e.x) , dz = (z - o.e.z), lz = dx * S + dz * C, off = lz - T.z * sc, kk = 1 + (clamp(k, 0, 1.9) - 1) * go; const nf = T.z * sc + off * kk * (1 + (dirF - 1) * go), ns = off * kk * dirS * go; x += (nf - lz) * S + ns * C; z += (nf - lz) * C - ns * S; }
      const u = T ? (((this.phase + pace!.lead - T.from) % 1) + 1) % 1 : 1, on = moving && T ? u < T.len : true, ground = o.y + (L.low - 0) * sc; h.age += dt;
      // a foot that is down stays where it is; one that is left behind takes a step
      if (h.down) { const gap = Math.hypot(x - h.x, z - h.z); if (!on || gap > (moving ? lim * 1.7 : lim) || (!moving && gap > lim * (h.age > 0.7 ? 0.1 : 0.34) && !this.busy(i))) { h.down = false; if (!on || moving) { h.step = -1; h.ox = h.x - x; h.oz = h.z - z; h.oy = h.y - y; } else { h.step = 0; h.sx = h.x; h.sz = h.z; } h.age = 0; } }
      let tx = x, ty = y, tz = z;
      if (h.down) { tx = h.x; ty = moving ? Math.min(h.y, Math.max(y, ground)) : h.y; tz = h.z; }
      else if (h.step >= 0) { h.step = Math.min(1, h.step + dt / (0.24 + 0.06 * Math.min(2, sc))); const s = smooth(h.step), lead = 0.06; tx = h.sx + (x + this.vx * lead - h.sx) * s; tz = h.sz + (z + this.vz * lead - h.sz) * s; ty = Math.max(y, ground) + Math.sin(h.step * Math.PI) * leg * (many > 4 ? 0.16 : 0.09); if (h.step >= 1 || moving) { if (h.step >= 1) { h.down = true; h.x = tx; h.z = tz; h.y = Math.max(y, ground); ty = h.y; } else { h.ox = tx - x; h.oz = tz - z; h.oy = ty - y; h.step = -1; } } }
      else { const f = Math.exp(-dt * 13); h.ox *= f; h.oy *= f; h.oz *= f; tx = x + h.ox; ty = y + h.oy; tz = z + h.oz; if (moving && T && !on) ty = Math.max(ty, ground + leg * (many > 4 ? 0.12 : 0.07) * Math.sin(((u - T.len) / (1 - T.len)) * Math.PI)); if (on && (h.age > 0.05 || h.far > 8)) { h.down = true; h.x = tx; h.z = tz; h.y = Math.max(ty, ground - leg * 0.02); h.far = 0; } }
      const q = this.targets; q[i * 3] = tx; q[i * 3 + 1] = Math.max(ty, ground - leg * 0.06); q[i * 3 + 2] = tz; if (many <= 4 && h.down) { v2.setFromMatrixPosition(this.bones[L.a]!.matrixWorld); v3.setFromMatrixPosition(this.bones[L.b]!.matrixWorld); const max = (v2.distanceTo(v3) + v3.distanceTo(v1)) * 0.985, flat = Math.hypot(tx - v2.x, tz - v2.z), hy = Math.sqrt(Math.max(0, max * max - flat * flat)) + ty; drop = Math.max(drop, v2.y - hy); }
    }
    // the hips give a little so that a planted foot can stay planted
    const d = this.hips.to(clamp(drop, 0, leg * 0.16), dt); if (d > 0.0005) { root.position.y -= d; root.updateMatrixWorld(true); }
    for (let i = 0; i < many; i++) { const L = B.legs[i]!, q = this.targets, h = this.holds[i]!; v4.set(q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!); this.reachTo(L.a, L.b, L.c, v4); const r = this.reached; if (h.down) { this.planted++; if (h.far > 0 && dt > 0) this.slip = Math.max(this.slip, Math.hypot(r.x - h.sx, r.z - h.sz) / dt); h.far = 1; h.sx = r.x; h.sz = r.z; } else h.far = h.far > 8 ? h.far : 0; if (h.step >= 0 && !h.down) continue; }
  }
  private targets = new Float32Array(48); private reached = new THREE.Vector3();
  /** Someone else is already mid-step on that side of the body. */
  private busy(i: number) { let n = 0; for (let k = 0; k < this.holds.length; k++) if (k !== i && this.holds[k]!.step >= 0) n++; return n >= (this.holds.length > 4 ? 3 : 1); }
  /** Two-bone solve in the room's own coordinates; the last joint keeps the angle it had. */
  private reachTo(ia: number, ib: number, ic: number, t: THREE.Vector3) {
    const a = this.bones[ia]!, b = this.bones[ib]!, c = this.bones[ic]!, A = v1.setFromMatrixPosition(a.matrixWorld), P = v2.setFromMatrixPosition(b.matrixWorld), E = v3.setFromMatrixPosition(c.matrixWorld), la = A.distanceTo(P), lb = P.distanceTo(E), d = clamp(A.distanceTo(t), Math.abs(la - lb) + 0.01, (la + lb) * 0.998); a.getWorldQuaternion(qa); b.getWorldQuaternion(qb); c.getWorldQuaternion(qc);
    const ang = (x: number) => Math.acos(clamp(x, -1, 1)), ACx = E.x - A.x, ACy = E.y - A.y, ACz = E.z - A.z, lc = Math.hypot(ACx, ACy, ACz) || 1e-4, aa0 = ang((ACx * (P.x - A.x) + ACy * (P.y - A.y) + ACz * (P.z - A.z)) / (lc * la)), bb0 = ang(((A.x - P.x) * (E.x - P.x) + (A.y - P.y) * (E.y - P.y) + (A.z - P.z) * (E.z - P.z)) / (la * lb)), aa1 = ang((la * la + d * d - lb * lb) / (2 * la * d)), bb1 = ang((la * la + lb * lb - d * d) / (2 * la * lb));
    ax.set(ACx, ACy, ACz).cross(ax2.set(P.x - A.x, P.y - A.y, P.z - A.z)); if (ax.lengthSq() < 1e-8) ax.set(1, 0, 0).applyQuaternion(qa); ax.normalize();
    const pa = q4.copy(a.parent!.getWorldQuaternion(q4)).invert(); q1.setFromAxisAngle(ax, aa1 - aa0); q2.setFromAxisAngle(ax, bb1 - bb0); // turn the upper bone, then the lower, then swing the whole leg onto the mark
    ax2.set(ACx, ACy, ACz).normalize(); q3.setFromUnitVectors(ax2, ax.copy(t).sub(A).normalize()); na.copy(q3).multiply(q1).multiply(qa); a.quaternion.copy(pa).multiply(na); nb.copy(q3).multiply(q1).multiply(q2).multiply(qb); b.quaternion.copy(qi.copy(na).invert()).multiply(nb); c.quaternion.copy(qi.copy(nb).invert()).multiply(qc); a.updateMatrixWorld(true); this.reached.setFromMatrixPosition(c.matrixWorld);
  }
  /** Down and staying down: nothing goes through the floor, and it lands with a little weight. */
  private rest(o: Told) {
    const B = this.body, sc = o.scale, root = this.inner.parent!, r = B.reels.get('die'), t = this.since, d = r?.dur ?? 1; if (t < d + 0.6) root.position.y -= sc * B.hip * 0.012 * Math.sin(clamp((t - d * 0.72) / 0.3) * Math.PI); root.updateMatrixWorld(true); let low = 9; const pad = 0.045 * sc * Math.min(1.4, B.hip);
    for (const n of B.family === 'hound' ? HD : B.family === 'biped' ? BD : NONE) { const i = B.index.get(n); if (i !== undefined) low = Math.min(low, v1.setFromMatrixPosition(this.bones[i]!.matrixWorld).y); } if (low < o.y + pad * 1.6) { root.position.y += o.y + pad * 1.6 - low; root.updateMatrixWorld(true); }
    const slack = smooth((t - d * 0.55) / 0.5) * (B.family === 'biped' || B.family === 'hound' ? 0.8 : 0); for (const L of B.legs) this.lie(L.a, L.b, L.c, o.y + pad, slack); if (B.family === 'biped') for (const s of SIDES) this.lie(B.index.get(s[0]!)!, B.index.get(s[1]!)!, B.index.get(s[2]!)!, o.y + pad * 0.7, slack * 0.7);
  }
  /** One limb on the floor: nothing under it, and nothing left hanging in the air once it has gone slack. */
  private lie(a: number, b: number, c: number, floor: number, slack: number) {
    const to = (y: number) => (y < floor ? floor : floor + (y - floor) * (1 - slack)); v1.setFromMatrixPosition(this.bones[b]!.matrixWorld); let want = to(v1.y);
    if (Math.abs(want - v1.y) > 0.002) { const A = v2.setFromMatrixPosition(this.bones[a]!.matrixWorld), l = A.distanceTo(v1), y = clamp((want - A.y) / l, -1, 1), f = Math.hypot(v1.x - A.x, v1.z - A.z) || 1e-4, h = Math.sqrt(Math.max(0, 1 - y * y)) * l; v3.copy(v1).sub(A).normalize(); v4.set(((v1.x - A.x) / f) * h, y * l, ((v1.z - A.z) / f) * h).normalize(); this.bones[a]!.getWorldQuaternion(qa).premultiply(q1.setFromUnitVectors(v3, v4)); this.bones[a]!.quaternion.copy(this.bones[a]!.parent!.getWorldQuaternion(q2).invert()).multiply(qa); this.bones[a]!.updateMatrixWorld(true); }
    v1.setFromMatrixPosition(this.bones[c]!.matrixWorld); want = to(v1.y); if (Math.abs(want - v1.y) > 0.002) { v2.setFromMatrixPosition(this.bones[b]!.matrixWorld); const l = v2.distanceTo(v1), y = clamp((want - v2.y) / l, -1, 1), f = Math.hypot(v1.x - v2.x, v1.z - v2.z) || 1e-4, h = Math.sqrt(Math.max(0, 1 - y * y)) * l; v3.copy(v1).sub(v2).normalize(); v4.set(((v1.x - v2.x) / f) * h, y * l, ((v1.z - v2.z) / f) * h).normalize(); this.bones[b]!.getWorldQuaternion(qa).premultiply(q1.setFromUnitVectors(v3, v4)); this.bones[b]!.quaternion.copy(this.bones[b]!.parent!.getWorldQuaternion(q2).invert()).multiply(qa); this.bones[b]!.updateMatrixWorld(true); }
  }
}
const SIDES = [['upperarm_l', 'forearm_l', 'hand_l'], ['upperarm_r', 'forearm_r', 'hand_r']], BD = ['hips', 'chest', 'head', 'thigh_l', 'thigh_r', 'upperarm_l', 'upperarm_r'], HD = BD, NONE: string[] = [];
