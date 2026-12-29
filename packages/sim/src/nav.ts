import {
  DOOR_W, cachedColliders, clearLine, dist, doorPassable, doorPos, portalTransform, pushOut, waterDepthAt, wrapAngle, yawTo,
  type DoorInst, type RoomInst,
} from '@threshold/shared';
import type { Rooms } from './worldgen.ts';

/** Fine steps indoors; coarser across open country, where nothing is narrow. */
const FINE = 0.4, COARSE = 0.6, OPEN = 1600, KEEP = 8;
interface NavGrid { rev: number; n: number; cell: number; nx: number; nz: number; free: Uint8Array; reach: Uint8Array; paths: Map<number, Int32Array> }
const grids = new WeakMap<RoomInst, NavGrid>();
function grid(room: RoomInst): NavGrid {
  const g = grids.get(room);
  if (g && g.rev === room.rev && g.n === room.props.length) return g;
  const CELL = room.w * room.d > OPEN ? COARSE : FINE, nx = Math.max(1, Math.floor(room.w / CELL)), nz = Math.max(1, Math.floor(room.d / CELL)), free = new Uint8Array(nx * nz).fill(1);
  // each obstacle marks the few cells it can touch, so the cost follows what is in the room and not how big it is
  for (const c of cachedColliders(room)) {
    const r = Math.hypot(c.hw, c.hd) + 0.32, i0 = Math.max(0, Math.floor((c.x - r + room.w / 2) / CELL)), i1 = Math.min(nx - 1, Math.ceil((c.x + r + room.w / 2) / CELL)), j0 = Math.max(0, Math.floor((c.z - r + room.d / 2) / CELL)), j1 = Math.min(nz - 1, Math.ceil((c.z + r + room.d / 2) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (free[j * nx + i] && pushOut((i + 0.5) * CELL - room.w / 2, (j + 0.5) * CELL - room.d / 2, 0.32, c)) free[j * nx + i] = 0;
  }
  // flood from the doors: sealed corners and pits are free but nobody can stand there
  const reach = new Uint8Array(nx * nz), q: number[] = [];
  for (const d of room.doors) {
    const p = doorPos(room, d), i0 = Math.floor((p.x * 0.97 + room.w / 2) / CELL), j0 = Math.floor((p.z * 0.97 + room.d / 2) / CELL);
    for (let j = Math.max(0, j0 - 2); j <= Math.min(nz - 1, j0 + 2); j++) for (let i = Math.max(0, i0 - 2); i <= Math.min(nx - 1, i0 + 2); i++) { const k = j * nx + i; if (free[k] && !reach[k]) { reach[k] = 1; q.push(k); } }
  }
  for (let h = 0; h < q.length; h++) { const i = q[h]! % nx, j = (q[h]! / nx) | 0; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) { const k = b * nx + a; if (a >= 0 && b >= 0 && a < nx && b < nz && free[k] && !reach[k]) { reach[k] = 1; q.push(k); } } }
  const out = { rev: room.rev, n: room.props.length, cell: CELL, nx, nz, free, reach, paths: new Map() };
  grids.set(room, out);
  return out;
}
export function freeSpot(room: RoomInst, rnd: () => number): { x: number; z: number } {
  const g = grid(room), CELL = g.cell;
  for (let t = 0; t < 60; t++) {
    const i = Math.floor(rnd() * g.nx), j = Math.floor(rnd() * g.nz);
    const x = (i + 0.5) * CELL - room.w / 2, z = (j + 0.5) * CELL - room.d / 2;
    if (g.reach[j * g.nx + i] && waterDepthAt(room, x, z) < 1 && Math.abs(x) < room.w / 2 - 0.5 && Math.abs(z) < room.d / 2 - 0.5) return { x, z };
  }
  const k = g.reach.indexOf(1); // tiny or flooded room: any standable cell will do
  return k < 0 ? { x: 0, z: 0 } : { x: ((k % g.nx) + 0.5) * CELL - room.w / 2, z: (((k / g.nx) | 0) + 0.5) * CELL - room.d / 2 };
}
/** Next point to walk toward inside one room (grid BFS with string pulling). */
export function stepToward(room: RoomInst, ax: number, az: number, bx: number, bz: number): { x: number; z: number } {
  const cols = cachedColliders(room);
  if (clearLine(cols, ax, az, bx, bz, 0.3)) return { x: bx, z: bz };
  const g = grid(room), CELL = g.cell;
  const cell = (x: number, z: number) => {
    let i = Math.floor((x + room.w / 2) / CELL), j = Math.floor((z + room.d / 2) / CELL);
    i = Math.max(0, Math.min(g.nx - 1, i)); j = Math.max(0, Math.min(g.nz - 1, j));
    if (g.free[j * g.nx + i]) return j * g.nx + i;
    for (let r = 1; r < 5; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < g.nx && b < g.nz && g.free[b * g.nx + a]) return b * g.nx + a;
    }
    return j * g.nx + i;
  };
  const s = cell(ax, az), t = cell(bx, bz);
  // flood from the goal so the parent pointers lead forward; whoever heads for the same spot next shares the answer
  let par = g.paths.get(t);
  if (par) { g.paths.delete(t); g.paths.set(t, par); }
  else {
    par = new Int32Array(g.nx * g.nz).fill(-1); par[t] = t; const { nx, nz, free } = g, q = new Int32Array(nx * nz); let n = 1; q[0] = t;
    for (let h = 0; h < n; h++) {
      const c = q[h]!, i = c % nx;
      if (i + 1 < nx && par[c + 1]! < 0 && free[c + 1]) { par[c + 1] = c; q[n++] = c + 1; }
      if (i > 0 && par[c - 1]! < 0 && free[c - 1]) { par[c - 1] = c; q[n++] = c - 1; }
      if (c + nx < nx * nz && par[c + nx]! < 0 && free[c + nx]) { par[c + nx] = c; q[n++] = c + nx; }
      if (c >= nx && par[c - nx]! < 0 && free[c - nx]) { par[c - nx] = c; q[n++] = c - nx; }
    }
    g.paths.set(t, par); if (g.paths.size > KEEP) g.paths.delete(g.paths.keys().next().value!);
  }
  if (par[s]! < 0) return { x: bx, z: bz };
  const pos = (c: number) => ({ x: ((c % g.nx) + 0.5) * CELL - room.w / 2, z: (((c / g.nx) | 0) + 0.5) * CELL - room.d / 2 });
  let best = pos(par[s]!), c = par[s]!;
  for (let k = 0; k < 14 && c !== t; k++) { c = par[c]!; const p = pos(c); if (clearLine(cols, ax, az, p.x, p.z, 0.3)) best = p; else break; }
  return best;
}
/** The closest place in a room where something can stand. */
export function nearestFree(room: RoomInst, x: number, z: number): { x: number; z: number } {
  const g = grid(room), C = g.cell, i0 = Math.max(0, Math.min(g.nx - 1, Math.floor((x + room.w / 2) / C))), j0 = Math.max(0, Math.min(g.nz - 1, Math.floor((z + room.d / 2) / C))); let best = -1, bd = Infinity;
  for (let R = 0; R < Math.max(g.nx, g.nz) && (best < 0 || R * C < bd + C); R++) for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i += Math.abs(j - j0) === R ? 1 : Math.max(1, 2 * R)) { if (i < 0 || j < 0 || i >= g.nx || j >= g.nz || !g.reach[j * g.nx + i]) continue; const d = dist((i + 0.5) * C - room.w / 2, (j + 0.5) * C - room.d / 2, x, z); if (d < bd) { bd = d; best = j * g.nx + i; } }
  return best < 0 ? { x, z } : { x: ((best % g.nx) + 0.5) * C - room.w / 2, z: (((best / g.nx) | 0) + 0.5) * C - room.d / 2 };
}
/** Keep a body of this size out of walls and furniture. Doorways are left alone, or nothing could use them. */
export function keepClear(room: RoomInst, m: { x: number; z: number }, r: number, props = r): void {
  if (room.doors.some(d => { if (!doorPassable(d)) return false; const p = doorPos(room, d); return dist(p.x, p.z, m.x, m.z) < 1.1 + r * 0.5; })) return;
  const edge = () => { const a = Math.max(0, room.w / 2 - r - 0.08), b = Math.max(0, room.d / 2 - r - 0.08); m.x = Math.max(-a, Math.min(a, m.x)); m.z = Math.max(-b, Math.min(b, m.z)); }, cols = cachedColliders(room); edge();
  for (let i = 0; i < 2; i++) for (let k = 0; k < cols.length; k++) { const p = pushOut(m.x, m.z, k < room.walls.length ? r : props, cols[k]!); if (p) { m.x = p.x; m.z = p.z; } }
  edge(); if (cols.some(c => pushOut(m.x, m.z, 0.12, c))) Object.assign(m, nearestFree(room, m.x, m.z));
}
export type DoorOk = (r: RoomInst, d: DoorInst) => boolean;
export const anyDoor: DoorOk = (_r, d) => doorPassable(d) && d.kind !== 'threshold';

