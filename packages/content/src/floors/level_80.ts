import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from './helpers.ts';

const room = roomsFor(80), OUT = { outdoor: true, cover: 'steppe' as const };
/** Two lanes north to south, telegraph poles down one side, frozen banks closing the verge. */
const road = (b: RoomBuilder, poles = true) => {
  for (let z = -b.d / 2 + 5; z < b.d / 2; z += 10) b.put('road_strip', 0, z);
  if (poles) for (let z = -b.d / 2 + 12; z < b.d / 2 - 4; z += 24) b.put('power_pole', 6.4, z);
  return b;
};
/** Stones on the verge, never on the asphalt. */
const stones = (b: RoomBuilder, n: number) => { for (let i = 0; i < n; i++) b.put('boulder', (i % 2 ? 1 : -1) * (9.4 + (i * 1.7) % 4), -b.d / 2 + 10 + ((i * 23.7) % (b.d - 20)), i); return b; };
const banks = (b: RoomBuilder) => { for (const w of ['e', 'w'] as const) b.along(w, 'berm', -b.d / 2 + 5, b.d / 2 - 5, 8.6); for (const w of ['n', 's'] as const) for (const s of [-1, 1]) for (let x = 9; x < b.w / 2 - 4; x += 8.6) b.wall(w, 'berm', s * x); return b; };

