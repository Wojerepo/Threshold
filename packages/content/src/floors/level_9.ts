import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(9);
const OUT = { outdoor: true } as const;
const lamp = { kind: 'street', y: 4.3 } as const;

export const level_9: FloorDef = {
  id: 'floor.level_9', number: 9, name: 'Level 9', subtitle: 'Darkened Suburbs',
  status: 'active',
  summary: 'It is always the middle of the night on this street. The houses are full and unlocked. Keep your electronics off.',
  danger: 5, techEra: '1980s to 1990s domestic',
  palette: {
    wall: 0x3c4a66, wall2: 0x59677f, floor: 0x262c38, ceiling: 0x0b1020, trim: 0x8b94a6, accent: 0xf2c66d,
    light: 0xffd89a, fog: 0x0d1424, fogDensity: 0.09, ambient: 0.12,
    grade: { tint: 0xb9c9ec, sat: 0.75, contrast: 1.15 },
    wallTex: 'siding', floorTex: 'asphalt', ceilTex: 'sky',
  },
  ambience: { hum: 0.1, hvac: 0, drip: 0.05, wind: 0.5, machinery: 0, water: 0, tone: 44, reverb: 0.3, footstep: 'asphalt', oneshots: ['dog', 'tv', 'knock', 'siren', 'phone', 'distant_steps', 'whisper'] },
  quirks: ['signal_hazard'],
  rooms: { min: 24, max: 34 }, runSeconds: 1200, powerCost: 52,
  modules: [
    room('threshold', 'Your Driveway', [18, 14, 5], 'n0 s0 e4 w4', b => b
      .put('house_front', -5, -5.8).put('house_front', 5, -5.8).put('car', -4.4, 0).put('mailbox', 2, 1.4, 2).put('hedge', 3.4, -0.6).put('hedge', 5.5, -0.6).put('fence', -7.6, -2.6).put('street_lamp', 3, 5).put('trash_can', -1.8, -4.2).put('trash_can', -2.4, -4.4).put('bench', 6, 1.2).scatter('papers', 2).light(3, 5, lamp).light(-3, -5, { kind: 'bulb', y: 2.4 }), { role: 'threshold', features: OUT }),
    room('street', 'Maple Street', [30, 18, 6], 'w0 e0 n0 s-9', b => b
      .put('house_front', -9.6, -7.6).put('house_front', 9.6, -7.6).put('house_front', 1, 7.6, 2).put('house_front', 10.4, 7.6, 2).put('car', -6, 2.6, 1).put('car', 6.4, -2.6, 1).grid('street_lamp', [-12, 0, 12], [-4]).put('mailbox', -4, -4.6, 0).put('mailbox', 5.6, 4.8, 2).put('hedge', -3, -7).put('hedge', 3.4, -7).put('trash_can', 12.8, 5).put('fence', -4.4, 7).scatter('papers', 3)
      .light(-12, -4, lamp).light(0, -4, { ...lamp, flicker: 0.7 }).light(12, -4, lamp), { doc: true, weight: 1.6, features: OUT }),
    room('cul_de_sac', 'Cul-de-Sac', [28, 26, 6], 's0 e0', b => b
      .put('house_front', -8, -11.8).put('house_front', 1.4, -11.8).put('house_front', -12.8, 0, 1).put('house_front', -8.4, 11.6, 2).put('street_lamp', 0, 0).put('car', -4.6, -4, 0).put('car', 6, 6, 1).put('hedge', 7.4, -9).put('hedge', 9.6, -9).put('mailbox', -4, -9.4).put('mailbox', -10.6, 4.4, 1).put('fence', 12, -6, 1).put('dead_tree', 9.6, -5).put('dead_tree', -9, 7).put('trash_can', 4.4, -10.8).scatter('papers', 3).light(0, 0, lamp).light(-8, -11, { kind: 'bulb', y: 2.4 }), { weight: 0.9, features: OUT }),
    room('living_room', 'Living Room, Television On', [10, 9, 2.7], 's-3 e-2 n3', b => b
      .put('couch', -1.4, 0.4, 2).put('rug', -1.4, -1.2).wall('n', 'table', -1.4).wall('n', 'tv', -1.4, { y: 0.75 }).put('armchair', -4.2, -1.4, 1).put('armchair', 1.6, -1.6, 3).wall('w', 'bookshelf', [1.4, 2.6]).wall('s', 'dresser', 0.4).wall('s', 'painting', [0.4, 2.4]).wall('s', 'floor_lamp', 4.6).wall('e', 'plant', 0.6).wall('e', 'piano', 2.4).wall('w', 'curtain', -2).wall('n', 'radio_set', 1.2).lit(1, 1, { kind: 'bulb' }).light(-1.4, -3.4, { kind: 'glow', color: 0x9ab8ff, intensity: 0.8, flicker: 0.6, y: 1.1 }), { doc: true, weight: 1.4 }),
    room('kitchen', 'Family Kitchen', [9, 8, 2.7], 'w1.5 n-2', b => b
      .wall('e', 'kitchen_counter', [-2.8, -1.15]).wall('e', 'stove', 0.1).wall('e', 'fridge', 1).wall('n', 'kitchen_counter', [0.4, 2.05]).dining(-0.4, 1).wall('s', 'freezer', 3).wall('s', 'dresser', 0).wall('s', 'trash_can', 1.6).wall('w', 'chair', -1.6).wall('w', 'corkboard', -1.2).wall('s', 'curtain', 1).wall('s', 'phone', 0, { y: 1 }).lit(1, 1, { kind: 'bulb' }).light(3, -2, { kind: 'bulb', intensity: 0.5 }), { weight: 1.3 }),
    room('bedroom', 'Someone\'s Bedroom', [8, 8, 2.7], 's2 w-1.5', b => b
      .bed('n', 0.6).wall('n', 'curtain', 3).wall('e', 'wardrobe', -1.4).wall('e', 'desk', 0.8).put('chair', 2.8, 0.8, 1).wall('w', 'dresser', 1).wall('w', 'tv', 1, { y: 1 }).put('rug', 0.4, 0.4).wall('s', 'bookshelf', -1.6).wall('n', 'painting', -2).put('suitcase', -1.6, -3.4).wall('s', 'floor_lamp', -3.4).lit(1, 1, { kind: 'bulb' }, 1), { weight: 1.3 }),
    room('hallway', 'Upstairs Hallway', [3, 9, 2.7], 'n0 s0 e-2 w2', b => b
      .wall('w', 'painting', [-3, -1.6]).wall('e', 'painting', [0.6, 2]).wall('w', 'nightstand', -0.6).wall('w', 'desk_lamp', -0.6, { y: 0.55 }).put('rug', 0, 0, 1).wall('e', 'chair', 3.6).wall('e', 'plant', 1).put('papers', 0, 2.4).wall('w', 'phone', -0.4, { y: 0.55 }).lit(1, 2, { kind: 'bulb' }, 2), { weight: 1.4, features: { narrow: true } }),
    room('garage', 'Two-Car Garage', [10, 9, 3], 's0 e-3', b => b
      .put('car', -3, -1.2).wall('w', 'shelf', -3.8).wall('n', 'workbench', 0.6).wall('n', 'toolbox', 0.6, { y: 0.95 }).wall('n', 'shelf', 2.6).wall('e', 'freezer', 0).wall('e', 'locker', [1.4, 2]).put('cardboard_boxes', 4.3, 3.8).stack('cardboard_boxes', 3.2, 3.9, 2).put('cable_coil', -1.2, 3.8).wall('e', 'barrel', 2.9).wall('s', 'generator', 1.8).put('trash_can', -4.6, 4.1).lit(2, 1, { kind: 'bulb' }, 2), { weight: 1.1 }),
    room('backyards', 'Connected Backyards', [22, 16, 5], 'n-7 s7 w4', b => b
      .row('fence', -2.4, -6.6, 0, 2.5, 4, 1).row('fence', 4.4, 0.4, 2.5, 0, 3).put('hedge', -9, -3).put('hedge', -7, -3).put('table', -7, 0.4).put('chair', -7, -0.4).put('chair', -7, 1.2, 2).put('dead_tree', 3, -4).put('dead_tree', 8, -5).put('couch', 7, -2.6, 2).put('lounge_chair', 0.4, 5).put('lounge_chair', 1.6, 5).put('trash_can', -10.4, -7).put('house_front', 5.4, -7.4).put('street_lamp', -10, 7).scatter('papers', 2).light(-10, 7, lamp).light(5.4, -6.4, { kind: 'bulb', y: 2.4 }), { features: OUT }),
    room('the_edge', 'Where the Houses Stop', [30, 22, 6], 'n0 w-4', b => b
      .row('fence', -14, 4, 2.5, 0, 12).put('street_lamp', -8, 0).put('street_lamp', 6, 0).put('house_front', -9.4, -9.9).put('house_front', 9.4, -9.9).put('phone_booth', 13, -4, 3).put('car', 3.6, -3.6, 1).put('mailbox', -4.6, -8.8).put('bench', 0, 2.8, 2).scatter('dead_tree', 5).scatter('papers', 3).light(-8, 0, { ...lamp, flicker: 0.5 }).light(6, 0, { ...lamp, intensity: 0.5 }), { doc: true, minDepth: 3, weight: 0.9, features: { ...OUT, boundary: true, fog: 0.5 } }),
    room('corner_shop', 'All-Night Corner Shop', [12, 10, 3], 's3 w0', b => b
      .row('shelf', -2, -2.4, 1.3, 0, 4).row('shelf', -2, -0.2, 1.3, 0, 4).row('shelf', -2, 2, 1.3, 0, 3).put('reception_desk', 4.2, 1.6, 3).wall('n', 'fridge', [-2, -1.2, -0.4, 0.4]).wall('n', 'vending_machine', 4.6).wall('n', 'freezer', [2, 3.3]).wall('s', 'trash_can', 5).wall('w', 'mailbox', -3).put('neon_sign', 0, 4.9, 2).lit(3, 1, {}, 3).light(0, 4.6, { kind: 'glow', color: 0xff5a7a, intensity: 0.6 }), { minDepth: 2, weight: 0.7 }),
    room('meg_cache', 'Marked Garden Shed', [6, 6, 2.6], 's0 e1', b => b
      .put('meg_crate', -2, -1.2, 1).put('meg_crate', -2, 0.2, 1).wall('n', 'meg_table', 0.4).wall('n', 'meg_banner', 0.4).wall('e', 'shelf', -1.4).wall('n', 'medkit_wall', 2.2).put('sleeping_bag', -2.4, 2).put('toolbox', 2.4, 2.6).put('papers', 0, 0.4).wall('n', 'barrel', -1.4).lit(1, 1, { kind: 'bulb', intensity: 0.6 }), { role: 'cache' }),
    room('meg_outpost', 'M.E.G. Safe House', [14, 12, 2.8], 'n-3 s3 w3', b => b
      .part(1, -6, 1, -2.6).put('meg_table', -2, 0).put('meg_table', -0.4, 0).put('chair', -2, 0.8, 2).put('chair', -0.4, 0.8, 2).wall('n', 'meg_banner', [-6, 4]).wall('e', 'meg_crate', [1, 2.4]).wall('n', 'bed', [2.4, 4.4]).wall('e', 'bed', -2.4).wall('w', 'locker', [-2.6, -2, -1.4]).wall('w', 'medkit_wall', 0).wall('s', 'kitchen_counter', [-5.6, -3.95]).wall('s', 'fridge', -2.6).wall('s', 'stove', -1.7).wall('s', 'couch', 0.4).wall('s', 'curtain', 5.6)
      .put('floor_lamp', 6.7, 5.7).lit(2, 2, { kind: 'bulb' }), { role: 'outpost', doc: true }),
    room('wrong_house', 'House With One Wall', [16, 14, 6], 's-4 e0', b => b
      .put('door_nowhere', 0, -1.4, 0, anomaly('asymmetric_door')).put('mailbox', 1.6, 0.4).put('hedge', -2.6, -0.6).put('hedge', 2.9, -0.8).put('couch', -1, -4.4).put('tv', -1, -2.4, 2).put('floor_lamp', 0.6, -4.6).put('rug', -1, -3.4).put('fridge', 3, -4.6).put('bed', -5, -4.4).put('street_lamp', 5, 4).put('dead_tree', -6.6, 1).scatter('papers', 3).light(5, 4, lamp).light(0.6, -4.6, { kind: 'bulb', y: 1.5 }), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('party_house', 'House With the Curtains Drawn', [15, 13, 2.8], 'n0 e3 w-3', b => b
      .part(-3, -6.5, -3, -5).part(-3, -1.4, -3, 3).part(3, -6.5, 3, -2).part(-3, 3, 0.8, 3).put('dresser', -5, 6.1, 2).bed('w', 1.2, 1).put('wardrobe', 6, -6.1).put('bed', 4.4, -5.4).put('couch', 0, 1.8, 2).put('tv', 0, -1, 0).put('corpse', 1.6, -3.4).put('corpse', -4.8, 4.4, 1).put('armchair', 5.8, 5.4, 2).wall('s', 'kitchen_counter', [-1.6, 0.05, 1.7]).wall('s', 'fridge', 3).wall('e', 'curtain', [-2, 0]).put('graffiti', 0, 2.8, 2).put('suitcase', 5.6, 0).wall('w', 'curtain', -5.4)
      .light(0, 0, { kind: 'bulb', intensity: 0.4, flicker: 0.8 }), { role: 'deep', minDepth: 5, features: { dark: true, vents: [{ x: 7.3, z: -4 }] } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['junk.toy', 5], ['key.level_11', 1, 4]]), cabinet: loot(BASE.cabinet, [['blueprint.hydroponics', 1.2, 2], ['blueprint.spray', 1, 3], ['junk.trophy', 6], ['junk.vhs_tape', 8]]),
    locker: loot(BASE.locker, [['weapon.baton', 2], ['weapon.fire_axe', 1.5, 3], ['pack.backpack_hiker', 1.5, 2]]),
    crate: loot(BASE.crate, [['food.canned_soup', 8], ['food.canned_peaches', 7], ['food.rice', 5], ['food.instant_noodles', 7], ['water.clean_bottle', 7]]),
    vending: loot(BASE.vending), fridge: loot(BASE.fridge, [['food.sandwich', 9], ['food.cheese', 8], ['food.apple', 9], ['food.eggs', 8], ['food.raw_meat', 8], ['water.clean_bottle', 5]]),
    kitchen: loot(BASE.kitchen, [['weapon.cleaver', 3, 1], ['food.bread', 5], ['weapon.kitchen_knife', 9]]),
    toolbox: loot(BASE.toolbox, [['weapon.nail_gun', 4, 1], ['ammo.nails', 9, 0, 5, 12]]),
    medkit: loot(BASE.medkit), barrel: loot(BASE.barrel, [['power.fuel_can', 8]]),
    dresser: loot(BASE.dresser, [['weapon.pistol', 0.8, 3], ['ammo.pistol', 2, 2, 2, 6], ['junk.gold_watch', 4], ['key.level_11', 1, 4]]),
    suitcase: loot(BASE.suitcase, [['tool.camera', 2]]), mailbox: loot(BASE.mailbox, [['key.level_11', 1.2, 3], ['key.level_5', 1.5, 3]]),
    car: loot(BASE.car, [['power.fuel_can', 9], ['weapon.pistol', 0.6, 4], ['key.level_11', 0.8, 3]]),
    corpse: loot(BASE.corpse, [['key.level_11', 5, 4], ['weapon.pistol', 2, 3], ['ammo.pistol', 4, 2, 2, 6]]),
    floor: loot(BASE.floor),
    meg: loot(BASE.meg, [['key.level_11', 2.5, 3], ['tech.spray', 6], ['tech.noisemaker', 5], ['blueprint.spray', 2]]),
  },
  spawns: [
    { entity: 'entity.hound', weight: 4, minDepth: 2, max: 3, when: 'always' },
    { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 2, when: 'always' },
    { entity: 'entity.faceling_hostile', weight: 1.5, minDepth: 4, max: 1, when: 'always' },
    { entity: 'entity.duller', weight: 2, minDepth: 3, max: 1, when: 'lowSanity' },
    { entity: 'entity.skin_stealer', weight: 2, minDepth: 3, max: 1, when: 'always' },
    { entity: 'entity.clump', weight: 1.5, minDepth: 3, max: 1, when: 'vents' },
    { entity: 'entity.smiler', weight: 2.5, minDepth: 3, max: 2, when: 'dark' },
    { entity: 'entity.window', weight: 2.5, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.neighborhood_watch', weight: 5, minDepth: 3, max: 1, when: 'boundary' },
    { entity: 'entity.mangled', weight: 1, minDepth: 5, max: 1, when: 'late' },
    { entity: 'entity.observer', weight: 1.5, minDepth: 3, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_9', docs: 17, hint: 'Some of the people cocooned in Level 8 still have house keys on them.' },
  killEvent: { id: 'kill.level_9', text: 'Every porch light on the street comes on at once, and every front door is already open.' },
  radio: 'distorted', megCache: 0.4, outpost: 0.25, scarcity: 0.3,
  canonNote: 'Suburban streets under permanent night with furnished, enterable houses. One of the more dangerous numbered levels, with a wide range of entities. Signals and electronics draw the Neighborhood Watch near its edges.',
  wikiUrl: wiki(9),
};
