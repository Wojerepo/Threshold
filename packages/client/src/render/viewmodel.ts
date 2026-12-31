/**
 * First-person hands and what is in them, drawn last over a cleared depth buffer and lit by the room the player stands in.
 * The thing held is placed first, then both hands are brought to it: they are fixed to the object, never to the screen.
 */
import * as THREE from 'three';
import { clamp, lerp, propDef } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { Geo } from './geo.ts';
import { T } from './textures.ts';
import { glb, glbFailed } from './art.ts';
import { itemFile, itemMesh, itemModel } from './items.ts';
import { caseGeo, flashGeo, gunParts, isGun, roundGeo, type Grip, type GunSpec, type Move, type V3 } from './items_arms.ts';
import { BLOWS, THROW, TRACKS, follow, holdOf, trackOf, type HoldDef, type Six, type Track } from './holds.ts';
import { furnitureProp, itemDef } from './room.ts';
import type { Materials } from './materials.ts';
import { Arms } from './arms.ts';

interface St { dt: number; time: number; tick: number; walk: number; bob: number; sway: number; cam: number; down: number }
const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); }, ramp = (u: number, a: number, b: number) => ease((u - a) / (b - a));

/** A weight on a spring. Stepped finely, so it moves the same at any frame rate. */
class Spring { x = 0; v = 0; constructor(private w: number, private z: number) {} to(target: number, dt: number) { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.w * this.w - 2 * this.z * this.w * this.v) * h; this.x += this.v * h; } return this.x; } still() { this.x = this.v = 0; } }

interface Pt { t: number; p: THREE.Vector3; q: THREE.Quaternion; rad: number }
interface Hand { p: THREE.Vector3; q: THREE.Quaternion; rad: number; on: boolean; flat: boolean }
const hand = (): Hand => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), rad: 0.02, on: false, flat: false });
const ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), bm = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), gq = new THREE.Quaternion(), gp = new THREE.Vector3(), sw = new THREE.Matrix4(), it = new THREE.Matrix4();
/** Turn whose +Y runs along `y` and whose +Z leans toward `z`. */
function facing(y: readonly number[], z: readonly number[], out: THREE.Quaternion) { ay.set(y[0]!, y[1]!, y[2]!).normalize(); az.set(z[0]!, z[1]!, z[2]!); ax.crossVectors(ay, az).normalize(); az.crossVectors(ax, ay); return out.setFromRotationMatrix(bm.makeBasis(ax, ay, az)); }
/** The other hand when it is on nothing: at the lower left, open toward the middle. */
const FREE: Grip = { p: [-0.25, -0.225, -0.44], y: [0.55, 0.75, -0.35], z: [-0.35, -0.35, 0.87], rad: 0.024 }, FREE_Q = facing(FREE.y, FREE.z, new THREE.Quaternion());
const TORCH: Grip = { p: [-0.22, -0.2, -0.44], y: [0.24, 0.1, -0.96], z: [-0.9, -0.3, 0.3], rad: 0.021 }, TORCH_Q = facing(TORCH.y, TORCH.z, new THREE.Quaternion());
const FIST_Y: V3 = [-0.2, 0.93, -0.3], FIST_R = facing(FIST_Y, [0.25, 0.1, 1], new THREE.Quaternion()), FIST_L = facing([0.2, 0.93, -0.3], [-0.25, 0.1, 1], new THREE.Quaternion());

/** Plain gloved hand, closed round its own Y, until the player's body has loaded. */
function spareHand(s: 1 | -1): THREE.BufferGeometry {
  const g = new Geo(); g.paint(T.fabric, 0x4a4032, { gloss: 0.2 }); g.box(s * 0.03, -0.045, 0.012, 0.042, 0.09, 0.07, 0.018); g.paint(T.flat, 0x3a3228, { gloss: 0.3 });
  for (let i = 0; i < 4; i++) { const y = 0.034 - i * 0.0225, r = 0.0125; g.limb([s * 0.036, y, -0.02], [s * 0.004, y - 0.002, -0.036], r, r, 7).limb([s * 0.002, y - 0.002, -0.036], [-s * 0.028, y - 0.003, -0.02], r, r * 0.9, 7); }
  g.limb([s * 0.026, 0.03, 0.03], [-s * 0.008, 0.052, 0.0], 0.016, 0.0125, 8); g.paint(T.fabric, 0x857a50, { gloss: 0.05, uv: 1.4 }).tube([[s * 0.03, 0, 0.05], [s * 0.05, -0.05, 0.16], [s * 0.12, -0.24, 0.5]], [0.04, 0.05, 0.07], 14); return g.solid.toGeometry();
}
function spoonGeo(): THREE.BufferGeometry { const g = new Geo(); g.paint(T.paintmetal, 0xb8bcbe, { gloss: 1, grime: 0 }); g.tube([[0, -0.05, 0], [0, 0.05, 0.004], [0, 0.1, 0]], [0.004, 0.003, 0.0025], 6).push(0, 0.125, 0).ball(0, 0, 0, 0.015, 0.024, 0.005, 12, 7).pop(); return g.solid.toGeometry(); }

/** How anything without a pose of its own is carried at a run. */
const RUN: Six = [0, -0.03, 0.03, -0.12, 0.12, 0];
interface Part { o: THREE.Group; m: Move | null }
interface Reload { left: Pt[]; right: Pt[] | null; /** when the old magazine is taken and the new one is home */ grab: number; seat: number; work: number }
/** What is in the right hand: model, hold and, for guns, the working parts. */
/** With a long gun at the eye the trigger wrist drops out of the sight picture: thumb lean, wrist right, wrist up, hand up, hand right. */
const AIM_GRIP = [0, 0.8, -0.2, -0.03, 0], AIM_STOCK = [0.5, 0.5, -0.5, -0.035, 0.01];
interface Held { id: string; o: THREE.Group; real: boolean; hold: HoldDef; rightQ: THREE.Quaternion; leftQ: THREE.Quaternion; parts: Map<string, Part>; reload: Reload | null; cool: number; single: boolean }

