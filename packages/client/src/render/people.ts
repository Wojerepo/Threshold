/**
 * Dressed people and creatures: skinned meshes on a shared skeleton, animated by a small blend graph.
 * Clips are split into a lower and an upper half so hands can work while the legs keep walking.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, type EntityView, type Look } from '@threshold/shared';
import { glb, manifests, type ClipInfo, type Glb } from './art.ts';
import { itemDef } from './room.ts';
import type { Materials, SkinUniforms } from './materials.ts';

const path = (f: string, dir: string) => (f.includes('/') ? f : `${dir}/${f}`);
const skinU = (): SkinUniforms => ({ uEmK: { value: 1 }, uDark: { value: 1 }, uGl: { value: new THREE.Vector4() }, uTint: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Vector4(1, 1, 1, 0) } });

/** Worn item ids -> art model names, respirator and body suit first. */
export const wearModels = (wear: string[] | undefined): string[] => (wear ?? []).map(id => itemDef(id)?.wear?.model ?? (id.startsWith('item.pack.') ? id.slice(10) : '')).filter(Boolean);
export const bodyFile = (l: Look | undefined) => `characters/human_${l?.body === 'b' ? 'b' : 'a'}.glb`;

const UPPER = /^(spine|chest|neck|head|jaw|shoulder|upperarm|forearm|hand|thumb|index|fingers)/;
interface Halves { up: THREE.AnimationClip; low: THREE.AnimationClip; dur: number; info: ClipInfo }
const halves = new WeakMap<Glb, Map<string, Halves>>();
export function clipsOf(g: Glb, info: Record<string, ClipInfo> = {}): Map<string, Halves> {
  let m = halves.get(g); if (m) return m; m = new Map(); halves.set(g, m);
  for (const c of g.gltf.animations) { const up = c.tracks.filter(t => UPPER.test(t.name)), low = c.tracks.filter(t => !UPPER.test(t.name)); m.set(c.name, { up: new THREE.AnimationClip(`${c.name}^`, c.duration, up), low: new THREE.AnimationClip(`${c.name}_`, c.duration, low), dur: c.duration, info: info[c.name] ?? {} }); }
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
export class Person {
  root = new THREE.Group(); twin = new THREE.Group(); rig: Rig; u: SkinUniforms = skinU(); private skinTint = { value: new THREE.Color(1, 1, 1) }; private bones = new Map<string, THREE.Bone>(); private meshes: THREE.SkinnedMesh[] = []; private twins: THREE.SkinnedMesh[] = []; private mats: THREE.ShaderMaterial[] = []; private own: THREE.BufferGeometry[] = []; private skels = new Map<string, THREE.Skeleton>(); private inner: THREE.Object3D;
  phase = Math.random(); key = ''; vf = 0; vs = 0; private run = 0; private crouch = 0; private actName = ''; private swingAt = -9; private last = 'alive'; private changed = -9; private headYaw = 0; private pitch = 0; private lean = 0; private second = false; hold: THREE.Object3D | null = null; holdId = ''; lampFile = '';
  constructor(body: Glb, anims: Glb, private m: Pick<Materials, 'textured' | 'drop'>, private arms = false) {
    this.inner = cloneSkinned(body.gltf.scene); this.inner.rotation.y = Math.PI; const drop: THREE.Object3D[] = []; this.inner.traverse(o => { if ((o as THREE.Bone).isBone) this.bones.set(o.name, o as THREE.Bone); if ((o as THREE.Mesh).isMesh) drop.push(o); }); for (const d of drop) d.removeFromParent(); this.root.add(this.inner); this.rig = new Rig(this.inner, clipsOf(anims, manifests.characters?.clips));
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

  /** Third-person state for this frame. Velocity is measured, in the body's own frame. */
  pose(o: { t: number; dt: number; vf: number; vs: number; crouch: boolean; state: string; pitch: number; act: string | null; swing: number; camera: boolean; film: boolean; id: boolean; carrying: boolean; hands: 'gun' | 'long' | 'melee' | 'thrust' | 'other' | null; light: boolean; hiding: boolean; talking: number; wrong?: boolean }) {
    const r = this.rig, dt = o.dt, k = 1 - Math.exp(-dt * 10), C = r.clips; this.vf += (o.vf - this.vf) * k; this.vs += (o.vs - this.vs) * k; this.crouch += ((o.crouch ? 1 : 0) - this.crouch) * (1 - Math.exp(-dt * 8)); if (o.state !== this.last) { if (this.last === 'downed' && o.state === 'alive') { r.restart('get_up'); this.changed = o.t; } if (o.state === 'dead') r.restart('death'); this.last = o.state; }
    r.begin(); const sp = Math.hypot(this.vf, this.vs), spd = (n: string, d: number) => C.get(n)?.info.speed ?? d, dur = (n: string) => C.get(n)?.dur ?? 1, first = (...n: string[]) => n.find(x => r.has(x)) ?? 'idle';
    if (o.state === 'dead') { if (r.has('death')) r.play('death', 1, 1); else r.play('idle', 1, 1); } else if (o.state === 'downed') { const m = clamp(sp / 0.4); if (r.has('downed_idle')) { r.play('downed_idle', 1 - m, 1 - m); r.play(first('downed_crawl', 'downed_idle'), m, m, undefined, clamp(sp / Math.max(0.2, spd('downed_crawl', 0.5)), 0.3, 2)); } else r.play('idle', 1, 1); }
    else if (o.t - this.changed < dur('get_up') && r.has('get_up')) r.play('get_up', 1, 1);
    else if (o.hiding && r.has('hide_idle')) r.play('hide_idle', 1, 1);
    else {
      const walkV = spd('walk', 1.4), runV = spd('run', 3.6), cw = r.has('crouch_walk') ? this.crouch : 0; this.run += (clamp((sp - walkV * 1.25) / Math.max(0.5, runV * 0.85 - walkV * 1.25)) * (this.vf > -0.3 ? 1 : 0) - this.run) * k; const move = clamp(sp / (walkV * 0.45)), run = this.run * (1 - cw);
      // which way the legs go: forward/back share a stride, sideways steps blend in by direction
      const f = Math.abs(this.vf) / Math.max(sp, 0.01), side = r.has('strafe_l') && r.has('strafe_r') ? 1 - f : 0, back = this.vf < -0.15 * sp; const wkName = back ? first('walk_back', 'walk') : 'walk', stName = this.vs > 0 ? 'strafe_l' : 'strafe_r', rev = back && wkName === 'walk' ? -1 : 1;
      const W: [string, number][] = [[wkName, (1 - run) * (1 - side) * (1 - cw)], ['run', run * (1 - side * 0.5)], [stName, side * (1 - run * 0.5) * (1 - cw)], ['crouch_walk', cw]]; let stride = 0; for (const [n, w] of W) if (w > 0 && r.has(n)) stride += w * spd(n, n === 'run' ? runV : walkV) * dur(n);
      this.phase = (((this.phase + (sp * dt * rev) / Math.max(0.3, stride)) % 1) + 1) % 1; // one cycle per stride length covered: feet stay where they land
      const busy = this.upper(o); r.play('idle', (1 - move) * (1 - cw) * (1 - busy), (1 - move) * (1 - cw)); r.play(first('crouch_idle', 'idle'), (1 - move) * cw * (1 - busy), (1 - move) * cw); for (const [n, w] of W) r.play(n, w * move * (1 - busy), w * move, this.phase);
    }
    // The mixer only writes a bone when its value changes, so in a still pose last frame's tilt would stay on and be added to again. Take it off first.
    for (const [b, was] of this.tilted) b.quaternion.copy(was); r.end(dt); this.after(o, sp);
  }
  private upper(o: { t: number; act: string | null; swing: number; camera: boolean; film: boolean; id: boolean; carrying: boolean; hands: string | null; vf: number; talking: number }): number {
    const r = this.rig, pick = (...n: string[]) => n.find(x => r.has(x)); let n: string | undefined, w = 1; const sw = o.t - o.swing;
    if (o.swing !== this.swingAt) { this.swingAt = o.swing; for (const x of ['swing_1h', 'swing_2h', 'fire_gun', 'throw', 'thrust']) r.restart(x); }
    const s1 = o.hands === 'gun' ? pick('fire_gun') : o.hands === 'long' ? pick('swing_2h', 'swing_1h')   : o.hands === 'thrust' ? pick('thrust', 'swing_1h') : pick('swing_1h', 'thrust'); if (sw >= 0 && s1 && sw < Math.min(1.2, r.clips.get(s1)!.dur)) { n = s1; r.play(n, 1, 0); return 1; }
    const A: Record<string, string[]> = { revive: ['revive', 'search'], search: ['search'], drink: ['drink', 'use_item'], eat: ['drink', 'use_item'], reload: ['reload', 'use_item'], pickup: ['pick_up', 'search'], pry: ['swing_2h', 'search'], rest: ['idle_look'], use: ['use_item'], film: ['video_hold', 'camera_hold'], throw: ['throw'] };
    if (o.act && A[o.act]) n = pick(...A[o.act]!); if (o.act !== this.actName) { this.actName = o.act ?? ''; if (n) r.restart(n); }
    if (!n && o.id) n = pick('show_id'); if (!n && (o.camera || o.film)) n = pick(o.film ? 'video_hold' : 'camera_hold', 'camera_hold'); if (!n && o.carrying) n = Math.abs(this.vf) + Math.abs(this.vs) > 0.4 ? pick('carry_walk', 'carry_idle') : pick('carry_idle'); if (!n && o.hands === 'gun') n = pick('aim_gun'); if (!n && o.talking > 0.15) { n = pick('talk'); w = 0.6; }
    if (n) { r.play(n, w, 0, n === 'carry_walk' ? this.phase : undefined); return w; } return 0;
  }
  /** Procedural finish: looking where the head looks, leaning into speed, breathing. */
  private tilted = new Map<THREE.Bone, THREE.Quaternion>();
  private after(o: { t: number; dt: number; pitch: number; state: string; wrong?: boolean; vf: number; light: boolean; hands: string | null }, sp: number) {
    const add = (n: string, x: number, y: number, z: number) => { const b = this.bones.get(n); if (!b) return; if (!fresh.has(b)) { fresh.add(b); const was = this.tilted.get(b); if (was) was.copy(b.quaternion); else this.tilted.set(b, b.quaternion.clone()); } b.quaternion.multiply(q.setFromEuler(e.set(x, y, z))); }; const fresh = new Set<THREE.Bone>(); const lag = o.wrong ? 2.2 : 12; this.pitch += (clamp(o.pitch, -1.1, 1.1) - this.pitch) * (1 - Math.exp(-o.dt * lag)); this.lean += (clamp(this.vf * 0.02, -0.06, 0.1) - this.lean) * (1 - Math.exp(-o.dt * 5));
    if (o.state !== 'alive') { this.tilted.clear(); return; } const p = -this.pitch; add('spine', p * 0.12 + this.lean, 0, 0); add('chest', p * 0.18, 0, 0); add('neck', p * 0.25, 0, 0); add('head', p * 0.4, 0, 0); if (!o.wrong) { const b = Math.sin(o.t * (1.5 + sp * 0.5) + this.phase * 0) * (0.012 + 0.012 * clamp(sp / 4)); add('chest', -b, 0, 0); add('shoulder_l', 0, 0, b * 0.8); add('shoulder_r', 0, 0, -b * 0.8); } else add('head', 0, 0.35 * Math.sin(o.t * 0.31) * Math.sin(o.t * 1.13), 0.16);
    if (o.light && !o.hands) { /* torch arm */ if (!this.rig.has('hold_light')) { add('upperarm_r', -0.55, 0, 0); add('forearm_r', -0.9, 0, 0); } }
  }
  dispose() { this.strip(); this.root.removeFromParent(); this.twin.removeFromParent(); this.hold?.removeFromParent(); }
}
const q = new THREE.Quaternion(), e = new THREE.Euler();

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
