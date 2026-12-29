import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(12), OUT = { outdoor: true };
/** Flat white over every wall, leaving the doorways named in `doors` open to 2.2 m. */
const white = (b: RoomBuilder, doors: string) => {
  const holes = doors.split(' ').map(s => [s[0]!, Number(s.slice(1))] as const);
  for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; for (let a = -L / 2 + 0.25; a < L / 2; a += 0.5) { const door = holes.some(([k, at]) => k === w && Math.abs(at - a) < 0.8); b.wall(w, 'white_lining', a, door ? { y: 2.3 } : {}); } }
  return b;
};
const blank = (b: RoomBuilder) => b.put('white_void', 0, 0);
/** Furniture the floor has begun to close over, thinly spread. Seeded by the room, never in a doorway. */
const strewn = (b: RoomBuilder, tables: number, robes: number) => b.scatter('sunken_table', tables, {}, 3).scatter('sunken_wardrobe', robes, {}, 3);

export const level_12: FloorDef = {
  id: 'floor.level_12', number: 12, name: 'Level 12', subtitle: 'The White Room', status: 'active',
  summary: 'A small white room with a table, a chair and a locked door. Outside it, more white. Pictures taken here come home blank, so write things down while you still know what they are.',
  danger: 2, techEra: 'Undated',
  palette: { wall: 0xf3f3ef, wall2: 0xe4e4de, floor: 0xf0f0ec, ceiling: 0xf6f6f2, trim: 0xdcdcd4, accent: 0xb9b2a4, light: 0xffffff, fog: 0xf0f1f2, fogDensity: 0.011, ambient: 1.0, pristine: true, grade: { tint: 0xfdfeff, sat: 0.6, contrast: 1.04 }, wallTex: 'field', floorTex: 'tile', ceilTex: 'tile', sky: { top: 0xf0f2f4, low: 0xf4f5f6, far: 'plain' } },
  ambience: { hum: 0.35, hvac: 0.05, drip: 0, wind: 0, machinery: 0, water: 0, tone: 110, reverb: 0.15, footstep: 'tile', oneshots: ['whisper', 'knock', 'distant_steps'] },
  quirks: ['sanity_drain', 'hallucinations', 'no_live_shift'], rooms: { min: 12, max: 16 }, runSeconds: 1080, powerCost: 34,
  modules: [
    room('threshold', 'The Room You Start In', [9, 8, 3], 'n0 s0 e2', b => white(b, 'n0 s0 e2').put('table', 0, 0).put('chair', 0, 0.85, 2).put('test_card', -3.6, -2.8, 1).put('papers', 0.2, 0, 0, { y: 0.75 }).wall('w', 'locker', 1.6).wall('n', 'filing_cabinet', -3).lit(2, 2, { kind: 'panel' }), { role: 'threshold' }),
    room('expanse', 'The Expanse', [80, 80, 6], 'n0 s8 e-10 w12', b => strewn(blank(b).put('sunken_table', -7, -4).put('sunken_wardrobe', 6, -9, 1).put('copycat_door', -14, 6, 1).put('test_card', 4, 5, 2), 9, 7).scatter('chair', 9), { weight: 2.2, doc: true, features: OUT }),
    room('copycat_doors', 'Copycat Doors', [70, 60, 6], 'n0 s0 w-8', b => { blank(b); for (const [x, z, r] of [[-6, -10, 0], [5, -13, 1], [12, -4, 0], [-14, -2, 1], [-3, 3, 0], [8, 7, 1], [-11, 12, 0], [17, 14, 0], [22, -16, 1], [-24, -14, 0]] as const) b.put('copycat_door', x, z, r); return b.scatter('chair', 6).put('corpse', 9.6, 7.4, 1); }, { weight: 1.5, doc: true, features: OUT }),
    room('half_office', 'An Office, Up to the Knees', [60, 60, 6], 'n-6 s6 e0', b => blank(b).row('sunken_table', -8, -6, 5, 0, 4).row('sunken_table', -8, 1, 5, 0, 4, 2).put('filing_cabinet', -13, -6, 1).put('filing_cabinet', -13, -5.3, 1).put('water_cooler', 13, -4, 3).put('test_card', -3, 8).put('test_card', 7, 9, 3).scatter('papers', 12).scatter('office_chair', 7), { weight: 1.3, features: OUT }),
    room('white_corridor', 'White Corridor', [3.6, 22, 3], 'n0 s0 e-6 w6', b => white(b, 'n0 s0 e-6 w6').put('chair', 1.2, 4, 3).put('test_card', -1.2, -4, 1).wall('e', 'filing_cabinet', 9).wall('w', 'painting', -8).lit(1, 5, { kind: 'panel' }), { weight: 1.4 }),
    room('observation', 'Observation', [12, 9, 3], 'w0 s3', b => white(b, 'w0 s3').put('desk', -1.5, -1.6).put('desk', 1.5, -1.6).put('office_chair', -1.5, -0.8, 2).put('office_chair', 1.5, -0.8, 2).put('monitor', -1.5, -1.7, 0, { y: 0.75 }).put('monitor', 1.5, -1.7, 0, { y: 0.75 }).put('test_card', 4.8, -3.2, 3).put('test_card', 4.8, -1.8, 3).put('test_card', 4.8, -0.4, 3).wall('n', 'filing_cabinet', [-4.8, -4.2, -3.6]).wall('n', 'whiteboard', 1).lit(2, 2, { kind: 'panel' }), { weight: 1.2, doc: true }),
    room('wardrobes', 'Everybody\'s Wardrobes', [56, 56, 6], 'n0 s-6 e8', b => { blank(b); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; b.put('sunken_wardrobe', Math.cos(a) * 14, Math.sin(a) * 14, i); } return b.put('rug', 0, 0).put('armchair', 0, 1.4, 2).put('floor_lamp', 1.4, 0.6); }, { weight: 1.1, minDepth: 2, doc: true, features: OUT }),
    room('sleepers', 'Provisional Camp', [14, 11, 3], 'n-3 s3', b => white(b, 'n-3 s3').put('sleeping_bag', -4.6, 0).put('sleeping_bag', -3.4, 0.2).put('sleeping_bag', -2.2, 0).put('meg_crate', 3.6, -3.4).put('meg_crate', 5, -3.4).put('meg_table', 4.4, 1.6).wall('e', 'meg_banner', 0).put('chair', 4.4, 2.6, 2).put('test_card', 0.4, -4.4).lit(2, 2, { kind: 'panel' }), { role: 'outpost', minDepth: 2 }),
    room('one_hour', 'One Hour', [10, 10, 3], 's0 w0', b => white(b, 's0 w0').put('chair', 0, 0, 2).wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).put('copycat_door', 0, -2.6).wall('e', 'chair', [-3, -2, -1, 0, 1, 2, 3]).lit(1, 1, { kind: 'panel' }), { role: 'anomaly', minDepth: 2 }),
    room('stair_up', 'A Way Up', [60, 60, 6], 'n0 w0', b => strewn(blank(b).put('stairs_nowhere', 0, 2, 0, anomaly('stairs_nowhere')).put('chair', 2.4, 4), 5, 4), { role: 'anomaly', minDepth: 3, weight: 0.8, features: OUT }),
    room('last_furniture', 'Where the Furniture Stops', [100, 100, 6], 'n-12 s12', b => blank(b).put('corpse', -4, -6).put('corpse', 3, 4, 1).put('corpse', 14, -20).put('backpack_abandoned', 3.8, 5).put('sunken_table', 0, -8).put('sunken_wardrobe', -9, 10, 1).put('copycat_door', 6, -16).put('test_card', -6, -4, 1).put('suitcase', 13, -19).scatter('sunken_wardrobe', 4, {}, 6), { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.35 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'dresser', 'suitcase', 'medkit'], {
    dresser: [['component.cloth', 14, 0, 1, 3], ['junk.gold_watch', 4], ['junk.snow_globe', 3], ['food.granola_bar', 5], ['water.almond', 2]], cabinet: [['research.document_page', 18, 0, 1, 3], ['research.field_notes', 5, 1], ['tool.film', 8]], desk: [['junk.wall_clock', 5], ['medical.sedatives', 4], ['tool.chalk', 8, 0, 1, 2]], locker: [['tool.video_camera', 1.5, 2], ['tech.radio', 4]],
  }),
  spawns: [
    { entity: 'entity.window', weight: 3, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 3, minDepth: 2, max: 2, when: 'lowSanity' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_12', docs: 7, hint: 'A key with no cuts in it. People who looked too long into a window on Level 11 were found holding one. So was a desk drawer on Level 0.' },
  killEvent: { id: 'kill.level_12', text: 'The door you started from is locked. So is the one beside it. There was not one beside it.' },
  radio: 'distorted', megCache: 0.2, outpost: 0.25, scarcity: 0.55,
  canonNote: 'A small bright white room with a table, a chair and a locked door, later found to open on an endless white space of old furniture sinking into the floor. Recordings come out blank, memory goes vague, and leaving takes patience and the right door. The wiki records no creatures of its own: the Window is only how people arrive. The others are THRESHOLD\'s.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-12',
};
