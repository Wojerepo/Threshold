import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(0);

export const level_0: FloorDef = {
  id: 'floor.level_0', number: 0, name: 'Level 0', subtitle: 'The Lobby',
  status: 'active',
  summary: 'Yellow rooms without end. You will lose sight of each other here, and there is almost nothing to eat.',
  danger: 2, techEra: 'Undated commercial interior',
  palette: {
    wall: 0xc9b458, wall2: 0xb39d48, floor: 0x9a8650, ceiling: 0xd9d2ae, trim: 0x8f7c3c, accent: 0xe8d98a,
    light: 0xfff3b8, fog: 0xbfae62, fogDensity: 0.035, ambient: 0.48,
    grade: { tint: 0xfff0b0, sat: 0.9, contrast: 0.95 },
    wallTex: 'wallpaper', floorTex: 'carpet', ceilTex: 'droptile',
  },
  ambience: { hum: 1, hvac: 0.3, drip: 0.05, wind: 0, machinery: 0, water: 0, tone: 120, reverb: 0.3, footstep: 'carpet', oneshots: ['distant_steps', 'knock', 'whisper', 'creak'] },
  quirks: ['isolation', 'fast_shift'],
  rooms: { min: 22, max: 30 }, runSeconds: 1080, powerCost: 25,
  modules: [
    room('threshold', 'First Yellow Room', [10, 9, 2.6], 'n0 s2 e1 w-1', b => b
      .part(-1.5, 1.5, -1.5, 4.5).wall('n', 'exit_sign', 0).put('chair', 2.6, -3.4, 2).put('chair', 3.3, -3.5, 1).wall('w', 'corkboard', 2.5).put('papers', -3, 1.8).put('papers', 1, 0.2)
      .wall('e', 'vent', -2.5).wall('s', 'plant', -4.6).wall('n', 'trash_can', -2).put('backpack_abandoned', -3.8, 3.9).wall('s', 'phone', 4).put('cardboard_boxes', 4.3, 3.6).lit(3, 2, {}, 6), { role: 'threshold' }),
    room('pillar_hall', 'Wallpapered Columns', [20, 18, 2.6], 'n-4 s4 e0 w-5', b => {
      for (const x of [-7, -2.4, 2.4, 7]) for (const z of [-5, 0.5, 5.5]) b.part(x - 0.6, z, x + 0.6, z).part(x, z - 0.6, x, z + 0.6);
      b.scatter('papers', 4).scatter('chair', 3).wall('n', 'vent', [3, 8]).wall('s', 'desk', -7).wall('w', 'exit_sign', 3).wall('e', 'corkboard', 6).put('mattress', 4.6, -7.4, 1).put('trash_can', -9.4, 8.4).lit(5, 4, {}, 9);
    }, { doc: true, weight: 1.6 }),
    room('narrow_run', 'Narrow Run', [3, 10, 2.5], 'n0 s0', b => b
      .part(-1.5, 0, -0.6, 0).wall('e', 'vent', 2).wall('w', 'corkboard', -2.5).put('papers', 0.3, -2).wall('e', 'exit_sign', -3).put('chair', -1.1, 1, 1).wall('w', 'extinguisher', 3.6).put('trash_can', 1.2, 4).lit(1, 3, {}, 2), { weight: 1.3, features: { narrow: true } }),
    room('zigzag', 'The Zigzag', [9, 12, 2.6], 'n-3 s3', b => b
      .part(-4.5, -2.2, 1.8, -2.2).part(-1.8, 2, 4.5, 2).put('chair', 3.6, -4.8).put('chair', -3.8, 4.6, 1).put('papers', 0, 0).put('mattress', -3.6, 0).wall('e', 'vent', 0).wall('w', 'corkboard', -4)
      .wall('e', 'filing_cabinet', 4).wall('s', 'plant', -4).wall('n', 'trash_can', 2).put('phone', 3.9, 5.6).lit(2, 3, {}, 5), { weight: 1.3 }),
    room('half_rooms', 'Half-Walled Maze', [16, 14, 2.6], 'n5 s-5 w0 e3', b => b
      .part(-5, -7, -5, -2.4).part(-5, -2.4, -1.4, -2.4).part(1, -4.5, 1, 1).part(1, 1, 5, 1).part(-5.5, 2.4, -1.2, 2.4).part(-1.2, 2.4, -1.2, 4.8).part(4, 3.8, 4, 7)
      .put('table', -6.6, -5, 1).put('chair', -5.6, -5, 3).put('desk', 2.4, 0.4, 2).put('office_chair', 2.4, -0.4).wall('e', 'filing_cabinet', [-2, -2.6]).put('mattress', -3, 3.7, 1).put('papers', 3, 5).put('papers', -3, -4)
      .wall('n', 'vent', -2).put('water_cooler', -1.6, 6.6, 2).wall('s', 'trash_can', 2).put('plant', 7.4, 6.5).lit(4, 3, {}, 5), { doc: true, weight: 1.5 }),
    room('meeting_place', 'Room Set for Nobody', [10, 10, 2.6], 's0 e-2', b => {
      for (const x of [-3, -1.8, -0.6, 0.6, 1.8]) for (const z of [-1.6, -0.2, 1.2]) b.put('chair', x, z, 2);
      b.wall('n', 'whiteboard', -0.6).put('table', -0.6, -3.7).put('tv', -0.6, -3.7, 0, { y: 0.75 }).wall('w', 'corkboard', 2).put('papers', 3.4, 2).wall('s', 'plant', [-4.5, 4.5]).lit(2, 3, {}, 4);
    }, { weight: 0.8 }),
    room('damp_corner', 'Damp Corner', [8, 7, 2.5], 'n2 w1.5', b => b
      .part(0, 0.4, 0, 3.5).put('drain', 2, 2).wall('s', 'mattress', 2.4).put('papers', -2, 2).put('cardboard_boxes', 3.4, 0).stack('cardboard_boxes', 3.4, 3, 2).wall('w', 'vent', -2).put('chair', -3.6, -2.9)
      .wall('n', 'shelf', -2.6).wall('s', 'trash_can', -3).put('phone', -1, 3.2).lit(2, 1, {}, 2), { features: { water: { depth: 0.05, rect: { x: 2, z: 1.8, w: 3.6, d: 3 } } } }),
    room('office_echo', 'Something Like an Office', [12, 9, 2.6], 'e-2 w2 s-3', b => b
      .deskAt('n', -4, false).deskAt('n', -1.6, false).desk(2.4, 0.6, 1).wall('n', 'filing_cabinet', [1, 1.55, 2.1]).wall('n', 'copier', 4).put('cubicle_wall', 0.4, 0, 1).put('cubicle_wall', 0.4, 1.8, 1).wall('s', 'plant', 5).wall('s', 'corkboard', 1)
      .wall('e', 'water_cooler', 2.4).put('papers', -2, 2).put('trash_can', 3.6, 3.8).lit(3, 2, {}, 4)),
    room('storage_nook', 'Cardboard Nook', [6, 6, 2.5], 'n1.5 s-1.5', b => b
      .stack('cardboard_boxes', -2.2, -2.4, 2).wall('w', 'shelf', -0.6).wall('e', 'shelf', 1.2).stack('cardboard_boxes', 2.3, 2.5, 2).put('rug', 0, 0, 1).put('mattress', 0.6, 0.4).put('papers', -0.8, 1).wall('e', 'locker', 0).put('floor_lamp', -2.7, 0.4).lit(1, 1), { minDepth: 1 }),
    room('long_yellow', 'Long Yellow Hall', [5, 18, 2.6], 'n-1 s1 e0', b => b
      .part(-2.5, -4.5, -0.9, -4.5).part(0.9, -2.4, 2.5, -2.4).part(-2.5, 1.8, -0.9, 1.8).part(0.9, 4.6, 2.5, 4.6).wall('w', 'couch', -2).wall('w', 'plant', 0).wall('w', 'chair', [4, 5]).wall('e', 'vent', [-6, 6]).wall('e', 'desk', 3.2).put('papers', 0, -5).put('papers', 0.6, 6)
      .wall('w', 'corkboard', 7).lit(1, 6, {}, 4), { doc: true, weight: 1.2 }),
    room('wrong_side', 'Room You Were Just In', [9, 9, 2.6], 'n0 s0', b => b
      .part(-2.6, -1, -2.6, 2.4).part(2.6, -2.4, 2.6, 1).put('anomaly_tear', 0, 0, 0, anomaly('phenomenon_15')).put('chair', -3.8, 0, 1).put('chair', 3.8, 0, 3).put('papers', -3.6, 2).put('papers', 3.6, -2).wall('w', 'corkboard', 0).wall('e', 'corkboard', 0)
      .put('backpack_abandoned', 3.8, 3.8).put('backpack_abandoned', -3.8, -3.8, 2).wall('n', 'desk', 3.2).wall('s', 'desk', -3.2).lit(2, 2, {}, 2), { role: 'anomaly', minDepth: 2 }),
    room('door_flat', 'Door Against the Wallpaper', [8, 8, 2.6], 'w0 e2 s-2', b => b
      .put('door_nowhere', 0, -2.4, 0, anomaly('asymmetric_door')).wall('n', 'exit_sign', 0).put('chair', 1.6, -1, 3).put('chair', -1.6, -1, 1).put('papers', 0, -0.8).put('phone', 3.2, -3.4).wall('n', 'plant', [-3, 3]).wall('s', 'filing_cabinet', [1.5, 2.1])
      .put('mattress', 0.6, 2.4, 1).lit(2, 2, {}, 3), { role: 'anomaly', minDepth: 3 }),
    room('manila', 'The Manila Room', [12, 11, 2.7], 'n0 e-3', b => b
      .part(-3, -5.5, -3, -1.5).desk(1, 1.6, 0, {}, false).wall('w', 'bookshelf', [0.5, 1.7, 2.9]).wall('s', 'filing_cabinet', [-3, -2.4, -1.8, -1.2]).put('corpse', -4.5, -3.6).put('backpack_abandoned', -4, -2.2).put('desk_lamp', 0.4, 1.5, 0, { y: 0.75 })
      .wall('e', 'couch', 1.6).put('rug', 1, 3.2).wall('s', 'locker', [3, 3.6]).wall('n', 'graffiti', 3).put('papers', -1, 0).put('papers', 2.6, -1).wall('w', 'water_cooler', -4.6).lit(2, 2, {}, 4), { role: 'deep', doc: true, minDepth: 5, weight: 0.8 }),
    room('unlit', 'Where the Hum Stops', [14, 12, 2.6], 's0 w-3 n4', b => b
      .part(-3, -2, 3, -2).part(-3, -2, -3, 2).part(3, 0.6, 3, 4).put('corpse', 0, 0.4, 1).put('chair', 1.6, 0).put('chair', 5.4, 3, 3).scatter('papers', 4).put('cardboard_boxes', -6, 4.8).put('shelf', 6.6, -1, 3).wall('w', 'vent', 2).wall('e', 'locker', 4).put('mattress', -5.6, 1.4)
      .light(5, -4, { flicker: 0.9, intensity: 0.4 }), { role: 'deep', minDepth: 6, features: { dark: true } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['food.granola_bar', 1.5], ['food.candy_bar', 1.5], ['junk.paperclips', 20], ['key.level_1', 1.5, 3], ['key.level_37', 1.2, 2], ['blueprint.extension_cord', 0.8, 3]]),
    cabinet: loot(BASE.cabinet, [['junk.vhs_tape', 7], ['key.level_1', 1.5, 3]]),
    locker: loot(BASE.locker, [['food.chips', 1], ['tool.video_camera', 1.5, 4], ['key.level_2', 1, 5]]),
    crate: loot(BASE.crate, [['food.canned_beans', 2], ['food.crackers', 1.5], ['water.clean_bottle', 1], ['component.cloth', 9, 0, 1, 2], ['junk.old_newspaper', 9], ['junk.vhs_tape', 5]]),
    suitcase: loot(BASE.suitcase, [['food.candy_bar', 2], ['tech.radio', 1.5], ['water.almond', 1, 3]]),
    corpse: loot(BASE.corpse, [['water.almond', 1.5], ['key.level_1', 4, 4], ['key.level_2', 2, 5]]),
    floor: loot(BASE.floor, [['food.spoiled_mush', 1], ['water.dirty_bottle', 1]]),
  },
  spawns: [
    { entity: 'entity.duller', weight: 3, minDepth: 3, max: 1, when: 'lowSanity' },
    { entity: 'entity.faceling', weight: 1, minDepth: 4, max: 1, when: 'late' },
    { entity: 'entity.smiler', weight: 1.5, minDepth: 4, max: 1, when: 'dark' },
  ],
  unlock: { key: 'item.key.level_0', docs: 1, hint: 'Office paperwork on Level 4 keeps quoting a suite number that has no floor. Check desks and filing cabinets well away from the door.' },
  killEvent: { id: 'kill.level_0', text: 'The hum climbs until it is the only thing left in your head, and then the wallpaper has one more stain in it.' },
  radio: 'blocked', megCache: 0, outpost: 0, scarcity: 0.85,
  canonNote: 'Endless randomly divided yellow rooms with damp carpet and buzzing fluorescent light. Phenomenon 15 keeps wanderers from meeting, radios carry only static, and supplies are close to nonexistent.',
  wikiUrl: wiki(0),
};
