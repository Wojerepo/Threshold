import type { JobDef, LootEntry, Wall } from '@threshold/shared';
import type { RoomBuilder } from '../../floors/helpers.ts';
export const page = (n: number) => `https://backrooms-wiki.wikidot.com/level-${n}`;
export const SIDES: Wall[] = ['n', 'e', 's', 'w'];
export const span = (b: RoomBuilder, w: Wall) => (w === 'n' || w === 's' ? b.w : b.d);
/** Runs of one thing along every wall, broken at the doors. `gates` repeats the room's doors. Pieces are `s` long and `gap` is what each door needs. */
export const fringe = (b: RoomBuilder, gates: string, kind: Parameters<RoomBuilder['wall']>[1], s: number, gap: number, inset = 0, sides: Wall[] = SIDES) => {
  const doors = gates.split(' ').map(q => ({ w: q[0] as Wall, at: Number(q.slice(1)) }));
  for (const w of sides) {
    const L = span(b, w) / 2 - (w === 'e' || w === 'w' ? inset : 0), cuts = doors.filter(d => d.w === w).map(d => d.at).sort((p, q) => p - q);
    let from = -L;
    for (const to of [...cuts, null]) { const end = to === null ? L : to - gap / 2, len = end - from; if (len >= s - 0.02) { const n = Math.max(1, Math.ceil(len / s - 0.05)); for (let i = 0; i < n; i++) b.wall(w, kind, from + s / 2 + (n > 1 ? (i * (len - s)) / (n - 1) : (len - s) / 2)); } if (to !== null) from = to + gap / 2; }
  }
  return b;
};
/** Prize loot: [id without `item.`, weight, least, most]. */
export const spoils = (...e: [string, number, number?, number?][]): LootEntry[] => e.map(([id, weight, min = 1, max = min]) => ({ id: `item.${id}`, weight, min, max }));
export const TREATS = spoils(['water.almond', 8, 1, 3], ['food.candy_bar', 6, 1, 3], ['medical.sedatives', 4], ['medical.first_aid', 5], ['medical.vitamins', 4], ['junk.gold_watch', 3], ['junk.jewelry', 4], ['tool.film', 4, 1, 2], ['component.cloth', 6, 2, 4]);
export const WORKS = spoils(['component.motor', 6, 1, 2], ['component.electronics', 7, 1, 3], ['component.wiring', 8, 2, 4], ['component.fasteners', 6, 2, 5], ['power.battery', 6, 1, 3], ['tool.repair_kit', 5], ['weapon.nail_gun', 1.5], ['ammo.nails', 4, 8, 20], ['power.fuel_cell', 2]);
export const FINDS = spoils(['research.document_page', 8, 1, 3], ['research.meg_report', 4], ['research.entity_sample', 5, 1, 2], ['tool.video_camera', 1.5], ['component.lens', 5, 1, 2], ['junk.jewelry', 4], ['tool.film', 5, 1, 2], ['tech.radio', 3]);
export const prize = (prop: NonNullable<JobDef['prize']>['prop'], name: string, loot: LootEntry[], rolls: [number, number] = [4, 6]): NonNullable<JobDef['prize']> => ({ prop, name, loot, rolls });
