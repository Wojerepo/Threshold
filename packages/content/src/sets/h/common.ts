import type { LootEntry, PropKind, Wall } from '@threshold/shared';
import { propDef } from '@threshold/shared';
import type { RoomBuilder } from '../../floors/helpers.ts';
export const wikidot = (n: number) => `https://backrooms-wiki.wikidot.com/level-${n}`;
export const SIDES: Wall[] = ['n', 'e', 's', 'w'];
export const span = (b: RoomBuilder, w: Wall) => (w === 'n' || w === 's' ? b.w : b.d);
/** What is in a locked prize: [item, weight, least, most]. */
export const prizeLoot = (...e: [string, number, number?, number?][]): LootEntry[] => e.map(([id, weight, min = 1, max = min]) => ({ id: `item.${id}`, weight, min, max }));
export const MEDICINE = prizeLoot(['medical.bandage', 8, 1, 3], ['medical.first_aid', 6], ['medical.antibiotics', 5], ['medical.sedatives', 5, 1, 2], ['water.almond', 6, 1, 3], ['component.filter', 4, 1, 2]);
export const PROVISIONS = prizeLoot(['food.canned_soup', 7, 1, 3], ['food.canned_meat', 6, 1, 2], ['food.canned_peaches', 6, 1, 2], ['food.mre', 5, 1, 2], ['water.almond', 6, 1, 3], ['water.jug', 4], ['power.fuel_can', 4], ['power.battery', 6, 1, 3]);
export const WORKS = prizeLoot(['component.scrap', 8, 2, 5], ['component.motor', 6, 1, 2], ['component.electronics', 6, 1, 3], ['component.brass', 6, 2, 4], ['component.fasteners', 6, 2, 5], ['tool.repair_kit', 5], ['tool.lantern', 3], ['power.fuel_cell', 2]);
export const KEEPSAKES = prizeLoot(['junk.gold_watch', 6], ['junk.jewelry', 6, 1, 2], ['junk.hotel_silver', 5], ['research.document_page', 7, 1, 3], ['research.anomalous_shard', 4], ['tech.meg_lamp', 2], ['component.lens', 4]);
/** Cover the walls in something flat, leaving the doorways alone. */
export const clad = (b: RoomBuilder, kind: PropKind, at: [Wall, number][], step = propDef(kind).w) => {
  for (const w of SIDES) { const L = span(b, w), n = Math.floor(L / step), gap = L / n; for (let i = 0; i < n; i++) { const a = -L / 2 + (i + 0.5) * gap; if (at.every(([q, d]) => q !== w || Math.abs(d - a) > step / 2 + 0.68)) b.wall(w, kind, a); } } return b;
};
/** Tile a ceiling with something four metres square. */
export const overhead = (b: RoomBuilder, kind: PropKind, s = 4) => { for (let x = -b.w / 2 + s / 2; x < b.w / 2; x += s) for (let z = -b.d / 2 + s / 2; z < b.d / 2; z += s) b.put(kind, x, z); return b; };
