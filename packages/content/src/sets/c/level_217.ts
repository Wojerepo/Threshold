import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(217), OUT = { outdoor: true };
/** Hedges round the edge, clipped long ones first and short ones to close up to the gates. */
const hedged = (b: RoomBuilder) => {
  for (const w of ['n', 's', 'e', 'w'] as const) { const half = (w === 'n' || w === 's' ? b.w : b.d) / 2 - (w === 'n' || w === 's' ? 0 : 1.3); b.along(w, 'golf_hedge', -half + 4, half - 4, 8); b.along(w, 'hedge', -half + 1, half - 1, 0.5); }
  return b;
};
/** A hole: the lane with its cup to the north, a flag beside the cup. They are all the seventeenth. */
const hole = (b: RoomBuilder, x: number, z: number, rot = 0) => { b.put('golf_lane', x, z, rot); const s = [[0, -3], [-3, 0], [0, 3], [3, 0]][rot]!; return b.put('golf_flag', x + s[0]!, z + s[1]!, 0); };
const POND = 1.1; // the lily pads in places_c.ts are cut to this depth

export const level_217: FloorDef = {
  id: 'floor.level_217', number: 217, name: 'Level 217', subtitle: 'The Seventeenth Hole', status: 'active',
  summary: 'A miniature golf course under a clear sky, with every hole marked seventeen. The turf is artificial and so, on inspection, is the horizon. Nobody has finished a round.',
  danger: 1, techEra: 'Seaside attraction, 1970s',
  palette: { wall: 0x3f9a48, wall2: 0xf4f0e4, floor: 0x58b84e, ceiling: 0x4aa8f0, trim: 0xf4f0e4, accent: 0xe2384a, light: 0xfff6e0, fog: 0xbfe4fa, fogDensity: 0.005, ambient: 0.85, pristine: true, grade: { tint: 0xffffff, sat: 1.16, contrast: 1.04 }, wallTex: 'field', floorTex: 'carpet', ceilTex: 'sky', sky: { top: 0x2f8fe6, low: 0xc6e9ff, far: 'plain', sun: { az: 212, el: 42, color: 0xfff0d0, k: 1.2 } } },
  ambience: { hum: 0.05, hvac: 0, drip: 0, wind: 0.35, machinery: 0.1, water: 0.1, tone: 131, reverb: 0.04, footstep: 'carpet', oneshots: ['creak', 'dog', 'distant_steps', 'splash'] },
  quirks: ['no_live_shift'], rooms: { min: 12, max: 16 }, runSeconds: 1320, powerCost: 28,
  modules: [
    room('threshold', 'First Tee', [34, 36, 5], 'n0 s0 e-6', b => hole(hedged(b), -6, -3).put('golf_hut', 8, 6, 3).put('golf_ball', 5, -9).put('bench', -9.6, 3, 1).put('signpost', 2.4, -11).put('trash_can', 6, 9.4).put('golf_ball', -11, 11), { role: 'threshold', features: OUT }),
    room('windmill', 'The Windmill', [40, 44, 6], 'n0 s0 w8', b => hole(hole(hedged(b), -7, 2), 8, 4).put('golf_windmill', -7, -7).put('golf_windmill', 11, -11, 1).put('bench', 2.6, 10, 3).put('golf_ball', 13, 12).put('crate', -13.4, -14).put('dead_tree', 14, 1).put('signpost', 2.6, -14), { doc: true, weight: 1.4, features: OUT }),
    room('long_neck', 'The Long Neck', [44, 46, 6], 'n0 s0 e10', b => hole(hole(hedged(b), 9, 3), -12, 12, 1).put('golf_dino', 9, -8, 1).put('golf_dino', -9, -4).put('golf_ball', -14, -13).put('golf_ball', 15, -15).put('barrel', 16, 9).put('bench', 13.6, 5, 3).put('suitcase', -9, 6), { doc: true, weight: 1.3, features: OUT }),
    room('water_hazard', 'Water Hazard', [36, 46, 6], 'n0 s0', b => {
      hedged(b); for (const [x, z] of [[0, 11.2], [-1.9, 9], [-0.4, 6.7], [2, 5.4], [3.9, 3.4], [3.2, 0.8], [0.9, -0.6], [-1.6, -1.6], [-3.6, -3.4], [-2.9, -6], [-0.7, -7.6], [0.6, -10], [-6, -4.6], [-7.9, -2.6], [6.2, 0.2], [8, -1.8]] as const) b.put('golf_pad', x, z);
      return b.put('suitcase', -7.9, -2.6, 0, { y: 0.35 }).put('toolbox', 8, -1.8, 0, { y: 0.35 }).put('golf_flag', 0.6, -14.2).put('golf_lane', 0, 17.6, 1).put('golf_ball', 13, 15).put('golf_windmill', -13.4, -17).put('bench', 13.6, -8, 3).put('float_ring', 5, 7).put('float_ring', -6, 3).put('signpost', 4, 14);
    }, { doc: true, weight: 1.5, features: { ...OUT, water: { depth: POND, rect: { x: 0, z: 0, w: 20, d: 25 } } } }),
    room('lost_balls', 'Lost Balls', [36, 36, 6], 'n0 s0 w0', b => { hedged(b); for (const [x, z] of [[6, 10], [8.2, 8.2], [9.4, 5.6], [9, 2.8], [7, 0.8], [4.4, 0], [6.4, -3], [8.6, -5], [5.6, -6.8]] as const) b.put('golf_ball', x, z); return b.put('crate', 4.1, 10.8).put('bench', 2.6, 12).put('crate', 11.4, 9.8).put('suitcase', 5.6, -8.4).scatter('golf_ball', 7).put('golf_hut', -10.4, 10, 1).put('golf_flag', -8, -9); }, { doc: true, weight: 1.2, features: OUT }),
    room('seventeen_again', 'Seventeen, Again', [46, 52, 6], 'n0 s0', b => { hedged(b); for (const x of [-15, -9, 9, 15]) for (const z of [-15, -4, 7]) hole(b, x, z, 0); return b.put('golf_windmill', -12, 18).put('golf_hut', 12, 17, 2).put('bench', 4, -9, 1).put('bench', -4, 3, 1).put('golf_ball', 5, 12); }, { weight: 1.3, features: OUT }),
    room('every_way', 'Every Way to Seventeen', [44, 44, 6], 'n0 s0 e0 w0', b => { hedged(b); for (const [x, z, r] of [[0, -10, 0], [0, 10, 2], [10, 0, 3], [-10, 0, 1]] as const) hole(b, x + (r % 2 ? 0 : 4), z + (r % 2 ? 4 : 0), r); return b.put('golf_windmill', 0, 0).put('signpost', 3, -3, 1).put('signpost', -3, 3, 3).put('signpost', -3, -3).put('signpost', 3, 3, 2).put('golf_dino', -13, -13).put('golf_ball', 13, 13).put('crate', 14.6, -13); }, { weight: 1.2, features: OUT }),
    room('the_rough', 'The Rough', [50, 50, 6], 'n0 s0 e12', b => { hedged(b); for (const [x, z, r] of [[-12, -15, 0], [4, -15, 0], [14, -10, 1], [-6, -10, 1], [-16, -7, 0], [2, -5, 0], [-12, 0, 1], [-4, 1, 0], [8, 2, 1], [15, 4, 0], [-16, 8, 0], [0, 8, 0], [-5, 14, 1], [12, 14, 0]] as const) b.put('golf_hedge', x, z, r); return hole(b, -19, 15).put('golf_ball', 10, -17).put('golf_ball', -19, -18).put('suitcase', 18, 18).put('crate', -19, 1.6).put('corpse', 5, 11.6).put('barrel', 12, -2); }, { weight: 1.1, minDepth: 1, features: OUT }),
    room('clubhouse', 'Clubhouse', [15, 12, 3.4], 's0 n-3', b => b.lounge(-4, -1.6).wall('e', 'locker', [-4.6, -4, -3.4, -2.8]).wall('e', 'vending_machine', 0).wall('w', 'bookshelf', [2, 3.2]).wall('n', 'painting', [0.6, 2.2]).dining(3.4, 2.4, 0, 'round_table').wall('s', 'reception_desk', 4.4).put('golf_flag', -6.8, -5.2).lit(2, 2, { kind: 'bulb' }), { weight: 0.9 }),
    room('club_storage', 'Lost Property', [12, 10, 3], 's0 e2', b => b.along('n', 'shelf', -4.8, 4.8, 1.3).wall('w', 'crate', [-2, -0.8, 2.6]).put('workbench', 1.4, 0.2).wall('e', 'toolbox', -2).put('golf_ball', -2.4, 0.8).put('cardboard_boxes', 4, -2.4).lit(2, 1, { kind: 'bulb' }), { weight: 0.7 }),
    room('nineteenth', 'The Nineteenth', [38, 36, 6], 'n0 s0', b => hedged(b).put('field_tent', -8, -4, 1).put('field_tent', -8, 2, 1).put('meg_crate', -5, 6).put('meg_table', -9, 7).put('campfire', -4, -1).put('golf_hut', 9, -4, 3).put('golf_ball', 10, 5).put('golf_ball', 12, 6.6).put('water_tank', -12, 9), { role: 'outpost', minDepth: 2, features: OUT }),
    room('eighteenth', 'The Eighteenth', [34, 44, 6], 'n0 s0', b => hole(hedged(b), 6, 6).put('golf_lane', 6, -4).put('door_nowhere', 6, -9, 0, anomaly('door_nowhere')).put('golf_ball', 9, -9).put('golf_ball', 3, -9).put('golf_windmill', -9, 2).put('bench', 10, 0, 3).put('signpost', 2.4, 10), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('back_nine', 'The Back Nine', [46, 62, 6], 'n0 s0', b => { hedged(b); for (const z of [-20, -7, 6, 19]) { hole(b, -11, z).put('golf_windmill', -11, z - 6.4); hole(b, 11, z).put('golf_windmill', 11, z - 6.4); } return b.put('corpse', 4, -11).put('corpse', -4.6, 13, 1).put('golf_ball', 4, 2).put('nest', -17, -2).put('crate', 17, 8).put('crate', -17, 23); }, { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.3 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'vending', 'suitcase', 'toolbox', 'barrel', 'nest', 'medkit'], {
    locker: [['weapon.pool_pole', 5], ['weapon.baton', 3], ['junk.trophy', 6], ['food.chips', 8]], crate: [['junk.pool_toy', 8], ['tool.rope', 4], ['component.wood', 7, 0, 1, 2]], cabinet: [['junk.trophy', 12]], suitcase: [['junk.wallet', 9], ['food.sandwich', 6]], toolbox: [['component.motor', 6]],
  }),
  spawns: [
    { entity: 'entity.toy_hound', weight: 4, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.false_puddle', weight: 1.2, minDepth: 2, max: 1, when: 'water' },
    { entity: 'entity.observer', weight: 1, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.stalker', weight: 0.7, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_217', docs: 3, hint: 'Short pencils are scattered through the desks of Level 11, the counters of Level 33 and somebody\'s luggage on Level 80.' },
  killEvent: { id: 'kill.level_217', text: 'All of the windmills stop on the same blade. A polite cough comes from behind the hedge, as if you were holding up play.' },
  radio: 'clear', megCache: 0.25, outpost: 0.3, scarcity: 0.35,
  canonNote: 'Original to THRESHOLD. A miniature golf course that repeats its next to last hole in every direction. The eighteenth has been photographed and does not contain a hole.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/',
};
