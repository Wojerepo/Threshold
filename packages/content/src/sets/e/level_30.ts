import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(30), ISLE = { outdoor: true, cover: 'steppe' as const }, MEADOW = { outdoor: true, cover: 'grass' as const };
/** The edge of an island: stone lip, cloud piled against it, and nothing after that. */
const isle = (b: RoomBuilder, overhead: [number, number, number][] = []) => {
  for (const w of ['n', 'e', 's', 'w'] as const) { const L = (w === 'n' || w === 's' ? b.w : b.d) / 2; b.wall(w, 'cloud_edge', 0); b.along(w, 'cloud_bank', -L + 4, L - 4, 7.6); b.along(w, 'stone_lip', -L + 5.4, L - 5.4, 12); }
  for (const [x, z, y] of overhead) b.put('sky_island', x, z, 0, { y }); return b;
};

export const level_30: FloorDef = {
  id: 'floor.level_30', number: 30, name: 'Level 30', subtitle: 'Shifted Beyond Reality', status: 'active',
  summary: 'Islands of grass in an open sky, with a very long way between them and bridges that were not planned together. The weather is good. Now and then there is something of yours lying in the grass that you have not owned for twenty years.',
  danger: 3, techEra: 'Whatever you remember',
  palette: { wall: 0xa8a494, wall2: 0x8a8678, floor: 0x6f9c48, ceiling: 0x101418, trim: 0x7a6248, accent: 0xf4f8ff, light: 0xfffaf0, fog: 0xd8eafa, fogDensity: 0.004, ambient: 0.98, grade: { tint: 0xfbfdff, sat: 1.08, contrast: 1.03 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'sky', sky: { top: 0x2f78d0, low: 0xcfe8fc, far: 'plain', sun: { az: 206, el: 52, color: 0xfff4dc, k: 1.3 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.9, machinery: 0, water: 0, tone: 110, reverb: 0.12, footstep: 'snow', oneshots: ['flutter', 'whisper', 'phone', 'creak', 'tv'] },
  quirks: ['fast_shift', 'hallucinations'], rooms: { min: 10, max: 13 }, runSeconds: 1260, powerCost: 40,
  modules: [
    room('threshold', 'First Island', [36, 36, 6], 'n0 s0 e-5', b => isle(b, [[-10, -9, 13], [11, 6, 17]]).put('memory_corner', -7, -4).put('signpost', 3, -7).put('crate', 7, 6).put('backpack_abandoned', 5.6, 6.6).put('bench', 7, -3, 3).put('dead_tree', -8, 8).put('torn_ground', 5.4, 1), { role: 'threshold', features: ISLE }),
    room('meadow', 'Level Ground', [56, 54, 6], 'n0 s0 e0 w0', b => isle(b, [[-18, -16, 12], [16, -8, 18], [6, 18, 15]]).put('torn_ground', -8, -6).put('torn_ground', 10, 8).put('held_moment', 6, -10).put('held_moment', -12, 8).put('boulder', 15, -15).put('rock', -6, 13).put('camp_pine', -15, -4).put('camp_pine', 17, 4).put('camp_pine', -4, 18).put('suitcase', 6, 3).put('crate', -17, 13).put('picnic_table', 5, 14), { weight: 2, doc: true, features: MEADOW }),
    room('bridges', 'Two Bridges, One Place', [48, 44, 6], 'n-10 s10', b => isle(b, [[13, 11, 13], [-14, 9, 19]]).put('crossed_bridges', 2, -3).put('crossed_bridges', -12, 10, 1).put('stone_lip', -9, -8).put('stone_lip', 13, 4, 1).put('torn_ground', 3, 7.6).put('torn_ground', 14, -10).put('barrel', 11, -14).put('corpse', -4, 4, 1).put('signpost', 10, 2, 1), { weight: 1.6, doc: true, features: ISLE }),
    room('narrow_isle', 'A Narrow One', [18, 72, 6], 'n0 s0', b => isle(b, [[0, -20, 14], [2, 22, 18]]).put('torn_ground', 3, -20).put('torn_ground', -3, 4).put('torn_ground', 2.6, 24).put('held_moment', -4, -10).put('rock', 4, 12).put('dead_tree', -4, -28).put('suitcase', 3, -4).put('chair', 0.6, 16, 2).put('stone_lip', -4.4, 20).put('corpse', 4, 30), { weight: 1.7, features: ISLE }),
    room('bedrooms', 'Everybody\'s Bedroom', [48, 46, 6], 'n0 s0 w0', b => isle(b, [[14, -12, 14]]).put('memory_corner', -10, -10).put('memory_corner', 10, -9, 3).put('memory_corner', 11, 6, 3).put('memory_corner', -9, 9).put('memory_corner', 3, 0, 3).put('held_moment', -4, -3).put('held_moment', 5, 12).put('tv', -4, 4, 1).put('loft_horse', 4.6, -7).put('toy_chest', -14, 2, 1).put('bed', 16, -2, 3).put('torn_ground', -2.4, 14), { weight: 1.4, doc: true, features: ISLE }),
    room('sitting_room', 'Furniture in Long Grass', [36, 34, 6], 'e0 w0', b => isle(b, [[-8, 10, 15]]).put('couch', 0, -4).put('rug', 0, -2).put('tv', 0, 0.4, 2).put('armchair', -3, -2.4, 1).put('floor_lamp', 2.2, -4.2).put('bookshelf', -6, -6).put('piano', 6, -6).put('dresser', 8, 3, 3).put('table', -6, 6).put('chair', -6, 7, 2).put('chair', -6, 5).put('held_moment', 5, 6).put('dead_tree', 10, 9).put('phone_booth', -11, -2, 1), { weight: 1.2, features: ISLE }),
    room('picture_garden', 'Things You Had Forgotten', [42, 40, 6], 'n6 s-6 e0', b => { isle(b, [[-12, -11, 13]]); for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35; b.put('held_moment', Math.sin(a) * (6 + i * 0.7), Math.cos(a) * (6 + i * 0.6)); } return b.put('memory_corner', 0, 0).put('torn_ground', 12, -8).put('bench', -4.4, 1, 1).put('papers', 2.6, 3).put('crate', -13, 10); }, { weight: 1.1, minDepth: 1, doc: true, features: ISLE }),
    room('standing_place', 'Half a House', [44, 42, 6], 'n-8 s8', b => isle(b, [[12, 12, 16]]).put('timber_house', -8, 2, 1).put('memory_corner', 7, -7).put('lone_wall', 4, 4).put('lone_wall', 9, 5, 1).put('stairs_nowhere', 11, -1).put('mailbox', -2, 9).put('fence', -4, 12).put('fence', -6.4, 12).put('car', 1, 14, 1).put('torn_ground', -3, -10).put('hedge', -13, -7), { weight: 1.1, minDepth: 1, features: ISLE }),
    room('old_outpost', 'There Was an Outpost Here', [40, 38, 6], 'n0 s0', b => isle(b, [[-11, 9, 18]]).put('field_tent', -8, -4, 1).put('field_tent', 9, -6, 3).put('meg_crate', -4, -7).put('meg_crate', 6, 2).put('meg_table', -5, 3).put('meg_table', 8, 5, 1).put('campfire', 2, -2).put('radio_station', -10, 5, 1).put('meg_crate', -10, 8).put('corpse', 3, 6).put('papers', -2, 1).put('held_moment', 4, -9).put('torn_ground', -5, 11), { role: 'outpost', minDepth: 2, features: ISLE }),
    room('blue_channel', 'The Blue Channel', [38, 40, 6], 'n9 s-9', b => { isle(b); for (const [x, z] of [[-3, -8], [0.4, -5], [3, -2], [1, 1.6], [-2, 4.6], [-0.6, 8]] as const) b.put('torn_ground', x, z); return b.put('anomaly_tear', 0, -11, 0, anomaly('static_tear')).put('crossed_bridges', -9, 2, 1).put('held_moment', 8, 6).put('chair', 5, -6, 3).put('tv', 6, -8); }, { role: 'anomaly', minDepth: 3, features: ISLE }),
    room('it_is_speaking', 'The Island, Speaking', [54, 54, 6], 'n-14 s14', b => { isle(b, [[-12, -8, 11], [13, -13, 14], [10, 14, 12]]); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.put('memory_corner', Math.sin(a) * 13, Math.cos(a) * 13, (Math.round(a / 1.571) + 2) % 4); } for (let i = 0; i < 6; i++) b.put('held_moment', Math.sin(i * 1.05 + 0.5) * 6.4, Math.cos(i * 1.05 + 0.5) * 6.4); return b.put('torn_ground', 0, 0).put('corpse', 2.6, 1.6).put('corpse', -2.8, 0.6, 1).put('corpse', 0, -3.4).put('nest', 17, 2).put('nest', -18, -4).put('crate', 18, 9); }, { role: 'deep', minDepth: 5, doc: true, features: { ...ISLE, fog: 0.25 } }),
  ],
  loot: stock(['crate', 'suitcase', 'cabinet', 'dresser', 'barrel', 'car', 'mailbox', 'kitchen', 'nest', 'medkit'], {
    crate: [['junk.toy', 9], ['tool.rope', 9], ['component.wood', 8, 0, 1, 2], ['food.window_pie', 2]], suitcase: [['junk.toy', 12], ['junk.vhs_tape', 8], ['junk.snow_globe', 5]], dresser: [['junk.toy', 9], ['junk.wall_clock', 4]], mailbox: [['research.field_notes', 4]], floor: [['junk.toy', 6]],
  }),
  spawns: [
    { entity: 'entity.memory_lurker', weight: 4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 1.5, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 2, minDepth: 2, max: 2, when: 'lowSanity' },
    { entity: 'entity.smiler', weight: 1, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.window', weight: 1.4, minDepth: 2, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_30', docs: 24, hint: 'A plank end, sawn through at an angle no saw makes. It has been seen in a storage unit on Level 20 and in the market on Level 29, and both owners said it was theirs as a child.' },
  killEvent: { id: 'kill.level_30', text: 'For a moment the grass is a carpet you used to know. Then the wind goes through it again.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.3, scarcity: 0.4,
  canonNote: 'Flat islands of thin grass over rock, far apart in what looks like an ordinary daytime sky. Bridges cut through one another. Small squid-like flyers called Memory Lurkers take hold of the head and rebuild the surroundings out of what they find there, and later accounts suggest that the place itself does much the same by talking. An outpost is said to have existed. No exit is known.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-30',
};
