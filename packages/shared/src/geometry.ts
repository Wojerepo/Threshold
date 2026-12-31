import type { Wall, PropKind, LightPlacement, RoomFeatures } from './content-types.ts';
import { clamp, rotY, wrapAngle } from './math.ts';
import { propDef, type Footing } from './props.ts';

export const DOOR_W = 1.5;
export const DOOR_H = 2.2;
export const WALL_T = 0.2;
export const PLAYER_R = 0.3;
export const EYE_STAND = 1.62;
export const EYE_CROUCH = 1.0;
export const EYE_DOWNED = 0.4;

/** A live room. Every room has its own local coordinate space centred on (0,0); doors are rigid portals between spaces. */
export interface RoomInst {
  id: string; rev: number;
  moduleId: string; floorId: string;   // floorId 'hub' for the base
  name: string; depth: number;         // graph distance from the threshold when generated
  w: number; d: number; h: number;
  doors: DoorInst[];
  walls: { x1: number; z1: number; x2: number; z2: number; h?: number }[];
  props: PropInst[];
  lights: (LightPlacement & { broken?: boolean })[];
  features: RoomFeatures;
  subject?: string;
  anchored?: boolean;                  // an anchor beacon pins this room
  seed: number;
  role: string;
}
export interface DoorInst {
  i: number; wall: Wall; at: number;
  /** null = opens onto a wall */
  to: { room: string; door: number } | null;
  /** 'threshold' is the one fixed door. 'oneway' looks like any other door. */
  kind: 'open' | 'threshold' | 'locked' | 'barricade' | 'false';
}
export interface PropInst {
  id: string; kind: PropKind; x: number; y: number; z: number; rot: number; // radians
  haul?: string; looted?: boolean; locked?: boolean; loot?: string; subject?: string; condition?: number;
  /** part of a job: which, its number, and whether it has been worked */ job?: string; step?: number; on?: boolean;
}
export interface Pose { room: string; x: number; z: number; yaw: number; pitch: number }

const outward: Record<Wall, number> = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 };
/** Yaw of someone walking OUT of the room through this wall. */
export const doorOutYaw = (wall: Wall) => outward[wall];
export function doorPos(room: { w: number; d: number }, d: { wall: Wall; at: number }) {
  switch (d.wall) {
    case 'n': return { x: d.at, z: -room.d / 2 };
    case 's': return { x: d.at, z: room.d / 2 };
    case 'e': return { x: room.w / 2, z: d.at };
    case 'w': return { x: -room.w / 2, z: d.at };
  }
}
/** Rigid transform taking coordinates in room `a` to room `b` when crossing a.doors[ai] -> b.doors[bi]. */
export function portalTransform(a: RoomInst, ai: number, b: RoomInst, bi: number) {
  const da = a.doors[ai]!, db = b.doors[bi]!;
  const pa = doorPos(a, da), pb = doorPos(b, db);
  const dyaw = wrapAngle(doorOutYaw(db.wall) + Math.PI - doorOutYaw(da.wall));
  return {
    dyaw, pa, pb,
    apply(x: number, z: number) { const r = rotY(x - pa.x, z - pa.z, dyaw); return { x: pb.x + r.x, z: pb.z + r.z }; },
    invert(x: number, z: number) { const r = rotY(x - pb.x, z - pb.z, -dyaw); return { x: pa.x + r.x, z: pa.z + r.z }; },
  };
}

