import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki, type RoomBuilder } from './helpers.ts';

const room = roomsFor(31), PINK = 0xff7ac0, CYAN = 0x6ad8ff, GOLD = 0xffc860;
const party = (b: RoomBuilder, spots: [number, number, number][], y = 3.6) => { for (const [x, z, c] of spots) b.light(x, z, { kind: 'glow', color: c, intensity: 1.2, range: 10, y }); return b; };

export const level_31: FloorDef = {
  id: 'floor.level_31', number: 31, name: 'Level 31', subtitle: 'The Roller Rink', status: 'active',
  summary: 'Coloured lights, warm popcorn and a song you nearly remember. Nothing here will hurt you. People have still died of staying.',
  danger: 1, techEra: '1970s to 1980s leisure',
  palette: { wall: 0x5a3f74, wall2: 0xb8455e, floor: 0x9a6a3e, ceiling: 0x2c2638, trim: 0xd8a24a, accent: 0xff7ac0, light: 0xffd6a0, fog: 0x2c1c34, fogDensity: 0.026, ambient: 0.3, grade: { tint: 0xffe6f0, sat: 1.12, contrast: 1.06 }, wallTex: 'panel', floorTex: 'wood', ceilTex: 'plaster' },
  ambience: { hum: 0.2, hvac: 0.2, drip: 0, wind: 0, machinery: 0.1, water: 0, tone: 98, reverb: 0.5, footstep: 'wood', oneshots: ['tv', 'phone', 'distant_steps', 'whisper'] },
  quirks: ['sanity_drain', 'no_live_shift'], rooms: { min: 18, max: 26 }, runSeconds: 1200, powerCost: 36,
  modules: [
    room('threshold', 'Skate Hire', [13, 10, 3.4], 'n0 s0 e2', b => party(b.put('reception_desk', -3, -2.6).wall('n', 'skate_rack', [-5.4, -3.9, -2.4]).wall('w', 'skate_rack', 1).wall('s', 'bench', [-3.4, 3.4]).wall('e', 'neon_sign', -2.4).wall('n', 'plant', 5.6).put('rug', 0, 1).lit(2, 1, { kind: 'bulb' }), [[-4, 2, PINK], [4, -2, CYAN]], 2.9), { role: 'threshold' }),
    room('main_rink', 'The Main Rink', [28, 20, 6], 'n-8 s8 e0 w0', b => party(b.row('rink_rail', -8.4, -5.6, 2.4, 0, 8).row('rink_rail', -8.4, 5.6, 2.4, 0, 8).put('mirror_ball', 0, 0, 0, { y: 4.4 }).put('mirror_ball', -7, 0, 0, { y: 4.6 }).put('mirror_ball', 7, 0, 0, { y: 4.6 }).wall('n', 'bench', [2, 5, 8]).wall('s', 'bench', [-2, -5, -8]).wall('n', 'neon_sign', 0, { y: 3 }).put('balloons', 11, -7).put('standee', -11.4, 7, 1), [[-9, -4, PINK], [0, -4, CYAN], [9, -4, GOLD], [-9, 4, CYAN], [0, 4, PINK], [9, 4, PINK]], 5), { doc: true, weight: 1.6 }),
    room('back_straight', 'The Back Straight', [6, 24, 4], 'n0 s0 e-7 w7', b => party(b.row('rink_rail', -2.4, -4, 0, 2.4, 4, 1).row('rink_rail', 2.4, -4, 0, 2.4, 4, 1).put('mirror_ball', 0, 0, 0, { y: 2.9 }), [[0, -8, PINK], [0, 0, CYAN], [0, 8, GOLD]], 3.4), { weight: 1.8 }),
    room('arcade', 'Free Play Arcade', [16, 12, 3.4], 'n-4 s4 w0', b => party(b.along('n', 'arcade_cabinet', -2, 7.4, 0.95).along('e', 'arcade_cabinet', -5, 5, 0.95).row('arcade_cabinet', -4, -0.6, 0.9, 0, 6).row('arcade_cabinet', -4, 0.6, 0.9, 0, 6, 2).wall('s', 'vending_machine', [-6, -4.9]).wall('w', 'neon_sign', 3), [[-4, 3, PINK], [4, 3, CYAN], [0, -4, GOLD]], 3), { doc: true, weight: 1.3 }),
    room('food_court', 'Snack Counter', [14, 11, 3.4], 'w0 e2', b => party(b.wall('n', 'kitchen_counter', [-5.6, -3.95, -2.3, -0.65]).wall('n', 'fridge', 1).wall('n', 'vending_machine', 2.6).dining(-3.6, 1.6, 0, 'round_table').dining(0, 1.6, 0, 'round_table').dining(3.6, -1, 0, 'round_table').wall('n', 'neon_sign', -3).wall('s', 'trash_can', 5).put('balloons', 5.8, 4).lit(2, 1, { kind: 'bulb' }), [[-3, 3, GOLD], [4, 3, PINK]], 3), { doc: true }),
    room('party_room', 'Party Room 2', [10, 9, 3], 's0 e-1', b => party(b.put('party_table', 0, -1).put('party_table', 2, -1).row('chair', -0.7, -1.8, 0.9, 0, 4).row('chair', -0.7, -0.2, 0.9, 0, 4, 2).put('balloons', -3.6, -3).put('balloons', 4, 3).put('balloons', -4, 3).wall('n', 'painting', [-2, 2]).wall('w', 'tv', 1, { y: 0.02 }), [[0, 0, GOLD]], 2.7), { weight: 0.9 }),
    room('dj_booth', 'DJ Booth', [8, 8, 3.2], 'n0 w1', b => party(b.put('ship_console', 0, 0.6, 2, { noHaul: true }).put('radio_station', 2.6, 1.6, 3).wall('s', 'video_shelf', [-2.4, -0.9, 0.6]).put('office_chair', 0, 1.7, 0).wall('e', 'neon_sign', -2), [[0, -2, CYAN]], 2.9), { minDepth: 2, weight: 0.8 }),
    room('cinema', 'The Little Cinema', [14, 16, 4.4], 's-4 e5', b => b.wall('n', 'whiteboard', 0, { y: 1.4 }).wall('n', 'curtain', [-2.4, 2.4]).row('airport_seats', -3, -2, 0, 1.8, 5, 2).row('airport_seats', 1.4, -2, 0, 1.8, 4, 2).put('tv', 0, -6.6, 0, { y: 0.02 }).wall('w', 'standee', -6).light(0, -6, { kind: 'glow', color: 0xbcd4ff, intensity: 1.3, y: 2 }).light(-5, 6, { kind: 'bulb', intensity: 0.3 }), { doc: true, minDepth: 2 }),
    room('locker_bay', 'Locker Bay', [9, 7, 3], 'w0 n2 s-2', b => b.along('e', 'locker', -3, 3, 0.52).wall('s', 'locker', [1, 1.55, 2.1, 2.65]).put('bench', 0, 0.4).put('backpack_abandoned', 0.4, 1).lit(1, 1, { kind: 'bulb' }), { weight: 1.2 }),
    room('last_song', 'The Last Song', [12, 12, 4], 'w0 s0', b => party(b.put('mirror_ball', 0, 0, 0, { y: 2.9 }).wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).row('rink_rail', -3.6, -3.6, 2.4, 0, 4).wall('e', 'bench', [-2, 2]).put('standee', 3, 3, 2).put('standee', 3.8, 2.4, 2), [[0, 0, PINK]], 3.6), { role: 'anomaly', minDepth: 3 }),
    room('stayed_too_long', 'People Who Stayed', [18, 14, 4], 'n4 w-3', b => party(b.wall('s', 'bench', [-6, -3, 0, 3]).put('corpse', -6, 5.2).put('corpse', 0, 5).put('corpse', 4, 0, 1).put('mirror_ball', 0, 0, 0, { y: 3 }).wall('e', 'arcade_cabinet', [-3, -2, 2, 3]).put('balloons', -7, -5).put('party_table', -4, -2), [[-4, 0, CYAN], [5, 2, PINK]], 3.4), { role: 'deep', minDepth: 5, features: { fog: 0.12 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'vending', 'fridge', 'kitchen', 'suitcase', 'crate'], {
    vending: [['food.soda', 16], ['water.almond', 4]], locker: [['junk.toy', 8], ['tool.glowstick', 7, 0, 1, 3], ['junk.wallet', 6]], kitchen: [['food.sandwich', 8]], cabinet: [['junk.vhs_tape', 10], ['component.electronics', 6]], fridge: [['food.soda', 12], ['food.cheese', 8]],
  }),
  spawns: [{ entity: 'entity.faceling', weight: 6, minDepth: 1, max: 5, when: 'always' }, { entity: 'entity.partygoer', weight: 0.8, minDepth: 5, max: 1, when: 'late' }, { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' }],
  unlock: { key: 'item.key.level_31', docs: 11, hint: 'The lockers on Level 4 hold a green play card. So do the coat pockets of the city on Level 11.' },
  killEvent: { id: 'kill.level_31', text: 'The announcer says it is time for the last song. It has been a wonderful evening. The song does not end.' },
  radio: 'clear', megCache: 0.15, outpost: 0.1, scarcity: 0.3,
  canonNote: 'A looping roller rink with an arcade, food counter, skate hire and cinema, staffed by mostly gentle Facelings. Nothing attacks. The danger is comfort: people lose track of time and do not leave.',
  wikiUrl: wiki(31),
};
