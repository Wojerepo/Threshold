/**
 * Aimed poses on the shared skeleton. A pose says where the palms, feet and hips should be; two-bone solving finds the joints.
 * Everything is written in the coordinates of the figure standing in its rest pose, facing +z: x is OUTWARD on that limb's own
 * side, y is height above the floor, z is forward. `in` says what that rest figure is pinned to, so a hand given at the mouth
 * stays at the mouth however the head is turned.
 */
import * as THREE from 'three';
import { clamp } from '@threshold/shared';

export type V3 = readonly [number, number, number];
export interface Arm {
  /** what `at` moves with. `item` is the thing in the right hand, in its own axes (y up the handle, -z away); `aim` goes along with the chest but always points where the body faces */
  in?: 'chest' | 'head' | 'root' | 'hips' | 'item' | 'aim';
  /** centre of the palm */ at: V3; /** where the fingers point */ f: V3;
  /** one of these: which way the thumb side faces, or which way the palm faces */ u?: V3; p?: V3;
  /** which way the elbow hangs */ el?: V3; /** 0 flat hand .. 1 fist */ curl?: number; /** forefinger on its own */ idx?: number; /** 1 = thumb sticks up */ thumb?: number;
}
export interface Foot { /** ankle, y = lift off the floor */ at: V3; /** toes out */ yaw?: number; /** heel up */ pitch?: number; /** knee out */ knee?: number }
export interface Pose {
  r?: Arm; l?: Arm;
  /** hips: metres moved (x = figure's left), then pitch, yaw, roll */ hip?: V3; turn?: V3;
  /** pitch (forward), yaw (left), roll (towards the right shoulder) */ spine?: V3; head?: V3;
  /** shoulders raised, 0..1 */ shrug?: number;
  /** right, left: with these the whole body belongs to the pose */ feet?: readonly [Foot, Foot];
  /** the torso is given outright instead of added to what the walk does */ full?: boolean;
}