export const level_80: FloorDef = {
  id: 'floor.level_80', number: 80, name: 'Level 80', subtitle: 'Khögshin Highway', status: 'active',
  summary: 'Two lanes of cracked asphalt across a cold desert, with mountains that never come closer. Distances are real here. Bring water, something warm, and a way to know which direction you came from.',
  danger: 2, techEra: 'Khural-era roadworks',
  palette: { wall: 0xa99c7c, wall2: 0x6f674f, floor: 0xcfc4a4, ceiling: 0x101418, trim: 0x5c5138, accent: 0xb84a32, light: 0xfff1dc, fog: 0xb4bfcb, fogDensity: 0.0075, ambient: 0.8, grade: { tint: 0xf4f6ff, sat: 0.92, contrast: 1.06 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x4f7fb4, low: 0xc4d2de, far: 'mountains', sun: { az: 128, el: 24, color: 0xffe6c0, k: 1.25 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 1, machinery: 0, water: 0, tone: 49, reverb: 0.03, footstep: 'asphalt', oneshots: ['creak', 'distant_steps', 'dog'] },
  quirks: ['cold', 'no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1500, powerCost: 27,
  modules: [
    room('threshold', 'Where the Road Starts', [38, 60, 5], 'n0 s0 e-12', b => banks(road(b)).put('car', -6, 8, 1).put('signpost', 5, -14).put('crate', -7.5, 4.6).put('backpack_abandoned', 5.4, 12).put('barrel', -7.4, 11.4), { role: 'threshold', features: OUT }),
    room('long_road', 'The Long Straight', [38, 120, 5], 'n0 s0', b => stones(banks(road(b)), 9).put('suitcase', 5.2, -22).put('barrel', -5.4, 31).put('corpse', -6.2, -41), { weight: 2.6, doc: true, features: OUT }),
    room('stopped_cars', 'Stopped Cars', [38, 100, 5], 'n0 s0 w18', b => banks(road(b)).put('car', -1.8, -30, 0).put('car', 1.9, -14, 2).put('car', -1.7, 2, 0).put('car', 1.8, 19, 2).put('car', -5.8, 34, 1).put('suitcase', 3.8, -10).put('suitcase', -4.2, 6).put('corpse', 4.6, 21).put('campfire', -7.2, 14), { weight: 1.5, doc: true, features: OUT }),
    room('crossroads', 'Crossroads', [80, 80, 5], 'n0 s0 e0 w0', b => { for (let z = -35; z < 40; z += 10) b.put('road_strip', 0, z); for (const s of [-1, 1]) for (let x = 8.8; x < 36; x += 10) b.put('road_strip', s * x, 0, 1); return b.along('n', 'berm', -34, 34, 8.6).along('s', 'berm', -34, 34, 8.6).along('e', 'berm', -34, 34, 8.6).along('w', 'berm', -34, 34, 8.6).put('signpost', 5.4, -5.4, 1).put('signpost', -5.4, 5.6, 3).put('cairn', 14, 14).put('power_pole', 6.4, 20).put('power_pole', 6.4, -20).put('car', -13, 5.6, 1).put('crate', -17, -9).put('crate', -15.8, -9.4).put('boulder', 21, -18).put('boulder', -24, 16).put('boulder', 19, 24); }, { weight: 1.3, features: OUT }),
    room('negdel', 'The Settlement', [72, 64, 5], 'n0 s0 w-10', b => road(b, false).along('e', 'berm', -26, 26, 8.6).along('w', 'berm', -26, 26, 8.6).put('signpost', 5.2, 24).put('yurt', 18, -8, 3).put('yurt', 26, 9, 2).put('caravan', 13, 16, 1).put('caravan', -14, 12).put('caravan', -19, -3, 1).put('caravan', -13, -18, 2).put('campfire', 15, 3).put('bench', 15, 5.4, 2).put('crate', 21, -14).put('barrel', 22.4, -13.6).put('water_tank', -24, 7).put('corpse', 12, -3).put('corpse', 19, 4).put('mattress', -16, 5).put('power_pole', 6.4, 0), { weight: 1.2, minDepth: 2, doc: true, features: OUT }),
    room('salt_basin', 'Salt Basin', [96, 90, 5], 'n-20 s16 e0', b => { for (const w of ['n', 'e', 's', 'w'] as const) b.along(w, 'berm', -42, 42, 8.6); return b.put('cairn', -14, -10).put('cairn', 18, 12).put('caravan', 28, -24, 1).put('corpse', 25, -20).put('crate', 31, -20).put('dead_tree', -30, 20).put('suitcase', -29, 22).scatter('boulder', 26); }, { weight: 1.2, minDepth: 2, doc: true, features: { outdoor: true } }),
    room('dead_works', 'Road Works', [38, 90, 5], 'n0 s0 e24', b => banks(road(b)).put('generator_large', -6.6, -12).put('toolbox', -6.4, -9.6).put('barrel', -5.6, -7).put('barrel', -6.6, -6.4).put('pallet', -1.8, 4).put('pallet', 1.8, 4).put('pallet', 6, 14).put('crate', 6, 16.4).put('car', 5.8, -26).put('workbench', -7.4, 18, 1), { weight: 1.2, features: OUT }),
    room('yurt_inside', 'Inside the Yurt', [8, 8, 3], 's0 n1.5', b => b.put('campfire', 0, 0).put('rug', 0, 2).wall('w', 'bed', -1.6).wall('w', 'dresser', 2).wall('e', 'bed', -1.4).wall('e', 'crate', 1.8).put('corpse', -1.6, 1.6).put('mannequin', 2.4, 2.8).wall('n', 'shelf', -2).lit(1, 1, { kind: 'bulb', y: 2 }), { weight: 0.9, doc: true }),
    room('last_caravan', 'The Last Caravan', [9, 3.6, 2.6], 'w0 e0', b => b.wall('n', 'kitchen_counter', -2.4).wall('n', 'stove', -1).wall('s', 'couch', -2).wall('s', 'filing_cabinet', 1.4).wall('n', 'bed', 2.2).put('papers', 0, 0).lit(2, 1, { kind: 'bulb' }), { weight: 0.7 }),
    room('trade_stop', 'Trade Stop', [46, 60, 5], 'n0 s0', b => banks(road(b)).put('field_tent', -11, -8, 1).put('field_tent', -11, 0, 1).put('meg_crate', -8, -4).put('meg_crate', -8, 4).put('meg_table', -10, 7).put('campfire', -7, 0).put('water_tank', -13, 12).put('caravan', 12, 4), { role: 'outpost', minDepth: 3, features: OUT }),
    room('same_car', 'The Same Car', [38, 90, 5], 'n0 s0', b => banks(road(b)).put('car', -5.8, -30, 0, anomaly('orb')).put('car', -5.8, -6).put('car', -5.8, 18).put('suitcase', -3.8, -28).put('suitcase', -3.8, -4).put('suitcase', -3.8, 20), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('same_kilometre', 'The Same Kilometre', [38, 130, 5], 'n0 s0', b => banks(road(b)).put('corpse', 4.8, -40).put('corpse', 5, 0).put('corpse', 4.7, 40).put('nest', -7, 20).put('signpost', 5.2, -52).put('crate', -6.4, -20).put('car', 1.8, 28, 2), { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.25 } }),
  ],
  loot: stock(['car', 'crate', 'suitcase', 'kitchen', 'toolbox', 'barrel', 'cabinet', 'dresser', 'nest', 'medkit'], {
    car: [['power.fuel_can', 12], ['power.battery', 8], ['component.motor', 3, 2]], crate: [['food.canned_beans', 12], ['component.cloth', 10, 0, 1, 3], ['food.mre', 5]], toolbox: [['component.motor', 4], ['component.fasteners', 9, 0, 1, 3]], barrel: [['power.fuel_can', 10]],
  }),
  spawns: [
    { entity: 'entity.hound', weight: 2, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 2, minDepth: 1, max: 1, when: 'always' },
    { entity: 'entity.skin_stealer', weight: 1.2, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.stalker', weight: 0.8, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_80', docs: 7, hint: 'Somebody on Level 9 followed a road that got drier. The drum from their dashboard turned up without them.' },
  killEvent: { id: 'kill.level_80', text: 'The wind stops. Far down the road, in both directions, the poles begin to go out one by one.' },
  radio: 'clear', megCache: 0.25, outpost: 0.45, scarcity: 0.45,
  canonNote: 'An endless two-lane road in a cold desert basin that loops back on itself, always in daylight, with mountains on the horizon and an abandoned settlement of yurts and caravans. THRESHOLD adds the road works, the stopped traffic and the car that repeats.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/trimmed:level-80',
};
