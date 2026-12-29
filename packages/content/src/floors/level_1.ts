import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(1);

export const level_1: FloorDef = {
  id: 'floor.level_1', number: 1, name: 'Level 1', subtitle: 'Habitable Zone',
  status: 'active',
  summary: 'Hot concrete warehouses stacked with crates that come and go. When the lights fail, stop moving and listen.',
  danger: 2, techEra: '1980s to 2000s industrial',
  palette: {
    wall: 0x8c8a84, wall2: 0x77756f, floor: 0x6a6863, ceiling: 0x5e5d59, trim: 0x4a4946, accent: 0xd9a441,
    light: 0xfff0d6, fog: 0x6b665c, fogDensity: 0.028, ambient: 0.35,
    grade: { tint: 0xfff4e4, sat: 0.75, contrast: 1.05 },
    wallTex: 'concrete', floorTex: 'concrete', ceilTex: 'concrete',
  },
  ambience: { hum: 0.6, hvac: 0.5, drip: 0.3, wind: 0.1, machinery: 0.3, water: 0, tone: 55, reverb: 0.7, footstep: 'concrete', oneshots: ['distant_steps', 'pipe', 'knock', 'creak', 'dog'] },
  quirks: ['heat', 'blackouts'],
  rooms: { min: 20, max: 28 }, runSeconds: 1200, powerCost: 25,
  modules: [
    room('threshold', 'Goods-In Bay', [12, 10, 4], 'n0 s-3 e2 w0', b => b
      .palletOf('crate', -3.8, -3.2, 2).put('crate', 4.6, -3.6).put('barrel', 3.4, -4.4).put('barrel', 4.1, -2.4).palletOf('cardboard_boxes', 1.6, 2.6).wall('s', 'shelf', [2, 3.3, 4.6])
      .wall('n', 'exit_sign', 0).wall('n', 'electrical_panel', 2).wall('w', 'locker', [-2.6, -3.2]).put('toolbox', -4.6, 3.6).wall('w', 'extinguisher', 2).pipes('n').lit(3, 2, {}, 5), { role: 'threshold' }),
    room('main_floor', 'Main Warehouse Floor', [22, 20, 6], 'n-6 s6 e-4 w4', b => {
      b.grid('pillar', [-6, 0, 6], [-4.4, 4.4]).put('forklift', 3, -7, 1).palletOf('crate', 5.6, -7, 2);
      for (const x of [-9, -3, 3, 9]) b.row('shelf', x - 0.65, 0, 1.3, 0, 2).row('shelf', x - 0.65, 0.5, 1.3, 0, 2, 2);
      b.stack('crate', -9, -8.4, 3).put('crate', -8, -7.6).put('crate', 8.6, 8.6).stack('cardboard_boxes', 9.8, 7, 2).row('barrel', -9.4, 7.4, 0.75, 0, 3).palletOf('crate', -2.6, 7.4).put('toolbox', 2.2, 8.8)
        .pipes('n').pipes('s').lit(4, 4, { kind: 'sodium' }, 6);
    }, { doc: true, weight: 1.4 }),
    room('parking', 'Fogged Parking Level', [24, 20, 3.2], 'n6 s-6 e5', b => {
      b.grid('pillar', [-7.5, 0, 7.5], [-3, 5]).put('car', -9.6, -6.6).put('car', -4, 7, 2).put('car', 4, -6.9).put('car', 9.6, -1).put('car', 3.4, 6.8, 2, { chance: 0.6 });
      b.wall('w', 'exit_sign', 0).wall('w', 'phone_booth', 3).put('barrel', 10.8, 9).put('trash_can', 0.8, -3).put('drain', -4, 0).put('drain', 4, 1).wall('n', 'electrical_panel', -2).wall('s', 'vent', 2).put('suitcase', -7.6, 7.6).lit(4, 3, { intensity: 0.7 }, 3);
    }, { doc: true, weight: 1.1, minDepth: 2, features: { fog: 0.6 } }),
    room('white_hall', 'Maintenance Hall', [3.4, 14, 2.8], 'n0 s0 w-3', b => b
      .pipes('e').wall('e', 'electrical_panel', [-4, 4]).wall('w', 'extinguisher', 0).wall('w', 'locker', [3.4, 4]).wall('e', 'toolbox', 1).wall('w', 'corkboard', 1.6).put('drain', 0, 2).wall('e', 'valve', -1).wall('w', 'exit_sign', -3)
      .lit(1, 4), { doc: true, weight: 1.3 }),
    room('stair_landing', 'Stairwell Landing', [6, 6, 4.4], 'n-1 s1 e0', b => b
      .part(-3, 0.8, -1, 0.8, 1.1).wall('w', 'pipe_vertical', [-2.6, 2.2]).wall('w', 'extinguisher', -1).wall('n', 'exit_sign', -1).put('cardboard_boxes', -1.95, 2.5).wall('s', 'barrel', 2.6).wall('n', 'graffiti', 1.4).put('papers', 0.6, -0.4).wall('n', 'trash_can', 2.6).lit(1, 1, {}, 1)),
    room('loading_dock', 'Loading Dock', [14, 11, 5], 'n4 s-4 w-2', b => b
      .put('forklift', -4.4, 1.4).stack('crate', 2, 3.8, 2).stack('crate', 3.1, 3.8, 3).put('crate', 4.4, 3.4).palletOf('cardboard_boxes', 0, 0).palletOf('barrel', 5.4, -1).wall('e', 'electrical_panel', 2).wall('n', 'shelf', [-5, -3.7, -2.4])
      .wall('e', 'dumpster', 4.2).put('drain', -1, 3).wall('s', 'toolbox', 0).pipes('w').lit(3, 2, { kind: 'sodium' }, 4)),
    room('crate_maze', 'Crate Stacks', [15, 14, 4.5], 'n-5 s5 e-4', b => {
      for (const [x, z, n] of [[-3, -5.4, 3], [-3, -4.4, 2], [-3, -3.4, 3], [0.6, -2, 2], [1.6, -2, 3], [2.6, -2, 2], [-5.4, 0, 2], [-4.4, 0, 3], [-3.4, 0, 1], [0, 1.8, 3], [0, 2.8, 2], [0, 3.8, 3], [-4, 4.4, 2], [4.6, 1, 2]] as const) b.stack('crate', x, z, n);
      b.put('barrel', 6.8, 3).put('barrel', -6.8, 3.4).wall('w', 'extinguisher', -3).put('mattress', -6, 5.6).put('backpack_abandoned', -4.8, 6).put('toolbox', 3, 6).wall('e', 'vent', 4).lit(3, 3, {}, 4);
    }, { weight: 1.2, features: { vents: [{ x: 7.2, z: 4 }] } }),
    room('boiler_nook', 'Pump Room', [8, 9, 3.4], 'e2 w-2', b => b
      .put('boiler', -2.4, 2.8).put('machine_block', 1.6, -3.2).wall('n', 'pipe_vertical', [-3.6, 3.6]).pipes('n').pipes('s').wall('s', 'workbench', 1.6).wall('s', 'toolbox', 1.6, { y: 0.95 }).wall('e', 'valve', [-1, 0]).put('drain', 0, 0).wall('w', 'barrel', 0).wall('w', 'electrical_panel', -4)
      .put('cable_coil', 3.4, 3.8).lit(2, 1, { kind: 'bulb' }, 2), { features: { steam: true } }),
    room('puddle_hall', 'Hall of Puddles', [9, 13, 3.2], 'n2 s-2 w0', b => b
      .part(1.4, -1.6, 4.5, -1.6).put('drain', -1, 1).put('drain', 1, 4).pipes('e').wall('e', 'barrel', [0.4, 1.1]).put('crate', 3.6, 5.6).wall('w', 'shelf', [3, 4.3]).wall('e', 'pipe_vertical', -4).wall('n', 'graffiti', -2).put('trash_can', -3.8, -5.8).wall('w', 'extinguisher', -2).put('corpse', 3, -0.3, 1, { chance: 0.4 })
      .lit(2, 3, {}, 3), { features: { water: { depth: 0.08 } } }),
    room('break_corner', 'Foreman\'s Office', [7, 7, 2.8], 's-1.5 e0', b => b
      .deskAt('n', -1.6).wall('n', 'filing_cabinet', [0.4, 1]).wall('n', 'whiteboard', 2.4).wall('w', 'locker', [-1, -0.4, 0.2]).wall('w', 'couch', 2.2).put('floor_lamp', -1.9, 3.2).wall('s', 'water_cooler', 0.6).wall('s', 'vending_machine', 2.4).wall('e', 'corkboard', -2).put('trash_can', 0.2, -2.4).put('papers', 1, 0.6).lit(1, 2)),
    room('meg_cache', 'Marked Crate Store', [7, 8, 3], 'n1.5 w2', b => b
      .put('meg_crate', 0.6, 2.4).put('meg_crate', 1.9, 2.4).put('meg_crate', 2.9, 0.8, 1).wall('s', 'meg_banner', 1).wall('w', 'shelf', [-1.4, -2.7]).put('meg_table', -0.4, -1.4, 1).put('radio_set', -0.4, -1.8, 1, { y: 0.75 }).wall('e', 'medkit_wall', -1).put('toolbox', 2.8, -1.8).wall('s', 'crate', -2.8).put('papers', 1.2, 0.4).lit(1, 2), { role: 'cache' }),
    room('meg_outpost', 'Outpost Alcove', [15, 13, 4], 'n-4 s4 e-2', b => b
      .stack('crate', -1.6, -4, 2).stack('crate', -0.6, -4, 1).put('fence', 1.6, -3.9).put('fence', 4, -3.9).put('meg_table', -1, 0).put('meg_table', 0.6, 0).put('radio_set', 0.8, 0, 0, { y: 0.75 }).put('chair', -1, 0.8, 2).put('chair', 0.6, 0.8, 2)
      .put('meg_crate', -6.8, 1, 1).put('meg_crate', -6.8, 2.4, 1).row('sleeping_bag', -6, 5.3, 1.1, 0, 4).wall('w', 'meg_banner', -2).wall('e', 'locker', [1.4, 2, 2.6]).wall('e', 'medkit_wall', 0).put('generator', 6.4, 5.6, 2).put('campfire', 0, 3.4).wall('s', 'bench', 0.6).wall('w', 'workbench', -4.4)
      .lit(3, 2), { role: 'outpost', doc: true }),
    room('painted_wall', 'The Painted Wall', [9, 8, 3.2], 'w0 s2.5', b => b
      .put('stairs_nowhere', 2.4, -1.6, 0, anomaly('stairs_nowhere')).wall('n', 'painting', [-3, -1.6, -0.2]).wall('n', 'graffiti', -2.4, { y: 0.3 }).wall('e', 'painting', 2.6).put('barrel', -3.9, 2.6).put('crate', -3.8, 3.4).put('chair', -1.8, -1.6, 2).put('papers', -0.4, 1.2).put('mattress', 0, 2.8).wall('s', 'trash_can', -1.6).lit(2, 1, {}, 2), { role: 'anomaly', minDepth: 3 }),
    room('blackout_floor', 'Dead Sector', [20, 18, 5], 'n0 s-6 e5 w-4', b => {
      b.grid('pillar', [-5, 5], [-4, 4]).put('forklift', 0, 1.4, 1).stack('crate', -8.4, 7, 2).stack('crate', 8.6, -7, 3).put('crate', 7.4, -7.6).row('shelf', -2, 6, 1.3, 0, 4).row('shelf', -9, 2, 1.3, 0, 3).put('car', 7, 0).put('corpse', 2.4, -2.4, 1).put('corpse', -3, 4.2);
      b.wall('w', 'electrical_panel', 5).put('barrel', 1.8, -6).put('barrel', 2.5, -6.2).put('toolbox', -1, 3).light(-7, -6, { intensity: 0.35, flicker: 0.95, kind: 'sodium' });
    }, { role: 'deep', minDepth: 5, features: { dark: true, fog: 0.3, vents: [{ x: -9.6, z: 6 }, { x: 9.6, z: -4 }] } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['key.level_2', 1.2, 3], ['blueprint.nail_gun_ammo', 1, 1]]),
    cabinet: loot(BASE.cabinet, [['key.level_0', 1.2, 3], ['blueprint.portable_stove', 1, 2]]),
    locker: loot(BASE.locker, [['weapon.baton', 1, 2], ['weapon.nail_gun', 1.5, 2], ['ammo.nails', 5, 0, 5, 12]]),
    crate: loot(BASE.crate, [['food.canned_beans', 12, 0, 1, 2], ['food.canned_soup', 8], ['food.canned_peaches', 6], ['water.almond', 6], ['ammo.nails', 4, 0, 5, 12], ['weapon.box_cutter', 3], ['tool.repair_kit', 2], ['power.generator_part', 1.5, 3], ['weapon.pistol', 0.3, 5], ['ammo.pistol', 0.8, 3, 2, 5], ['key.level_2', 0.7, 4]]),
    vending: loot(BASE.vending), toolbox: loot(BASE.toolbox, [['weapon.nail_gun', 3, 2], ['ammo.nails', 9, 0, 5, 12]]),
    medkit: loot(BASE.medkit), barrel: loot(BASE.barrel, [['power.fuel_can', 6]]),
    suitcase: loot(BASE.suitcase, [['water.almond', 3]]),
    car: loot(BASE.car, [['key.level_0', 0.8, 3], ['power.fuel_can', 8]]),
    corpse: loot(BASE.corpse, [['key.level_2', 4, 4], ['weapon.baton', 2]]),
    floor: loot(BASE.floor),
    meg: loot(BASE.meg, [['food.canned_soup', 6], ['key.level_3', 1.2, 4], ['key.level_2', 2, 2]]),
  },
  spawns: [
    { entity: 'entity.faceling', weight: 4, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.false_puddle', weight: 3, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.hound', weight: 3, minDepth: 3, max: 2, when: 'dark' },
    { entity: 'entity.clump', weight: 2, minDepth: 3, max: 1, when: 'vents' },
    { entity: 'entity.duller', weight: 2, minDepth: 3, max: 1, when: 'lowSanity' },
    { entity: 'entity.deathmoth_male', weight: 2, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.deathmoth_female', weight: 0.5, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_1', docs: 2, hint: 'Level 0 has a stairwell that only some people find. Level 4 lockers sometimes hold what it opens with.' },
  killEvent: { id: 'kill.level_1', text: 'The lights go out one row at a time toward you, unhurried, like someone closing up for the night.' },
  radio: 'clear', megCache: 0.5, outpost: 0.3, scarcity: 0.35,
  canonNote: 'A hot warehouse-like space with branching maintenance halls and foggy parking areas. Crates of supplies appear without explanation, blackouts bring entities out, and organised groups live here. False Puddles are native to it.',
  wikiUrl: wiki(1),
};