// ------------------------------------------------------------------------------------------------ timing
export const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
/** Past the mark and back: what a limb with weight does when it stops. */
export const settle = (x: number, over = 0.12) => { const k = clamp(x); return k >= 1 ? 1 : ease(k * 1.6) + over * Math.sin(clamp((k - 0.5) * 2) * Math.PI); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const add3 = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const thumbOf = (a: Arm): V3 => a.u ?? cross(a.p ?? [-1, 0, 0], a.f);
export function mixArm(a: Arm, b: Arm, k: number): Arm {
  if (k <= 0) return a; if (k >= 1) return b;
  return { ...b, at: mix3(a.at, b.at, k), f: mix3(a.f, b.f, k), u: mix3(thumbOf(a), thumbOf(b), k), el: mix3(a.el ?? EL, b.el ?? EL, k), curl: mix(a.curl ?? 0.35, b.curl ?? 0.35, k), idx: mix(a.idx ?? a.curl ?? 0.35, b.idx ?? b.curl ?? 0.35, k), thumb: mix(a.thumb ?? 0, b.thumb ?? 0, k) };
}
/** Walk through [time, value] marks with an ease into and out of each. */
export function marks<T>(t: number, ks: readonly (readonly [number, T])[], m: (a: T, b: T, k: number) => T, by: (x: number) => number = ease): T {
  if (t <= ks[0]![0]) return ks[0]![1]; for (let i = 1; i < ks.length; i++) { const a = ks[i - 1]!, b = ks[i]!; if (t < b[0]) return m(a[1], b[1], by((t - a[0]) / (b[0] - a[0]))); } return ks[ks.length - 1]![1];
}
export const armAt = (t: number, ks: readonly (readonly [number, Arm])[], by?: (x: number) => number) => marks(t, ks, mixArm, by);
export const at3 = (t: number, ks: readonly (readonly [number, V3])[], by?: (x: number) => number) => marks(t, ks, mix3, by);
export const at1 = (t: number, ks: readonly (readonly [number, number])[], by?: (x: number) => number) => marks(t, ks, mix, by);
/** Raise or lower an arm that points the way the eyes look, turning about the shoulders. */
export function aimed(a: Arm, pitch: number): Arm {
  const c = Math.cos(pitch), s = Math.sin(pitch), r = (v: V3): V3 => [v[0], v[1] * c + v[2] * s, v[2] * c - v[1] * s], q = r([a.at[0], a.at[1] - 1.4, a.at[2]]); return { ...a, at: [q[0], q[1] + 1.4, q[2]], f: r(a.f), u: r(thumbOf(a)) };
}

const EL: V3 = [0.5, -0.8, -0.35], UP = new THREE.Vector3(0, 1, 0);
interface Node { q: THREE.Quaternion; p: THREE.Vector3 }
interface Limb { a: string; b: string; c: string; la: number; lb: number; da: THREE.Vector3; db: THREE.Vector3; n: THREE.Vector3; Ba: THREE.Quaternion; Bb: THREE.Quaternion }
const basis = (x: THREE.Vector3, n: THREE.Vector3, out: THREE.Quaternion) => { X.copy(x).normalize(); Z.crossVectors(X, n).normalize(); Y.crossVectors(Z, X); return out.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
const v = (a: V3, s = 1) => new THREE.Vector3(a[0] * s, a[1], a[2]);

/** One figure's joints: reading where they are, and putting palms and feet where they are wanted. */
export class Joints {
  private bind = new Map<string, THREE.Vector3>(); private node = new Map<string, Node>(); private limbs = new Map<string, Limb>(); private grip = new Map<string, { p: THREE.Vector3; q: THREE.Quaternion }>(); private was = new Map<THREE.Bone, { q: THREE.Quaternion; p: THREE.Vector3 }>(); private fresh = new Set<THREE.Bone>();
  constructor(private bones: Map<string, THREE.Bone>) {
    for (const n of bones.keys()) this.bind.set(n, this.fk(n).p.clone());
    const limb = (k: string, a: string, b: string, c: string, axis?: THREE.Vector3) => { const [pa, pb, pc] = [a, b, c].map(n => this.bind.get(n)!); if (!pa || !pb || !pc) return; const da = pb!.clone().sub(pa), db = pc!.clone().sub(pb!), n = axis ?? new THREE.Vector3().crossVectors(da, db).normalize(); this.limbs.set(k, { a, b, c, la: da.length(), lb: db.length(), da, db, n, Ba: basis(da, n, new THREE.Quaternion()).invert(), Bb: basis(db, n, new THREE.Quaternion()).invert() }); };
    for (const s of ['l', 'r']) { limb(`arm_${s}`, `upperarm_${s}`, `forearm_${s}`, `hand_${s}`); limb(`leg_${s}`, `thigh_${s}`, `shin_${s}`, `foot_${s}`, new THREE.Vector3(1, 0, 0)); const g = bones.get(`attach_hand_${s}`); if (g) this.grip.set(s, { p: g.position.clone(), q: g.quaternion.clone() }); }
  }
  /** which way the body faces, against the hips */ facing = 0;
  get ok() { return this.limbs.size === 4 && this.grip.size === 2; }
  /** Position and turn of a joint in the figure's own space, from the joints as they stand now. */
  fk(n: string): Node {
    let o = this.node.get(n); if (!o) this.node.set(n, (o = { q: new THREE.Quaternion(), p: new THREE.Vector3() })); o.q.identity(); o.p.set(0, 0, 0);
    for (let b: THREE.Object3D | null = this.bones.get(n) ?? null; b && (b as THREE.Bone).isBone; b = b.parent) { o.p.applyQuaternion(b.quaternion).add(b.position); o.q.premultiply(b.quaternion); } return o;
  }
  rest(n: string) { return this.bind.get(n)!; }
  /** Undo last frame's additions. The mixer only writes a joint when its own value changes, so whatever was added must come off first. */
  restore() { for (const [b, w] of this.was) { b.quaternion.copy(w.q); b.position.copy(w.p); } this.fresh.clear(); }
  /** Remember what the mixer gave a joint before changing it. */
  touch(n: string): THREE.Bone | undefined { const b = this.bones.get(n); if (!b || this.fresh.has(b)) return b; this.fresh.add(b); const w = this.was.get(b); if (w) { w.q.copy(b.quaternion); w.p.copy(b.position); } else this.was.set(b, { q: b.quaternion.clone(), p: b.position.clone() }); return b; }
  /** Joints nobody touched this frame no longer hold an addition. */
  done() { for (const b of this.was.keys()) if (!this.fresh.has(b)) this.was.delete(b); }
  turn(n: string, x: number, y: number, z: number) { const b = this.touch(n); if (b) b.quaternion.multiply(Q1.setFromEuler(E.set(x, y, z))); }
  private world(n: string, q: THREE.Quaternion, w: number) { const b = this.touch(n)!, p = b.parent as THREE.Bone, k = Q1.copy(this.fk(p.name).q).invert().multiply(q); if (w >= 0.999) b.quaternion.copy(k); else b.quaternion.slerp(k, w); }
  /** Swing two bones so the end lands on `to`, the middle joint pushed towards `pole`. */
  private solve(k: string, to: THREE.Vector3, pole: THREE.Vector3, w: number, hand?: THREE.Quaternion) {
    const L = this.limbs.get(k)!, s = this.fk(L.a).p.clone(), d = to.clone().sub(s), len = clamp(d.length(), Math.abs(L.la - L.lb) + 0.02, (L.la + L.lb) * 0.998); d.normalize(); const c = (L.la * L.la + len * len - L.lb * L.lb) / (2 * L.la * len), side = pole.clone().addScaledVector(d, -pole.dot(d)); if (side.lengthSq() < 1e-6) side.set(0, -1, 0); side.normalize();
    const a = d.clone().multiplyScalar(c).addScaledVector(side, Math.sqrt(Math.max(0, 1 - c * c))), b = d.clone().multiplyScalar(len).addScaledVector(a, -L.la), n = new THREE.Vector3().crossVectors(a, b).normalize(), qa = basis(a, n, new THREE.Quaternion()).multiply(L.Ba), qb = basis(b, n, new THREE.Quaternion()).multiply(L.Bb);
    this.world(L.a, qa, w); if (hand) { // half of the wrist's twist belongs to the forearm
      const r = Q2.copy(qb).invert().multiply(hand), ax = X.copy(L.db).normalize(); let t = 2 * Math.atan2(r.x * ax.x + r.y * ax.y + r.z * ax.z, r.w); if (t > Math.PI) t -= 2 * Math.PI; if (t < -Math.PI) t += 2 * Math.PI; qb.multiply(Q2.setFromAxisAngle(ax, clamp(t * 0.55, -1.4, 1.4)));
    } this.world(L.b, qb, w); if (hand) this.world(L.c, hand, w);
  }
  arm(s: 'l' | 'r', a: Arm, w: number) {
    if (w <= 0.001) return; const sg = s === 'l' ? 1 : -1, g = this.grip.get(s)!, item = a.in === 'item', pin = item ? null : a.in === 'root' || a.in === 'aim' ? null : a.in ?? 'chest', m = item ? 1 : sg, u0 = a.u ?? null; let F: Node;
    if (item) { const h = this.fk('attach_hand_r'); F = { p: h.p.clone(), q: h.q.clone() }; } else if (a.in === 'aim') { const q = new THREE.Quaternion().setFromAxisAngle(UP, this.facing); F = { q, p: this.fk('chest').p.clone().sub(this.rest('chest').clone().applyQuaternion(q)) }; } else if (!pin) F = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; else { const h = this.fk(pin); F = { q: h.q.clone(), p: h.p.clone().sub(this.rest(pin).clone().applyQuaternion(h.q)) }; }
    const f = v(a.f, m).normalize(); let u = u0 ? v(u0, m) : v(cross(a.p ?? [-1, 0, 0], a.f), m); u.addScaledVector(f, -u.dot(f)); if (u.lengthSq() < 1e-6) u = new THREE.Vector3(0, 1, 0.01).addScaledVector(f, -f.y); u.normalize(); const back = f.clone().negate();
    const at = new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(new THREE.Vector3().crossVectors(u, back), u, back)).premultiply(F.q), hand = at.multiply(Q2.copy(g.q).invert()), palm = v(a.at, m).applyQuaternion(F.q).add(F.p), wrist = palm.clone().sub(g.p.clone().applyQuaternion(hand));
    const S = this.fk(`upperarm_${s}`).p, up = clamp((wrist.y - S.y) / 0.45, 0, 1) * 0.42 * w; if (up > 0.01) this.turn(`shoulder_${s}`, 0, 0, sg * up); // the collarbone goes with a raised arm
    const ch = this.fk('chest').q.clone(); this.solve(`arm_${s}`, wrist, v(a.el ?? EL, sg).applyQuaternion(ch), w, hand);
    const curl = a.curl ?? 0.35, idx = a.idx ?? curl, ax = UP.clone().applyQuaternion(g.q).multiplyScalar(-sg), set = (n: string, r: number) => { const b = this.touch(n); if (b) b.quaternion.slerp(Q1.setFromAxisAngle(ax, r), w); };
    set(`fingers1_${s}`, curl * 1.45 - 0.12); set(`fingers2_${s}`, curl * 1.5); set(`index1_${s}`, idx * 1.45 - 0.12); set(`index2_${s}`, idx * 1.5);
    const th = this.touch(`thumb1_${s}`), t2 = this.bones.get(`thumb2_${s}`); if (th && t2) { const d = t2.position.clone().normalize(), k = a.thumb ?? 0; Q1.setFromUnitVectors(d, UP.clone().applyQuaternion(g.q).addScaledVector(d, 0.15).normalize()); Q2.identity().slerp(Q1, k); if (!k) Q2.setFromAxisAngle(ax, curl * 0.45); th.quaternion.slerp(Q2, w); }
  }
  /** Ankle of the figure now, and the way that foot is turned. */
  foot(s: 'l' | 'r') { const n = this.fk(`foot_${s}`); return { p: n.p.clone(), q: n.q.clone() }; }
  leg(s: 'l' | 'r', p: THREE.Vector3, q: THREE.Quaternion, w: number, pole?: THREE.Vector3) { const k = pole ?? new THREE.Vector3(0.12 * (s === 'l' ? 1 : -1), 0, 1).applyQuaternion(this.fk('hips').q); this.solve(`leg_${s}`, p, k, w); this.world(`foot_${s}`, q, w); }
  /** Lay a pose over the joints as they are. */
  apply(o: Pose, w: number, wr: number, wl: number, wf: number) {
    const e = (n: string, a: V3, k: number, full: boolean) => { const b = this.touch(n); if (!b) return; Q1.setFromEuler(E.set(a[0] * k, a[1] * k, a[2] * k, 'YXZ')); if (full) b.quaternion.slerp(Q1, w); else b.quaternion.multiply(Q2.identity().slerp(Q1, w)); }, z: V3 = [0, 0, 0], full = !!o.full;
    const legs = wf > 0.001 && (o.feet || o.hip || o.turn), keep = legs ? { r: this.foot('r'), l: this.foot('l') } : null;
    if (full || o.hip || o.turn) { const h = this.touch('hips')!, r = this.rest('hips'), d = o.hip ?? z; if (full && o.feet) { h.position.lerp(Z.set(r.x + d[0], r.y + d[1], r.z + d[2]), wf); Q1.setFromEuler(E.set(...(o.turn ?? z), 'YXZ')); h.quaternion.slerp(Q1, wf); } else { h.position.x += d[0] * wf; h.position.y += d[1] * wf; h.position.z += d[2] * wf; if (o.turn) h.quaternion.multiply(Q2.identity().slerp(Q1.setFromEuler(E.set(...o.turn, 'YXZ')), wf)); } }
    if (full || o.spine) { e('spine', o.spine ?? z, 0.45, full); e('chest', o.spine ?? z, 0.55, full); } if (full || o.head) { e('neck', o.head ?? z, 0.4, full); e('head', o.head ?? z, 0.6, full); }
    if (o.shrug) for (const s of ['l', 'r'] as const) this.turn(`shoulder_${s}`, 0, 0, (s === 'l' ? 1 : -1) * o.shrug * 0.42 * w);
    if (keep) (['r', 'l'] as const).forEach((s, i) => { const sg = s === 'l' ? 1 : -1, g = o.feet?.[i]; if (g) { const p = new THREE.Vector3(g.at[0] * sg, this.rest('foot_l').y + g.at[1], g.at[2]), q = new THREE.Quaternion().setFromEuler(E.set(g.pitch ?? 0, (g.yaw ?? 0.12) * sg, 0, 'YXZ')); keep[s].p.lerp(p, wf); keep[s].q.slerp(q, wf); this.leg(s, keep[s].p, keep[s].q, 1, new THREE.Vector3((g.knee ?? 0.15) * sg, 0.6, 1).applyQuaternion(Q3.setFromEuler(E.set(0, (o.turn?.[1] ?? 0) * wf, 0)))); } else this.leg(s, keep[s].p, keep[s].q, 1); });
    if (o.r) this.arm('r', o.r, wr); if (o.l) this.arm('l', o.l, wl);
  }
  /** Hold a thing in the hand at a given place and turn of the chest's space, whatever the fingers do. */
  pin(o: THREE.Object3D, at: V3, turn: THREE.Quaternion) { const c = this.fk('chest'), cq = c.q.clone(), p = v(at).sub(this.rest('chest')).applyQuaternion(cq).add(c.p), h = this.fk('attach_hand_r'), i = h.q.clone().invert(); o.position.copy(p.sub(h.p).applyQuaternion(i)); o.quaternion.copy(i.multiply(cq).multiply(turn)); }
}
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), E = new THREE.Euler();