export interface Obb { x: number; z: number; hw: number; hd: number; rot: number; h: number; y: number; foot?: Footing }
export function propObb(p: { kind: string; x: number; z: number; y?: number; rot: number }): Obb {
  const d = propDef(p.kind);
  return { x: p.x, z: p.z, hw: d.w / 2, hd: d.d / 2, rot: p.rot, h: d.h, y: p.y ?? 0, ...(d.foot ? { foot: d.foot } : {}) };
}
/** Solid colliders of a room excluding the outer walls (those are handled analytically with door gaps). */
export function roomColliders(room: RoomInst): Obb[] {
  const out: Obb[] = [];
  for (const w of room.walls) {
    const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1);
    out.push({ x: (w.x1 + w.x2) / 2, z: (w.z1 + w.z2) / 2, hw: len / 2 + WALL_T / 2, hd: WALL_T / 2, rot: -Math.atan2(w.z2 - w.z1, w.x2 - w.x1), h: w.h ?? room.h, y: 0 });
  }
  for (const p of room.props) if (propDef(p.kind).solid && p.y < 1.6) out.push(propObb(p));
  return out;
}
/** Push a circle out of an OBB. Returns null when not touching. */
export function pushOut(x: number, z: number, r: number, o: Obb): { x: number; z: number } | null {
  const l = rotY(x - o.x, z - o.z, -o.rot);
  const cx = clamp(l.x, -o.hw, o.hw), cz = clamp(l.z, -o.hd, o.hd);
  let dx = l.x - cx, dz = l.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return null;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); dx = cx + (dx / d) * r; dz = cz + (dz / d) * r; }
  else {
    const px = o.hw - Math.abs(l.x), pz = o.hd - Math.abs(l.z);
    if (px < pz) { dx = Math.sign(l.x || 1) * (o.hw + r); dz = l.z; } else { dx = l.x; dz = Math.sign(l.z || 1) * (o.hd + r); }
  }
  const w = rotY(dx, dz, o.rot);
  return { x: o.x + w.x, z: o.z + w.z };
}
/** Distance along a ray (from local x,z in direction yaw) to an OBB, or Infinity. */
export function rayObb(x: number, z: number, dx: number, dz: number, o: Obb): number {
  const p = rotY(x - o.x, z - o.z, -o.rot), d = rotY(dx, dz, -o.rot);
  let t0 = 0, t1 = Infinity;
  for (const [pp, dd, h] of [[p.x, d.x, o.hw], [p.z, d.z, o.hd]] as const) {
    if (Math.abs(dd) < 1e-9) { if (Math.abs(pp) > h) return Infinity; continue; }
    const a = (-h - pp) / dd, b = (h - pp) / dd;
    t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 ? t0 : Infinity;
}
/** Is the segment inside one room clear of sight-blocking (tall) colliders? */
export function clearLine(cols: Obb[], ax: number, az: number, bx: number, bz: number, minH = 1.3): boolean {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 1e-4) return true;
  const dx = (bx - ax) / len, dz = (bz - az) / len;
  for (const c of cols) if (c.y + c.h >= minH && c.y < minH && rayObb(ax, az, dx, dz, c) < len - 0.05) return false;
  return true;
}
/** Can this door be walked through right now? */
export const doorPassable = (d: DoorInst) => !!d.to && (d.kind === 'open' || d.kind === 'threshold');

/** Clamp to the outer walls, leaving gaps at passable doors. Returns the index of a door that was fully crossed, or -1. */
export function resolveOuter(room: RoomInst, p: { x: number; z: number }, r: number, canPass: (d: DoorInst) => boolean): number {
  const hw = room.w / 2, hd = room.d / 2, gap = DOOR_W / 2;
  for (const d of room.doors) {
    const along = d.wall === 'n' || d.wall === 's' ? p.x - d.at : p.z - d.at;
    const out = d.wall === 'n' ? -p.z - hd : d.wall === 's' ? p.z - hd : d.wall === 'e' ? p.x - hw : -p.x - hw;
    if (Math.abs(along) < gap && out > -r - 0.05 && out < 1 && canPass(d)) {
      if (out > 0) return d.i;
      // inside the doorway: keep clear of the jambs, allow the outward axis through
      const lim = gap - Math.min(r, gap - 0.05);
      const a = clamp(along, -lim, lim);
      if (d.wall === 'n' || d.wall === 's') { p.x = d.at + a; } else { p.z = d.at + a; }
      return -1;
    }
  }
  p.x = clamp(p.x, -hw + r, hw - r); p.z = clamp(p.z, -hd + r, hd - r);
  return -1;
}
