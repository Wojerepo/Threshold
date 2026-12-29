import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(19);
const bulb = { kind: 'bulb', color: 0xffc27a } as const;
/** Roof timbers across the room every few metres. */
const roof = (b: RoomBuilder, step = 3.4, x = 0) => { for (let z = -b.d / 2 + 1.4; z < b.d / 2 - 0.8; z += step) b.put('rafter_truss', x, z); return b; };

export const level_19: FloorDef = {
  id: 'floor.level_19', number: 19, name: 'Level 19', subtitle: 'Attic Floorboards', status: 'active',
  summary: 'One attic after another, full of boxes that are filthy outside and perfect inside. Orange light comes up between some of the boards. It will feel like home. It is not under your home.',
  danger: 3, techEra: 'Packed away, 1890s to 1980s',
  palette: { wall: 0x7a5a3c, wall2: 0x5e432c, floor: 0x7d5c3c, ceiling: 0x5a4330, trim: 0x4a3422, accent: 0xff8a34, light: 0xffc684, fog: 0x2e2016, fogDensity: 0.05, ambient: 0.27, grade: { tint: 0xffecd2, sat: 0.95, contrast: 1.1 }, wallTex: 'panel', floorTex: 'wood', ceilTex: 'plaster' },
  ambience: { hum: 0, hvac: 0, drip: 0.15, wind: 0.45, machinery: 0, water: 0, tone: 58, reverb: 0.15, footstep: 'wood', oneshots: ['creak', 'flutter', 'knock', 'whisper', 'distant_steps'] },
  quirks: ['hallucinations', 'sanity_drain', 'contaminated_food'], rooms: { min: 22, max: 30 }, runSeconds: 1140, powerCost: 28,
  modules: [
    room('threshold', 'Top of the Ladder', [9, 10, 2.9], 'n0 s0 w2', b => roof(b).put('ship_ladder', 2.6, 1.6, 3).put('steamer_trunk', -3.4, -2.6, 1).put('cardboard_boxes', 3.4, -3.6).put('cardboard_boxes', 3.4, -2.6).wall('s', 'dust_sheet', -3).put('loft_horse', -2.4, -0.4, 1).lit(1, 2, bulb), { role: 'threshold' }),
    room('long_loft', 'Long Loft', [7, 24, 3], 'n0 s0 e-6 w6', b => roof(b).wall('w', 'steamer_trunk', [-9, -7.6, 0]).wall('e', 'cardboard_boxes', [-2.4, -1.4, 5]).wall('e', 'dust_sheet', [1, 8.6]).wall('w', 'bookshelf', [-4, -2.8]).put('glow_boards', 0, 3).put('corpse', 1.4, -9).lit(1, 4, bulb, 3), { weight: 2.2, doc: true }),
    room('box_room', 'Box Room', [11, 10, 2.9], 'w0 s2', b => roof(b).stack('cardboard_boxes', -4.4, -4, 2).stack('cardboard_boxes', -3.4, -4, 2).put('cardboard_boxes', -2.4, -4).stack('cardboard_boxes', 4.6, -2, 2).put('cardboard_boxes', 4.6, -1).stack('crate', 3.4, -4, 2).put('steamer_trunk', 0, -4.2).put('steamer_trunk', -1, 0.8, 1).put('suitcase', 1, 0).put('cardboard_boxes', 4.4, 3.6).wall('s', 'shelf', [-3, -1.6]).lit(2, 1, bulb), { weight: 1.7, doc: true }),
    room('glowing_floor', 'The Warm Floor', [12, 11, 3], 'n-3 e2', b => roof(b).put('glow_boards', -1.6, 0.6).put('glow_boards', 0.9, 0.8).put('glow_boards', -0.4, 2.8).put('glow_boards', 2.6, 2.7, 1).put('armchair', -4.4, 1.6, 1).put('armchair', -4.4, 3, 1).put('floor_lamp', -5, 0.4).wall('s', 'dust_sheet', [-3, 4]).put('rug', -3, -2.4).put('corpse', 0.4, 1.2, 1).light(4, -3, { ...bulb, intensity: 0.4 }), { weight: 1.2, minDepth: 2, doc: true }),
    room('dressing_up', 'Dressing Up', [10, 9, 2.9], 's0 n2', b => roof(b).put('mannequin', -3.6, -3).put('mannequin', -2.6, -3.4).put('mannequin', -3.8, -1.6, 1).wall('e', 'wardrobe', [-2.4, 2]).wall('w', 'dresser', 2).put('steamer_trunk', 1, -1).put('steamer_trunk', 2.2, 1.6, 1).wall('s', 'painting', -3).put('chair', 0, 1).lit(1, 2, bulb), { weight: 1.3 }),
    room('nursery_store', 'Outgrown Things', [9, 9, 2.8], 'e0 s-2', b => roof(b).put('loft_horse', -1, -1.4).put('loft_horse', 0.4, -1.8, 1).put('mattress', -3.2, -2).put('steamer_trunk', 2.6, -3.6).put('cardboard_boxes', -3.6, 1.4).put('chair', 1.6, 2.8, 3).put('tv', -2.4, 3.8, 2).wall('n', 'bookshelf', [-1, 0.2]).lit(1, 1, bulb), { weight: 1.2 }),
    room('games_corner', 'Handheld Games', [10, 8, 2.8], 'w0 e0', b => roof(b).put('arcade_cabinet', -2, -3.4).put('arcade_cabinet', -1.2, -3.4).put('cardboard_boxes', 0.6, -3.4).put('steamer_trunk', 2.2, -3.5).put('couch', 0, 2.8, 2).put('rug', 0, 0.8).put('table', 3.4, 2.6, 1).wall('s', 'shelf', -3.4).lit(1, 1, bulb), { weight: 1.1 }),
    room('crawlspace', 'Crawlspace', [4, 14, 2.4], 'n0 s0', b => b.put('cardboard_boxes', 1.4, -4).put('steamer_trunk', -1.4, 1, 1).put('suitcase', 1.2, 3).put('cocoon', -1.4, 5).put('glow_boards', 0.4, -1, 1).lit(1, 1, { ...bulb, intensity: 0.5, flicker: 0.4 }), { weight: 1.4, minDepth: 1, features: { narrow: true, webs: [{ x: 1.2, z: -6, r: 1 }] } }),
    room('water_tank_loft', 'Tank Loft', [9, 8, 2.9], 'n0 w1', b => roof(b).put('water_tank', 2.6, -2.4).put('water_tank', 2.6, -1).pipes('e', 2.2).put('toolbox', 1.4, -3).wall('s', 'workbench', 1).wall('s', 'barrel', [-2.4, -1.6]).put('drain', 2, 0.8).lit(1, 1, bulb), { weight: 1 }),
    room('meg_loft', 'Alpha Annexe', [12, 10, 3], 'n-3 s3', b => roof(b).put('meg_crate', -4.8, 1).put('meg_crate', -4.8, 2.2, 1).put('meg_table', 3.4, -3).wall('e', 'meg_banner', 1).put('sleeping_bag', -2, 2.6).put('sleeping_bag', -0.8, 2.8).put('dust_sheet', 4.6, 3.6).put('steamer_trunk', 1, -4).lit(2, 1, bulb), { role: 'outpost', minDepth: 2 }),
    room('grandmothers_clock', 'A Clock in a Box', [9, 9, 2.9], 'e0 s0', b => roof(b).wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).put('dust_sheet', -2, -3.4).put('dust_sheet', 2, -3.4).put('armchair', 0, 0.4, 2).put('loft_horse', 2.6, 1).put('steamer_trunk', -3.4, 1.4, 1).lit(1, 1, { ...bulb, flicker: 0.3 }), { role: 'anomaly', minDepth: 2 }),
    room('stairs_up', 'The Attic\'s Attic', [9, 11, 3.2], 'n2 w0', b => b.put('stairs_nowhere', 0, 1.2, 0, anomaly('stairs_nowhere')).put('cardboard_boxes', 3.8, 3).put('steamer_trunk', -3.2, 3.6).put('glow_boards', 0, -2.6).put('mannequin', -3.8, -4).light(0, -1, { ...bulb, intensity: 0.7 }), { role: 'anomaly', minDepth: 3, weight: 0.8 }),
    room('under_the_glow', 'Where You Grew Up', [16, 15, 3.2], 'n-5 w4', b => { roof(b, 3.4, -3).put('rafter_truss', 4, -2); for (const [x, z] of [[-3, -3], [0, -3], [-3, 0], [0, 0], [3, 0], [0, 3], [3, 3]] as const) b.put('glow_boards', x, z); return b.put('corpse', 0.6, 0.6).put('corpse', -2.6, -0.4, 1).put('corpse', 2.8, 2.6).put('couch', 6.4, 0, 3).put('tv', 5, 4.6, 2).put('cocoon', 7, -6).put('nest', 5.6, -6).wall('s', 'dust_sheet', [-4, -1]); }, { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.15 } }),
  ],
  loot: stock(['suitcase', 'crate', 'cabinet', 'dresser', 'nest', 'toolbox', 'barrel', 'locker', 'medkit'], {
    crate: [['food.canned_tuna', 9], ['food.canned_meat', 7], ['water.clean_bottle', 8], ['junk.toy', 5], ['component.wood', 7, 0, 1, 2]], suitcase: [['component.cloth', 12, 0, 1, 3], ['junk.jewelry', 3, 2], ['junk.snow_globe', 5], ['junk.gold_watch', 3], ['tool.camera', 2]], dresser: [['junk.jewelry', 2.5, 1]], cabinet: [['junk.old_newspaper', 12], ['research.field_notes', 3, 2]], nest: [['component.silk', 5]],
  }),
  spawns: [
    { entity: 'entity.deathmoth_male', weight: 4, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.deathmoth_female', weight: 2, minDepth: 3, max: 1, when: 'dark' }, { entity: 'entity.duller', weight: 2.6, minDepth: 2, max: 2, when: 'lowSanity' }, { entity: 'entity.smiler', weight: 2, minDepth: 3, max: 2, when: 'dark' }, { entity: 'entity.troglosidae', weight: 1.3, minDepth: 4, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_19', docs: 6, hint: 'There are holes in the ceiling of Level 1, near the old base. The hook for the hatch was left in a locker there, or in a wardrobe on Level 5.' },
  killEvent: { id: 'kill.level_19', text: 'The boards grow warm all at once. Somebody downstairs calls you for dinner.' },
  radio: 'distorted', megCache: 0.35, outpost: 0.3, scarcity: 0.2,
  canonNote: 'Endless cluttered attics whose boxes hold well-kept things that may rot once taken out. The air brings on dizziness and visions, and an orange glow under some boards rewrites your memories until you want to go down to it. The wiki names no creatures, so moths and worse in the rafters are THRESHOLD\'s addition.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-19',
};
