/**
 * Dressed people and creatures: skinned meshes on a shared skeleton, animated by a small blend graph.
 * Clips are split into a lower and an upper half so hands can work while the legs keep walking.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, emoteDef, wrapAngle, type EmoteView, type EntityView, type Look } from '@threshold/shared';
import { Joints, Slot, aimed, ease } from './motion.ts';
import { SWING, actPose, heldKind, holdPose, isThrown, type Held, loadPose, swingPose, type Ctx } from './held.ts';
import { emotePose } from './emotes.ts';
import { glb, manifests, type ClipInfo, type Glb } from './art.ts';
import { itemDef } from './room.ts';
import type { Materials, SkinUniforms } from './materials.ts';

const path = (f: string, dir: string) => (f.includes('/') ? f : `${dir}/${f}`);
const skinU = (): SkinUniforms => ({ uEmK: { value: 1 }, uDark: { value: 1 }, uGl: { value: new THREE.Vector4() }, uTint: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Vector4(1, 1, 1, 0) } });

/** Worn item ids -> art model names, respirator and body suit first. */
export const wearModels = (wear: string[] | undefined): string[] => (wear ?? []).map(id => itemDef(id)?.wear?.model ?? (id.startsWith('item.pack.') ? id.slice(10) : '')).filter(Boolean);
export const bodyFile = (l: Look | undefined) => `characters/human_${l?.body === 'b' ? 'b' : 'a'}.glb`;

/** Two travelling clips were recorded a quarter turn off the way they travel. Turn them to face front once, when they are first read. */
function faceFront(c: THREE.AnimationClip) {
  if (c.userData?.front) return; const q = c.tracks.find(t => t.name === 'hips.quaternion'), p = c.tracks.find(t => t.name === 'hips.position'); if (!q) return; (c.userData ??= {}).front = true; const a = new THREE.Quaternion(), f = new THREE.Vector3(), m = new THREE.Vector3(); for (let i = 0; i < q.values.length; i += 4) m.add(f.set(0, 0, 1).applyQuaternion(a.fromArray(q.values, i)));
  const off = -Math.round(Math.atan2(m.x, m.z) / (Math.PI / 2)) * (Math.PI / 2); if (!off) return; const r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), off); for (let i = 0; i < q.values.length; i += 4) a.fromArray(q.values, i).premultiply(r).toArray(q.values, i); if (p) for (let i = 0; i < p.values.length; i += 3) f.fromArray(p.values, i).applyQuaternion(r).toArray(p.values, i);
}
const UPPER = /^(spine|chest|neck|head|jaw|shoulder|upperarm|forearm|hand|thumb|index|fingers)/;
interface Halves { up: THREE.AnimationClip; low: THREE.AnimationClip; dur: number; info: ClipInfo }
const halves = new WeakMap<Glb, Map<string, Halves>>();
export function clipsOf(g: Glb, info: Record<string, ClipInfo> = {}): Map<string, Halves> {
  let m = halves.get(g); if (m) return m; m = new Map(); halves.set(g, m);
  for (const c of g.gltf.animations) { if (/^(crouch_walk|downed_crawl)$/.test(c.name)) faceFront(c); const up = c.tracks.filter(t => UPPER.test(t.name)), low = c.tracks.filter(t => !UPPER.test(t.name)); m.set(c.name, { up: new THREE.AnimationClip(`${c.name}^`, c.duration, up), low: new THREE.AnimationClip(`${c.name}_`, c.duration, low), dur: c.duration, info: info[c.name] ?? {} }); }
  return m;
}