export class ViewModel {
  private scene = new THREE.Scene(); private rig = new THREE.Group(); private cam = new THREE.PerspectiveCamera(56, 1, 0.01, 10);
  private held: Held | null = null; private want = ''; private up = 0; private rise = new Spring(13, 0.72);
  private arms: Arms | null = null; private armKey = ''; private spare: THREE.Mesh[]; private torch: THREE.Object3D; private carry: THREE.Object3D | null = null; private carryId = ''; private spoon: THREE.Mesh; private flash: THREE.Mesh; private bullet: THREE.Mesh; private bulletKind = '';
  private shells: { o: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; life: number }[] = []; private shellAt = 0;
  private R = hand(); private L = hand(); private A = hand(); private B = hand();
  // motion
  private py = NaN; private pp = 0; private turn = new Spring(11, 0.62); private nod = new Spring(11, 0.62); private slide = new Spring(9, 0.7); private drop = new Spring(12, 0.5); private back = new Spring(19, 0.62); private climb = new Spring(15, 0.55); private skew = new Spring(13, 0.6); private fall = 0; private aimK = 0; private runK = 0; private torchK = 0; private lx = 0; private lz = 0;
  private actK = 0; private actT = 0; private trk: Track | null = null; private trkName = ''; private raw = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private off = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private hit = [0, 0, 0, 0, 0, 0]; private pose = [0, 0, 0, 0, 0, 0];
  private age = 9; private kind: 'swing' | 'gun' | 'spray' | 'dry' | 'throw' = 'swing'; private way = 0; private stop = 0; private open = 0; private relT = 0; private relK = 0; private sinceRel = 9; private loads = 0; private relStart = -1; private drumAt = 0; private drum = 0; private ejected = true; private loaded = false; private seen = -1; private lastUid = ''; private lastCount = 0; private gone = 0;