interface Entry { key: string; fn: (u: number) => Pose; from: number; w: number; fade: number; last: Pose }
/** One thing at a time, each easing over the one before. A limb the new pose leaves alone is let go of; one it takes is handed straight over. */
export class Slot {
  private list: Entry[] = []; private out = 0.25;
  get w() { return this.list.reduce((m, e) => Math.max(m, ease(e.w)), 0); }
  get key() { const e = this.list.at(-1); return e && !this.gone ? e.key : null; } private gone = true;
  want(key: string | null, fn: ((u: number) => Pose) | null, t: number, from = t, fade = 0.22) {
    if (!key || !fn) { this.gone = true; return; } this.gone = false; const top = this.list.at(-1); if (top?.key === key) { top.fn = fn; return; } this.list.push({ key, fn, from, w: 0, fade, last: {} }); if (this.list.length > 4) this.list.shift(); this.out = Math.max(0.16, fade);
  }
  run(j: Joints, t: number, dt: number, legs: number) {
    const n = this.list.length; if (!n) return; const top = this.list[n - 1]!; if (this.gone) for (const e of this.list) e.w -= dt / this.out; else { top.w = Math.min(1, top.w + dt / top.fade); if (top.w >= 1 && n > 1) this.list = [top]; } this.list = this.list.filter(e => e.w > 0 || e === top && !this.gone);
    for (let i = 0; i < this.list.length; i++) { const e = this.list[i]!, above = this.list.slice(i + 1), p = (e.last = e.fn(t - e.from)), w = ease(e.w), k = (has: (q: Pose) => unknown) => above.reduce((m, q) => (has(q.last) ? m : m * (1 - ease(q.w))), w); const body = above.some(q => q.last.full && p.full) ? w : above.reduce((m, q) => m * (1 - ease(q.w)), w); j.apply(p, body, p.r ? k(q => q.r) : 0, p.l ? k(q => q.l) : 0, body * (p.feet ? legs : 1)); }
  }
}