/** Weighted set of clips on one skeleton. Weights ease toward their targets, so every change is a crossfade. */
export class Rig {
  mixer: THREE.AnimationMixer; private a = new Map<string, { up: THREE.AnimationAction; low: THREE.AnimationAction; wu: number; wl: number; tu: number; tl: number; rate: number; phase: boolean }>();
  constructor(root: THREE.Object3D, public clips: Map<string, Halves>) { this.mixer = new THREE.AnimationMixer(root); }
  has(n: string) { return this.clips.has(n); }
  private get(n: string) {
    let e = this.a.get(n); if (e) return e; const h = this.clips.get(n)!; const mk = (c: THREE.AnimationClip) => { const x = this.mixer.clipAction(c); x.play(); x.setEffectiveWeight(0); x.paused = true; return x; };
    e = { up: mk(h.up), low: mk(h.low), wu: 0, wl: 0, tu: 0, tl: 0, rate: 1, phase: false }; this.a.set(n, e); return e;
  }
  begin() { for (const e of this.a.values()) { e.tu = e.tl = 0; } }
  /** Ask for a clip this frame. `at` (0..1) pins its time, otherwise it runs by itself. */
  play(n: string, up: number, low: number, at?: number, rate = 1) { if (!this.has(n) || (up <= 0 && low <= 0)) return; const e = this.get(n); e.tu += up; e.tl += low; const d = this.clips.get(n)!.dur; if (at !== undefined) { e.up.time = e.low.time = clamp(at, 0, 0.9999) * d; e.rate = 0; } else e.rate = rate; }
  /** How much of the legs a clip has right now. */
  low(n: string) { const e = this.a.get(n); return e ? e.low.getEffectiveWeight() : 0; }
  restart(n: string) { if (this.has(n)) { const e = this.get(n); e.up.time = e.low.time = 0; } }
  end(dt: number, fade = 0.18) {
    const k = 1 - Math.exp(-dt / (fade * 0.45)); let su = 0, sl = 0; for (const [n, e] of this.a) { e.wu += (e.tu - e.wu) * k; e.wl += (e.tl - e.wl) * k; if (e.wu < 0.002) e.wu = 0; if (e.wl < 0.002) e.wl = 0; const h = this.clips.get(n)!; if (e.rate && (e.wu || e.wl)) { let t = e.up.time + dt * e.rate; t = h.info.loop === false ? Math.min(t, h.dur * 0.999) : ((t % h.dur) + h.dur) % h.dur; e.up.time = e.low.time = t; } su += e.wu; sl += e.wl; }
    for (const e of this.a.values()) { e.up.enabled = e.wu > 0; e.low.enabled = e.wl > 0; e.up.setEffectiveWeight(su > 0 ? e.wu / su : 0); e.low.setEffectiveWeight(sl > 0 ? e.wl / sl : 0); } this.mixer.update(0);
  }
}

interface Piece { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; skel: THREE.Skeleton; own: boolean }
/** Collapse meshes that share a material into one skinned draw. */
function pieces(src: THREE.Object3D, keep: (region: string, m: THREE.SkinnedMesh) => boolean): Piece[] {
  const by = new Map<THREE.Material, THREE.SkinnedMesh[]>(); src.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const region = (m.userData.region as string | undefined) ?? m.name.replace(/_*\d*$/, ''); if (!keep(region, m)) return; const k = m.material as THREE.Material; by.set(k, [...(by.get(k) ?? []), m]); });
  return [...by.entries()].flatMap(([mat, ms]): Piece[] => { const f = ms[0]!; const lay = (m: THREE.SkinnedMesh) => Object.entries(m.geometry.attributes).map(([k, v]) => `${k}${(v as THREE.BufferAttribute).array.constructor.name}${v.normalized}${v.itemSize}`).sort().join(), one = ms.every(m => lay(m) === lay(f)); if (ms.length > 1 && one) { try { const g = mergeGeometries(ms.map(m => m.geometry), false); if (g) return [{ geo: g, mat: mat as THREE.MeshStandardMaterial, skel: f.skeleton, own: true }]; } catch { /* mismatched layouts stay separate */ } } return ms.map(m => ({ geo: m.geometry, mat: mat as THREE.MeshStandardMaterial, skel: m.skeleton, own: false })); });
}
/** Only the triangles that belong to the arms, for the first-person view. */
const armCache = new WeakMap<THREE.BufferGeometry, Map<boolean, THREE.BufferGeometry>>();
/** `tuck` ends a sleeve short of the wrist, so it sits inside a glove's cuff. */
function armsOnly(g: THREE.BufferGeometry, sk: THREE.Skeleton, tuck: boolean, reach: (side: string) => THREE.Vector3 | undefined): THREE.BufferGeometry {
  let c = armCache.get(g); if (!c) armCache.set(g, (c = new Map())); let o = c.get(tuck); if (o) return o; const cuffs = tuck ? ['l', 'r'].map(s => ({ i: sk.boneInverses[sk.bones.findIndex(b => b.name === `forearm_${s}`)], h: reach(s) })) : [], v = new THREE.Vector3(), P = g.attributes.position!; const ji = g.attributes.skinIndex!, jw = g.attributes.skinWeight!, arm = sk.bones.map(b => /^(upperarm|forearm|hand|thumb|index|fingers)/.test(b.name)), n = ji.count, ok = new Uint8Array(n);
  for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (arm[ji.getComponent(i, k)]) w += jw.getComponent(i, k); ok[i] = w > 0.55 ? 1 : 0; for (const q of cuffs) if (q.i && q.h && ok[i]) { v.fromBufferAttribute(P, i).applyMatrix4(q.i); if (v.length() < 0.5 && v.dot(q.h) / q.h.lengthSq() > 0.92) ok[i] = 0; } }
  const ix: number[] = [], s = g.index!; for (let i = 0; i < s.count; i += 3) { const a = s.getX(i), b = s.getX(i + 1), c = s.getX(i + 2); if (ok[a] && ok[b] && ok[c]) ix.push(a, b, c); }
  o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]!); o.setIndex(ix); c.set(tuck, o); return o;
}

