/** First-person arms: the player's own dressed body, arms only, reaching for whatever the view model holds. */
import * as THREE from 'three';
import { manifests, glb } from './art.ts';
import { Person, bodyFile, wearModels } from './people.ts';
import type { Materials } from './materials.ts';
import type { GameView } from '../contracts.ts';

const FLIP = new THREE.Quaternion(0, 1, 0, 0), EYE = new THREE.Vector3(0, 1.7, 0.1), UP = new THREE.Vector3(0, 1, 0);
interface Side { up: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; at: THREE.Bone; s0: THREE.Vector3; up0: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; la: number; lb: number; pole: THREE.Vector3; axis: THREE.Vector3; fingers: { b: THREE.Bone; k: number; thumb: boolean; rest?: THREE.Vector3 }[] }
export class Arms {
  person: Person; private r: Side; private l: Side;
  constructor(m: Materials, look: GameView['self']['look']) {
    this.person = new Person(glb(bodyFile(look))!, glb('characters/anims.glb')!, m, true); this.r = this.side('r'); this.l = this.side('l'); this.person.root.position.set(-EYE.x, -EYE.y, EYE.z);
  }
  private side(s: 'r' | 'l'): Side {
    const g = (n: string) => this.person.bone(`${n}_${s}`)!, up = g('upperarm'), fore = g('forearm'), hand = g('hand'), at = g('attach_hand'), s0 = new THREE.Vector3(); for (let o: THREE.Object3D | null = up; o && (o as THREE.Bone).isBone; o = o.parent) s0.add(o.position);
    const axis = UP.clone().applyQuaternion(at.quaternion), fingers: Side['fingers'] = []; // fingers fold about the grip axis, toward it
    for (const [n, k1, k2] of [['index', 0.7, 0.95], ['fingers', 0.75, 1.0], ['thumb', 0.25, 0.5]] as const) { const a = g(`${n}1`), b = g(`${n}2`); if (!a || !b) continue; const sg = Math.sign(axis.clone().cross(b.position).dot(at.position.clone().sub(a.position))) || 1; fingers.push({ b: a, k: k1 * sg, thumb: n === 'thumb', rest: b.position.clone().normalize() }, { b, k: k2 * sg, thumb: n === 'thumb' }); }
    return { up, fore, hand, at, s0, up0: up.position.clone(), a: fore.position.clone().normalize(), b: hand.position.clone().normalize(), la: fore.position.length(), lb: hand.position.length(), pole: new THREE.Vector3(s === 'r' ? -0.55 : 0.55, -1, -0.25), axis, fingers };
  }
  /** Everything the arms wear is loaded. Only sleeves and gloves matter here. */
  static models(v: GameView): string[] { return wearModels(v.self.wear).filter(m => /body|hand|glove/.test(manifests.characters?.wear?.[m]?.slot ?? '')); }
  static ready(v: GameView) { return Person.ready(v.self.look, Arms.models(v)); }
  dress(v: GameView) { this.person.dress(v.self.look, Arms.models(v)); this.person.root.scale.setScalar(1); }
  /** Bring a hand to a grip given in camera space: +Y runs along what is held, -Z away from the wrist. */
  reach(s: 'r' | 'l', pos: THREE.Vector3, q: THREE.Quaternion, curl = 1) {
    const S = this[s], qh = FLIP.clone().invert().multiply(q).multiply(S.at.quaternion.clone().invert()), p = pos.clone().sub(this.person.root.position); p.set(-p.x, p.y, -p.z);
    const T = p.sub(S.at.position.clone().applyQuaternion(qh)), O = S.s0.clone(), d = T.clone().sub(O); let L = d.length(); const max = (S.la + S.lb) * 0.965; d.divideScalar(L); if (L > max) { O.addScaledVector(d, L - max); L = max; }
    const x = (S.la * S.la - S.lb * S.lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, S.la * S.la - x * x)), pole = S.pole.clone().addScaledVector(d, -S.pole.dot(d)).normalize(), E = O.clone().addScaledVector(d, x).addScaledVector(pole, h);
    const qu = new THREE.Quaternion().setFromUnitVectors(S.a, E.clone().sub(O).normalize()), qf = new THREE.Quaternion().setFromUnitVectors(S.b, T.clone().sub(E).normalize());
    // the forearm takes half of the wrist's roll, so the cuff does not wring
    const rel = qf.clone().invert().multiply(qh), w = rel.x * S.b.x + rel.y * S.b.y + rel.z * S.b.z, tw = new THREE.Quaternion(S.b.x * w, S.b.y * w, S.b.z * w, rel.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); qf.multiply(new THREE.Quaternion().slerp(tw, 0.5));
    S.up.position.copy(S.up0).add(O).sub(S.s0); S.up.quaternion.copy(qu); S.fore.quaternion.copy(qu.clone().invert().multiply(qf)); S.hand.quaternion.copy(qf.clone().invert().multiply(qh)); for (const f of S.fingers) { f.b.quaternion.setFromAxisAngle(S.axis, f.k * curl); if (f.thumb && curl > 1.5) { if (f.rest) f.b.quaternion.setFromUnitVectors(f.rest, new THREE.Vector3(s === 'r' ? -0.55 : 0.55, 0.1, -1).normalize().applyQuaternion(S.at.quaternion)); else f.b.quaternion.identity(); } } // a closed fist lays the thumb along the top
  }
  /** Tuck an unused arm out of view. */
  rest(s: 'r' | 'l') { this.reach(s, new THREE.Vector3(s === 'r' ? 0.3 : -0.3, -1.2, 0.3), new THREE.Quaternion()); }
}