export interface Field { room: string; x: number; z: number; map: Map<string, { dist: number; x: number; z: number; steps: number; first: number }> }
/** Walking/sound distance outward from a point, through doors. */
export function field(rooms: Rooms, room: string, x: number, z: number, max: number, ok: DoorOk = anyDoor): Field {
  const map: Field['map'] = new Map([[room, { dist: 0, x, z, steps: 0, first: -1 }]]);
  const q = [room];
  while (q.length) {
    q.sort((a, b) => map.get(a)!.dist - map.get(b)!.dist);
    const id = q.shift()!, r = rooms.get(id), e = map.get(id)!;
    if (!r) continue;
    for (const d of r.doors) {
      if (!ok(r, d)) continue;
      const to = rooms.get(d.to!.room);
      if (!to) continue;
      const p = doorPos(r, d), nd = e.dist + dist(e.x, e.z, p.x, p.z);
      if (nd > max || (map.get(to.id)?.dist ?? Infinity) <= nd) continue;
      const a = doorPos(to, to.doors[d.to!.door]!);
      const fresh = !map.has(to.id);
      map.set(to.id, { dist: nd, x: a.x, z: a.z, steps: e.steps + 1, first: e.first < 0 ? d.i : e.first });
      if (fresh || !q.includes(to.id)) q.push(to.id);
    }
  }
  return { room, x, z, map };
}
export function fieldDist(f: Field, room: string, x: number, z: number): number {
  const e = f.map.get(room);
  return e ? e.dist + dist(e.x, e.z, x, z) : Infinity;
}
/** Line of sight, looking through at most one open doorway. Returns the apparent position in the viewer's room space. */
export function sees(rooms: Rooms, ar: string, ax: number, az: number, br: string, bx: number, bz: number, h = 1.3): { x: number; z: number; d: number } | null {
  const A = rooms.get(ar), B = rooms.get(br);
  if (!A || !B) return null;
  if (ar === br) return clearLine(cachedColliders(A), ax, az, bx, bz, h) ? { x: bx, z: bz, d: dist(ax, az, bx, bz) } : null;
  for (const d of A.doors) {
    if (!doorPassable(d) || d.to!.room !== br) continue;
    const t = portalTransform(A, d.i, B, d.to!.door), p = t.invert(bx, bz);
    const ns = d.wall === 'n' || d.wall === 's';
    const wall = ns ? t.pa.z : t.pa.x, a0 = ns ? az : ax, b0 = ns ? p.z : p.x;
    if (Math.abs(b0 - a0) < 1e-6) continue;
    const k = (wall - a0) / (b0 - a0);
    if (k < 0 || k > 1) continue;
    const hit = ns ? ax + (p.x - ax) * k : az + (p.z - az) * k;
    if (Math.abs(hit - d.at) > DOOR_W / 2) continue;
    const dx = t.pa.x + (ns ? hit - d.at : 0), dz = t.pa.z + (ns ? 0 : hit - d.at);
    if (!clearLine(cachedColliders(A), ax, az, dx, dz, h)) continue;
    const e = t.apply(dx, dz);
    if (!clearLine(cachedColliders(B), e.x, e.z, bx, bz, h)) continue;
    return { x: p.x, z: p.z, d: dist(ax, az, p.x, p.z) };
  }
  return null;
}
export const offAxis = (yaw: number, ax: number, az: number, bx: number, bz: number) => Math.abs(wrapAngle(yawTo(ax, az, bx, bz) - yaw));

