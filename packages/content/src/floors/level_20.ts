import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(20);
export const level_20: FloorDef = {
  id: 'floor.level_20', number: 20, name: 'Level 20', subtitle: 'Storage', status: 'active',
  summary: 'Row on row of rented units. Most are shut, some are full, and every one of them is somebody\'s. Bring a pack you are willing to overfill.',
  danger: 2, techEra: '1990s self storage',
  palette: { wall: 0xb7b2a2, wall2: 0xb4562c, floor: 0x86857e, ceiling: 0x9a9a90, trim: 0x4f5350, accent: 0xd8842c, light: 0xf2f0dc, fog: 0x45443c, fogDensity: 0.028, ambient: 0.36, grade: { tint: 0xf8f4e6, sat: 0.85, contrast: 1.07 }, wallTex: 'metal', floorTex: 'concrete', ceilTex: 'metal' },
  ambience: { hum: 0.6, hvac: 0.3, drip: 0.05, wind: 0.1, machinery: 0.1, water: 0, tone: 58, reverb: 0.55, footstep: 'concrete', oneshots: ['knock', 'creak', 'distant_steps', 'elevator'] },
  quirks: ['blackouts'], rooms: { min: 24, max: 34 }, runSeconds: 1200, powerCost: 34,
  modules: [
    room('threshold', 'Loading Entrance', [13, 11, 3.6], 'n0 s0 w-2', b => b.wall('e', 'rollup_door', [-3, 0, 3]).put('luggage_cart', -3.6, 2.6).put('pallet', 3.6, 3.6).stack('cardboard_boxes', 3.6, 3.6, 1, 0, { y: 0.15 }).put('reception_desk', -3.4, -3.2, 1).wall('n', 'corkboard', -4.6).put('trash_can', -5.8, 4.6).lit(2, 2, { kind: 'panel' }, 4), { role: 'threshold' }),
    room('unit_row', 'Unit Row', [4, 22, 3], 'n0 s0 e-6 w6', b => b.along('w', 'rollup_door', -9, 4, 2.6).along('e', 'rollup_door', -3, 9.5, 2.6).put('luggage_cart', 1.2, 3.6, 1).put('cardboard_boxes', -1.4, 9.6).wall('e', 'exit_sign', 1).lit(1, 5, { kind: 'panel' }, 3), { weight: 2.6, doc: true }),
    room('cross_aisle', 'Cross Aisle', [18, 5, 3], 'w0 e0 n-5 s5', b => b.along('n', 'rollup_door', -2, 8, 2.6).along('s', 'rollup_door', -8, 2, 2.6).put('cardboard_boxes', 7.6, -1.6).lit(4, 1, { kind: 'panel' }, 3), { weight: 1.8 }),
    room('household_unit', 'Somebody\'s Whole House', [8, 9, 3], 's0 e2', b => b.put('dust_sheet', -2.6, -3).put('dust_sheet', 0, -3.2).put('couch', -2.6, 0.4, 1).stack('cardboard_boxes', 2.8, -3.6, 2).put('cardboard_boxes', 1.8, -3.6).put('wardrobe', -3.6, 2.8, 1).put('mattress', 0.6, -1.2).put('tv', 2.6, -0.6, 3).put('floor_lamp', 3.4, -1.8).put('painting', -1.6, 4.4, 2, { y: 0.02 }).lit(1, 1, { kind: 'bulb' }), { doc: true, weight: 1.5 }),
    room('tool_unit', 'Contractor\'s Unit', [7, 8, 3], 'w0 n2', b => b.wall('e', 'shelf', [-2.6, -1.3, 0]).wall('s', 'workbench', -1).wall('s', 'toolbox', -1, { y: 0.95 }).put('generator', 2.4, 2.6).wall('w', 'scaffold', 2.6).put('cable_coil', 0, 0.4).put('barrel', 2.8, 1.4).lit(1, 1, { kind: 'bulb' }), { weight: 1.2 }),
    room('lived_in', 'A Unit With a Bed In It', [7, 7, 3], 's0 w-1', b => b.bed('n', 0.8).wall('e', 'desk', 1).wall('e', 'desk_lamp', 1, { y: 0.75 }).put('chair', 2, 1, 1).wall('n', 'dresser', -2).put('rug', 0, 0.4).wall('w', 'painting', 1.8).put('radio_set', 2.9, 0.6, 3, { y: 0.75 }).wall('e', 'corkboard', -1.4).lit(1, 1, { kind: 'bulb', intensity: 0.7 }), { doc: true, minDepth: 2 }),
    room('climate_hall', 'Climate-Controlled Hall', [16, 12, 3.4], 'n-4 s4 w0', b => { for (const z of [-2, 2.6]) for (const x of [-4.4, 0, 4.4]) b.part(x - 1.6, z, x + 1.6, z); b.wall('e', 'rollup_door', [-4, 0, 4]).wall('w', 'rollup_door', 4).put('machine_block', 0, 0.2).wall('n', 'vent', [2, 5], { y: 2.6 }).put('cardboard_boxes', -5.6, -4.6).lit(3, 2, { kind: 'panel' }, 5); }, { features: { vents: [{ x: 5, z: -4 }] } }),
    room('freight_lift', 'Freight Lift Landing', [9, 9, 3.6], 'n0 e0', b => b.wall('w', 'rollup_door', -1).wall('w', 'electrical_panel', 2).put('forklift', -1.6, 2.4, 1).put('pallet', 2.6, 3).palletOf('crate', 2.6, 3).wall('s', 'exit_sign', 0).wall('n', 'extinguisher', 2).lit(2, 1, { kind: 'panel' }, 2)),
    room('manager_office', 'Manager\'s Office', [7, 6, 2.8], 'e0 s-1', b => b.deskAt('n', -1).wall('n', 'filing_cabinet', [1, 1.6, 2.2]).wall('w', 'water_cooler', 1.4).wall('n', 'corkboard', -1, { y: 1.3 }).wall('w', 'vending_machine', -1).put('papers', 0.6, 0.8).lit(1, 1, { kind: 'panel' }), { weight: 0.9 }),
    room('same_unit', 'Unit 2017, Again', [12, 7, 3], 'w0 e0', b => { for (const s of [-1, 1]) b.put('dust_sheet', s * 3.6, -2.4).put('armchair', s * 2, -2.4).put('cardboard_boxes', s * 4.8, 2.4).put('floor_lamp', s * 2.6, 2.6).wall('s', 'painting', s * 3); b.put('anomaly_tear', 0, 0, 1, anomaly('static_tear')).light(-3.4, 0, { kind: 'bulb' }).light(3.4, 0, { kind: 'bulb' }); }, { role: 'anomaly', minDepth: 3 }),
    room('unpaid_units', 'Where Unpaid Things Go', [18, 15, 4], 'n0 s-5', b => b.part(-3, -7.5, -3, -2.6).part(3, 1.6, 3, 7.5).scatter('cardboard_boxes', 9).scatter('dust_sheet', 6).scatter('suitcase', 7).put('mannequin', 6, -4, 3).put('mannequin', 6.8, -3, 3).put('piano', -7, 4, 1).put('corpse', 5, 4).light(-4, 0, { kind: 'bulb', intensity: 0.4, flicker: 0.8 }), { role: 'deep', minDepth: 5, features: { fog: 0.1 } }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'locker', 'suitcase', 'toolbox', 'dresser', 'vending', 'barrel'], {
    crate: [['component.cloth', 10, 0, 1, 3], ['component.wood', 9, 0, 1, 2], ['junk.toy', 8], ['component.electronics', 5], ['tool.repair_kit', 2, 2]], suitcase: [['junk.gold_watch', 4], ['tool.camera', 3], ['pack.backpack_hiker', 2, 2], ['tool.video_camera', 1.2, 3]], dresser: [['junk.gold_watch', 4], ['junk.jewelry', 2, 3]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 2, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.skin_stealer', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.clump', weight: 3, minDepth: 2, max: 2, when: 'vents' }, { entity: 'entity.smiler', weight: 2.5, minDepth: 2, max: 2, when: 'dark' }, { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' }, { entity: 'entity.window', weight: 1, minDepth: 3, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_20', docs: 10, hint: 'A padlock key with a unit number on it turns up in Level 1 crates, and in the luggage left on Level 5.' },
  killEvent: { id: 'kill.level_20', text: 'One after another the shutters come down, and yours has a new padlock on the outside.' },
  radio: 'distorted', megCache: 0.35, outpost: 0.15, scarcity: 0.15,
  canonNote: 'The wiki lists this level simply as storage. Its page could not be read while this was written, so the rented units are THRESHOLD\'s own reading.',
  wikiUrl: wiki(20),
};
