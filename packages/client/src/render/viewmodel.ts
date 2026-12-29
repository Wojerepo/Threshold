/** First-person hands and held item, drawn last over a cleared depth buffer and lit by the room the player stands in. */
import * as THREE from 'three';
import { clamp, lerp, propDef } from '@threshold/shared';
import type { GameView } from '../contracts.ts';
import { Geo } from './geo.ts';
import { T } from './textures.ts';
import { itemMesh, itemModel, type Hold } from './items.ts';
import { furnitureProp } from './room.ts';
import type { Materials } from './materials.ts';

interface St { dt: number; time: number; tick: number; walk: number; bob: number; sway: number; cam: number; down: number }
/** position (right, up, back) and rotation (x, y, z) at rest */
const POSE: Record<Hold, [number, number, number, number, number, number]> = {
  melee: [0.27, -0.27, -0.5, -0.45, 0.25, -0.12], long: [0.24, -0.36, -0.56, -0.55, 0.35, 0.42], gun: [0.17, -0.19, -0.44, 0.02, 0.04, 0], device: [0.21, -0.2, -0.42, -1.42, 0.06, 0], small: [0.2, -0.27, -0.46, 0.1, -0.35, 0], lantern: [0.24, -0.3, -0.45, 0, 0, 0],
};
const EXTRA: Record<string, [number, number, number, number, number, number]> = { 'item.tool.camera': [0.16, -0.25, -0.42, 0.12, -0.15, 0], 'item.tool.video_camera': [0.19, -0.27, -0.44, 0.08, -0.1, 0], 'item.tool.scanner': [0.17, -0.22, -0.42, -0.25, -0.2, 0], 'item.tech.radio': [0.19, -0.23, -0.42, -0.1, -0.3, 0.1] };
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
export class ViewModel {
  private scene = new THREE.Scene(); private rig = new THREE.Group(); private right = new THREE.Group(); private left = new THREE.Group(); private armR: THREE.Mesh; private fistR: THREE.Mesh; private armL: THREE.Mesh; private fistL: THREE.Mesh; private item: THREE.Object3D | null = null; private torch: THREE.Object3D; private card: THREE.Object3D | null = null; private carry: THREE.Object3D | null = null; private id = ''; private carryId = ''; private up = 0; private want = ''; private swing = 9; private kind: 'swing' | 'gun' | 'spray' = 'swing'; private lagX = 0; private lagY = 0; private py = NaN; private pp = 0; private cam = new THREE.PerspectiveCamera(56, 1, 0.01, 10); private leftK = 0;
  constructor(private mats: Materials) { this.scene.matrixWorldAutoUpdate = true;
    this.armR = new THREE.Mesh(forearm(1), mats.solid); this.armL = new THREE.Mesh(forearm(-1), mats.solid); this.fistR = new THREE.Mesh(fist(1), mats.solid); this.fistL = new THREE.Mesh(fist(-1), mats.solid); this.torch = itemMesh('item.tool.flashlight', mats); this.right.add(this.armR, this.fistR); this.left.add(this.armL, this.fistL, this.torch); this.torch.rotation.x = this.fistL.rotation.x = -1.45; this.torch.position.set(0, 0.0, 0); this.rig.add(this.right, this.left); this.rig.matrixAutoUpdate = false; this.scene.add(this.rig); this.scene.traverse(o => { o.frustumCulled = false; });
  }
  trigger(k: 'swing' | 'gun' | 'spray') { this.swing = 0; this.kind = k; }
  draw(gl: THREE.WebGLRenderer, v: GameView, cam: THREE.PerspectiveCamera, s: St) {
    const self = v.self, carrying = self.carrying?.itemId ?? '', id = carrying ? '' : self.hands?.itemId ?? (self.light ? 'item.tool.flashlight' : ''); this.swing += s.dt; this.want = id;
    // lower, swap, raise
    if (this.want !== this.id) { this.up -= s.dt * 5; if (this.up <= 0 || !this.id) { this.up = 0; this.item?.removeFromParent(); this.id = this.want; this.item = this.id ? itemMesh(this.id, this.mats) : null; if (this.item) { this.item.traverse(o => { o.frustumCulled = false; }); this.right.add(this.item); } } } else this.up = Math.min(1, this.up + s.dt * 4);
    if (carrying !== this.carryId) { this.carry?.removeFromParent(); this.carryId = carrying; this.carry = carrying ? itemMesh(carrying, this.mats) : null; if (this.carry) { this.carry.traverse(o => { o.frustumCulled = false; }); this.rig.add(this.carry); } }
    if (Number.isNaN(this.py)) { this.py = v.pose.yaw; this.pp = v.pose.pitch; } let dy = v.pose.yaw - this.py; if (Math.abs(dy) > 1) dy = 0; const k = Math.min(1, s.dt * 9); this.lagX += (clamp(dy * 1.6, -0.09, 0.09) - this.lagX) * k; this.lagY += (clamp((v.pose.pitch - this.pp) * 1.6, -0.07, 0.07) - this.lagY) * k; this.py = v.pose.yaw; this.pp = v.pose.pitch;
    const both = !!this.id && self.light && this.id !== 'item.tool.flashlight' && itemModel(this.id).hold !== 'long'; this.leftK += ((both ? 1 : 0) - this.leftK) * Math.min(1, s.dt * 7);
    const hide = s.cam > 0.75 || self.state !== 'alive' || self.hiding; if (hide || (!this.id && !this.carry && this.leftK < 0.02)) { // still render so the resolve happens
      this.rig.visible = false; gl.render(this.scene, cam); return; } this.rig.visible = true;
    const bx = Math.cos(s.walk) * 0.012 * s.bob, by = -Math.abs(Math.sin(s.walk)) * 0.014 * s.bob, br = Math.sin(s.time * 1.3) * 0.003 * s.sway, low = (1 - this.up) * 0.35 + s.cam * 0.4, act = self.action ? 0.05 + 0.02 * Math.sin(s.time * 9) : 0;
    this.right.visible = !!this.id; if (this.id) {
      const mo = itemModel(this.id), P = EXTRA[this.id] ?? POSE[mo.hold]; let [x, y, z, rx, ry, rz] = P; const u = this.swing;
      if (this.kind === 'gun' && u < 0.25) { const q = Math.exp(-u * 16); z += 0.07 * q; rx += 0.24 * q; } else if (this.kind === 'spray' && u < 0.4) { y += 0.06; z -= 0.08; }
      else if (this.kind === 'swing' && u < 0.42) { const q = u / 0.42; if (mo.hold === 'melee' || mo.hold === 'long') { const a = q < 0.28 ? q / 0.28 : 1 - (q - 0.28) / 0.72, st = q < 0.28 ? 0 : clamp((q - 0.28) / 0.2) * (1 - clamp((q - 0.6) / 0.4)); rx += a * 0.7 - st * 2.0; rz += st * 0.7 + a * -0.3; x -= st * 0.26; y += a * 0.12 - st * 0.05; z -= st * 0.14; } else { const st = Math.sin(q * Math.PI); z -= st * 0.16; y += st * 0.05; } }
      this.right.position.set(x + bx - this.lagX * 0.5, y + by + br - low + this.lagY * 0.3 - act, z); this.right.rotation.set(this.lagY * 0.5, this.lagX * 0.6, 0); const it = this.item!; it.rotation.set(rx, ry, rz, 'YXZ'); it.position.set(0, mo.hold === 'small' ? 0.03 : 0, 0); if (mo.hold === 'small') { it.position.set(-0.025, 0.02, -0.03); } const gun = mo.hold === 'gun'; this.fistR.rotation.set(gun ? -0.25 : mo.hold === 'small' ? 0.15 : rx, gun || mo.hold === 'small' ? 0 : ry, gun || mo.hold === 'small' ? 0 : rz, 'YXZ'); this.fistR.position.set(mo.hold === 'small' ? 0.02 : 0, gun ? -0.045 : mo.hold === 'small' ? 0.01 : 0, gun ? 0.03 : mo.hold === 'small' ? 0.02 : 0); this.armR.position.copy(this.fistR.position);
    }
    this.left.visible = this.leftK > 0.02; this.left.position.set(-0.25 - bx - this.lagX * 0.5, -0.23 + by + br - (1 - this.leftK) * 0.35 - s.cam * 0.4, -0.44);
    if (this.carry) { const d = propDef(furnitureProp(this.carryId)), sc = Math.min(0.75, 1.05 / Math.max(d.w, d.d, 0.4), 0.95 / Math.max(0.4, d.h)); this.carry.scale.setScalar(sc); this.carry.position.set(bx * 2, -0.42 - d.h * sc * 0.72 + by * 2 + br * 2, -0.55 - (d.d * sc) / 2); this.carry.rotation.set(0, 0.06 + this.lagX, 0); this.right.visible = this.left.visible = true; this.torch.visible = false; this.fistR.rotation.set(0.2, 0, 0.3); this.fistL.rotation.set(0.2, 0, -0.3); this.fistR.position.set(0, 0, 0); this.armR.position.set(0, 0, 0); this.right.position.set(d.w * sc * 0.5 + 0.02, -0.4 + by * 2, -0.6); this.left.position.set(-d.w * sc * 0.5 - 0.02, -0.4 + by * 2, -0.6); } else { this.torch.visible = true; this.fistL.rotation.set(-1.45, 0, 0); }
    this.rig.matrix.copy(cam.matrixWorld); this.rig.matrixWorldNeedsUpdate = true; const c = this.cam; c.aspect = cam.aspect; c.fov = lerp(56, 50, s.cam); c.updateProjectionMatrix(); cam.matrixWorld.decompose(c.position, c.quaternion, c.scale); c.updateMatrixWorld(); gl.render(this.scene, c);
  }
}
