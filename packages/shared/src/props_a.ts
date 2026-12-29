/** Furniture and landmarks for level set A. Same shape as PROPS in props.ts; ids must be new. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
export const PROPS_A = {
  // the white room
  sunken_table: p(1.7, 1.2, 0.6),
  sunken_wardrobe: p(1.4, 1.1, 1.5, true, { loot: 'dresser' }),
  test_card: p(0.75, 0.6, 1.5, false),
  copycat_door: p(1.3, 0.5, 2.3),
  white_void: p(1.0, 1.0, 0.03, false),
  white_lining: p(0.5, 0.05, 3.0, false),
  // engine halls
  glyph_arch: p(5.0, 0.7, 3.9, false),
  glyph_column: p(0.8, 0.8, 4.0),
  engine_core: p(3.4, 3.4, 3.4),
  glass_bulkhead: p(3.0, 0.3, 2.8),
  lab_console: p(1.8, 0.8, 1.3, true, { loot: 'desk' }),
  // nursery
  cubby_shelf: p(1.8, 0.45, 1.35, true, { loot: 'locker' }),
  plush_dino: p(1.1, 1.2, 1.45, true, { loot: 'suitcase' }),
  nursery_slide: p(1.2, 2.6, 1.9),
  tiny_table: p(1.6, 1.6, 0.5, true, { loot: 'floor' }),
  mural_panel: p(1.0, 0.06, 3.0, false),
  // attic
  rafter_truss: p(6.0, 0.3, 3.0, false),
  glow_boards: p(2.4, 1.8, 0.03, false),
  steamer_trunk: p(1.1, 0.65, 0.75, true, { loot: 'suitcase' }),
  loft_horse: p(0.45, 1.2, 1.1, false),
  // the painted moon
  solar_model: p(1.0, 1.0, 0.05, false),
  lunar_crater: p(9.0, 9.0, 0.5, false),
  moon_scraper: p(3.0, 5.4, 3.6),
  giant_footprint: p(3.4, 8.0, 0.05, false),
  // the last keep
  castle_wall: p(4.0, 0.9, 4.6),
  castle_tower: p(6.0, 6.0, 13.0),
  standing_stone: p(1.5, 0.7, 3.4),
  abyss_seep: p(3.4, 3.0, 0.04, false),
  // black lake, and any other shore 90 m long
  sea_beyond: p(2.0, 0.1, 0.05, false),
  tar_lake: p(2.0, 0.1, 0.05, false),
  /** Never sinks into water: the renderer leaves anything called tile_block standing on the surface. */
  pier_tile_block: p(2.4, 6.0, 0.55),
  buoyant_fire: p(2.2, 2.0, 0.9, false),
  sunken_roof: p(5.0, 4.0, 1.9, true, { loot: 'crate' }),
  // aquarium
  aquarium_tank: p(3.4, 0.9, 2.7),
  tank_column: p(1.7, 1.7, 3.2),
  whale_skeleton: p(3.0, 9.0, 2.0, false),
  ticket_booth: p(1.9, 1.5, 2.6, true, { loot: 'desk' }),
  // sunset beach
  beach_house: p(9.0, 5.0, 4.4),
  parasol: p(2.2, 2.2, 2.4, false),
  rowing_boat: p(1.5, 3.6, 0.8, true, { loot: 'crate' }),
  // trench
  sandbag_wall: p(2.4, 0.75, 1.15),
  barbed_wire: p(3.0, 1.0, 1.1, false),
  duckboard: p(1.1, 2.4, 0.07, false),
  field_gun: p(1.9, 3.8, 1.7),
} satisfies Record<string, PropDef>;
