import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(7);
const cold = 0xbfd8ea;

export const level_7: FloorDef = {
  id: 'floor.level_7', number: 7, name: 'Level 7', subtitle: 'Thalassophobia',
  status: 'active',
  summary: 'A metal bunker over a freezing ocean with no far shore. One thing lives in the water. Stay off the lower decks.',
  danger: 4, techEra: 'Cold War offshore',
  palette: {
    wall: 0x5c6f7d, wall2: 0x475865, floor: 0x3b4954, ceiling: 0x35424c, trim: 0x8a9aa5, accent: 0xd8682f,
    light: 0xcfe4f2, fog: 0xc3d0d8, fogDensity: 0.055, ambient: 0.28,
    grade: { tint: 0xcfe2f0, sat: 0.65, contrast: 1.08 },
    wallTex: 'metal', floorTex: 'grate', ceilTex: 'metal',
  },
  ambience: { hum: 0.3, hvac: 0.2, drip: 0.5, wind: 0.6, machinery: 0.2, water: 0.9, tone: 38, reverb: 0.65, footstep: 'metal', oneshots: ['splash', 'creak', 'moan', 'pipe', 'siren'] },
  quirks: ['cold', 'drowning'],
  rooms: { min: 18, max: 26 }, runSeconds: 1020, powerCost: 48,
  modules: [
    room('threshold', 'Entry Airlock', [9, 9, 3], 'n0 e0 w1.5', b => b
      .wall('n', 'exit_sign', 0).wall('s', 'locker', [-3.8, -3.2, -2.6]).wall('s', 'bench', 0).wall('s', 'porthole', [0, 2.4]).wall('w', 'porthole', -2.5).put('drain', 0, 0).pipes('s').pipes('n').wall('e', 'crate', -2.6).wall('e', 'barrel', [2, 2.7]).put('float_ring', 3.6, 3.8).wall('n', 'extinguisher', 2).wall('n', 'electrical_panel', -2.6).put('table', -1, 1.4).lit(2, 2, { color: cold }, 4), { role: 'threshold' }),
    room('deck', 'Observation Deck', [32, 26, 5], 'n-8 n8 e-2', b => {
      // the railing is missing where the ladder goes down
      b.row('fence', -14.45, 6.4, 2.4, 0, 6).row('fence', 2.45, 6.4, 2.4, 0, 6).put('pool_ladder', 0, 6.5, 2).put('scaffold', -10, -2).put('crate', 11, -3).stack('crate', 12.2, -3, 2).put('barrel', 13, 0).put('barrel', 13.7, 0.4).put('bench', -4, 4.8, 0).put('bench', 4, 4.8, 0).put('buoy', -9, 9).put('buoy', 8, 10).put('buoy', 13, 8.6).put('float_ring', -5, 5.6)
        .put('street_lamp', -15, 5).put('street_lamp', 15, 5).wall('n', 'porthole', [-3, 0, 3]).put('cable_coil', -12.6, -4).wall('n', 'bulkhead', 13).put('crate', -13.4, -8).light(-15, 5, { kind: 'street', y: 4.4, color: cold }).light(15, 5, { kind: 'street', y: 4.4, color: cold }).light(0, -10, { kind: 'bulb', y: 3 });
    }, { doc: true, weight: 0.9, features: { outdoor: true, fog: 0.5, water: { depth: 6, dark: true, current: { x: 0.3, z: 0.5 }, rect: { x: 0, z: 9.8, w: 32, d: 6.4 } } } }),
    room('crew_corridor', 'Crew Passage', [3, 12, 2.5], 'n0 s0 e-3', b => b
      .pipes('w').pipes('e').wall('w', 'porthole', [-3.5, 0, 3.5]).wall('e', 'extinguisher', 1).wall('e', 'locker', 3).wall('w', 'valve', 5).put('drain', 0, 2).wall('e', 'electrical_panel', 4.6).wall('w', 'suitcase', -1.6).lit(1, 3, { kind: 'bulb', color: cold }, 3), { weight: 1.8, features: { narrow: true } }),
    room('bunk_room', 'Bunk Room', [9, 8, 2.6], 'w0 s2.5', b => b
      .wall('n', 'bed', [-3.4, -1.2, 1, 3.2]).wall('n', 'nightstand', [-2.3, 2.1]).wall('n', 'porthole', [-1.2, 1]).wall('e', 'locker', [0.6, 1.2, 1.8]).wall('s', 'locker', [-3.8, -3.2]).put('table', -0.6, 2.2).put('chair', -0.6, 1.5).put('chair', -0.6, 2.9, 2).put('suitcase', -2.2, 3.4).put('rug', -1, 0.4).lit(2, 1, { kind: 'bulb', color: cold }, 2)),
    room('galley', 'Galley', [9, 8, 2.6], 'n-2.5 e1', b => b
      .wall('s', 'kitchen_counter', [-3.4, -1.75, -0.1]).wall('s', 'stove', 1.2).wall('s', 'fridge', 2.1).wall('s', 'freezer', 3.4).dining(-1.6, -0.2).dining(1.4, -0.2).wall('w', 'shelf', -0.6).wall('n', 'porthole', 1.6).wall('n', 'trash_can', 0).wall('n', 'barrel', 4).wall('w', 'water_cooler', 1.4).lit(2, 1, { kind: 'bulb' })),
    room('moon_pool', 'Moon Pool', [18, 16, 5], 'n-6 s6 w-3', b => b
      .part(-4, -3, 4, -3, 0.9).part(-4, 3, 4, 3, 0.9).put('pool_ladder', -4.1, 0, 1).put('scaffold', 6.6, -3, 1).wall('e', 'locker', [1.2, 1.8, 2.4]).wall('s', 'crate', [-7.6, -6.5]).wall('s', 'workbench', -3.4).wall('s', 'toolbox', -3.4, { y: 0.95 }).wall('n', 'barrel', [1, 1.7]).put('buoy', 0, 0).put('float_ring', 5.2, 2).wall('n', 'shelf', [4, 5.3]).put('cable_coil', -6, 1.4).wall('w', 'porthole', [0, 3]).pipes('n')
      .lit(3, 2, { color: cold }, 4).light(0, 0, { kind: 'pool', y: -1, color: 0x2b7fa8 }), { doc: true, weight: 0.9, minDepth: 2, features: { water: { depth: 5, dark: true, rect: { x: 0, z: 0, w: 8, d: 5.8 } } } }),
    room('flooded_passage', 'Half-Drowned Passage', [5, 15, 3], 'n0 s0', b => b
      .part(-2.5, -2, -0.6, -2).part(0.6, 3, 2.5, 3).pipes('w').pipes('e').wall('w', 'bulkhead', 0).wall('e', 'locker', [-1.4, -0.8]).put('float_ring', 1, 0.6).put('suitcase', -1.4, 4).wall('e', 'porthole', [-5, 5]).wall('w', 'crate', -3.4).wall('w', 'barrel', 5.6).wall('e', 'valve', 1).lit(1, 3, { kind: 'bulb', color: cold }, 2), { weight: 1.2, features: { water: { depth: 0.55, dark: true, current: { x: 0, z: 0.3 } } } }),
    room('pump_room', 'Bilge Pumps', [10, 9, 3], 'w-2 e2', b => b
      .put('machine_block', -1.6, -3.2).put('machine_block', 1.4, -3.2).put('machine_block', -1.6, 3.2).wall('s', 'pipe_vertical', [1, 2]).pipes('n').pipes('s').pipes('s', 1.4).put('valve', 0, -2.2).wall('w', 'generator', 1.4).wall('w', 'toolbox', 3).wall('e', 'electrical_panel', [-2, -3]).wall('s', 'barrel', [3.4, 4.1]).put('drain', 0, 0).put('cable_coil', -4.4, 3.9).lit(2, 1, { kind: 'bulb' }, 2), { features: { water: { depth: 0.12 } } }),
    room('radio_room', 'Radio Room', [7, 6, 2.6], 's0 e-1', b => b
      .deskAt('n', -2.2, false).wall('n', 'desk', -0.6).wall('n', 'radio_set', [-0.8, -2.5], { y: 0.75 }).put('office_chair', -0.6, -1.8, 2).wall('w', 'filing_cabinet', [0, 0.6]).wall('w', 'porthole', -1.4).wall('n', 'corkboard', 1.2).wall('n', 'electrical_panel', 2.6).wall('s', 'couch', -2.2).wall('e', 'water_cooler', 1.8).put('papers', 0.6, 0).wall('s', 'trash_can', 1.6).lit(1, 1, { kind: 'bulb', color: 0xffc98a }), { doc: true, weight: 0.8 }),
    room('ladder_well', 'Ladder Well', [6, 6, 5], 'n-1 s1 w0.5', b => b
      .part(0.8, -0.4, 3, -0.4, 1.1).wall('e', 'pool_ladder', 1.4).wall('e', 'pipe_vertical', [-2.6, 2.7]).wall('n', 'locker', 1.4).wall('n', 'exit_sign', -1).wall('s', 'barrel', -2.5).wall('w', 'extinguisher', 2.4).wall('w', 'porthole', -1.6).put('drain', 0, 0).pipes('w').lit(1, 1, { kind: 'bulb' }, 1), { weight: 1.3 }),
    room('dive_store', 'Dive Store', [8, 9, 2.8], 'n0 w2', b => b
      .along('e', 'locker', -3.8, 0, 0.55).wall('e', 'shelf', [1.2, 2.5]).put('bench', 0.8, 0).put('bench', 0.8, 2).wall('s', 'crate', [-2.6, 0]).wall('s', 'barrel', 1.4).put('float_ring', -3, -3.4).put('float_ring', -2.9, -3.3, 0, { y: 0.2 }).put('buoy', -2.8, -1.4).wall('s', 'medkit_wall', 2.6).put('drain', -1, 1).lit(2, 1, { kind: 'bulb', color: cold }), { minDepth: 1 }),
    room('orb_below', 'Light Under the Hatch', [10, 10, 3.4], 'n-2 e2', b => b
      .put('anomaly_orb', -1.4, 1.4, 0, anomaly('orb')).part(-3, 0, 0, 0, 0.9).put('barrel', 3.6, -3.4).put('crate', -4.2, -2).wall('s', 'porthole', [-2, 1]).wall('w', 'locker', [-3.6, -4.2]).put('float_ring', 1.4, 3.6).put('chair', 1.6, 1.4, 3).put('papers', 1, -0.6).pipes('n').pipes('w').wall('s', 'bench', 3).wall('e', 'valve', -1).light(-1.4, 1.4, { kind: 'glow', color: 0x6fd6ff, range: 9 }), { role: 'anomaly', minDepth: 3, features: { water: { depth: 0.4, dark: true, rect: { x: -1.6, z: 2.4, w: 6, d: 4.4 } } } }),
    room('drowned_hold', 'Drowned Hold', [20, 18, 6], 'n5 e-4 w-6', b => b
      .part(-10, -1, -3, -1, 1).part(3, -1, 10, -1, 1).stack('crate', -8.6, -2.4, 2).put('crate', -7.4, -2.2).put('crate', -1, -7.6).row('shelf', 7, -7.8, 0, 0, 1).wall('n', 'locker', [0.4, 1, 1.6]).put('machine_block', 6, 5).put('car', -5.6, 4.6, 1).put('buoy', 1, 5).put('float_ring', -1, 3).put('suitcase', 0, 1.6).put('corpse', 5.4, -2.4, 1).put('corpse', -4, -2.2).wall('s', 'bulkhead', [-4, 4]).wall('w', 'pipe_vertical', [-8, 4]).pipes('n')
      .lit(2, 1, { kind: 'bulb', intensity: 0.5, color: cold }, 2), { role: 'deep', doc: true, minDepth: 5, features: { fog: 0.3, water: { depth: 2.4, dark: true, current: { x: 0.5, z: 0.2 }, rect: { x: 0, z: 4, w: 20, d: 10 } } } }),
    room('sounding_shaft', 'Sounding Shaft', [12, 12, 8], 's0 w0', b => b
      .part(-2.4, -4.4, 4.4, -4.4, 1).part(4.4, -4.4, 4.4, 2, 1).part(-2.4, -4.4, -2.4, -2.4, 1).put('pool_ladder', 4.2, 0, 3).wall('e', 'locker', [3.6, 4.2, 4.8]).wall('s', 'desk', 3).put('radio_set', 3, 5.4, 2, { y: 0.75 }).put('chair', 3, 4.6).put('corpse', -4.4, 3.4).wall('s', 'crate', -3.4).put('cable_coil', -3.4, 1.6).put('buoy', 1, -1.2).wall('w', 'porthole', [-3, 3]).pipes('w').light(0, 4, { kind: 'bulb', flicker: 0.5 }).light(1, -1, { kind: 'pool', y: -1, color: 0x174a66 }), { role: 'deep', minDepth: 6, weight: 0.8, features: { water: { depth: 8, dark: true, rect: { x: 1, z: -1.4, w: 6.4, d: 5.6 } } } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['key.level_8', 1, 3], ['blueprint.purifier_unit', 1, 3]]),
    cabinet: loot(BASE.cabinet, [['blueprint.purifier_unit', 1.5, 2], ['key.level_37', 0.8, 4], ['junk.vhs_tape', 6], ['research.water_sample', 6]]),
    locker: loot(BASE.locker, [['weapon.net_pole', 2], ['weapon.pool_hook', 2], ['key.level_8', 1.6, 3], ['component.cloth', 12, 0, 1, 2]]),
    crate: loot(BASE.crate, [['food.canned_soup', 6], ['food.mre', 4], ['water.clean_bottle', 8], ['power.fuel_can', 2, 1], ['power.generator_part', 2, 3], ['tool.portable_purifier', 0.8, 4]]),
    fridge: loot(BASE.fridge), kitchen: loot(BASE.kitchen, [['food.canned_soup', 9]]),
    toolbox: loot(BASE.toolbox), medkit: loot(BASE.medkit), barrel: loot(BASE.barrel, [['power.fuel_can', 7]]),
    dresser: loot(BASE.dresser), suitcase: loot(BASE.suitcase, [['key.level_6', 0.8, 3]]),
    car: loot(BASE.car), floor: loot(BASE.floor),
    corpse: loot(BASE.corpse, [['key.level_8', 5, 4], ['key.level_37', 4, 5], ['tool.portable_purifier', 1, 5], ['weapon.pistol', 1.2, 4], ['ammo.pistol', 3, 3, 2, 6]]),
  },
  spawns: [{ entity: 'entity.the_thing_on_level_7', weight: 5, minDepth: 2, max: 1, when: 'water' }],
  unlock: { key: 'item.key.level_7', docs: 12, hint: 'Walk far enough through Level 6 and the ground starts to sound hollow and wet. Others got that far. Check them.' },
  killEvent: { id: 'kill.level_7', text: 'The sea goes flat and silent, and the floor tilts very slightly toward whatever has just taken hold of the bunker.' },
  radio: 'distorted', megCache: 0, outpost: 0, scarcity: 0.5,
  canonNote: 'A furnished metal bunker opening onto an apparently endless, foggy and freezing ocean. A single vast creature, known only as the Thing, is associated with the water. The depths connect to Level 8 and, in places, to Level 37.',
  wikiUrl: wiki(7),
};
