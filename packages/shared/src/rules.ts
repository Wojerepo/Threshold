/** Numbers and small formulas that both the host and the UI need. */
import type { FloorDef, FurnitureDef, ItemDef } from './content-types.ts';
import type { FurnitureSave } from './save.ts';
import type { Obb } from './geometry.ts';

export const WEIGHT_CAP = 30, WEIGHT_COMFORT = 12;
/** RP needed on top of the key and the documentation count to open a destination. */
export const unlockCost = (f: FloorDef) => (f.unlock.key ? 15 + f.danger * 15 : 0);
export const RESOLVE_COST = 20;
export const REROLL_COST = 15;
/** Terminal appraisal. Every 8 of the same item submitted halves the price; the count halves on each refresh. */
export const appraise = (def: ItemDef | undefined, count: number, alreadySubmitted: number) => {
  if (!def || !def.value || def.unique) return 0;
  let sum = 0;
  for (let i = 0; i < count; i++) sum += def.value * Math.pow(0.5, (alreadySubmitted + i) / 8);
  return Math.floor(sum);
};
export const HUB_TIERS = [
  { w: 9, d: 8, name: 'Safe room', stash: { w: 10, h: 8 }, cost: {} as Record<string, number> },
  { w: 12, d: 10, name: 'Shored-up node', stash: { w: 10, h: 10 }, cost: { 'item.component.scrap': 12, 'item.component.wiring': 4, 'item.component.cloth': 4 } },
  { w: 15, d: 12, name: 'Reinforced base', stash: { w: 10, h: 12 }, cost: { 'item.component.scrap': 24, 'item.component.wiring': 10, 'item.component.glass': 6, 'item.component.electronics': 4 } },
  { w: 19, d: 15, name: 'Anchor base', stash: { w: 10, h: 14 }, cost: { 'item.component.scrap': 40, 'item.component.wiring': 18, 'item.component.glass': 10, 'item.component.electronics': 10 } },
];
export const BASE_CAPACITY = 100;
export const OUTLET_PLUGS = { wall: 3, strip: 4 } as const;
/** Fraction of voltage left at the end of a cable run: free for 3 m, then 5% per metre. */
export const voltage = (metres: number) => Math.max(0.2, 1 - Math.max(0, metres - 3) * 0.05);
export const furnitureObb = (f: Pick<FurnitureSave, 'x' | 'z' | 'rot'>, def: FurnitureDef): Obb =>
  ({ x: f.x, z: f.z, hw: def.footprint.w / 2, hd: def.footprint.d / 2, rot: f.rot, h: def.footprint.h, y: 0 });
/** Every solid part of a piece. A doorway is two jambs with a gap. */
export function furnitureObbs(f: Pick<FurnitureSave, 'x' | 'z' | 'rot'>, def: FurnitureDef): Obb[] {
  const o = furnitureObb(f, def);
  if (def.structure !== 'door') return [o];
  const gap = 0.95, side = (def.footprint.w - gap) / 2, off = gap / 2 + side / 2, c = Math.cos(f.rot), s = Math.sin(f.rot);
  return [-1, 1].map(k => ({ ...o, x: f.x + c * off * k, z: f.z - s * off * k, hw: side / 2 }));
}
export const BUILD_GRID = 0.5;
/** Structure snaps to a half-metre grid and quarter turns; everything else to 5 cm and 15 degrees. */
export function snapPlacement(def: FurnitureDef, x: number, z: number, rot: number) {
  if (!def.structure) return { x: Math.round(x * 20) / 20, z: Math.round(z * 20) / 20, rot: Math.round(rot / (Math.PI / 12)) * (Math.PI / 12) };
  const r = Math.round(rot / (Math.PI / 2)) * (Math.PI / 2);
  return { x: Math.round(x / BUILD_GRID) * BUILD_GRID, z: Math.round(z / BUILD_GRID) * BUILD_GRID, rot: r };
}
/** Flat or tiny furniture (rugs, desk lamps, mattresses) does not block walking. */
export const furnitureSolid = (def: FurnitureDef) => !def.hang && def.footprint.h > 0.35 && Math.max(def.footprint.w, def.footprint.d) > 0.42;
