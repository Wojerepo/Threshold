/** Things on their way: dropped and thrown items, things being picked up, rings on water, and a door between places drawing open or shut. */
import * as THREE from 'three';
import { clamp, hashString } from '@threshold/shared';

const G = 9.8, ax = new THREE.Vector3(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export interface From { x: number; y: number; z: number }
interface Flight { t0: number; from: From; T: number; turns: number; yaw: number; heavy: boolean }
/** Height and distance covered at `u` seconds into a throw: one arc and two bounces, then still. Returns false once it lies there. */
export function toss(d: number, T: number, y0: number, y1: number, bounce: number, out: { k: number; y: number; turn: number }): boolean {
  const T1 = T * 0.42 * bounce, T2 = T1 * 0.45; if (d < T) { const u = d / T; out.k = 0.88 * u; out.y = y0 + (y1 - y0) * u + (G * T * T * u * (1 - u)) / 2; out.turn = 0.82 * u; return true; }
  if (d < T + T1) { const u = (d - T) / T1; out.k = 0.88 + 0.09 * u; out.y = y1 + (G * T1 * T1 * u * (1 - u)) / 2; out.turn = 0.82 + 0.14 * u; return true; }
  if (d < T + T1 + T2) { const u = (d - T - T1) / T2; out.k = 0.97 + 0.03 * u * (2 - u); out.y = y1 + (G * T2 * T2 * u * (1 - u)) / 2; out.turn = 0.96 + 0.04 * u * (2 - u); return true; } out.k = 1; out.y = y1; out.turn = 1; return false;
}
export class Loose {
  private fly = new Map<string, Flight>(); private rooms = new Map<string, number>(); private leaving: { o: THREE.Object3D; t0: number; x: number; y: number; z: number; to: () => From | null }[] = []; private o = { k: 0, y: 0, turn: 0 };
  /** Rooms we have only just come to know hold things that were always there. */
  known(room: string, t: number) { const a = this.rooms.get(room); if (a === undefined) { this.rooms.set(room, t); if (this.rooms.size > 60) this.rooms.delete(this.rooms.keys().next().value!); return false; } return t - a > 0.5; }
  start(id: string, from: From, to: From, t: number, heavy: boolean) { const d = Math.hypot(to.x - from.x, to.z - from.z), drop = Math.max(0, from.y - to.y), T = clamp(Math.max(Math.sqrt((2 * drop) / G) * 0.95, 0.16 + d * 0.085), 0.12, 1); this.fly.set(id, { t0: t, from, T, turns: heavy ? 0 : Math.max(d > 1.2 ? 1 : 0, Math.round(T * 1.6 + d * 0.12)), yaw: (hashString(id) % 628) / 100, heavy }); if (this.fly.size > 60) this.fly.delete(this.fly.keys().next().value!); }
  /** Put a thing where it is right now. */
  put(id: string, o: THREE.Object3D, x: number, y: number, z: number, t: number, yaw: number) {
    const f = this.fly.get(id); if (!f) { o.position.set(x, y, z); o.rotation.set(0, yaw, 0); return; } const moving = toss(t - f.t0, f.T, f.from.y, y, f.heavy ? 0.45 : 1, this.o), k = this.o.k; o.position.set(f.from.x + (x - f.from.x) * k, this.o.y, f.from.z + (z - f.from.z) * k);
    ax.set(z - f.from.z, 0, -(x - f.from.x)); if (ax.lengthSq() < 0.01) ax.set(Math.cos(f.yaw), 0, Math.sin(f.yaw)); ax.normalize(); const left = 1 - this.o.turn; q.setFromAxisAngle(ax, -left * (f.turns * 6.2832 + (f.heavy ? 0.12 : 0.5))); qy.setFromAxisAngle(UP, yaw + left * 1.4); o.quaternion.copy(q).multiply(qy); if (!moving) this.fly.delete(id);
  }
  /** Taken: it goes to the hand that took it instead of winking out. */
  take(id: string, o: THREE.Object3D, t: number, to: () => From | null) { this.fly.delete(id); if (!o.parent || this.leaving.length > 8) { o.removeFromParent(); return; } this.leaving.push({ o, t0: t, x: o.position.x, y: o.position.y, z: o.position.z, to }); }
  update(t: number) { for (let i = this.leaving.length - 1; i >= 0; i--) { const l = this.leaving[i]!, u = (t - l.t0) / 0.17, p = u < 1 && u >= 0 ? l.to() : null; if (!p) { l.o.removeFromParent(); this.leaving.splice(i, 1); continue; } const k = u * u * (3 - 2 * u); l.o.position.set(l.x + (p.x - l.x) * k, l.y + (p.y - l.y) * k + 0.12 * Math.sin(u * Math.PI), l.z + (p.z - l.z) * k); l.o.scale.setScalar(1 - 0.45 * k); } }
}
/** Rings left on water by whoever wades through it. */
export class Wakes {
  rings: { room: string; x: number; y: number; z: number; t: number; k: number }[] = []; private went = new Map<string, number>(); private n = 0;
  add(id: string, room: string, x: number, y: number, z: number, speed: number, dt: number, t: number) { let d = (this.went.get(id) ?? 0) + speed * dt + dt * 0.12; if (d > 0.5) { d = 0; const r = (this.rings[this.n % 40] ??= { room, x, y, z, t, k: 0 }); r.room = room; r.x = x; r.y = y; r.z = z; r.t = t; r.k = clamp(0.35 + speed * 0.22); this.n++; } this.went.set(id, d); }
}
/** 0 shut .. 1 open, for the thresholds: grinds a hand's breadth apart, hesitates, then goes; comes together faster than it parted. */
export class Iris {
  private at = new Map<string, number>(); of(id: string, live: boolean, dt: number) { let u = this.at.get(id); if (u === undefined) u = live ? 1 : 0; else u = clamp(u + (live ? dt / 1.5 : -dt / 0.75)); this.at.set(id, u); return u; }
  static gap(u: number, live: boolean) { if (!live) return u * u; const a = clamp(u / 0.22), b = clamp((u - 0.42) / 0.58); return 0.07 * a * (2 - a) + 0.93 * b * b * (3 - 2 * b); }
}
