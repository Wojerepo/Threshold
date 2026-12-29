import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(6);
const OUT = { outdoor: true, dark: true } as const;

export const level_6: FloorDef = {
  id: 'floor.level_6', number: 6, name: 'Level 6', subtitle: 'Lights Out',
  status: 'active',
  summary: 'No light works here. No battery works here. Nothing has ever been seen, which is not the same as nothing.',
  danger: 4, techEra: 'None',
  palette: {
    wall: 0x14181e, wall2: 0x0f1216, floor: 0x1d232b, ceiling: 0x07090c, trim: 0x1b2028, accent: 0x4d6680,
    light: 0x5f7894, fog: 0x05070a, fogDensity: 0.13, ambient: 0.04,
    grade: { tint: 0xb4c6dc, sat: 0.4, contrast: 1.2 },
    wallTex: 'metal', floorTex: 'snow', ceilTex: 'sky',
  },
  ambience: { hum: 0, hvac: 0, drip: 0.1, wind: 0.8, machinery: 0.05, water: 0.15, tone: 32, reverb: 0.55, footstep: 'snow', oneshots: ['whisper', 'moan', 'distant_steps', 'creak'] },
  quirks: ['lights_out', 'electronics_dead', 'sanity_drain', 'hallucinations', 'cold'],
  rooms: { min: 18, max: 24 }, runSeconds: 900, powerCost: 45,
  modules: [
    room('threshold', 'Last Lit Clearing', [16, 14, 5], 'n0 s3 e-2 w2', b => b
      .put('campfire', 0, -1.6).put('sleeping_bag', -2.4, -2.4, 1).put('backpack_abandoned', -3.6, -3.4).put('rock', 4.8, 3.2).put('rock', -5.6, -2.6, 1).put('dead_tree', 2.6, 3.4).scatter('dead_tree', 7).scatter('snow_drift', 4), { role: 'threshold', features: OUT }),
    room('dead_forest', 'Dead Forest', [28, 26, 6], 'n-8 s8 e0 w5', b => b
      .put('boulder', 0, 0).scatter('dead_tree', 34).scatter('rock', 6).scatter('snow_drift', 9), { doc: true, weight: 1.6, features: OUT }),
    room('tundra', 'Open Tundra', [32, 30, 6], 'n8 s-8 e-6', b => b
      .put('street_lamp', 2, 1, 0).put('boulder', -9, -6).put('boulder', 11, 7).scatter('rock', 9).scatter('dead_tree', 5).scatter('snow_drift', 14), { doc: true, weight: 1.3, features: { ...OUT, fog: 0.3 } }),
    room('tree_line', 'Path Between Trunks', [7, 20, 6], 'n0 s0', b => b
      .row('dead_tree', -2.8, -8, 0, 2.3, 8).row('dead_tree', 2.8, -8.4, 0, 2.1, 9).put('snow_drift', 0, 4).put('rock', -1.6, -1).put('mailbox', 1.6, 2, 3), { weight: 1.5, features: OUT }),
    room('metal_hall', 'Unlit Metal Hall', [4, 18, 3], 'n0 s0 w-3', b => b
      .pipes('e').pipes('e', 1.2).pipes('w').wall('e', 'pipe_vertical', [-7, 0, 7]).wall('w', 'valve', [2, 5]).wall('w', 'bulkhead', 6).put('drain', 0, 0).wall('w', 'electrical_panel', 0).wall('e', 'chair', 3).put('papers', 0.2, 5), { doc: true, weight: 1.5, features: { dark: true, narrow: true } }),
    room('brick_room', 'Brick-Floored Chamber', [11, 10, 3.2], 'n-3 s3 e0', b => b
      .part(-1, -1.4, -1, 2.6).pipes('w').pipes('n').wall('w', 'pipe_vertical', [-2, 2]).put('boiler', -3.6, 3).wall('e', 'barrel', [-3, -3.7]).put('crate', 1.6, -3.6).wall('s', 'locker', [-1.6, -1]).put('chair', 1, 1, 3).wall('n', 'electrical_panel', 2.4).put('drain', 2.4, 1), { features: { dark: true } }),
    room('frozen_creek', 'Creek You Can Only Hear', [20, 16, 5], 'n-5 s5 w3', b => b
      .put('fence', 4.8, -2.6).put('fence', -4.8, 2.4).put('boulder', -7, -4.4).scatter('rock', 7).scatter('dead_tree', 8).scatter('snow_drift', 4), { features: { ...OUT, water: { depth: 0.3, dark: true, current: { x: 0.4, z: 0 }, rect: { x: 0, z: 0, w: 20, d: 3 } } } }),
    room('dead_cars', 'Road With No Edges', [12, 24, 5], 'n0 s0 e6', b => b
      .put('car', -2.6, -5).put('car', 2.6, 1, 2).put('street_lamp', -5, 2).put('street_lamp', 5, -7).put('mailbox', -5, 6, 1).put('bench', -5, 9, 1).scatter('snow_drift', 6).scatter('dead_tree', 4), { weight: 0.8, minDepth: 2, features: OUT }),
    room('hollow', 'Root Hollow', [9, 9, 4], 's0 e-2', b => b
      .put('boulder', -3, -3).put('boulder', 2.6, 3.2, 1).put('dead_tree', 0, 0).put('dead_tree', -3.2, 1.8).put('sleeping_bag', -1.4, -1, 0).put('backpack_abandoned', 0.4, -3.6).put('campfire', 1.6, -1.6).scatter('rock', 2).scatter('snow_drift', 2), { features: OUT }),
    room('sane_shelter', 'Shelter With the Door Tied Shut', [8, 7, 2.8], 'n2 w1', b => b
      .wall('s', 'bed', [-1.4, 0.4]).wall('s', 'shelf', 2.6).wall('e', 'table', 0.4, {}).wall('e', 'crate', 1.8).wall('n', 'crate', -3).wall('n', 'graffiti', -0.8).put('chair', 2, 0.4, 1).wall('w', 'barrel', -1.4).put('sleeping_bag', -3.2, 2.4).put('papers', 0, 0).wall('n', 'locker', 0.6).put('mattress', 0.4, -1.6, 1), { minDepth: 2, weight: 0.7, features: { dark: true } }),
    room('lamp_that_lies', 'The Unlit Lamp', [14, 14, 6], 'n0 s-4 e3', b => b
      .put('street_lamp', 0, 0, 0, anomaly('dead_light')).put('bench', 0, 2.4, 2).put('chair', -2, 0, 1).put('chair', 2, 0, 3).scatter('dead_tree', 8).scatter('snow_drift', 4).scatter('papers', 3), { role: 'anomaly', minDepth: 2, features: OUT }),
    room('stair_in_snow', 'Staircase in the Snow', [15, 13, 6], 'w0 e-3', b => b
      .put('stairs_nowhere', 0, 0.6, 0, anomaly('stairs_nowhere')).put('corpse', 1.8, 2.8).put('rock', -4, -4).scatter('dead_tree', 7).scatter('snow_drift', 5).scatter('rock', 2), { role: 'anomaly', minDepth: 4, features: OUT }),
    room('black_door', 'What Someone Carried This Far', [13, 12, 4], 'n4 s-4', b => b
      .part(-2, -3, 2, -3).part(-2, -3, -2, 1).put('corpse', 0, -1.6).put('corpse', 3.6, 1.6, 1).put('backpack_abandoned', 1, -2.4).put('crate', -1.2, -0.4).put('locker', 1.4, -2.6).put('suitcase', 0.4, 0.4).put('door_nowhere', 5.4, 3, 3).pipes('w').wall('w', 'pipe_vertical', [-4, 4]).put('barrel', -5.8, 1).put('crate', 5.8, -3).put('drain', 2, 3).put('chair', 3.6, 0, 2), { role: 'deep', doc: true, minDepth: 5, features: { dark: true, fog: 0.3 } }),
    room('antler_field', 'Field of Standing Trunks', [30, 28, 6], 'n0 e8 w-8', b => {
      for (let r = 5; r <= 11; r += 3) for (let a = 0; a < r; a++) b.row('dead_tree', Math.cos(a / r * 6.283) * r, Math.sin(a / r * 6.283) * r, 0, 0, 1);
      b.put('meg_crate', 0, 0, 0).put('corpse', 1.6, 0.6).put('corpse', -1.4, 1.4, 1).put('campfire', 0, -1.8).scatter('snow_drift', 8).scatter('rock', 5);
    }, { role: 'deep', minDepth: 6, features: { ...OUT, fog: 0.4 } }),
  ],
  loot: {
    crate: loot([['component.scrap', 10, 0, 1, 2], ['junk.empty_bottle', 8], ['component.cloth', 6], ['food.canned_beans', 1.5], ['tech.fire_salt', 1.5, 3], ['tech.greek_fire', 1, 3]]),
    locker: loot([['component.cloth', 10], ['junk.wallet', 6], ['weapon.fire_axe', 2, 2], ['weapon.kalthoff', 0.8, 5], ['ammo.kalthoff', 1.6, 4, 1, 3], ['key.level_7', 2, 3]]),
    barrel: loot([['junk.empty_bottle', 10], ['component.scrap', 8], ['weapon.chain', 3], ['power.fuel_can', 1.5, 3]]),
    car: loot([['junk.old_newspaper', 9], ['component.scrap', 8], ['junk.wallet', 5], ['tool.crowbar', 3], ['key.level_7', 1, 3]]),
    suitcase: loot(BASE.suitcase, [['food.candy_bar', 2], ['tool.camera', 0], ['tool.film', 1], ['medical.sedatives', 4], ['key.level_7', 1.5, 3], ['key.level_8', 1, 4]]),
    corpse: loot(BASE.corpse, [['medical.sedatives', 6], ['key.level_7', 6, 3], ['key.level_8', 5, 4], ['weapon.kalthoff', 1, 5], ['ammo.kalthoff', 2, 4, 1, 3], ['weapon.null_blade', 0.6, 6]]),
    mailbox: loot(BASE.mailbox, [['key.level_7', 1, 3]]),
    floor: loot(BASE.floor),
    // the one crate out here is worth the walk
    meg: loot(BASE.meg, [['power.fuel_cell', 6], ['weapon.kalthoff', 3], ['ammo.kalthoff', 5, 0, 2, 4], ['weapon.null_blade', 2], ['pack.backpack_meg', 3], ['key.level_7', 4], ['key.level_8', 4]]),
  },
  spawns: [],
  unlock: { key: 'item.key.level_6', docs: 9, hint: 'Behind one of the Level 5 boilers the heat stops. Search the boiler-room tools and the wing they closed.' },
  killEvent: { id: 'kill.level_6', text: 'You notice that the dark in front of you is breathing in time with the dark behind you, and that you are not breathing at all.' },
  radio: 'blocked', megCache: 0, outpost: 0, scarcity: 0.95,
  canonNote: 'Total darkness in which no light source has been known to work; people report hallucinations and rapid loss of sanity, and nothing hostile has been confirmed. The wiki page describes metal walls, brick floors and hot pipes. The tundra and dead forest are THRESHOLD\'s design direction, joined to those halls.',
  wikiUrl: wiki(6),
};
