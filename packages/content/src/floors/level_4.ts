import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(4);

export const level_4: FloorDef = {
  id: 'floor.level_4', number: 4, name: 'Level 4', subtitle: 'Abandoned Office',
  status: 'active',
  summary: 'Empty offices, working vending machines, nothing hunting you. Bring furniture home while it lasts.',
  danger: 1, techEra: '1990s to 2000s office',
  palette: {
    wall: 0xb9bec2, wall2: 0x9aa3aa, floor: 0x6d757c, ceiling: 0xd3d6d6, trim: 0x59626a, accent: 0x4f7f93,
    light: 0xe6eef2, fog: 0xa9b1b6, fogDensity: 0.02, ambient: 0.5,
    grade: { tint: 0xe4ecf0, sat: 0.65, contrast: 1 },
    wallTex: 'panel', floorTex: 'carpet', ceilTex: 'droptile',
  },
  ambience: { hum: 0.5, hvac: 0.6, drip: 0, wind: 0.05, machinery: 0.1, water: 0, tone: 60, reverb: 0.25, footstep: 'carpet', oneshots: ['phone', 'creak', 'elevator', 'distant_steps'] },
  quirks: ['safe'],
  rooms: { min: 18, max: 22 }, runSeconds: 1200, powerCost: 15,
  modules: [
    room('threshold', 'Lift Lobby', [10, 10, 2.8], 'n0 s0 e1 w1', b => b
      .put('reception_desk', -2.8, -2.6, 1).put('office_chair', -4, -2.6, 1).put('phone', -2.8, -1.9, 1, { y: 1.1 })
      .wall('n', 'plant', [-1.6, 1.6]).wall('n', 'corkboard', 3).wall('e', 'water_cooler', -2.2).wall('e', 'couch', -3.8)
      .put('rug', 0, 0.8).put('table', 3, 3.6).put('papers', 3, 3.6, 0, { y: 0.75 }).wall('s', 'armchair', [-3, -4.2]).wall('s', 'trash_can', 1.4)
      .wall('s', 'exit_sign', 0).wall('w', 'extinguisher', -4).lit(2, 2), { role: 'threshold' }),
    room('open_plan', 'Open-Plan Floor', [18, 16, 2.8], 'n-5 s5 e0 w3', b => {
      for (const x of [-6, -3, 3, 6]) b.pod(x, -2.4, x !== 3).pod(x, 3.4, x !== -6);
      b.wall('n', 'filing_cabinet', [0, 0.55, 1.1, 1.65]).wall('n', 'copier', 4).wall('n', 'whiteboard', 7)
        .wall('s', 'plant', [-8, 0]).wall('s', 'water_cooler', -1).wall('w', 'corkboard', -4).put('trash_can', 0.3, -2.4).put('papers', 0, 3)
        .put('extinguisher', 8.7, 7.6).lit(4, 3, {}, 7);
    }, { doc: true, weight: 1.6 }),
    room('corridor', 'Carpeted Corridor', [3, 9, 2.6], 'n0 s0 e2', b => b
      .wall('w', 'painting', [-2.5, 0.5]).wall('w', 'plant', 3).wall('e', 'corkboard', -1).wall('w', 'extinguisher', -1.2).put('papers', 0.4, 1).wall('e', 'exit_sign', 2)
      .lit(1, 3, {}, 3), { weight: 1.4 }),
    room('corner', 'Corridor Corner', [8, 8, 2.6], 's-2 e-2', b => b
      .part(0, 0, 4, 0).part(0, 0, 0, 4).wall('n', 'filing_cabinet', [-3.4, -2.85]).wall('w', 'painting', -1).wall('w', 'plant', -3).wall('n', 'whiteboard', 0)
      .wall('n', 'trash_can', 1.6).put('papers', -1.5, 0.5).put('chair', -3.6, 1, 1).light(-2, -2).light(-2, 2).light(2, -2)),
    room('break_room', 'Break Room', [10, 8, 2.8], 'w0 s2.5 e-1.5', b => b
      .wall('n', 'kitchen_counter', [-4, -2.35, -0.7]).wall('n', 'fridge', 0.6).wall('n', 'stove', 1.45).wall('n', 'vending_machine', [2.6, 3.7])
      .dining(-1.6, 0.3).dining(1.6, 0.3).wall('s', 'couch', -2.8).wall('s', 'trash_can', -4.6).wall('e', 'corkboard', 1.4).wall('e', 'water_cooler', 2)
      .put('monitor', -4, -3.6, 0, { y: 0.92 }).wall('w', 'extinguisher', 3).lit(2, 2), { doc: true, weight: 1.2 }),
    room('conference', 'Conference Room', [11, 7, 2.8], 'w-2 e2 s-3', b => {
      b.row('table', -2.1, 0, 1.4, 0, 4);
      for (let x = -2.4; x <= 2.4; x += 1.2) b.put('office_chair', x, -0.9).put('office_chair', x, 0.9, 2);
      b.wall('n', 'whiteboard', [-1, 1.2]).wall('n', 'plant', 4.8).wall('s', 'tv', 1, { y: 0.9 }).put('phone', 0, 0, 0, { y: 0.75 }).put('papers', -1.6, 0.1, 0, { y: 0.75 })
        .wall('s', 'water_cooler', 4.8).lit(3, 1);
    }),
    room('corner_office', 'Corner Office', [7, 6, 2.8], 's-1.5 w-1', b => b
      .desk(1.6, -1.4, 0).wall('n', 'bookshelf', [-2.6, -1.4]).wall('n', 'painting', 1.6).wall('e', 'filing_cabinet', [0.6, 1.2]).wall('e', 'couch', -1.8)
      .put('rug', 0.4, 1).put('chair', 0.8, 0.6, 2).put('chair', 2.2, 0.6, 2).wall('s', 'plant', 3).put('desk_lamp', 1, -1.5, 0, { y: 0.75 }).wall('w', 'floor_lamp', 2.6).wall('s', 'trash_can', 0.6)
      .lit(2, 1)),
    room('copy_room', 'Copy and Mail Room', [7, 7, 2.6], 'n2 w1.5', b => b
      .wall('e', 'copier', [-0.6, 0.8]).wall('s', 'shelf', [-2.6, -1.35, -0.1]).wall('n', 'filing_cabinet', [-3.1, -2.5, -1.9]).wall('w', 'cardboard_boxes', -1.2)
      .put('table', 0.4, -0.2).put('papers', 0.4, -0.2, 0, { y: 0.75 }).put('papers', 1.6, 1.8).wall('s', 'trash_can', 1.4).wall('s', 'cardboard_boxes', 2.6).wall('w', 'corkboard', -2.8)
      .lit(2, 1, {}, 2)),
    room('server_closet', 'Server Room', [9, 8, 2.8], 'w0 e0', b => b
      .grid('machine_block', [-1.4, 1.4], [-2.2, 2.2], 1).wall('n', 'electrical_panel', [-3, 0, 3]).wall('s', 'workbench', -3.2).wall('s', 'cable_coil', [3.2, 4]).wall('n', 'shelf', 3.8)
      .wall('s', 'toolbox', -3.2, { y: 0.95 }).put('monitor', -3.8, 3.5, 2, { y: 0.95 }).wall('s', 'extinguisher', 2.5).wall('n', 'vent', -4, { y: 2 }).lit(3, 1, { color: 0xbfe6ff }, 3), { weight: 0.8 }),
    room('stockroom', 'Stationery Stockroom', [8, 9, 2.8], 'n-2 s2', b => b
      .row('shelf', 0.2, -2.6, 1.3, 0, 3).row('shelf', -3.2, 0, 1.3, 0, 4).row('shelf', -3.2, 2.5, 1.3, 0, 3)
      .wall('e', 'locker', [1.4, 2, 2.6]).wall('w', 'cardboard_boxes', [-1.6, 3.7]).put('pallet', 2.4, 0.2).put('cardboard_boxes', 3.4, -4).wall('n', 'toolbox', 0.5).lit(2, 2, {}, 4)),
    room('atrium', 'Two-Storey Atrium', [22, 18, 5.4], 'n-6 s6 e-4 w4', b => {
      b.grid('pillar', [-6, 6], [-4, 4]).put('reception_desk', 0, -5).put('office_chair', 0, -6, 0).put('monitor', -0.6, -5, 2, { y: 1.1 }).put('meg_banner', 0, -8.9, 0, { y: 3 })
        .lounge(-2.6, 0.6, 1, false).lounge(2.6, 0.6, 3, false).put('table', 0, 0.6, 1).wall('n', 'vending_machine', [4, 5.1]).wall('n', 'plant', [-10.4, 10.4]).wall('s', 'plant', [-10.4, 10.4, 0])
        .wall('s', 'bench', [-6, -3]).wall('e', 'phone_booth', 3).wall('e', 'painting', 0, { y: 2 }).wall('w', 'copier', -5).wall('w', 'water_cooler', 0).put('papers', 5, 6).lit(4, 3);
    }, { doc: true, weight: 0.8, minDepth: 1 }),
    room('meg_cache', 'M.E.G. Supply Drop', [7, 7, 2.8], 's0 e-1.5', b => b
      .put('meg_crate', -1.8, -1.6).put('meg_crate', -0.5, -1.6).put('meg_table', -2.4, 1.2, 1).wall('n', 'meg_banner', -1).put('radio_set', -2.4, 1, 1, { y: 0.75 })
      .wall('n', 'shelf', 2.6).put('sleeping_bag', 2.4, 1.6).put('backpack_abandoned', 1.4, 2.7).wall('w', 'medkit_wall', -1).put('desk_lamp', -2.4, 1.7, 1, { y: 0.75 }).wall('n', 'filing_cabinet', -3.1).put('papers', 0, 1).lit(1, 2), { role: 'cache' }),
    room('meg_outpost', 'M.E.G. Reading Room', [14, 12, 3], 'n3 s-3 w2', b => b
      .put('meg_table', -3, -1.5).put('meg_table', -1.4, -1.5).put('meg_crate', 4, 0, 1).put('meg_crate', 5.2, 0, 1).wall('n', 'meg_banner', [-3, 0]).wall('n', 'bookshelf', [-6, -4.8, -1.6])
      .put('sleeping_bag', 5.9, 3.4).put('sleeping_bag', 4.7, 3.4).put('sleeping_bag', 3.5, 3.4).wall('s', 'locker', [-6.5, -5.9, -5.3]).wall('s', 'couch', 0.6).wall('e', 'whiteboard', -3).wall('e', 'medkit_wall', -1)
      .put('radio_set', -3.2, -1.5, 0, { y: 0.75 }).put('chair', -3, -0.7, 2).put('chair', -1.4, -0.7, 2).wall('e', 'water_cooler', -4.6).deskAt('w', -3).wall('w', 'corkboard', -3).lit(3, 2), { role: 'outpost', doc: true }),
    room('late_meeting', 'The Three O\'Clock Meeting', [9, 7, 2.8], 'w0 e-1', b => b
      .part(-1, -3.5, -1, -1.2).put('table', 1.2, 0.6).put('office_chair', 0.8, -0.3).put('office_chair', 1.6, -0.3).put('office_chair', 0.8, 1.5, 2).put('office_chair', 1.6, 1.5, 2)
      .put('mattress', -3.4, -2.3).wall('n', 'anomaly_clock', 1.2, anomaly('wrong_clock')).wall('n', 'whiteboard', -2.8).put('phone', 1.2, 0.6, 0, { y: 0.75 }).put('papers', 1.7, 0.6, 0, { y: 0.75 })
      .wall('s', 'plant', -4).wall('s', 'filing_cabinet', [-2.6, -2]).lit(2, 1, {}, 2), { role: 'anomaly', minDepth: 2 }),
    room('records', 'Flooded Records Hall', [15, 12, 2.8], 'n0 s-4 e3', b => {
      for (const z of [-3.2, -0.4, 2.6]) b.row('filing_cabinet', -6.6, z, 0.55, 0, 8).row('filing_cabinet', 0.6, z, 0.55, 0, 8);
      b.wall('s', 'desk', 2).wall('s', 'desk_lamp', 2, { y: 0.75 }).put('corpse', 3.4, 4).put('papers', -1.2, 1).put('papers', -1, -2).wall('w', 'mattress', 4.6).wall('n', 'cardboard_boxes', [-6, 6]).lit(3, 2, {}, 2);
    }, { role: 'deep', minDepth: 5, features: { water: { depth: 0.15 }, fog: 0.1 } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['blueprint.outlet_strip', 1, 1], ['blueprint.extension_cord', 1], ['key.level_0', 1.2, 3], ['key.level_1', 1.2, 3]]),
    cabinet: loot(BASE.cabinet, [['blueprint.first_aid', 1, 2], ['key.level_0', 1.4, 3], ['key.level_2', 1.2, 4]]),
    locker: loot(BASE.locker, [['weapon.fire_axe', 0.6, 3], ['pack.rig_basic', 5], ['key.level_1', 1.5, 3], ['key.level_5', 1.5, 4]]),
    crate: loot(BASE.crate, [['water.almond', 6], ['tech.greek_fire', 1, 3], ['cable.extension', 2], ['cable.outlet_strip', 1.5, 2], ['component.electronics', 2, 2]]),
    vending: loot(BASE.vending, [['water.almond', 11]]),
    fridge: loot(BASE.fridge, [['water.almond', 4], ['food.apple', 9]]),
    toolbox: loot(BASE.toolbox, [['cable.extension', 4], ['component.electronics', 3], ['tech.greek_fire', 0.8, 4]]),
    kitchen: loot(BASE.kitchen, [['water.almond', 3]]),
    medkit: loot(BASE.medkit),
    suitcase: loot(BASE.suitcase, [['tool.camera', 3], ['pack.backpack_school', 4]]),
    corpse: loot(BASE.corpse, [['key.level_2', 4, 4], ['key.level_5', 4, 4]]),
    floor: loot(BASE.floor, [['junk.mug', 5]]),
    meg: loot(BASE.meg, [['water.almond', 14, 0, 1, 3], ['key.level_0', 2], ['key.level_1', 2, 2], ['key.level_5', 1.5, 3], ['tool.camera', 2]]),
  },
  spawns: [],
  unlock: { key: null, docs: 0, hint: 'The selector already holds this frequency. Somebody wanted you to have it.' },
  killEvent: { id: 'kill.level_4', text: 'Every phone on the floor rings once, and the last thing you hear is your own voice thanking you for holding.' },
  radio: 'clear', megCache: 0.6, outpost: 0.35, scarcity: 0.25,
  canonNote: 'A mostly empty office complex known as one of the safer levels: few entities, dependable almond water, some greek fire, and a long-standing presence of organised explorers.',
  wikiUrl: wiki(4),
};
