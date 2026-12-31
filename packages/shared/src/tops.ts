/**
 * Things standing on other things. Height is never stored: it follows from what is underneath, so a save cannot hold a
 * lamp in mid air, and taking a table away simply leaves its lamp on the floor.
 */
import type { FurnitureDef, PropKind } from './content-types.ts';
import type { FurnitureSave } from './save.ts';
import { propDef } from './props.ts';
import { rotY } from './math.ts';

/** Flat tops you can put things on, in metres. */
export const TOPS: Partial<Record<PropKind, number>> = {
  desk: 0.75, table: 0.75, round_table: 0.75, party_table: 0.8, meg_table: 0.75, dresser: 1.0, nightstand: 0.55, kitchen_counter: 0.92, kitchen_unit: 0.95, workbench: 0.95, workbench_heavy: 0.95, electronics_bench: 0.85,
  reception_desk: 1.1, freezer: 0.9, filing_cabinet: 1.35, crate: 0.9, meg_crate: 0.7, ammo_crate: 0.4, footlocker: 0.5, barrel: 0.9, piano: 1.25, bench: 0.46, school_desk: 0.73, hay_bale: 1.2, battery_bank: 1.1, machine_block: 2.2, fridge: 1.75, stove: 0.95, copier: 1.1, returns_bin: 1.0,
  home_table_farm: 0.76, home_table_side: 0.56, home_sideboard: 0.86, home_trunk: 0.56, home_pew: 0.45,
} as Partial<Record<PropKind, number>>;
export interface Standing { kind: string; x: number; z: number; rot: number }
/** Highest flat top under a point, or 0 for the floor. `inset` keeps things from balancing on an edge. */
export function topAt(things: Iterable<Standing>, x: number, z: number, inset = 0.04): number {
  let y = 0; for (const t of things) { const h = TOPS[t.kind as PropKind]; if (!h || h > 1.6 || h <= y) continue; const d = propDef(t.kind), p = rotY(x - t.x, z - t.z, -t.rot); if (Math.abs(p.x) <= d.w / 2 - inset && Math.abs(p.z) <= d.d / 2 - inset) y = h; } return y;
}
/** Small enough to stand on a table. */
export const perches = (d: FurnitureDef) => { const { w, d: dd, h } = d.footprint, m = Math.max(w, dd); return !d.structure && !d.hang && !/chair|rug|mattress|suitcase/.test(d.prop) && ((h <= 0.75 && m <= 0.85) || (h <= 1.25 && m <= 0.52)) && !TOPS[d.prop]; };
type Defs = (id: string) => FurnitureDef | undefined;
const EDGE = 0.1;
export const furnitureTop = (all: FurnitureSave[], defOf: Defs, def: FurnitureDef | undefined, x: number, z: number, uid?: string): number =>
  def && perches(def) ? topAt((function* () { for (const f of all) { const d = f.uid === uid ? undefined : defOf(f.itemId); if (d) yield { kind: d.prop, x: f.x, z: f.z, rot: f.rot }; } })(), x, z, EDGE) : 0;
/** Does something else already stand on this spot of the same top? */
export function crowded(all: FurnitureSave[], defOf: Defs, def: FurnitureDef, x: number, z: number, uid?: string): boolean {
  const r = Math.min(def.footprint.w, def.footprint.d) / 2;
  return all.some(f => { const d = f.uid === uid ? undefined : defOf(f.itemId); return !!d && perches(d) && Math.hypot(f.x - x, f.z - z) < r + Math.min(d.footprint.w, d.footprint.d) / 2 - 0.03 && furnitureTop(all, defOf, d, f.x, f.z, f.uid) > 0; });
}
