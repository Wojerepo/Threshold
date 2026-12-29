import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(11);
const OUT = { outdoor: true } as const;
const lamp = { kind: 'street', y: 4.3 } as const;
const PINK = 0xff4f8b, CYAN = 0x4fe3ff, AMBER = 0xffb347;

export const level_11: FloorDef = {
  id: 'floor.level_11', number: 11, name: 'Level 11', subtitle: 'Infinite City',
  status: 'active',
  summary: 'A city with everything in it and no way across. Doors open onto brick. Streets come back. If you hear a party, leave.',
  danger: 4, techEra: 'Contemporary, slightly wrong',
  palette: {
    wall: 0x6f7480, wall2: 0x585c69, floor: 0x3e4048, ceiling: 0x565a66, trim: 0x8d929d, accent: 0xff4f8b,
    light: 0xf3e6dc, fog: 0x6b6875, fogDensity: 0.06, ambient: 0.3,
    grade: { tint: 0xe6dcec, sat: 0.85, contrast: 1.05 },
    wallTex: 'concrete', floorTex: 'asphalt', ceilTex: 'concrete',
  },
  ambience: { hum: 0.4, hvac: 0.3, drip: 0.05, wind: 0.5, machinery: 0.2, water: 0, tone: 65, reverb: 0.5, footstep: 'asphalt', oneshots: ['siren', 'elevator', 'phone', 'distant_steps', 'tv', 'dog'] },
  quirks: ['fast_shift'],
  rooms: { min: 26, max: 34 }, runSeconds: 1500, powerCost: 60,
  modules: [
    room('threshold', 'Service Alley', [10, 14, 5], 'n0 s0 e-2 w3', b => b
      .put('dumpster', -4.4, -2, 1).put('dumpster', 4.4, 2.6, 3).put('trash_can', 4.4, 1).put('trash_can', -4.5, -0.4).put('cardboard_boxes', -3.6, -5.6).put('crate', 3.6, -5.6).put('scaffold', -3.85, 6, 0).wall('e', 'graffiti', 4.6).wall('w', 'vent', [0, 5]).wall('n', 'neon_sign', 0, { y: 2.8 }).wall('e', 'electrical_panel', 5.8).put('street_lamp', 2.2, 5.8).put('drain', 0, 0).put('papers', 1, -2).pipes('w')
      .light(2.2, 5.8, lamp).light(0, -6.6, { kind: 'glow', color: PINK, y: 2.8 }), { role: 'threshold', features: OUT }),
    room('avenue', 'Avenue', [32, 18, 6], 'w0 e0 n-6 s6', b => b
      .put('car', -9, 2.6, 1).put('car', 2, -2.6, 1).put('car', 10, 2.6, 1).put('bus_stop', 2, 7).put('street_lamp', -12, -5).put('street_lamp', 0, -5).put('street_lamp', 12, -5).put('traffic_light', -13.6, 4.6).put('traffic_light', 13.6, -4.6, 2).put('mailbox', 7.6, -7.6).put('phone_booth', 4.6, -8.2).put('bench', -10, 7.6, 2).put('dumpster', -14, 8, 2).put('trash_can', -8.4, 7.6).wall('n', 'neon_sign', [-11, 0, 9], { y: 3.2 }).wall('s', 'graffiti', -4).scatter('papers', 4)
      .light(-12, -5, lamp).light(0, -5, lamp).light(12, -5, { ...lamp, flicker: 0.5 }).light(0, -8.6, { kind: 'glow', color: CYAN, y: 3.2 }), { doc: true, weight: 1.5, features: OUT }),
    room('crossing', 'Crossing', [26, 26, 6], 'n0 s0 e0 w0', b => b
      .grid('traffic_light', [-5, 5], [-5, 5]).put('car', 2.6, 8, 0).put('car', -8, -2.6, 1).put('bus_stop', 9, -8).put('phone_booth', -9, 8).put('dumpster', -11, -11.4).put('bench', 9, 8, 2).put('street_lamp', -8, 6.4).put('street_lamp', 8, -6).put('mailbox', 6.6, 7.4, 2).put('trash_can', 10.6, 8).put('scaffold', -9, -8).put('scaffold', -6.8, -8).scatter('papers', 4).light(-8, 6.4, lamp).light(8, -6, lamp).light(0, 0, { kind: 'glow', color: AMBER, y: 4, flicker: 1 }), { weight: 0.9, features: OUT }),
    room('tower_lobby', 'Tower Lobby', [18, 14, 5], 's0 n-5 e-2', b => b
      .put('reception_desk', 0, -3.4).put('monitor', -0.8, -3.4, 2, { y: 1.1 }).put('office_chair', 0, -4.4).grid('pillar', [-5, 5], [-1, 4]).lounge(-7.4, 2.6, 1, false).put('couch', 7.6, 3.6, 3).put('armchair', 6.6, 6, 2).wall('n', 'plant', [-8.4, 8.4]).wall('s', 'plant', [-2, 2]).wall('n', 'painting', [0, 3], { y: 2 }).wall('w', 'vending_machine', -3).wall('w', 'water_cooler', -4.4).wall('e', 'phone_booth', 1).put('rug', 0, 2).put('papers', 2, 0).lit(3, 2), { doc: true, weight: 1.1 }),
    room('stairwell_end', 'Stairwell, Ending', [8, 9, 6], 's0 w-2', b => b
      .put('stairs_nowhere', 1.4, -2.4, 0, anomaly('stairs_nowhere')).wall('e', 'exit_sign', -3).wall('e', 'extinguisher', 0.4).wall('e', 'pipe_vertical', 4).wall('w', 'trash_can', 3).wall('w', 'graffiti', 1).put('cardboard_boxes', -3.3, 3.9).put('papers', 0, 1).wall('s', 'barrel', 2.4).wall('n', 'vent', -2).put('chair', -1, -3, 1).wall('e', 'electrical_panel', 2).pipes('e').lit(1, 2, {}, 2), { role: 'anomaly', minDepth: 2, weight: 1.1 }),
    room('brick_doors', 'Hall of Doors Onto Brick', [5, 18, 3], 'n0 s0', b => {
      for (const z of [-6, -2, 2, 6]) b.wall('w', 'door_nowhere', z, z === -2 ? anomaly('asymmetric_door') : {}).wall('e', 'door_nowhere', z + 1, z === 6 ? { chance: 0.5 } : {});
      b.wall('w', 'plant', [-4, 4]).wall('e', 'bench', -3).wall('w', 'painting', 0).put('rug', 0, 0, 1).put('trash_can', 2.2, 5).put('papers', 0, 4).lit(1, 5, {}, 4);
    }, { doc: true, minDepth: 2, weight: 0.8 }),
    room('looping_hall', 'Hall That Comes Back', [12, 12, 2.8], 'n4 s-4', b => b
      .part(-2.6, -2.6, 2.6, -2.6).part(2.6, -2.6, 2.6, 2.6).part(2.6, 2.6, -2.6, 2.6).part(-2.6, 2.6, -2.6, -2.6).put('door_nowhere', 0, -2.76, 2, anomaly('looping_hall')).put('door_nowhere', 0, 2.76, 0).wall('n', 'plant', -5.6).wall('s', 'plant', 5.6).wall('w', 'painting', [-3, 0]).wall('e', 'painting', [0, 3]).wall('n', 'bench', -2).wall('s', 'bench', 2).wall('e', 'trash_can', -5.4).wall('w', 'trash_can', 5.4).wall('n', 'exit_sign', 4).wall('s', 'exit_sign', -4)
      .light(-4.3, -4.3).light(4.3, -4.3).light(-4.3, 4.3).light(4.3, 4.3), { role: 'anomaly', minDepth: 3 }),
    room('apartment', 'Apartment, Occupied Recently', [12, 10, 2.8], 'w2 s4', b => b
      .part(1, -5, 1, -1.6).part(1, 0.4, 1, 1.6).wall('n', 'bed', 3).wall('n', 'nightstand', 4.05).wall('e', 'wardrobe', -1.8).wall('e', 'desk', 0.4).put('chair', 4.8, 0.4, 1).lounge(-2.6, -0.8, 2).wall('n', 'kitchen_counter', [-5, -3.35]).wall('n', 'fridge', -0.6).wall('n', 'stove', -1.5).wall('s', 'bookshelf', [-4, -2.8]).wall('s', 'floor_lamp', -1.6).wall('w', 'painting', -2).wall('s', 'plant', 1.4).wall('e', 'curtain', 2.6).lit(2, 1, { kind: 'bulb' }, 2), { weight: 1.3 }),
    room('subway', 'Subway Platform', [24, 12, 4], 'n-8 n8 w-3', b => b
      .part(-12, 2.6, 12, 2.6, 0.9).grid('pillar', [-6, 0, 6], [-0.6]).wall('n', 'bench', [-4, 0, 4]).wall('n', 'vending_machine', 11).wall('n', 'trash_can', 2).wall('n', 'exit_sign', [-8, 8]).wall('n', 'graffiti', -2).put('phone_booth', 11, -1.6, 3).put('suitcase', 3, 0.6).put('papers', -3, 1).put('neon_sign', 0, -5.9, 0, { y: 2.8 }).wall('s', 'electrical_panel', [-6, 6]).put('mattress', -10.8, 0.6).wall('s', 'pipe_run', [-3, 0, 3], { y: 0.3 }).lit(5, 1, {}, 4), { minDepth: 2, weight: 0.8, features: { vents: [{ x: 11.6, z: 1.4 }] } }),
    room('diner', 'Diner, Still Warm', [13, 10, 3], 's4 w-2', b => b
      .row('kitchen_counter', -3, -1.8, 1.65, 0, 5, 0).wall('n', 'stove', [-1, -0.25]).wall('n', 'fridge', [0.8, 1.6]).wall('n', 'freezer', 3).row('chair', -3, -1.1, 1.2, 0, 7, 2).dining(-4.6, 2.6).dining(-1.8, 2.6).dining(1, 2.6).put('radio_set', 3.6, -1.8, 0, { y: 0.92 }).wall('s', 'neon_sign', 0).wall('e', 'plant', 3.4).wall('e', 'trash_can', 1).put('phone', -3, -1.8, 0, { y: 0.92 }).lit(3, 1).light(0, 4.7, { kind: 'glow', color: CYAN, intensity: 0.7 }), { doc: true, weight: 0.9 }),
    room('furniture_store', 'Showroom', [20, 16, 4], 's-6 e0', b => {
      for (const [x, z] of [[-6, -5], [0, -5]] as const) b.put('bed', x, z).put('nightstand', x + 1.05, z - 0.8).put('desk_lamp', x + 1.05, z - 0.8, 0, { y: 0.55 }).put('rug', x, z + 1.9);
      b.lounge(-6, 0.6, 0).lounge(0, 0.6, 0).dining(5.6, -4.6).put('wardrobe', 4, -7.6).put('dresser', 6, -7.7).put('desk', 5.6, 4.4).put('office_chair', 5.6, 5.2, 2).put('bookshelf', 9.7, 5, 3).put('armchair', 1.4, 5.8, 2).put('armchair', 3, 6.6, 2).put('reception_desk', -8, 6.4, 1).row('floor_lamp', 7.4, -7.6, 0.6, 0, 4).wall('n', 'fridge', [-9, -8.2]).wall('w', 'stove', [-4, -3.25]).put('plant', 9.6, 7.6).lit(4, 3, {}, 8);
    }, { minDepth: 3, weight: 0.6 }),
    room('connector', 'Backstage Corridor', [10, 3.4, 2.8], 'w0 e0 n2', b => b
      .pipes('n').wall('s', 'cardboard_boxes', -2.6).wall('s', 'extinguisher', 0).wall('s', 'electrical_panel', 1).wall('s', 'locker', [2, 2.6]).wall('n', 'trash_can', -1).wall('n', 'corkboard', -3).put('luggage_cart', -1, 1.35).wall('s', 'toolbox', 3.4).put('papers', 1, 0).lit(3, 1, {}, 3), { weight: 1.4, features: { narrow: true } }),
    room('meg_cache', 'Marked Kiosk', [7, 6, 3], 's0 w0.5', b => b
      .put('meg_crate', 1.6, -2.2).put('meg_crate', 2.9, -0.8, 3).wall('n', 'meg_banner', 0).wall('n', 'meg_table', -0.6).wall('n', 'radio_set', -0.9, { y: 0.75 }).wall('e', 'shelf', 1.4).wall('n', 'vending_machine', -2.8).wall('e', 'medkit_wall', 0).put('papers', 0.6, 0.4).put('backpack_abandoned', -3, 2.6).wall('s', 'trash_can', 1.4).lit(1, 1), { role: 'cache' }),
    room('meg_outpost', 'M.E.G. City Office', [16, 13, 3.4], 's-4 e2 n5', b => b
      .put('reception_desk', -4, 1.6, 2).wall('n', 'meg_banner', [-5, 0]).put('meg_table', -1, -2).put('meg_table', 0.6, -2).put('chair', -1, -1.2, 2).put('chair', 0.6, -1.2, 2).put('radio_set', 0.8, -2, 0, { y: 0.75 }).wall('w', 'meg_crate', [-4, -2.6]).wall('w', 'locker', [0, 0.6, 1.2]).row('sleeping_bag', 3, 5.3, 1.1, 0, 4).wall('n', 'whiteboard', -2.4).wall('n', 'medkit_wall', 2).wall('e', 'vending_machine', -1).wall('e', 'water_cooler', -2.2).deskAt('w', 4.4).wall('s', 'couch', 0).put('battery_bank', -7.7, -5.4, 1)
      .lit(3, 2), { role: 'outpost', doc: true }),
    room('party', 'The Party on the Fourth Floor', [18, 16, 3.4], 'n0 w4 e-4', b => b
      .put('party_table', -2.6, 0.4).put('party_table', 2.6, 0.4).put('party_table', 0, 4).put('balloons', -4.6, -4).put('balloons', 4.6, -4).put('balloons', -1.4, 1.6).put('balloons', 1.4, 1.6).put('balloons', 6.8, 6.8).put('balloons', -6.8, 6.8).put('balloons', 0, 6.8).row('chair', -3.4, 1.5, 0.8, 0, 9, 2).wall('n', 'graffiti', [-4, 4]).wall('s', 'couch', [-4, 4]).wall('s', 'neon_sign', 0).put('corpse', 7.4, 1.6).put('corpse', -7, -2.6).put('tv', -8, 0.4, 1).wall('e', 'locker', [3, 3.6]).wall('w', 'suitcase', -5).put('rug', 0, -2.4)
      .light(-4, 0, { kind: 'glow', color: PINK }).light(4, 0, { kind: 'glow', color: AMBER }).light(0, 5, { kind: 'glow', color: CYAN, flicker: 0.8 }), { role: 'deep', minDepth: 6, weight: 0.7 }),
    room('collapsed_plaza', 'Plaza Folded Over', [28, 26, 7], 's0 n-9 w6', b => b
      .put('stairs_nowhere', 5, -3).put('house_front', 7, -10, 0).put('car', -5, 1, 1).put('car', -8, -6).put('scaffold', 9, 4, 1).put('traffic_light', 0, 0).put('street_lamp', 6, 6).put('street_lamp', -6, -9).put('bus_stop', -8, 11.4, 2).put('dumpster', 12.6, 10).put('phone_booth', 3, 8).put('crate', 11, -6).stack('crate', 12.2, -6, 2).put('corpse', 1.8, -4.6).put('corpse', -2.6, 4, 1).put('anomaly_tear', 1, -7, 0, anomaly('static_tear')).scatter('papers', 5).scatter('rock', 4)
      .light(6, 6, lamp).light(-6, -9, { ...lamp, flicker: 0.7 }), { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.3 } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['component.electronics', 3], ['key.level_37', 1, 3], ['blueprint.beacon', 1, 3]]),
    cabinet: loot(BASE.cabinet, [['blueprint.beacon', 1.2, 2], ['blueprint.relay', 1, 4], ['blueprint.scanner', 1, 3], ['blueprint.party_cake', 0.8, 4]]),
    locker: loot(BASE.locker, [['weapon.baton', 3], ['weapon.pistol', 0.6, 3], ['ammo.pistol', 2, 2, 2, 6], ['tool.video_camera', 1, 3]]),
    crate: loot(BASE.crate, [['component.electronics', 5], ['food.canned_soup', 7], ['food.canned_peaches', 5], ['power.fuel_cell', 0.8, 4], ['power.generator_part', 2, 2], ['cable.extension', 3], ['food.mre', 3]]),
    vending: loot(BASE.vending, [['water.almond', 5]]), fridge: loot(BASE.fridge, [['food.anomalous_fruit', 1, 4], ['food.sandwich', 9]]),
    kitchen: loot(BASE.kitchen, [['food.bread', 5], ['weapon.cleaver', 4], ['tech.party_cake', 1, 5]]),
    toolbox: loot(BASE.toolbox, [['component.electronics', 5]]), medkit: loot(BASE.medkit), barrel: loot(BASE.barrel),
    dresser: loot(BASE.dresser), suitcase: loot(BASE.suitcase, [['tool.camera', 3], ['key.level_37', 0.8, 3]]),
    mailbox: loot(BASE.mailbox, [['key.level_9', 1, 3], ['key.level_37', 1, 3]]), car: loot(BASE.car, [['power.fuel_can', 8], ['ammo.pistol', 1, 3, 2, 4]]),
    corpse: loot(BASE.corpse, [['key.level_37', 5, 4], ['weapon.kalthoff', 1, 5], ['ammo.kalthoff', 2, 4, 1, 3], ['tech.noisemaker', 3], ['weapon.glitched_pipe', 1, 5], ['weapon.null_blade', 0.4, 6]]),
    floor: loot(BASE.floor, [['junk.keycard', 2]]),
    meg: loot(BASE.meg, [['tool.scanner', 2, 2], ['tool.beacon', 5], ['tech.relay', 1.5, 3], ['key.level_37', 2.5, 3], ['key.level_9', 2, 2], ['pack.rig_meg', 2, 2], ['pack.backpack_meg', 1, 4]]),
  },
  spawns: [
    { entity: 'entity.faceling', weight: 5, minDepth: 1, max: 3, when: 'always' },
    { entity: 'entity.faceling_hostile', weight: 2, minDepth: 3, max: 2, when: 'always' },
    { entity: 'entity.hound', weight: 3, minDepth: 3, max: 2, when: 'always' },
    { entity: 'entity.smiler', weight: 2, minDepth: 3, max: 1, when: 'dark' },
    { entity: 'entity.skin_stealer', weight: 2, minDepth: 3, max: 1, when: 'always' },
    { entity: 'entity.clump', weight: 1.5, minDepth: 3, max: 1, when: 'vents' },
    { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' },
    { entity: 'entity.deathmoth_male', weight: 1.5, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.deathmoth_female', weight: 0.6, minDepth: 5, max: 1, when: 'late' },
    { entity: 'entity.window', weight: 2, minDepth: 2, max: 1, when: 'always' },
    { entity: 'entity.stalker', weight: 1.5, minDepth: 4, max: 1, when: 'late' },
    { entity: 'entity.observer', weight: 1, minDepth: 4, max: 1, when: 'late' },
    { entity: 'entity.mangled', weight: 0.8, minDepth: 5, max: 1, when: 'late' },
    { entity: 'entity.partygoer', weight: 0.7, minDepth: 6, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_11', docs: 24, hint: 'Level 9 still gets mail from a city no map there shows. Try the mailboxes and the glove compartments.' },
  killEvent: { id: 'kill.level_11', text: 'The crossing signal turns green in every direction, and the whole city takes one step toward you.' },
  radio: 'clear', megCache: 0.5, outpost: 0.4, scarcity: 0.2,
  canonNote: 'An unending city whose buildings do not obey ordinary geometry: stairs stop, corridors loop, doors open onto walls. Well supplied and used by many groups, but almost any entity can turn up.',
  wikiUrl: wiki(11),
};
