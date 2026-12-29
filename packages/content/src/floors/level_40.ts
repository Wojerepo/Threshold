import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(40);
export const level_40: FloorDef = {
  id: 'floor.level_40', number: 40, name: 'Level 40', subtitle: 'Video Rental', status: 'active',
  summary: 'Aisle after aisle of tapes, blue carpet, and a counter with the bell already rung. Some of the boxes have your street on the cover.',
  danger: 2, techEra: '1980s to 1990s video shop',
  palette: { wall: 0x3f5f94, wall2: 0xd8b03a, floor: 0x35486e, ceiling: 0xc6c8c4, trim: 0xe0b84a, accent: 0xe0b84a, light: 0xf4f6ff, fog: 0x232a3c, fogDensity: 0.028, ambient: 0.36, grade: { tint: 0xeef2ff, sat: 1.02, contrast: 1.07 }, wallTex: 'panel', floorTex: 'carpet', ceilTex: 'droptile' },
  ambience: { hum: 0.7, hvac: 0.25, drip: 0, wind: 0, machinery: 0, water: 0, tone: 78, reverb: 0.25, footstep: 'carpet', oneshots: ['tv', 'phone', 'whisper', 'distant_steps', 'creak'] },
  quirks: ['blackouts', 'fast_shift'], rooms: { min: 22, max: 30 }, runSeconds: 1200, powerCost: 30,
  modules: [
    room('threshold', 'Front of Shop', [13, 11, 3], 'n0 s0 w2', b => b.put('reception_desk', 3.4, -2.6, 3).put('monitor', 3.4, -3.4, 3, { y: 1.1 }).put('returns_bin', 5.2, 3.6).put('standee', -4.6, -3.6, 1).wall('n', 'video_shelf', [-4.6, -3.1]).row('video_shelf', -4, 1.6, 1.45, 0, 2).wall('e', 'neon_sign', 1).wall('s', 'exit_sign', 0).lit(2, 2, { kind: 'panel' }, 4), { role: 'threshold' }),
    room('aisles', 'New Releases', [18, 15, 3], 'n-6 s6 e0', b => { for (const z of [-4.4, -1.6, 1.2, 4]) b.row('video_shelf', -5.4, z, 1.45, 0, 7); b.wall('n', 'standee', 0).wall('w', 'video_shelf', [-4, 0, 4]).wall('w', 'tv', 2, { y: 1.65 }).lit(3, 3, { kind: 'panel' }, 5); }, { doc: true, weight: 2.2 }),
    room('long_aisle', 'Horror, A to A', [4, 24, 3], 'n0 s0 w8', b => b.along('e', 'video_shelf', -10, 10, 1.47).along('w', 'video_shelf', -10, 5, 1.47).put('papers', 0, 2).lit(1, 5, { kind: 'panel' }, 2), { weight: 2 }),
    room('childrens_corner', 'Children\'s Corner', [10, 9, 3], 'w0 s2', b => b.lounge(0, -2.8).wall('n', 'video_shelf', [-3.4, 3.4]).put('balloons', 3.8, 3).put('standee', -3.8, -1, 1).put('party_table', 2.6, 1).wall('e', 'video_shelf', [-1.4, 0]).lit(2, 1, { kind: 'panel' }, 2), { doc: true }),
    room('back_office', 'Back Office', [8, 7, 2.8], 'e0 n-2', b => b.deskAt('s', -1).wall('w', 'video_shelf', [-1.6, 0]).wall('s', 'filing_cabinet', [1, 1.6]).wall('n', 'corkboard', 1.4).wall('n', 'water_cooler', 3).put('cardboard_boxes', 3, 2.4).lit(1, 1, { kind: 'panel' }), { weight: 1.2 }),
    room('rewind_room', 'Rewind Room', [9, 8, 2.8], 's0 w-1', b => b.wall('n', 'electronics_bench', [-2.4, 0]).wall('e', 'shelf', [-2, -0.7]).put('returns_bin', 2.6, 2.4).put('returns_bin', 3.4, 2.4).put('tv', 2.6, -3.4, 0, { y: 0.02 }).put('tv', 3.5, -3.4, 0, { y: 0.02 }).put('tv', 3.05, -3.4, 0, { y: 0.67 }).put('office_chair', -1, -2).lit(1, 1, { kind: 'bulb' }), { doc: true, minDepth: 2 }),
    room('curtained_room', 'Behind the Curtain', [7, 8, 2.8], 'n0 e0', b => b.wall('n', 'curtain', -2).along('w', 'video_shelf', -2.8, 2.8, 1.45).wall('s', 'video_shelf', [-0.8, 0.7]).put('armchair', 1.6, 1.6, 3).put('tv', 0, 2, 2, { y: 0.02 }).light(0, 0, { kind: 'glow', color: 0xff5a5a, intensity: 0.9, y: 2.5 }), { weight: 1 }),
    room('stockroom', 'Stockroom', [12, 10, 3.4], 'w0 e-2 s3', b => b.along('n', 'shelf', -5, 5, 1.35).row('shelf', -3, 0.4, 1.35, 0, 4).stack('cardboard_boxes', -5, 3.6, 2).put('cardboard_boxes', -4, 3.6).wall('e', 'locker', [2, 2.6]).put('pallet', 0, 3.4).wall('s', 'extinguisher', -1).lit(2, 1, { kind: 'panel' }, 2), { weight: 1.3 }),
    room('viewing_booths', 'Viewing Booths', [14, 8, 3], 'w0 e0', b => { for (const x of [-4, -1.4, 1.2, 3.8]) b.part(x - 1.2, -4, x - 1.2, -1.4).put('armchair', x, -1.9, 2).wall('n', 'tv', x, { y: 0.5 }); b.wall('s', 'video_shelf', [-4, -2.5, 2.5, 4]).lit(2, 1, { kind: 'panel', intensity: 0.5 }, 2); }, { doc: true }),
    room('your_tape', 'A Tape With Your Name On It', [8, 8, 2.8], 's0 n0', b => b.put('tv', 0, 0, 0, { y: 0.55 }).put('nightstand', 0, 0).put('chair', 0, 1.8, 2).wall('w', 'video_shelf', [-1.6, 1.6]).put('anomaly_orb', 2.4, -1, 0, anomaly('orb')).light(0, 0.6, { kind: 'glow', color: 0xb8d0ff, intensity: 0.9, y: 1.4 }), { role: 'anomaly', minDepth: 3 }),
    room('overdue', 'Overdue', [18, 15, 3.2], 'n5 w-4', b => b.scatter('video_shelf', 12).scatter('returns_bin', 5).scatter('tv', 7).scatter('standee', 5).put('corpse', 0, 3).light(0, 0, { kind: 'panel', intensity: 0.4, flicker: 0.8 }).light(-6, 5, { kind: 'glow', color: 0xb8d0ff, intensity: 0.5, y: 0.7 }), { role: 'deep', minDepth: 5, features: { fog: 0.15 } }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'locker', 'toolbox', 'kitchen', 'vending'], {
    cabinet: [['junk.vhs_tape', 24, 0, 1, 2], ['tool.film', 8], ['component.electronics', 5], ['tool.video_camera', 1.6, 2]], desk: [['food.candy_bar', 9], ['junk.keycard', 5]], crate: [['component.electronics', 8], ['tool.film', 6, 0, 1, 2]], toolbox: [['component.electronics', 9, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.smiler', weight: 3, minDepth: 2, max: 2, when: 'dark' }, { entity: 'entity.window', weight: 2.5, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.observer', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.partygoer', weight: 1, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_40', docs: 6, hint: 'A laminated membership card. Level 4 desks have them, and so do the offices on Level 0.' },
  killEvent: { id: 'kill.level_40', text: 'Every television in the shop starts playing the same tape. It is the last ten seconds of yours.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.15, scarcity: 0.35,
  canonNote: 'The wiki lists this level as a video rental shop. Its page could not be read while this was written, so the aisles, booths and tapes are THRESHOLD\'s own.',
  wikiUrl: wiki(40),
};