/** Tall boots end inside the trouser leg when a suit or trousers are worn over them. */
const shortCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function anklesOnly(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  let o = shortCache.get(g); if (o) return o; const P = g.attributes.position!, v = new THREE.Vector3(), s = g.index!, ix: number[] = [], low = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) low[i] = v.fromBufferAttribute(P, i).applyMatrix4(m).y < 0.16 ? 1 : 0;
  for (let i = 0; i < s.count; i += 3) { const a = s.getX(i), b = s.getX(i + 1), c = s.getX(i + 2); if (low[a] && low[b] && low[c]) ix.push(a, b, c); }
  o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]!); o.setIndex(ix); o.morphAttributes = g.morphAttributes; o.morphTargetsRelative = g.morphTargetsRelative; shortCache.set(g, o); return o;
}

/** The other way about: a boot worn outside the trousers needs nothing of them below its top. */
const tallCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function tuckedIn(g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry {
  let o = tallCache.get(g); if (o) return o; const P = g.attributes.position!, v = new THREE.Vector3(), s = g.index!, ix: number[] = [], up = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) up[i] = v.fromBufferAttribute(P, i).applyMatrix4(m).y > 0.36 ? 1 : 0;
  for (let i = 0; i < s.count; i += 3) { const a = s.getX(i), b = s.getX(i + 1), c = s.getX(i + 2); if (up[a] || up[b] || up[c]) ix.push(a, b, c); }
  o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]!); o.setIndex(ix); tallCache.set(g, o); return o;
}

/** Clothes are cut for body a and carry a second fit for body b as their first morph target. */
const fitCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function fitB(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const d = g.morphAttributes.position?.[0]; if (!d) return g; let o = fitCache.get(g); if (o) return o; const P = g.attributes.position!, a = new Float32Array(P.count * 3), rel = g.morphTargetsRelative;
  for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) a[i * 3 + k] = d.getComponent(i, k) + (rel ? P.getComponent(i, k) : 0);
  o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'position' ? new THREE.BufferAttribute(a, 3) : g.attributes[k]!); o.setIndex(g.index); fitCache.set(g, o); return o;
}

