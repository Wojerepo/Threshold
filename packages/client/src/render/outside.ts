/** Seeing yourself: the camera leaves the eyes for the length of a whole-body emote, looks back at you, and never leaves the room it is in. */
import { cachedColliders, clamp, emoteDef, furnitureObbs, type FurnitureDef, type Obb, type RoomInst } from '@threshold/shared';
import * as THREE from 'three';
import type { GameView } from '../contracts.ts';
import { itemDef } from './room.ts';
import { ease } from './motion.ts';

type P3 = { x: number; y: number; z: number };
const REACH = 2.7, SKIN = 0.16, still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const inBox = (o: Obb, x: number, z: number) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.rot), s = Math.sin(o.rot); return Math.abs(dx * c - dz * s) < o.hw + SKIN && Math.abs(dx * s + dz * c) < o.hd + SKIN; };
/** How far from `a` towards `d` a camera can go before it would touch something. */
export function freeReach(r: RoomInst, boxes: Obb[], a: P3, d: P3, far: number): number {
  const near = boxes.filter(o => !(inBox(o, a.x, a.z) && a.y > o.y - 0.1 && a.y < o.y + o.h + 0.1)); let k = 0.05;
  for (; k < far; k += 0.06) { const x = a.x + d.x * k, y = a.y + d.y * k, z = a.z + d.z * k; if (Math.abs(x) > r.w / 2 - SKIN || Math.abs(z) > r.d / 2 - SKIN || y < 0.15 || (!r.features.outdoor && y > r.h - SKIN)) break; if (near.some(o => y > o.y - 0.1 && y < o.y + o.h + 0.1 && inBox(o, x, z))) break; }
  return Math.max(0, k - 0.06);
}
export class Outside {
  /** 0 behind the eyes, 1 all the way out */ k = 0; private t = 0; private len = 0; private low = 0;
  update(view: GameView, sway: number, dt: number, body: boolean) {
    const e = view.self.emote, d = emoteDef(e?.id), on = !!d && !d.walk && body && sway > 0 && !still?.matches && view.self.state === 'alive'; this.t = clamp(this.t + (on ? dt / 0.8 : -dt / 0.5)); this.k = ease(this.t); this.low += ((e?.id === 'sit' ? 1 : 0) - this.low) * (1 - Math.exp(-dt * 3)); if (!this.k) this.len = 0;
  }
  /** Move the camera from the eye. Returns the new place; `q` is turned to match. */
  place(view: GameView, q: THREE.Quaternion, eye: readonly [number, number, number], floor: number, dt: number): [number, number, number] {
    const r = view.rooms.get(view.pose.room); if (!this.k || !r) return [...eye]; const k = this.k, e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); e.y += 2.65 * k; e.x = e.x * (1 - k) + clamp(e.x - 0.1, -0.75, 0.25) * k; e.z *= 1 - k; q.setFromEuler(e);
    const from = new THREE.Vector3(eye[0], THREE.MathUtils.lerp(eye[1], floor + 1.12 - 0.5 * this.low, k), eye[2]), back = new THREE.Vector3(0, 0, 1).applyQuaternion(q), boxes = [...cachedColliders(r)]; if (view.pose.room === 'hub') for (const f of view.base?.furniture ?? []) { const d = itemDef(f.itemId)?.furniture as FurnitureDef | undefined; if (d) boxes.push(...furnitureObbs(f, d)); }
    const free = freeReach(r, boxes, from, back, REACH + 0.25) - 0.1; this.len = free < this.len ? Math.max(0, free) : this.len + (Math.min(REACH, free) - this.len) * (1 - Math.exp(-dt * 6)); const L = Math.min(this.len, free, REACH) * k; from.addScaledVector(back, Math.max(0, L)); return [from.x, from.y, from.z];
  }
  /** The body would fill the picture if the camera is still inside it. */
  get shows() { return this.k > 0.02 && this.len * this.k > 0.42; }
}
