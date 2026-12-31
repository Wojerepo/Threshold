/** Merges snapshots into a GameView, predicts our own movement and interpolates everyone else. */
import { DOOR_W, EYE_CROUCH, EYE_DOWNED, EYE_STAND, doorPassable, furnitureObbs, furnitureSolid, lerp, stepMovement, wrapAngle, type EntityView, type InputCmd, type MoveEnv, type MoveState, type Obb, type PlayerView, type Snapshot } from '@threshold/shared';
import { FLOORS, itemDef } from '@threshold/content';
import type { GameView } from '../contracts.ts';

type Mv = { id: string; room: string; x: number; z: number; yaw: number; y?: number };
export class ClientState {
  view: GameView | null = null;
  /** Our own feet just left the ground. */
  onHop: (() => void) | null = null;
  private pending: InputCmd[] = []; private seq = 0; private st: MoveState | null = null; private err = { x: 0, z: 0 };
  private base = 0; private at = 0; private cols: Obb[] = []; private speed = 0; private stand = EYE_STAND; private lift = 0;
  private env(): MoveEnv { const v = this.view!, h = v.run?.hazard, e = h?.on && v.self.room !== 'hub' ? FLOORS.get(v.run!.floorId)?.events?.find(q => q.id === h.id) : undefined; return { gravity: e?.gravity ?? 1, belts: e?.belts ?? 1, rooms: v.rooms, speed: v.self.speed, canSprint: v.self.canSprint, canJump: v.self.canJump, extra: id => (id === 'hub' ? this.cols : []), canPass: (r, d) => d.kind !== 'threshold' || r.id !== 'hub' || !v.run || v.run.phase !== 'sealed' }; }
  apply(s: Snapshot, now: number) {
    let v = this.view;
    if (!v) v = this.view = { t: s.t, dt: 0, self: s.self, pose: { room: s.self.room, x: s.self.x, z: s.self.z, yaw: s.self.yaw, pitch: s.self.pitch, eye: EYE_STAND, y: 0, air: false, zoom: 1, speed: 0, crouch: false, sprinting: false }, players: [], entities: [], ground: [], patches: [], rooms: new Map(), run: null, inv: null, base: null, uiOpen: false };
    for (const r of s.rooms ?? []) v.rooms.set(r.id, r); for (const id of s.dropRooms ?? []) v.rooms.delete(id);
    if (s.inv) v.inv = s.inv;
    if (s.base) { if (!s.base.catalog) s.base.catalog = v.base?.catalog ?? []; v.base = s.base; this.cols = s.base.furniture.flatMap(f => { const d = itemDef(f.itemId)?.furniture; return d && furnitureSolid(d) ? furnitureObbs(f, d) : []; }); }
    v.self = s.self; v.players = s.players; v.entities = s.entities; v.ground = s.ground; v.patches = s.patches; v.run = s.run;
    this.base = s.t; this.at = now; this.record(s, now);
    // reconcile: start from the host's truth and replay what it has not seen yet
    this.pending = this.pending.filter(i => i.seq > s.self.ack);
    const old = this.st, n: MoveState = { room: s.self.room, x: s.self.x, z: s.self.z, yaw: s.self.yaw, pitch: s.self.pitch, vx: s.self.vx, vz: s.self.vz, crouch: s.self.crouch, sprinting: false, y: s.self.y, vy: s.self.vy };
    if (s.self.state === 'dead') this.pending = [];
    const env = this.env(); for (const i of this.pending) stepMovement(n, i, env);
    if (old && old.room === n.room) { const dx = old.x + this.err.x - n.x, dz = old.z + this.err.z - n.z; this.err = Math.hypot(dx, dz) < 1.5 ? { x: dx, z: dz } : { x: 0, z: 0 }; if (this.pending.length) { n.yaw = old.yaw; n.pitch = old.pitch; } } else this.err = { x: 0, z: 0 };
    this.st = n;
  }
  face(yaw: number, pitch = 0) { if (this.st) { this.st.yaw = yaw; this.st.pitch = pitch; } }
  /** Run one frame of input locally and queue it for the host. Returns inputs to send. */
  frame(inp: { mx: number; mz: number; dyaw: number; dpitch: number; sprint: boolean; crouch: boolean; jump?: boolean }, dt: number, now: number): InputCmd | null {
    const v = this.view, s = this.st; if (!v || !s) return null;
    v.dt = dt; v.t = Math.max(v.t, this.base + Math.min(0.25, (now - this.at) / 1000));
    let cmd: InputCmd | null = null;
    if (v.self.state !== 'dead') {
      cmd = { seq: ++this.seq, dt: Math.min(dt, 0.1), mx: inp.mx, mz: inp.mz, yaw: wrapAngle(s.yaw + inp.dyaw), pitch: Math.max(-1.45, Math.min(1.45, s.pitch + inp.dpitch)), sprint: inp.sprint, crouch: inp.crouch, ...(inp.jump ? { jump: true } : {}), room: s.room };
      const down = v.self.state === 'downed', r = stepMovement(s, down ? { ...cmd, sprint: false, crouch: true, jump: false } : cmd, this.env());
      if (r.jumped) this.onHop?.();
      if (r.crossed) this.err = { x: 0, z: 0 };
      this.speed = lerp(this.speed, r.moved / Math.max(dt, 1e-3), Math.min(1, dt * 10));
      this.pending.push(cmd); if (this.pending.length > 120) this.pending.shift();
    }
    const k = Math.exp(-dt * 12); this.err.x *= k; this.err.z *= k;
    const P = v.pose, eye = v.self.state !== 'alive' ? EYE_DOWNED : s.crouch ? EYE_CROUCH : EYE_STAND;
    // a leftover correction must never put the camera through a wall or doorway
    const room = v.rooms.get(s.room), clear = room && Math.abs(s.x + this.err.x) < room.w / 2 - 0.12 && Math.abs(s.z + this.err.z) < room.d / 2 - 0.12;
    if (!clear && room && !room.doors.some(d => doorPassable(d) && Math.hypot(s.x, s.z) > Math.min(room.w, room.d) / 2 - DOOR_W)) this.err = { x: 0, z: 0 };
    // in the air the eye follows the feet exactly; stepping up or down a ledge is eased
    const y = s.y ?? 0, air = Math.abs(s.vy ?? 0) > 0.01; this.lift = air ? y : lerp(this.lift, y, Math.min(1, dt * 16)); this.stand = lerp(this.stand, eye, Math.min(1, dt * 9));
    Object.assign(P, { room: s.room, x: s.x + (clear ? this.err.x : 0), z: s.z + (clear ? this.err.z : 0), yaw: s.yaw, pitch: s.pitch, eye: this.stand + this.lift, y: this.lift, air, zoom: v.self.camera ? P.zoom : 1, speed: this.speed, crouch: s.crouch, sprinting: s.sprinting });
    this.smooth(v.players, now); this.smooth(v.entities, now);
    return cmd;
  }
  /** Where everyone was, stamped with the host's clock, so they can be played back at an even pace however unevenly the news arrives. */
  private track = new Map<string, (Mv & { t: number })[]>(); private lag: number | null = null; private every = 1 / 15; private lastT = 0;
  private record(s: Snapshot, now: number) {
    const late = now / 1000 - s.t; this.lag = this.lag === null || late < this.lag || late > this.lag + 1.5 ? late : this.lag + (late - this.lag) * 0.02;
    const gap = s.t - this.lastT; if (gap > 0.01 && gap < 0.5) this.every += (gap - this.every) * 0.1; this.lastT = s.t; const seen = new Set<string>();
    for (const o of [...s.players, ...s.entities]) { seen.add(o.id); let h = this.track.get(o.id); if (!h) this.track.set(o.id, (h = [])); const p = h.at(-1); if (p && s.t <= p.t) { if (s.t < p.t - 1) h.length = 0; else continue; } h.push({ t: s.t, id: o.id, room: o.room, x: o.x, z: o.z, yaw: o.yaw, y: (o as PlayerView).y ?? 0 }); if (h.length > 12) h.shift(); }
    for (const id of this.track.keys()) if (!seen.has(id)) this.track.delete(id);
  }
  private smooth(list: (PlayerView | EntityView)[], now: number) {
    const at = now / 1000 - (this.lag ?? 0) - Math.min(0.22, this.every * 1.6 + 0.015); // a snapshot and a half behind: there is nearly always a next one to walk towards
    for (let i = 0; i < list.length; i++) {
      const o = list[i]!, h = this.track.get(o.id); if (!h?.length) continue; let k = h.length - 1; while (k > 0 && h[k - 1]!.t >= at) k--; const b = h[k]!, a = h[k - 1];
      const f = a && b.t > a.t ? Math.max(0, Math.min(1, (at - a.t) / (b.t - a.t))) : 1, cut = !a || a.room !== b.room || Math.hypot(a.x - b.x, a.z - b.z) > 3, q = cut ? (a && f < 0.5 ? a : b) : { room: b.room, x: lerp(a!.x, b.x, f), z: lerp(a!.z, b.z, f), yaw: a!.yaw + wrapAngle(b.yaw - a!.yaw) * f, y: lerp(a!.y ?? 0, b.y ?? 0, f) };
      list[i] = Object.assign({}, o, { room: q.room, x: q.x, z: q.z, yaw: q.yaw, y: q.y ?? 0 });
    }
  }
}
