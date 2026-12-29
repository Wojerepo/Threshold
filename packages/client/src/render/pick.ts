/** Analytic picking in room space, following the ray through open doors. No GPU readback, no mesh raycasts. */
import { furnitureTop, topAt, DOOR_H, DOOR_W, cachedColliders, doorPassable, portalTransform, propDef, rayObb, rotY, wrapAngle, type DoorInst, type Obb, type RoomInst, type Target } from '@threshold/shared';
import type { GameView, Pick } from '../contracts.ts';
import { hangY, propY, furnitureKind, standing } from './shared.ts';
import { itemDef } from '@threshold/content';
import { poolDrop } from './pool.ts';
import { itemModel } from './items.ts';

interface Ray { room: RoomInst; x: number; y: number; z: number; dx: number; dy: number; dz: number; t0: number }
/** 3D ray against a box standing at o.y, height o.h, padded by `pad`. */
function ray3(r: Ray, o: Obb, pad = 0): number {
  const q = { ...o, hw: o.hw + pad, hd: o.hd + pad }, l = Math.hypot(r.dx, r.dz); let a = 0, b = Infinity;
  if (l > 1e-5) { // horizontal slab in units of the 3D ray
    const p = rotY(r.x - q.x, r.z - q.z, -q.rot), d = rotY(r.dx, r.dz, -q.rot);
    for (const [pp, dd, h] of [[p.x, d.x, q.hw], [p.z, d.z, q.hd]] as const) { if (Math.abs(dd) < 1e-9) { if (Math.abs(pp) > h) return Infinity; continue; } const u = (-h - pp) / dd, v = (h - pp) / dd; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
  } else if (rayObb(r.x, r.z, 1, 0, q) !== 0) return Infinity;
  const y0 = o.y - pad, y1 = o.y + o.h + pad; if (Math.abs(r.dy) < 1e-9) { if (r.y < y0 || r.y > y1) return Infinity; } else { const u = (y0 - r.y) / r.dy, v = (y1 - r.y) / r.dy; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
  return a <= b ? a : Infinity;
}
function wallHit(r: Ray): { t: number; door: DoorInst | null } {
  const hw = r.room.w / 2, hd = r.room.d / 2; let t = Infinity, wall: 'n' | 'e' | 's' | 'w' = 'n';
  const c = (v: number, w: typeof wall) => { if (v >= -1e-6 && v < t) { t = Math.max(0, v); wall = w; } };
  if (r.dz < -1e-6) c((-hd - r.z) / r.dz, 'n'); if (r.dz > 1e-6) c((hd - r.z) / r.dz, 's'); if (r.dx > 1e-6) c((hw - r.x) / r.dx, 'e'); if (r.dx < -1e-6) c((-hw - r.x) / r.dx, 'w');
  if (t === Infinity) return { t, door: null };
  const along = wall === 'n' || wall === 's' ? r.x + r.dx * t : r.z + r.dz * t, y = r.y + r.dy * t;
  return { t, door: y < DOOR_H + 0.15 && y > -0.1 ? r.room.doors.find(d => d.wall === wall && Math.abs(d.at - along) < DOOR_W / 2 + (doorPassable(d) ? 0 : 0.12)) ?? null : null };
}
export function pick(view: GameView, eye: { x: number; y: number; z: number }, reach: number): Pick | null {
  const start = view.rooms.get(view.pose.room); if (!start) return null;
  const cp = Math.cos(view.pose.pitch), r: Ray = { room: start, x: eye.x, y: eye.y, z: eye.z, dx: -Math.sin(view.pose.yaw) * cp, dy: Math.sin(view.pose.pitch), dz: -Math.cos(view.pose.yaw) * cp, t0: 0 };
  let near: { target: Target; dist: number; score: number } | null = null;
  let fallback: Pick | null = null; // an open threshold is worth pointing at, but only when nothing beyond it is
  for (let hop = 0; hop < 4; hop++) {
    const room = r.room, w = wallHit(r), through = !!w.door && doorPassable(w.door) && view.rooms.has(w.door.to!.room); let block = Math.min(w.t, reach - r.t0), doorT = block;
    // collect, then drop anything behind a solid
    const hits: { target: Target; t: number; bias: number; solid: boolean }[] = []; const add = (kind: Target['kind'], id: string, t: number, bias = 0, solid = false) => { if (t < Infinity) hits.push({ target: { kind, id }, t, bias, solid }); };
    for (const p of room.props) { const d = propDef(p.kind), y = propY(p.kind, p.y) - (/float_ring|buoy/.test(p.kind) ? 0 : poolDrop(room, p.x, p.z, true)); add('prop', p.id, ray3(r, { x: p.x, z: p.z, hw: d.w / 2, hd: d.d / 2, rot: p.rot, h: d.h, y }, d.h < 0.5 ? 0.06 : 0.01), d.h < 0.5 && !d.solid ? 0.12 : 0, d.solid); }
    for (const c of cachedColliders(room).slice(0, room.walls.length)) block = Math.min(block, ray3(r, c));
    if (room.floorId === 'hub' && view.base) {
      const fd = (id: string) => itemDef(id)?.furniture; for (const f of view.base.furniture) { const d = propDef(furnitureKind(f.itemId)), hung = hangY(furnitureKind(f.itemId), room.h), up = hung || furnitureTop(view.base.furniture, fd, fd(f.itemId), f.x, f.z, f.uid); add('furniture', f.uid, ray3(r, { x: f.x, z: f.z, hw: d.w / 2, hd: d.d / 2, rot: f.rot, h: Math.max(0.05, d.h), y: up }, hung ? 0.1 : d.h < 0.5 ? 0.05 : 0.01), up ? 0.1 : 0, d.solid && !up); }
      for (const o of view.base.outlets) { let x = o.x, z = o.z; if (o.kind !== 'strip') { x += Math.sign(-x) * 0.02 * +(room.w / 2 - Math.abs(x) < 0.3); z += Math.sign(-z) * 0.02 * +(room.d / 2 - Math.abs(z) < 0.3); } add('outlet', o.id, ray3(r, { x, z, hw: 0.14, hd: 0.14, rot: 0, h: o.kind === 'strip' ? 0.12 : 0.34, y: o.kind === 'strip' ? 0 : 0.16 }), 0.25); }
    }
    const tops = standing(view, room);
    for (const g of view.ground) if (g.room === room.id) { const h = Math.max(0.22, Math.min(1.2, itemModel(g.itemId).h)), big = g.itemId.startsWith('furniture.'); add('ground', g.id, ray3(r, { x: g.x, z: g.z, hw: big ? 0.45 : 0.24, hd: big ? 0.45 : 0.24, rot: 0, h: g.cache ? 0.45 : h, y: topAt(tops, g.x, g.z) - poolDrop(room, g.x, g.z, true) }), 0.3); }
    for (const p of view.players) if (p.room === room.id && p.id !== view.self.id) { const low = p.state !== 'alive'; add('player', p.id, ray3(r, { x: p.x, z: p.z, hw: low ? 0.5 : 0.3, hd: low ? 0.5 : 0.3, rot: p.yaw, h: low ? 0.5 : p.crouch ? 1.3 : 1.8, y: -poolDrop(room, p.x, p.z) }), 0, true); }
    for (const e of view.entities) if (e.room === room.id) add('entity', e.id, ray3(r, { x: e.x, z: e.z, hw: 0.45, hd: 0.45, rot: e.yaw, h: e.state === 'dead' ? 0.6 : 1.9, y: -poolDrop(room, e.x, e.z) }), 0, true);
    if (w.door && !through && (w.t <= reach - r.t0)) { doorT = w.t; add('door', `${room.id}:${w.door.i}`, Math.max(0, doorT - 0.06)); }
    // an open door is still a target when nothing nearer is under the crosshair (barricading, pinging)
    const solidT = Math.min(block, ...hits.filter(h => h.solid).map(h => h.t));
    for (const h of hits) if (h.t <= solidT + 0.16 + h.bias && h.t <= block + 0.02) { const s = r.t0 + h.t - h.bias; if (r.t0 + h.t <= reach && (!near || s < near.score)) near = { target: h.target, dist: r.t0 + h.t, score: s }; }
    if (near) return { target: near.target, dist: near.dist };
    if (!through || w.t + r.t0 > reach || solidT < w.t) return fallback;
    const d = w.door!, dest = view.rooms.get(d.to!.room)!, T = portalTransform(room, d.i, dest, d.to!.door), hx = r.x + r.dx * w.t, hz = r.z + r.dz * w.t, p = T.apply(hx, hz), v = rotY(r.dx, r.dz, wrapAngle(T.dyaw));
    if (!fallback && d.kind === 'threshold') fallback = { target: { kind: 'door', id: `${room.id}:${d.i}` }, dist: r.t0 + w.t };
    r.room = dest; r.y += r.dy * w.t; r.t0 += w.t; r.x = p.x + v.x * 0.002; r.z = p.z + v.z * 0.002; r.dx = v.x; r.dz = v.z;
  }
  return fallback;
}
