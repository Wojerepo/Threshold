/** Furniture and landmarks for level set B. Same shape as PROPS in props.ts; ids must be new. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
export const PROPS_B = {
  // 56: ice cave
  ice_column: p(1.3, 1.3, 3.4),
  icicles: p(2.4, 0.8, 1.3, false),
  ice_shard: p(1.0, 1.0, 1.5, false),
  frozen_figure: p(1.2, 1.0, 2.1, true, { loot: 'corpse' }),
  marker_flag: p(0.5, 0.5, 2.3, false),
  oxygen_rack: p(1.3, 0.5, 1.5, true, { loot: 'locker' }),
  // 57: gallery
  gallery_painting: p(2.3, 0.12, 1.7, false),
  bust_plinth: p(0.6, 0.6, 1.9),
  easel: p(0.9, 0.9, 1.8, false),
  rope_stanchion: p(1.8, 0.35, 1.0, false),
  painters_tent: p(2.6, 2.4, 1.9, true, { hide: true }),
  gallery_bar: p(3.0, 0.8, 1.35, true, { loot: 'kitchen' }),
  // 78: station
  equipment_wall: p(2.0, 0.5, 2.2),
  airlock_hatch: p(2.2, 0.4, 2.6, false),
  eva_suit: p(0.95, 0.7, 2.0, false, { loot: 'locker' }),
  star_porthole: p(1.6, 0.2, 1.6, false),
  floor_porthole: p(2.6, 2.6, 0.05, false),
  hydro_rack: p(1.7, 0.6, 2.0, true, { loot: 'crate' }),
  sleep_pod: p(1.0, 0.9, 2.1, true, { hide: true }),
  loose_wallpaper: p(2.4, 0.1, 2.2, false),
  // 84: hedge maze
  hedge_wall: p(6, 1.2, 3.3),
  hedge_arch: p(3.2, 1.2, 3.5, false),
  snow_sheet: p(13, 13, 0.05, false),
  topiary: p(1.0, 1.0, 2.4),
  weeping_statue: p(1.2, 1.1, 2.3),
  // 94: the drawn town
  toon_house: p(5.4, 4.8, 5.2),
  milk_van: p(2.0, 4.2, 2.3, true, { loot: 'car' }),
  almond_fountain: p(4.6, 4.6, 3.4),
  siren_pole: p(0.6, 0.6, 5.6),
  toon_hill: p(15, 9, 2.8),
  model_town: p(3.4, 2.4, 1.35),
  lone_wall: p(4, 0.4, 2.7),
  // 97: lighthouse
  lighthouse_tower: p(9, 9, 32),
  gravestone: p(0.9, 0.5, 1.2),
  wreck_ribs: p(5, 11, 4.2, true, { loot: 'crate' }),
  rowboat: p(1.6, 3.6, 0.75, true, { loot: 'crate' }),
  // 98: diner
  diner_front: p(9, 1.4, 4.4),
  diner_booth: p(1.5, 2.1, 1.25),
  diner_counter: p(2.4, 1.3, 1.1, true, { loot: 'kitchen' }),
  jukebox: p(0.95, 0.65, 1.6),
  cobble_road: p(6.6, 8, 0.03, false),
  locked_shop: p(6, 0.9, 5.6),
  chequer_floor: p(4.8, 4.8, 0.02, false),
  // 118: campground
  camp_pine: p(0.7, 0.7, 11),
  lit_tent: p(2.8, 2.4, 1.8, true, { hide: true }),
  lantern_post: p(0.6, 0.4, 2.2, false),
  picnic_table: p(1.9, 1.6, 0.78),
  still_deer: p(0.6, 1.7, 1.8),
  cooler_box: p(0.7, 0.42, 0.45, false, { loot: 'fridge' }),
  // 144: causeway
  causeway_deck: p(3.4, 8, 0.05, false),
  causeway_raised: p(3.4, 7.6, 0.7),
  broken_arch: p(3.4, 7, 6),
  outpost_ruin: p(6, 1.0, 4.8),
  shelf_fungus: p(1.6, 1.2, 1.1, false),
  mud_bulge: p(5, 4, 0.7, false),
  // 151: dollhouse
  toy_chest: p(2.0, 1.1, 1.25, true, { loot: 'crate', hide: true }),
  seated_doll: p(0.8, 0.95, 1.6),
  card_fireplace: p(2.2, 0.5, 2.0),
  plastic_candle: p(0.55, 0.55, 2.3, false),
  letter_block: p(0.9, 0.9, 0.9),
  fog_window: p(1.6, 0.16, 2.0, false),
  rocking_horse: p(0.7, 1.9, 1.7),
} satisfies Record<string, PropDef>;
