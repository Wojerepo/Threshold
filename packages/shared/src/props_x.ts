/** Things that make a shelter a home. Same shape as PROPS in props.ts; every id begins with home_ so no level set can clash with it. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
export const PROPS_X = {
  // seats and beds
  home_rocker: p(0.66, 0.9, 1.12, true, { haul: 'furniture.chair.rocking' }),
  home_pew: p(1.6, 0.55, 0.98, true, { haul: 'furniture.bench.pew' }),
  home_bed_iron: p(0.98, 2.0, 1.1, true, { haul: 'furniture.bed.iron' }),
  home_hammock: p(0.95, 2.6, 1.15, true, { haul: 'furniture.bed.hammock' }),
  // tables
  home_table_farm: p(1.4, 0.85, 0.76, true, { haul: 'furniture.table.farmhouse' }),
  home_table_side: p(0.4, 0.4, 0.56, false, { haul: 'furniture.table.side' }),
  // storage
  home_sideboard: p(1.5, 0.46, 0.86, true, { loot: 'dresser', haul: 'furniture.sideboard.oak' }),
  home_kitchen_cabinet: p(1.2, 0.55, 1.9, true, { loot: 'kitchen', haul: 'furniture.cabinet.kitchen' }),
  home_trunk: p(0.95, 0.55, 0.56, true, { loot: 'suitcase', haul: 'furniture.trunk.steamer' }),
  home_bottle_crate: p(0.45, 0.3, 0.3, false, { loot: 'kitchen', haul: 'furniture.crate.bottles' }),
  home_coat_stand: p(0.5, 0.5, 1.82, false, { haul: 'furniture.stand.coat' }),
  // on the wall and the floor
  home_noticeboard: p(1.3, 0.06, 0.9, false, { haul: 'furniture.board.notice' }),
  home_tapestry: p(1.0, 0.06, 1.35, false, { haul: 'furniture.hanging.wool' }),
  home_rug_rag: p(1.6, 1.6, 0.02, false, { haul: 'furniture.rug.rag' }),
  home_screen: p(1.7, 0.4, 1.75, true, { haul: 'furniture.screen.folding' }),
  // company
  home_clock_tall: p(0.5, 0.32, 2.0, true, { haul: 'furniture.clock.standing' }),
  home_record_player: p(0.5, 0.42, 0.42, false, { haul: 'furniture.player.record' }),
  home_fish_tank: p(1.0, 0.45, 1.3, true, { haul: 'furniture.tank.fish' }),
  home_pinball: p(0.72, 1.4, 1.75, true, { haul: 'furniture.table.pinball' }),
  home_heater: p(0.62, 0.24, 0.56, false, { haul: 'furniture.heater.bar' }),
  // light
  home_lamp_bank: p(0.25, 0.2, 0.36, false, { haul: 'furniture.lamp.green' }),
  home_lamp_wax: p(0.16, 0.16, 0.42, false, { haul: 'furniture.lamp.wax' }),
  home_lamp_paper: p(0.35, 0.35, 1.25, false, { haul: 'furniture.lamp.paper' }),
  home_lamp_tripod: p(0.8, 0.8, 1.7, false, { haul: 'furniture.lamp.work' }),
  home_lamp_candles: p(0.3, 0.3, 0.22, false, { haul: 'furniture.lamp.candles' }),
  // what soldiers leave behind
  kit_shelf: p(1.7, 0.5, 1.95, true, { loot: 'kit' }),
  kit_bags: p(1.25, 0.8, 0.6, true, { loot: 'kit' }),
  kit_stove: p(0.55, 0.55, 2.1),
} satisfies Record<string, PropDef>;
