import type { FloorDef, PropKind } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(157), OUT = { outdoor: true };
/** A rank of pawns along an edge, one square apart, open at the ways through. The squares are two metres, so sides are multiples of four. */
const board = (b: RoomBuilder, edges = 'ew', step = 4) => {
  b.put('board_sheet', 0, 0);
  for (const e of edges) { const along = e === 'e' || e === 'w' ? b.d : b.w, off = (e === 'e' || e === 'w' ? b.w : b.d) / 2 - 1; for (let a = -along / 2 + 1; a <= along / 2 - 1 + 0.01; a += step) { const s = e === 'e' || e === 's' ? 1 : -1; if (e === 'e' || e === 'w') b.grid('piece_pawn', [s * off], [a]); else b.grid('piece_pawn', [a], [s * off]); } }
  return b;
};
/** Pieces by square: odd coordinates are the middles of squares. */
const set = (b: RoomBuilder, list: readonly (readonly [PropKind, number, number, number?])[]) => { for (const [k, x, z, r] of list) b.put(k, x, z, r ?? 0); return b; };

export const level_157: FloorDef = {
  id: 'floor.level_157', number: 157, name: 'Level 157', subtitle: 'The Chess Game', status: 'active',
  summary: 'A level plain of black and white marble with a game in progress. It is not clear whose move it is. The pieces are taller than you, extremely civil inside their own borders, and the borders are not marked.',
  danger: 2, techEra: 'Moulded plastic on marble',
  palette: { wall: 0xe4dcc6, wall2: 0x3a3c46, floor: 0xe0d8c2, ceiling: 0x101418, trim: 0x6a5a3c, accent: 0xa8262c, light: 0xfffae4, fog: 0xc8dccc, fogDensity: 0.0095, ambient: 0.78, pristine: true, grade: { tint: 0xfcfff2, sat: 1.12, contrast: 1.12 }, wallTex: 'field', floorTex: 'concrete', ceilTex: 'sky', sky: { top: 0x5aa892, low: 0xe4eecc, far: 'plain', sun: { az: 118, el: 27, color: 0xfff0c0, k: 1.35 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.4, machinery: 0, water: 0, tone: 110, reverb: 0.25, footstep: 'tile', oneshots: ['knock', 'distant_steps', 'creak', 'whisper'] },
  quirks: ['no_live_shift'], rooms: { min: 11, max: 15 }, runSeconds: 1320, powerCost: 29,
  modules: [
    room('threshold', 'e4', [32, 32, 6], 'n0 s0 e0', b => set(board(b, 'w'), [['piece_knight', 7, -7, 1], ['piece_bishop', -7, 5], ['piece_pawn', 5, 9], ['piece_pawn', -5, -9]]).put('game_table', -6.6, -3).put('chair', -6.6, -1.9, 2).put('chair', -6.6, -4.1).put('crate', 9, 5), { role: 'threshold', features: OUT }),
    room('front_line', 'The Front', [48, 36, 6], 'n0 s0 w0', b => { board(b, ''); for (let i = 0; i < 12; i++) { const x = -22 + i * 4 + 1; if (Math.abs(x) > 2) set(b, [['piece_pawn', x, -5]]); if (Math.abs(x) > 2 && i % 3) set(b, [['piece_pawn', x, 7]]); } return set(b, [['piece_knight', 11, -11], ['piece_knight', -13, 13, 2], ['piece_felled', 7, 1], ['piece_felled', -9, 3, 1]]).put('corpse', 4.4, 0.6).put('crate', -14, -11); }, { doc: true, weight: 1.8, features: OUT }),
    room('tower', 'Rook Tower', [44, 44, 6], 'n0 s0 e0', b => set(board(b, 'w'), [['rook_tower', -11, -5], ['piece_pawn', -5, 3], ['piece_pawn', -13, 5], ['piece_bishop', 9, 11], ['piece_knight', 11, -11, 3]]).put('barrel', -5.4, -7).put('barrel', -5.4, -8).put('crate', -7, 1).put('bench', 6, -4, 3), { doc: true, weight: 1.6, features: OUT }),
    room('diagonal', 'Bishop\'s Diagonal', [40, 60, 6], 'n0 s0', b => { board(b, 'ew', 6); for (let i = 0; i < 7; i++) { const x = -15 + i * 4, z = -23 + i * 8; if (Math.abs(x) > 2) set(b, [[i % 2 ? 'piece_pawn' : 'piece_bishop', x, z]]); } return b.put('suitcase', 5, -6).put('crate', -9, 7).put('game_table', 8.4, -14).put('chair', 8.4, -13, 2); }, { weight: 1.6, features: OUT }),
    room('taken', 'Taken', [44, 40, 6], 'n0 s0 w8', b => set(board(b, 'e'), [['piece_felled', -9, -9], ['piece_felled', -5, -3, 1], ['piece_felled', 7, -7, 1], ['piece_felled', 11, 3], ['piece_felled', -13, 1, 1], ['piece_felled', 5, 9], ['piece_felled', -7, 13], ['piece_crowned', 13, -13]]).put('corpse', -3, 3).put('nest', 9, 6.6).put('toy_chest', -11, 8), { doc: true, weight: 1.5, minDepth: 1, features: OUT }),
    room('knights', 'Two Forward, One Across', [48, 48, 6], 'n0 s0 e0 w0', b => set(board(b, ''), [['piece_knight', -7, -11], ['piece_knight', -11, -7, 1], ['piece_knight', 9, -9, 3], ['piece_knight', 11, 7, 2], ['piece_knight', -9, 9, 1], ['piece_knight', 5, 13, 2], ['piece_pawn', 15, -15], ['piece_pawn', -15, 15], ['piece_pawn', 17, 13], ['piece_pawn', -17, -13]]).put('crate', 5, -5).put('barrow', -5, 5), { weight: 1.4, features: OUT }),
    room('ready_room', 'Rook, First Floor', [11, 11, 3], 'n0 e2', b => b.put('game_table', -2.4, 1.6).put('chair', -2.4, 2.7, 2).put('chair', -2.4, 0.5).wall('w', 'bookshelf', [-3.6, -2.4]).wall('s', 'kitchen_counter', [2, 3.6]).wall('s', 'fridge', 0.4).wall('w', 'crate', 4).wall('e', 'gear_stand', -2.6).lit(1, 2, { kind: 'bulb', color: 0xffdca0 }), { weight: 1 }),
    room('paint_store', 'Rook, Second Floor', [10, 9, 3], 's0 w0', b => b.along('n', 'shelf', -4, 4, 1.35).wall('e', 'barrel', [-2, -1.2, -0.4]).put('workbench', 1, 1.2).wall('e', 'bed', 2.8).put('easel', -3, 2.8).wall('w', 'locker', [-3, -2.4]).lit(1, 1, { kind: 'bulb', color: 0xffdca0 }), { weight: 0.9 }),
    room('neutral', 'Neutral Square', [36, 36, 6], 'n0 s0', b => set(board(b, 'ew'), [['piece_crowned', 9, -9]]).put('field_tent', -8, -4, 1).put('field_tent', -8, 2, 1).put('meg_crate', 6, 3).put('meg_table', 7, 6, 3).put('campfire', -4, -1).put('game_table', 5.4, -3).put('chair', 5.4, -1.9, 2).put('water_tank', -10, 7), { role: 'outpost', minDepth: 2, features: OUT }),
    room('your_move', 'Your Move', [32, 32, 6], 'n0 s0', b => set(board(b, ''), [['piece_crowned', -9, -5], ['piece_crowned', 9, 5], ['piece_pawn', -5, -9], ['piece_pawn', 7, 11]]).put('game_table', -4, 0).put('chair', -4, 1.1, 2).put('chair', -4, -1.1).put('crate', -7.4, 0, 1).put('anomaly_clock', -7.3, 0, 1, { ...anomaly('wrong_clock'), y: 0.9 }).put('signpost', 5, -6), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('back_rank', 'Back Rank', [52, 60, 6], 'n0 s0', b => { set(board(b, ''), [['rook_tower', -17, -17], ['rook_tower', 17, -17], ['piece_knight', -11, -13], ['piece_knight', 11, -13], ['piece_bishop', -7, -13], ['piece_bishop', 7, -13], ['piece_crowned', -3, -13], ['piece_crowned', 3, -13]]); for (let i = 0; i < 10; i++) { const x = -19 + i * 4; if (Math.abs(x) > 2) set(b, [['piece_pawn', x, -5]]); } return set(b, [['piece_felled', 6, 5], ['piece_felled', -8, 11, 1]]).put('corpse', 3, 7).put('corpse', -4, 3, 1).put('meg_crate', 11, 9).put('nest', -13, 7).put('crate', 15, -7.4); }, { role: 'deep', minDepth: 5, features: OUT }),
  ],
  loot: stock(['crate', 'barrel', 'suitcase', 'desk', 'cabinet', 'locker', 'kitchen', 'fridge', 'nest', 'medkit', 'toolbox'], {
    crate: [['component.wood', 12, 0, 1, 3], ['junk.toy', 9], ['junk.trophy', 5]], barrel: [['component.salt', 5], ['water.clean_bottle', 7], ['tool.chalk', 6]], kitchen: [['food.bread', 9], ['food.cheese', 7]], cabinet: [['junk.trophy', 8], ['research.document_page', 16, 0, 1, 2]], nest: [['junk.toy', 9]], locker: [['weapon.bat', 4], ['weapon.spear', 1.6, 2]],
  }),
  spawns: [
    { entity: 'entity.pawn', weight: 4, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.blue_knight', weight: 1, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.observer', weight: 1, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.stalker', weight: 0.6, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_157', docs: 4, hint: 'A wooden pawn. The hotel on Level 5 has a table set up for two in a room nobody booked. The games cupboard at the school on Level 52 is one short, and so is a drawer on Level 4.' },
  killEvent: { id: 'kill.level_157', text: 'A long way off somebody says a single word, quite gently. All over the board the pieces begin to be put away.' },
  radio: 'clear', megCache: 0.3, outpost: 0.35, scarcity: 0.4,
  canonNote: 'An endless flat board of chequered marble divided into kingdoms with borders only the residents can see. The people are chess pieces of large hard plastic who speak well, never eat or sleep, and attack outsiders from other kingdoms. Rook towers about fifteen metres high hold food, paint and beds. One leaves by winning a game against the largest kingdom, led by a being with an impossible triangle for a head. THRESHOLD doubles the squares, makes most of the pieces scenery, and accepts a fuse instead of a win.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-157',
};
