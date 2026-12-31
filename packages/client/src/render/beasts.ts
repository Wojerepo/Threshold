/** Creatures with a real model: one skinned body each, moved by gait.ts. */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EntityView } from '@threshold/shared';
import type { Glb } from './art.ts';
import type { CreatureEntry } from './people.ts';
import type { Materials, SkinUniforms } from './materials.ts';
import { Mover, bodyOf, type Body, type Told } from './gait.ts';

const bodies = new WeakMap<Glb, Body>();
const inv = new THREE.Matrix4(), at = new THREE.Matrix4(), pt = new THREE.Vector3(), qt = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export class Beast {
  root = new THREE.Group(); twin = new THREE.Group(); mover: Mover; private inner: THREE.Object3D; private mats: THREE.ShaderMaterial[] = []; private twins: THREE.SkinnedMesh[] = []; private meshes: THREE.SkinnedMesh[] = []; private last = -1; private owed = 0;
  u: SkinUniforms & { uLit: { value: THREE.Vector4 } } = { uEmK: { value: 1 }, uDark: { value: 1 }, uGl: { value: new THREE.Vector4() }, uTint: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Vector4(1, 1, 1, 0) }, uLit: { value: new THREE.Vector4() } };
  constructor(g: Glb, public entry: CreatureEntry, private m: Materials, def: string, lit: boolean) {
    let b = bodies.get(g); if (!b) bodies.set(g, (b = bodyOf(g.gltf.scene, g.gltf.animations, entry.clips)));
    this.inner = cloneSkinned(g.gltf.scene); this.inner.rotation.y = entry.forward === '-z' ? 0 : Math.PI; this.root.add(this.inner); const { uLit, ...plain } = this.u; void uLit;
    this.inner.traverse(o => { const s = o as THREE.SkinnedMesh; if (!s.isMesh) return; const mat = m.textured(s.material as THREE.MeshStandardMaterial, { skin: lit ? this.u : plain }); this.mats.push(mat); s.material = mat; s.frustumCulled = false; if (s.isSkinnedMesh) this.meshes.push(s); });
    for (const s of this.meshes) { const t = new THREE.SkinnedMesh(s.geometry, s.material); t.bindMode = THREE.DetachedBindMode; t.bind(s.skeleton, s.bindMatrix); t.frustumCulled = false; t.matrixAutoUpdate = false; this.twins.push(t); this.twin.add(t); }
    this.mover = new Mover(this.inner, b, def);
  }
  /** `far` = metres to the eye: beyond a couple of rooms it is moved every other frame. */
  pose(o: Told, far: number) { if (this.last >= 0 && o.t - this.last > 0.4) this.mover.snap(); this.last = o.t; this.owed += o.dt; if (far > 18 && this.owed < 0.03) return; this.mover.update({ ...o, dt: Math.min(this.owed, 0.1) }); this.owed = 0; }
  /** The part of it that is already through a door, drawn in the room beyond. */
  placeTwin(x: number, y: number, z: number, dyaw: number) {
    this.root.updateMatrixWorld(true); inv.copy(this.inner.matrixWorld).invert(); at.compose(pt.set(x, y, z), qt.setFromAxisAngle(UP, this.root.rotation.y + dyaw), this.root.scale).multiply(this.inner.matrix); for (const t of this.twins) { t.bindMatrixInverse.copy(inv); t.matrix.copy(at); }
  }
  dispose() { this.root.removeFromParent(); this.twin.removeFromParent(); for (const x of this.mats) this.m.drop(x); }
}
/** Whoever is nearest to it in the same room. */
export function preyOf(e: EntityView, me: { room: string; x: number; z: number; eye: number; up: boolean }, others: readonly { room: string; x: number; z: number; state: string; crouch: boolean }[], out: { x: number; z: number; h: number }): { x: number; z: number; h: number } | null {
  let best = 1e9; if (me.up && me.room === e.room) { best = Math.hypot(me.x - e.x, me.z - e.z); out.x = me.x; out.z = me.z; out.h = me.eye; }
  for (const p of others) if (p.room === e.room && p.state === 'alive') { const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < best) { best = d; out.x = p.x; out.z = p.z; out.h = p.crouch ? 0.95 : 1.6; } } return best < 1e9 ? out : null;
}
