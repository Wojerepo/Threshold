/** The other hand of somebody else: brought to the fore-end of a long gun after their clips have been played. */
import * as THREE from 'three';
import type { Person } from './people.ts';
import type { Grip } from './items_arms.ts';

const T = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), pole = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Quaternion(), hq = new THREE.Quaternion(), qa = new THREE.Quaternion(), one = new THREE.Vector3(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), m = new THREE.Matrix4();
const kept = new WeakMap<Person, [THREE.Bone, THREE.Quaternion][]>();
/** Put the arm back as the clips left it. Call before the next pose. */
export function letGo(who: Person) { const k = kept.get(who); if (k) { for (const [bone, was] of k) bone.quaternion.copy(was); kept.delete(who); } }
export function takeHold(who: Person, g: Grip) {
  const up = who.bone('upperarm_l'), fore = who.bone('forearm_l'), hand = who.bone('hand_l'), at = who.bone('attach_hand_l'), hold = who.hold; if (!up || !fore || !hand || !at || !hold) return;
  kept.set(who, [up, fore, hand].map(o => [o, o.quaternion.clone()])); who.root.updateMatrixWorld(true); hold.matrixWorld.decompose(T, q, one); const s = up.getWorldScale(one).x;
  ay.set(...g.y).normalize(); az.set(...g.z); ax.crossVectors(ay, az).normalize(); az.crossVectors(ax, ay); hq.setFromRotationMatrix(m.makeBasis(ax, ay, az)).premultiply(q); // how the fist lies, in the world
  T.set(...g.p).applyMatrix4(hold.matrixWorld).add(a.set(-(g.rad - 0.017), 0, 0).applyQuaternion(hq)); hq.multiply(qa.copy(at.quaternion).invert()); T.sub(a.copy(at.position).multiplyScalar(s).applyQuaternion(hq)); // and so the wrist
  S.setFromMatrixPosition(up.matrixWorld); const la = fore.position.length() * s, lb = hand.position.length() * s; D.copy(T).sub(S); const L = Math.min(D.length(), (la + lb) * 0.985); D.normalize(); W.copy(S).addScaledVector(D, L); if (W.distanceTo(T) > 0.12) { letGo(who); return; } // out of reach: leave it be
  const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)); pole.set(-0.5, -1, 0.15).applyQuaternion(who.root.quaternion); pole.addScaledVector(D, -pole.dot(D)).normalize(); E.copy(S).addScaledVector(D, x).addScaledVector(pole, h);
  up.parent!.getWorldQuaternion(p); q.setFromUnitVectors(a.copy(fore.position).normalize(), b.copy(E).sub(S).normalize().applyQuaternion(qa.copy(p).invert())); up.quaternion.copy(q); p.multiply(q);
  q.setFromUnitVectors(a.copy(hand.position).normalize(), b.copy(W).sub(E).normalize().applyQuaternion(qa.copy(p).invert())); fore.quaternion.copy(q); p.multiply(q); hand.quaternion.copy(p.invert()).multiply(hq);
}
