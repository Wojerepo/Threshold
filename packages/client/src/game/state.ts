/** Merges snapshots into a GameView, predicts our own movement and interpolates everyone else. */
import { DOOR_W, EYE_CROUCH, EYE_DOWNED, EYE_STAND, doorPassable, furnitureObbs, furnitureSolid, lerp, stepMovement, wrapAngle, type EntityView, type InputCmd, type MoveEnv, type MoveState, type Obb, type PlayerView, type Snapshot } from '@threshold/shared';
import { itemDef } from '@threshold/content';
import type { GameView } from '../contracts.ts';

type Mv = { id: string; room: string; x: number; z: number; yaw: number; y?: number };
export class ClientState {
  view: GameView | null = null;
  /** Our own feet just left the ground. */
  onHop: (() => void) | null = null;
  private pending: InputCmd[] = []; private seq = 0; private st: MoveState | null = null; private err = { x: 0, z: 0 };
  private base = 0; private at = 0; private cols: Obb[] = []; private shown = new Map<string, Mv>(); private speed = 0; private stand = EYE_STAND; private lift = 0;
  private env(): MoveEnv { const v = this.view!; return { rooms: v.rooms, speed: v.self.speed, canSprint: v.self.canSprint, canJump: v.self.canJump, extra: id => (id === 'hub' ? this.cols : []), canPass: (r, d) => d.kind !== 'threshold' || r.id !== 'hub' || !v.run || v.run.phase !== 'sealed' }; }
  apply(s: Snapshot, now: number) {
    let v = this.view;
    if (!v) v = this.view = { t: s.t, dt: 0, self: s.self, pose: { room: s.self.room, x: s.self.x, z: s.self.z, yaw: s.self.yaw, pitch: s.self.pitch, eye: EYE_STAND, y: 0, air: false, zoom: 1, speed: 0, crouch: false, sprinting: false }, players: [], entities: [], ground: [], patches: [], rooms: new Map(), run: null, inv: null, base: null, uiOpen: false };
    for (const r of s.rooms ?? []) v.rooms.set(r.id, r); for (const id of s.dropRooms ?? []) v.rooms.delete(id);
    if (s.inv) v.inv = s.inv;
    if (s.base) { v.base = s.base; this.cols = s.base.furniture.flatMap(f => { const d = itemDef(f.itemId)?.furniture; return d && furnitureSolid(d) ? furnitureObbs(f, d) : []; }); }
    v.self = s.self; v.players = s.players; v.entities = s.entities; v.ground = s.ground; v.patches = s.patches; v.run = s.run;
    this.base = s.t; this.at = now;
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
    this.smooth(v.players, dt); this.smooth(v.entities, dt);
    return cmd;
  }
  private smooth(list: (PlayerView | EntityView)[], dt: number) {
    const k = 1 - Math.exp(-dt * 14);
    for (let i = 0; i < list.length; i++) {
      const o = list[i]!, p = this.shown.get(o.id);
      const raw = (o as { raw?: Mv }).raw ?? { id: o.id, room: o.room, x: o.x, z: o.z, yaw: o.yaw, y: (o as PlayerView).y ?? 0 };
      if (!p || p.room !== raw.room || Math.hypot(p.x - raw.x, p.z - raw.z) > 3) this.shown.set(o.id, { ...raw });
      else { p.x += (raw.x - p.x) * k; p.z += (raw.z - p.z) * k; p.yaw += wrapAngle(raw.yaw - p.yaw) * k; p.y = (p.y ?? 0) + ((raw.y ?? 0) - (p.y ?? 0)) * Math.min(1, k * 1.6); }
      const q = this.shown.get(o.id)!; list[i] = Object.assign({}, o, { x: q.x, z: q.z, yaw: q.yaw, y: q.y ?? 0, raw });
    }
    if (this.shown.size > 80) this.shown.clear();
  }
}
