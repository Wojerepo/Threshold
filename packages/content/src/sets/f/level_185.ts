import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(185), DAY = 0xeaf4fa;
/** One train shed, sixteen metres wide and a multiple of five long: glass overhead, blind arches down both walls, a track where wanted. */
const shed = (b: RoomBuilder, track: number | null = 0, arches: (wall: 'e' | 'w', z: number) => boolean = () => true) => {
  for (let z = -b.d / 2 + 2.5; z < b.d / 2; z += 5) { b.put('station_vault', 0, z); for (const w of ['e', 'w'] as const) if (arches(w, z)) b.wall(w, 'blind_arch', z); }
  if (track !== null) { const n = Math.floor((b.d - 3) / 6); for (let i = 0; i < n; i++) b.put('track_slot', track, (i - (n - 1) / 2) * 6); }
  const n = Math.max(2, Math.round(b.d / 9)); for (let i = 0; i < n; i++) b.light(0, ((i + 0.5) / n - 0.5) * b.d, { kind: 'panel', color: DAY, intensity: 2.1, range: 19 });
  return b;
};
/** Brick rooms off the platforms, with ordinary lamps. */
const lamps = (b: RoomBuilder, nx: number, nz: number) => b.lit(nx, nz, { kind: 'chandelier', color: 0xffdca8, intensity: 0.8 });

