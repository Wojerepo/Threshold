/** First-person arms: the player's own dressed body, arms only, reaching for whatever the view model holds. */
import * as THREE from 'three';
import { manifests, glb } from './art.ts';
import { Person, bodyFile, wearModels } from './people.ts';
import type { Materials } from './materials.ts';
import type { GameView } from '../contracts.ts';

const FLIP = new THREE.Quaternion(0, 1, 0, 0), EYE = new THREE.Vector3(0, 1.7, 0.1), UP = new THREE.Vector3(0, 1, 0);
interface Finger { b: THREE.Bone; tip: THREE.Bone; sg: number; x: number; z: number; dx: number; dz: number; l: number; end: number; kind: 'index' | 'fingers' | 'thumb'; rest: THREE.Vector3; a: number; c: number }
interface Side { up: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; at: THREE.Bone; atInv: THREE.Quaternion; s0: THREE.Vector3; up0: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; la: number; lb: number; pole: THREE.Vector3; axis: THREE.Vector3; sx: 1 | -1; rad: number; pointer: number; flat: boolean; fingers: Finger[] }
/** Distance from the axis of a grip to the skin of the palm, in the hand as modelled. */
const PALM = 0.017, SKIN = 0.0085;
const qh = new THREE.Quaternion(), qu = new THREE.Quaternion(), qf = new THREE.Quaternion(), tw = new THREE.Quaternion(), q0 = new THREE.Quaternion(), ONE = new THREE.Quaternion(), T3 = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), pole = new THREE.Vector3(), v0 = new THREE.Vector3();
const IDLE_P = [new THREE.Vector3(0.3, -1.2, 0.3), new THREE.Vector3(-0.3, -1.2, 0.3)] as const;

