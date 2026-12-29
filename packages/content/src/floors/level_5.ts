import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(5);

export const level_5: FloorDef = {
  id: 'floor.level_5', number: 5, name: 'Level 5', subtitle: 'Terror Hotel',
  status: 'active',
  summary: 'A grand hotel with every bed made and nobody in it. Take the furniture. Leave the food.',
  danger: 2, techEra: '1910s to 1940s luxury',
  palette: {
    wall: 0x7a2f33, wall2: 0xb08a4a, floor: 0x5c1f27, ceiling: 0xcdb98c, trim: 0x3d2418, accent: 0xd6a84f,
    light: 0xffd591, fog: 0x4a2a20, fogDensity: 0.035, ambient: 0.3,
    grade: { tint: 0xffe2b4, sat: 1, contrast: 1.05 },
    wallTex: 'hotel', floorTex: 'hotelcarpet', ceilTex: 'plaster',
  },
  ambience: { hum: 0.15, hvac: 0.2, drip: 0.1, wind: 0.15, machinery: 0.15, water: 0, tone: 73, reverb: 0.4, footstep: 'carpet', oneshots: ['creak', 'elevator', 'phone', 'knock', 'whisper'] },
  quirks: ['contaminated_food'],
  rooms: { min: 20, max: 28 }, runSeconds: 1260, powerCost: 30,
  modules: [
    room('threshold', 'Night Entrance', [11, 10, 3.6], 'n0 s0 e2 w-2', b => b
      .put('luggage_cart', -3.6, 1.4, 1).put('suitcase', -4.4, 2.6).put('suitcase', -3.8, 2.8, 1).wall('n', 'plant', [-1.6, 1.6]).wall('n', 'floor_lamp', [-3, 3]).wall('w', 'wardrobe', -4.1).put('rug', 0, 0).wall('e', 'couch', -1.6).wall('e', 'painting', -1.6).wall('s', 'dresser', -3).wall('s', 'armchair', [2, 3.4]).wall('s', 'painting', 2.7).wall('n', 'curtain', -4.4)
      .light(0, 0, { kind: 'chandelier' }).light(-4, -3, { kind: 'bulb' }).light(4, 3, { kind: 'bulb' }), { role: 'threshold' }),
    room('grand_lobby', 'Grand Lobby', [22, 20, 7], 'n-7 s0 e-5 w5', b => b
      .put('reception_desk', 0, -7.4).put('phone', 0.8, -7.4, 0, { y: 1.1 }).put('desk_lamp', -1, -7.4, 0, { y: 1.1 }).wall('n', 'bookshelf', [-1.2, 0, 1.2]).grid('pillar', [-6, 6], [-4, 4]).lounge(-3, 0, 1, false).lounge(3, 0, 3, false).put('round_table', 0, 0).put('rug', 0, 4.6).put('rug', 0, -4.6)
      .put('piano', 8, 7, 3).put('chair', 7, 7, 1).put('luggage_cart', 4, -8.6).put('suitcase', 5.2, -8.8).wall('w', 'armchair', [-6, -4.4]).wall('w', 'floor_lamp', -5.2).wall('s', 'plant', [-10, -3, 3, 10]).wall('e', 'painting', [0, 2.6], { y: 2 }).wall('w', 'painting', [0, -2.6], { y: 2 }).wall('n', 'curtain', [6, 9]).wall('s', 'couch', -6.4)
      .light(0, 0, { kind: 'chandelier', intensity: 1.5, range: 16 }).light(-8, -7, { kind: 'chandelier' }).light(8, 7, { kind: 'chandelier' }).light(8, -7, { kind: 'bulb', flicker: 0.4 }).light(-8, 7, { kind: 'bulb' }), { doc: true, weight: 0.8 }),
    room('guest_corridor', 'Guest Corridor', [3.4, 16, 3], 'n0 s0 e-4 w4', b => b
      .wall('w', 'painting', [-5, -1]).wall('e', 'painting', [1, 5]).wall('w', 'nightstand', -3).wall('w', 'desk_lamp', -3, { y: 0.55 }).wall('e', 'chair', 3).wall('e', 'plant', 7.4).wall('w', 'suitcase', 7).put('rug', 0, 0, 1).put('rug', 0, 5, 1).put('rug', 0, -5, 1).wall('w', 'exit_sign', 4).lit(1, 4, { kind: 'bulb' }, 4), { weight: 1.8 }),
    room('single_room', 'Single Room', [7, 7, 3], 's-2 e1.5', b => b
      .bed('n', 0.4).wall('w', 'wardrobe', -1.6).wall('s', 'dresser', 0.6).wall('s', 'painting', 0.6).put('armchair', 2.7, -1.4, 3).put('rug', 0.4, 0.4).wall('n', 'curtain', -1.6).wall('w', 'desk', 0.6).put('chair', -2.2, 0.6, 3).wall('w', 'phone', 0.6, { y: 0.75 }).put('floor_lamp', 3.2, -3.1).put('suitcase', -1, -1.4)
      .lit(1, 1, { kind: 'bulb' }).light(-2, 2, { kind: 'bulb', intensity: 0.5 }), { weight: 1.5 }),
    room('suite', 'Honeymoon Suite', [13, 11, 3.4], 's-4 e3 n4', b => b
      .part(0, -5.5, 0, -0.8).part(0, 1.4, 0, 5.5).bed('n', -3.2).wall('n', 'nightstand', -4.25).wall('w', 'wardrobe', [-2, -0.6]).wall('w', 'dresser', 1).put('rug', -3.2, -1).put('armchair', -1.1, -4.6, 3).lounge(3.2, 0.4, 0).wall('s', 'dresser', 1.4).wall('s', 'piano', 3.6).wall('e', 'bookshelf', [-1, -2.2]).wall('n', 'floor_lamp', 0.6)
      .wall('w', 'painting', 3).wall('s', 'plant', 5.6).wall('n', 'curtain', [-5.4, 2]).put('suitcase', -5.6, 4.6).light(-3.2, 0, { kind: 'chandelier' }).light(3.2, 0, { kind: 'chandelier' }), { doc: true }),
    room('ballroom', 'Ballroom', [22, 18, 6], 'n0 s-6 e4', b => b
      .dining(-8, -5.6, 0, 'round_table').dining(-8, -0.6, 0, 'round_table').dining(-8, 3.6, 0, 'round_table').dining(8, -5.6, 0, 'round_table').dining(8, -0.6, 0, 'round_table').put('piano', 0, 6.8, 2).put('chair', 0, 6, 0).put('rug', 0, 7).row('chair', 2, 7.4, 0.8, 0, 4, 2).put('rug', 0, 0).put('rug', 0, 1.6).wall('w', 'curtain', [-6, 0, 6]).wall('n', 'curtain', [-5, 5])
      .wall('n', 'party_table', [-3, 3]).wall('n', 'painting', [-8, 8], { y: 2.2 }).put('floor_lamp', 10.6, 8.6).put('floor_lamp', -10.6, 8.6).light(0, 0, { kind: 'chandelier', intensity: 1.6, range: 16 }).light(-7, 0, { kind: 'chandelier' }).light(7, 0, { kind: 'chandelier', flicker: 0.3 }), { doc: true, weight: 0.7, minDepth: 2 }),
    room('dining_room', 'Dining Room', [14, 11, 3.6], 'w-3 e0 s4', b => b
      .dining(-3.6, 0.6).dining(0, 0.6).dining(-3.6, 3.6).dining(0, 3.6).dining(0, -2.6).dining(3.6, -2.6).wall('n', 'dresser', [-5, 5]).wall('n', 'painting', [-2, 2]).wall('s', 'plant', -6.6).wall('w', 'floor_lamp', 0).wall('w', 'curtain', 3).lit(3, 1, { kind: 'chandelier' }, 3)),
    room('kitchen', 'Hotel Kitchen', [11, 9, 3.2], 'n3 w2', b => b
      .wall('n', 'kitchen_counter', [-4.4, -2.75, -1.1]).wall('n', 'stove', 0.2).wall('e', 'stove', [0, 0.75]).wall('e', 'fridge', [1.8, 2.6]).put('kitchen_counter', -1.2, 0.6).put('kitchen_counter', 0.4, 0.6).put('kitchen_counter', -1.2, 1.3, 2).put('kitchen_counter', 0.4, 1.3, 2).wall('s', 'freezer', [-2.6, -1.2]).wall('s', 'shelf', [0.4, 1.7])
      .wall('w', 'trash_can', -3).put('trash_can', 2.4, 1).put('drain', 2, -1).lit(2, 2, { kind: 'bulb' }, 4)),
    room('library', 'Reading Lounge', [12, 10, 4], 'e-2.5 w2.5', b => b
      .along('n', 'bookshelf', -5.2, 5.2, 1.15).along('s', 'bookshelf', -5.2, 5.2, 1.15).put('armchair', -1.4, -1, 1).put('armchair', 1.4, -1, 3).put('round_table', 0, -1).put('floor_lamp', 0, -2).put('rug', 0, 0.6).put('desk', 1.8, 2.2, 2).put('chair', 1.8, 1.5).put('desk_lamp', 2.2, 2.2, 2, { y: 0.75 }).wall('w', 'painting', -2).wall('e', 'couch', 1.8)
      .lit(2, 1, { kind: 'chandelier' }), { weight: 0.9 }),
    room('service_stair', 'Service Landing', [5, 7, 3.4], 'n0 s1 w-1.5', b => b
      .part(0.6, 0, 2.5, 0).wall('w', 'luggage_cart', 1.4).wall('e', 'shelf', -2).wall('e', 'locker', 0.7).put('suitcase', -1.6, 3).wall('w', 'extinguisher', 0.4).wall('e', 'pipe_vertical', -3.2).wall('s', 'trash_can', -2).wall('n', 'suitcase', -1.6).wall('e', 'painting', 2.4).lit(1, 2, { kind: 'bulb' }, 2), { weight: 1.2 }),
    room('boiler_room', 'Boiler Room', [13, 12, 4], 'n-4 e3', b => b
      .put('boiler', -1.4, 0.6).put('boiler', 1.4, 0.6).put('boiler', -1.4, 3.6).pipes('n').pipes('w').pipes('s').pipes('s', 2).wall('w', 'pipe_vertical', [-1, 3]).wall('n', 'workbench', 1).wall('n', 'toolbox', 1, { y: 0.95 }).wall('n', 'locker', [3.4, 4]).wall('w', 'barrel', [4.4, 5.1]).put('crate', 4.6, 5).wall('e', 'valve', [-2, -1]).put('drain', 3, 0)
      .lit(2, 2, { kind: 'sodium', color: 0xff9d4a }, 3), { doc: true, minDepth: 2, features: { steam: true } }),
    room('stopped_clock', 'Concierge\'s Clock Room', [8, 8, 3.2], 'w0 s2', b => b
      .wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).wall('n', 'dresser', 0).wall('n', 'painting', [-2.4, 2.4]).put('armchair', 0, -0.4, 2).put('rug', 0, -1.4).wall('e', 'bookshelf', [-2, -0.8]).wall('e', 'desk', 1).put('chair', 2.8, 1, 1).wall('s', 'floor_lamp', 0).wall('w', 'wardrobe', -2.6).wall('s', 'couch', -2).put('suitcase', 3.4, 2.4).lit(1, 1, { kind: 'chandelier' }), { role: 'anomaly', minDepth: 2 }),
    room('mirrored_room', 'Room 505, Twice', [12, 8, 3], 'w0 e0', b => {
      for (const s of [-1, 1] as const) b.wall('n', 'bed', s * 3.4).wall('n', 'nightstand', s * 4.6).wall('s', 'dresser', s * 3.4).wall('s', 'painting', s * 3.4).put('armchair', s * 1.4, 2.8, 2).put('rug', s * 3.4, 0.4).put('suitcase', s * 1.6, -2);
      b.put('anomaly_tear', 0, 0, 1, anomaly('static_tear')).light(-3.4, 0, { kind: 'bulb' }).light(3.4, 0, { kind: 'bulb', flicker: 0.7 });
    }, { role: 'anomaly', minDepth: 4, weight: 0.7 }),
    room('closed_wing', 'The Closed Wing', [15, 13, 3.4], 's5 w-3 n0', b => b
      .part(-2.5, -6.5, -2.5, -1).part(-2.5, 2, -2.5, 6.5).part(2.5, -6.5, 2.5, -1).bed('n', -5.4).wall('n', 'wardrobe', 5).bed('e', -2.2, 1).wall('w', 'dresser', 3).wall('w', 'wardrobe', 5).put('couch', 0, 3.4, 2).put('armchair', -4.6, 5.8, 2).put('rug', 5, 0).wall('s', 'piano', 1).put('corpse', -4.6, 2.6).put('mattress', 5.6, 4).put('suitcase', 3, 5).wall('s', 'curtain', -5).put('floor_lamp', 7, 5.8)
      .light(0, 0, { kind: 'bulb', intensity: 0.4, flicker: 0.8 }).light(-5, 0, { kind: 'bulb', intensity: 0.4 }), { role: 'deep', minDepth: 5, features: { fog: 0.15 } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['weapon.stapler', 1], ['weapon.letter_opener', 10], ['junk.keycard', 7], ['key.level_6', 0.8, 4], ['blueprint.backpack_hiker', 0.8, 3]]),
    cabinet: loot(BASE.cabinet, [['junk.vhs_tape', 1], ['junk.trophy', 5], ['blueprint.portable_stove', 1.2, 2], ['key.level_6', 0.8, 4]]),
    locker: loot(BASE.locker, [['tech.radio', 0.5, 4], ['weapon.fire_axe', 1.5, 3], ['component.cloth', 13, 0, 1, 3]]),
    crate: loot(BASE.crate, [['food.canned_beans', 2], ['food.crackers', 2], ['food.spoiled_mush', 6], ['component.glass', 8, 0, 1, 2], ['component.cloth', 10, 0, 1, 3]]),
    fridge: loot(BASE.fridge, [['food.spoiled_mush', 16], ['food.raw_meat', 8], ['food.bread', 5], ['weapon.cleaver', 1, 3]]),
    kitchen: loot(BASE.kitchen, [['food.instant_noodles', 0], ['food.canned_beans', 1.5], ['food.canned_soup', 2], ['weapon.cleaver', 4], ['weapon.kitchen_knife', 9], ['component.glass', 5], ['food.bread', 4]]),
    toolbox: loot(BASE.toolbox, [['weapon.nail_gun', 0], ['weapon.pipe_wrench', 11], ['tool.portable_stove', 1, 2], ['key.level_6', 1.5, 3]]),
    barrel: loot(BASE.barrel, [['power.fuel_can', 6]]),
    suitcase: loot(BASE.suitcase, [['junk.gold_watch', 4], ['tool.camera', 2, 1], ['key.level_6', 0.8, 4], ['food.candy_bar', 2]]),
    dresser: loot(BASE.dresser, [['junk.gold_watch', 5], ['medical.sedatives', 5], ['weapon.letter_opener', 3], ['weapon.pistol', 0.3, 5]]),
    corpse: loot(BASE.corpse, [['junk.gold_watch', 6], ['key.level_6', 5, 4], ['key.level_9', 2, 5]]),
    floor: loot(BASE.floor, [['component.glass', 5]]),
  },
  spawns: [],
  unlock: { key: 'item.key.level_5', docs: 3, hint: 'A brass room key turns up in Level 4 lockers, and again beside the lifts on Level 3.' },
  killEvent: { id: 'kill.level_5', text: 'The desk bell rings downstairs, and a register opens by itself to the page where your name has already been signed out.' },
  radio: 'distorted', megCache: 0, outpost: 0, scarcity: 0.6,
  canonNote: 'An ornate hotel in the style of the early twentieth century, full of antique furniture, with boiler rooms beneath that lead on toward Level 6. Food left out here is not to be trusted. THRESHOLD leaves it uninhabited: the risk is running out.',
  wikiUrl: wiki(5),
};
