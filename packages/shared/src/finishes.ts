/** Wall, floor and ceiling finishes for the base. Ids live in saves: never rename one. */
export type Surface = 'wall' | 'ceiling' | 'floor';
export type Zone = 'core' | 'dug';
export type Finish = Partial<Record<Surface, string>>;
export interface FinishDef { id: string; surface: Surface; name: string; text: string; /** material set under art/materials */ mat: string; tint: number; trim: number; cost: Record<string, number> }
const c = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`item.component.${k}`, v]));
const f = (surface: Surface, slug: string, name: string, mat: string, tint: number, trim: number, cost: Record<string, number>, text: string): FinishDef => ({ id: `finish.${surface}.${slug}`, surface, name, text, mat, tint, trim, cost: c(cost) });
const PAPER = { cloth: 4, tape: 1 };
export const FINISHES: FinishDef[] = [
  f('wall', 'sprig', 'Red Sprig Paper', 'paper_sprig', 0xffffff, 0xd8cfb6, PAPER, 'Somebody\u2019s grandmother\u2019s spare room.'),
  f('wall', 'stripe', 'Sage Stripe Paper', 'paper_stripe', 0xffffff, 0xe0dac6, PAPER, 'Makes the ceiling feel higher.'),
  f('wall', 'trellis', 'Blue Trellis Paper', 'paper_trellis', 0xffffff, 0xcfd3c6, PAPER, 'Neat, calm, always lined up.'),
  f('wall', 'retro', 'Orange Arches Paper', 'paper_retro', 0xffffff, 0x6b3f26, PAPER, 'Loud. You will never lose the way to this room.'),
  f('wall', 'fern', 'Fern Paper', 'paper_fern', 0xffffff, 0x4a3a28, PAPER, 'The nearest thing to outdoors that is not trying to eat you.'),
  f('wall', 'stars', 'Night Sky Paper', 'paper_stars', 0xffffff, 0xc9b681, PAPER, 'None of these are real constellations. You have checked.'),
  f('wall', 'damask', 'Hotel Damask', 'hotel_damask', 0xffffff, 0x5a3a24, PAPER, 'Salvaged from a long corridor. Do not listen to it.'),
  f('wall', 'cream', 'Cream Paint', 'plaster_clean', 0xe8dfc8, 0xf0ead8, { cloth: 2, tape: 1 }, 'Two coats over everything.'),
  f('wall', 'green', 'Green Paint', 'plaster_clean', 0x8fa58c, 0xe4e0d0, { cloth: 2, tape: 1 }, 'Hospital colour. Oddly restful.'),
  f('wall', 'panel', 'Wood Panelling', 'wood_panel', 0xffffff, 0x4a3322, { wood: 6, fasteners: 3 }, 'Dark boards from floor to ceiling. Warmer and quieter.'),
  f('floor', 'parquet', 'Parquet', 'parquet', 0xffffff, 0, { wood: 6, fasteners: 2 }, 'Polished with a sock.'),
  f('floor', 'carpet', 'Grey Carpet', 'carpet_office', 0xb8b4a8, 0, { cloth: 6 }, 'Dry carpet. You had forgotten.'),
  f('floor', 'rose', 'Hotel Carpet', 'hotel_carpet', 0xffffff, 0, { cloth: 6 }, 'Thick enough to swallow footsteps.'),
  f('floor', 'tile', 'White Tile', 'pool_tile', 0xffffff, 0, { glass: 4, scrap: 2 }, 'Wipes clean.'),
  f('ceiling', 'plaster', 'White Plaster', 'plaster_clean', 0xf0ece0, 0, { cloth: 3, tape: 1 }, 'Smooth, bright, no more flakes in the soup.'),
  f('ceiling', 'boards', 'Board Ceiling', 'plywood', 0xd9c3a0, 0, { wood: 5, fasteners: 2 }, 'Hides the pipes. Not the sound of them.'),
];
export const finishDef = (id: string | null | undefined) => FINISHES.find(x => x.id === id);
export const zoneOfFinish = (all: Partial<Record<Zone, Finish>> | undefined, z: Zone, s: Surface) => finishDef(all?.[z]?.[s]);
/** Ceiling height in metres for each time it has been raised. */
export const HUB_H = [2.9, 3.2, 3.5, 3.8] as const;
export const raiseCost = (lift: number): Record<string, number> => c({ scrap: 6 + lift * 4, wood: 4 + lift * 2, fasteners: 2 + lift });
/** Comfort from finished surfaces, on the same scale as furniture. */
export const finishComfort = (all: Partial<Record<Zone, Finish>> | undefined, lift: number) => (['wall', 'ceiling', 'floor'] as const).reduce((a, s) => a + (finishDef(all?.core?.[s]) ? 1 : 0) + (finishDef(all?.dug?.[s]) ? 0.5 : 0), 0) + lift * 0.5;