const SKIN_LIGHT = [0.9, 0.56, 0.42], SKIN_DARK = [0.17, 0.088, 0.055]; // the skin maps are neutral: this carries the hue
/** What a body is told each frame. Velocity is measured, in its own frame. */
export interface PoseIn {
  t: number; dt: number; vf: number; vs: number; crouch: boolean; state: string; pitch: number; act: string | null; swing: number; camera: boolean; id: boolean; light: boolean; hiding: boolean; talking: number; wrong?: boolean | undefined;
  /** where it faces in the room */ yaw?: number; /** in the hand */ item?: string | null; /** what is being eaten, drunk or read */ using?: string | null; /** feet above the floor */ up?: number; emote?: EmoteView | undefined;
  /** furniture between the hands: its size, how far its near side is, whether it is turned end on, and whether somebody has the other end. Only one of the two draws it. */
  haul?: { w: number; h: number; d: number; z: number; turn: boolean; mate: boolean } | null;
}
export class Person {
  root = new THREE.Group(); twin = new THREE.Group(); rig: Rig; u: SkinUniforms = skinU(); private skinTint = { value: new THREE.Color(1, 1, 1) }; private bones = new Map<string, THREE.Bone>(); private meshes: THREE.SkinnedMesh[] = []; private twins: THREE.SkinnedMesh[] = []; private mats: THREE.ShaderMaterial[] = []; private own: THREE.BufferGeometry[] = []; private skels = new Map<string, THREE.Skeleton>(); private inner: THREE.Object3D;
  phase = Math.random(); key = ''; vf = 0; vs = 0; private run = 0; private crouch = 0; private actName = ''; private swingAt = -9; private last = 'alive'; private changed = -9; private headYaw = 0; private pitch = 0; private lean = 0; private second = false; private j: Joints; private gesture = new Slot(); hold: THREE.Object3D | null = null; holdId = ''; lampFile = '';
  constructor(body: Glb, anims: Glb, private m: Pick<Materials, 'textured' | 'drop'>, private arms = false) {
    this.inner = cloneSkinned(body.gltf.scene); this.inner.rotation.y = Math.PI; const drop: THREE.Object3D[] = []; this.inner.traverse(o => { if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone); if ((o as THREE.Mesh).isMesh) drop.push(o); }); for (const d of drop) d.removeFromParent(); this.root.add(this.inner); this.rig = new Rig(this.inner, clipsOf(anims, manifests.characters?.clips)); this.j = new Joints(this.bones);
  }
  bone(n: string) { return this.bones.get(n); }
  /** Everything needed for this outfit is in memory. */
  static ready(look: Look | undefined, models: string[]): boolean { const c = manifests.characters; if (!c) return false; let ok = !!glb(bodyFile(look), 3) && !!glb('characters/anims.glb', 3); for (const m of models) { const w = c.wear?.[m]; if (w && !glb(path(w.file, 'characters'), 3)) ok = false; } return ok; }
  dress(look: Look | undefined, models: string[]) {
    const key = `${look?.body}${look?.skin}${models.join()}`; if (key === this.key) return; this.key = key; this.second = look?.body === 'b'; this.strip(); const c = manifests.characters!, body = glb(bodyFile(look))!; const worn = models.map(n => ({ n, w: c.wear?.[n] })).filter(x => x.w && glb(path(x.w.file, 'characters'))), hide = new Set(worn.flatMap(x => x.w!.hides ?? []));
    const t = clamp(look?.skin ?? 0.4), c3 = [0, 1, 2].map(i => SKIN_LIGHT[i]! * (SKIN_DARK[i]! / SKIN_LIGHT[i]!) ** t); this.skinTint.value.setRGB(c3[0]!, c3[1]!, c3[2]!); this.root.scale.setScalar(0.95 + 0.1 * (look?.height ?? 0.5));
    this.add(body, r => !hide.has(r), true); const over = worn.some(x => x.w!.over); const gloved = worn.some(x => /hand|glove/.test(x.w!.slot)); for (const x of worn) this.add(glb(path(x.w!.file, 'characters'))!, () => true, false, gloved && x.w!.slot === 'body', x.w!.slot === 'feet' && !x.w!.over && worn.some(y => y.w!.slot === 'body'), over && x.w!.slot === 'body');
  }
  private add(g: Glb, keep: (r: string) => boolean, skin: boolean, tuck = false, short = false, boots = false) {
    for (const p of pieces(g.gltf.scene, keep)) {
      const own = !skin && this.second ? fitB(p.geo) : p.geo, isSkin = skin && /^skin/.test(p.mat.name), u: SkinUniforms = { ...this.u, uTint: isSkin ? this.skinTint : this.u.uTint }, mat = this.m.textured(p.mat, { skin: u }); this.mats.push(mat); if (p.own) this.own.push(p.geo); const id = p.skel.bones.map(b => b.name).join(); let sk = this.skels.get(id); if (!sk) { sk = new THREE.Skeleton(p.skel.bones.map(b => this.bones.get(b.name) ?? this.bones.get('root')!), p.skel.boneInverses); this.skels.set(id, sk); }
      const geo = this.arms ? armsOnly(own, p.skel, tuck, s => this.bones.get(`hand_${s}`)?.position) : boots ? tuckedIn(own, p.skel.boneInverses[Math.max(0, p.skel.bones.findIndex(b => b.name === 'root'))]!) : short ? anklesOnly(own, p.skel.boneInverses[Math.max(0, p.skel.bones.findIndex(b => b.name === 'root'))]!) : own; if (geo.index && !geo.index.count) continue; const a = new THREE.SkinnedMesh(geo, mat); a.bind(sk, new THREE.Matrix4()); a.frustumCulled = false; this.inner.add(a); this.meshes.push(a); if (!this.arms) { const b = new THREE.SkinnedMesh(geo, mat); b.bindMode = THREE.DetachedBindMode; b.bind(sk, new THREE.Matrix4()); b.frustumCulled = false; b.matrixAutoUpdate = false; this.twins.push(b); this.twin.add(b); }
    }
  }
  private strip() { for (const x of [...this.meshes, ...this.twins]) x.removeFromParent(); for (const x of this.mats) this.m.drop(x); for (const g of this.own) g.dispose(); for (const s of this.skels.values()) s.dispose(); this.meshes = []; this.twins = []; this.mats = []; this.own = []; this.skels.clear(); }
  /** The second image of someone standing in a doorway: same bones, seen from the room next door. */
  placeTwin(x: number, y: number, z: number, yaw: number) { this.root.updateMatrixWorld(true); const s = this.inner, inv = new THREE.Matrix4().copy(s.matrixWorld).invert(), t = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), this.root.scale).multiply(s.matrix); for (const m of this.twins) { m.bindMatrixInverse.copy(inv); m.matrix.copy(t); } }

  /** Third-person state for this frame. */
  pose(o: PoseIn) {
    const r = this.rig, dt = o.dt, k = 1 - Math.exp(-dt * 10); this.vf += (o.vf - this.vf) * k; this.vs += (o.vs - this.vs) * k; this.crouch += ((o.crouch ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 8)); if (o.state !== this.last) { if (this.last === 'downed' && o.state === 'alive') { r.restart('get_up'); this.changed = o.t; } if (o.state === 'dead') r.restart('death'); this.last = o.state; }
    r.begin(); const sp = Math.hypot(this.vf, this.vs), spd = (n: string, d: number) => r.clips.get(n)?.info.speed ?? d, dur = (n: string) => r.clips.get(n)?.dur ?? 1, first = (...n: string[]) => n.find(x => r.has(x)) ?? 'idle'; let walking = false;
    if (o.state === 'dead') { if (r.has('death')) r.play('death', 1, 1); else r.play('idle', 1, 1); } else if (o.state === 'downed') { const m = clamp(sp / 0.1); if (r.has('downed_idle')) { r.play('downed_idle', 1 - m, 1 - m); r.play(first('downed_crawl', 'downed_idle'), m, m, undefined, clamp(sp / Math.max(0.2, spd('downed_crawl', 0.5)), 0.3, 2)); } else r.play('idle', 1, 1); }
    else if (o.t - this.changed < dur('get_up') && r.has('get_up')) r.play('get_up', 1, 1);
    else if (o.hiding && r.has('hide_idle')) r.play('hide_idle', 1, 1);
    else { walking = true; this.gait(o, sp); }
    // The mixer only writes a bone when its value changes, so in a still pose last frame's tilt would stay on and be added to again. Take it off first.
    if (!walking) this.hip += (0 - this.hip) * k; this.inner.rotation.y = Math.PI + this.hip; this.j.restore(); r.end(dt); this.after(o, sp); if (this.j.ok && walking) this.steps(o, sp); this.layers(o, sp); this.j.done();
  }
  private dir = 0; private back = false; private hip = 0; private stand = 0; private spin: { from: number; t: number } | null = null; private askew = 0; private reach = 1; private feetYaw = [0, 0]; private dip = 0; private dipV = 0; private air = 0; private lastUp = 0;
  /** Legs. There is one stride, walked forwards or backwards; the hips turn towards where the body is going and the feet make up the rest, so a sidestep is a real step. */
  private gait(o: PoseIn, sp: number) {
    const r = this.rig, dt = o.dt, info = (n: string) => ({ v: r.clips.get(n)?.info.speed ?? 1.3, d: r.clips.get(n)?.dur ?? 1 }), cw = r.has('crouch_walk') ? this.crouch : 0, move = clamp(sp / 0.45), yaw = o.yaw ?? 0;
    if (sp > 0.25) { const th = Math.atan2(this.vs, this.vf); this.dir = th; this.back = Math.abs(th) > (this.back ? 1.75 : 2.05); }
    const along = this.back ? wrapAngle(this.dir + Math.PI) : this.dir; // the way the toes would point if the hips turned all the way
    this.run += ((this.back ? 0 : clamp((sp - 2.75) / 1.1)) - this.run) * (1 - Math.exp(-dt * 7)); const run = this.run * (1 - cw);
    // standing, the feet stay put while the body turns over them, until it is too far and they step round
    if (sp > 0.25) { const lim = o.haul ? 0.35 : 0.85, to = clamp(along, -lim, lim); this.hip += (to - this.hip) * (1 - Math.exp(-dt * 9)); this.stand = yaw + this.hip; this.spin = null; this.askew = 0; }
    else {
      let off = wrapAngle(this.stand - yaw); if (Math.abs(off) > 1.25) { off = Math.sign(off) * 1.25; this.stand = yaw + off; } this.askew = Math.abs(off) > 0.22 ? this.askew + dt : 0;
      if (!this.spin && (Math.abs(off) > 0.8 || this.askew > 0.55)) { this.spin = { from: this.stand, t: 0 }; this.askew = 0; }
      if (this.spin) { this.spin.t += dt / 0.46; const d = wrapAngle(yaw - this.spin.from); this.stand = this.spin.from + d * ease(this.spin.t); const lead = d > 0 ? 0 : 1; this.feetYaw[lead] = this.spin.from + d * ease(this.spin.t / 0.55) - this.stand; this.feetYaw[1 - lead] = this.spin.from + d * ease((this.spin.t - 0.45) / 0.55) - this.stand; if (this.spin.t >= 1) { this.spin = null; this.feetYaw = [0, 0]; } }
      this.hip = wrapAngle(this.stand - yaw);
    }
    const W: [string, number][] = [['walk', (1 - run) * (1 - cw)], ['run', run], ['crouch_walk', cw]]; let len = 0, sum = 0; for (const [n] of W) { const w = r.low(n), i = info(n); len += w * i.v * i.d; sum += w / i.d; }
    // faster than the clip was walked: some of it is longer steps, the rest quicker ones
    const ratio = len > 0.05 && sum > 0.05 ? sp / (len * Math.max(sum, 0.6)) : 1; this.reach += (clamp(ratio ** 0.5, 0.6, 1.5) - this.reach) * (1 - Math.exp(-dt * 12)); this.phase = (((this.phase + (this.back ? -1 : 1) * Math.min(2.6, sp / Math.max(0.35, len * this.reach)) * dt) % 1) + 1) % 1;
    const busy = this.upper(o); r.play('idle', (1 - move) * (1 - cw) * (1 - busy), (1 - move) * (1 - cw)); r.play(r.has('crouch_idle') ? 'crouch_idle' : 'idle', (1 - move) * cw * (1 - busy), (1 - move) * cw); for (const [n, w] of W) r.play(n, w * move * (1 - busy), w * move, this.phase);
  }
  /** Put the feet where the ground speed, the way of travel, a turn on the spot or a jump wants them. */
  private steps(o: PoseIn, sp: number) {
    const j = this.j, dt = o.dt, up = o.up ?? 0, vy = dt > 0 ? (up - this.lastUp) / dt : 0, fly = up > 0.02 && Math.abs(vy) > 0.4; this.lastUp = up; if (!fly && this.air > 0.6 && vy <= 0.05) this.dipV = -1.7; this.air += ((fly ? 1 : 0) - this.air) * (1 - Math.exp(-dt * (fly ? 13 : 20))); for (let n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n, i = 0; i < n; i++) { this.dipV += (-190 * this.dip - 19 * this.dipV) * h; this.dip += this.dipV * h; }
    const m = clamp(sp / 0.45), along = this.back ? wrapAngle(this.dir + Math.PI) : this.dir, rest = clamp(wrapAngle(along - this.hip), -1.1, 1.1) * m, S = 1 + (this.reach - 1) * m, sn = Math.sin(rest), cs = Math.cos(rest), A = this.air, f = { l: j.foot('l'), r: j.foot('r') }, z0 = 0.01, spin = this.spin;
    const drop = -0.045 * Math.max(0, S - 1) * m + clamp(this.dip, -0.16, 0.05) - (spin ? 0.02 * Math.sin(clamp(spin.t) * Math.PI) : 0); if (Math.abs(drop) > 1e-4) j.touch('hips')!.position.y += drop;
    (['l', 'r'] as const).forEach((s, i) => { const q = f[s], dz = (q.p.z - z0) * S, a = this.feetYaw[i]!, sg = s === 'l' ? 1 : -1; q.p.x = q.p.x * (1 + 0.25 * Math.abs(sn)) + dz * sn; q.p.z = z0 + dz * cs; if (spin) { const x = q.p.x, z = q.p.z, c = Math.cos(a), d = Math.sin(a) , w = i === (wrapAngle((o.yaw ?? 0) - spin.from) > 0 ? 0 : 1) ? spin.t / 0.55 : (spin.t - 0.45) / 0.55; q.p.x = x * c + z * d; q.p.z = z * c - x * d; q.p.y += 0.07 * Math.sin(clamp(w) * Math.PI); q.q.premultiply(Q.setFromAxisAngle(Y1, a)); } if (A > 0.01) { q.p.y += (sg > 0 ? 0.12 : 0.2) * A; q.p.z += (sg > 0 ? 0.1 : -0.12) * A; q.q.multiply(Q.setFromAxisAngle(X1, (sg > 0 ? 0.25 : 0.6) * A)); } });
    for (const s of ['l', 'r'] as const) j.leg(s, f[s].p, f[s].q, 1); if (A > 0.02) { j.turn('spine', 0.1 * A, 0, 0); j.turn('upperarm_l', 0, 0, 0.4 * A); j.turn('upperarm_r', 0, 0, -0.4 * A); }
  }
  /** The few upper-body clips still used as they are. */
  private upper(o: PoseIn): number { if (o.talking > 0.15 && !o.item && !o.haul && !o.act && this.rig.has('talk')) { this.rig.play('talk', 0.6, 0); return 0.6; } return 0; }
  /** Looking where the head looks, leaning into speed, breathing. */
  private after(o: PoseIn, sp: number) {
    const add = (n: string, x: number, y: number, z: number) => this.j.turn(n, x, y, z), lag = o.wrong ? 2.2 : 12; this.pitch += (clamp(o.pitch, -1.1, 1.1) - this.pitch) * (1 - Math.exp(-o.dt * lag)); this.lean += (clamp(this.vf * 0.022, -0.06, 0.12) - this.lean) * (1 - Math.exp(-o.dt * 5)); this.bank += (clamp(-this.vs * 0.022, -0.07, 0.07) - this.bank) * (1 - Math.exp(-o.dt * 5));
    if (o.state !== 'alive') return; const p = -this.pitch, y = -this.hip; add('spine', this.lean, y * 0.4, -this.bank); add('chest', 0, y * 0.6, 0); add('spine', p * 0.12, 0, 0); add('chest', p * 0.18, 0, 0); add('neck', p * 0.25, 0, 0); add('head', p * 0.4, 0, 0); if (!o.wrong) { const b = Math.sin(o.t * (1.5 + sp * 0.5)) * (0.012 + 0.012 * clamp(sp / 4)); add('chest', -b, 0, 0); add('shoulder_l', 0, 0, b * 0.8); add('shoulder_r', 0, 0, -b * 0.8); } else add('head', 0, 0.35 * Math.sin(o.t * 0.31) * Math.sin(o.t * 1.13), 0.16);
  }
  private bank = 0; private holding = new Slot(); private doing = new Slot(); private had: string | null = null; private threw = false; private actAt = 0;
  /** Aimed poses laid over the clips: hands and feet go where they are needed. */
  private layers(o: PoseIn, sp: number) {
    this.j.facing = -this.hip; if (!this.j.ok || o.wrong) return; const t = o.t, still = 1 - clamp((sp - 0.15) / 0.5), up = o.state === 'alive' && !o.hiding, e = up ? o.emote : undefined, d = emoteDef(e?.id), item = o.item ?? null;
    if (o.swing !== this.swingAt) { this.swingAt = o.swing; this.threw = isThrown(this.had) || isThrown(item); } if (o.act !== this.actName) { this.actName = o.act ?? ''; this.actAt = t; } this.had = item;
    const kind = item ? heldKind(item) : o.light ? 'light' : null, sw = t - o.swing, c: Ctx = { t, pitch: this.pitch, walk: clamp(sp / 1.2), run: clamp((sp - 2.9) / 1), phase: this.phase, up: o.camera, talking: o.talking, shot: sw, crouch: this.crouch }, H = o.haul;
    const y0 = H ? clamp(0.92 - H.h * 0.4, 0.34, 0.68) : 0, hold = !up ? null : H ? `load${H.w}${H.turn}` : kind ? `${kind}${o.camera ? '^' : ''}${kind === 'radio' && o.talking > 0.12 ? '~' : ''}` : null; this.holding.want(hold, () => (H ? loadPose(H.w, H.h, H.z, y0, c, H.mate) : kind ? holdPose(kind, c) : {}), t, t, 0.26);
    const hit = up && !H && sw >= 0 && sw < SWING ? swingPose(kind ?? 'melee', sw, this.threw) : null, act = up && !H && !o.camera ? o.act : null, A = this.actName, u0 = this.actAt;
    if (hit) this.doing.want(`hit${o.swing}`, u => swingPose(kind ?? 'melee', u, this.threw) ?? {}, t, o.swing, 0.05);
    else if (act === 'rest') this.doing.want('rest', u => emotePose('sit', u, { pitch: 0, busy: false }), t, u0, 0.3); else if (act && actPose(act, 0, c, null)) this.doing.want(`${act}${u0}`, u => actPose(A, u, c, o.using ?? null) ?? {}, t, u0, 0.24);
    else if (up && o.id && !H) this.doing.want('id', u => ({ r: aimed({ at: [0.15, 1.42, 0.44], f: [-0.2, 0.95, 0.1], p: [0, 0, 1], el: [0.7, -0.9, 0], curl: 0.6, idx: 0.3 }, 0), head: [-0.03, 0, 0.03 * Math.sin(u)] }), t); else this.doing.want(null, null, t);
    // a whole-body emote needs both hands: whatever they held is put away for the length of it
    const g = { pitch: this.pitch, busy: !!kind }; this.gesture.want(e && d ? `${e.id}@${e.at}` : null, e && d ? u => emotePose(e.id, u, g) : null, t, e?.at, d?.walk ? 0.2 : 0.28);
    this.holding.run(this.j, t, o.dt, 1); this.doing.run(this.j, t, o.dt, still); this.gesture.run(this.j, t, o.dt, still); const free = !!act && /^(search|revive|craft|rest)$/.test(act);
    if (this.hold && !H) { if (A === 'read' && this.doing.w > 0.3 && act) this.j.pin(this.hold, [0, 1.245, 0.37], PAGE); else this.seat(this.hold, kind); }
    if (this.hold && !H) this.hold.visible = !(d && !d.walk && this.gesture.w > 0.4) && !(free && this.doing.w > 0.5) && !(this.threw && sw > 0.15 && sw < 0.55); else if (this.hold && H) { this.hold.visible = true; this.hold.position.set(0, y0 + Math.sin(this.phase * Math.PI * 4) * 0.008 * c.walk, -(H.z + H.d / 2)); this.hold.rotation.set(0, H.turn ? Math.PI / 2 : 0, 0); }
  }
  /** Where a thing sits against the palm: cans and bars out in the fingers, cans of fuel by the handle. */
  private seat(o: THREE.Object3D, k: Held | null) { const b = o.userData.box as THREE.Box3 | undefined; o.quaternion.identity(); o.position.set(b && k === 'small' ? -Math.min(0.045, b.max.x * 0.9) : 0, b && k === 'hang' && b.max.y > 0.1 ? 0.02 - b.max.y : b && k === 'small' ? 0.015 : 0, b && k === 'small' ? -0.02 : 0); }
  /** Put something in the hand, or furniture in front. */
  grip(item: string | null, load: string | null, make: (id: string) => THREE.Object3D, rev: string | number = '') {
    const k = `${load ?? item ?? ''}${rev}`; if (this.holdId === k) return; this.hold?.removeFromParent(); this.holdId = k; const n = load ?? item; this.hold = n ? make(n) : null; if (!this.hold) return;
    if (load) this.root.add(this.hold); else this.bone('attach_hand_r')?.add(this.hold);
  }
  dispose() { this.strip(); this.root.removeFromParent(); this.twin.removeFromParent(); this.hold?.removeFromParent(); }
}