export interface Mover { room: string; x: number; z: number; yaw: number }
/** Move an entity toward a point in a (possibly distant) room. Returns distance left within the current leg, or Infinity when there is no route. */
export function travel(rooms: Rooms, m: Mover, tr: string, tx: number, tz: number, speed: number, dt: number, o: { ghost?: boolean; ok?: DoorOk; r?: number } = {}): number {
  const room = rooms.get(m.room);
  if (!room) return Infinity;
  let gx = tx, gz = tz, door: DoorInst | undefined;
  if (tr !== m.room) {
    const f = field(rooms, m.room, m.x, m.z, 160, o.ok).map.get(tr);
    if (!f) return Infinity;
    door = room.doors[f.first]!;
    const p = doorPos(room, door); gx = p.x; gz = p.z;
  }
  const left = dist(m.x, m.z, gx, gz);
  const wp = o.ghost || left < 0.6 ? { x: gx, z: gz } : stepToward(room, m.x, m.z, gx, gz);
  const d = dist(m.x, m.z, wp.x, wp.z), s = Math.min(d, speed * dt);
  if (d > 0.01) {
    m.x += ((wp.x - m.x) / d) * s; m.z += ((wp.z - m.z) / d) * s;
    m.yaw += wrapAngle(yawTo(m.x, m.z, wp.x, wp.z) - m.yaw) * Math.min(1, dt * 8);
  }
  if (!o.ghost) for (const c of cachedColliders(room)) { const p = pushOut(m.x, m.z, o.r ?? 0.3, c); if (p) { m.x = p.x; m.z = p.z; } }
  const lim = door ? 0 : 0.3;
  m.x = Math.max(-room.w / 2 + lim, Math.min(room.w / 2 - lim, m.x)); m.z = Math.max(-room.d / 2 + lim, Math.min(room.d / 2 - lim, m.z));
  if (door && dist(m.x, m.z, gx, gz) < 0.35) {
    const to = rooms.get(door.to!.room)!, t = portalTransform(room, door.i, to, door.to!.door);
    const p = t.apply(gx, gz); // step just inside the far door
    const inYaw = wrapAngle(t.dyaw + m.yaw);
    m.room = to.id; m.x = p.x * 0.97; m.z = p.z * 0.97; m.yaw = inYaw;
  }
  return left;
}
export const inWater = (rooms: Rooms, room: string, x: number, z: number, y = 0) => { const r = rooms.get(room); return r ? waterDepthAt(r, x, z, y) : 0; };
