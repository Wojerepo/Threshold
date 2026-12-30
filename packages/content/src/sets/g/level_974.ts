import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { page, prize, TREATS } from './common.ts';

const room = roomsFor(974), H = 3.3;
const soft = { kind: 'panel' as const, intensity: 0.75 };
const table = (b: RoomBuilder, x: number, z: number, rot = 0) => { b.put('pink_table', x, z, rot); return rot % 2 ? b.put('pink_banquette', x - 1.05, z, 1).put('pink_banquette', x + 1.05, z, 3) : b.put('pink_banquette', x, z - 1.05).put('pink_banquette', x, z + 1.05, 2); };

export const level_974: FloorDef = {
  id: 'floor.level_974', number: 974, name: 'Level 974', subtitle: 'The Pink House', status: 'active',
  summary: 'A tidy bungalow in one shade of pink, with no front door and a garden painted on the windows. The fridge refills itself. Whoever lives here is tall, and has been told you are coming.',
  danger: 2, techEra: 'Late 1990s, very clean',
  palette: { wall: 0xffa2a6, wall2: 0xffb8bc, floor: 0xffe4e6, ceiling: 0xfff6f4, trim: 0xffffff, accent: 0xe86a90, light: 0xfff2fa, fog: 0xf6c0d0, fogDensity: 0.008, ambient: 0.62, pristine: true, grade: { tint: 0xfff6f6, sat: 1.04, contrast: 1.02 }, wallTex: 'siding', floorTex: 'carpet', ceilTex: 'plaster' },
  ambience: { hum: 0.25, hvac: 0.1, drip: 0.1, wind: 0, machinery: 0, water: 0.05, tone: 196, reverb: 0.12, footstep: 'carpet', oneshots: ['creak', 'phone', 'knock', 'distant_steps', 'tv'] },
  quirks: ['sanity_drain', 'no_live_shift'], rooms: { min: 16, max: 22 }, runSeconds: 1200, powerCost: 24,
  modules: [
    room('threshold', 'Hall, Without a Front Door', [5.6, 7, H], 'n0 s0 e1', b => b.wall('w', 'pink_dresser', -1.8).wall('w', 'pink_window', 1.2).put('pink_rug', 0, 0).wall('n', 'plush_row', -1.8).wall('e', 'pink_basin', -1.8).wall('s', 'mailbox', 2).lit(1, 1, soft), { role: 'threshold' }),
    room('kitchen', 'Kitchen With a Table for Two', [8, 7, H], 's-2 w0 e2.4', b => table(b.wall('n', 'pink_fridge', -3.4).wall('n', 'pink_counter', [-2.1, -0.45, 1.2]).wall('n', 'pink_window', 3).put('pink_window', -0.4, -3.39, 0, { y: 1.3 }).wall('e', 'pink_counter', -1.8), 1.4, 1.1).wall('s', 'pink_window', 1.4).put('trash_can', -3.6, 2.8).lit(2, 1, soft), { doc: true, weight: 2 }),
    room('bedroom', 'A Bedroom Between Two Walls', [8, 7.4, H], 'w2 s2.6', b => b.part(-1.1, -3.7, -1.1, -1.5).part(1.1, -3.7, 1.1, -1.5).put('pink_bed', 0, -2.6).wall('n', 'pink_dresser', -2.6).wall('n', 'pink_window', 2.6).wall('e', 'pink_computer', -0.8).put('pink_rug', 0, 0.4).wall('e', 'plush_row', 1.2).wall('w', 'plush_row', -1).wall('s', 'pink_dresser', -1.4).wall('s', 'pink_window', -3).lit(2, 1, soft), { doc: true, weight: 1.9 }),
    room('living_room', 'Living Room', [9, 8, H], 'n-2.4 s2.4 e-2', b => b.put('pink_sofa', -2, 1.6, 2).put('pink_rug', -2, -0.1).put('tv', -0.2, -3.5).wall('w', 'pink_window', [-1.8, 1.4]).wall('n', 'pink_dresser', 1.4).wall('n', 'plush_row', 3).wall('e', 'pink_sofa', 1.6).put('pink_table', 2.2, 1.4, 1).wall('s', 'pink_window', -2).put('floor_lamp', -4, 3.4).lit(2, 1, soft), { weight: 1.7, doc: true }),
    room('passage', 'Passage', [2.8, 11, H], 'n0 s0 e-3 w3', b => b.wall('w', 'pink_window', -1.4).wall('e', 'pink_window', 2.6).wall('e', 'pink_dresser', 0).put('pink_rug', 0, -2.6, 1).put('pink_rug', 0, 0.2, 1).put('pink_rug', 0, 3, 1).lit(1, 2, soft), { weight: 1.8 }),
    room('bathroom', 'The First Bathroom', [5, 4.6, H], 's0 e0', b => b.put('pink_tub', -1.95, -0.6).wall('n', 'pink_basin', 0).wall('n', 'pink_window', 1.6).put('pink_rug', -0.2, 0.2).wall('w', 'plush_row', 1.4).wall('e', 'medkit_wall', -1.5).lit(1, 1, soft), { weight: 1.2 }),
    room('second_bathroom', 'The Second Bathroom', [4.8, 5, H], 'n1 w1', b => b.wall('s', 'pink_basin', -1).put('pink_tub', 1.85, 0.8).wall('w', 'plush_row', -1.4).wall('s', 'pink_window', 0.6).put('pink_rug', 0, 0.2, 1).lit(1, 1, soft), { weight: 0.9 }),
    room('pantry', 'Pantry', [4.8, 6.6, 3], 's0 n1', b => b.wall('w', 'pink_counter', [-2.3, -0.7, 0.9]).wall('e', 'pink_fridge', [-1.2, -0.35, 0.5]).wall('e', 'pink_counter', 1.8).wall('w', 'plush_row', [-2.3, -0.7, 0.9], { y: 1.5 }).put('cardboard_boxes', -1.8, 2.6).lit(1, 1, soft), { weight: 1.2 }),
    room('dressing_room', 'Everything in Your Size', [6.6, 6, H], 'e0 s-1', b => b.wall('n', 'pink_dresser', [-2.4, -1.1, 0.2, 1.5]).wall('w', 'pink_basin', [-1, 0.2]).wall('w', 'pink_dresser', 1.6).put('pink_rug', 0.4, 0).put('pink_sofa', 1.4, 2.2, 2).wall('n', 'pink_window', [-1.8, 1], { y: 1.4 }).wall('e', 'wardrobe', -1.9).lit(1, 1, soft), { weight: 1 }),
    room('not_painted', 'The Window That Is Not Painted', [7, 7, H], 'w0 s2', b => b.wall('n', 'pink_window', [-2.2, 2.2]).put('door_nowhere', 0, -2.9, 0, anomaly('door_nowhere')).put('pink_sofa', 0, 1, 2).wall('e', 'plush_row', [-2, 0]).put('pink_rug', 0, -0.9).lit(1, 1, soft), { role: 'anomaly', minDepth: 2 }),
    room('spare_room', 'Outpost Doily', [8.4, 7.4, H], 'n2 s-2', b => b.wall('w', 'pink_bed', -2.4).wall('w', 'pink_dresser', 0).put('meg_table', 2.6, 0, 3).put('meg_crate', 3.6, -2.6, 1).put('meg_crate', 3.6, -1.4, 1).put('radio_set', 2.6, 0, 3, { y: 0.75 }).put('sleeping_bag', 0, 0.6).put('sleeping_bag', 1, 0.8).wall('e', 'meg_banner', 1.6).wall('s', 'pink_window', 1.4).wall('s', 'locker', -3.8).lit(1, 1, soft), { role: 'outpost', minDepth: 2 }),
    room('master_bedroom', 'The Master Bedroom', [12, 12, 4.2], 'n-4 s4', b => b.put('cat_bed_vast', 0.6, -1.4).wall('w', 'pink_window', [-3, 0.4]).wall('e', 'pink_window', [-3, 0.4]).put('corpse', -3.6, 2.4).put('suitcase', -4.4, 3.4).put('suitcase', -5, 2.4, 1).put('suitcase', -4.2, 4.4).wall('n', 'plush_row', [0, 1.8, 3.6]).wall('s', 'pink_dresser', -2).put('nest', 4.6, 3).put('pink_rug', -3.4, -2.2, 1).light(-2, 0, { ...soft, intensity: 0.45, flicker: 0.5 }).light(3, 2, { ...soft, intensity: 0.35 }), { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.15 } }),
  ],
  loot: stock(['desk', 'dresser', 'fridge', 'kitchen', 'crate', 'locker', 'suitcase', 'nest', 'medkit', 'mailbox'], {
    fridge: [['food.spoiled_mush', 0], ['food.milk', 14], ['food.cheese', 8], ['food.candy_bar', 10], ['food.eggs', 8], ['water.juice', 10]], kitchen: [['food.cereal', 12], ['food.candy_bar', 8], ['food.bread', 8]], desk: [['junk.circuit_tangle', 6], ['component.electronics', 5]], dresser: [['junk.jewelry', 6], ['junk.toy', 10], ['gear.scarf', 3]], floor: [['junk.toy', 9], ['food.candy_bar', 6]],
  }),
  jobs: [{ id: 'gifts', title: 'House presents', hint: 'A little stand with nothing on it but the mark of something round. It would like a toy. There are three, and guests are expected to bring something.', prop: 'gift_stand', count: 3, verb: 'Arranging it nicely', seconds: 3, need: 'item.junk.toy', noise: 2, sound: 'pickup', then: ['calm', 'hold'], prize: prize('ribbon_box', 'box with your name on it', TREATS, [6, 8]), done: 'From three rooms away, a sound like a very large coat being hung up. There is a box with your name on it.', rp: 30 }],
  spawns: [
    { entity: 'entity.tall_tenant', weight: 5, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.toy_hound', weight: 1.6, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 1.6, minDepth: 2, max: 1, when: 'lowSanity' }, { entity: 'entity.window', weight: 1.6, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.skin_stealer', weight: 0.5, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_974', docs: 5, hint: 'A house key with a ribbon tied to it. Try the bedside drawers on Level 5, or the desks on Levels 0 and 4 where somebody kept a photograph.' },
  killEvent: { id: 'kill.level_974', text: 'The fridge hums, stops and hums. A long arm comes round the kitchen door and puts the light out, so that nobody has to see.' },
  radio: 'distorted', megCache: 0.2, outpost: 0.3, scarcity: 0.25,
  canonNote: 'After Level 974 of the Backrooms wiki: a small pink home without an exit, windows that are pictures, food that comes back, and one very tall occupant who follows guests and does them no harm unless the house is harmed first. Names and dressing are our own.',
  wikiUrl: page(974),
};
