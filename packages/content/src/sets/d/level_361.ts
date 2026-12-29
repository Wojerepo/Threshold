import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { WIKI } from './common.ts';

const room = roomsFor(361), OUT = { outdoor: true };
/** Rows of empty bays along both sides, and a mast every so often. */
const park = (b: RoomBuilder, masts = 2) => {
  const n = Math.floor((b.d - 8) / 11), nx = Math.floor((b.w / 2 - 5) / 10);
  for (let j = 0; j < n; j++) for (let i = 0; i < nx; i++) for (const s of [-1, 1]) b.put('bay_lines', s * (9.4 + i * 10.1), (j - (n - 1) / 2) * 11, j % 2 ? 2 : 0);
  for (let k = 0; k < masts; k++) b.put('lamp_mast', k % 2 ? 4.4 : -4.4, (k - (masts - 1) / 2) * (b.d / Math.max(2, masts)) + 1.6);
  return b;
};
/** A grazing herd: loose, all pointed much the same way, never on the path between the doors. */
const herd = (b: RoomBuilder, cx: number, cz: number, n: number, r: number, rot = 0, calves = 0) => {
  let k = 0; for (let i = 0; i < 400 && k < n; i++) { const a = i * 2.39996, q = r * Math.sqrt((i + 0.5) / n), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (q > r * 1.05) break; b.put(k < calves ? 'trolley_calf' : 'herd_trolley', x, z, k % 7 === 3 ? rot + 1 : rot); k++; } return b;
};

