/** Movement is pure and shared: the host is authoritative, clients run the same code to predict. */
import { propDef } from './props.ts';
import { doorPassable, portalTransform, propObb, pushOut, resolveOuter, roomColliders, PLAYER_R, type DoorInst, type Obb, type RoomInst } from './geometry.ts';
import { clamp, rotY, wrapAngle } from './math.ts';

export interface InputCmd {
  seq: number; dt: number;             // dt clamped to 0.1 by the host
  mx: number; mz: number;              // -1..1 strafe / forward (forward = +1)
  yaw: number; pitch: number;
  sprint: boolean; crouch: boolean; jump?: boolean;
  /** room whose space `yaw` is expressed in; lets the host reconcile a doorway crossed one input earlier or later */
  room?: string;
}
export interface MoveState { room: string; x: number; z: number; yaw: number; pitch: number; vx: number; vz: number; crouch: boolean; sprinting: boolean; /** height of the feet and vertical speed; absent means standing on the floor */ y?: number; vy?: number }
export interface MoveEnv {
  rooms: { get(id: string): RoomInst | undefined };
  /** speed multiplier from weight, vitals, carrying */
  speed: number; canSprint: boolean; canJump?: boolean;
  canPass?: (room: RoomInst, d: DoorInst) => boolean;
  /** colliders that are not room props (installed hub furniture) */
  extra?: (roomId: string) => readonly Obb[];
  /** what the level is doing to everybody's weight just now, 1 = nothing */
  gravity?: number;
  /** how fast and which way belts run just now: 1 as built, -1 backwards, 0 stopped */
  belts?: number;
}
export interface MoveResult { crossed: { from: string; door: number; to: string; dyaw: number } | null; moved: number; jumped: boolean; /** downward speed on touching down, else 0 */ landed: number }
export const WALK = 2.5, SPRINT = 4.6, CROUCH = 1.2;
export const JUMP = 5, GRAVITY = 13.5;
/** What a foot can step onto without jumping, the tallest thing anyone can stand on, and how much room a body needs. */
const STEP = 0.2, PERCH = 1.5, BODY = 1.72;
const topOf = (c: Obb) => c.y + c.h;
/** Too tall to stand on, or higher than the feet: it is in the way. */
const blocks = (c: Obb, y: number) => { const t = topOf(c); return (t > PERCH && !c.foot?.high && !c.foot?.bounce) || t > y + STEP; };
/** Height of whatever is underfoot. */
export function groundAt(sets: readonly (readonly Obb[])[], x: number, z: number, y: number): number {
  const c = underfoot(sets, x, z, y); return c ? topOf(c) : 0;
}
/** The thing underfoot, or null on the bare floor. */
export function underfoot(sets: readonly (readonly Obb[])[], x: number, z: number, y: number): Obb | null {
  let g = 0, on: Obb | null = null; for (const set of sets) for (const c of set) { const t = topOf(c); if (t > g && !blocks(c, y) && pushOut(x, z, 0.2, c)) { g = t; on = c; } } return on;
}

