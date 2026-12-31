/** Pieces of a room that move: lids, leaves, hands, belts, things that hang. Each was set apart by `Geo.part` while the room was built. */
import * as THREE from 'three';
import { clamp, hashString } from '@threshold/shared';
import type { Motion, Part } from './geo.ts';
import type { Materials } from './materials.ts';

/** Who is walking about, so that things they pass can feel it. Kept from frame to frame. */
export class Traffic {
  n = 0; private list: { room: string; x: number; z: number; vx: number; vz: number }[] = []; private seen = new Map<string, { room: string; x: number; z: number; at: number }>();
  begin() { this.n = 0; }
  add(id: string, room: string, x: number, z: number, t: number) {
    let p = this.seen.get(id); if (!p) this.seen.set(id, (p = { room, x, z, at: t })); const dt = t - p.at, ok = p.room === room && dt > 0 && dt < 0.5, o = (this.list[this.n] ??= { room, x, z, vx: 0, vz: 0 }); o.room = room; o.x = x; o.z = z; o.vx = ok ? clamp((x - p.x) / dt, -7, 7) : 0; o.vz = ok ? clamp((z - p.z) / dt, -7, 7) : 0; p.room = room; p.x = x; p.z = z; p.at = t; this.n++;
    if (this.seen.size > 80) for (const [k, q] of this.seen) if (t - q.at > 5) this.seen.delete(k);
  }
  at(i: number) { return this.list[i]!; }
}
export interface Stir { t: number; dt: number; room: string; traffic: Traffic; /** less of everything that is only for show */ calm: boolean; /** the ground is shaking, 0..1 */ shake: number; /** names of what is open just now */ open: ReadonlySet<string>; /** how fast belts run, 1 = as built */ belts: number; /** what is being forced, and how far along */ forced: { id: string; k: number } | null; ex: number; ez: number; /** the lights are on */ power: number }
interface Live { m: Motion; at: THREE.Matrix4; pre: THREE.Matrix4 | null; x: number; z: number; meshes: THREE.InstancedMesh[]; /** cut-out cloth and paper: drawn one by one, since many at once means grass */ single: THREE.Mesh | null; i: number; a: number; b: number; va: number; vb: number; k: number; v: number; t0: number; ph: number; still: boolean }
const M = new THREE.Matrix4(), R = new THREE.Matrix4(), E = new THREE.Euler(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3();

export class Parts {
  meshes: THREE.Mesh[] = []; private live: Live[] = []; private born = -1; /** something here is casting a moving shadow */ busy = false;
  constructor(parts: Part[], mats: Materials, scene: THREE.Scene, private lamps: { x: number; z: number }[]) {
    const shared = new Map<string, { list: Live[]; p: Part }>();
    parts.forEach((p, n) => { const e = p.at.elements, l: Live = { m: p.m, at: p.at, pre: p.own?.pre ?? null, x: e[12]!, z: e[14]!, meshes: [], single: null, i: 0, a: 0, b: 0, va: 0, vb: 0, k: p.m.how === 'open' && p.m.was ? 1 : 0, v: 0, t0: -1, ph: ((hashString(`${e[12]!.toFixed(2)},${e[14]!.toFixed(2)},${n}`) % 1000) / 1000) * 6.283, still: false }; this.live.push(l); const k = p.key ?? `#${n}`, g = shared.get(k); if (g) g.list.push(l); else shared.set(k, { list: [l], p }); });
    for (const { list, p } of shared.values()) {
      const make = (geo: THREE.BufferGeometry, mat: THREE.Material) => { const me = new THREE.InstancedMesh(geo, mat, list.length); me.matrixAutoUpdate = false; me.frustumCulled = false; list.forEach((l, i) => { l.i = i; l.meshes.push(me); me.setMatrixAt(i, l.pre ? M.multiplyMatrices(l.at, l.pre) : l.at); }); scene.add(me); this.meshes.push(me); };
      if (p.own) { const g = new THREE.InstancedBufferGeometry(); g.index = p.own.geo.index; for (const k of ['position', 'normal', 'uv']) if (p.own.geo.attributes[k]) g.setAttribute(k, p.own.geo.attributes[k]!); g.setAttribute('iPar', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(() => [0, 0, 0, p.own!.em])), 4)); make(g, mats.textured(p.own.mat)); }
      else { if (p.geo!.solid.n) make(p.geo!.solid.toGeometry(), mats.solid); if (p.geo!.cut.n) { const g = p.geo!.cut.toGeometry(); for (const l of list) { const me = new THREE.Mesh(g, mats.cut); me.matrixAutoUpdate = false; me.frustumCulled = false; me.matrix.copy(l.at); scene.add(me); this.meshes.push(me); l.single = me; } } }
    }
  }
  /** Start from where the last build of this room had got to, so nothing jumps when the room is rebuilt. */
  resume(old: Parts) { this.born = old.born; for (const l of this.live) { const o = old.live.find(q => q.m.how === l.m.how && Math.abs(q.x - l.x) + Math.abs(q.z - l.z) < 0.02 && Math.abs(q.at.elements[13]! - l.at.elements[13]!) < 0.02); if (o) { l.a = o.a; l.b = o.b; l.va = o.va; l.vb = o.vb; l.k = o.k; l.v = o.v; l.t0 = o.t0; l.ph = o.ph; } } }
  update(o: Stir) {
    this.busy = false; if (!this.live.length) return; const { t } = o, dt = Math.min(o.dt, 0.05); if (this.born < 0) this.born = t;
    for (const l of this.live) {
      const m = l.m, far = o.room && Math.hypot(l.x - o.ex, l.z - o.ez) > 28; if (far && m.how !== 'open' && m.how !== 'fall') continue; if (l.t0 < 0) l.t0 = t; let write = true; R.identity();
      switch (m.how) {
        case 'spin': { const a = (t * m.rate * (o.calm && Math.abs(m.rate) > 2 ? 0.4 : 1) + l.ph) % 6.2832; if (m.axis === 'x') R.makeRotationX(a); else if (m.axis === 'y') R.makeRotationY(a); else R.makeRotationZ(a); break; }
        case 'hand': { const s = Math.floor(t), u = t - s, q = m.beat ? s + 1 - Math.exp(-u * 26) * Math.cos(u * 70) : t; R.makeRotationZ(-(m.at + ((q * m.rate) / 60) * 6.2832) % 6.2832); break; }
        case 'belt': { l.a += m.speed * o.belts * dt; const d = (((l.a + (m.phase ?? 0) * m.pitch) % m.pitch) + m.pitch) % m.pitch; R.makeTranslation(0, 0, -d); break; }
        case 'bob': R.makeRotationFromEuler(E.set(0.06 * Math.sin(t * 0.9 + l.ph), 0.12 * Math.sin(t * 0.23 + l.ph), 0.06 * Math.sin(t * 1.1 + l.ph * 2))); R.setPosition(0, m.amp * Math.sin(t * 1.3 + l.ph), 0); break;
        case 'hum': { const a = m.amp * (o.calm ? 0.35 : 1) * (0.8 + 0.2 * Math.sin(t * 1.7 + l.ph)); R.makeRotationFromEuler(E.set(a * 0.5 * Math.sin(t * 131 + l.ph), 0, a * 0.5 * Math.sin(t * 113))); R.setPosition(a * Math.sin(t * 139), a * (0.5 + 0.5 * Math.sin(t * 127 + l.ph)), a * 0.6 * Math.sin(t * 121 + 1)); break; }
        case 'hang': case 'rock': write = this.swing(l, m, o, dt); break;
        case 'open': write = this.open(l, m, o, dt); break;
        case 'fall': { const d = t - l.t0 - m.seed * 0.22, y0 = l.at.elements[13]!, T = Math.sqrt(Math.max(0.05, y0 - 0.04) / 4.9); if (d > T + 0.6) { if (l.still) { write = false; break; } l.still = true; } else this.busy = true; const u = clamp(d / T), b = d > T ? 0.09 * Math.abs(Math.sin(((d - T) / 0.3) * Math.PI)) * Math.exp(-(d - T) * 6) : 0, out = (0.35 + m.seed * 0.55) * clamp(d / (T + 0.25)); M.copy(l.at); V.setFromMatrixPosition(M); Q.setFromRotationMatrix(M); V.x += M.elements[8]! * out; V.z += M.elements[10]! * out; V.y = d <= 0 ? y0 : Math.max(0.03 + m.seed * 0.02, y0 - 4.9 * Math.min(d, T) ** 2) + b; E.set((Math.PI / 2) * u * (m.seed > 0.5 ? 1 : -1), 0, 0); Q.multiply(Q2.setFromEuler(E)); E.set(0, (m.seed - 0.5) * 1.6 * u, 0); Q.premultiply(Q2.setFromEuler(E)); M.compose(V, Q, S.set(1, 1, 1)); this.set(l); continue; }
        case 'rattle': { const f = o.forced; if (f?.id === m.id) { const p = Math.max(0, Math.sin(t * 9)) ** 3, a = (0.004 + 0.014 * f.k) * (0.35 + p); R.makeRotationFromEuler(E.set(a * Math.sin(t * 47), a * 0.8 * Math.sin(t * 41 + 1), 0)); R.setPosition(0, 0, -0.012 * p * (0.4 + f.k)); l.still = false; } else { write = !l.still; l.still = true; } break; }
      }
      if (!write) continue; M.multiplyMatrices(l.at, R); if (l.pre) M.multiply(l.pre); this.set(l);
    }
  }
  private set(l: Live) { for (const me of l.meshes) { me.setMatrixAt(l.i, M); me.instanceMatrix.needsUpdate = true; } if (l.single) { l.single.matrix.copy(M); l.single.matrixWorldNeedsUpdate = true; } }
  /** A pendulum, or a rocker on its runners: pushed by whoever brushes past, and left to run down. */
  private swing(l: Live, m: Extract<Motion, { how: 'hang' | 'rock' }>, o: Stir, dt: number): boolean {
    const len = m.how === 'hang' ? m.length : 0.9, w = Math.sqrt(9.8 / Math.max(0.12, len)), near = m.near ?? 0; let ax = 0, az = 0;
    if (near) for (let i = 0; i < o.traffic.n; i++) { const p = o.traffic.at(i); if (p.room !== o.room) continue; const d = Math.hypot(p.x - l.x, p.z - l.z), sp = Math.hypot(p.vx, p.vz); if (d > near || sp < 0.4) continue; const k = (1 - d / near) * (m.how === 'rock' ? 1.6 : 2.6 * (m.gain ?? 1)) / Math.max(0.35, len); ax += p.vz * k; az -= p.vx * k; }
    if (o.shake > 0.05) { ax += o.shake * 3 * Math.sin(o.t * 5.1 + l.ph); az += o.shake * 3 * Math.sin(o.t * 4.3 + l.ph * 2); }
    if (o.calm) { ax *= 0.3; az *= 0.3; } const e = l.at.elements, lx = -(ax * e[0]! - 0) - az * e[2]!, lz = -(ax * e[8]!) - az * e[10]!; // the push, in the piece's own axes
    const amp = m.how === 'hang' && !o.calm ? m.amp ?? 0 : 0; if (!amp && !ax && !az && Math.abs(l.a) + Math.abs(l.b) + Math.abs(l.va) + Math.abs(l.vb) < 0.002) { if (l.still) return false; l.still = true; l.a = l.b = l.va = l.vb = 0; } else l.still = false;
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, c = m.how === 'rock' ? 0.9 : 0.55, only = m.how === 'rock' ? 'x' : m.only; for (let i = 0; i < n; i++) { if (only !== 'z') { l.va += (lx - w * w * Math.sin(l.a) - c * l.va) * h; l.a += l.va * h; } if (only !== 'x') { l.vb += (lz - w * w * Math.sin(l.b) - c * l.vb) * h; l.b += l.vb * h; } } l.a = clamp(l.a, -0.9, 0.9); l.b = clamp(l.b, -0.9, 0.9);
    const s = Math.sin(o.t * w + l.ph) * amp, x = l.a + (only === 'z' ? 0 : s * (only ? 1 : 0.6)), z = l.b + (only === 'x' ? 0 : s); if (Math.abs(l.a) + Math.abs(l.b) > 0.03) this.busy = true;
    if (m.how === 'rock') { R.makeRotationX(x * 0.5); R.setPosition(0, 0.5 * (1 - Math.cos(x * 0.5)), 0); } else R.makeRotationFromEuler(E.set(x, 0, z)); if (m.how === 'hang' && m.light !== undefined) { const q = this.lamps[m.light]; if (q) { q.x = l.x + Math.sin(z) * len; q.z = l.z - Math.sin(x) * len; } } return true;
  }
  private open(l: Live, m: Extract<Motion, { how: 'open' }>, o: Stir, dt: number): boolean {
    const want = m.id === undefined || o.open.has(m.id) ? 1 : 0, w = 9.5 / (1 + (m.heavy ?? 0) * 0.55), n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; if (l.k === want && l.v === 0) { if (l.still) return false; l.still = true; } else { l.still = false; this.busy = true; }
    for (let i = 0; i < n; i++) { l.v += (w * w * (want - l.k) - 2 * (want ? 0.58 : 0.8) * w * l.v) * h; l.k += l.v * h; if (l.k < 0) { l.k = 0; l.v = Math.abs(l.v) * 0.22; } } if (Math.abs(l.k - want) < 0.001 && Math.abs(l.v) < 0.01) { l.k = want; l.v = 0; }
    if (m.slam) { R.makeRotationZ(-0.12 * (1 - l.k)); R.setPosition(-0.22 * (1 - l.k), 0.14 * Math.sin(clamp(l.k) * Math.PI), 0); } else { R.makeRotationFromEuler(E.set((m.rx ?? 0) * l.k, (m.ry ?? 0) * l.k, 0)); R.setPosition(0, 0, (m.dz ?? 0) * l.k); } return true;
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); (m as THREE.InstancedMesh).dispose?.(); } this.meshes = []; this.live = []; }
}
