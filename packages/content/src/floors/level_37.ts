import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(37);
const under = { kind: 'pool', y: -0.5, color: 0x4fd8e0 } as const;

export const level_37: FloorDef = {
  id: 'floor.level_37', number: 37, name: 'Level 37', subtitle: 'Poolrooms',
  status: 'active',
  summary: 'White tile and warm water, forever. Nothing lives here. Purify what you drink and do not swim toward the dark.',
  danger: 3, techEra: 'Undated bathhouse',
  palette: {
    wall: 0xe6efef, wall2: 0xbfe0e2, floor: 0xd5e6e8, ceiling: 0xf0f5f4, trim: 0x8fc9cf, accent: 0x2fb3bf,
    light: 0xeafcff, fog: 0xc4e4e8, fogDensity: 0.016, ambient: 0.85, pristine: true,
    grade: { tint: 0xdcf6fa, sat: 0.95, contrast: 0.98 },
    wallTex: 'tile', floorTex: 'tile', ceilTex: 'tile',
  },
  ambience: { hum: 0.2, hvac: 0.3, drip: 0.6, wind: 0, machinery: 0.1, water: 0.8, tone: 82, reverb: 0.9, footstep: 'tile', oneshots: ['splash', 'whisper', 'pipe'] },
  quirks: ['drowning', 'contaminated_water', 'sanity_drain'],
  rooms: { min: 18, max: 25 }, runSeconds: 1320, powerCost: 30,
  modules: [
    room('threshold', 'Changing Room', [10, 9, 3], 'n0 s0 e2', b => b
      .along('w', 'locker', -3.8, 2, 0.55).put('bench', -2, -1, 1).put('bench', -2, 1.4, 1).wall('n', 'exit_sign', 0).wall('e', 'pool_bin', -1.6).wall('n', 'plant', [2, 4.4]).wall('e', 'medkit_wall', -3).put('drain', 1, 0).wall('s', 'lounge_chair', [-3.6, 2.4]).put('float_ring', 3.8, 3.8).lit(2, 2), { role: 'threshold' }),
    room('lap_pool', 'Lap Pool', [22, 16, 5], 'n-8 s8 e-6', b => b
      .put('pool_ladder', -7.6, 0, 1).put('pool_ladder', 7.6, 0, 3).row('lounge_chair', -4, -6.9, 1.6, 0, 6).put('pool_bin', 9.8, 1).put('pool_bin', -10.4, 5).put('float_ring', -3, 1).put('float_ring', 4, -1.4).wall('w', 'bench', 0).wall('s', 'plant', [-10, 0]).wall('n', 'vent', 4, { y: 3.4 }).put('drain', 9, 6).lit(4, 2).light(-4, 0, under).light(4, 0, under), { doc: true, weight: 1.3, features: { water: { depth: 1.7, rect: { x: 0, z: 0, w: 15, d: 9 } } } }),
    room('column_hall', 'Hall of Columns', [22, 22, 6], 'n0 s0 e0 w0', b => b
      .grid('tile_column', [-7.5, -3.6, 3.6, 7.5], [-7.5, -3.6, 3.6, 7.5]).scatter('float_ring', 3).put('pool_bin', -10.2, 10.2).put('lounge_chair', 9.8, 9.6).put('lounge_chair', 9.8, -9.6).put('chair', 0.4, 0.2, 1).lit(3, 3, { range: 12, intensity: 1.2 }).light(-5.5, -5.5, under).light(5.5, 5.5, under), { doc: true, weight: 1.3, features: { water: { depth: 0.4 } } }),
    room('tile_corridor', 'Wading Corridor', [3.4, 14, 3], 'n0 s0', b => b
      .wall('e', 'pool_ladder', 2).put('float_ring', 0.6, -2).put('drain', 0, 0).wall('e', 'vent', -4, { y: 2.2 }).wall('e', 'lounge_chair', -1.5).wall('w', 'pool_bin', 6).lit(1, 4).light(0, 0, under), { weight: 1.6, features: { water: { depth: 0.3 } } }),
    room('curved_turn', 'Soft Corner', [8, 8, 3.4], 's-2 e-2', b => b
      .part(0.75, 0.4, 4, 0.4).part(0.4, 0.75, 0.4, 4).put('tile_column', 0.2, 0.2).wall('n', 'lounge_chair', -2.8).wall('w', 'bench', 0.6).put('float_ring', -1.4, 0.6).wall('n', 'porthole', 0).wall('w', 'pool_ladder', -2).put('drain', -2, -2).wall('n', 'plant', 1.4).light(-2, -2).light(-2, 2).light(2.4, -2), { weight: 1.4, features: { water: { depth: 0.2 } } }),
    room('slide_room', 'Slide With No Top', [15, 13, 6], 'n-4 s4 w3', b => b
      .put('pool_slide', 2.4, -3.6).put('pool_slide', 5.4, -3, 0).wall('n', 'float_ring', [-1, 0]).put('float_ring', 2.6, 1.4).put('float_ring', 4.4, 2.2).put('pool_ladder', -1.6, 0.6, 1).wall('w', 'lounge_chair', [-2, -4.4]).wall('e', 'pool_bin', 5.4).wall('s', 'bench', -3).wall('s', 'plant', 0).lit(3, 2).light(3, 1, under), { doc: true, minDepth: 1, features: { water: { depth: 1.5, rect: { x: 3, z: 1, w: 8, d: 5.4 } } } }),
    room('plunge_pits', 'Plunge Pits', [14, 12, 4], 'n4 s-4 e2', b => b
      .put('tile_column', 0, 0).put('pool_ladder', -5.6, -2, 1).put('pool_ladder', 5.4, 4.2, 3).put('pool_bin', 0.2, -5.4).wall('w', 'bench', 3).put('lounge_chair', 0, 4.4).wall('w', 'porthole', [-3, 1]).put('float_ring', -3.4, -2.2).put('drain', 1, 2).wall('s', 'vent', 1.4).lit(3, 2).light(-3.4, -2.4, { ...under, color: 0x1a6f86 }).light(3, 3.6, { ...under, color: 0x1a6f86 }), { features: { water: { depth: 5, dark: true, rect: { x: -3.6, z: -2.4, w: 4, d: 4 } } } }),
    room('shower_block', 'Shower Block', [11, 7, 2.8], 'w0 e0', b => {
      for (const x of [-3.3, -1.1, 1.1, 3.3]) b.part(x, -3.5, x, -1.3, 2.1).part(x, 1.3, x, 3.5, 2.1);
      b.grid('drain', [-4.4, -2.2, 0, 2.2, 4.4], [-2.6, 2.6]).wall('n', 'valve', [-2.2, 0, 2.2]).wall('s', 'valve', [-2.2, 0, 2.2]).pipes('n', 2.3).pipes('s', 2.3).wall('n', 'pool_bin', 4.6).wall('s', 'locker', [-4.8, -4.2]).put('float_ring', 0, 2.6).lit(3, 1);
    }, { weight: 1.1, features: { steam: true, water: { depth: 0.06 } } }),
    room('pump_room', 'Filtration Room', [9, 8, 3], 'n-2.5 e1.5', b => b
      .put('boiler', -2.8, 2.4).put('boiler', 0, 2.6).put('machine_block', 2.8, -2.8).pipes('s').pipes('w').wall('s', 'pipe_vertical', [1.6, 2.4]).wall('w', 'valve', [-1.4, 0]).wall('n', 'shelf', 0).wall('w', 'barrel', [-3, -2.3]).wall('n', 'toolbox', -3.9).wall('e', 'electrical_panel', 3).put('drain', 0, 0).lit(2, 1, { kind: 'bulb' }), { weight: 0.8, minDepth: 1 }),
    room('lounge', 'Lifeguard Lounge', [9, 8, 2.8], 's0 w-1', b => b
      .wall('n', 'couch', -2).put('rug', -2, -1.6).wall('n', 'vending_machine', 0.4).wall('n', 'fridge', 1.5).wall('n', 'kitchen_counter', 3).dining(2, 0.6).wall('e', 'locker', [0, 0.6, 1.2]).wall('s', 'pool_bin', -3).wall('w', 'medkit_wall', 1.4).wall('s', 'plant', 2.4).put('table', -2.6, 1.6).put('tv', -2.6, 1.6, 0, { y: 0.75 }).put('float_ring', 3.8, 3.4).lit(2, 1), { minDepth: 2, weight: 0.8 }),
    room('sunken_court', 'Sunken Court', [18, 18, 7], 'n-5 e5 w0', b => b
      .part(-4.5, -4.5, 4.5, -4.5, 0.8).part(-4.5, 4.5, 1.5, 4.5, 0.8).grid('tile_column', [-6.6, 6.6], [-4.4, 7]).put('pool_ladder', 3, 4.6, 2).wall('s', 'lounge_chair', [-3, -1.6, 1.6, 3]).wall('n', 'plant', [0, 3]).put('pool_bin', 8.4, -8).put('float_ring', 0, 0).put('float_ring', 1.4, 0.6).put('bench', 0, -6).lit(3, 3).light(0, 0, under), { weight: 0.9, minDepth: 2, features: { water: { depth: 2.2, current: { x: 0.2, z: 0.2 }, rect: { x: 0, z: 0, w: 8.6, d: 8.6 } } } }),
    room('long_nave', 'The Long Hall', [26, 64, 11], 'n0 s0 e-14 w16', b => { for (const x of [-8.5, 8.5]) for (let z = -27; z <= 27; z += 6) b.put('tile_column', x, z); return b.put('chair', 0, -4, 2).put('float_ring', 2.4, 12).put('float_ring', -3, -19).put('tile_plinth', -4, 22).put('tile_block', 4.4, -11).light(0, -24, { range: 20, intensity: 1.7 }).light(0, -12, { range: 20, intensity: 1.7 }).light(0, 0, { range: 20, intensity: 1.7 }).light(0, 12, { range: 20, intensity: 1.7 }).light(0, 24, { range: 20, intensity: 1.7 }); }, { weight: 1.5, doc: true, features: { water: { depth: 0.35 } } }),
    room('stepping_stones', 'Stepping Stones', [24, 40, 7], 'n0 s0 w14', b => { for (const [x, z] of [[0, 11.8], [-1.6, 9.2], [0.4, 6.8], [2.6, 5], [3.8, 2.4], [2, 0], [-0.4, -1.6], [-2.6, -3.6], [-2, -6.4], [0, -8.6], [0, -11.6]] as const) b.put('tile_block', x, z); return b.put('tile_plinth', -7, 2).put('tile_plinth', 7.4, -5).put('float_ring', -6, 8).put('float_ring', 6, 8).put('pool_bin', -10, 17).put('lounge_chair', 9, 17.6).put('lounge_chair', 9, -17.6, 2).put('suitcase', -7, 2, 0, { y: 0.85 }).lit(2, 4, { range: 14, intensity: 1.3 }).light(-5, 0, under).light(5, 0, under); }, { weight: 1.4, doc: true, features: { water: { depth: 5, rect: { x: 0, z: 0, w: 20, d: 27 } } } }),
    room('skylight', 'Skylight', [30, 30, 13], 'n-6 s6 e0 w0', b => { for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [-9, 0], [9, 0], [0, -9], [0, 9]] as const) b.put('tile_column', x, z); return b.put('tile_steps', 0, 5.4, 2).put('tile_plinth', 0, 0).put('tile_block', -1.7, 0).put('tile_block', 1.7, 0).put('float_ring', 3, 3).put('lounge_chair', -13, 12).put('lounge_chair', -11.4, 12).put('plant', 13.6, 13.6).put('plant', -13.6, -13.6).light(0, 0, { range: 34, intensity: 3.4, color: 0xfff8e4 }).light(-3, 0, { range: 30, intensity: 1.8, color: 0xfff8e4 }).light(3, 0, { range: 30, intensity: 1.8, color: 0xfff8e4 }); }, { weight: 1.3, doc: true, features: { water: { depth: 0.9, rect: { x: 0, z: 0, w: 12, d: 12 } } } }),
    room('no_reason', 'Walls for No Reason', [28, 28, 4], 'n4 s-8 e8 w-4', b => { for (const [x, z, l, v] of [[-8, -7, 6, 0], [-2, -9, 5, 1], [5, -6, 7, 0], [9, -1, 6, 1], [2, 0, 5, 0], [-6, 1, 7, 1], [-10, 5, 4, 0], [0, 7, 6, 1], [6, 6, 6, 0], [-5, 10, 5, 0]] as const) if (v) b.part(x, z - l / 2, x, z + l / 2); else b.part(x - l / 2, z, x + l / 2, z); return b.put('tile_block', -11, -11).put('tile_plinth', 11, 11).put('float_ring', 3, 3).put('pool_bin', -12, 12).put('drain', 0, -3).lit(4, 4); }, { weight: 1.4, features: { water: { depth: 0.25 } } }),
    room('terraces', 'Terraces', [22, 26, 7], 'n0 s0 e-8', b => { b.grid('tile_block', [-8, -6.6, -5.2], [-6, -4.6, -3.2]).grid('tile_plinth', [-8.6], [2, 3.8, 5.6]).grid('tile_block', [6, 7.4], [2, 3.4, 4.8]).put('tile_plinth', 9.2, 3.4); return b.put('lounge_chair', 0, -10).put('float_ring', 1.4, 2).put('crate', -8.6, 3.8, 0, { y: 0.85 }).put('suitcase', 9.2, 3.4, 0, { y: 0.85 }).put('plant', 9.6, -11.6).put('pool_ladder', -2.8, 1, 1).lit(2, 3, { range: 13, intensity: 1.3 }).light(0, 1, under); }, { weight: 1.1, features: { water: { depth: 1.6, rect: { x: 0.6, z: 1, w: 7, d: 12 } } } }),
    room('far_corridor', 'The Corridor That Keeps Going', [4.4, 70, 3.4], 'n0 s0', b => b.put('float_ring', 0.8, -22).put('chair', -1.2, 14, 1).put('pool_ladder', 1.7, 0, 3).lit(1, 9, {}, 4), { weight: 1.1, minDepth: 1, features: { water: { depth: 0.3 } } }),
    room('still_orb', 'Light on the Water', [12, 12, 5], 'n0 s3', b => b
      .put('anomaly_orb', 0, 0, 0, anomaly('orb')).grid('tile_column', [-3.6, 3.6], [-3, 2.4]).put('lounge_chair', -5.05, 0, 1).wall('e', 'bench', 0).put('float_ring', 1, 1.6).wall('w', 'pool_bin', 4.6).wall('w', 'porthole', -3).put('drain', 0, 4).put('chair', -1.8, 0, 1).light(0, 0, { kind: 'glow', color: 0x9ff4ff, range: 12 }), { role: 'anomaly', minDepth: 3, features: { water: { depth: 0.35 } } }),
    room('stair_down', 'Stairs Into the Water', [11, 12, 5], 'w-3 e-3', b => b
      .put('stairs_nowhere', 0, 1.4, 2, anomaly('stairs_nowhere')).put('tile_column', -3.6, 2).put('tile_column', 3.6, 2).put('float_ring', 1.6, -1).wall('n', 'lounge_chair', [-2, 0, 2]).wall('s', 'pool_bin', -4.4).wall('n', 'porthole', [-1, 1]).put('drain', 0, -3).wall('s', 'bench', 3.4).lit(2, 1).light(0, 3, { ...under, color: 0x155a70 }), { role: 'anomaly', minDepth: 3, weight: 0.8, features: { water: { depth: 1.2, dark: true, rect: { x: 0, z: 3.4, w: 11, d: 5 } } } }),
    room('dark_pool', 'Pool Without a Floor', [24, 20, 6], 'n-8 s8 e-7', b => b
      .part(-9, -5.4, 7, -5.4, 0.8).grid('tile_column', [-10.6, 10.4], [0]).put('pool_ladder', -8.9, 0, 1).put('pool_ladder', 7.9, 2, 3).put('corpse', 9.8, 5.4).put('corpse', -10.6, 7, 1).put('backpack_abandoned', 10.8, 6.6).put('suitcase', -9.6, 8.6).wall('w', 'pool_bin', -6).put('float_ring', 2, 2).put('float_ring', -4, -1).wall('s', 'bench', [-2, 1]).wall('e', 'locker', [2, 2.6]).wall('s', 'lounge_chair', -5)
      .light(-8, -8, { intensity: 0.5, flicker: 0.4 }).light(9, 8, { intensity: 0.5 }).light(0, 0, { ...under, color: 0x0d3d4e }), { role: 'deep', doc: true, minDepth: 5, features: { water: { depth: 9, dark: true, current: { x: -0.4, z: 0.5 }, rect: { x: -0.6, z: 1, w: 16.4, d: 12 } } } }),
  ],
  loot: {
    locker: loot(BASE.locker, [['component.cloth', 16, 0, 1, 2], ['weapon.pool_hook', 3], ['weapon.net_pole', 2], ['key.level_7', 1.2, 3], ['tool.portable_purifier', 0.8, 3], ['weapon.pool_pole', 3]]),
    crate: loot(BASE.crate, [['water.purification_tabs', 9, 0, 1, 2], ['weapon.chlorine', 7], ['food.canned_beans', 2], ['component.glass', 7], ['blueprint.purifier_unit', 1.5, 2]]),
    poolbin: loot(BASE.poolbin, [['weapon.chlorine', 7], ['weapon.pool_pole', 4], ['weapon.net_pole', 3], ['water.dirty_bottle', 8, 0, 1, 2], ['research.water_sample', 5], ['key.level_7', 0.8, 3]]),
    vending: loot(BASE.vending, [['food.soda', 6], ['water.clean_bottle', 5]]), fridge: loot(BASE.fridge, [['food.anomalous_fruit', 1.5, 3]]),
    kitchen: loot(BASE.kitchen), medkit: loot(BASE.medkit), toolbox: loot(BASE.toolbox, [['weapon.chlorine', 4]]),
    barrel: loot(BASE.barrel, [['weapon.chlorine', 7], ['power.fuel_can', 1]]),
    suitcase: loot(BASE.suitcase, [['component.cloth', 14, 0, 1, 2], ['key.level_11', 1.5, 4]]),
    corpse: loot(BASE.corpse, [['key.level_11', 6, 4], ['key.level_7', 3, 3], ['weapon.null_blade', 0.6, 6], ['tool.portable_purifier', 2]]),
    floor: loot(BASE.floor, [['component.scrap', 1], ['junk.toy', 5], ['research.water_sample', 5]]),
  },
  spawns: [],
  unlock: { key: 'item.key.level_37', docs: 6, hint: 'Divers on Level 7 wrote about a clean white room at the bottom. The desks on Level 0 and the oases on Level 46 know it too.' },
  killEvent: { id: 'kill.level_37', text: 'The water stops moving, and your reflection climbs out first.' },
  radio: 'distorted', megCache: 0, outpost: 0, scarcity: 0.65,
  canonNote: 'Tiled pools and halls that seem to hold no life at all. Deep sections are dark with unpredictable currents, the water carries harmful bacteria, and sound falls away oddly. Reached from flooded parts of Level 7.',
  wikiUrl: wiki(37),
};
