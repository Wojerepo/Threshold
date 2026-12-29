import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(33);
export const level_33: FloorDef = {
  id: 'floor.level_33', number: 33, name: 'Level 33', subtitle: 'The Dead Mall', status: 'active',
  summary: 'Shuttered shops and dry fountains, kept clean near the way in. Every concourse further on is a little wetter, a little darker and a little more alive.',
  danger: 3, techEra: '1980s to 1990s retail',
  palette: { wall: 0xd2c4aa, wall2: 0xb88a76, floor: 0xb9a88e, ceiling: 0xd8d0bc, trim: 0x7d6a58, accent: 0x4a8a8a, light: 0xfff0d2, fog: 0x575040, fogDensity: 0.024, ambient: 0.42, grade: { tint: 0xfff4e2, sat: 0.88, contrast: 1.05 }, wallTex: 'panel', floorTex: 'tile', ceilTex: 'droptile' },
  ambience: { hum: 0.5, hvac: 0.35, drip: 0.25, wind: 0.05, machinery: 0.05, water: 0.1, tone: 64, reverb: 0.75, footstep: 'tile', oneshots: ['distant_steps', 'elevator', 'phone', 'creak', 'splash'] },
  quirks: ['blackouts'], rooms: { min: 24, max: 34 }, runSeconds: 1260, powerCost: 42,
  modules: [
    room('threshold', 'East Entrance', [16, 12, 4.4], 'n0 s0 w2', b => b.wall('n', 'shop_shutter', [-5, 5]).wall('e', 'shop_shutter', 0).put('planter', -3.4, 2.4).put('bench', -3.4, 3.4, 0).put('shopping_cart', 5.4, 3.6, 1).put('shopping_cart', 6.1, 3.6, 1).wall('s', 'phone_booth', -6.4).put('trash_can', 3, -3).lit(3, 2, { kind: 'panel' }, 6), { role: 'threshold' }),
    room('concourse', 'Lower Concourse', [12, 26, 5], 'n0 s0 e-7 w7', b => b.along('w', 'shop_shutter', -10, 3, 3.3).along('e', 'shop_shutter', -2.6, 10, 3.3).put('planter', 0, -6, 1).put('planter', 0, 6, 1).put('bench', 1.4, -6, 1).put('bench', -1.4, 6, 3).put('mannequin', 4.6, 0.4, 3).put('trash_can', -2, 0).lit(2, 5, { kind: 'panel' }, 4), { doc: true, weight: 2.2 }),
    room('atrium', 'Fountain Atrium', [24, 22, 8], 'n-7 s7 e0 w0', b => b.put('escalator', -7, -3).put('escalator', -5.2, -3).grid('planter', [-8, 8], [6.4]).put('dead_tree', 6, -5).put('bench', 5.6, 4.6, 3).put('bench', -4.6, 5, 1).wall('n', 'shop_shutter', [0, 4, 8]).wall('s', 'shop_shutter', [-8, -4, 0]).wall('n', 'neon_sign', 4, { y: 3.4 }).put('meg_banner', 9, 10.9, 2).lit(4, 3, { kind: 'panel', intensity: 1.2, y: 7.4 }, 5), { doc: true, weight: 0.9, features: { water: { depth: 0.4, rect: { x: 0.6, z: 0, w: 6, d: 6 } } } }),
    room('food_court', 'Food Court', [20, 16, 4], 'n-5 w0 s6', b => b.wall('n', 'kitchen_counter', [0, 1.65, 3.3, 5, 6.65]).wall('n', 'fridge', 8.6).wall('n', 'neon_sign', [1, 6]).dining(-5, 0, 0, 'round_table').dining(-1, 0, 0, 'round_table').dining(3, 0, 0, 'round_table').dining(-5, 4, 0, 'round_table').dining(-1, 4, 0, 'round_table').wall('e', 'vending_machine', [0, 1.1]).put('trash_can', 6, 3).put('planter', -8, 5, 1).lit(4, 2, { kind: 'panel' }, 4), { doc: true, weight: 1.2 }),
    room('department_store', 'Department Store', [18, 15, 3.8], 's0 e-4 w4', b => b.grid('mannequin', [-5, -2, 1, 4], [-4, 1]).row('wardrobe', -5.4, -1.8, 2, 0, 4).put('couch', 5.6, 4.6, 2).bed('n', -6).bed('n', -3).wall('n', 'dresser', [1, 2.4, 3.8]).put('reception_desk', 1, 4.6).wall('w', 'curtain', -3).put('shopping_cart', -5, 4.6).lit(3, 3, { kind: 'panel' }, 4), { weight: 1.2 }),
    room('hardware_shop', 'Hardware Shop', [11, 10, 3.2], 'w0 s2', b => b.along('n', 'shelf', -4.6, 4.6, 1.3).row('shelf', -2.6, 0, 1.3, 0, 4).wall('e', 'shelf', [0, 1.4]).wall('s', 'workbench', -2.6).wall('s', 'toolbox', -2.6, { y: 0.95 }).put('shopping_cart', 3, 1.6).lit(2, 2, { kind: 'panel' }, 3), { weight: 1.1 }),
    room('toy_shop', 'Toy Shop', [10, 9, 3.2], 'n0 e2', b => b.along('w', 'video_shelf', -3, 3, 1.5).wall('s', 'video_shelf', [-1.6, 0]).put('balloons', 3.6, -3).put('standee', 2.4, 3.4, 2).put('party_table', 1, -0.6).put('trash_can', 4, 3.6).put('rug', 1, 1).lit(2, 1, { kind: 'panel' }, 2)),
    room('service_corridor', 'Service Corridor', [3.4, 18, 3], 'n0 s0 w4', b => b.wall('e', 'locker', [-6, -5.4]).stack('cardboard_boxes', 1, 3, 2, 1).wall('e', 'electrical_panel', 0).wall('w', 'extinguisher', -3).put('shopping_cart', -1, -2).pipes('e').put('trash_can', 1.2, 7).lit(1, 4, { kind: 'bulb' }, 3), { weight: 1.6 }),
    room('flooded_wing', 'Flooded Wing', [14, 20, 4], 'n0 s-3 e5', b => b.along('w', 'shop_shutter', -7, 6, 3.3).wall('e', 'shop_shutter', [-6, -2.6]).put('planter', 1, -4, 1).put('mannequin', 2.4, 2.6).put('shopping_cart', -3, 5).put('mushroom_glow', 5, 8).put('mushroom_glow', -5.6, -8.4).lit(2, 3, { kind: 'panel', intensity: 0.7 }, 2), { minDepth: 3, doc: true, features: { water: { depth: 0.45, dark: true } } }),
    room('overgrown_court', 'Overgrown Court', [18, 16, 5], 'w0 n4', b => b.grid('hedge', [-5, 5], [-4, 4]).scatter('mushroom_glow', 6).put('dead_tree', 0, -2).put('escalator', 6.6, 0).wall('s', 'shop_shutter', [-5, 0]).put('nest', -2, 4).scatter('wheat', 8).lit(2, 2, { kind: 'panel', intensity: 0.5, flicker: 0.5 }), { minDepth: 4, doc: true, features: { fog: 0.2 } }),
    room('fitting_rooms', 'Fitting Rooms', [10, 8, 3], 's0 w-1', b => { for (const x of [-1.6, 0.4, 2.4]) b.part(x, -4, x, -1.6); b.wall('n', 'curtain', [-0.6, 1.4, 3.6]).put('mannequin', -0.6, -2.6).put('door_nowhere', 1.4, 0.8, 0, anomaly('door_nowhere')).put('armchair', -3.6, 2.6, 1).wall('e', 'painting', 1).lit(1, 1, { kind: 'panel', flicker: 0.4 }); }, { role: 'anomaly', minDepth: 3 }),
    room('last_anchor', 'The Furthest Store', [20, 17, 4.4], 'n-6 e3', b => b.scatter('mannequin', 14).put('escalator', 0, 0).put('corpse', 6, 5).put('corpse', -6, 4, 1).put('nest', 7, -6).wall('s', 'dresser', [-6, 0]).scatter('mushroom_glow', 6).light(0, 0, { kind: 'panel', intensity: 0.35, flicker: 0.8 }), { role: 'deep', minDepth: 5, features: { fog: 0.3, water: { depth: 0.2, dark: true } } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'vending', 'fridge', 'kitchen', 'dresser', 'toolbox', 'nest', 'suitcase'], {
    dresser: [['junk.gold_watch', 5], ['component.cloth', 16, 0, 1, 3], ['junk.jewelry', 2, 2]], crate: [['tool.rope', 3], ['tool.chalk', 4, 0, 1, 2], ['power.battery', 7, 0, 1, 2]], cabinet: [['junk.toy', 12], ['component.electronics', 5]], toolbox: [['weapon.hammer', 5], ['component.fasteners', 9, 0, 1, 3]], locker: [['weapon.baton', 4, 1], ['tool.flashlight', 6]],
  }),
  spawns: [
    { entity: 'entity.hound', weight: 3, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 2.5, minDepth: 2, max: 2, when: 'lowSanity' }, { entity: 'entity.skin_stealer', weight: 1.5, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.smiler', weight: 3, minDepth: 3, max: 2, when: 'dark' },
    { entity: 'entity.false_puddle', weight: 2.5, minDepth: 3, max: 2, when: 'water' }, { entity: 'entity.window', weight: 1.5, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.troglosidae', weight: 1.5, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_33', docs: 13, hint: 'A shutter key on a plastic coil, taken from a car on Level 11 or a till drawer on Level 1.' },
  killEvent: { id: 'kill.level_33', text: 'The tannoy thanks you for shopping, and reads out your name with the time you were last seen.' },
  radio: 'distorted', megCache: 0.35, outpost: 0.2, scarcity: 0.3,
  canonNote: 'An empty shopping mall, mostly gated shops, that decays with distance: standing water, failing lights, mould and weeds, with unease and entities growing to match. Hounds and Dullers near the entrance, Smilers once the lights go.',
  wikiUrl: wiki(33),
};
