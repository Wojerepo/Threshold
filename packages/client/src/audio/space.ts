/** Where a sound sits for the listener. Rooms are separate coordinate spaces, so anything next door is heard at the doorway. */
import { doorOutYaw, doorPassable, doorPos, forward, portalTransform, type RoomInst } from '@threshold/shared';
import type { GameView } from '../contracts.ts';

export interface Heard {
  /** position in the listener's room space */
  x: number; z: number; hops: number;
  /** low-pass cutoff in Hz and level factor from passing through doorways */
  cut: number; gain: number;
}
const CUT = [20000, 1900, 750, 380, 240], GAIN = [1, 0.62, 0.3, 0.13, 0.05];
export const MAX_HOPS = 4;
interface Path { hops: number; via: { from: string; door: number }[] }

export class Space {
  private from = ''; private rev = -1; private paths = new Map<string, Path>();
  private refresh(view: GameView) {
    let rev = view.rooms.size;
    for (const r of view.rooms.values()) rev = (rev * 31 + r.rev) | 0;
    if (this.from === view.pose.room && this.rev === rev) return;
    this.from = view.pose.room; this.rev = rev; this.paths.clear();
    this.paths.set(this.from, { hops: 0, via: [] });
    let edge = [this.from];
    for (let h = 1; h <= MAX_HOPS && edge.length; h++) {
      const next: string[] = [];
      for (const id of edge) {
        const r = view.rooms.get(id), p = this.paths.get(id)!; if (!r) continue;
        for (const d of r.doors) {
          if (!d.to || this.paths.has(d.to.room) || !view.rooms.has(d.to.room)) continue;
          const shut = doorPassable(d) ? 0 : 1;    // a locked or barricaded door muffles like another room
          this.paths.set(d.to.room, { hops: Math.min(MAX_HOPS, p.hops + 1 + shut), via: [...p.via, { from: id, door: d.i }] });
          next.push(d.to.room);
        }
      }
      edge = next;
    }
  }
  locate(view: GameView, room: string, x: number, z: number): Heard | null {
    this.refresh(view);
    const p = this.paths.get(room); if (!p) return null;
    if (!p.via.length) return { x, z, hops: 0, cut: CUT[0]!, gain: 1 };
    // walk back along the doorways, summing the real distance
    let len = 0, px = x, pz = z;
    for (let i = p.via.length - 1; i >= 0; i--) {
      const v = p.via[i]!, a = view.rooms.get(v.from), d = a?.doors[v.door], b = d?.to && view.rooms.get(d.to.room);
      if (!a || !d?.to || !b?.doors[d.to.door]) return null;
      const t = portalTransform(a, v.door, b, d.to.door), dp = doorPos(a, d);
      len += Math.hypot(px - t.pb.x, pz - t.pb.z);
      if (i > 0) { px = dp.x; pz = dp.z; continue; }
      const out = forward(doorOutYaw(d.wall)), fx = dp.x + out.x * len, fz = dp.z + out.z * len;
      // through a single open doorway a little of the true direction still shows
      const own = p.hops === 1 ? t.invert(px, pz) : { x: fx, z: fz };
      return { x: fx * 0.7 + own.x * 0.3, z: fz * 0.7 + own.z * 0.3, hops: p.hops, cut: CUT[p.hops]!, gain: GAIN[p.hops]! };
    }
    return null;
  }
}
export const roomVolume = (r: RoomInst) => r.w * r.d * Math.min(r.h, 12);
