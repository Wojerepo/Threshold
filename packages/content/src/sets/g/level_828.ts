import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { fringe, page, prize, SIDES, span, TREATS } from './common.ts';

const room = roomsFor(828);
/** Pillows up every wall and across the ceiling. `gates` repeats the room's doors. */
const fort = (b: RoomBuilder, gates: string, roof = true) => {
  fringe(b, gates, 'pillow_wall', 2, 1.6, 0.6);
  for (const w of SIDES) for (const d of gates.split(' ')) if (d[0] === w) for (const s of [-1, 1]) { const a = Number(d.slice(1)) + s * 1.12; if (Math.abs(a) < span(b, w) / 2 - 1) b.wall(w, 'pillow_post', a); }
  if (roof) { const nx = Math.ceil(b.w / 2), nz = Math.ceil(b.d / 2); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.put('pillow_canopy', ((i / (nx - 1)) - 0.5) * (b.w - 2), ((j / (nz - 1)) - 0.5) * (b.d - 2), 0, { y: b.h - 0.5 }); }
  return b;
};
const lamps = (b: RoomBuilder, pts: [number, number][]) => { for (const [x, z] of pts) b.put('pillow_lamp', x, z, (Math.round(x * 3 + z) % 4 + 4) % 4); return b; };

export const level_828: FloorDef = {
  id: 'floor.level_828', number: 828, name: 'Level 828', subtitle: 'Fort Pillow', status: 'active',
  summary: 'A single storey of pillows, walls and ceiling and all, with a torch left on inside every tenth one. It is chilly, dry and extremely comfortable. Set an alarm.',
  danger: 1, techEra: 'Bedtime',
  palette: { wall: 0xe8dcc4, wall2: 0xd8c4a4, floor: 0xe4e2ee, ceiling: 0xeadfc8, trim: 0xc8b490, accent: 0xc98f78, light: 0xffe0b0, fog: 0x8a6a44, fogDensity: 0.022, ambient: 0.4, pristine: true, grade: { tint: 0xfff2de, sat: 1.06, contrast: 1.04 }, wallTex: 'wallpaper', floorTex: 'carpet', ceilTex: 'plaster' },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.12, machinery: 0, water: 0, tone: 110, reverb: 0, footstep: 'carpet', oneshots: ['creak', 'whisper', 'flutter', 'knock'] },
  quirks: ['cold'], rooms: { min: 18, max: 26 }, runSeconds: 1200, powerCost: 20,
  modules: [
    room('threshold', 'Out of the Wardrobe', [10, 10, 2.7], 'n0 s0 e2', b => lamps(fort(b, 'n0 s0 e2').put('wardrobe', -3, -3.9).put('quilt_flat', -0.6, -0.4).put('plush_bear', -3.4, 2.8, 1).put('pillow_heap', 3, -3).put('suitcase', -3.6, 0.4, 1).put('crate', 3.2, 3.4), [[-1.6, 3.6], [1.8, -3.4], [3.6, 0]]), { role: 'threshold' }),
    room('corridor', 'The Soft Corridor', [5, 18, 2.6], 'n0 s0 e-4 w4', b => lamps(fort(b, 'n0 s0 e-4 w4').put('quilt_flat', 0, -5, 1).put('quilt_flat', 0.1, 3, 1).put('backpack_abandoned', 1.3, 1.4), [[-1.3, -6.4], [1.3, -1], [-1.3, 0.6], [1.3, 6.4]]), { weight: 2.2, doc: true }),
    room('nest', 'Reading Corner', [11, 10, 2.8], 'n-2 s2 w1', b => lamps(fort(b, 'n-2 s2 w1').put('pillow_burrow', 3.4, -3).put('pillow_heap', 3.2, 2.6).put('quilt_flat', 0.4, 0).put('bookshelf', 0.6, -4).put('bookshelf', 1.8, -4).put('plush_bear', -3.8, -3, 1).put('floor_lamp', -3.6, 3.6).put('papers', 0, 0.4), [[1.6, -2.8], [-1.2, 3.6], [4.2, 0]]), { weight: 1.6, doc: true }),
    room('great_quilt', 'The Great Quilt', [16, 14, 2.9], 'n-4 s4 e0 w0', b => lamps(fort(b, 'n-4 s4 e0 w0').put('quilt_tent', -4.6, 3.4, 1).put('quilt_tent', 4.8, -3.6, 3).put('quilt_line', 0, -2.4).put('quilt_line', 0, 2.6).put('quilt_flat', -2.6, 0).put('quilt_flat', 2.6, 0).put('pillow_heap', 5.6, 4).put('pillow_heap', -5.6, -4).put('plush_bear', 0, 5.2, 2).put('crate', -1.4, -5.4).put('crate', 1.4, 5.2), [[-2, 5], [2, -5], [6.2, 2.4], [-6.2, -2], [0, 0.4]]), { weight: 1.7, doc: true }),
    room('burrows', 'Burrows', [14, 12, 2.6], 'n0 s0', b => lamps(fort(b, 'n0 s0').put('pillow_burrow', -4.8, -3.4, 1).put('pillow_burrow', -4.8, 0, 1).put('pillow_burrow', -4.8, 3.4, 1).put('pillow_burrow', 4.8, -3.4, 3).put('pillow_burrow', 4.8, 0, 3).put('pillow_burrow', 4.8, 3.4, 3).put('quilt_flat', 0, 0).put('suitcase', -2.8, 1.8).put('cooler_box', 2.6, -2), [[-2.8, -2], [2.8, 2.2], [-1.6, 4.6], [1.8, -4.6]]), { weight: 1.5 }),
    room('avalanche', 'After the Avalanche', [13, 14, 2.9], 'n-3 s3 e-4', b => { lamps(fort(b, 'n-3 s3 e-4'), [[-4.6, 4.6], [0.2, 0.4], [4.6, 1.4], [0.6, -5]]); for (const [x, z] of [[-4.4, 0.6], [-2.4, 1.2], [-4, 2.6], [1.8, -1.6], [3.8, -1], [3, 1], [1, 5]] as const) b.put('pillow_heap', x, z); return b.put('pillow_heap', -3.6, 1.6, 1, { y: 0.8 }).put('pillow_heap', 2.9, -0.5, 1, { y: 0.8 }).put('crate', -0.6, -4.4).put('corpse', 0, 2.8, 1); }, { weight: 1.3, doc: true }),
    room('toy_drift', 'Everybody Who Was Kept', [12, 11, 2.8], 's0 e0', b => { fort(b, 's0 e0'); for (const [x, z, r] of [[-4, -3.6, 0], [-2.7, -3.8, 0], [-1.4, -3.6, 0], [-0.1, -3.8, 0], [1.2, -3.6, 0], [2.5, -3.8, 0], [-4.4, -2.2, 1], [-4.4, -0.8, 1], [-4.4, 0.6, 1], [-4.4, 2, 1]] as const) b.put('plush_bear', x, z, r); return lamps(b.put('quilt_flat', 0, 0).put('round_table', 0, 0).put('chair', 0, 1.1, 2).put('pillow_heap', -3.4, 3.6), [[4, -2.6], [2.6, 3.6], [-3, -2.2]]); }, { weight: 1.2, doc: true }),
    room('linen_store', 'Spare Bedding', [9, 9, 2.7], 'w0 n1', b => lamps(fort(b, 'w0 n1').put('shelf', -1, 3.3, 2).put('shelf', 0.4, 3.3, 2).put('shelf', 1.8, 3.3, 2).put('dresser', 3.3, 0, 3).put('cardboard_boxes', 3, 2).put('cardboard_boxes', -2.8, -2.8).put('mattress', -1.4, 1.2, 1).put('mattress', -1.3, 1.3, 1, { y: 0.25 }), [[3, -2.8], [-3, 2.6]]), { weight: 1 }),
    room('bunk_row', 'Lights Out at Nine', [15, 10, 2.8], 'w1 e-1', b => lamps(fort(b, 'w1 e-1').put('bed', -4.6, -3.2).put('bed', -1.8, -3.2).put('bed', 1, -3.2).put('bed', 4, -3.2).put('bed', -3.4, 3.2, 2).put('bed', -0.6, 3.2, 2).put('bed', 2.2, 3.2, 2).put('footlocker', 5.2, 3.6, 2).put('quilt_flat', -0.6, 0), [[-3.2, -3.4], [2.5, -3.6], [-2, 3.6], [5.8, 1.8]]), { weight: 1.1 }),
    room('listening_post', 'Outpost Eiderdown', [13, 11, 2.8], 'n3 s-3', b => lamps(fort(b, 'n3 s-3').put('couch', -3.6, -3.4).put('armchair', -4.4, -0.8, 1).put('armchair', -2, -0.8, 3).put('rug', -3.4, -1.6).put('meg_table', 4.4, 2, 3).put('meg_crate', 4.6, 0, 1).put('meg_crate', 4.6, -1.4, 1).put('radio_set', 4.4, 2, 3, { y: 0.75 }).put('quilt_tent', 1.4, 3, 2).put('meg_banner', -4.6, -4.36, 0, { y: 1.5 }), [[-5, -3.2], [4.8, 3.6], [0.4, -3.6]]), { role: 'outpost', minDepth: 2 }),
    room('beyond_the_wall', 'Where the Piano Is', [10, 9, 2.8], 'e0 s-2', b => lamps(fort(b, 'e0 s-2').put('piano', -1.6, -3.2).put('chair', -1.6, -2.3, 2).put('anomaly_orb', 1.4, -1.8, 0, anomaly('orb')).put('quilt_flat', -1, 0.4).put('pillow_heap', 2.8, 2.6), [[-3.4, -3], [0.4, -3.2]]), { role: 'anomaly', minDepth: 2 }),
    room('cold_side', 'The Cold Side', [16, 18, 2.9], 'n-5 s5', b => { fort(b, 'n-5 s5'); for (const [x, z] of [[-4, -3], [-1, -5], [3.4, -4], [5.6, 0], [1, 0], [-3.6, 2], [-5.6, 5], [0, 5.4]] as const) b.put('pillow_heap', x, z); return b.put('pillow_burrow', 6, -6.4, 3).put('corpse', -1.6, -2, 1).put('corpse', 3, 3).put('nest', -5.8, -0.6).put('plush_bear', 6, 5.6, 3).put('plush_bear', 6, 4.2, 3).put('crate', -5.8, 7).light(0, -3, { kind: 'bulb', color: 0x8ab0ff, intensity: 0.6, flicker: 0.4 }).light(1, 6, { kind: 'bulb', color: 0x8ab0ff, intensity: 0.5 }); }, { role: 'deep', minDepth: 5, features: { fog: 0.2 } }),
  ],
  loot: stock(['crate', 'dresser', 'suitcase', 'cabinet', 'fridge', 'nest', 'medkit', 'locker'], {
    suitcase: [['junk.toy', 14], ['food.candy_bar', 10], ['water.almond', 6]], crate: [['component.cloth', 18, 0, 2, 4], ['food.milk', 6], ['food.candy_bar', 7]], dresser: [['gear.scarf', 4], ['gear.beanie', 4], ['component.cloth', 18, 0, 1, 3]], fridge: [['food.milk', 14], ['water.juice', 6]], floor: [['component.cloth', 8], ['junk.toy', 6], ['tool.flashlight', 5], ['power.battery', 5]],
  }),
  jobs: [{ id: 'torches', title: 'Night lights', hint: 'A torch has gone out inside this pillow, and there are three more like it. Something is waiting for all four.', prop: 'pillow_torch', count: 4, verb: 'Feeling about for the switch', seconds: 3, noise: 3, sound: 'click', then: ['calm'], prize: prize('bedside_chest', 'toy chest', TREATS, [4, 6]), done: 'Four pillows glow. Whatever was worried about the dark goes off to bed, and a small blue chest unlocks itself.', rp: 15 }],
  events: [{ id: 'bedtime', name: 'bedtime', every: [260, 420], lasts: [16, 24], warn: { text: 'The piano stops. Somebody is coming round to see that everyone is in bed.', seconds: 14, sound: 'e_steps' }, look: 'dark', unsafe: 'unhidden', sanity: 1.1, caught: 'You are out of bed. Get under something.', end: 'The footsteps go away satisfied. The piano finds its place.' }],
  spawns: [
    { entity: 'entity.toy_hound', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 3, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 1.4, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 1, minDepth: 4, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_828', docs: 3, hint: 'A pillow tag with a warning on it. The spare rooms of Level 5 have them, and somebody left one in a drawer on Level 4.' },
  killEvent: { id: 'kill.level_828', text: 'The pillows close over it without a sound. In the next room a piano stops halfway through a bar.' },
  radio: 'clear', megCache: 0.25, outpost: 0.35, scarcity: 0.3,
  canonNote: 'After Level 828 of the Backrooms wiki: an enclosed complex of piled bedding, lit by torches left inside the pillows, with a counselling post near the way in. The dogs are an addition.',
  wikiUrl: page(828),
};