const cache = new WeakMap<RoomInst, { rev: number; n: number; cols: Obb[] }>();
export function cachedColliders(r: RoomInst): Obb[] {
  const c = cache.get(r);
  if (c && c.rev === r.rev && c.n === r.props.length) return c.cols;
  const cols = roomColliders(r);
  cache.set(r, { rev: r.rev, n: r.props.length, cols });
  return cols;
}
const pads = new WeakMap<RoomInst, { rev: number; n: number; cols: Obb[] }>();
/** Low things that do something to the feet on them but are in nobody's way: springy beds, sounding keys. Only movement asks. */
export function cachedPads(r: RoomInst): Obb[] {
  const c = pads.get(r); if (c && c.rev === r.rev && c.n === r.props.length) return c.cols;
  const cols = r.props.filter(p => { const d = propDef(p.kind); return d.foot && !d.solid; }).map(propObb); pads.set(r, { rev: r.rev, n: r.props.length, cols }); return cols;
}
/** Everything in a room that feet can rest on or run into. */
const footing = (r: RoomInst, env: MoveEnv) => [cachedColliders(r), env.extra?.(r.id) ?? [], cachedPads(r)];
/** Depth of water around something whose feet are `y` above the floor: on a stepping stone or mid-leap you are dry. */
export function waterDepthAt(room: RoomInst, x: number, z: number, y = 0): number {
  const w = room.features.water;
  if (!w || y > Math.max(0.2, w.rect ? 0 : w.depth)) return 0;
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
  const res: MoveResult = { crossed: null, moved: 0, jumped: false, landed: 0 };
  const dt = clamp(i.dt, 0, 0.1);
  s.yaw = wrapAngle(i.yaw + (i.room && i.room !== s.room ? yawBetween(env, i.room, s.room) : 0)); s.pitch = clamp(i.pitch, -1.5, 1.5);
  s.crouch = i.crouch;
  let room = env.rooms.get(s.room);
  if (!room) return res;
  const len = Math.hypot(i.mx, i.mz), n = len > 1 ? 1 / len : 1;
  s.sprinting = i.sprint && env.canSprint && !i.crouch && i.mz > 0.1 && len > 0.1;
  const depth = waterDepthAt(room, s.x, s.z, s.y ?? 0);
  const wade = depth > 0.3 ? clamp(1 - depth * 0.4, 0.4, 1) : 1;
  const sp = (s.sprinting ? SPRINT : s.crouch ? CROUCH : WALK) * env.speed * wade;
  const want = rotY(i.mx * n * sp, -i.mz * n * sp, s.yaw);
  s.y ??= 0; s.vy ??= 0;
  const under = groundAt(footing(room, env), s.x, s.z, s.y); let grounded = s.vy <= 0 && s.y <= under + 0.02;
  if (i.jump && grounded && env.canJump && depth < 1.2) { s.vy = JUMP * clamp(0.55 + env.speed * 0.45, 0.7, 1) * (depth > 0.3 ? 0.75 : 1); s.y = Math.max(s.y, under); grounded = false; res.jumped = true; }
  const k = 1 - Math.exp(-(grounded ? 12 : 7.5) * dt); // less say in where you go once you are off the ground
  s.vx += (want.x - s.vx) * k; s.vz += (want.z - s.vz) * k;
  const cur = room.features.water?.current;
  const ride = grounded ? underfoot(footing(room, env), s.x, s.z, s.y) : null, run = ride?.foot?.carry ? rotY(0, -ride.foot.carry * (env.belts ?? 1), ride.rot) : null;
  const cx = run ? run.x : depth > 0.3 && cur ? cur.x : 0, cz = run ? run.z : depth > 0.3 && cur ? cur.z : 0;
  const total = Math.hypot((s.vx + cx) * dt, (s.vz + cz) * dt);
  const steps = Math.max(grounded ? 1 : Math.ceil(dt / 0.034), Math.ceil(total / 0.2), 1);
  for (let q = 0; q < steps; q++) {
    const ox = s.x, oz = s.z;
    const p = { x: s.x + ((s.vx + cx) * dt) / steps, z: s.z + ((s.vz + cz) * dt) / steps };
    const rm = room;
    const sets = footing(rm, env), y: number = s.y ?? 0, pull = GRAVITY * (rm.features.gravity ?? 1) * (env.gravity ?? 1);
    for (let it = 0; it < 2; it++) for (const set of sets) for (const c of set) { if (!blocks(c, y)) continue; const o = pushOut(p.x, p.z, PLAYER_R, c); if (o) { p.x = o.x; p.z = o.z; } }
    const door = resolveOuter(rm, p, PLAYER_R, d => doorPassable(d) && !!env.rooms.get(d.to!.room) && (env.canPass?.(rm, d) ?? true));
    res.moved += Math.hypot(p.x - ox, p.z - oz);
    s.x = p.x; s.z = p.z;
    { // up and down
      const h = dt / steps, on = underfoot(sets, s.x, s.z, y), g = on ? topOf(on) : 0; let vy: number = s.vy ?? 0, ny: number = y;
      if (vy <= 0 && y <= g + 0.02) { ny = g; vy = 0; }
      else {
        vy -= pull * h; ny = y + vy * h; const roof = rm.features.outdoor ? Infinity : Math.max(0, rm.h - BODY);
        if (ny > roof) { ny = Math.max(g, roof); vy = Math.min(0, vy); }
        if (ny <= g) {
          ny = g; const down = -vy, spring = on?.foot?.bounce ?? 0; vy = 0;
          if (spring && down > 2 && !i.crouch) vy = Math.min(spring, down * 1.3); // each drop throws you higher than the last, up to what the bed has in it; crouch to stop
          else if (down > 0) res.landed = down;
        }
      }
      s.y = ny; s.vy = vy;
    }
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
