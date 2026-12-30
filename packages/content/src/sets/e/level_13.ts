import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(13);
const tube = { kind: 'panel', intensity: 0.72 } as const, lamp = { kind: 'bulb', color: 0xffd9a0, intensity: 0.8 } as const;
/** Front doors down both sides, about one flat to every three metres. */
const landing = (b: RoomBuilder, from: number, to: number, skip: number[] = []) => { for (let z = from; z <= to; z += 3) { if (!skip.some(s => Math.abs(s - z) < 1.4)) b.wall('w', 'flat_door', z); if (!skip.some(s => Math.abs(s - z - 1.5) < 1.4)) b.wall('e', 'flat_door', z + 1.5); } return b; };

export const level_13: FloorDef = {
  id: 'floor.level_13', number: 13, name: 'Level 13', subtitle: 'The Boiling Frogs', status: 'active',
  summary: 'A block of flats, two hundred and ninety floors at the last count, with a sofa and a full fridge behind every door. It is warm and there is nothing wrong. People who sit down here tend to go on sitting.',
  danger: 2, techEra: 'Municipal housing, about 1968',
  palette: { wall: 0xe2e4da, wall2: 0xa9c0ae, floor: 0xb09468, ceiling: 0xd4dcda, trim: 0x7d8f82, accent: 0xb8583a, light: 0xe6efdc, fog: 0x4c4f48, fogDensity: 0.02, ambient: 0.36, grade: { tint: 0xf6f8ee, sat: 0.86, contrast: 1.05 }, wallTex: 'panel', floorTex: 'wood', ceilTex: 'plaster' },
  ambience: { hum: 0.55, hvac: 0.25, drip: 0.15, wind: 0, machinery: 0.1, water: 0, tone: 52, reverb: 0.35, footstep: 'wood', oneshots: ['elevator', 'tv', 'knock', 'distant_steps', 'phone', 'pipe'] },
  quirks: ['sanity_drain', 'blackouts'], rooms: { min: 22, max: 32 }, runSeconds: 1200, powerCost: 28,
  modules: [
    room('threshold', 'Fourth Landing', [12, 11, 3.7], 'n0 s0 w-3', b => b.wall('e', 'lift_doors', [-3, -0.8]).put('tower_stairs', -4.6, 2.8).wall('n', 'meter_cupboard', [3.6, 4.7]).wall('s', 'flat_door', 3).wall('n', 'flat_door', -3.4).put('planter', 4.6, 3.4, 1).put('backpack_abandoned', 1.8, -4.8).lit(2, 2, tube), { role: 'threshold' }),
    room('landing', 'Landing', [3.6, 27, 2.7], 'n0 s0 w0', b => landing(b, -12, 11, [0]).wall('e', 'shoe_row', [-6, 6]).wall('w', 'shoe_row', -4.6).put('drying_rack', 1.1, -2.4, 1).wall('e', 'extinguisher', 1.8).lit(1, 5, tube, 3), { weight: 2.6, doc: true }),
    room('s_bend', 'The Bend in the Corridor', [16, 14, 2.7], 'n-6 s6', b => b.part(-8, -2.4, 4.6, -2.4).part(-4.6, 2.4, 8, 2.4).wall('n', 'flat_door', [-2.6, 1, 4.4]).wall('s', 'flat_door', [2.4, -1.2, -5]).put('flat_door', -3, -2.2).put('flat_door', 1, -2.2).put('flat_door', 3, 2.2, 2).put('flat_door', -1, 2.2, 2).put('meter_cupboard', 7.76, -5.6, 3).put('shoe_row', -1.4, 0.5).put('papers', 6, 0).lit(3, 3, { ...tube, intensity: 0.6 }, 4), { weight: 1.6, doc: true }),
    room('front_room', 'Somebody\'s Front Room', [7.6, 7.4, 2.6], 's0 e2', b => b.lounge(-1.4, -2.8).wall('w', 'bookshelf', [-2.4, -1.2]).wall('w', 'armchair', 0.6).wall('n', 'dresser', 0.9).wall('n', 'painting', [-1.4, 2.6]).put('round_table', 2.6, -1.6).put('chair', 2.6, -0.7, 2).put('chair', 1.6, -1.6, 1).wall('w', 'plant', 2.2).put('floor_lamp', -3, -3.1).wall('s', 'drying_rack', -2.4).put('shoe_row', 1.6, 3.4, 2).put('papers', -1.2, -0.2).lit(1, 1, lamp), { weight: 1.9 }),
    room('restocked_kitchen', 'The Fridge That Is Always Full', [6.4, 6.6, 2.6], 'w0 s1.6', b => b.wall('n', 'fridge', -2.6).along('n', 'kitchen_counter', -1.2, 0.6, 1.65).wall('n', 'stove', 1.7).wall('e', 'kitchen_counter', [-1.4, 0.3]).dining(-0.5, 0.7, 1).wall('s', 'trash_can', -0.2).wall('s', 'shelf', -2.2).wall('w', 'painting', -2).wall('e', 'drying_rack', 2.2).lit(1, 2, tube), { weight: 1.7, doc: true }),
    room('bedsit', 'Bedsit', [6.6, 6, 2.6], 'e0 n-2', b => b.bed('w', -0.6).wall('w', 'wardrobe', 2.2).wall('s', 'desk', 0.4).wall('s', 'monitor', 0.4, { y: 0.75 }).put('office_chair', 0.4, 1.7).put('rug', 0.4, -0.2).wall('n', 'dresser', 1.2).wall('n', 'tv', 1.2, { y: 1 }).wall('s', 'bookshelf', 2.4).put('suitcase', -0.6, -2.2).put('papers', -0.8, 1.4).lit(1, 1, lamp), { weight: 1.5 }),
    room('light_well', 'The Light Well', [23, 20, 23], 'n-8 s8 w0', b => {
      for (const x of [-3, 1.6, 6.2]) b.wall('n', 'balcony_stack', x); for (const x of [2.6, -2, -6.6]) b.wall('s', 'balcony_stack', x); for (const z of [-5.6, -1, 3.6]) b.wall('e', 'balcony_stack', z); for (const z of [-5, 5]) b.wall('w', 'balcony_stack', z);
      b.put('planter', -1, -1.5).put('planter', -1, 1.5).put('dead_tree', 2.4, 0).put('bench', -3.4, 0, 1).put('drying_rack', 5, 4.6).put('drying_rack', 5.6, -4.6, 1).put('trash_can', -7, -6).put('shopping_cart', -6.4, 5.6, 1).put('suitcase', 0.6, 5);
      return b.light(-5, -4, { kind: 'panel', y: 12, intensity: 2.2, range: 26, color: 0xdfeaf4 }).light(5, 4, { kind: 'panel', y: 12, intensity: 2.2, range: 26, color: 0xdfeaf4 }).light(-5, 5, { ...lamp, y: 3, kind: 'glow' }).light(6, -5, { ...lamp, y: 3, kind: 'glow' });
    }, { weight: 1.1, doc: true }),
    room('lift_lobby', 'Lift Lobby', [12, 9, 2.9], 's0 e0 w0', b => b.wall('n', 'lift_doors', [-4.4, -2.2, 0, 2.2, 4.4]).wall('s', 'lift_doors', [-3.6, 3.6]).put('bench', -3, 1.4, 2).put('trash_can', 2.8, 2.6).put('planter', 3, 0.4).wall('s', 'corkboard', 1.8).lit(3, 1, tube, 3), { weight: 1.2, doc: true }),
    room('stairwell', 'Stairwell', [8, 15, 6.4], 'n0 s0', b => b.put('tower_stairs', -2.6, -3.6).put('tower_stairs', 2.6, 3.8, 2).wall('e', 'pipe_vertical', -5).put('cardboard_boxes', 3.2, -5.6).put('mattress', -3, 4.6).pipes('e', 5.4).lit(1, 3, { kind: 'bulb', y: 3.6 }, 3), { weight: 1.3 }),
    room('wash_house', 'Wash House', [11, 9, 2.9], 'n-3 w1', b => b.along('e', 'machine_block', -2.6, 2.6, 2.6).grid('drying_rack', [-2, 0.4], [-1, 1, 3]).wall('s', 'shelf', -3.6).wall('n', 'workbench', 1.4).put('drain', 1.6, 0).wall('s', 'pool_bin', 2).lit(2, 1, tube, 2), { weight: 1 }),
    room('free_homes', 'Free Home Project, Floor 283', [16, 13, 2.9], 'n0 s-5 e3', b => { for (const z of [-3.6, 0, 3.6]) b.put('bunk_bed', -7.2, z).put('bunk_bed', -5.6, z).put('bunk_bed', 7.2, z < 0 ? -5 : z === 0 ? -1.2 : 5.2); return b.put('tarp_partition', -4.4, -3, 1).put('tarp_partition', -4.4, 0.4, 1).put('drying_rack', -2, 4.8).dining(0.6, 0, 0, 'party_table').put('stove', 3.8, -5.9).put('meg_crate', 2, 5.6).put('meg_table', 4.6, 5.6, 2).put('shoe_row', -1.6, -6, 0).put('shoe_row', 1.8, -6, 0).put('water_tank', -3, -5.6).wall('n', 'meg_banner', 3).put('sleeping_bag', -2, 2).put('sleeping_bag', 3, 2.8, 1).lit(3, 2, lamp); }, { role: 'outpost', minDepth: 2 }),
    room('two_chairs', 'Two Chairs and a Board', [9, 9, 2.7], 's0 w0', b => { b.put('round_table', 0, -1).put('chair', 0, -2).put('chair', 0, 0, 2); for (let i = 0; i < 2; i++) b.put('papers', -1.8 + i * 3.6, 1.6, i); return b.wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).wall('e', 'flat_door', [-2.6, 0, 2.6]).wall('w', 'flat_door', -2.8).put('armchair', -3.4, 3, 1).light(0, 0.4, { kind: 'bulb', y: 2.1, color: 0xffe0b0 }); }, { role: 'anomaly', minDepth: 3 }),
    room('floor_96', 'What Is Left of Floor 96', [22, 18, 5.6], 'n-7 e4', b => b.put('fallen_deck', 2, -4).put('fallen_deck', -5, 3.6, 1).put('rubble_heap', 5.6, 1.6).put('rubble_heap', -1, 6.6, 1).put('rubble_heap', -8, -1.6).put('couch', 0, 2, 1).put('tv', 3.4, 4.4, 3).put('corpse', 1.8, 4.6).put('corpse', -9, 7, 0).put('bed', 8.4, -6).put('fridge', -2.6, -8.4).put('nest', 9, 7).wall('s', 'flat_door', [2, 6]).light(-4, -4, { kind: 'bulb', y: 3.2, intensity: 1.6, range: 15, flicker: 0.5 }).light(6, 5, { kind: 'glow', y: 1.2, color: 0xffa860, intensity: 1.8, range: 14 }), { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.3 } }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'fridge', 'kitchen', 'dresser', 'suitcase', 'toolbox', 'poolbin', 'nest', 'medkit'], {
    fridge: [['food.sandwich', 10], ['food.milk', 8], ['food.eggs', 7, 0, 1, 2], ['food.frozen_dinner', 6]], kitchen: [['food.canned_soup', 8], ['food.peanut_butter', 5], ['food.cereal', 8]], dresser: [['junk.wallet', 6], ['component.cloth', 14, 0, 1, 3]], toolbox: [['component.electronics', 6], ['component.wiring', 9, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 4, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.duller', weight: 3, minDepth: 2, max: 2, when: 'lowSanity' }, { entity: 'entity.window', weight: 2, minDepth: 2, max: 1, when: 'always' },
    { entity: 'entity.faceling_hostile', weight: 1.5, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.smiler', weight: 1.5, minDepth: 3, max: 1, when: 'dark' },
  ],
  unlock: { key: 'item.key.level_13', docs: 7, hint: 'A latchkey with a paper fob. Try the desks of Level 4, the drawers of Level 5, or the pockets of anybody who gave up on Level 0.' },
  killEvent: { id: 'kill.level_13', text: 'All the televisions in the building are turned up at once, to cover something.' },
  radio: 'clear', megCache: 0.35, outpost: 0.45, scarcity: 0.15,
  canonNote: 'An apartment complex of about 290 floors whose fridges, shelves and wardrobes restock with plain old things. Nothing in it attacks anyone. The danger is a settled feeling that keeps people in their rooms, and some long-term residents are simply not there any more. Part of it has recently been destroyed. THRESHOLD adds the light well and the visitors.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-13',
};
