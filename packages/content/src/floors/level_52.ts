import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(52);
export const level_52: FloorDef = {
  id: 'floor.level_52', number: 52, name: 'Level 52', subtitle: 'Greenfield Campus', status: 'active',
  summary: 'A school after hours that has never had any other hours. The bell still rings. When it does, be in a classroom or be somewhere else entirely.',
  danger: 3, techEra: '1970s to 1990s school',
  palette: { wall: 0xc9c8a4, wall2: 0x5f8a6a, floor: 0xa09a80, ceiling: 0xcccab6, trim: 0x4a6a54, accent: 0xb8452e, light: 0xf6f4da, fog: 0x4a4f3c, fogDensity: 0.028, ambient: 0.38, grade: { tint: 0xf8f8e2, sat: 0.86, contrast: 1.06 }, wallTex: 'brick', floorTex: 'tile', ceilTex: 'droptile' },
  ambience: { hum: 0.6, hvac: 0.25, drip: 0.1, wind: 0.1, machinery: 0.05, water: 0, tone: 66, reverb: 0.6, footstep: 'tile', oneshots: ['creak', 'distant_steps', 'knock', 'phone', 'siren', 'whisper'] },
  quirks: ['blackouts'], rooms: { min: 24, max: 32 }, runSeconds: 1200, powerCost: 36,
  modules: [
    room('threshold', 'Main Doors', [14, 11, 3.6], 'n0 s0 e2', b => b.wall('w', 'bookshelf', -3).wall('n', 'corkboard', [-4.6, 4.6]).wall('w', 'bench', 1).wall('n', 'plant', -2).put('reception_desk', 4.4, -2.6, 3).wall('s', 'painting', [-4, 4]).wall('s', 'locker', [-6.4, -5.85]).put('rug', 0, 3).lit(2, 2, { kind: 'panel' }, 4), { role: 'threshold' }),
    room('locker_hall', 'Locker Hall', [4, 24, 3.2], 'n0 s0 e-7 w7', b => b.along('w', 'locker', -11, 5, 0.55).along('e', 'locker', -5, 11, 0.55).put('papers', 0, -3).put('backpack_abandoned', 0.9, -8.6).wall('e', 'exit_sign', -8.8).wall('w', 'extinguisher', 8.8).lit(1, 5, { kind: 'panel' }, 3), { doc: true, weight: 2.4 }),
    room('classroom', 'Classroom', [12, 10, 3.2], 's-4 e3', b => b.wall('n', 'chalkboard', 0).put('desk', -3.6, -3).put('chair', -3.6, -3.8).grid('school_desk', [-3.6, -1.8, 0, 1.8], [-0.8, 0.8, 2.4], 2).wall('w', 'bookshelf', [0, 1.2]).wall('n', 'corkboard', 4.2).wall('e', 'filing_cabinet', -3.6).lit(3, 2, { kind: 'panel' }, 5), { doc: true, weight: 2 }),
    room('science_lab', 'Science Lab', [13, 11, 3.2], 'w0 s4', b => b.wall('n', 'chalkboard', -2).grid('kitchen_counter', [-3, 0, 3], [-1.4, 1.6]).wall('e', 'medical_cabinet', [-3, -2]).wall('n', 'shelf', [2, 3.4, 4.8]).wall('e', 'shower', 1).wall('w', 'extinguisher', 3).put('papers', 1.4, 0).lit(3, 2, { kind: 'panel' }, 4), { doc: true }),
    room('gymnasium', 'Gymnasium', [24, 18, 7], 'n-7 s7 w0', b => b.wall('e', 'basketball_hoop', 0, { y: 2.7 }).wall('w', 'basketball_hoop', -4, { y: 2.7 }).wall('n', 'bleachers', [0, 4, 8]).wall('s', 'bleachers', [-8, -4, 0]).put('mattress', 6, 4).put('mattress', 7.2, 4).put('mattress', 6.6, 4, 0, { y: 0.25 }).put('balloons', -9, 6).put('piano', 9.6, 7.4, 3).lit(4, 2, { kind: 'panel', y: 6.6, intensity: 1.1 }, 5), { doc: true, weight: 0.9 }),
    room('cafeteria', 'Cafeteria', [18, 14, 3.6], 'e0 w3 s-5', b => b.wall('n', 'kitchen_counter', [-5, -3.35, -1.7]).wall('n', 'fridge', 0).wall('n', 'vending_machine', [3, 4.1]).dining(-4.4, 0, 0, 'party_table').dining(0, 0, 0, 'party_table').dining(4.4, 0, 0, 'party_table').dining(0, 3.6, 0, 'party_table').dining(4.4, 3.6, 0, 'party_table').put('trash_can', 7.8, 5.6).lit(3, 2, { kind: 'panel' }, 4), { weight: 1.1 }),
    room('library', 'School Library', [14, 13, 3.4], 'n0 w-3', b => b.row('bookshelf', -4, -2, 1.15, 0, 4).row('bookshelf', -4, 0.6, 1.15, 0, 4).along('e', 'bookshelf', -5.4, 5.4, 1.15).put('reception_desk', 3, -4, 3).dining(-2, 4).dining(2, 4).put('rug', 0, 4).wall('s', 'painting', 0).lit(2, 3, { kind: 'panel' }, 4)),
    room('changing_room', 'Changing Room', [9, 8, 2.8], 's0 n2', b => b.along('w', 'locker', -3.2, 3, 0.55).wall('e', 'shower', [-2.8, -1.6, 1]).put('bench', -1.4, 0, 1).put('drain', 1.4, 0).put('drain', 2, 2).lit(1, 2, { kind: 'bulb' }, 2), { features: { water: { depth: 0.05 }, vents: [{ x: 1, z: 2 }] } }),
    room('boiler_stair', 'Caretaker\'s Stair', [6, 9, 3.4], 'n0 e2', b => b.wall('w', 'boiler', 2.6).wall('s', 'workbench', 1).wall('s', 'toolbox', 1, { y: 0.95 }).pipes('w').wall('w', 'electrical_panel', -1).put('barrel', 2.4, -3.8).lit(1, 1, { kind: 'bulb' }), { minDepth: 2, weight: 1.1 }),
    room('courtyard', 'Greenfield Court', [18, 16, 4], 'n4 s-4', b => b.grid('hedge', [-6, 6], [-4, 4]).put('dead_tree', 0, 0).put('bench', -2, 2.4, 1).put('bench', 2, -2.4, 3).put('street_lamp', 0, 4.6).scatter('wheat', 10).light(0, 4, { kind: 'street', y: 4.2 }).light(-5, -5, { kind: 'street', y: 4, intensity: 0.7 }), { doc: true, features: { outdoor: true } }),
    room('detention', 'Detention', [9, 9, 3], 'e0 s-2', b => b.wall('n', 'chalkboard', 0).wall('n', 'anomaly_clock', 3.4, anomaly('wrong_clock')).grid('school_desk', [-2, 0, 2], [-0.6, 1.2], 2).put('desk', -2.6, -3).put('standee', 0, -3.2).lit(1, 1, { kind: 'panel', flicker: 0.4 }), { role: 'anomaly', minDepth: 3 }),
    room('assembly', 'Assembly', [20, 17, 5], 'n-5 e4', b => { for (const z of [-1, 1, 3, 5]) b.row('chair', -6, z, 1, 0, 12, 2); b.put('piano', 7, -5.6, 3).wall('n', 'curtain', [-1, 1, 3]).put('standee', 1, -6).put('standee', 2.4, -6).put('corpse', -3, -4).light(0, -5, { kind: 'panel', intensity: 0.6, flicker: 0.7, y: 4.4 }); }, { role: 'deep', minDepth: 5, features: { fog: 0.15 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'crate', 'vending', 'fridge', 'kitchen', 'medkit', 'toolbox', 'barrel', 'suitcase'], {
    locker: [['pack.backpack_school', 7], ['junk.toy', 5], ['food.sandwich', 7], ['weapon.bat', 4]], desk: [['tool.chalk', 10, 0, 1, 2], ['junk.paperclips', 12]], cabinet: [['research.document_page', 15], ['junk.trophy', 7]], medkit: [['medical.bandage', 14, 0, 1, 2], ['medical.antacid', 5]], kitchen: [['food.apple', 7]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 4, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.faceling_hostile', weight: 2.5, minDepth: 3, max: 2, when: 'always' }, { entity: 'entity.smiler', weight: 2.5, minDepth: 2, max: 2, when: 'dark' }, { entity: 'entity.clump', weight: 1.5, minDepth: 3, max: 1, when: 'vents' }, { entity: 'entity.skin_stealer', weight: 1.5, minDepth: 4, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' }, { entity: 'entity.observer', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_52', docs: 8, hint: 'A caretaker\'s ring with one key left on it. Try the lockers on Level 4 and the cupboards on Level 1.' },
  killEvent: { id: 'kill.level_52', text: 'The bell rings and does not stop. Every classroom door on the corridor opens together.' },
  radio: 'distorted', megCache: 0.3, outpost: 0.15, scarcity: 0.35,
  canonNote: 'The wiki lists this level as the Greenfield Campus. Its page could not be read while this was written, so the school and its bell are THRESHOLD\'s own.',
  wikiUrl: wiki(52),
};
