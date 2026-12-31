/** Lids, doors and drawers of the scanned furniture. The models come in one piece, but what opens is not welded to the rest, so it can be lifted out. */
import * as THREE from 'three';
import type { Motion } from './geo.ts';
import type { Glb, Part } from './art.ts';

type Open = Omit<Extract<Motion, { how: 'open' }>, 'how' | 'id' | 'was'>;
interface Cut { /** whether a loose piece with this middle and size belongs to what moves */ of: (c: THREE.Vector3, s: THREE.Vector3) => boolean; at: readonly [number, number, number]; open: Open }
const CUTS: Record<string, Cut> = {
  desk: { of: (c, s) => c.x < -0.36 && c.x > -0.72 && c.y > 0.53 && c.y < 0.68 && s.x < 0.4, at: [0, 0, 0], open: { dz: 0.24 } },
  dresser_a: { of: (c, s) => c.x > 0.02 && c.y > 0.78 && c.y < 0.955 && s.x < 0.5, at: [0, 0, 0], open: { dz: 0.17 } },
  dresser_b: { of: (c, s) => c.y > 0.71 && c.y < 0.92 && s.y < 0.3, at: [0, 0, 0], open: { dz: 0.2 } },
  nightstand: { of: (c, s) => c.y > 0.4 && c.y < 0.5 && Math.abs(c.x) < 0.1 && c.z > -0.1 && s.x < 0.33, at: [0, 0, 0], open: { dz: 0.17 } },
  toolbox: { of: c => c.y > 0.165, at: [0, 0.125, -0.13], open: { rx: -1.15 } },
  suitcase: { of: c => c.z > 0.022, at: [0, 0.012, 0.015], open: { rx: 1.5, heavy: 0.4 } },
  footlocker: { of: c => c.y > 0.352, at: [0, 0.36, -0.245], open: { rx: -1.15, heavy: 0.6 } },
  ammo_crate: { of: c => c.y > 0.34, at: [0, 0.36, -0.22], open: { rx: -1.2, heavy: 0.5 } },
  medical_cabinet: { of: (c, s) => c.z > 0.12 && c.x < -0.02 && c.y < 0.68 && s.x < 0.34, at: [-0.315, 0, 0.16], open: { ry: -1.3 } },
  kitchen_unit: { of: (c, s) => c.z > 0.26 && c.x > 0.01 && c.x < 0.4 && c.y > 0.1 && c.y < 0.7 && s.x < 0.4, at: [0.01, 0, 0.29], open: { ry: -1.2 } },
};
const name = (file: string) => file.replace(/^.*\//, '').replace(/\.glb$/, '');
export const opens = (file: string) => name(file) in CUTS;
export interface Halves { rest: Glb; lid: Part[]; at: readonly [number, number, number]; open: Open }
const done = new WeakMap<Glb, Halves | null>();
export function halves(file: string, g: Glb): Halves | null {
  const had = done.get(g); if (had !== undefined) return had; const cut = CUTS[name(file)]; if (!cut) { done.set(g, null); return null; }
  const rest: Part[] = [], lid: Part[] = []; for (const p of g.parts) { const [a, b] = divide(p, cut.of); if (a) rest.push({ ...p, geo: a }); if (b) lid.push({ ...p, geo: b }); }
  const h = lid.length ? { rest: { ...g, parts: rest }, lid, at: cut.at, open: cut.open } : null; done.set(g, h); return h;
}
function divide(p: Part, of: Cut['of']): [THREE.BufferGeometry | null, THREE.BufferGeometry | null] {
  const P = p.geo.attributes.position!, ix = p.geo.index; if (!ix) return [p.geo, null]; const v = new THREE.Vector3(), pts: THREE.Vector3[] = [], first = new Map<string, number>(), up: number[] = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(p.matrix); pts.push(v.clone()); const k = `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`; const f = first.get(k); if (f === undefined) first.set(k, i); up.push(f ?? i); }
  const root = (a: number) => { while (up[a] !== a) { up[a] = up[up[a]!]!; a = up[a]!; } return a; }; for (let i = 0; i < ix.count; i += 3) { const a = root(ix.getX(i)); up[root(ix.getX(i + 1))] = a; up[root(ix.getX(i + 2))] = root(a); }
  const box = new Map<number, THREE.Box3>(); pts.forEach((q, i) => { const r = root(i); let b = box.get(r); if (!b) box.set(r, (b = new THREE.Box3())); b.expandByPoint(q); }); const c = new THREE.Vector3(), s = new THREE.Vector3(), moves = new Set<number>(); for (const [r, b] of box) if (of(b.getCenter(c), b.getSize(s))) moves.add(r);
  const A: number[] = [], B: number[] = []; for (let i = 0; i < ix.count; i += 3) (moves.has(root(ix.getX(i))) ? B : A).push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); const make = (l: number[]) => { if (!l.length) return null; const g = new THREE.BufferGeometry(); for (const k in p.geo.attributes) g.setAttribute(k, p.geo.attributes[k]!); g.setIndex(l); return g; }; return [make(A), make(B)];
}
