import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(214);
/** A pool of balls `nx` by `nz` pits, padded all round, with a gap in the padding on the south side. */
const pit = (b: RoomBuilder, x: number, z: number, nx: number, nz: number) => {
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.put('ball_pit', x + (i - (nx - 1) / 2) * 3.2, z + (j - (nz - 1) / 2) * 3.2);
  for (let i = 0; i < nx; i++) for (const s of [-1, 1]) if (s < 0 || i !== Math.floor(nx / 2)) b.put('pit_wall', x + (i - (nx - 1) / 2) * 3.2, z + s * (nz * 1.6 + 0.25));
  for (let j = 0; j < nz; j++) for (const s of [-1, 1]) b.put('pit_wall', x + s * (nx * 1.6 + 0.25), z + (j - (nz - 1) / 2) * 3.2, 1);
  return b;
};
export const level_214: FloorDef = {
  id: 'floor.level_214', number: 214, name: 'Level 214', subtitle: 'Soft Play for Adults', status: 'active',
  summary: 'An indoor play centre built one size up, so that everyone who enters is four years old again. Shoes off. Nothing here can hurt you, apart from what lives in the balls.',
  danger: 2, techEra: 'Retail park leisure unit, 1999',
  palette: { wall: 0x6ac8ff, wall2: 0xffcf33, floor: 0xffd96a, ceiling: 0xeef4f6, trim: 0xffcf33, accent: 0x45b85a, light: 0xfffaf0, fog: 0x9fcbe0, fogDensity: 0.01, ambient: 0.68, pristine: true, grade: { tint: 0xffffff, sat: 1.18, contrast: 1.04 }, wallTex: 'panel', floorTex: 'tile', ceilTex: 'droptile' },
  ambience: { hum: 0.4, hvac: 0.55, drip: 0, wind: 0, machinery: 0.15, water: 0, tone: 110, reverb: 0.5, footstep: 'carpet', oneshots: ['creak', 'whisper', 'distant_steps', 'phone', 'knock'] },
  quirks: [], rooms: { min: 20, max: 28 }, runSeconds: 1200, powerCost: 34,
  modules: [
    room('threshold', 'Shoes Off', [15, 12, 4], 'n0 s0 e2', b => b.put('reception_desk', -4.2, -1.4).put('height_sign', 2.6, -5.4).wall('w', 'skate_rack', [1.4, 2.9, 4.4]).put('bench', -4.4, 3.4, 2).put('foam_cube', 5.8, -4.6).put('foam_step', 4.2, -4.8).put('foam_roll', 5.4, 4.8).wall('n', 'vending_machine', -6).wall('n', 'locker', [-4.6, -4.05, -3.5]).lit(3, 2, { kind: 'panel' }), { role: 'threshold' }),
    room('ball_pit', 'The Ball Pit', [20, 18, 5.5], 'n-7 s7 e0 w0', b => pit(b, 0, 0, 3, 3).put('foam_tower', -1.2, -2.2).put('foam_cube', 0.6, 0.4).put('foam_step', 2.6, 2.4).put('height_sign', -3.6, 6.8, 0).put('bench', -7.2, 7.6, 2).put('pool_bin', 8.8, -8).put('climb_net', 7.8, 6.8).lit(3, 3, { kind: 'panel', range: 11 }), { doc: true, weight: 1.6, features: { vents: [{ x: 0, z: -2.6 }] } }),
    room('foam_yard', 'Foam Yard', [24, 22, 6], 'n0 s0 e-6 w6', b => {
      for (const [k, x, z] of [['foam_step', -8, 7.6], ['foam_cube', -8, 5.6], ['foam_tower', -7.8, 3.2], ['foam_tower', -6.4, 0.4], ['foam_tower', -5.4, -2.6], ['foam_roll', -4.2, -5.6], ['foam_tower', -0.6, -5.8], ['foam_cube', 2.9, -5.4], ['foam_tower', 5.8, -3.4], ['foam_tower', 6.6, -0.2], ['foam_tower', 5.8, 3], ['foam_tower', 3.2, 4.6], ['foam_cube', 3, 7]] as const) b.put(k, x, z);
      return b.put('foam_tower', -1.2, 0).put('foam_tower', 1.4, 0).put('foam_cube', 0.1, 1.6).put('toolbox', 1.4, 0, 0, { y: 1.4 }).put('suitcase', 6.6, -0.2, 0, { y: 1.4 }).scatter('foam_step', 5).scatter('foam_cube', 4).wall('n', 'climb_net', [-9, 9]).lit(3, 3, { kind: 'panel', range: 13 });
    }, { doc: true, weight: 1.4 }),
    room('the_crawl', 'The Crawl', [3.3, 20, 3], 'n0 s0', b => { for (let i = 0; i < 8; i++) b.put('play_tube', 0, -8.75 + i * 2.5); return b.put('trash_can', 0.4, 5.2).put('papers', -0.2, -3).lit(1, 4, { kind: 'glow', y: 2.5, intensity: 1.8, range: 7 }); }, { doc: true, weight: 2 }),
    room('big_slide', 'The Big Slide', [20, 18, 6.5], 'n-7 s7 w4', b => pit(b, 2, 4.4, 2, 1).put('play_slide', 0.3, -2.2).put('play_slide', 3.7, -2.2).put('climb_net', -5.4, -1, 1).put('climb_net', -5.4, 2.2, 1).put('foam_cube', -7.6, -7.4).put('foam_tower', 8.6, -7.6).put('foam_cube', 8.6, -5.8).put('height_sign', -2.4, -6.6).put('bench', 8.8, 2, 3).lit(3, 2, { kind: 'panel', range: 13 }), { doc: true, weight: 1.2 }),
    room('net_maze', 'Net Maze', [21, 21, 4.6], 'n0 s0 e0', b => { for (const [x, z, r] of [[-4.8, -6.4, 0], [4.8, -6.4, 0], [-1.6, -3.2, 0], [1.6, -3.2, 0], [-8, -3.2, 0], [-6.4, 0, 0], [3.2, 0, 0], [0, 3.2, 0], [-3.2, 3.2, 0], [6.4, 3.2, 0], [-8, 6.4, 0], [4.8, 6.4, 0], [-3.2, -1.4, 1], [4.8, -4.6, 1], [1.6, 5, 1], [-6.4, 4.8, 1]] as const) b.put('climb_net', x, z, r); return b.scatter('foam_step', 5).put('foam_cube', -9.4, 9.4).put('crate', 9.6, -9.6).put('suitcase', -9.4, -9.4).put('pool_bin', 9.6, 9.6).lit(3, 3, { kind: 'panel' }); }, { weight: 1.2 }),
    room('rollers', 'The Rollers', [10, 30, 4.8], 'n0 s0', b => { for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) b.put('ball_pit', (i - 1) * 3.2, -8 + j * 3.2); for (const [k, x, z, r] of [['foam_step', -2.6, 10.4, 0], ['foam_cube', -2.6, 8, 0], ['foam_roll', -2.4, 5, 0], ['foam_roll', -2.8, 2.2, 1], ['foam_tower', -3, -1.4, 0], ['foam_tower', -2.8, -4.4, 0], ['foam_roll', -2.6, -7.4, 0], ['foam_step', -2.6, -10, 0]] as const) b.put(k, x, z, r); return b.put('foam_cube', 3.4, 5).put('foam_tower', 3.2, -2).put('crate', 4.2, 13).put('bench', -4.6, 13.2, 1).put('toolbox', -3, -1.4, 0, { y: 1.4 }).lit(2, 4, { kind: 'panel', range: 11 }); }, { weight: 1.3 }),
    room('party_room_four', 'Party Room 4', [12, 10, 3.2], 's0 w-2', b => { b.put('party_long', 0, -1); for (let i = 0; i < 4; i++) b.put('chair', -1.65 + i * 1.1, -2.1, 0).put('chair', -1.65 + i * 1.1, 0.1, 2); return b.wall('n', 'fun_banner', 0).put('gift_flat', 4.6, -4).put('gift_box', 5, 0.6).put('balloons', -5.2, -4.2).wall('e', 'fridge', -2.4).put('foam_step', -4.8, 3.8).lit(2, 1, { kind: 'panel' }); }),
    room('supervision', 'Supervising Adults', [16, 12, 3.6], 'n-3 e0', b => b.wall('w', 'kitchen_counter', [-3, -1.3, 0.4]).wall('w', 'fridge', 2).dining(-2, -1, 0, 'round_table').dining(1.6, -1, 0, 'round_table').dining(5, -2.4, 0, 'round_table').dining(-2, 3, 0, 'round_table').dining(1.6, 3, 0, 'round_table').wall('n', 'vending_machine', [2, 3.1]).wall('s', 'couch', 5.6).put('climb_net', 7.7, 4.2, 1).put('trash_can', 6.8, -5).lit(3, 2, { kind: 'panel' }), { weight: 1.1 }),
    room('unclaimed_shoes', 'Unclaimed Shoes', [10, 10, 3.2], 'n0 w2', b => b.along('e', 'skate_rack', -4, 4, 1.45).along('s', 'skate_rack', -4, 3, 1.45).row('skate_rack', -2.2, -0.6, 1.45, 0, 3).row('skate_rack', -2.2, -1.02, 1.45, 0, 3, 2).put('cardboard_boxes', -4.2, -4.2).put('bench', 0, 2, 0).lit(2, 1, { kind: 'panel' }), { weight: 0.9 }),
    room('staff_only', 'Staff Only', [12, 10, 3], 's0 e1', b => b.wall('n', 'meg_banner', 0).put('meg_table', -2, -2.6).put('meg_crate', 1, -4).put('meg_crate', 2.4, -4).wall('w', 'bunk_bed', [-2, 1.2]).put('barrel', 5.2, -4.2).put('foam_cube', 4.4, 3.6).put('foam_step', 2.8, 3.8).wall('w', 'locker', 3.6).lit(2, 1, { kind: 'panel' }), { role: 'outpost', minDepth: 3 }),
    room('soft_stairs', 'Soft Stairs', [13, 13, 5], 'w0 e3', b => b.put('stairs_nowhere', 0, -1.4, 0, anomaly('stairs_nowhere')).put('foam_tower', -2.6, -2).put('foam_tower', 2.6, -2).put('foam_cube', -2.6, -0.2).put('foam_cube', 2.6, -0.2).put('foam_step', -2.6, 1.6).put('foam_step', 2.6, 1.6).put('height_sign', 0, 5.4, 2).put('ball_pit', -4.4, 4.4).put('ball_pit', 4.4, -4.8).lit(2, 2, { kind: 'panel' }), { role: 'anomaly', minDepth: 3 }),
    room('deep_end', 'The Deep End', [22, 22, 5], 'n-7 s7', b => { for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) b.put('ball_pit', (i - 2) * 3.2, (j - 2) * 3.2); return b.put('play_slide', -5.4, -3).put('foam_tower', 3, -4).put('foam_tower', 5.8, -2.8).put('foam_cube', 6, 1).put('foam_roll', 0, 4.8).put('corpse', 2, 1.8, 0, { y: 0.3 }).put('corpse', -6.4, 6, 1, { y: 0.3 }).put('crate', 9.8, 9.8).put('crate', -9.8, -9.8).put('suitcase', 5.8, -2.8, 0, { y: 1.4 }).light(-6, 4, { kind: 'panel', intensity: 0.55, flicker: 0.5, range: 13 }).light(6, -5, { kind: 'panel', intensity: 0.55, range: 13 }); }, { role: 'deep', minDepth: 5, features: { fog: 0.12, vents: [{ x: 2, z: 5 }, { x: -3, z: -7 }, { x: 7, z: -6 }] } }),
  ],
  loot: stock(['desk', 'locker', 'crate', 'vending', 'fridge', 'kitchen', 'suitcase', 'toolbox', 'poolbin', 'barrel', 'medkit'], {
    poolbin: [['junk.toy', 16, 0, 1, 2], ['weapon.chlorine', 2], ['weapon.net_pole', 3]], locker: [['junk.wallet', 9], ['component.cloth', 14, 0, 1, 3], ['junk.toy', 5]], crate: [['junk.toy', 9], ['component.tape', 5], ['tool.rope', 4], ['component.cloth', 10, 0, 1, 2]], toolbox: [['component.tape', 8], ['component.motor', 3, 1]], suitcase: [['tool.glowstick', 5, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.toy_hound', weight: 4, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.clump', weight: 3, minDepth: 2, max: 2, when: 'vents' }, { entity: 'entity.faceling', weight: 2.5, minDepth: 1, max: 2, when: 'always' },
    { entity: 'entity.deathmoth_male', weight: 1, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.partygoer', weight: 1, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_214', docs: 4, hint: 'Shoe tokens end up in lockers on Level 1, desks on Level 0, and the tills of Level 33.' },
  killEvent: { id: 'kill.level_214', text: 'The tannoy asks for a responsible adult to come to the ball pit. It asks for you by your full name, including the middle one.' },
  radio: 'clear', megCache: 0.3, outpost: 0.3, scarcity: 0.3,
  canonNote: 'Original to THRESHOLD. A children\'s play centre enlarged until an adult fits it the way a child fits the original, with the staff, the shoes and the noise all missing.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/',
};
