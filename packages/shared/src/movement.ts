/** Movement is pure and shared: the host is authoritative, clients run the same code to predict. */
import { doorPassable, portalTransform, pushOut, resolveOuter, roomColliders, PLAYER_R, type DoorInst, type Obb, type RoomInst } from './geometry.ts';
import { clamp, rotY, wrapAngle } from './math.ts';

export interface InputCmd {
  seq: number; dt: number;             // dt clamped to 0.1 by the host
  mx: number; mz: number;              // -1..1 strafe / forward (forward = +1)
  yaw: number; pitch: number;
  sprint: boolean; crouch: boolean;
  /** room whose space `yaw` is expressed in; lets the host reconcile a doorway crossed one input earlier or later */
  room?: string;
}
export interface MoveState { room: string; x: number; z: number; yaw: number; pitch: number; vx: number; vz: number; crouch: boolean; sprinting: boolean }
export interface MoveEnv {
  rooms: { get(id: string): RoomInst | undefined };
  /** speed multiplier from weight, vitals, carrying */
  speed: number; canSprint: boolean;
  canPass?: (room: RoomInst, d: DoorInst) => boolean;
  /** colliders that are not room props (installed hub furniture) */
  extra?: (roomId: string) => readonly Obb[];
}
export interface MoveResult { crossed: { from: string; door: number; to: string; dyaw: number } | null; moved: number }
export const WALK = 2.5, SPRINT = 4.6, CROUCH = 1.2;

const cache = new WeakMap<RoomInst, { rev: number; n: number; cols: Obb[] }>();
export function cachedColliders(r: RoomInst): Obb[] {
  const c = cache.get(r);
  if (c && c.rev === r.rev && c.n === r.props.length) return c.cols;
  const cols = roomColliders(r);
  cache.set(r, { rev: r.rev, n: r.props.length, cols });
  return cols;
}
export function waterDepthAt(room: RoomInst, x: number, z: number): number {
  const w = room.features.water;
  if (!w) return 0;
  if (w.rect && (Math.abs(x - w.rect.x) > w.rect.w / 2 || Math.abs(z - w.rect.z) > w.rect.d / 2)) return 0;
  return w.depth;
}
function yawBetween(env: MoveEnv, from: string, to: string): number {
  const a = env.rooms.get(from), b = env.rooms.get(to);
  if (!a || !b) return 0;
  const f = a.doors.find(d => doorPassable(d) && d.to!.room === to); if (f) return portalTransform(a, f.i, b, f.to!.door).dyaw;
  const g = b.doors.find(d => doorPassable(d) && d.to!.room === from); if (g) return -portalTransform(b, g.i, a, g.to!.door).dyaw;
  return 0;
}
export function stepMovement(s: MoveState, i: InputCmd, env: MoveEnv): MoveResult {
  const res: MoveResult = { crossed: null, moved: 0 };
  const dt = clamp(i.dt, 0, 0.1);
  s.yaw = wrapAngle(i.yaw + (i.room && i.room !== s.room ? yawBetween(env, i.room, s.room) : 0)); s.pitch = clamp(i.pitch, -1.5, 1.5);
  s.crouch = i.crouch;
  let room = env.rooms.get(s.room);
  if (!room) return res;
  const len = Math.hypot(i.mx, i.mz), n = len > 1 ? 1 / len : 1;
  s.sprinting = i.sprint && env.canSprint && !i.crouch && i.mz > 0.1 && len > 0.1;
  const depth = waterDepthAt(room, s.x, s.z);
  const wade = depth > 0.3 ? clamp(1 - depth * 0.4, 0.4, 1) : 1;
  const sp = (s.sprinting ? SPRINT : s.crouch ? CROUCH : WALK) * env.speed * wade;
  const want = rotY(i.mx * n * sp, -i.mz * n * sp, s.yaw);
  const k = 1 - Math.exp(-12 * dt);
  s.vx += (want.x - s.vx) * k; s.vz += (want.z - s.vz) * k;
  const cur = room.features.water?.current;
  const cx = depth > 0.3 && cur ? cur.x : 0, cz = depth > 0.3 && cur ? cur.z : 0;
  const total = Math.hypot((s.vx + cx) * dt, (s.vz + cz) * dt);
  const steps = Math.max(1, Math.ceil(total / 0.2));
  for (let q = 0; q < steps; q++) {
    const ox = s.x, oz = s.z;
    const p = { x: s.x + ((s.vx + cx) * dt) / steps, z: s.z + ((s.vz + cz) * dt) / steps };
    const rm = room;
    const extra = env.extra?.(rm.id) ?? [];
    for (let it = 0; it < 2; it++) for (const set of [cachedColliders(rm), extra]) for (const c of set) { const o = pushOut(p.x, p.z, PLAYER_R, c); if (o) { p.x = o.x; p.z = o.z; } }
    const door = resolveOuter(rm, p, PLAYER_R, d => doorPassable(d) && !!env.rooms.get(d.to!.room) && (env.canPass?.(rm, d) ?? true));
    res.moved += Math.hypot(p.x - ox, p.z - oz);
    s.x = p.x; s.z = p.z;
    if (door >= 0) {
      const to = rm.doors[door]!.to!, dest = env.rooms.get(to.room)!;
      const t = portalTransform(rm, door, dest, to.door);
      const np = t.apply(s.x, s.z), v = rotY(s.vx, s.vz, t.dyaw);
      s.x = np.x; s.z = np.z; s.vx = v.x; s.vz = v.z; s.yaw = wrapAngle(s.yaw + t.dyaw);
      s.room = dest.id; room = dest;
      res.crossed = { from: rm.id, door, to: dest.id, dyaw: t.dyaw };
      break; // remaining sub-steps next tick; the camera yaw changed
    }
  }
  return res;
}
