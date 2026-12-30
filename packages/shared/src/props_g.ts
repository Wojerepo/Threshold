/** Furniture and landmarks for level set G. Same shape as PROPS in props.ts; ids must be new. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
export const PROPS_G = {
  // 828: a fort made of pillows
  pillow_wall: p(2.0, 0.7, 2.4),
  pillow_post: p(0.7, 0.7, 2.4),
  pillow_canopy: p(2.0, 2.0, 0.6, false),
  pillow_heap: p(2.0, 2.0, 0.95),
  pillow_burrow: p(2.2, 2.0, 1.6, true, { hide: true }),
  pillow_lamp: p(0.6, 0.45, 0.4, false),
  quilt_flat: p(2.8, 2.2, 0.04, false),
  quilt_line: p(3.0, 0.2, 2.0, false),
  quilt_tent: p(2.8, 2.4, 1.8, true, { hide: true }),
  plush_bear: p(1.1, 1.0, 1.3, true, { loot: 'suitcase' }),
  // 974: the pink house
  pink_window: p(1.7, 0.2, 1.7, false),
  pink_rug: p(2.3, 1.5, 0.02, false),
  pink_banquette: p(2.4, 0.7, 1.05),
  pink_table: p(1.6, 0.9, 0.76),
  pink_bed: p(1.3, 2.1, 1.3, true, { hide: true }),
  pink_fridge: p(0.8, 0.75, 1.8, true, { loot: 'fridge' }),
  pink_counter: p(1.6, 0.65, 1.0, true, { loot: 'kitchen' }),
  pink_computer: p(1.3, 0.7, 1.35, true, { loot: 'desk' }),
  pink_dresser: p(1.2, 0.5, 1.1, true, { loot: 'dresser' }),
  pink_tub: p(0.9, 1.8, 0.65),
  pink_basin: p(0.9, 0.5, 1.9),
  pink_sofa: p(2.1, 0.95, 0.9),
  plush_row: p(1.5, 0.4, 0.5, false),
  cat_bed_vast: p(3.8, 3.8, 0.7),
} satisfies Record<string, PropDef>;
