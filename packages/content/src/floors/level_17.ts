import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(17);
export const level_17: FloorDef = {
  id: 'floor.level_17', number: 17, name: 'Level 17', subtitle: 'The Carrier', status: 'active',
  summary: 'The inside of a warship, compartment after compartment, with no outside anyone has found. Some sections are freezing. Some of the crew never left.',
  danger: 5, techEra: '1940s naval',
  palette: { wall: 0x7f8c88, wall2: 0x4f5b58, floor: 0x4d5350, ceiling: 0x6f7a76, trim: 0x3a4442, accent: 0xb8392a, light: 0xffd9a4, fog: 0x252d2e, fogDensity: 0.045, ambient: 0.24, grade: { tint: 0xe6f0ee, sat: 0.78, contrast: 1.12 }, wallTex: 'metal', floorTex: 'grate', ceilTex: 'metal' },
  ambience: { hum: 0.4, hvac: 0.35, drip: 0.3, wind: 0, machinery: 0.6, water: 0.15, tone: 43, reverb: 0.7, footstep: 'metal', oneshots: ['pipe', 'knock', 'creak', 'siren', 'whisper', 'moan'] },
  quirks: ['cold'], rooms: { min: 24, max: 32 }, runSeconds: 1200, powerCost: 58,
  modules: [
    room('threshold', 'Storage Antechamber', [10, 9, 2.8], 'n0 s0 w2', b => b.wall('e', 'shelf', [-2.6, -1.3, 0]).wall('w', 'shell_rack', -2.4).put('crate', 3.6, 2.8).stack('crate', 2.4, 2.8, 2).wall('n', 'bulkhead', 0, { noHaul: true }).pipes('e').wall('s', 'locker', [-3.6, -3]).put('barrel', -4.2, 3.6).lit(2, 1, { kind: 'bulb' }, 2), { role: 'threshold' }),
    room('passageway', 'Athwartship Passage', [2.8, 18, 2.5], 'n0 s0 e-4 w4', b => b.pipes('e').pipes('w', 1.9).wall('e', 'bulkhead', -8).wall('w', 'valve', [-2, 7]).wall('e', 'extinguisher', 2).wall('w', 'electrical_panel', -6).wall('e', 'porthole', 6).lit(1, 4, { kind: 'bulb' }, 3), { weight: 2.4, features: { narrow: true } }),
    room('berths', 'Enlisted Berths', [12, 11, 2.7], 'n3 s-3', b => b.along('w', 'bunk_bed', -4, 4.6, 2.3).along('e', 'bunk_bed', -4.6, 4, 2.3).put('bunk_bed', -1.4, 0).put('bunk_bed', 1.6, 0).wall('n', 'locker', [-4, -3.4, -2.8]).wall('s', 'footlocker', [0.8, 2, 3.2]).put('papers', 0, 3).lit(2, 2, { kind: 'bulb' }, 4), { doc: true, weight: 1.4 }),
    room('galley', 'Galley', [12, 10, 2.8], 'w0 e2', b => b.wall('n', 'kitchen_counter', [-4.8, -3.15, -1.5]).wall('n', 'stove', [-0.2, 0.55, 1.3]).wall('n', 'fridge', 2.4).dining(-2.4, 1.6, 0, 'party_table').dining(2, 1.6, 0, 'party_table').wall('s', 'freezer', [-4, -2.6]).pipes('n', 2.3).lit(3, 1, { kind: 'bulb' }, 3)),
    room('bridge', 'Auxiliary Bridge', [13, 9, 3], 's-4 e0', b => b.wall('n', 'ship_console', [-4.4, -2.6, 2.6, 4.4]).put('ship_console', 0, 0, 0).wall('n', 'porthole', [-5.6, 0, 5.6]).wall('w', 'map_board', -1).put('office_chair', 0, 1.1, 2).wall('w', 'radio_station', 2.4).put('papers', 2, 2).wall('s', 'filing_cabinet', [2, 2.6]).lit(2, 1, { kind: 'bulb', color: 0xff5a3a }, 2), { doc: true, minDepth: 2, weight: 0.8 }),
    room('chart_room', 'Chart Room', [8, 8, 2.7], 'n2 w0', b => b.put('table', 0, 0.4).put('table', 1.4, 0.4).put('papers', 0.6, 0.4, 0, { y: 0.76 }).wall('e', 'map_board', [-1.6, 1.4]).wall('s', 'bookshelf', [-2.6, -1.4]).wall('e', 'desk_lamp', 0, { y: 0.76 }).wall('s', 'filing_cabinet', [1, 1.6, 2.2]).lit(1, 1, { kind: 'bulb' })),
    room('hangar', 'Hangar Bay', [26, 18, 6], 'n-8 s8 e0 w0', b => b.put('machine_block', -6, -4).put('forklift', 4, 4, 1).put('scaffold', 0, -5).stack('crate', 8, -5, 2).put('crate', 9.2, -5).put('barrel', -9, 5.6).put('barrel', -9.7, 5.6).grid('pillar', [-9, 9], [0]).wall('s', 'shell_rack', [-6, -4.2]).wall('n', 'workbench', 4).wall('n', 'toolbox', 4, { y: 0.95 }).put('cable_coil', 2, 1).wall('n', 'ship_ladder', 9).lit(4, 2, { kind: 'sodium', y: 5.4 }, 3), { doc: true, weight: 0.7 }),
    room('engine_room', 'Engine Room', [16, 14, 4.6], 'w-3 e3', b => b.put('machine_block', -3, -2.4).put('machine_block', 3, -2.4).put('boiler', -3, 2.8).put('boiler', 3, 2.8).pipes('n').pipes('n', 2.4).pipes('s').wall('n', 'electrical_panel', [-1, 0.4]).wall('s', 'valve', [-5, 0, 5]).wall('e', 'ship_ladder', -4).put('drain', 0, 0).lit(2, 2, { kind: 'sodium' }, 3), { doc: true, features: { steam: true, vents: [{ x: 0, z: 5 }] } }),
    room('magazine', 'Magazine', [10, 9, 2.7], 's0 n-3', b => b.along('w', 'shell_rack', -3.4, 3, 1.75).along('e', 'shell_rack', -3.4, 3, 1.75).put('ammo_crate', 0, -2.4).put('ammo_crate', 0.9, -2.4).wall('n', 'gun_rack', 2.6).put('extinguisher', 1.6, 4).lit(1, 2, { kind: 'bulb' }), { minDepth: 3, weight: 0.7 }),
    room('infirmary', 'Jammed Infirmary', [11, 9, 2.7], 'e0 s-3', b => b.wall('n', 'hospital_bed', [-4, -2.4, -0.8, 0.8]).put('corpse', -2.4, -3.2, 0, { y: 0.6 }).put('corpse', 0.8, -3.2, 0, { y: 0.6 }).put('corpse', 1.6, 1.6, 1).wall('w', 'medical_cabinet', 1).wall('w', 'medkit_wall', 2.4).put('iv_stand', 1.8, -3).lit(2, 1, { kind: 'bulb' }, 1), { minDepth: 2 }),
    room('flooded_hold', 'Flooded Hold', [14, 12, 3.4], 'n0 w3', b => b.put('crate', -4, 3).put('crate', 4, -3, 0).put('barrel', 3, 3).pipes('e').wall('s', 'ship_ladder', 4.6).put('buoy', 0, 1).lit(2, 1, { kind: 'bulb', intensity: 0.6 }, 2), { minDepth: 2, features: { water: { depth: 0.5, dark: true } } }),
    room('knocking_closet', 'The Closet That Whispers', [7, 7, 2.6], 'w0 s1', b => b.put('door_nowhere', 0, -1.4, 0, anomaly('door_nowhere')).wall('n', 'locker', [-2.4, -1.8, 1.8, 2.4]).wall('e', 'graffiti', 1).put('chair', 1.8, 1.4, 1).lit(1, 1, { kind: 'bulb', flicker: 0.6 }), { role: 'anomaly', minDepth: 3 }),
    room('last_sector', 'The Last Compartment', [15, 13, 3.2], 'n-3 e3', b => b.put('machine_block', 0, 0, 0).put('anomaly_tear', 0, 3, 0, anomaly('static_tear')).put('corpse', -4, 2).put('corpse', 4.4, -3, 1).put('corpse', 3, 5).put('nest', -5.6, -4).wall('s', 'electrical_panel', [-4, 4]).pipes('w').pipes('w', 1.4).light(0, 0, { kind: 'glow', color: 0x5a9aff, intensity: 1.1, y: 2.4 }), { role: 'deep', minDepth: 5, features: { fog: 0.2 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'toolbox', 'medkit', 'barrel', 'fridge', 'kitchen', 'dresser', 'nest', 'suitcase'], {
    crate: [['food.mre', 9], ['food.canned_beans', 10], ['ammo.nails', 4, 0, 4, 10], ['ammo.pistol', 4, 2, 2, 6]], locker: [['weapon.pistol', 1.4, 3], ['ammo.pistol', 5, 1, 2, 6], ['weapon.baton', 4]], barrel: [['power.fuel_can', 9]], toolbox: [['weapon.pipe_wrench', 11], ['component.motor', 3, 2]], cabinet: [['research.document_page', 18, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.faceling_hostile', weight: 4, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.mangled', weight: 2.5, minDepth: 4, max: 1, when: 'always' }, { entity: 'entity.clump', weight: 2.5, minDepth: 3, max: 2, when: 'vents' },
    { entity: 'entity.smiler', weight: 2.5, minDepth: 3, max: 2, when: 'dark' }, { entity: 'entity.skin_stealer', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 2, minDepth: 3, max: 1, when: 'lowSanity' }, { entity: 'entity.false_puddle', weight: 2, minDepth: 2, max: 2, when: 'water' },
  ],
  unlock: { key: 'item.key.level_17', docs: 22, hint: 'A dog tag from Level 7, and a brass key from the city docks on Level 11, open the same hatch.' },
  killEvent: { id: 'kill.level_17', text: 'General quarters sounds. The hatches dog themselves shut from the far end toward you, and none of them has a handle on this side.' },
  radio: 'blocked', megCache: 0.2, outpost: 0.05, scarcity: 0.35,
  canonNote: 'The interior of a mid twentieth-century aircraft carrier, split into many compartments, some bitterly cold and some still occupied by hostile or damaged people. A machine at the far end gives off blue light and knocks.',
  wikiUrl: wiki(17),
};
