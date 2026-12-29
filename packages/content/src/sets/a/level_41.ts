import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(41), OUT = { outdoor: true };
/** A shore 90 m wide: the lake takes the last 22 m to the south and everything beyond. */
const lake = (d: number) => ({ outdoor: true, water: { depth: 0.5, dark: true, rect: { x: 0, z: d / 2 - 11, w: 90, d: 22 } } });
/** A burning patch: the slick, and a fire standing on it. `wet` = out on the lake, where props sink half a metre. */
const blaze = (b: RoomBuilder, x: number, z: number, wet = true) => b.put('buoyant_fire', x, z).put('campfire', x, z, 0, wet ? { y: 0.52 } : {});
const shore = (b: RoomBuilder) => { b.wall('s', 'tar_lake', 0, { y: 0.5 }); for (const w of ['e', 'w'] as const) b.along(w, 'berm', -b.d / 2 + 6, b.d / 2 - 28, 15); return b.along('n', 'berm', -39, 39, 15.6); };
const sand = (b: RoomBuilder) => { for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; b.along(w, 'berm', -L / 2 + 6, L / 2 - 6, 12); } return b; };

export const level_41: FloorDef = {
  id: 'floor.level_41', number: 41, name: 'Level 41', subtitle: 'The Black Lake', status: 'active',
  summary: 'A lake of hot tar with charcoal shores, half a village under it and fires that have been burning on the surface for some time. The piers hold, mostly. The things in the lake come up for anything that splashes.',
  danger: 4, techEra: 'Drowned village, 1920s',
  palette: { wall: 0x4a423b, wall2: 0x38322d, floor: 0xa8947e, ceiling: 0x101418, trim: 0x3a322a, accent: 0x14110f, light: 0xffb070, fog: 0x7d6c5c, fogDensity: 0.016, ambient: 1.05, grade: { tint: 0xffe6cc, sat: 0.78, contrast: 1.14 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x40362f, low: 0x8a7462, far: 'plain' } },
  ambience: { hum: 0, hvac: 0, drip: 0.1, wind: 0.4, machinery: 0, water: 0.45, tone: 34, reverb: 0.08, footstep: 'rock', oneshots: ['moan', 'splash', 'creak', 'pipe'] },
  quirks: ['heat', 'contaminated_water', 'drowning'], rooms: { min: 9, max: 12 }, runSeconds: 1200, powerCost: 44,
  modules: [
    room('threshold', 'Boat Landing', [90, 60, 6], 'n0 e-10 w-10', b => { blaze(b, -13, 16); blaze(b, 16, 21); return shore(b).put('pier_tile_block', 4, 8).put('pier_tile_block', 4, 14.1).put('rowing_boat', -5, 4, 1).put('power_pole', 9, 0).put('power_pole', -14, 1).put('crate', 7, 2).put('barrel', 8, 3.2); }, { role: 'threshold', features: lake(60) }),
    room('burning_shore', 'Burning Shore', [90, 80, 6], 'n-10 e-14 w-14', b => { blaze(b, 5, 6, false); shore(b); for (const [x, z] of [[-9, 21], [2, 25], [12, 20], [-22, 27], [24, 29], [-3, 33], [8, 35]] as const) blaze(b, x, z, z > 18); return b.put('sunken_roof', -14, 30, 0, { y: 0.5 }).put('sunken_roof', 17, 26, 1, { y: 0.5 }).put('power_pole', -8, 26).put('power_pole', 5, 29).put('corpse', 3, 9).put('barrel', -5, 11).put('dead_tree', -14, 2).scatter('boulder', 5); }, { weight: 1.9, doc: true, features: lake(80) }),
    room('pier_head', 'The Long Pier', [90, 76, 6], 'n0 w-14 e-14', b => { blaze(b, 13, 24); blaze(b, -17, 28); shore(b); for (let i = 0; i < 3; i++) b.put('pier_tile_block', 0, 17 + i * 6.05); return b.put('pier_tile_block', 4.3, 29.1, 1).put('pier_tile_block', -4.3, 29.1, 1).put('crate', 6, 29.1, 0, { y: 1.05 }).put('meg_crate', -6, 29.1, 0, { y: 1.05 }).put('power_pole', 6, 14).put('power_pole', -9, 13).put('rowing_boat', 9, 11).put('rowing_boat', -7, 9, 1).put('corpse', 2.6, 8); }, { weight: 1.6, minDepth: 1, doc: true, features: lake(76) }),
    room('drowned_street', 'Drowned Street', [90, 84, 6], 'n10 e-14 w-14', b => { blaze(b, 3, 32); shore(b); for (const [x, z, r] of [[-20, 25, 0], [-11, 27, 1], [-2, 24, 0], [8, 28, 0], [18, 25, 1], [27, 29, 0]] as const) b.put('sunken_roof', x, z, r, { y: 0.5 }); return b.put('sunken_roof', -9, 10, 1).put('street_lamp', -5, 14).put('street_lamp', 5, 14).put('street_lamp', 15, 15).put('phone_booth', 9, 8, 2).put('mailbox', 6.6, 9).put('corpse', -4, 6).put('dead_tree', 14, 3); }, { weight: 1.5, minDepth: 1, doc: true, features: lake(84) }),
    room('charcoal', 'Charcoal Flats', [96, 90, 6], 'n0 s0 e10 w-10', b => { blaze(b, -9, -5.6, false); sand(b); for (let z = -36; z <= 36; z += 18) b.put('power_pole', 7, z); return b.put('abyss_seep', -9, -6).put('abyss_seep', -7, 9, 1).put('abyss_seep', 15, 14).put('dead_tree', -13, -15).put('dead_tree', 20, -20).put('car', -5, 20, 1).put('corpse', 3, -9).put('nest', 21, 8).scatter('boulder', 10).scatter('rock', 8); }, { weight: 1.7, features: OUT }),
    room('boathouse', 'Boathouse', [11, 14, 4], 'n0 s0', b => b.put('rowing_boat', -2.6, 1.6).put('rowing_boat', 2.8, -2.4).wall('w', 'workbench', -4).wall('w', 'toolbox', -4, { y: 0.95 }).wall('e', 'shelf', [2, 3.4]).wall('e', 'barrel', [5, 5.8]).wall('n', 'cable_coil', 4).put('barn_beam', 0, -1).lit(1, 2, { kind: 'bulb' }, 2), { weight: 1.2, doc: true }),
    room('upstairs', 'The Upstairs of Something', [9, 8, 2.8], 'n0 e1', b => b.bed('w', -1.4).wall('w', 'wardrobe', 2).wall('s', 'dresser', 0).wall('s', 'painting', -2.4).put('rug', 1, 0).put('chair', 2.4, -2.6, 3).put('corpse', 0.6, 1.4).put('suitcase', 2.8, 2.6).lit(1, 1, { kind: 'bulb', flicker: 0.4 }), { weight: 1.1, features: { water: { depth: 0.12, dark: true } } }),
    room('pump_house', 'Pump House', [10, 9, 3.4], 'w0 s2', b => b.put('boiler', -3, -2.8).put('machine_block', 2.4, -3).pipes('n', 2.8).pipes('e', 2.8).wall('e', 'valve', [0, 1.2]).wall('s', 'barrel', [-3.6, -2.8, -2]).wall('w', 'locker', 3).put('drain', 0, 1).lit(2, 1, { kind: 'bulb' }, 2), { weight: 1 }),
    room('tar_camp', 'Island Camp', [64, 60, 6], 'n0 s0', b => sand(b).put('field_tent', -9, -4, 1).put('field_tent', -9, 3, 1).put('meg_crate', 6, -4).put('meg_crate', 6, -2.8).put('meg_table', 7, 3).put('campfire', -3, 0).put('water_tank', 11, 0).put('rowing_boat', 10, 9, 1).put('abyss_seep', 16, -14), { role: 'outpost', minDepth: 2, features: OUT }),
    room('booth_shore', 'A Call for the Lake', [90, 64, 6], 'n0 w-14', b => { blaze(b, -8, 17); blaze(b, 9, 19); return shore(b).put('phone_booth', 0, 4, 2, anomaly('ringing_booth')).put('power_pole', 5, 3).put('chair', 2.2, 5, 1).put('pier_tile_block', -14, 12); }, { role: 'anomaly', minDepth: 2, features: lake(64) }),
    room('sinking', 'Everything That Went In', [90, 96, 6], 'n-10 e-20', b => { shore(b); for (const [x, z, r] of [[-15, 32, 0], [-4, 35, 1], [7, 31, 0], [19, 36, 1]] as const) b.put('sunken_roof', x, z, r, { y: 0.5 }); for (const [x, z] of [[-10, 29], [1, 29], [13, 28], [24, 31], [-22, 36], [-6, 14], [9, 8]] as const) blaze(b, x, z, z > 26); return b.put('car', 6, 18, 1).put('car', -9, 20).put('corpse', 1, 15).put('corpse', 4, 11, 1).put('corpse', -4, 18).put('nest', -13, 12).put('suitcase', 3, 16).put('crate', -3, 8); }, { role: 'deep', minDepth: 5, doc: true, features: { ...lake(96), fog: 0.35 } }),
  ],
  loot: stock(['crate', 'barrel', 'toolbox', 'dresser', 'locker', 'mailbox', 'car', 'suitcase', 'nest', 'medkit'], {
    crate: [['tool.rope', 7], ['component.wood', 9, 0, 1, 3], ['food.canned_tuna', 7], ['medical.first_aid', 3]], barrel: [['power.fuel_can', 12], ['power.fuel_bottle', 9, 0, 1, 2]], toolbox: [['weapon.pool_hook', 5], ['component.motor', 5]], car: [['power.fuel_can', 10]], locker: [['component.filter', 6, 0, 1, 2]], nest: [['tech.greek_fire', 1, 4]], dresser: [['junk.jewelry', 3, 1]],
  }),
  spawns: [
    { entity: 'entity.collagen_leviathan', weight: 5, minDepth: 1, max: 1, when: 'water' }, { entity: 'entity.false_puddle', weight: 3, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.mangled', weight: 1.8, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.hound', weight: 1, minDepth: 4, max: 2, when: 'late' },
  ],
  unlock: { key: 'item.key.level_41', docs: 14, hint: 'Something black has been dripping in the boiler room of the hotel, Level 5. A cleat came through with it. Another one floated up on Level 7 and did not sink again.' },
  killEvent: { id: 'kill.level_41', text: 'The fires on the lake go out together. The surface rises, in the middle, and keeps rising.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.25, scarcity: 0.45,
  canonNote: 'A round lake of boiling tar beneath grey fog, with sandy islets, charcoal desert, failing piers, poles and the roofs of drowned buildings. The fumes make people faint, fires cross the surface, and fossil eels leap out to drag people down. The village street, boathouse and rooms are THRESHOLD\'s.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-41',
};
