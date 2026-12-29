/**
 * The shape of the base. A reinforced core sits against the threshold wall; players dig it outward one section at a time.
 * Everything that needs to know where the floor ends (movement, placement, the plan, the renderer) asks here.
 */
import { HUB_TIERS } from './rules.ts';

/** Depth of the diggable block. Fixed, so the threshold never moves however the base grows. */
export const HUB_D = 21;
/** One dug section, metres square. */
export const DIG = 1.5;
/** Sections each size of base can hold up. */
export const DIG_MAX = [16, 36, 64, 110] as const;
export const DIG_COST: Record<string, number> = { 'item.component.scrap': 2 };
export const DIG_TIME = 9;
const COLS = 9, ROWS = HUB_D / DIG, FIRST_ROW = 2; // columns -9..8; the first two rows belong to the threshold's frame
export interface Shape { tier: number; dug: string[] }
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface HubWall { x1: number; z1: number; x2: number; z2: number }

export const coreRect = (tier: number): Rect => { const T = HUB_TIERS[Math.max(0, Math.min(HUB_TIERS.length - 1, tier))]!; return { x0: -T.w / 2, x1: T.w / 2, z0: -HUB_D / 2, z1: -HUB_D / 2 + T.d }; };
/** Middle of the core room: where people arrive and where the bulb hangs. */
export const hubMid = (tier: number) => { const c = coreRect(tier); return (c.z0 + c.z1) / 2; };
export const cellOf = (x: number, z: number): [number, number] => [Math.floor(x / DIG), Math.floor((z + HUB_D / 2) / DIG)];
export const cellRect = (i: number, j: number): Rect => ({ x0: i * DIG, x1: (i + 1) * DIG, z0: -HUB_D / 2 + j * DIG, z1: -HUB_D / 2 + (j + 1) * DIG });
export const cellKey = (i: number, j: number) => `${i},${j}`;
const inside = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
/** Is this spot floor (as opposed to solid ground)? */
export function hubOpen(s: Shape, x: number, z: number): boolean { return inside(coreRect(s.tier), x, z) || s.dug.includes(cellKey(...cellOf(x, z))); }
/** Does a whole axis-aligned box stand on floor? */
export function hubFits(s: Shape, x: number, z: number, ex: number, ez: number): boolean {
  ex = Math.max(0.01, ex - 0.02); ez = Math.max(0.01, ez - 0.02); const c = coreRect(s.tier); if (x - ex >= c.x0 && x + ex <= c.x1 && z - ez >= c.z0 && z + ez <= c.z1) return true;
  const nx = Math.ceil((ex * 2) / 0.4), nz = Math.ceil((ez * 2) / 0.4); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (!hubOpen(s, x - ex + (i / nx) * ex * 2, z - ez + (j / nz) * ez * 2)) return false; return true;
}
/** Why a section cannot be dug, or null when it can. */
export function digRefusal(s: Shape, i: number, j: number): string | null {
  if (!Number.isInteger(i) || !Number.isInteger(j) || i < -COLS || i >= COLS || j >= ROWS) return 'Solid rock from here on.';
  if (j < FIRST_ROW) return 'The threshold\u2019s frame runs through here. Better not.';
  const r = cellRect(i, j), c = coreRect(s.tier); if (s.dug.includes(cellKey(i, j)) || (r.x0 >= c.x0 && r.x1 <= c.x1 && r.z0 >= c.z0 && r.z1 <= c.z1)) return 'Already open.';
  const e = 0.05, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, part = r.x0 < c.x1 && r.x1 > c.x0 && r.z0 < c.z1 && r.z1 > c.z0;
  if (!part && ![[r.x0 - e, mz], [r.x1 + e, mz], [mx, r.z0 - e], [mx, r.z1 + e]].some(([x, z]) => hubOpen(s, x!, z!))) return 'Dig from somewhere you can stand.';
  if (s.dug.length >= DIG_MAX[Math.min(DIG_MAX.length - 1, s.tier)]!) return s.tier < HUB_TIERS.length - 1 ? 'The roof will not take more. Reinforce the base first.' : 'The roof will not take more.';
  return null;
}
/** The section someone is facing: the first solid one along their view, or the reachable one beside it when they aim into a corner. */
export function digTarget(s: Shape, x: number, z: number, yaw: number, reach = 2.6): [number, number] | null {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  for (let t = 0; t <= reach; t += 0.05) {
    const px = x + dx * t, pz = z + dz * t; if (hubOpen(s, px, pz)) continue; if (pz <= -HUB_D / 2 + 1e-6) return null;
    const [i, j] = cellOf(px, pz); if (!digRefusal(s, i, j)) return [i, j]; let best: [number, number] = [i, j], near = 1.6;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { if (digRefusal(s, i + a, j + b)) continue; const r = cellRect(i + a, j + b), d = Math.hypot((r.x0 + r.x1) / 2 - px, (r.z0 + r.z1) / 2 - pz); if (d < near) { near = d; best = [i + a, j + b]; } }
    return best;
  }
  return null;
}
/** Room width and the inner walls that follow the dug outline. Walls run so that their local +z side faces the room. */
export function hubPlan(s: Shape): { w: number; d: number; walls: HubWall[] } {
  const c = coreRect(s.tier), cells = s.dug.map(k => k.split(',').map(Number) as [number, number]); let half = c.x1; for (const [i] of cells) half = Math.max(half, Math.abs(i * DIG), Math.abs((i + 1) * DIG));
  const cuts = (a: number[]) => [...new Set(a.map(v => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  const xs = cuts([-half, half, c.x0, c.x1, ...cells.flatMap(([i]) => [i * DIG, (i + 1) * DIG])]), zs = cuts([-HUB_D / 2, HUB_D / 2, c.z0, c.z1, ...cells.flatMap(([, j]) => [cellRect(0, j).z0, cellRect(0, j).z1])]), T = 0.1;
  const open = (a: number, b: number) => a >= 0 && b >= 0 && a < xs.length - 1 && b < zs.length - 1 && hubOpen(s, (xs[a]! + xs[a + 1]!) / 2, (zs[b]! + zs[b + 1]!) / 2), walls: HubWall[] = [];
  const zone = (a: number, b: number) => (inside(c, (xs[a]! + xs[a + 1]!) / 2, (zs[b]! + zs[b + 1]!) / 2) ? 1 : 2); // walls break where one part of the base becomes the other
  const run = (n: number, solid: (k: number) => number, put: (a: number, b: number) => void) => { let st = -1, was = 0; for (let k = 0; k <= n; k++) { const on = k < n ? solid(k) : 0; if (on === was) continue; if (was) put(st, k); st = k; was = on; } };
  for (let b = 1; b < zs.length - 1; b++) { // edges along x; the outermost lines are the room's own walls
    run(xs.length - 1, a => (open(a, b - 1) && !open(a, b) ? zone(a, b - 1) : 0), (p, q) => walls.push({ x1: xs[q]!, z1: zs[b]! + T, x2: xs[p]!, z2: zs[b]! + T })); // faces -z
    run(xs.length - 1, a => (!open(a, b - 1) && open(a, b) ? zone(a, b) : 0), (p, q) => walls.push({ x1: xs[p]!, z1: zs[b]! - T, x2: xs[q]!, z2: zs[b]! - T })); // faces +z
  }
  for (let a = 1; a < xs.length - 1; a++) {
    run(zs.length - 1, b => (open(a - 1, b) && !open(a, b) ? zone(a - 1, b) : 0), (p, q) => walls.push({ x1: xs[a]! + T, z1: zs[p]!, x2: xs[a]! + T, z2: zs[q]! })); // faces -x
    run(zs.length - 1, b => (!open(a - 1, b) && open(a, b) ? zone(a, b) : 0), (p, q) => walls.push({ x1: xs[a]! - T, z1: zs[q]!, x2: xs[a]! - T, z2: zs[p]! })); // faces +x
  }
  return { w: half * 2, d: HUB_D, walls };
}
/** Closest point on any wall, set 10 cm into the room, for things that hang on walls. */
export function nearestWall(s: Shape, x: number, z: number): { x: number; z: number; dist: number; nx: number; nz: number } {
  const P = hubPlan(s), h = P.w / 2, D = P.d / 2, edges: { a: [number, number]; b: [number, number]; n: [number, number] }[] = P.walls.map(w => { const l = Math.hypot(w.x2 - w.x1, w.z2 - w.z1), n: [number, number] = [-(w.z2 - w.z1) / l, (w.x2 - w.x1) / l]; return { a: [w.x1 + n[0] * 0.1, w.z1 + n[1] * 0.1], b: [w.x2 + n[0] * 0.1, w.z2 + n[1] * 0.1], n }; });
  const outer = (ax: number, az: number, bx: number, bz: number, n: [number, number]) => { const L = Math.hypot(bx - ax, bz - az), m = Math.round(L / 0.25); let st = -1; for (let k = 0; k <= m; k++) { const t = (k + 0.5) / m, on = k < m && hubOpen(s, ax + (bx - ax) * t + n[0] * 0.05, az + (bz - az) * t + n[1] * 0.05); if (on && st < 0) st = k; if (!on && st >= 0) { const p = st / m, q = k / m; edges.push({ a: [ax + (bx - ax) * p, az + (bz - az) * p], b: [ax + (bx - ax) * q, az + (bz - az) * q], n }); st = -1; } } };
  outer(-h, -D, h, -D, [0, 1]); outer(-h, D, h, D, [0, -1]); outer(-h, -D, -h, D, [1, 0]); outer(h, -D, h, D, [-1, 0]);
  let best = { x, z, dist: Infinity, nx: 0, nz: 1 }; for (const { a, b, n } of edges) { const ux = b[0] - a[0], uz = b[1] - a[1], L = Math.hypot(ux, uz); if (L < 0.3) continue; const t = Math.max(0.12 / L, Math.min(1 - 0.12 / L, ((x - a[0]) * ux + (z - a[1]) * uz) / (L * L))), px = a[0] + ux * t + n[0] * 0.1, pz = a[1] + uz * t + n[1] * 0.1, d = Math.hypot(px - x, pz - z); if (d < best.dist - 1e-6) best = { x: px, z: pz, dist: d, nx: n[0], nz: n[1] }; }
  return best;
}