export class Arms {
  person: Person; private r: Side; private l: Side;
  constructor(m: Materials, look: GameView['self']['look']) {
    this.person = new Person(glb(bodyFile(look))!, glb('characters/anims.glb')!, m, true); this.r = this.side('r'); this.l = this.side('l'); this.person.root.position.set(-EYE.x, -EYE.y, EYE.z);
  }
  private side(s: 'r' | 'l'): Side {
    const g = (n: string) => this.person.bone(`${n}_${s}`)!, up = g('upperarm'), fore = g('forearm'), hand = g('hand'), at = g('attach_hand'), s0 = new THREE.Vector3(), sx = s === 'r' ? 1 : -1; for (let o: THREE.Object3D | null = up; o && (o as THREE.Bone).isBone; o = o.parent) s0.add(o.position);
    const axis = UP.clone().applyQuaternion(at.quaternion), atInv = at.quaternion.clone().invert(), local = (v: THREE.Vector3) => v.clone().applyQuaternion(atInv), fingers: Finger[] = [];
    for (const kind of ['index', 'fingers', 'thumb'] as const) {
      const b = g(`${kind}1`), tip = g(`${kind}2`); if (!b || !tip) continue; const root = local(b.position.clone().sub(at.position)), seg = local(tip.position); // looked at along the grip, back of the hand at +x
      fingers.push({ b, tip, kind, sg: Math.sign(axis.clone().cross(tip.position).dot(at.position.clone().sub(b.position))) || 1, x: root.x * sx, z: root.z, dx: seg.x * sx, dz: seg.z, l: Math.hypot(seg.x, seg.z), end: 0.044, rest: tip.position.clone().normalize(), a: 0, c: 0 });
    }
    return { up, fore, hand, at, atInv, s0, up0: up.position.clone(), a: fore.position.clone().normalize(), b: hand.position.clone().normalize(), la: fore.position.length(), lb: hand.position.length(), pole: new THREE.Vector3(s === 'r' ? -0.42 : 0.42, -1, -0.15), axis, sx, rad: -1, pointer: -1, flat: false, fingers };
  }
  /** Everything the arms wear is loaded. Only sleeves and gloves matter here. */
  static models(v: GameView): string[] { return wearModels(v.self.wear).filter(m => /body|hand|glove/.test(manifests.characters?.wear?.[m]?.slot ?? '')); }
  static ready(v: GameView) { return Person.ready(v.self.look, Arms.models(v)); }
  dress(v: GameView) { this.person.dress(v.self.look, Arms.models(v)); this.person.root.scale.setScalar(1); }
  /** Close the fingers round a bar of this radius: each joint turns until its bone would touch. `pointer` 0..1 lays the first finger along a trigger instead, 1 pulled. */
  private wrap(S: Side, rad: number, pointer: number, flat: boolean) {
    if (S.rad === rad && S.pointer === pointer && S.flat === flat) return; S.rad = rad; S.pointer = pointer; S.flat = flat; const cx = -(rad - PALM), R = rad + SKIN, R2 = R * R;
    const near = (x: number, z: number, dx: number, dz: number) => { const l2 = dx * dx + dz * dz, t = Math.min(1, Math.max(0, ((cx - x) * dx - z * dz) / l2)), a = x + dx * t - cx, c = z + dz * t; return a * a + c * c; };
    for (const f of S.fingers) {
      if (f.kind === 'thumb') { const t = Math.min(1, Math.max(0, (0.042 - rad) / 0.03)); f.a = -0.12 + 0.4 * t; f.c = 0.12 + 0.6 * t; }
      else if (f.kind === 'index' && pointer >= 0) { f.a = 0.34 + 0.05 * pointer; f.c = 0.6 + 0.3 * pointer; }
      else {
        let a = 0; for (; a < 1.45; a += 0.04) { const n = a + 0.04, c = Math.cos(n), s = Math.sin(n), dx = f.dx * c + f.dz * s, dz = -f.dx * s + f.dz * c; if (near(f.x, f.z, dx, dz) < R2) break; } // folding carries -z toward -x
        const c1 = Math.cos(a), s1 = Math.sin(a), dx1 = f.dx * c1 + f.dz * s1, dz1 = -f.dx * s1 + f.dz * c1, x = f.x + dx1, z = f.z + dz1, ux = dx1 / f.l * f.end, uz = dz1 / f.l * f.end; let b = 0; for (; b < 1.75; b += 0.04) { const n = b + 0.04, c = Math.cos(n), s = Math.sin(n); if (near(x, z, ux * c + uz * s, -ux * s + uz * c) < R2) break; } f.a = a; f.c = b;
      }
      f.b.quaternion.setFromAxisAngle(S.axis, f.a * f.sg); f.tip.quaternion.setFromAxisAngle(S.axis, f.c * f.sg);
      if (f.kind === 'thumb' && flat) { f.b.quaternion.setFromUnitVectors(f.rest, v0.set(-0.32 * S.sx, 1, -0.12).normalize().applyQuaternion(S.at.quaternion)); f.tip.quaternion.setFromAxisAngle(S.axis, 0.1 * f.sg); }
      if (f.kind === 'thumb' && rad < 0.009) { f.b.quaternion.setFromUnitVectors(f.rest, v0.set(-0.55 * S.sx, 0.1, -1).normalize().applyQuaternion(S.at.quaternion)); f.tip.quaternion.identity(); } // a closed fist lays the thumb along the top
    }
  }
  /** Bring a hand to a grip given in camera space: +Y runs along what is held, +Z back toward the wrist. */
  reach(s: 'r' | 'l', pos: THREE.Vector3, q: THREE.Quaternion, rad = PALM, pointer = -1, flat = false) {
    const S = this[s]; this.wrap(S, Math.round(Math.max(0.006, rad) * 2000) / 2000, pointer < 0 ? -1 : Math.round(pointer * 20) / 20, flat); qh.copy(FLIP).invert().multiply(q).multiply(S.atInv); T3.set(S.sx * (Math.max(0.006, rad) - PALM), 0, 0).applyQuaternion(q).add(pos).sub(this.person.root.position); T3.set(-T3.x, T3.y, -T3.z);
    T3.sub(v0.copy(S.at.position).applyQuaternion(qh)); O.copy(S.s0); D.copy(T3).sub(O); let L = D.length(); const max = (S.la + S.lb) * 0.965; D.divideScalar(L); if (L > max) { O.addScaledVector(D, L - max); L = max; }
    const x = (S.la * S.la - S.lb * S.lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, S.la * S.la - x * x)); pole.copy(S.pole).addScaledVector(D, -S.pole.dot(D)).normalize(); E.copy(O).addScaledVector(D, x).addScaledVector(pole, h);
    qu.setFromUnitVectors(S.a, v0.copy(E).sub(O).normalize()); qf.setFromUnitVectors(S.b, v0.copy(T3).sub(E).normalize());
    // the forearm takes half of the wrist's roll, so the cuff does not wring
    q0.copy(qf).invert().multiply(qh); const w = q0.x * S.b.x + q0.y * S.b.y + q0.z * S.b.z; tw.set(S.b.x * w, S.b.y * w, S.b.z * w, q0.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); q0.copy(ONE).slerp(tw, 0.5); qf.multiply(q0);
    S.up.position.copy(S.up0).add(O).sub(S.s0); S.up.quaternion.copy(qu); S.fore.quaternion.copy(qu.invert().multiply(qf)); S.hand.quaternion.copy(qf.invert().multiply(qh));
  }
  /** Tuck an unused arm out of view. */
  rest(s: 'r' | 'l') { this.reach(s, IDLE_P[s === 'r' ? 0 : 1], ONE); }
}
