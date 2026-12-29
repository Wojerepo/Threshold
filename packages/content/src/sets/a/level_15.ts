import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(15);
const cold = { kind: 'panel', color: 0xe2f2ff, range: 12 } as const;
/** Portal frames across a hall, one every `step` metres. */
const arches = (b: RoomBuilder, step = 5) => { for (let z = -b.d / 2 + step / 2 + 0.5; z < b.d / 2 - 1.5; z += step) b.put('glyph_arch', 0, z); return b; };

export const level_15: FloorDef = {
  id: 'floor.level_15', number: 15, name: 'Level 15', subtitle: 'Futuristic Halls', status: 'active',
  summary: 'White steel, pale concrete, and engines running behind thick glass for no reason anyone has left behind. The people who worked here are still here. They were shot, and nobody has found the gun.',
  danger: 3, techEra: 'Not ours',
  palette: { wall: 0xd3d8da, wall2: 0xb4bcc0, floor: 0xa4abaf, ceiling: 0xc6ccce, trim: 0x8c979d, accent: 0x8fd8ff, light: 0xe6f4ff, fog: 0x5a6e7c, fogDensity: 0.022, ambient: 0.42, pristine: true, grade: { tint: 0xeef8ff, sat: 0.86, contrast: 1.08 }, wallTex: 'concrete', floorTex: 'concrete', ceilTex: 'concrete' },
  ambience: { hum: 0.7, hvac: 0.5, drip: 0, wind: 0, machinery: 0.7, water: 0, tone: 47, reverb: 0.8, footstep: 'concrete', oneshots: ['elevator', 'pipe', 'knock', 'whisper'] },
  quirks: ['blackouts', 'signal_hazard'], rooms: { min: 20, max: 28 }, runSeconds: 1200, powerCost: 48,
  modules: [
    room('threshold', 'Reception Without a Desk', [14, 13, 4.4], 'n0 s0 e3', b => b.put('glyph_arch', 0, -3).put('glyph_column', -4.6, 1.6).put('glyph_column', 4.6, -0.4).wall('w', 'lab_console', -2).wall('e', 'locker', [-4, -3.4]).wall('s', 'bench', [-4, 4]).lit(3, 2, cold, 5), { role: 'threshold' }),
    room('main_hall', 'Main Hall', [8, 30, 4.6], 'n0 s0 e-6.5 w6.5', b => arches(b).wall('w', 'bench', -8).wall('e', 'bench', 9).put('corpse', 2.4, 1.5).lit(1, 6, cold, 5), { weight: 2.4, doc: true }),
    room('engine_room', 'Engine Room', [18, 16, 5], 'w0 s-5 n6', b => b.put('engine_core', 0, 0).wall('n', 'lab_console', [-5, -2.6]).grid('glyph_column', [-6.4, 6.4], [-4.8, 4.8]).wall('e', 'electrical_panel', [-2, 2]).wall('e', 'toolbox', 0).pipes('e', 4).lit(2, 2, { ...cold, intensity: 0.6 }), { weight: 1.5, doc: true }),
    room('gallery', 'Behind the Glass', [20, 12, 4.6], 'w4 e4', b => b.row('glass_bulkhead', -8.4, 0.6, 3.1, 0, 6).put('engine_core', -4.6, -3.2).put('engine_core', 4.2, -3.2).wall('s', 'lab_console', [-5, 0, 5]).put('office_chair', -5, 4, 2).put('office_chair', 0.4, 4, 2).lit(4, 1, cold, 4), { weight: 1.3, doc: true }),
    room('laboratory', 'Laboratory', [14, 11, 3.8], 's0 e-2', b => b.wall('n', 'lab_console', [-4.6, -2.4, -0.2]).put('hospital_bed', -3, 1.2).put('hospital_bed', -1.2, 1.2).put('iv_stand', -2.1, 0.6).put('workbench', 3, 1.4).put('corpse', 1, -1.6, 1).put('corpse', -4.4, 3.4).wall('w', 'medical_cabinet', [-3, 3]).wall('e', 'whiteboard', 2.6).put('papers', 0, 0).put('papers', 1.4, 2.8).lit(2, 2, cold, 3), { weight: 1.4 }),
    room('language_office', 'Office of the Alphabet', [13, 10, 3.6], 'n0 w2', b => b.wall('s', 'whiteboard', [-3.6, -1.4]).wall('e', 'whiteboard', -1).desk(-3, 0, 2).desk(0, 0, 2).desk(3, 0, 2).wall('e', 'bookshelf', [2.4, 3.6]).wall('n', 'filing_cabinet', [-4, -3.4, 4]).scatter('papers', 6).put('glyph_column', -5.4, -3.8).lit(2, 2, cold), { weight: 1.1 }),
    room('dark_hall', 'Unlit Hall', [8, 24, 4.6], 'n0 s0', b => arches(b.put('corpse', -2, -6).put('barrel', 3, 3).put('crate', -3.2, 7.4)), { weight: 1.4, minDepth: 2, features: { dark: true } }),
    room('hound_store', 'Cold Room 4', [11, 10, 3.4], 'e0 w0', b => b.put('nest', -3, -3).put('nest', -1.6, -3.4).put('nest', -3.6, -1.8).put('corpse', -2.2, -2.2, 1).put('corpse', -1.2, -2.6).wall('n', 'freezer', [1.6, 3]).wall('s', 'freezer', [-3, -1.6]).wall('s', 'shelf', [2, 3.4]).put('drain', 0, 0).lit(1, 2, { ...cold, flicker: 0.4 }), { minDepth: 2, weight: 1 }),
    room('switch_gallery', 'Switching Gallery', [5, 18, 4], 'n0 s0 e0', b => b.wall('w', 'lab_console', [-6.4, -4.2, -2, 0.2, 2.4]).wall('e', 'electrical_panel', [-6, -4.6, 4, 5.4]).put('cable_coil', 1.6, 7).wall('w', 'toolbox', 5).lit(1, 4, cold, 3), { weight: 1.2 }),
    room('forward_lab', 'Cygnus Camp', [13, 11, 3.8], 'n-3 s3', b => b.put('meg_crate', -5, 2).put('meg_crate', -5, 3.2, 1).put('meg_table', -1.6, 2.6).wall('w', 'meg_banner', -1).put('sleeping_bag', 4.6, -2).put('sleeping_bag', 3.4, -2.2).put('field_tent', 1, -3.2).wall('e', 'lab_console', 3).lit(2, 2, cold), { role: 'outpost', minDepth: 2 }),
    room('doorframe', 'The Frame With a Star in It', [14, 14, 5], 's0 w0', b => b.put('glyph_arch', 0, -3).put('anomaly_tear', 0, -3.1, 0, anomaly('static_tear')).grid('glyph_column', [-5, 5], [-5, 1.5]).put('lab_console', 3.4, 4.8, 2).put('chair', 0, 1.6, 2).light(0, 2, { ...cold, intensity: 0.5 }), { role: 'anomaly', minDepth: 3 }),
    room('irradiated', 'The Room Not to Stand In', [22, 20, 6], 'n-7 e6', b => b.put('engine_core', 0, 0).put('engine_core', -6.6, 5.4).put('engine_core', 6.4, -5.8).grid('glyph_column', [-3, 3], [-7.6, 7.6]).put('corpse', 3, 1.4).put('corpse', 3.4, 4, 1).put('corpse', -3.6, -2).put('nest', -8, -6).put('glass_bulkhead', -6, -1.4).light(4, 6, { ...cold, intensity: 0.4, flicker: 0.8 }), { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.3 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'fridge', 'toolbox', 'barrel', 'nest', 'medkit'], {
    desk: [['component.electronics', 10, 0, 1, 2], ['research.document_page', 12, 0, 1, 2], ['component.lens', 5], ['junk.keycard', 6]], toolbox: [['component.electronics', 9, 0, 1, 2], ['component.motor', 6], ['weapon.welding_torch', 2, 2]], crate: [['power.fuel_cell', 3, 2], ['component.electronics', 9, 0, 1, 2]], fridge: [['research.entity_sample', 6], ['research.water_sample', 4]], locker: [['tool.scanner', 1.4, 2], ['component.filter', 5]], cabinet: [['research.meg_report', 3, 2]],
  }),
  spawns: [
    { entity: 'entity.smiler', weight: 3, minDepth: 2, max: 2, when: 'dark' }, { entity: 'entity.hound', weight: 1.5, minDepth: 3, max: 2, when: 'always' }, { entity: 'entity.stalker', weight: 1.6, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 2, minDepth: 2, max: 2, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_15', docs: 12, hint: 'A white wall came up overnight in the wheat on Level 10. The people who walked along it dropped a strip of steel, and one like it hangs in a locker on Level 3.' },
  killEvent: { id: 'kill.level_15', text: 'The engines stop, one after another, each a little nearer. Then one of them starts again.' },
  radio: 'distorted', megCache: 0.3, outpost: 0.3, scarcity: 0.4,
  canonNote: 'White and grey concrete halls with white beams covered in unread symbols, machine rooms behind glass, and staff in lab coats who died of gunshots although no gun was ever found. The wiki reports only dead hounds, so the living creatures are THRESHOLD\'s, kept to the unlit stretches.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-15',
};