export const level_361: FloorDef = {
  id: 'floor.level_361', number: 361, name: 'Level 361', subtitle: 'Long Stay', status: 'active',
  summary: 'A car park at sunset with one car in it and several thousand trolleys, which have been left alone long enough to have habits. Approach from the side. Do not come between a trolley and a small trolley.',
  danger: 2, techEra: 'Out-of-town retail',
  palette: { wall: 0x868a90, wall2: 0x5f5a54, floor: 0x727a84, ceiling: 0x101418, trim: 0x4a4640, accent: 0xf07a28, light: 0xffd6a0, fog: 0xd89a78, fogDensity: 0.0065, ambient: 0.85, grade: { tint: 0xfff0e2, sat: 1.1, contrast: 1.06 }, wallTex: 'field', floorTex: 'asphalt', ceilTex: 'sky', sky: { top: 0x3a4a80, low: 0xf2a878, far: 'plain', sun: { az: 262, el: 13, color: 0xffb070, k: 1.35 } } },
  ambience: { hum: 0.15, hvac: 0, drip: 0, wind: 0.6, machinery: 0.05, water: 0, tone: 47, reverb: 0.06, footstep: 'asphalt', oneshots: ['creak', 'dog', 'distant_steps', 'siren'] },
  quirks: ['no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1380, powerCost: 24,
  modules: [
    room('threshold', 'Bay 1', [50, 48, 5], 'n0 s0 w8', b => park(b, 2).put('trolley_bay', 9, 6).put('trolley_line', 9, 7).put('signpost', 3.2, -10).put('crate', 11.6, -4).put('backpack_abandoned', 10.4, -3).put('herd_trolley', -8, -9, 1).put('herd_trolley', -9.4, -8, 1).put('trolley_calf', -8.8, -6.8, 1), { role: 'threshold', features: OUT }),
    room('grazing', 'The Herd at Rest', [90, 90, 5], 'n0 s0 e-12 w12', b => herd(herd(herd(park(b, 6), -13, -14, 24, 9, 1, 4), 13, 10, 24, 9, 1, 3), -14, 22, 10, 5, 0, 2).put('trolley_bull', -7.6, -20, 1).put('car', 27, -8, 1).put('corpse', 25.4, -6), { weight: 2, doc: true, features: OUT }),
    room('waterhole', 'The Puddle', [80, 76, 5], 'n-12 s12 e0', b => { park(b, 0).put('great_puddle', 0, 0).put('lamp_mast', 16, -14).put('lamp_mast', -18, 14); for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283, ew = Math.abs(Math.cos(a)) > 0.72; b.put(i % 6 === 2 ? 'trolley_calf' : 'herd_trolley', Math.cos(a) * (ew ? 7.8 : 7.4), Math.sin(a) * (ew ? 5.4 : 5.8), ew ? (Math.cos(a) > 0 ? 3 : 1) : Math.sin(a) > 0 ? 2 : 0); } return herd(b, -26, -16, 12, 6, 1, 2).put('trolley_bull', 12, 5, 3).put('barrel', 15, -12.6).put('suitcase', -10.6, 7); }, { weight: 1.4, doc: true, features: { ...OUT } }),
    room('crossing', 'The Crossing', [56, 60, 5], 'n0 s0', b => { park(b, 2); for (let j = 0; j < 5; j++) for (let i = 0; i < 17; i++) if (!(j === 2 && i > 13) && !((i * 7 + j * 5) % 11 === 0)) b.put('herd_trolley', -20.4 + i * 1.52 + (j % 2) * 0.5, -4 + j * 2, 1); return b.put('trolley_bull', 11, -4, 1).put('trolley_bull', 14, 4, 1).put('trolley_calf', 9, 0, 1).put('trolley_calf', 10, 0.8, 1).put('crate', -3.4, 14); }, { weight: 1.5, doc: true, features: OUT }),
    room('nursery', 'The Nursery', [60, 56, 5], 'n0 s-10 e0', b => { park(b, 2); for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 1.5 + Math.sqrt(i) * 1.15; b.put('trolley_calf', 14 + Math.cos(a) * q, -12 + Math.sin(a) * q, i); } for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, ew = Math.abs(Math.cos(a)) > 0.72; b.put('herd_trolley', 14 + Math.cos(a) * 9.4, -12 + Math.sin(a) * 9.4, ew ? (Math.cos(a) > 0 ? 1 : 3) : Math.sin(a) > 0 ? 0 : 2); } return b.put('trolley_bay', -14, 10, 1).put('crate', -13, 14).put('bench', -10, 5, 2); }, { weight: 1.3, minDepth: 1, doc: true, features: OUT }),
    room('migration', 'Heading for the Exit', [40, 110, 5], 'n0 s0', b => { park(b, 4); for (let i = 0; i < 36; i++) b.put(i % 9 === 4 ? 'trolley_calf' : 'herd_trolley', 6.8 + (i % 3) * 1.3 + ((i * 7) % 5) * 0.12, -44 + Math.floor(i / 3) * 7 + (i % 3) * 1.9, 2); return b.put('trolley_bull', -7, -30, 2).put('trolley_bull', 8.2, 46, 2).put('signpost', 3.6, 0).put('corpse', -6, 10).put('barrel', -7, 26); }, { weight: 1.7, features: OUT }),
    room('roost', 'Where They Line Up', [64, 60, 5], 'n0 s0 w-10', b => { park(b, 2); for (let i = 0; i < 6; i++) for (const x of [10, 13, 16]) if (i !== 3) b.put('trolley_line', x, -18 + i * 3.42); for (let i = 0; i < 4; i++) b.put('trolley_line', -11, 2 + i * 3.42); return b.put('trolley_bay', -11, 8).put('car', -20, -12).put('suitcase', -18, -10); }, { weight: 1.3, features: OUT }),
    room('attendant', 'The Attendant\'s Hut', [8, 7, 2.8], 's0 e1', b => b.deskAt('n', -1).wall('n', 'filing_cabinet', 1).wall('w', 'locker', [-1, -0.4]).wall('w', 'couch', 1.6).wall('n', 'map_board', 2.6, { y: 1 }).put('trolley_calf', 1.6, -1.2, 3).put('rug', 0, 0.8).lit(1, 1, { kind: 'bulb' }), { weight: 0.9, doc: true }),
    room('underpass', 'Pedestrian Subway', [5, 26, 3], 'n0 s0', b => b.wall('w', 'graffiti', [-8, 4]).put('herd_trolley', 1.8, -4, 0).put('herd_trolley', -1.7, 6, 2).put('trash_can', 2, 9).put('trolley_calf', 1.9, -2.6).pipes('e').lit(1, 4, { kind: 'sodium' }, 3), { weight: 0.9 }),
    room('wardens', 'Outpost Token', [60, 52, 5], 'n0 s0', b => herd(park(b, 2).put('field_tent', -10, -3, 1).put('field_tent', -10, 2, 1).put('meg_table', -7, 6).put('meg_crate', -9, 7).put('meg_crate', -9, 8.2).put('campfire', -6, -0.6).put('water_tank', -13, 6).put('radio_station', -12, -7), 15, 4, 8, 4, 3, 2).put('fence', 9.6, 2, 1).put('fence', 9.6, 4.4, 1).put('fence', 9.6, 6.8, 1), { role: 'outpost', minDepth: 2, features: OUT }),
    room('the_car', 'The Only Car', [64, 64, 5], 'w0 e0', b => { park(b, 0).put('car', 0, 7, 0, anomaly('orb')).put('lamp_mast', 0, 11.4); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, x = Math.cos(a) * 8.6, z = 13 + Math.sin(a) * 9.4, ew = Math.abs(Math.cos(a)) > 0.7; if (z > 2.4) b.put('herd_trolley', x, z, ew ? (x > 0 ? 3 : 1) : z > 13 ? 2 : 0); } return b.put('suitcase', 2, 8); }, { role: 'anomaly', minDepth: 3, features: OUT }),
    room('stampede', 'Where It Turned', [50, 110, 5], 'n0 s0', b => { park(b, 3); for (let i = 0; i < 40; i++) b.put('herd_trolley', ((i * 5.3) % 32) - 16 + (Math.abs(((i * 5.3) % 32) - 16) < 2 ? 3 : 0), 9 - ((i * 3.7) % 40), 0); return b.put('trolley_bull', 5, 14, 0).put('trolley_bull', -6.4, 13, 0).put('trolley_bull', 9.4, 12.6, 0).put('corpse', -3, 18).put('corpse', 4, 22, 1).put('corpse', 1.6, 31).put('nest', -8, 36).put('car', 9, 26, 1); }, { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.16 } }),
  ],
  loot: stock(['car', 'crate', 'desk', 'cabinet', 'locker', 'suitcase', 'barrel', 'nest', 'medkit'], {
    floor: [['food.chips', 9], ['food.bread', 6], ['food.eggs', 5], ['water.clean_bottle', 8], ['junk.old_newspaper', 5]], car: [['power.fuel_can', 12], ['component.motor', 4], ['junk.license_plate', 8]], crate: [['food.canned_beans', 11], ['component.scrap', 14, 0, 1, 3]],
  }),
  spawns: [
    { entity: 'entity.hound', weight: 2.2, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 2, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.observer', weight: 1.2, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.neighborhood_watch', weight: 0.6, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_361', docs: 3, hint: 'A trolley token on a ring. Look on Level 1 among the lockers, or on Level 4 with the lost property.' },
  killEvent: { id: 'kill.level_361', text: 'Every wheel in the car park stops squeaking at once. Then, a long way off, one starts, and the rest join in.' },
  radio: 'clear', megCache: 0.3, outpost: 0.4, scarcity: 0.35,
  canonNote: 'Not canon. An invention of THRESHOLD: an endless car park whose abandoned trolleys have settled into the routines of large grazing animals.',
  wikiUrl: WIKI,
};
