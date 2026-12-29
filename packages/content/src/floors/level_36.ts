import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(36);
export const level_36: FloorDef = {
  id: 'floor.level_36', number: 36, name: 'Level 36', subtitle: 'The Timeless Airport', status: 'active',
  summary: 'Every flight is delayed. The clocks have stopped, nobody can sleep, and there is a great deal of unclaimed luggage.',
  danger: 2, techEra: '1980s to 2000s transit',
  palette: { wall: 0xc4c8c6, wall2: 0x8fa0a6, floor: 0xa9aaa4, ceiling: 0xcfd0ca, trim: 0x5a666c, accent: 0xe0b040, light: 0xf0f6ff, fog: 0x5c666c, fogDensity: 0.02, ambient: 0.48, grade: { tint: 0xf0f6ff, sat: 0.72, contrast: 1.04 }, wallTex: 'panel', floorTex: 'tile', ceilTex: 'droptile' },
  ambience: { hum: 0.4, hvac: 0.6, drip: 0, wind: 0.05, machinery: 0.2, water: 0, tone: 70, reverb: 0.8, footstep: 'tile', oneshots: ['phone', 'distant_steps', 'elevator', 'tv', 'whisper'] },
  quirks: ['no_live_shift', 'sanity_drain'], rooms: { min: 24, max: 34 }, runSeconds: 1500, powerCost: 46,
  modules: [
    room('threshold', 'Arrivals', [18, 13, 4.4], 'n0 s0 e3', b => b.put('baggage_carousel', -4.4, 1.6).wall('n', 'departures_board', [-5, 5]).put('luggage_cart', 3.6, 3.6).put('luggage_cart', 4.4, 4.2, 1).wall('w', 'airport_seats', -3).put('suitcase', 0.6, 3).put('suitcase', -1, 4.6, 1).wall('s', 'exit_sign', 0).lit(3, 2, { kind: 'panel' }, 6), { role: 'threshold' }),
    room('baggage_claim', 'Baggage Claim', [26, 16, 4.6], 'w0 e0 n8', b => b.put('baggage_carousel', -7, -3).put('baggage_carousel', 0, -3).put('baggage_carousel', 7.6, 2.6).put('baggage_carousel', -4, 3.4).wall('n', 'departures_board', [-7, 0]).scatter('suitcase', 9).wall('s', 'luggage_cart', [-9, -7.6, 9]).lit(4, 2, { kind: 'panel' }, 5), { doc: true, weight: 1.2 }),
    room('concourse', 'Moving Walkway', [9, 30, 4.4], 'n0 s0 e-8 w8', b => b.row('rink_rail', -1.6, -9, 0, 2.4, 8, 1).row('rink_rail', 1.6, -9, 0, 2.4, 8, 1).wall('w', 'airport_seats', [-10, -6, -2]).wall('e', 'airport_seats', [2, 6, 10]).put('planter', 3.6, -3, 1).wall('e', 'exit_sign', 0).put('departures_board', 0, 0, 0, { y: 2.7 }).lit(2, 5, { kind: 'panel' }, 7), { doc: true, weight: 2.2 }),
    room('gate', 'Gate C32', [18, 15, 4.4], 's-4 w0', b => b.row('airport_seats', -5, -2.6, 2.7, 0, 4).row('airport_seats', -5, -1, 2.7, 0, 4, 2).row('airport_seats', -5, 2.2, 2.7, 0, 4).put('reception_desk', 5.6, 5, 2).wall('n', 'curtain', [-6, -3, 0, 3, 6]).wall('e', 'departures_board', 1).put('backpack_abandoned', -2, 0.6).put('sleeping_bag', 3, 4).put('sleeping_bag', 4.4, 0.6, 1).lit(3, 2, { kind: 'panel' }, 5), { doc: true, weight: 1.8 }),
    room('security', 'Security Hall', [16, 13, 3.8], 'n0 s0', b => b.put('xray_scanner', -4.6, 0).put('xray_scanner', -1.8, 0).put('xray_scanner', 4.2, 0).row('rink_rail', -5.4, 3.6, 2.5, 0, 2).row('rink_rail', 3.6, 3.6, 2.5, 0, 2).wall('w', 'desk', -4).wall('e', 'locker', [-4, -3.4]).put('pool_bin', 6, 2.4, 0, { noHaul: true }).wall('e', 'corkboard', 2).lit(3, 2, { kind: 'panel' }, 4), { weight: 1.1 }),
    room('duty_free', 'Duty Free', [14, 12, 3.4], 'w-2 e2', b => b.along('n', 'video_shelf', -5.6, 5.6, 1.6).row('video_shelf', -3, 0.4, 1.6, 0, 4).put('reception_desk', -2, 4).put('standee', 4.6, 3.6, 2).wall('s', 'fridge', [2, 2.8]).put('mannequin', 5.6, -1, 3).lit(3, 1, { kind: 'panel' }, 3), { weight: 1.1 }),
    room('lounge', 'Passenger Lounge', [13, 11, 3.2], 's2 e-2', b => b.lounge(-2.6, -2.4).put('armchair', 3, -2.6, 3).put('armchair', 3, -1, 3).put('round_table', 1.6, -1.8).wall('n', 'bookshelf', [1, 2.2]).wall('w', 'vending_machine', 2).wall('w', 'water_cooler', 3.2).wall('s', 'shower', -4.6).put('plant', 5.6, 4.6).put('rug', 3, -1.8).lit(2, 2, { kind: 'panel' }), { doc: true, minDepth: 2 }),
    room('check_in', 'Check-In', [20, 11, 4.4], 'n6 s-6', b => b.row('reception_desk', -6, -2.6, 3.4, 0, 3).wall('n', 'departures_board', [-6, -2.6]).row('rink_rail', -6, 1.6, 2.6, 0, 3).put('suitcase', 1.6, 2).put('luggage_cart', 7.6, 2.6).wall('w', 'phone_booth', 2).lit(4, 1, { kind: 'panel' }, 3)),
    room('handling', 'Baggage Handling', [16, 13, 4], 'w3 e-3', b => b.put('baggage_carousel', 0, 0).put('machine_block', -5, -4).put('forklift', 5, 3.6).stack('crate', -5.6, 2, 1).pipes('n').wall('s', 'shelf', [-3, -1.7, 2]).scatter('suitcase', 8).lit(2, 2, { kind: 'sodium' }, 3), { minDepth: 2, features: { vents: [{ x: 5, z: -4 }] } }),
    room('meeting_place', 'The Meeting Place', [12, 12, 4], 'n0 w0 e0', b => b.put('planter', 0, 0).wall('s', 'anomaly_clock', 0, anomaly('wrong_clock')).wall('s', 'airport_seats', [-3.4, 3.4]).put('departures_board', 0, -2, 0, { y: 2.6 }).put('suitcase', 2, 2.4).lit(2, 2, { kind: 'panel' }), { role: 'anomaly', minDepth: 2 }),
    room('gate_none', 'A Gate With No Number', [22, 18, 4.6], 'n-6 s6', b => b.scatter('airport_seats', 9).scatter('suitcase', 12).wall('e', 'departures_board', [-4, 4]).put('corpse', 4, 4).put('corpse', -5, -3, 1).put('stairs_nowhere', 7, 5).light(-4, 0, { kind: 'panel', intensity: 0.5, flicker: 0.6 }).light(6, -4, { kind: 'panel', intensity: 0.4 }), { role: 'deep', minDepth: 5, features: { fog: 0.3 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'vending', 'fridge', 'suitcase', 'poolbin'], {
    suitcase: [['junk.gold_watch', 4], ['tool.camera', 4], ['component.cloth', 14, 0, 1, 3], ['medical.painkillers', 5], ['tool.film', 6], ['tool.video_camera', 1.2, 3], ['pack.backpack_hiker', 1.6, 2]], vending: [['food.sandwich', 8]], cabinet: [['food.candy_bar', 10], ['water.almond', 3]], locker: [['tech.radio', 5], ['weapon.baton', 4]],
  }),
  spawns: [{ entity: 'entity.faceling', weight: 5, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.observer', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 2.5, minDepth: 2, max: 2, when: 'lowSanity' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 5, max: 1, when: 'late' }, { entity: 'entity.window', weight: 1.5, minDepth: 3, max: 1, when: 'always' }],
  unlock: { key: 'item.key.level_36', docs: 16, hint: 'An open ticket with no date on it. Hotel guests on Level 5 left theirs behind, and so did travellers on Level 11.' },
  killEvent: { id: 'kill.level_36', text: 'Final call. The board clears, one letter at a time, until the only name left on it is yours.' },
  radio: 'clear', megCache: 0.3, outpost: 0.35, scarcity: 0.3,
  canonNote: 'A vast airport of concourses that loop, baggage halls and endless gates, where time barely moves and nobody can sleep. People wait here for years, and the largest camp is at one gate. Nothing hunts them; the place wears them out.',
  wikiUrl: wiki(36),
};