const PAGE = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, Math.PI, 0)), Q = new THREE.Quaternion(), X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0);

// ------------------------------------------------------------------------------------------------ creatures
export interface CreatureEntry { file: string; forward?: string; clips?: Record<string, ClipInfo & { hit?: number }>; height?: number; scale?: number; light?: { joint?: string; at?: number[]; color?: string; intensity?: number; range?: number }; states?: Record<string, string>; centre?: number[]; still?: boolean }
export const creatureEntry = (def: string): CreatureEntry | null => { const c = manifests.creatures as Record<string, CreatureEntry> | null; return c?.[def] ?? c?.[def.replace(/^entity\./, '')] ?? null; };
export const creatureGlb = (def: string): Glb | null => { const c = creatureEntry(def); return c ? glb(path(c.file, 'creatures'), 3) : null; };
export class Creature {
  root = new THREE.Group(); twin = new THREE.Group(); u: SkinUniforms = skinU(); rig: Rig; private mats: THREE.ShaderMaterial[] = []; private inner: THREE.Object3D; private phase = Math.random(); private run = 0; private v = 0; private one = ''; private oneAt = -9; private state = ''; ms: THREE.Mesh[] = [];
  constructor(g: Glb, public entry: CreatureEntry, m: Materials) {
    this.inner = cloneSkinned(g.gltf.scene); if (entry.forward !== '-z') this.inner.rotation.y = Math.PI; this.root.add(this.inner); this.rig = new Rig(this.inner, clipsOf(g, entry.clips)); this.inner.traverse(o => { const s = o as THREE.SkinnedMesh; if (!(s as THREE.Mesh).isMesh) return; const mat = m.textured(s.material as THREE.MeshStandardMaterial, { skin: this.u }); this.mats.push(mat); s.material = mat; s.frustumCulled = false; this.ms.push(s); }); this.m = m;
  }
  private m: Materials;
  /** `step` holds the pose back to a lower rate, the way bad footage does. */
  pose(ev: EntityView, t: number, dt: number, speed: number, near: number, held: boolean) {
    const r = this.rig, C = r.clips, spd = (n: string, d: number) => C.get(n)?.info.speed ?? d, dur = (n: string) => C.get(n)?.dur ?? 1; this.v += (speed - this.v) * (1 - Math.exp(-dt * 8));
    if (ev.state !== this.state) { if (ev.state === 'dead') r.restart('die'); this.state = ev.state; } if (ev.state === 'hunting' && near < 1.7 && t - this.oneAt > dur('attack') + 0.25 && r.has('attack')) { this.one = 'attack'; this.oneAt = t; r.restart('attack'); }
    r.begin(); const pick = (...n: string[]) => n.find(x => r.has(x)) ?? 'idle';
    if (ev.state === 'dead') r.play(pick('die', 'stunned'), 1, 1); else if (ev.state === 'stunned') r.play(pick('stunned'), 1, 1); else if (this.one && t - this.oneAt < dur(this.one)) r.play(this.one, 1, clamp(1 - this.v), undefined);
    else { const mv = spd('move', 1.2), hv = spd('hunt', 3.2); this.run += (clamp((this.v - mv * 1.2) / Math.max(0.3, hv - mv * 1.2)) - this.run) * (1 - Math.exp(-dt * 6)); const m = clamp(this.v / (mv * 0.5)), h = r.has('hunt') ? (ev.state === 'hunting' ? Math.max(this.run, 0.25) : this.run) : 0; const st = (1 - h) * mv * dur('move') + h * hv * dur('hunt'); this.phase = (this.phase + (this.v * dt) / Math.max(0.2, st)) % 1; const idle = ev.state === 'alerted' && this.entry.states?.watched ? pick(this.entry.states.watched) : 'idle'; r.play(idle, 1 - m, 1 - m); r.play(pick('move', 'idle'), m * (1 - h), m * (1 - h), this.phase); r.play(pick('hunt', 'move'), m * h, m * h, this.phase); }
    if (ev.state !== 'dead' && this.one && t - this.oneAt < dur(this.one) && this.v > 0.2) { const h = pick('hunt', 'move'); this.phase = (this.phase + (this.v * dt) / Math.max(0.2, spd(h, 2) * dur(h))) % 1; r.play(h, 0, clamp(this.v), this.phase); }
    if (!held) r.end(dt, 0.16);
  }
  joint(n: string) { return this.inner.getObjectByName(n); }
  dispose() { this.root.removeFromParent(); this.twin.removeFromParent(); for (const x of this.mats) this.m.drop(x); }
}
