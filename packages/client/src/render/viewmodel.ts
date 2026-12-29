/** First-person hands and held item, drawn last over a cleared depth buffer and lit by the room the player stands in. */
import * as THREE from 'three';
import { clamp, lerp, propDef } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { Geo } from './geo.ts';
import { T } from './textures.ts';
import { glb } from './art.ts';
import { itemFile, itemMesh, itemModel, type Hold } from './items.ts';
import { furnitureProp } from './room.ts';
import type { Materials } from './materials.ts';

import { Arms } from './arms.ts';

interface St { dt: number; time: number; tick: number; walk: number; bob: number; sway: number; cam: number; down: number }
/** position (right, up, back) and rotation (x, y, z) at rest */
const POSE: Record<Hold, [number, number, number, number, number, number]> = {
  melee: [0.27, -0.27, -0.5, -0.45, 0.25, -0.12], long: [0.24, -0.36, -0.56, -0.55, 0.35, 0.42], gun: [0.17, -0.19, -0.44, 0.02, 0.04, 0], device: [0.21, -0.2, -0.42, -1.42, 0.06, 0], small: [0.2, -0.27, -0.46, 0.1, -0.35, 0], lantern: [0.24, -0.3, -0.45, 0, 0, 0],
};
const EXTRA: Record<string, [number, number, number, number, number, number]> = { 'item.tool.camera': [0.16, -0.25, -0.42, 0.12, -0.15, 0], 'item.tool.video_camera': [0.19, -0.27, -0.44, 0.08, -0.1, 0], 'item.tool.scanner': [0.17, -0.22, -0.42, -0.25, -0.2, 0], 'item.tech.radio': [0.19, -0.23, -0.42, -0.1, -0.3, 0.1] };
/** Hand travel during a timed action: [at 0..1, right x y z rx ry rz, left x y z], added to the resting pose. `loop` repeats every n seconds. */
type Key = readonly [number, number, number, number, number, number, number, number, number, number];
interface Track { keys: readonly Key[]; loop?: number; left?: boolean }
const TRACKS: Record<string, Track> = {
  drink: { keys: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0.2, -0.13, 0.1, 0.13, 0.5, 0.2, 0.1, 0, 0, 0], [0.34, -0.165, 0.165, 0.19, 1.3, 0.25, 0.15, 0, 0, 0], [0.6, -0.165, 0.18, 0.19, 1.65, 0.25, 0.15, 0, 0, 0], [0.76, -0.16, 0.165, 0.19, 1.35, 0.25, 0.15, 0, 0, 0], [0.88, -0.09, 0.06, 0.09, 0.3, 0.1, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0, 0]] },
  eat: { loop: 1.5, keys: [[0, -0.05, 0.03, 0.05, 0.1, 0.1, 0, 0, 0, 0], [0.3, -0.155, 0.13, 0.17, 0.7, 0.35, 0.1, 0, 0, 0], [0.42, -0.16, 0.115, 0.185, 0.8, 0.35, 0.1, 0, 0, 0], [0.55, -0.155, 0.13, 0.17, 0.7, 0.35, 0.1, 0, 0, 0], [0.8, -0.06, 0.035, 0.06, 0.15, 0.1, 0, 0, 0, 0], [1, -0.05, 0.03, 0.05, 0.1, 0.1, 0, 0, 0, 0]] },
  reload: { left: true, keys: [[0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [0.15, -0.05, 0.02, 0.04, 0.45, 0.15, 0.55, 0.16, 0.04, -0.02], [0.28, -0.05, 0.015, 0.04, 0.42, 0.15, 0.55, 0.05, -0.3, 0.16], [0.4, -0.05, 0.02, 0.04, 0.42, 0.15, 0.55, 0.05, -0.28, 0.16], [0.58, -0.05, 0.025, 0.04, 0.45, 0.15, 0.55, 0.19, 0, 0.0], [0.65, -0.05, 0.05, 0.04, 0.5, 0.15, 0.55, 0.205, 0.045, -0.01], [0.76, -0.03, 0.03, 0.03, 0.3, 0.1, 0.3, 0.24, 0.1, -0.03], [0.82, -0.03, 0.02, 0.05, 0.36, 0.1, 0.3, 0.24, 0.1, 0.07], [1, 0, 0, 0, 0, 0, 0, 0.1, -0.2, 0.1]] },
  use: { loop: 1.7, left: true, keys: [[0, -0.11, 0.06, 0.03, 0.3, 0.3, 0.15, 0.17, 0.03, 0.02], [0.25, -0.1, 0.075, 0.02, 0.42, 0.42, 0.3, 0.165, 0.035, 0.03], [0.5, -0.12, 0.06, 0.04, 0.3, 0.25, 0, 0.175, 0.025, 0.02], [0.75, -0.115, 0.045, 0.03, 0.2, 0.2, -0.1, 0.17, 0.035, 0.01], [1, -0.11, 0.06, 0.03, 0.3, 0.3, 0.15, 0.17, 0.03, 0.02]] },
  reach: { loop: 1.3, left: true, keys: [[0, -0.06, 0.0, -0.06, -0.25, 0.1, 0, 0.09, 0.02, -0.1], [0.3, -0.1, -0.04, -0.13, -0.4, 0.2, 0.1, 0.06, 0.03, -0.05], [0.55, -0.04, -0.01, -0.08, -0.25, 0, 0, 0.12, -0.04, -0.14], [0.8, -0.08, 0.02, -0.07, -0.3, 0.1, 0.05, 0.1, 0.0, -0.12], [1, -0.06, 0, -0.06, -0.25, 0.1, 0, 0.09, 0.02, -0.1]] },
  build: { loop: 0.8, left: true, keys: [[0, -0.06, 0.02, -0.02, -0.1, 0, 0, 0.13, -0.02, -0.08], [0.35, -0.03, 0.15, 0.07, 0.75, 0, -0.1, 0.13, -0.02, -0.08], [0.55, -0.08, -0.03, -0.09, -0.8, 0.1, 0.05, 0.13, -0.028, -0.085], [0.65, -0.08, -0.015, -0.08, -0.7, 0.1, 0.05, 0.13, -0.02, -0.08], [1, -0.06, 0.02, -0.02, -0.1, 0, 0, 0.13, -0.02, -0.08]] },
};
const trackOf = (l: string) => /drink/i.test(l) ? 'drink' : /eat/i.test(l) ? 'eat' : /reload/i.test(l) ? 'reload' : /build|pry|forc|repair|upgrad/i.test(l) ? 'build' : /search|reviv|pick|lift|clear|develop/i.test(l) ? 'reach' : /rest|sit|sleep/i.test(l) ? '' : 'use';
function sample(t: Track, u: number, out: number[]) { let i = 1; while (i < t.keys.length - 1 && t.keys[i]![0] < u) i++; const a = t.keys[i - 1]!, b = t.keys[i]!, f = clamp((u - a[0]) / Math.max(1e-4, b[0] - a[0])), e = f * f * (3 - 2 * f); for (let n = 0; n < 9; n++) out[n] = lerp(a[n + 1]!, b[n + 1]!, e); }
/** Gloved fist closed around the local Y axis at the origin. */
function fist(s: 1 | -1): THREE.BufferGeometry {
  const g = new Geo(); g.paint(T.fabric, 0x4a4032, { gloss: 0.2 }); g.push(s * 0.03, 0, 0.012, 0, 0, 0).box(0, -0.045, 0, 0.042, 0.09, 0.07, 0.018).pop(); g.paint(T.flat, 0x3a3228, { gloss: 0.3 });
  for (let i = 0; i < 4; i++) { const y = 0.034 - i * 0.0225, r = 0.0125 - (i === 3 ? 0.0015 : 0); g.limb([s * 0.036, y, -0.02], [s * 0.004, y - 0.002, -0.036], r, r * 0.97, 7).limb([s * 0.002, y - 0.002, -0.036], [-s * 0.028, y - 0.003, -0.02], r * 0.97, r * 0.9, 7).limb([-s * 0.029, y - 0.003, -0.018], [-s * 0.022, y - 0.003, 0.008], r * 0.9, r * 0.75, 7); g.paint(T.flat, 0x3a3228, { gloss: 0.3 }); }
  g.limb([s * 0.026, 0.03, 0.03], [-s * 0.008, 0.052, 0.02], 0.016, 0.0145, 8).limb([-s * 0.008, 0.052, 0.02], [-s * 0.03, 0.05, -0.006], 0.0145, 0.011, 8);
  return g.solid.toGeometry();
}
function forearm(s: 1 | -1): THREE.BufferGeometry {
  const g = new Geo(); g.paint(T.fabric, 0x4a4032, { gloss: 0.2 }); g.ball(s * 0.026, -0.008, 0.03, 0.038, 0.036, 0.04, 12, 8); g.paint(T.flat, 0x2a2622, { gloss: 0.3 }).tube([[s * 0.028, -0.016, 0.045], [s * 0.036, -0.034, 0.085]], [0.038, 0.043], 14);
  g.paint(T.fabric, 0x857a50, { gloss: 0.05, uv: 1.4 }); g.tube([[s * 0.034, -0.03, 0.075], [s * 0.044, -0.056, 0.13], [s * 0.09, -0.17, 0.36], [s * 0.15, -0.34, 0.66]], [0.044, 0.05, 0.062, 0.08], 14); g.paint(T.fabric, 0xc8a83a, { gloss: 0.4 }).tube([[s * 0.05, -0.072, 0.162], [s * 0.057, -0.089, 0.196]], [0.0535, 0.0555], 14);
  return g.solid.toGeometry();
}
const TORCH = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.8);
export class ViewModel {
  private scene = new THREE.Scene(); private rig = new THREE.Group(); private right = new THREE.Group(); private left = new THREE.Group(); private armR: THREE.Mesh; private fistR: THREE.Mesh; private armL: THREE.Mesh; private fistL: THREE.Mesh; private item: THREE.Object3D | null = null; private torch: THREE.Object3D; private card: THREE.Object3D | null = null; private carry: THREE.Object3D | null = null; private id = ''; private carryId = ''; private up = 0; private want = ''; private swing = 9; private kind: 'swing' | 'gun' | 'spray' = 'swing'; private lagX = 0; private lagY = 0; private py = NaN; private pp = 0; private cam = new THREE.PerspectiveCamera(56, 1, 0.01, 10); private leftK = 0; private get both0() { return this.leftK > 0.01; }
  private arms: Arms | null = null; private trk: Track | null = null; private actK = 0; private off = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private raw = [0, 0, 0, 0, 0, 0, 0, 0, 0]; private actT = 0; private armKey = '';
  /** Hands of the real body once it is loaded; the plain gloved ones until then. */
  private hold(v: GameView) {
    if (Arms.ready(v)) { const k = v.self.look?.body ?? 'a'; if (k !== this.armKey) { this.arms?.person.dispose(); this.arms = new Arms(this.mats, v.self.look); this.armKey = k; this.rig.add(this.arms.person.root); } this.arms!.dress(v); }
    const A = this.arms, on = !!A; this.armR.visible = this.fistR.visible = this.armL.visible = this.fistL.visible = !on; if (!A) return; const P = new THREE.Vector3(), Q = new THREE.Quaternion();
    const it = this.item, mo = this.id ? itemModel(this.id) : null, real = !!it?.userData.box;
    if (this.right.visible) { if (real && !this.carry && it) it.position.copy(this.fistR.position); P.copy(this.fistR.position).applyQuaternion(this.right.quaternion).add(this.right.position); const src = this.carry || !it || mo?.hold === 'small' || mo?.hold === 'gun' ? this.fistR : it; Q.copy(this.right.quaternion).multiply(src.quaternion); if (real && mo?.hold === 'device' && !this.carry) Q.multiply(TORCH); A.reach('r', P, Q, mo?.hold === 'small' ? 0.8 : 1); } else A.rest('r');
    if (this.left.visible) { Q.copy(this.left.quaternion).multiply(this.fistL.quaternion); P.copy(this.fistL.position).applyQuaternion(this.left.quaternion).add(this.left.position); if (!this.carry && this.torch.visible && this.torch.userData.box) Q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.65)); A.reach('l', P, Q); }
    else if (mo?.hold === 'long' && it && this.right.visible) { Q.copy(this.right.quaternion).multiply(it.quaternion); P.set(0, 0.27, 0).applyQuaternion(Q).add(new THREE.Vector3().copy(it.position).applyQuaternion(this.right.quaternion)).add(this.right.position); A.reach('l', P, Q); } else A.rest('l');
  }
  constructor(private mats: Materials) { this.scene.matrixWorldAutoUpdate = true;
    this.armR = new THREE.Mesh(forearm(1), mats.solid); this.armL = new THREE.Mesh(forearm(-1), mats.solid); this.fistR = new THREE.Mesh(fist(1), mats.solid); this.fistL = new THREE.Mesh(fist(-1), mats.solid); this.torch = itemMesh('item.tool.flashlight', mats); this.right.add(this.armR, this.fistR); this.left.add(this.armL, this.fistL, this.torch); this.torch.rotation.x = this.fistL.rotation.x = -1.45; this.torch.position.set(0, 0.0, 0); this.rig.add(this.right, this.left); this.rig.matrixAutoUpdate = false; this.scene.add(this.rig); this.scene.traverse(o => { o.frustumCulled = false; });
  }
  trigger(k: 'swing' | 'gun' | 'spray') { this.swing = 0; this.kind = k; }
  draw(gl: THREE.WebGLRenderer, v: GameView, cam: THREE.PerspectiveCamera, s: St) {
    const self = v.self, carrying = self.carrying?.itemId ?? '', id = carrying ? '' : self.hands?.itemId ?? (self.light ? 'item.tool.flashlight' : ''); this.swing += s.dt; this.want = id;
    // lower, swap, raise
    const art = `${this.want}${itemFile(this.want) && !this.item?.userData.box ? !!glb(itemFile(this.want)!) : ''}`; if (this.want === this.id && this.item && !this.item.userData.box && art.endsWith('true')) { const o = itemMesh(this.id, this.mats); o.traverse(q => { q.frustumCulled = false; }); this.item.removeFromParent(); this.right.add(o); this.item = o; }
    if (this.both0 && !this.torch.userData.box && glb(itemFile('item.tool.flashlight') ?? 'items/flashlight.glb')) { this.torch.removeFromParent(); this.torch = itemMesh('item.tool.flashlight', this.mats); this.torch.traverse(q => { q.frustumCulled = false; }); this.left.add(this.torch); }
    if (this.want !== this.id) { this.up -= s.dt * 5; if (this.up <= 0 || !this.id) { this.up = 0; this.item?.removeFromParent(); this.id = this.want; this.item = this.id ? itemMesh(this.id, this.mats) : null; if (this.item) { this.item.traverse(o => { o.frustumCulled = false; }); this.right.add(this.item); } } } else this.up = Math.min(1, this.up + s.dt * 4);
    if (carrying !== this.carryId) { this.carry?.removeFromParent(); this.carryId = carrying; this.carry = carrying ? itemMesh(carrying, this.mats) : null; if (this.carry) { this.carry.traverse(o => { o.frustumCulled = false; }); this.rig.add(this.carry); } }
    if (Number.isNaN(this.py)) { this.py = v.pose.yaw; this.pp = v.pose.pitch; } let dy = v.pose.yaw - this.py; if (Math.abs(dy) > 1) dy = 0; const k = Math.min(1, s.dt * 9); this.lagX += (clamp(dy * 1.6, -0.09, 0.09) - this.lagX) * k; this.lagY += (clamp((v.pose.pitch - this.pp) * 1.6, -0.07, 0.07) - this.lagY) * k; this.py = v.pose.yaw; this.pp = v.pose.pitch;
    const both = !!this.id && self.light && this.id !== 'item.tool.flashlight' && itemModel(this.id).hold !== 'long'; this.leftK += ((both ? 1 : 0) - this.leftK) * Math.min(1, s.dt * 7);
    const act0 = self.action, name = act0 ? trackOf(act0.label) : ''; if (name) { if (this.actK < 0.02) this.actT = 0; this.trk = TRACKS[name]!; } this.actK += ((name ? 1 : 0) - this.actK) * Math.min(1, s.dt * 10); if (this.actK < 0.002) { this.actK = 0; this.trk = null; } this.actT += s.dt;
    if (this.trk) { if (act0 && name) sample(this.trk, this.trk.loop ? (this.actT / this.trk.loop) % 1 : clamp(this.actT / Math.max(0.2, act0.dur)), this.raw); for (let i = 0; i < 9; i++) this.off[i] = this.raw[i]! * this.actK; } else this.off.fill(0);
    const O = this.off, helper = !!this.trk?.left && !both; const hide = s.cam > 0.75 || self.state !== 'alive' || self.hiding; if (hide || (!this.id && !this.carry && this.leftK < 0.02 && !this.trk)) { // still render so the resolve happens
      this.rig.visible = false; gl.render(this.scene, cam); return; } this.rig.visible = true;
    const bx = Math.cos(s.walk) * 0.012 * s.bob, by = -Math.abs(Math.sin(s.walk)) * 0.014 * s.bob, br = Math.sin(s.time * 1.3) * 0.003 * s.sway, low = (1 - this.up) * 0.35 + s.cam * 0.4;
    this.right.visible = !!this.id || !!this.trk; if (!this.id && this.trk) { this.right.position.set(0.2 + O[0]!, -0.27 + O[1]! - (1 - this.actK) * 0.3, -0.46 + O[2]!); this.right.rotation.set(0, 0, 0); this.fistR.position.set(0, 0, 0); this.fistR.rotation.set(0.15 + O[3]!, O[4]!, O[5]!, 'YXZ'); this.armR.position.set(0, 0, 0); } if (this.id) {
      const mo = itemModel(this.id), P = EXTRA[this.id] ?? POSE[mo.hold]; let [x, y, z, rx, ry, rz] = P; x += O[0]!; y += O[1]!; z += O[2]!; const tilt = O[3]!, turn = O[4]!, roll = O[5]!; if (mo.hold === 'device' && this.item!.userData.box) rx = 0.05; rx += tilt; ry += turn; rz += roll; const u = this.swing;
      if (this.kind === 'gun' && u < 0.25) { const q = Math.exp(-u * 16); z += 0.07 * q; rx += 0.24 * q; } else if (this.kind === 'spray' && u < 0.4) { y += 0.06; z -= 0.08; }
      else if (this.kind === 'swing' && u < 0.42) { const q = u / 0.42; if (mo.hold === 'melee' || mo.hold === 'long') { const a = q < 0.28 ? q / 0.28 : 1 - (q - 0.28) / 0.72, st = q < 0.28 ? 0 : clamp((q - 0.28) / 0.2) * (1 - clamp((q - 0.6) / 0.4)); rx += a * 0.7 - st * 2.0; rz += st * 0.7 + a * -0.3; x -= st * 0.26; y += a * 0.12 - st * 0.05; z -= st * 0.14; } else { const st = Math.sin(q * Math.PI); z -= st * 0.16; y += st * 0.05; } }
      this.right.position.set(x + bx - this.lagX * 0.5, y + by + br - low + this.lagY * 0.3, z); this.right.rotation.set(this.lagY * 0.5, this.lagX * 0.6, 0); const it = this.item!; it.rotation.set(rx, ry, rz, 'YXZ'); it.position.set(0, mo.hold === 'small' ? 0.03 : 0, 0); if (mo.hold === 'small') { it.position.set(-0.025, 0.02, -0.03); } const gun = mo.hold === 'gun'; const loose = gun || mo.hold === 'small'; this.fistR.rotation.set(gun ? -0.25 + tilt : mo.hold === 'small' ? 0.15 + tilt : rx, loose ? turn : ry, loose ? roll : rz, 'YXZ'); this.fistR.position.set(mo.hold === 'small' ? 0.02 : 0, gun ? -0.045 : mo.hold === 'small' ? 0.01 : 0, gun ? 0.03 : mo.hold === 'small' ? 0.02 : 0); this.armR.position.copy(this.fistR.position);
    }
    const lk = helper ? Math.max(this.leftK, this.actK) : this.leftK; this.left.visible = lk > 0.02; this.torch.visible = !helper; this.left.position.set(-0.25 - bx - this.lagX * 0.5 + O[6]!, -0.23 + by + br - (1 - lk) * 0.35 - s.cam * 0.4 + O[7]!, -0.44 + O[8]!);
    if (this.carry) { const d = propDef(furnitureProp(this.carryId)), sc = Math.min(0.75, 1.05 / Math.max(d.w, d.d, 0.4), 0.95 / Math.max(0.4, d.h)); this.carry.scale.setScalar(sc); this.carry.position.set(bx * 2, -0.42 - d.h * sc * 0.72 + by * 2 + br * 2, -0.55 - (d.d * sc) / 2); this.carry.rotation.set(0, 0.06 + this.lagX, 0); this.right.visible = this.left.visible = true; this.torch.visible = false; this.fistR.rotation.set(0.2, 0, 0.3); this.fistL.rotation.set(0.2, 0, -0.3); this.fistR.position.set(0, 0, 0); this.armR.position.set(0, 0, 0); this.right.position.set(d.w * sc * 0.5 + 0.02, -0.4 + by * 2, -0.6); this.left.position.set(-d.w * sc * 0.5 - 0.02, -0.4 + by * 2, -0.6); } else { this.torch.visible = !helper; this.fistL.rotation.set(helper ? 0.2 : -1.45, 0, helper ? -0.5 : 0); }
    this.hold(v);
    this.rig.matrix.copy(cam.matrixWorld); this.rig.matrixWorldNeedsUpdate = true; const c = this.cam; c.aspect = cam.aspect; c.fov = lerp(56, 50, s.cam); c.updateProjectionMatrix(); cam.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.updateMatrixWorld(); gl.render(this.scene, c);
  }
}
