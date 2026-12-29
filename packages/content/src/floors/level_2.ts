import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(2);

export const level_2: FloorDef = {
  id: 'floor.level_2', number: 2, name: 'Level 2', subtitle: 'Pipe Dreams',
  status: 'active',
  summary: 'Scalding service tunnels that never rearrange. Learn the route, drink nothing from the pipes, mind the vents.',
  danger: 3, techEra: 'Mid-century utility plant',
  palette: {
    wall: 0x6e4a32, wall2: 0x59392a, floor: 0x4a3a30, ceiling: 0x3c2e27, trim: 0x8a4f26, accent: 0xff9a3c,
    light: 0xffa94d, fog: 0x5a3a24, fogDensity: 0.075, ambient: 0.2,
    grade: { tint: 0xffd2a0, sat: 0.9, contrast: 1.12 },
    wallTex: 'metal', floorTex: 'concrete', ceilTex: 'metal',
  },
  ambience: { hum: 0.3, hvac: 0.4, drip: 0.6, wind: 0.1, machinery: 0.7, water: 0.1, tone: 48, reverb: 0.6, footstep: 'concrete', oneshots: ['pipe', 'knock', 'moan', 'creak'] },
  quirks: ['heat', 'no_live_shift', 'contaminated_water'],
  rooms: { min: 22, max: 30 }, runSeconds: 1140, powerCost: 30,
  modules: [
    room('threshold', 'Service Junction', [9, 9, 3], 'n0 s0 e0', b => b
      .pipes('w').pipes('w', 1.8).pipes('e').wall('w', 'pipe_vertical', [-3.8, 3.8]).wall('w', 'valve', [-1, 0, 1]).wall('w', 'barrel', [2.2, 2.9]).put('crate', 3.6, 3.6).wall('n', 'electrical_panel', 2.6).wall('n', 'toolbox', -2.6).put('drain', 0, 0).wall('e', 'locker', [-3.2, -3.8]).wall('n', 'exit_sign', 0)
      .lit(2, 2, { kind: 'sodium' }, 4), { role: 'threshold' }),
    room('pipe_tunnel', 'Pipe Tunnel', [3, 14, 2.6], 'n0 s0', b => b
      .pipes('w').pipes('w', 1.3).pipes('e').pipes('e', 1.6).wall('w', 'valve', [-3, 2.4]).wall('e', 'pipe_vertical', [-5, 5]).put('drain', 0, 3).wall('w', 'vent', 5).lit(1, 3, { kind: 'bulb' }, 3), { weight: 1.8, features: { narrow: true, vents: [{ x: -1.3, z: 5 }] } }),
    room('elbow', 'Tunnel Elbow', [7, 7, 2.6], 'w-2 s2', b => b
      .part(0, 0, 0, 3.5).part(-3.5, 0, 0, 0).pipes('n').pipes('e').pipes('e', 1.2).wall('n', 'pipe_vertical', [-3, 3]).wall('e', 'barrel', -1.4).wall('n', 'valve', 0.8).put('drain', 1.7, 0.5).wall('e', 'electrical_panel', 1).put('trash_can', 0.4, 3).light(-1.5, -1.8, { kind: 'bulb' }).light(1.8, 1.6, { kind: 'bulb', flicker: 0.5 }), { weight: 1.4, features: { narrow: true } }),
    room('cross', 'Four-Way Manifold', [10, 10, 3], 'n0 s0 e0 w0', b => b
      .grid('machine_block', [-3, 3], [-3.2, 3.2]).pipes('n', 2.4).pipes('s', 2.4).put('drain', 0, 0).put('valve', -1.7, -3.2, 1).put('valve', 1.7, 3.2, 3).put('pipe_vertical', -4.6, 1.5).put('pipe_vertical', 4.6, -1.5).put('toolbox', 1.6, 1.2).lit(1, 1, { kind: 'sodium' }).light(-3, 0, { kind: 'bulb' }).light(3, 0, { kind: 'bulb' }), { weight: 1.1 }),
    room('boiler_hall', 'Boiler Hall', [18, 14, 5], 'n-5 s5 e-3', b => b
      .grid('boiler', [-6, -2, 2, 6], [0.6]).wall('n', 'pipe_vertical', [-8, 0, 3, 8]).pipes('n').pipes('n', 3).pipes('s').grid('valve', [-6, -2, 2, 6], [1.8], 0).wall('s', 'workbench', [-6, -3]).wall('s', 'toolbox', -6, { y: 0.95 }).wall('w', 'barrel', [3, 3.7, 4.4]).wall('e', 'crate', [3, 4.1])
      .wall('n', 'electrical_panel', 5).put('drain', 0, 3).put('drain', 0, -3).lit(4, 2, { kind: 'sodium' }, 5), { doc: true, features: { steam: true, vents: [{ x: 8.6, z: 1 }] } }),
    room('valve_room', 'Valve Gallery', [11, 6, 3], 'w0 e0 s-3', b => b
      .pipes('n').pipes('n', 1.6).pipes('n', 0.5).along('n', 'valve', -4.5, 4.5, 1.5).wall('n', 'pipe_vertical', [-5.1, 5.1]).part(1, 1.4, 1, 3).wall('s', 'desk', 3).put('chair', 3, 1.8).wall('s', 'locker', [4.4, 5]).wall('s', 'corkboard', 3).wall('s', 'barrel', 0).lit(3, 1, { kind: 'bulb' }, 3), { doc: true }),
    room('laundry', 'Laundry That Never Finished', [9, 8, 2.8], 'n-2.5 e2', b => b
      .wall('w', 'machine_block', [-0.6, 2]).wall('s', 'table', 0.6).wall('s', 'shelf', [2.4, 3.7]).put('suitcase', 1, 1).pipes('n').put('drain', 0, 0.4).wall('n', 'chair', [1, 1.6]).wall('e', 'locker', [-1.4, -2]).wall('n', 'fridge', 3.4, { noHaul: true }).wall('s', 'trash_can', -1).lit(2, 2, { kind: 'bulb' }, 3), { weight: 0.8 }),
    room('storage_cage', 'Caged Stores', [10, 9, 3], 's0 w-2.5', b => b
      .part(-1, -4.5, -1, -1.4).part(1.2, 0, 5, 0).row('shelf', 0.2, -4.2, 1.3, 0, 4).row('crate', 2, 1.4, 1.1, 0, 3).wall('e', 'barrel', [2.8, 3.5]).wall('w', 'shelf', [1.4, 2.7]).wall('n', 'cardboard_boxes', [-4, -2.8]).put('pallet', 2, -1.8).put('toolbox', 3.8, -1).put('cable_coil', 4.4, -2).pipes('e').lit(2, 2, { kind: 'bulb' }, 4)),
    room('sump', 'Sump Chamber', [12, 11, 4], 'n3 s-3 w0', b => b
      .part(1.2, -1.6, 6, -1.6, 1).part(1.2, -1.6, 1.2, 2.4, 1).put('pipe_vertical', 3, 0).put('pipe_vertical', 4.4, 0).put('machine_block', 4, 3.8).pipes('e').pipes('s').wall('e', 'valve', [0, 1]).put('drain', 3.6, 1.4).wall('w', 'barrel', [-3.4, -4.1]).put('crate', -5.2, 3.8).wall('n', 'pipe_vertical', -2).put('corpse', 0, 2.6, 1, { chance: 0.5 })
      .lit(2, 2, { kind: 'sodium' }, 3), { features: { water: { depth: 0.35, dark: true, rect: { x: 3.6, z: 1, w: 4.6, d: 5 } } } }),
    room('crawl', 'Low Conduit', [3, 8, 2.2], 'n0 s0 e-1.5', b => b
      .pipes('w', 1.5).wall('w', 'pipe_vertical', -3.6).wall('w', 'cable_coil', 1.5).wall('e', 'vent', 1).wall('e', 'electrical_panel', 2.4).put('drain', 0, 0).put('papers', 0.2, 2.2).wall('w', 'toolbox', -1).light(0, 0, { kind: 'bulb', flicker: 0.7 }), { weight: 1.2, features: { narrow: true, vents: [{ x: 1.4, z: 1 }] } }),
    room('meg_cache', 'Sealed Dry Store', [6, 7, 2.6], 'e0 s-1', b => b
      .put('meg_crate', -2.2, -1, 1).put('meg_crate', -2.2, 0.4, 1).wall('n', 'meg_banner', 0).wall('n', 'meg_table', 0).wall('n', 'shelf', -2.2).wall('e', 'medkit_wall', -2).put('backpack_abandoned', 1.6, 2.8).put('sleeping_bag', 2.2, 2.2).pipes('w').put('papers', 0, 0.6).lit(1, 1, { kind: 'bulb' }), { role: 'cache' }),
    room('returning_hall', 'The Same Forty Paces', [4, 16, 2.6], 'n0 s0', b => {
      for (const z of [-5, 0, 5]) b.wall('w', 'barrel', z).wall('e', 'valve', z).wall('w', 'pipe_vertical', z + 1.6).wall('e', 'electrical_panel', z - 1.4);
      b.pipes('w').pipes('e').put('door_nowhere', -1.85, -2, 1, anomaly('looping_hall')).put('papers', 0.4, 0).lit(1, 3, { kind: 'bulb' });
    }, { role: 'anomaly', doc: true, minDepth: 3 }),
    room('furnace', 'Furnace at the Bottom', [16, 15, 6], 'n0 w4 e-4', b => b
      .put('boiler', -1, 4.4).put('boiler', 1.4, 4.4).put('machine_block', -5.6, -4.8).put('machine_block', 5.4, 2.6, 1).pipes('s').pipes('s', 3).pipes('s', 1).wall('s', 'pipe_vertical', [-4, 5]).put('barrel', -4, 1).put('barrel', -4.7, 1.3).put('crate', 6.8, 6.4).put('crate', 5.4, 6.6).put('corpse', 2.6, 1.6).put('toolbox', 1.4, 0.6)
      .wall('n', 'locker', [3, 3.6, 4.2]).put('drain', 0, 0).wall('w', 'workbench', -1).light(0, 3, { kind: 'glow', color: 0xff6a1f, intensity: 1.6, range: 12 }).light(-5, -4, { kind: 'bulb', flicker: 0.4 }), { role: 'deep', minDepth: 5, features: { steam: true, fog: 0.3, vents: [{ x: 7.8, z: 0.5 }, { x: -7.8, z: 6 }] } }),
    room('pressure_lock', 'Low-Pressure Gallery', [6, 17, 3], 'n1.5 s-1.5', b => b
      .part(-3, -3, 0.6, -3).part(-0.6, 3, 3, 3).pipes('e').pipes('w').wall('w', 'pipe_vertical', [-7, 1]).wall('e', 'boiler', -0.6).wall('w', 'shelf', -4.6).wall('w', 'crate', -1.6).wall('e', 'locker', [4, 4.6]).put('drain', 0, 0).wall('w', 'vent', 5).put('corpse', 1.6, 6.4).wall('e', 'valve', -5).lit(1, 3, { kind: 'bulb', intensity: 0.6 }, 2), { role: 'deep', minDepth: 6, features: { vents: [{ x: -2.8, z: 5 }] } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['key.level_3', 1, 3]]),
    locker: loot(BASE.locker, [['weapon.pipe_wrench', 4], ['key.level_3', 1.6, 3], ['blueprint.fire_salt', 1, 3]]),
    crate: loot(BASE.crate, [['component.scrap', 16, 0, 2, 4], ['water.clean_bottle', 2], ['water.almond', 2], ['power.generator_part', 2, 3], ['key.level_1', 0.8, 3]]),
    fridge: loot(BASE.fridge, [['food.spoiled_mush', 20], ['water.dirty_bottle', 9]]),
    toolbox: loot(BASE.toolbox, [['weapon.pipe_wrench', 13], ['weapon.welding_torch', 2, 3], ['power.generator_part', 2.5, 2]]),
    medkit: loot(BASE.medkit), suitcase: loot(BASE.suitcase, [['water.purification_tabs', 5]]),
    barrel: loot(BASE.barrel, [['water.dirty_bottle', 12, 0, 1, 2], ['power.fuel_can', 7], ['weapon.chain', 4], ['tech.greek_fire', 0.8, 4]]),
    corpse: loot(BASE.corpse, [['key.level_3', 5, 4], ['weapon.glitched_pipe', 0.5, 6], ['tech.fire_salt', 2]]),
    floor: loot(BASE.floor, [['component.scrap', 12]]),
    meg: loot(BASE.meg, [['water.purification_tabs', 8, 0, 1, 2], ['key.level_3', 2, 3], ['key.level_5', 1.5, 3]]),
  },
  spawns: [
    { entity: 'entity.clump', weight: 5, minDepth: 2, max: 2, when: 'vents' },
    { entity: 'entity.smiler', weight: 2, minDepth: 3, max: 1, when: 'dark' },
    { entity: 'entity.hound', weight: 2, minDepth: 4, max: 1, when: 'always' },
    { entity: 'entity.deathmoth_male', weight: 1.5, minDepth: 3, max: 1, when: 'always' },
    { entity: 'entity.duller', weight: 1, minDepth: 4, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_2', docs: 4, hint: 'Follow Level 1 until the concrete starts to rust. Its foremen kept spare tunnel keys in their desks.' },
  killEvent: { id: 'kill.level_2', text: 'Every valve in the tunnel turns a quarter to the left, and something that has been held back for a long time is let through.' },
  radio: 'distorted', megCache: 0.4, outpost: 0, scarcity: 0.5,
  canonNote: 'Long, dim, very hot maintenance tunnels lined with rusting pipework, some of it carrying water nobody should drink. Things that prefer confined spaces use the vents.',
  wikiUrl: wiki(2),
};
