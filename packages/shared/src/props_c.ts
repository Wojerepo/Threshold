/** Furniture and landmarks for level set C. Same shape as PROPS in props.ts; ids must be new. */
import type { PropDef } from './props.ts';
const p = (w: number, d: number, h: number, solid = true, extra: Omit<PropDef, 'w' | 'd' | 'h' | 'solid'> = {}): PropDef => ({ w, d, h, solid, ...extra });
export const PROPS_C = {
  // Level 211: the party
  fun_banner: p(3.4, 0.12, 0.7, false),
  gift_flat: p(1.3, 1.3, 0.5),
  gift_box: p(1.1, 1.1, 0.85, true, { loot: 'crate' }),
  gift_big: p(1.7, 1.7, 1.4, true, { loot: 'crate' }),
  giant_cake: p(2.8, 2.8, 2.6, true, { loot: 'kitchen' }),
  party_long: p(4.4, 1.2, 0.78, true, { loot: 'kitchen', hide: true }),
  ceiling_balloons: p(2.6, 2.6, 2.2, false),
  smile_wall: p(2.2, 0.06, 1.7, false),
  // Level 214: soft play
  foam_step: p(1.5, 1.5, 0.4),
  foam_cube: p(1.5, 1.5, 0.8),
  foam_tower: p(1.6, 1.6, 1.4),
  foam_roll: p(2.8, 1.0, 1.0),
  ball_pit: p(3.2, 3.2, 0.5, false),
  pit_wall: p(3.2, 0.5, 0.6),
  play_tube: p(3.2, 2.5, 2.9, false),
  play_slide: p(2.4, 6.0, 4.4),
  climb_net: p(3.2, 0.3, 3.0),
  height_sign: p(1.2, 0.4, 2.8, false),
  // Level 217: miniature golf
  golf_lane: p(2.4, 8, 0.12, false),
  golf_flag: p(0.6, 0.6, 2.4, false),
  golf_windmill: p(3.2, 3.2, 6.2),
  golf_ball: p(1.4, 1.4, 1.38),
  golf_pad: p(1.5, 1.5, 0.35),
  golf_dino: p(2.6, 7.4, 3.6),
  golf_hut: p(3.4, 2.6, 3.0, true, { loot: 'locker' }),
  golf_hedge: p(8, 1.2, 1.7),
  // Level 240: the game show
  show_podium: p(1.2, 0.8, 1.2, true, { loot: 'desk' }),
  show_step: p(1.5, 1.5, 0.45),
  show_block: p(1.5, 1.5, 1.05),
  show_wheel: p(3.8, 1.0, 4.4),
  show_door: p(2.4, 0.5, 3.2),
  show_camera: p(0.9, 1.7, 1.9),
  show_seats: p(3.6, 0.95, 1.05),
  show_rig: p(5.0, 0.7, 0.9, false),
  show_curtain: p(4.0, 0.4, 3.6, false),
  applause_sign: p(2.4, 0.25, 0.7, false),
  // Level 261: the museum
  spoon_case: p(0.9, 0.9, 1.65),
  empty_case: p(0.9, 0.9, 1.65),
  rope_stand: p(2.4, 0.35, 1.0),
  gallery_bench: p(2.2, 0.8, 0.46),
  spoon_text: p(1.5, 0.05, 1.9, false),
  spoon_photo: p(1.8, 0.07, 1.4, false),
  spoon_giant: p(2.4, 9.0, 0.6),
  spoon_shop: p(1.8, 0.6, 1.75, true, { loot: 'kitchen' }),
} satisfies Record<string, PropDef>;
