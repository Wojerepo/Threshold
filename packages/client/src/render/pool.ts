/**
 * The simulation keeps every floor at y=0 and describes a pool only as "water of this depth over this rectangle".
 * Visually those rectangles are basins sunk into the floor, so whatever stands in one is lowered to match.
 */
import { clamp, type RoomInst } from '@threshold/shared';
export const POOL_SURFACE = -0.07;
export interface Basin { x0: number; x1: number; z0: number; z1: number; depth: number }
export function basin(r: RoomInst): Basin | null {
  const w = r.features.water; if (!w?.rect || w.depth <= 0.2) return null; const q = w.rect, hw = r.w / 2, hd = r.d / 2;
  const b = { x0: Math.max(-hw, q.x - q.w / 2), x1: Math.min(hw, q.x + q.w / 2), z0: Math.max(-hd, q.z - q.d / 2), z1: Math.min(hd, q.z + q.d / 2), depth: Math.min(w.depth, 5) };
  return b.x1 - b.x0 < 0.1 || b.z1 - b.z0 < 0.1 ? null : b;
}
/** How far below the floor something standing here is. `rest` = lying on the bottom rather than wading or swimming; `y` = feet above the floor, on a stepping stone or in mid-leap. */
export function poolDrop(r: RoomInst | undefined, x: number, z: number, rest = false, y = 0): number {
  const b = r && basin(r); if (!b) return 0; const e = Math.min(x - b.x0, b.x1 - x, z - b.z0, b.z1 - z); if (e <= 0) return 0;
  return (rest ? b.depth : b.depth > 1.3 ? 1.9 : b.depth) * (rest ? 1 : clamp(e / 0.45) ** 2 * (3 - 2 * clamp(e / 0.45))) * (1 - clamp(y / 0.35));
}
/** Water surface height in room space, or null. */
export const surfaceY = (r: RoomInst): number | null => { const w = r.features.water; return !w || w.depth <= 0.01 ? null : basin(r) ? POOL_SURFACE : w.depth; };
