import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki, type RoomBuilder } from './helpers.ts';

const room = roomsFor(10), OUT = { outdoor: true };
/** Crop to the horizon, thick at the edges and thin where people have walked. */
const crop = (b: RoomBuilder, n: number, edge = 1.5) => { for (const w of ['n', 'e', 's', 'w'] as const) b.along(w, 'wheat', -14, 14, edge); return b.scatter('wheat', n); };

export const level_10: FloorDef = {
  id: 'floor.level_10', number: 10, name: 'Level 10', subtitle: 'Field of Wheat', status: 'active',
  summary: 'Ripe grain in every direction under a low sky. Doors stand in the crop with nothing behind them. It is quiet, and you can be seen from a very long way off.',
  danger: 1, techEra: 'Early farm machinery',
  palette: { wall: 0x9a7a44, wall2: 0x6d5028, floor: 0x8f7443, ceiling: 0x101418, trim: 0x5d4128, accent: 0xd8b45a, light: 0xffe0a4, fog: 0xa88f5e, fogDensity: 0.03, ambient: 0.62, grade: { tint: 0xffecc8, sat: 0.95, contrast: 1.04 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky' },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.8, machinery: 0, water: 0.05, tone: 61, reverb: 0.05, footstep: 'rock', oneshots: ['creak', 'distant_steps', 'flutter', 'whisper'] },
  quirks: ['no_live_shift'], rooms: { min: 20, max: 28 }, runSeconds: 1300, powerCost: 24,
  modules: [
    room('threshold', 'Gate in the Crop', [16, 14, 4], 'n0 s0 e2', b => crop(b.put('fence', -5, -2).put('fence', -2.6, -2).put('hay_bale', 5, -3).put('crate', 4.6, 3.6).put('backpack_abandoned', 3.4, 3.4), 22).light(0, 0, { kind: 'street', y: 7, intensity: 1.5, range: 20 }), { role: 'threshold', features: OUT }),
    room('open_field', 'Open Field', [24, 22, 4], 'n4 s-4 e0 w3', b => crop(b.put('scarecrow', -3, -2).put('hay_bale', 7, 5, 1), 95).light(-5, 0, { kind: 'street', y: 7.5, intensity: 1.3, range: 24 }).light(6, 0, { kind: 'street', y: 7.5, intensity: 1.3, range: 24 }), { weight: 2, doc: true, features: OUT }),
    room('trampled_row', 'Trampled Row', [7, 24, 4], 'n0 s0', b => b.along('w', 'wheat', -11, 11, 1.4).along('e', 'wheat', -11, 11, 1.4).row('wheat', -2, -10, 0, 1.7, 12).row('wheat', 2, -10, 0, 1.7, 12).put('papers', 0.3, 3).light(0, -6, { kind: 'street', y: 7, intensity: 1.2, range: 18 }).light(0, 6, { kind: 'street', y: 7, intensity: 1.2, range: 18 }), { weight: 1.6, features: OUT }),
    room('bale_yard', 'Bale Yard', [20, 16, 4], 'n-5 e2 s5', b => crop(b.grid('hay_bale', [-6, -3.8, 2.4, 5.6], [-3.6, 0.4]).put('hay_bale', -5, 0.4, 0, { y: 1.15 }).put('plough', 0, 4.4, 1).put('barrel', -7.6, 5.4).put('toolbox', -6.6, 5.4), 24).light(0, 0, { kind: 'street', y: 7, intensity: 1.4, range: 22 }), { features: OUT }),
    room('barn', 'The Red Barn', [16, 20, 6], 'n0 s0 e-5', b => b.put('barn_beam', 0, -5).put('barn_beam', 0, 0).put('barn_beam', 0, 5).stack('hay_bale', -6.4, -7, 2).put('hay_bale', -6.4, -4).put('hay_bale', 6.4, 7).stack('hay_bale', 6.4, 4.6, 2).put('plough', -5.4, 4.6).wall('w', 'workbench', 0).wall('w', 'toolbox', 0, { y: 0.95 }).wall('e', 'shelf', [0, 1.4]).put('barrel', 5.6, -8.6).put('crate', 6.6, -1.6).wall('n', 'locker', [5, 5.6]).put('floor_lamp', -6.6, 9).lit(1, 3, { kind: 'bulb', y: 4 }, 3), { doc: true, weight: 1.2 }),
    room('farmhouse', 'Farmhouse Kitchen', [11, 9, 3], 's-3 e0', b => b.wall('n', 'kitchen_counter', [-4, -2.35]).wall('n', 'stove', -1).wall('n', 'fridge', 0).dining(0.6, 1).wall('w', 'dresser', 1).wall('w', 'painting', 1).wall('n', 'curtain', 3.4).wall('e', 'bookshelf', -3).wall('s', 'couch', 2.6).put('rug', 0.6, 1).wall('s', 'phone', -0.4, { y: 0.1 }).lit(2, 1, { kind: 'bulb' }), { weight: 1.1 }),
    room('irrigation_pond', 'Irrigation Pond', [20, 18, 4], 'n-6 s6 w0', b => crop(b.put('dead_tree', 7.6, -6).put('bench', -7, 5.6, 1).put('buoy', 1, 0), 30).light(0, 0, { kind: 'street', y: 7, intensity: 1.2, range: 22 }), { doc: true, features: { outdoor: true, water: { depth: 0.9, rect: { x: 1, z: 0, w: 9, d: 8 } } } }),
    room('settler_camp', 'Settlers\' Camp', [18, 16, 4], 'n4 s-4', b => crop(b.camp(-4, -3).camp(4, 3, 2, false).put('tarp_partition', -4, 1).put('crate', 0, -5).put('meg_table', 3.4, -4.6).put('water_tank', -6.6, 4.4).put('scarecrow', 6.4, -1), 22).light(0, 0, { kind: 'street', y: 6, intensity: 1.2, range: 18 }), { minDepth: 2, doc: true, features: OUT }),
    room('sinkhole', 'The Soft Ground', [16, 16, 4], 'w0 e0', b => crop(b.put('fence', -4, -3.4).put('fence', 4, 3.4).put('anomaly_orb', 0, 0, 0, anomaly('orb')).put('corpse', 3, -3), 26).light(0, 0, { kind: 'street', y: 6, intensity: 0.8, range: 14 }), { role: 'anomaly', minDepth: 3, features: { outdoor: true, fog: 0.3 } }),
    room('far_rows', 'Where the Rows Bend', [26, 22, 4], 'n0 s3 e-6', b => crop(b.put('scarecrow', -6, -4).put('scarecrow', -2, -4).put('scarecrow', 2, -4).put('scarecrow', 6, -4).put('hay_bale', 9, 6).put('corpse', 0, 5).put('nest', -8, 6), 90).light(0, 0, { kind: 'street', y: 7, intensity: 0.7, range: 24 }), { role: 'deep', minDepth: 5, features: { outdoor: true, fog: 0.35 } }),
  ],
  loot: stock(['desk', 'crate', 'locker', 'barrel', 'toolbox', 'kitchen', 'fridge', 'dresser', 'cabinet', 'medkit', 'suitcase', 'nest'], {
    crate: [['food.bread', 9], ['food.potato', 12, 0, 1, 3], ['food.apple', 10, 0, 1, 2], ['component.wood', 10, 0, 1, 3]], fridge: [['food.eggs', 12], ['food.cheese', 9]], barrel: [['power.fuel_can', 6], ['food.potato', 6, 0, 1, 2]], toolbox: [['component.fasteners', 9, 0, 1, 3]], kitchen: [['food.bread', 10]],
  }),
  spawns: [
    { entity: 'entity.deathmoth_male', weight: 4, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.faceling', weight: 2, minDepth: 2, max: 1, when: 'always' },
    { entity: 'entity.mortisdoptera', weight: 1.5, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.skin_stealer', weight: 0.8, minDepth: 5, max: 1, when: 'late' }, { entity: 'entity.false_puddle', weight: 1, minDepth: 3, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_10', docs: 5, hint: 'Somebody on Level 4 keeps tracking chaff into the lift. Level 9 gardens back onto the same crop.' },
  killEvent: { id: 'kill.level_10', text: 'The wind drops. Every stalk leans toward you, and holds there.' },
  radio: 'clear', megCache: 0.3, outpost: 0.35, scarcity: 0.25,
  canonNote: 'Endless grain under open sky: stable, sparsely inhabited, and lived in by settlers, with insects in the soil and holes in the ground as the usual accidents. THRESHOLD adds the barn, the house and the rows that bend.',
  wikiUrl: wiki(10),
};
