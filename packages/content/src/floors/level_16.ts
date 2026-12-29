import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(16);
export const level_16: FloorDef = {
  id: 'floor.level_16', number: 16, name: 'Level 16', subtitle: 'J. Barry Mental Hospital', status: 'active',
  summary: 'Green tile, iron beds and a duty roster that still gets filled in. The medicine cupboards are worth the walk. The wards are not empty enough.',
  danger: 4, techEra: '1920s to 1960s institutional',
  palette: { wall: 0x9fb3a0, wall2: 0xc9cdb8, floor: 0x8d9184, ceiling: 0xc6c6b4, trim: 0x5c6a5c, accent: 0x7a2c26, light: 0xe4f2dc, fog: 0x39443a, fogDensity: 0.04, ambient: 0.3, grade: { tint: 0xe6f4e4, sat: 0.72, contrast: 1.1 }, wallTex: 'tile', floorTex: 'tile', ceilTex: 'plaster' },
  ambience: { hum: 0.35, hvac: 0.2, drip: 0.35, wind: 0.1, machinery: 0.1, water: 0, tone: 52, reverb: 0.65, footstep: 'tile', oneshots: ['creak', 'moan', 'distant_steps', 'whisper', 'phone', 'knock'] },
  quirks: ['sanity_drain', 'blackouts'], rooms: { min: 22, max: 30 }, runSeconds: 1200, powerCost: 48,
  modules: [
    room('threshold', 'Admissions', [13, 11, 3.4], 'n0 s0 e2', b => b.put('reception_desk', -3, -2.4).put('phone', -2.2, -2.4, 0, { y: 1.1 }).wall('n', 'filing_cabinet', [-5.6, -5, -4.4, -3.8]).wall('w', 'bench', 2).wall('s', 'bench', -4).put('wheelchair', 4.4, -3.4, 1).wall('n', 'corkboard', 3).wall('e', 'plant', -4).wall('s', 'exit_sign', 0).put('papers', 1.6, 1).lit(2, 2, { kind: 'bulb' }, 4), { role: 'threshold' }),
    room('ward_corridor', 'Ward Corridor', [3.6, 20, 3.2], 'n0 s0 e-5 w5', b => b.wall('w', 'hospital_bed', -4).put('wheelchair', 1.1, 2, 3).wall('e', 'extinguisher', 1).wall('w', 'bench', 1).wall('e', 'iv_stand', 8).wall('w', 'iv_stand', -8).put('papers', 0, 6).put('drain', 0, 0).wall('e', 'trash_can', -1.6).lit(1, 5, { kind: 'bulb' }, 2), { weight: 2 }),
    room('open_ward', 'Open Ward', [20, 12, 3.6], 'w0 e0 s6', b => { for (const x of [-7.6, -5, -2.4, 2.4, 5, 7.6]) b.wall('n', 'hospital_bed', x).wall('n', 'nightstand', x + 0.95); for (const x of [-7.6, -5, -2.4, 0.2]) b.wall('s', 'hospital_bed', x); b.put('iv_stand', -6.3, -3.4).put('iv_stand', 3.7, -3.4).put('tarp_partition', 1, -4.6, 1).put('tarp_partition', -3.7, 4.6, 1).put('wheelchair', 8, 2.4).put('corpse', 0.2, 4.6, 0, { y: 0.6 }).lit(4, 2, { kind: 'bulb' }, 3); }, { doc: true, weight: 1.3 }),
    room('single_cell', 'Observation Room', [6, 6, 3], 's1 w-1', b => b.wall('n', 'hospital_bed', 1).put('mattress', -1.6, 1.8, 1).wall('e', 'graffiti', 1).wall('n', 'graffiti', -1.4).put('drain', 0, 0.6).put('chair', 2, 1.6).lit(1, 1, { kind: 'bulb', flicker: 0.5 }), { weight: 1.4 }),
    room('dispensary', 'Dispensary', [9, 8, 3], 'w0 s2', b => b.wall('n', 'medical_cabinet', [-3.6, -2.7, -1.8, 1.8, 2.7, 3.6]).put('reception_desk', 0, 0.2).wall('e', 'medkit_wall', [-1, 0]).wall('e', 'shelf', 2.6).wall('w', 'meg_table', -2.6).put('trash_can', 2.4, 0.4).lit(2, 1, { kind: 'panel' }, 2), { doc: true, minDepth: 2, weight: 0.8 }),
    room('operating_theatre', 'Operating Theatre', [13, 13, 4.4], 'n-4 s4', b => b.put('hospital_bed', 0, 0).put('op_light', 0, -0.2, 0, { y: 2 }).put('iv_stand', 1, -0.8).put('meg_table', -2.4, 0.4, 1).put('drain', 0, 1.6).wall('w', 'medical_cabinet', [-3, -2]).wall('e', 'kitchen_counter', [-1, 0.65]).wall('e', 'bench', 4).wall('w', 'bench', 3).put('wheelchair', 3.6, 3.4, 3).put('corpse', -4.4, 4.6).light(0, 0, { kind: 'panel', intensity: 1.6 }).light(-4, 4, { kind: 'bulb', intensity: 0.4 }).light(4, -4, { kind: 'bulb', intensity: 0.4, flicker: 0.7 }), { doc: true, minDepth: 3, weight: 0.8 }),
    room('hydrotherapy', 'Hydrotherapy', [12, 10, 3.4], 'e0 w0', b => b.wall('n', 'shower', [-4.6, -3.2, 3.2, 4.6]).wall('s', 'bench', [-3.6, 3.6]).put('drain', -1, 0).put('drain', 1, 0).wall('n', 'pipe_run', 0, { y: 2.6 }).wall('n', 'valve', [-1, 1]).wall('s', 'locker', [-0.6, 0, 0.6]).lit(2, 2, { kind: 'bulb' }, 3), { features: { water: { depth: 0.18 } } }),
    room('records', 'Patient Records', [10, 9, 3], 's0 e-2', b => b.along('n', 'filing_cabinet', -4.4, 4.4, 0.62).row('filing_cabinet', -3, 0.4, 0.62, 0, 5).row('filing_cabinet', -3, 1.2, 0.62, 0, 5, 2).deskAt('w', 2.6, false).put('papers', 2, 2).put('papers', 3, -1).lit(2, 1, { kind: 'panel' }, 2), { weight: 0.9 }),
    room('day_room', 'Day Room', [13, 11, 3.4], 'n3 s-3 w0', b => b.lounge(2.6, -1.6).dining(-2.6, -2.6, 0, 'round_table').put('piano', 5.4, 3.6, 3).wall('s', 'bookshelf', [2, 3.2]).wall('n', 'curtain', [-4, -1]).put('armchair', -4.6, 3.4, 1).put('wheelchair', -2, 3).wall('e', 'painting', -3).lit(2, 2, { kind: 'bulb' }, 4), { doc: true }),
    room('laundry', 'Basement Laundry', [11, 10, 3], 'w2 n-3', b => b.wall('e', 'machine_block', [-2.4, 0.6]).wall('s', 'freezer', [-3, -1.6]).wall('n', 'boiler', 3.2).put('mattress', -2, 0).put('mattress', -2, 0, 0, { y: 0.25 }).wall('w', 'shelf', -2).pipes('n').put('drain', 1, 1).lit(2, 1, { kind: 'bulb' }, 2), { features: { steam: true, vents: [{ x: -4, z: 3 }] } }),
    room('visiting_hours', 'Visiting Hours', [9, 9, 3], 's0 n2', b => b.wall('n', 'anomaly_clock', -2, anomaly('wrong_clock')).put('table', -2, 0).put('chair', -2, -0.8).put('chair', -2, 0.8, 2).put('table', 2, 1).put('chair', 2, 0.2).put('chair', 2, 1.8, 2).wall('w', 'painting', 0).wall('e', 'curtain', 0).put('plant', 3.8, 3.8).lit(1, 1, { kind: 'panel' }), { role: 'anomaly', minDepth: 3 }),
    room('ward_zero', 'The Ward That Is Not on the Plan', [16, 14, 3.6], 'n0 e3 w-3', b => b.part(-2.6, -7, -2.6, -2).part(2.6, 1, 2.6, 7).grid('hospital_bed', [-5.6, 5.2], [-4, 0, 4]).put('corpse', -5.6, -4, 0, { y: 0.6 }).put('corpse', 5.2, 4, 0, { y: 0.6 }).put('iv_stand', -4.4, 0).wall('s', 'graffiti', [-5, 0]).put('wheelchair', 0, 0, 2).put('nest', 0, 5).light(0, 0, { kind: 'bulb', intensity: 0.45, flicker: 0.8 }), { role: 'deep', minDepth: 5, features: { fog: 0.25, vents: [{ x: 0, z: -5 }] } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'medkit', 'dresser', 'kitchen', 'fridge', 'nest', 'suitcase'], {
    medkit: [['medical.sedatives', 14], ['medical.antibiotics', 9], ['medical.painkillers', 12], ['medical.adrenaline', 3, 2], ['medical.first_aid', 8]], cabinet: [['medical.sedatives', 5], ['research.document_page', 16, 0, 1, 2]], locker: [['medical.bandage', 9], ['medical.tourniquet', 4]], dresser: [['medical.sedatives', 6]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.faceling_hostile', weight: 2.5, minDepth: 3, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 3, minDepth: 2, max: 2, when: 'lowSanity' },
    { entity: 'entity.smiler', weight: 2.5, minDepth: 3, max: 2, when: 'dark' }, { entity: 'entity.clump', weight: 2, minDepth: 3, max: 1, when: 'vents' }, { entity: 'entity.mangled', weight: 1.5, minDepth: 5, max: 1, when: 'late' }, { entity: 'entity.observer', weight: 1.5, minDepth: 3, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_16', docs: 15, hint: 'A ward key is on the night porter\'s hook on Level 5, and somebody carried a second one into Level 9.' },
  killEvent: { id: 'kill.level_16', text: 'Down the corridor the lights go out one ward at a time, in the order of the evening rounds.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.1, scarcity: 0.35,
  canonNote: 'The wiki names this level for an abandoned mental hospital, J. Barry. Its page could not be read while this was written, so the wards and rooms are THRESHOLD\'s own.',
  wikiUrl: wiki(16),
};