  constructor(private mats: Materials) {
    this.scene.matrixWorldAutoUpdate = true; this.rig.matrixAutoUpdate = false; this.scene.add(this.rig); this.spare = [new THREE.Mesh(spareHand(1), mats.solid), new THREE.Mesh(spareHand(-1), mats.solid)]; this.torch = itemMesh('item.tool.flashlight', mats); this.spoon = new THREE.Mesh(spoonGeo(), mats.solid); this.flash = new THREE.Mesh(flashGeo(), mats.solid); this.bullet = new THREE.Mesh(roundGeo('pistol'), mats.solid);
    for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(caseGeo('pistol'), mats.solid); o.visible = false; this.shells.push({ o, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0 }); this.rig.add(o); } this.rig.add(...this.spare, this.torch, this.spoon, this.flash, this.bullet); this.scene.traverse(o => { o.frustumCulled = false; });
  }
  /** The weapon met something: it stops dead for a moment instead of sailing through. */
  jolt() { if (this.kind === 'swing') this.stop = 0.075; }
  trigger(k: 'swing' | 'gun' | 'spray' | 'dry') {
    this.age = 0; this.kind = k; this.way++; const s = this.held?.hold.gun; if (k !== 'gun') return; const kick = s?.kick ?? 0.7, a = 1 - this.aimK * 0.35, side = (this.way * 7919) % 5 / 2 - 1; // shoved back, thrown up, twisted a little to one side
    this.back.v += (0.75 + kick * 1.15) * (s?.long ? 0.75 : 1); this.climb.v += (1.1 + kick * 2.5) * a * (s?.long ? 0.62 : 1); this.skew.v += side * kick * 0.9 * a; this.ejected = false; this.drumAt++;
  }

  // ---------------------------------------------------------------------------------------------- what is in the hand
  private boxOf(id: string, o: THREE.Object3D): THREE.Box3 { const b = o.userData.box as THREE.Box3 | undefined; if (b) return b; const g = itemModel(id).solid ?? itemModel(id).cut; if (!g) return new THREE.Box3(new THREE.Vector3(-0.03, 0, -0.03), new THREE.Vector3(0.03, 0.1, 0.03)); if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox!; }
  private take(id: string): Held {
    const o = new THREE.Group(), parts = new Map<string, Part>(), d = itemDef(id)?.weapon; let real = true; o.matrixAutoUpdate = false;
    if (isGun(id)) { const g = gunParts(id), group = (n: string): THREE.Group => { let p = parts.get(n); if (!p) { const m = g.spec.moves[n] ?? null; p = { o: new THREE.Group(), m }; parts.set(n, p); (m?.in ? group(m.in) : o).add(p.o); } return p.o; }; for (const [n, geo] of g.parts) group(n).add(new THREE.Mesh(geo, this.mats.solid)); o.userData.box = new THREE.Box3(); }
    else { const m = itemMesh(id, this.mats); real = !!m.userData.box; o.userData.box = this.boxOf(id, m); o.add(m); }
    o.traverse(q => { q.frustumCulled = false; }); const hold = holdOf(id, itemModel(id).hold, o.userData.box as THREE.Box3), rightQ = facing(hold.right.y, hold.right.z, new THREE.Quaternion()), leftQ = hold.left ? facing(hold.left.y, hold.left.z, new THREE.Quaternion()) : new THREE.Quaternion();
    return { id, o, real, hold, rightQ, leftQ, parts, reload: hold.gun ? this.plan(hold, hold.gun, leftQ, !!d?.single) : null, cool: d?.cooldown ?? 0.6, single: !!d?.single };
  }
  /** Where the hands go while a gun is being loaded, in the gun's own space. */
  private plan(h: HoldDef, s: GunSpec, lq: THREE.Quaternion, single: boolean): Reload {
    const pt = (t: number, p: readonly number[], q: THREE.Quaternion, rad: number): Pt => ({ t, p: new THREE.Vector3(p[0], p[1], p[2]), q, rad }), dir = (y: V3, z: V3) => facing(y, z, new THREE.Quaternion()), l = h.left!, L: V3 = s.load, home = (t: number) => pt(t, l.p, lq, l.rad);
    if (!single && s.act !== 'break') {
      const mag = dir([0.1, 1, -0.15], [-0.62, -0.45, 0.65]), belt: V3 = [-0.1, L[1] - 0.3, L[2] + 0.16], w: V3 = s.work ?? [0, s.sight[0] - 0.02, 0.04], over = !s.long ? dir([0.35, 0, 0.9], [-0.9, -0.1, 0.35]) : w[0] > 0.01 ? dir([-0.4, 0, -0.85], [-0.85, -0.35, 0.4]) : dir([0.1, 1, 0.1], [-0.75, -0.2, 0.6]), own = s.act === 'bolt';
      const left = [home(0), pt(0.13, [L[0] - 0.015, L[1] + 0.02, L[2]], mag, 0.024), pt(0.17, [L[0] - 0.012, L[1] + 0.02, L[2]], mag, 0.022), pt(0.3, [L[0] - 0.04, L[1] - 0.14, L[2] + 0.05], mag, 0.022), pt(0.38, belt, mag, 0.022), pt(0.46, belt, mag, 0.022), pt(0.57, [L[0] - 0.03, L[1] - 0.09, L[2] + 0.02], mag, 0.022), pt(0.65, [L[0] - 0.012, L[1] + 0.02, L[2]], mag, 0.022), pt(0.7, [L[0] - 0.012, L[1] + 0.012, L[2]], mag, 0.03), ...(own ? [] : [pt(0.8, [w[0] - 0.004, w[1], w[2]], over, 0.013), pt(0.87, [w[0] - 0.01, w[1], w[2] + 0.055], over, 0.012), pt(0.91, [w[0] - 0.03, w[1] + 0.01, w[2] + 0.06], over, 0.024)]), home(1)];
      return { left, right: null, grab: 0.17, seat: 0.65, work: own ? 9 : 0.8 };
    }
    const right = s.act === 'bolt' || s.act === 'lever', from: V3 = right ? [0.16, L[1] - 0.24, L[2] + 0.2] : [-0.12, L[1] - 0.26, L[2] + 0.18]; // which hand feeds it, and from where
    const feed = right ? dir([-0.72, 0.28, 0.555], [0.5, -0.3, 0.8]) : s.act === 'break' || s.act === 'revolver' ? dir([-0.63, 0.21, -0.435], [-0.62, -0.4, 0.66]) : dir([-0.72, 0.24, -0.18], [-0.35, -0.45, 0.8]), below = !right && s.act !== 'break' && s.act !== 'revolver';
    const at = (t: number, k: number) => pt(t, below ? [L[0] - 0.012, L[1] - 0.02 - k * 0.05, L[2] + 0.055 + k * 0.03] : s.act === 'revolver' || s.act === 'break' ? [L[0] - 0.03 - k * 0.015, L[1] - 0.02 - k * 0.02, L[2] + 0.055 + k * 0.045] : s.act === 'lever' ? [L[0] + 0.022 + k * 0.05, L[1] + 0.005, L[2] + 0.06 + k * 0.03] : [L[0] + 0.015 + k * 0.012, L[1] + 0.02 + k * 0.05, L[2] + 0.05 + k * 0.02], feed, 0.0115), path = [pt(0, from, feed, 0.0115), pt(0.14, from, feed, 0.0115), at(0.4, 1), at(0.52, 0.25), at(0.66, -0.1), at(0.76, 0.5), pt(1, from, feed, 0.0115)];
    return right ? { left: [home(0), home(1)], right: path, grab: 0, seat: 0.64, work: 9 } : { left: path, right: null, grab: 0, seat: 0.64, work: 9 };
  }
  /** Set a working part: turned by `a`, slid by `b`. */
  private part(n: string, a: number, b = a) { const p = this.held?.parts.get(n); if (!p?.m) return; const m = p.m, o = p.o; if (m.axis) o.quaternion.setFromAxisAngle(v1.set(m.axis[0], m.axis[1], m.axis[2]), (m.turn ?? 0) * a); if (m.at) { v2.set(m.at[0], m.at[1], m.at[2]); o.position.copy(v2).sub(v1.copy(v2).applyQuaternion(o.quaternion)); } else o.position.set(0, 0, 0); if (m.by) { o.position.x += m.by[0] * b; o.position.y += m.by[1] * b; o.position.z += m.by[2] * b; } o.updateMatrix(); }
  /** A grip on the thing held, in camera space; `on` follows a part that has moved. */
  private grip(g: Grip, q: THREE.Quaternion, out: Hand, on?: string) { out.p.set(g.p[0], g.p[1], g.p[2]); out.q.copy(q); if (on) { const p = this.held!.parts.get(on); if (p) { out.p.applyMatrix4(p.o.matrix); out.q.premultiply(p.o.quaternion); } } out.p.applyMatrix4(it); out.q.premultiply(gq); out.rad = g.rad; out.flat = !!g.flat; out.on = true; return out; }
  private path(ps: Pt[], u: number, out: Hand) { let i = 1; while (i < ps.length - 1 && ps[i]!.t < u) i++; const a = ps[i - 1]!, b = ps[i]!, f = ease((u - a.t) / Math.max(1e-4, b.t - a.t)); out.p.lerpVectors(a.p, b.p, f); out.q.slerpQuaternions(a.q, b.q, f); out.rad = lerp(a.rad, b.rad, f); out.on = true; out.flat = false; return out; }
  private mix(a: Hand, b: Hand, k: number, out: Hand) { out.p.lerpVectors(a.p, b.p, k); out.q.slerpQuaternions(a.q, b.q, k); out.rad = lerp(a.rad, b.rad, k); out.on = a.on || b.on; out.flat = k > 0.5 ? b.flat : a.flat; }
  private eject(k: GunSpec) { const s = this.shells[this.shellAt++ % this.shells.length]!; s.o.geometry = caseGeo(k.round); s.o.position.set(k.port[0], k.port[1], k.port[2]).applyMatrix4(it); s.o.quaternion.copy(gq).multiply(q1.setFromAxisAngle(v1.set(1, 0, 0), -Math.PI / 2)); s.v.set(k.port[0] < -0.02 ? -0.4 : 1.15 + (this.way % 3) * 0.2, 1.15 + (this.way % 4) * 0.12, 0.35).applyQuaternion(gq); s.w.set(9 + (this.way % 5) * 2, 4, 13); s.life = 0.7; s.o.visible = true; }

  // ---------------------------------------------------------------------------------------------- one frame
  draw(gl: THREE.WebGLRenderer, v: GameView, cam: THREE.PerspectiveCamera, s: St) {
    const self = v.self, dt = s.dt, carrying = self.carrying?.itemId ?? '', inHand = self.action?.item ?? self.hands?.itemId ?? '', torchOnly = !inHand && self.light; let id = carrying ? '' : inHand || (torchOnly ? 'item.tool.flashlight' : '');
    // something throwable that has just left the hand was thrown
    { const uid = self.hands?.uid ?? '', n = self.hands?.count ?? 0; if (this.lastUid && this.held && (uid !== this.lastUid && !uid || uid === this.lastUid && n < this.lastCount) && /fire_salt|greek_fire|chlorine|noisemaker|party_cake/.test(this.held.id) && !self.action) { this.kind = 'throw'; this.age = 0; this.gone = 0.34; } this.lastUid = uid; this.lastCount = n; } const throwing = this.kind === 'throw' && this.age < 0.55; if (throwing && this.held) id = this.held.id; this.want = id;
    const frozen = this.stop > 0 && this.age > 0.08 && this.kind === 'swing'; if (frozen) this.stop -= dt; this.age += dt * (frozen ? 0.12 : 1);
    this.stock(v, dt, carrying);
    // ---- the body: turning, stepping, landing, breathing
    if (Number.isNaN(this.py)) { this.py = v.pose.yaw; this.pp = v.pose.pitch; } let dy = v.pose.yaw - this.py; if (Math.abs(dy) > 1) dy = 0; const h = Math.max(dt, 1e-3), yawV = clamp(dy / h, -7, 7), pitV = clamp((v.pose.pitch - this.pp) / h, -6, 6); this.py = v.pose.yaw; this.pp = v.pose.pitch; const H = this.held, hold = H?.hold ?? null, heavy = hold?.heavy ?? 0.2, wt = 0.6 + heavy * 0.9;
    const aimT = v.aim && hold?.gun && !self.action ? 1 : 0; this.aimK += (aimT - this.aimK) * (1 - Math.exp(-dt * (hold?.gun?.long ? 11 : 13))); if (this.aimK < 0.001) this.aimK = 0; const aim = ease(this.aimK), calm = 1 - aim * 0.82; this.runK += ((v.pose.sprinting && v.pose.speed > 3 && !this.trk && this.age > 0.5 ? 1 : 0) - this.runK) * (1 - Math.exp(-dt * 7));
    this.turn.to(yawV * 0.0135 * wt, dt); this.nod.to(pitV * 0.012 * wt, dt); const c = Math.cos(v.pose.yaw), sn = Math.sin(v.pose.yaw), dx = clamp(v.pose.x - this.lx, -0.5, 0.5), dz = clamp(v.pose.z - this.lz, -0.5, 0.5); this.lx = v.pose.x; this.lz = v.pose.z; this.slide.to(clamp((dx * c - dz * sn) / h, -4, 4) * -0.0035 * wt, dt);
    if (v.pose.air) this.fall += dt; else { if (this.fall > 0.12) this.drop.v -= Math.min(1.5, 0.35 + this.fall * 1.5) * (s.bob > 0 || s.sway > 0 ? 1 : 0.2); this.fall = 0; } this.drop.to(v.pose.air ? 0.022 : 0, dt); this.back.to(0, dt); this.climb.to(0, dt); this.skew.to(0, dt);
    const w = s.walk, B = s.bob * (0.8 + heavy * 0.5) * calm, bx = Math.cos(w) * 0.0105 * B, by = (Math.cos(w * 2 + 0.5) * 0.0062 - 0.004) * B, br = s.sway * calm, breathe = Math.sin(s.time * 1.35) * 0.0032 * br, drift = Math.sin(s.time * 0.53) * 0.0022 * br;
    // ---- what the hands are doing
    const act = self.action, name = act ? trackOf(act.label, act.item) : '', reloading = name === 'reload' && !!H?.reload; if (name && name !== 'reload') { if (this.actK < 0.02 || this.trkName !== name) { this.actT = 0; this.trkName = name; } this.trk = TRACKS[name] ?? TRACKS.use!; } const working = !!name && name !== 'reload'; this.actK += ((working ? 1 : 0) - this.actK) * (1 - Math.exp(-dt * 10)); if (this.actK < 0.002) { this.actK = 0; this.trk = null; } this.actT += dt;
    if (this.trk) { if (act && working) follow(this.trk.keys, this.trk.loop ? (this.actT / this.trk.loop) % 1 : clamp(this.actT / Math.max(0.2, act.dur)), this.raw, 9); for (let i = 0; i < 9; i++) this.off[i] = this.raw[i]! * this.actK; } else this.off.fill(0); const X = this.off, swap = !!this.trk?.swap && !!H;
    if (reloading) { if (act!.start !== this.relStart || this.sinceRel > 0.3) { this.relStart = act!.start; this.relT = 0; this.loaded = false; if (this.sinceRel > 0.3) { this.loads = 0; this.ejected = this.ejected && H!.hold.gun!.act !== 'break'; } this.loads++; } this.relT = Math.min(1, this.relT + dt / Math.max(0.2, act!.dur)); this.sinceRel = 0; } else this.sinceRel += dt;
    const gun = hold?.gun ?? null, opens = !!gun && !!H?.reload && (H.single || gun.act === 'break'), relOn = reloading || (opens && this.sinceRel < 0.14); this.relK += ((relOn ? 1 : 0) - this.relK) * (1 - Math.exp(-dt * 11)); if (this.relK < 0.003) this.relK = 0; this.open += ((relOn ? 1 : 0) - this.open) * (1 - Math.exp(-dt * (relOn ? 13 : 15))); if (this.open < 0.004) this.open = 0;
    const blow = BLOWS[H ? hold!.blow : 'jab']!, sec = Math.min(blow.sec, H && H.cool > 0.2 ? H.cool * 0.95 : 0.6), striking = this.kind === 'swing' && this.age < sec && !gun, bare = striking && !H && !this.trk; if (striking) follow(blow.ways[this.way % blow.ways.length]!, this.age / sec, this.hit, 6); else if (throwing) follow(THROW, this.age / 0.55, this.hit, 6); else this.hit.fill(0); const K = this.hit;
    this.torchK += ((!!H && self.light && !/flashlight|_lamp$|lantern|penlight/.test(H.id) && !(hold!.left && (!gun || gun.long)) && !this.trk?.left && !reloading ? 1 : 0) - this.torchK) * (1 - Math.exp(-dt * 8)); const torch = this.torchK > 0.02 && !carrying;
    const hide = s.cam > 0.78 || self.state !== 'alive' || self.hiding; if (hide || (!H && !this.carry && !this.trk && !bare)) { this.rig.visible = false; gl.render(this.scene, cam); return; } this.rig.visible = true; this.R.on = this.L.on = this.R.flat = this.L.flat = false;
    // ---- everything that moves the hands as one, turned about a point near the elbows
    const lag = 1 - aim * 0.7, tx = this.turn.x * lag, ty = this.nod.x * lag; e1.set(ty * 0.9 + by * 0.9 + breathe * 0.8 + this.drop.x * 0.5, tx * 1.15 + bx * 0.5 + drift, -tx * 0.6 + bx * 0.9 + this.slide.x * 1.4 * lag, 'YXZ'); q1.setFromEuler(e1); v2.set(0.1 * (1 - aim), -0.2 * (1 - aim), -0.22); v1.copy(v2).applyQuaternion(q1).negate().add(v2); v1.x += tx * -0.28 + bx + this.slide.x * lag + drift; v1.y += ty * -0.2 + by + breathe + this.drop.x; sw.compose(v1, q1, one);
    // ---- the thing held
    if (H) {
      const P = this.pose, a = aim, rest = hold!.rest, eye = hold!.aim ?? rest, k = gun ? a : hold!.aim ? ease(s.cam / 0.7) : 0, arc = Math.sin(k * Math.PI); for (let i = 0; i < 6; i++) P[i] = lerp(rest[i]!, eye[i]!, k); P[1] = P[1]! - arc * (gun ? 0.012 : 0.03); P[2] = P[2]! + arc * (gun ? 0.01 : -0.05); P[5] = P[5]! - arc * 0.06;
      const run = hold!.run, rk = this.runK * (1 - a); if (rk > 0.001) { const r = run ?? RUN; for (let i = 0; i < 6; i++) P[i] = P[i]! + r[i]! * rk; } if (v.pose.crouch && gun) P[5] = P[5]! + 0.05 * (1 - a);
      const low = 1 - this.rise.x; for (let i = 0; i < 6; i++) P[i] = P[i]! + hold!.draw[i]! * low; if (!swap) for (let i = 0; i < 6; i++) P[i] = P[i]! + X[i]!; for (let i = 0; i < 6; i++) P[i] = P[i]! + K[i]!;
      if (this.kind === 'spray' && this.age < 0.5) { const q = Math.sin(clamp(this.age / 0.5) * Math.PI); P[1] = P[1]! + 0.07 * q; P[2] = P[2]! - 0.09 * q; }
      if (gun) this.work(gun, H, P, dt); P[2] = P[2]! + this.back.x * (1 - a * 0.35); P[3] = P[3]! + this.climb.x; P[1] = P[1]! + this.climb.x * 0.05 * (1 - a); P[4] = P[4]! + this.skew.x * 0.5; P[5] = P[5]! + this.skew.x;
      e1.set(P[3]!, P[4]!, P[5]!, 'YXZ'); gq.setFromEuler(e1); gp.set(P[0]!, P[1]!, P[2]!); const pv = hold!.right.p; if (!swap || this.actK < 0.5) gp.sub(v1.set(pv[0], pv[1], pv[2]).applyQuaternion(gq)); else { gp.set(FREE.p[0] + X[6]!, FREE.p[1] + X[7]! + this.actK * 0, FREE.p[2] + X[8]!); e1.set(0.35, 0.2, -0.1, 'YXZ'); gq.setFromEuler(e1); gp.sub(v1.set(pv[0], pv[1], pv[2]).applyQuaternion(gq)); }
      it.compose(gp, gq, one).premultiply(sw); it.decompose(gp, gq, v1); H.o.matrix.copy(it); H.o.visible = !(throwing && this.age > this.gone);
      if (gun) this.hands(gun, H, reloading); else {
        if (swap && this.actK >= 0.5) { this.grip(hold!.right, this.rightAsLeft(hold!.right), this.L); this.free('r', X); } else { this.grip(hold!.right, H.rightQ, this.R); if (hold!.left) this.grip(hold!.left, H.leftQ, this.L); }
        if (this.trk?.left && !swap) { const b = this.free('l', X); if (hold!.left) { this.A.p.copy(this.L.p); this.A.q.copy(this.L.q); this.A.rad = this.L.rad; this.A.on = true; this.A.flat = this.L.flat; this.mix(this.A, b, this.actK, this.L); } else { this.L.p.copy(b.p); this.L.p.y -= (1 - this.actK) * 0.3; this.L.q.copy(b.q); this.L.rad = b.rad; this.L.on = true; } }
      }
    } else if (this.trk) { this.free('r', X); this.R.p.y -= (1 - this.actK) * 0.3; if (this.trk.left) { const b = this.free('l', X); this.L.p.copy(b.p); this.L.p.y -= (1 - this.actK) * 0.3; this.L.q.copy(b.q); this.L.rad = b.rad; this.L.on = true; } }
    if (bare) { const left = this.way % 2 === 1, f = left ? this.L : this.R, m = left ? -1 : 1; f.p.set(m * (0.21 + K[0]!), -0.26 + K[1]!, -0.42 + K[2]!).applyMatrix4(sw); e1.set(K[3]!, K[4]! * m, K[5]! * m, 'YXZ'); f.q.setFromEuler(e1).multiply(left ? FIST_L : FIST_R); f.rad = 0.006; f.on = true; const o = left ? this.R : this.L, n = left ? 1 : -1; o.p.set(n * 0.2, -0.27 - 0.1 * (1 - Math.sin(clamp(this.age / sec) * Math.PI)), -0.36).applyMatrix4(sw); o.q.copy(left ? FIST_R : FIST_L); o.rad = 0.006; o.on = true; }
    this.torch.visible = torch; if (torch) { this.L.p.set(TORCH.p[0], TORCH.p[1] - (1 - ease(this.torchK)) * 0.32, TORCH.p[2]).applyMatrix4(sw); this.L.q.copy(TORCH_Q); this.L.rad = TORCH.rad; this.L.on = this.L.flat = true; this.torch.position.copy(this.L.p); e1.set(0.03, -0.06, 0, 'YXZ'); this.torch.quaternion.setFromEuler(e1); }
    if (this.carry) this.haul(s, bx, by, breathe); this.spoon.visible = swap && this.actK >= 0.5; if (this.spoon.visible) { this.spoon.position.copy(this.R.p); this.spoon.quaternion.copy(this.R.q); }
    // ---- cases in the air
    for (const q of this.shells) if (q.life > 0) { q.life -= dt; q.v.y -= 5.5 * dt; q.o.position.addScaledVector(q.v, dt); q1.setFromEuler(e1.set(q.w.x * dt, q.w.y * dt, q.w.z * dt)); q.o.quaternion.multiply(q1); if (q.life <= 0) q.o.visible = false; }
    this.reach(v); const cm = this.cam; this.rig.matrix.copy(cam.matrixWorld); this.rig.matrixWorldNeedsUpdate = true; cm.aspect = cam.aspect; cm.fov = lerp(lerp(56, 50, s.cam), 47, aim); cm.updateProjectionMatrix(); cam.matrixWorld.decompose(cm.position, cm.quaternion, cm.scale); cm.updateMatrixWorld(); gl.render(this.scene, cm);
  }
  /** Swap what is held: down with one, up with the next. Models are fetched before a hand closes on them, and no stand-in is shown while one loads. */
  private stock(v: GameView, dt: number, carrying: string) {
    if (v.inv && v.inv.rev !== this.seen) { this.seen = v.inv.rev; for (const c of [v.inv.pockets, v.inv.rig, v.inv.backpack]) for (const i of c?.items ?? []) { const f = itemFile(i.itemId); if (f) glb(f, 4); } }
    const H = this.held, file = H && !H.real ? itemFile(H.id) : null, got = file ? !!glb(file, 5) : true, waits = !!file && !got && !glbFailed(file); if (H && file && got) this.swap(H.id); if (this.held) this.held.o.visible = !waits;
    if (this.want === (H?.id ?? '') && !waits) { if (H) { this.rise.to(1, dt); this.up = Math.min(1, this.up + dt * 4); } }
    else if (waits) { this.rise.still(); this.up = 0; } else { this.up -= dt * 6.5; this.rise.x = Math.min(this.rise.x, ease(this.up)); this.rise.v = 0; if (this.up <= 0 || !H) { this.up = 0; this.rise.still(); this.swap(this.want); this.aimK = 0; this.relK = 0; this.open = 0; this.ejected = true; if (this.kind === 'gun') this.age = 9; } }
    if (!this.torch.userData.box && glb(itemFile('item.tool.flashlight') ?? 'items/flashlight.glb')) { this.torch.removeFromParent(); this.torch = itemMesh('item.tool.flashlight', this.mats); this.torch.traverse(q => { q.frustumCulled = false; }); this.rig.add(this.torch); }
    if (carrying !== this.carryId) { this.carry?.removeFromParent(); this.carryId = carrying; this.carry = carrying ? itemMesh(carrying, this.mats) : null; if (this.carry) { this.carry.traverse(o => { o.frustumCulled = false; }); this.rig.add(this.carry); } }
  }
  private swap(id: string) { this.held?.o.removeFromParent(); this.held = id ? this.take(id) : null; if (this.held) this.rig.add(this.held.o); }
  private lq = new THREE.Quaternion(); private rightAsLeft(g: Grip) { return facing([-g.y[0], g.y[1], g.y[2]], [-g.z[0], g.z[1], g.z[2]], this.lq); }
  /** A hand that is on nothing, moved by the work it is doing. */
  private free(s: 'l' | 'r', X: number[]): Hand {
    if (s === 'l') { const b = this.B; b.p.set(FREE.p[0] + X[6]!, FREE.p[1] + X[7]!, FREE.p[2] + X[8]!).applyMatrix4(sw); b.q.copy(FREE_Q); b.rad = FREE.rad; b.on = true; return b; }
    const r = this.R; r.p.set(0.2 + X[0]!, -0.25 + X[1]!, -0.45 + X[2]!).applyMatrix4(sw); e1.set(0.1 + X[3]!, X[4]!, X[5]!, 'YXZ'); r.q.setFromEuler(e1).multiply(q2.setFromAxisAngle(v1.set(0, 1, 0), 0.35)); r.rad = this.trk?.swap ? 0.007 : 0.022; r.on = true; return r;
  }
  /** The working of a gun after a shot and during a reload: parts, and how the whole thing tips while it is done. */
  private work(g: GunSpec, H: Held, P: number[], dt: number) {
    const u = this.age / H.cool, shot = this.kind === 'gun', dry = this.kind === 'dry', t = this.age, a = this.aimK, pull = (shot || dry) ? Math.min(1, t / 0.025) * (1 - ramp(t, 0.07, 0.17)) : 0; this.part('trigger', pull); let tip = 0, roll = 0;
    if (shot && (g.act === 'semi' || g.act === 'auto')) { const back = Math.min(0.045, H.cool * 0.32), home = Math.min(0.13, H.cool * 0.9), q = t < back ? ease(t / back) : 1 - ease((t - back) / (home - back)); this.slideAt = t < home ? q : 0; if (!this.ejected && t > back * 0.7) { this.ejected = true; this.toss = true; } this.part('hammer', t < 0.012 ? 0 : 1); }
    else if (g.act === 'semi' || g.act === 'auto') { this.slideAt = 0; this.part('hammer', dry && t < 0.35 ? 1 - ramp(t, 0.02, 0.045) + ramp(t, 0.2, 0.33) : 1); }
    if (g.act === 'pump') { const q = shot ? ramp(u, 0.26, 0.45) - ramp(u, 0.52, 0.72) : 0; this.part('pump', q); this.slideAt = q; tip = q * 0.07; roll = q * 0.07; P[2] = P[2]! + (ramp(u, 0.24, 0.42) - ramp(u, 0.45, 0.7)) * (shot ? 0.014 : 0); if (shot && !this.ejected && u > 0.42) { this.ejected = true; this.toss = true; } }
    if (g.act === 'bolt') { const loading = this.open > 0 && H.single ? this.open : 0, turn = Math.max(loading, shot ? ramp(u, 0.2, 0.3) - ramp(u, 0.68, 0.79) : 0), pullB = Math.max(ramp(loading, 0.4, 1), shot ? ramp(u, 0.3, 0.44) - ramp(u, 0.52, 0.66) : 0); this.part('bolt', turn, pullB); tip = pullB * 0.05 * (1 - loading); roll = turn * -0.1 * (1 - loading); if (shot && !this.ejected && u > 0.41) { this.ejected = true; this.toss = true; } }
    if (g.act === 'lever') { const q = shot ? ramp(u, 0.2, 0.4) - ramp(u, 0.48, 0.7) : 0; this.part('lever', q); this.slideAt = q; this.part('hammer', shot ? ramp(u, 0.3, 0.42) : 1); tip = q * 0.09; roll = q * -0.06; if (shot && !this.ejected && u > 0.37) { this.ejected = true; this.toss = true; } }
    if (g.act === 'revolver') { this.drum += (this.drumAt + (this.open > 0.5 ? this.loads : 0) - this.drum) * (1 - Math.exp(-dt * 16)); this.part('drum', this.drum % (g.chambers ?? 6)); this.part('cyl', this.open); this.part('hammer', shot || dry ? (t < 0.02 ? 1 - t / 0.02 : 0) : 0); }
    if (g.act === 'break') { this.part('barrel', ease(this.open)); this.part('hammer', shot ? 0 : 1); if (this.open > 0.55 && !this.ejected) { this.ejected = true; this.toss = true; } }
    // reloading: brought in, tipped so the hands can see what they are at
    const r = this.relK, m = this.relT; let sl = this.slideAt; if (r > 0) {
      const L = g.long, z = ease(r); if (!H.single && g.act !== 'break') { const seat = Math.exp(-(((m - H.reload!.seat) / 0.022) ** 2)), pullS = ramp(m, H.reload!.work, H.reload!.work + 0.07) - ramp(m, H.reload!.work + 0.085, H.reload!.work + 0.115), late = ramp(m, 0.68, 0.8); this.add(P, L ? 0.0 : -0.045, (L ? 0.035 : 0.065) + seat * 0.012, L ? -0.015 : 0.035, (L ? 0.2 : 0.38) - late * (L ? 0.1 : 0.26), 0.12 + late * 0.1, (L ? -0.42 : -0.5) + late * (L ? 0.3 : 0.62), z); sl = Math.max(sl, pullS); this.part('mag', 0); if (m > H.reload!.work + 0.1 && !this.loaded) { this.loaded = true; this.back.v += 0.25; } }
      else { const push = Math.exp(-(((m - 0.6) / 0.06) ** 2)); if (g.act === 'pump' || g.act === 'semi') this.add(P, 0.0, 0.045 + push * 0.01, 0.0, 0.18, 0.18, -0.62, z); else if (g.act === 'revolver') this.add(P, -0.035, 0.05, 0.0, -0.18, 0.2, -0.1 - push * 0.03, z); else if (g.act === 'break') this.add(P, 0.0, 0.0, -0.02, 0.2, 0.14, -0.1, z); else if (g.act === 'lever') this.add(P, -0.03, 0.045, -0.02, 0.14, 0.32, 0.38, z); else this.add(P, -0.02, 0.02 - push * 0.008, 0.0, 0.02, 0.18, 0.12, z); }
    }
    if (this.held!.parts.has('slide')) this.part('slide', sl); P[3] = P[3]! + tip * (1 - a * 0.5); P[5] = P[5]! + roll * (1 - a * 0.4); const lens = H.parts.get('lens'); if (lens) lens.o.visible = a < 0.35;
  }
  private slideAt = 0; private toss = false;
  private add(P: number[], x: number, y: number, z: number, rx: number, ry: number, rz: number, k: number) { P[0] = P[0]! + x * k; P[1] = P[1]! + y * k; P[2] = P[2]! + z * k; P[3] = P[3]! + rx * k; P[4] = P[4]! + ry * k; P[5] = P[5]! + rz * k; }
  /** Both hands on a gun, wherever its working has taken them. */
  private hands(g: GunSpec, H: Held, reloading: boolean) {
    const h = H.hold, u = this.age / H.cool, shot = this.kind === 'gun'; if (this.toss) { this.toss = false; this.eject(g); if (g.act === 'break' && this.drumAt > 1 && /double|sawn/.test(H.id)) this.eject(g); }
    this.grip(h.right, H.rightQ, this.R); if (g.long && this.aimK > 0) { const T = h.right.flat ? AIM_GRIP : AIM_STOCK, y = h.right.y; q1.copy(gq).multiply(facing([T[0]!, y[1]!, y[2]!], [T[1]!, T[2]!, 1], q2)); this.R.q.slerp(q1, this.aimK); this.R.p.add(v1.set(T[4]!, T[3]!, 0).applyQuaternion(gq).multiplyScalar(this.aimK)); }
    this.grip(h.left!, H.leftQ, this.L, g.act === 'pump' ? 'pump' : g.act === 'break' ? 'barrel' : undefined); const mag = H.parts.get('mag'); this.bullet.visible = false;
    if (g.act === 'lever' && shot && u < 0.8) { this.grip(LEVER, H.rightQ, this.A, 'lever'); this.mix(this.R, this.A, ramp(u, 0.1, 0.2) - ramp(u, 0.7, 0.8), this.R); }
    if (g.act === 'bolt' && shot && u < 0.95) { const w = g.work!, a = this.B, p = H.parts.get('bolt')!; a.p.set(w[0] + 0.004, w[1], w[2]).applyMatrix4(p.o.matrix).applyMatrix4(it); a.q.copy(gq).multiply(BOLT_Q); a.rad = 0.0125; a.on = true; this.mix(this.R, a, ramp(u, 0.1, 0.2) - ramp(u, 0.8, 0.93), this.R); }
    if (this.relK > 0 && H.reload) {
      const R = H.reload, t = this.relT, k = ease(this.relK), a = this.path(R.left, t, this.A); v2.copy(a.p); if (mag?.m) { const held = (t > R.grab && t < R.seat) && reloading; mag.o.position.set(0, 0, 0); mag.o.quaternion.identity(); if (held) { mag.o.position.copy(v2).sub(v1.set(g.load[0] - 0.012, g.load[1] + 0.02, g.load[2])); const far = clamp(mag.o.position.length() / 0.2); if (mag.m.axis) { mag.o.quaternion.setFromAxisAngle(v1.set(1, 0, 0), (mag.m.turn ?? 0) * far); mag.o.position.add(v1.set(g.load[0], g.load[1], g.load[2])).sub(v1.applyQuaternion(mag.o.quaternion)); } } mag.o.updateMatrix(); }
      const live = reloading && (H.single || g.act === 'break') && t < R.seat && t > 0.06, side = R.right ? 'r' : 'l'; if (R.right) { const b = this.path(R.right, t, this.B); b.p.applyMatrix4(it); b.q.premultiply(gq); this.mix(this.R, b, k * (1 - ramp(this.sinceRel, 0.0, 0.14)), this.R); }
      else { const bar = g.act === 'break' ? H.parts.get('barrel') : null; if (bar) { a.p.applyMatrix4(bar.o.matrix); a.q.premultiply(q1.copy(bar.o.quaternion).slerp(q2.identity(), 0.6)); } a.p.applyMatrix4(it); a.q.premultiply(gq); this.mix(this.L, a, k * (this.sinceRel > 0 ? 1 - ramp(this.sinceRel, 0.0, 0.2) : 1), this.L); }
      if (live) { const f = side === 'r' ? this.R : this.L, s = side === 'r' ? 1 : -1; if (this.bulletKind !== g.round) { this.bulletKind = g.round; this.bullet.geometry = roundGeo(g.round); } this.bullet.visible = true; v1.set(-0.014 * s, 0.012, -0.05).applyQuaternion(f.q); this.bullet.position.copy(f.p).add(v1); q1.copy(gq); if (g.act === 'break') q1.multiply(H.parts.get('barrel')!.o.quaternion); this.bullet.quaternion.copy(q1).multiply(q2.setFromAxisAngle(v1.set(1, 0, 0), g.act === 'pump' || g.act === 'semi' ? -Math.PI / 2 + 0.35 : -Math.PI / 2)); }
    }
    const fl = shot && this.age < 0.05; this.flash.visible = fl; if (fl) { const k = 0.07 + g.kick * 0.075; this.flash.position.set(g.muzzle[0], g.muzzle[1], g.muzzle[2]).applyMatrix4(it); this.flash.quaternion.copy(gq).multiply(q1.setFromAxisAngle(v1.set(0, 0, 1), this.way * 2.4)); this.flash.scale.setScalar(k * (1 - this.age * 9)); }
  }
  /** Furniture and other loads, hugged from both sides. */
  private haul(s: St, bx: number, by: number, br: number) {
    const d = propDef(furnitureProp(this.carryId)), sc = Math.min(0.75, 1.05 / Math.max(d.w, d.d, 0.4), 0.95 / Math.max(0.4, d.h)), o = this.carry!; void s; o.scale.setScalar(sc); o.position.set(bx * 2, -0.42 - d.h * sc * 0.72 + by * 2 + br * 2, -0.55 - (d.d * sc) / 2); o.rotation.set(0, 0.06 + this.turn.x * 1.5, 0);
    for (const [f, m] of [[this.R, 1], [this.L, -1]] as const) { f.p.set(m * (d.w * sc * 0.5 + 0.02), -0.4 + by * 2, -0.6).applyMatrix4(sw); facing([m * 0.15, 0.55, -0.8], [m * 0.55, -0.3, 0.6], f.q); f.rad = 0.045; f.on = true; } this.torch.visible = false;
  }
  private wore: unknown = null;
  private reach(v: GameView) {
    if ((v.self.wear !== this.wore || !this.arms) && Arms.ready(v)) { this.wore = v.self.wear; const k = v.self.look?.body ?? 'a'; if (k !== this.armKey) { this.arms?.person.dispose(); this.arms = new Arms(this.mats, v.self.look); this.armKey = k; this.rig.add(this.arms.person.root); } this.arms!.dress(v); }
    const A = this.arms, on = !!A; for (let i = 0; i < 2; i++) { const f = i ? this.L : this.R, m = this.spare[i]!; m.visible = !on && f.on; if (m.visible) { m.position.copy(f.p); m.quaternion.copy(f.q); } } if (!this.held?.hold.gun) this.flash.visible = this.bullet.visible = false; if (!A) return;
    const g = this.held?.hold.gun, busy = this.relK > 0.3 && !!this.held?.reload?.right, away = !!g && this.kind === 'gun' && (g.act === 'bolt' || g.act === 'lever') && this.age / this.held!.cool > 0.12 && this.age / this.held!.cool < 0.9, finger = g && !busy && !away ? (this.kind === 'gun' || this.kind === 'dry' ? clamp(1 - Math.abs(this.age - 0.04) / 0.08) : 0) : -1;
    if (this.R.on) A.reach('r', this.R.p, this.R.q, this.R.rad, finger, this.R.flat); else A.rest('r'); if (this.L.on) A.reach('l', this.L.p, this.L.q, this.L.rad, -1, this.L.flat); else A.rest('l');
  }
}
/** Fingers through the loop of a lever; palm down over the knob of a bolt. */
const LEVER: Grip = { p: [0, -0.03, 0.005], y: [0, 1, 0], z: [0, 0, 1], rad: 0.014 }, BOLT_Q = facing([-0.72, 0.14, 0.58], [0.55, -0.3, 0.75], new THREE.Quaternion());