export const level_185: FloorDef = {
  id: 'floor.level_185', number: 185, name: 'Level 185', subtitle: 'The Next Train to Depart', status: 'active',
  summary: 'A railway station with a platform for every whole number, including the negative ones. The light through the roof is excellent and there is nothing above it. Your train is on the board. It is on several boards.',
  danger: 1, techEra: 'Steam age, still running',
  palette: { wall: 0xc88a68, wall2: 0xa06a50, floor: 0xb4aa98, ceiling: 0xa89a80, trim: 0x2f5a50, accent: 0xc8a04a, light: DAY, fog: 0xb4c0c4, fogDensity: 0.013, ambient: 0.72, grade: { tint: 0xfbfcf6, sat: 1.02, contrast: 1.06 }, wallTex: 'brick', floorTex: 'concrete', ceilTex: 'plaster' },
  ambience: { hum: 0.1, hvac: 0, drip: 0, wind: 0.3, machinery: 0.35, water: 0, tone: 82, reverb: 0.9, footstep: 'concrete', oneshots: ['distant_steps', 'phone', 'creak', 'knock', 'flutter'] },
  quirks: ['no_live_shift'], rooms: { min: 14, max: 19 }, runSeconds: 1380, powerCost: 22,
  modules: [
    room('threshold', 'Concourse', [16, 20, 9.6], 'n0 s0 e-5', b => shed(b, null, (w, z) => !(w === 'e' && z === -7.5) && !(w === 'e' && z === -2.5)).put('flap_board', 0, -4).put('four_clock', -3.4, 1.6).put('bench', 4, 4, 1).put('bench', 4, 6.4, 1).put('luggage_cart', -5, 6).put('suitcase', -4, 6.8).put('trash_can', 5.4, -8), { role: 'threshold' }),
    room('platform', 'Platform', [16, 40, 9.6], 'n5 s5', b => { shed(b, -2.6); for (const z of [-15, -5, 5, 15]) b.put('iron_column', 2.2, z); return b.put('platform_sign', 4.4, -9).put('platform_sign', 4.4, 11).put('bench', 6.6, -3, 3).put('bench', 6.6, 8, 3).put('suitcase', 6.4, -0.8).put('flap_board', 4.8, 1).put('trash_can', 6.8, 13); }, { doc: true, weight: 2.2 }),
    room('standing_train', 'Now Boarding', [16, 45, 9.6], 'n5.4 s5.4', b => shed(b, -2.6).put('train_car', -2.6, -13).put('train_car', -2.6, 0).put('train_car', -2.6, 13).put('platform_sign', 4.4, -6).put('platform_sign', 4.4, 12).put('luggage_cart', 3, -4, 1).put('suitcase', 2.4, 7).put('suitcase', 3, 7.6, 1).put('four_clock', 3, 17).put('bench', 6.8, 4, 3), { doc: true, weight: 1.8 }),
    room('between_trains', 'Between Trains', [16, 40, 9.6], 'n0 s0', b => { shed(b, null); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.put('track_slot', s * 5, -15 + i * 6); b.put('train_car', s * 5, -9).put('train_car', s * 5, 4.4); } return b.put('platform_sign', 0, -8).put('platform_sign', 0, 9).put('bench', 0.9, -2, 3).put('suitcase', -1, 6).put('flap_board', 0, 1); }, { weight: 1.5, minDepth: 1 }),
    room('carriage', 'Coach C', [3.4, 22, 2.7], 'n0 s0', b => { for (let i = 0; i < 10; i++) b.put('coach_shell', 0, -9.9 + i * 2.2); for (let i = 0; i < 8; i++) { const z = -7.6 + i * 2.1; b.put('coach_bench', i % 2 ? 1.1 : -1.1, z, i % 4 < 2 ? 0 : 2); } for (let i = 0; i < 10; i++) for (const s of [-1, 1]) b.put('coach_window', s * 1.66, -9.9 + i * 2.2, s > 0 ? 3 : 1); return b.put('suitcase', -1.3, 8.6).lit(1, 4, { kind: 'bulb', color: 0xffdca8, intensity: 0.7 }); }, { doc: true, weight: 1.6 }),
    room('underbridge', 'Subway to Platforms -1 to -40', [6, 24, 3], 'n0 s0 w6', b => b.wall('e', 'platform_sign', [-7, 0, 7], { y: 2 }).wall('w', 'departures_board', -4, { y: 1.8 }).put('trash_can', 2.6, -3).put('chair', -2.4, 1, 1).put('radio_set', 2.4, 4.4, 3).lit(1, 3, { kind: 'bulb', color: 0xffe8c4 }, 3), { weight: 1.4 }),
    room('waiting_room', 'Waiting Room', [12, 10, 4], 's0 e0', b => lamps(b.wall('w', 'wood_stove', 0).put('bench', -2.6, -3, 0).put('bench', 0, -3, 0).put('bench', 3, -4.6, 0).put('bench', -2.6, 3, 2).put('round_table', 0.6, 0).wall('n', 'bookshelf', -4.8).wall('n', 'painting', [-0.4, 1.4]).put('suitcase', 1.2, -2).put('plant', 5.4, 4.4).put('rug', -2.4, 0), 2, 1), { weight: 1.2 }),
    room('left_luggage', 'Left Luggage', [13, 10, 3.6], 'n0 w0', b => lamps(b.put('reception_desk', -1, 0.6).along('s', 'shelf', -5.4, 5.4, 1.35).wall('e', 'steamer_trunk', [-3.4, -2, 0.4]).put('luggage_cart', 4, -2.6).put('suitcase', 1.6, 3).put('suitcase', 2.2, 2.6, 1).put('suitcase', 3.4, 3.2).stack('suitcase', 4.4, 2.4, 2), 2, 1), { weight: 1.2 }),
    room('buffet', 'Station Buffet', [14, 11, 4], 'n0 s4', b => lamps(b.put('gallery_bar', -3.4, -4.4).dining(-3.4, 1).dining(1.4, 1.4).dining(-4.4, 3.8).wall('e', 'fridge', -3).wall('e', 'kitchen_counter', [-1.6, 0]).wall('n', 'vending_machine', 3.4).wall('w', 'painting', [-1, 1.6]), 2, 1), { weight: 1.1 }),
    room('signal_box', 'Signal Box', [9, 7, 3], 'w0 s2', b => b.along('n', 'lab_console', -3, 3, 2).wall('n', 'coach_window', [-3, -1, 1, 3], { y: 1.7 }).wall('e', 'locker', [0.8, 1.4]).wall('s', 'wood_stove', -1.4).put('chair', 0, -1.2).put('phone', -1, -2.9, 0, { y: 1.3 }).lit(1, 1, { kind: 'bulb', color: 0xffe0b0 }), { weight: 0.9 }),
    room('timetable', 'Lost Property and M.E.G.', [15, 12, 4], 'n0 s0', b => lamps(b.put('meg_crate', -5.6, -4).put('meg_crate', -4.2, -4).put('meg_table', 5, -3.6).wall('w', 'meg_banner', 0.6).wall('e', 'filing_cabinet', [1, 1.6, 2.2]).put('couch', -4.6, 3.6, 2).put('steamer_trunk', 5.6, 4.6).wall('n', 'map_board', 3.4, { y: 1 }), 2, 1), { role: 'outpost', minDepth: 2 }),
    room('platform_zero', 'Platform 0', [16, 25, 9.6], 'n5 s5', b => shed(b, -2.6).put('four_clock', 2.6, 0).put('anomaly_clock', 7.5, 0, 3, { ...anomaly('wrong_clock'), y: 1.6 }).put('flap_board', 4.4, -5).put('bench', 6.6, 4, 3).put('iron_column', 2.2, -8).put('iron_column', 2.2, 8), { role: 'anomaly', minDepth: 2 }),
    room('end_of_line', 'Where the Numbers Stop', [16, 55, 9.6], 'n0 s0', b => { shed(b, null); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) b.put('track_slot', s * 5, -21 + i * 6); b.put('train_car', -5, -14).put('train_car', 5, -2).put('train_car', -5, 12); for (const z of [-20, -8, 6, 20]) b.put('iron_column', z % 4 ? 1.9 : -1.9, z); return b.put('flap_board', 0, -4).put('flap_board', 0, 14).put('corpse', 1, 9).put('meg_crate', 6, 14).put('nest', 5.4, -14).put('steamer_trunk', 5, 9).put('luggage_cart', -5, 1); }, { role: 'deep', minDepth: 5, features: { fog: 0.3 } }),
  ],
  loot: stock(['suitcase', 'desk', 'cabinet', 'crate', 'locker', 'vending', 'fridge', 'kitchen', 'nest', 'medkit'], {
    suitcase: [['component.cloth', 11, 0, 1, 2], ['junk.gold_watch', 4], ['food.sandwich', 7], ['junk.wall_clock', 3], ['junk.snow_globe', 5], ['tool.camera', 2], ['pack.backpack_hiker', 1, 3]], kitchen: [['food.bread', 9], ['water.coffee', 8], ['food.hot_soup', 3]], cabinet: [['junk.old_newspaper', 14], ['research.document_page', 14, 0, 1, 2]], locker: [['tool.lantern', 6], ['component.motor', 3]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 6, minDepth: 0, max: 6, when: 'always' }, { entity: 'entity.observer', weight: 0.8, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.stalker', weight: 0.5, minDepth: 6, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_185', docs: 3, hint: 'A platform ticket for a negative platform. The seats on Level 36 have a few down the back, the desks on Level 4 have one each at most, and one has been lying on the carpet of Level 0 the whole time.' },
  killEvent: { id: 'kill.level_185', text: 'Every board in the station clears at once and starts to turn. It settles, line by line, on a single departure, now, from here.' },
  radio: 'clear', megCache: 0.3, outpost: 0.4, scarcity: 0.25,
  canonNote: 'An endless station serving most other levels, lit through a skylight in its arched roof. Platforms count up on one side of the doors and down through the negatives on the other, in fours, with arches between, some bricked up and some with doors in. Flap boards list the next twenty and go blank to think about it. Trains leave whether or not they are finite. No creatures are recorded; the passengers are THRESHOLD\'s, and so is the fact that you cannot actually leave by rail.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-185',
};
