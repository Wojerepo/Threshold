import type { FloorDef, Wall } from '@threshold/shared';
import { ARMORY } from '../../arms.ts';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { page, prize, SIDES, span } from './common.ts';

const room = roomsFor(188), OUT = { outdoor: true };
const GAP = 1.9;
/** Six storeys of windows on every side, with a way through under each gate. `lit` counts round from the north-west corner: those stretches have somebody in. */
const yard = (b: RoomBuilder, gates: string, lit: number[]) => {
  let k = 0;
  for (const w of SIDES) {
    const L = span(b, w) / 2, cuts = gates.split(' ').filter(q => q[0] === w).map(q => Number(q.slice(1))).sort((p, q) => p - q); let from = -L;
    for (const to of [...cuts, null]) { const end = to === null ? L : to - GAP / 2, len = end - from, n = Math.floor((len + 0.05) / 6), slack = len - n * 6; for (let i = 0; i < n; i++) b.wall(w, lit.includes(k++) ? 'court_wall_lit' : 'court_wall', from + 3 + i * 6); if (slack > 0.1) { const m = Math.max(1, Math.ceil(slack / 2.4)), z = Math.max(from + 1.2, end - slack + 1.2 - (m * 2.4 - slack)); for (let i = 0; i < m; i++) b.wall(w, 'court_slip', Math.min(end - 1.2, z + i * 2.4)); } if (to !== null) { b.wall(w, 'court_over', to, { y: 2.35 }); from = to + GAP / 2; } }
  }
  return b;
};
const by = (b: RoomBuilder, w: Wall, kind: 'court_pipes' | 'court_escape', at: number, off: number) => { const h = (w === 'n' || w === 's' ? b.d : b.w) / 2 - 0.55 - off; return w === 'n' ? b.put(kind, at, -h) : w === 's' ? b.put(kind, at, h, 2) : w === 'e' ? b.put(kind, h, at, 3) : b.put(kind, -h, at, 1); };
const pipes = (b: RoomBuilder, w: Wall, at: number) => by(b, w, 'court_pipes', at, 0.25), escape = (b: RoomBuilder, w: Wall, at: number) => by(b, w, 'court_escape', at, 0.7);
const flags = (b: RoomBuilder, xs: number[], zs: number[]) => { for (const x of xs) for (const z of zs) b.put('court_flags', x, z); return b; };

export const level_188: FloorDef = {
  id: 'floor.level_188', number: 188, name: 'Level 188', subtitle: 'The Courtyard of Windows', status: 'active',
  summary: 'A yard at the bottom of a building with no rooms in it, only windows. Most have the blind down. Cross while you are not being looked at, and do not count the ones that are lit, because the number is not going to help.',
  danger: 5, techEra: 'Municipal, 1950s',
  palette: { wall: 0x8a8c78, wall2: 0x6a6c5c, floor: 0x46532f, ceiling: 0x8a8a7a, trim: 0x55584a, accent: 0xffcc70, light: 0xa8b8a8, fog: 0x0b100e, fogDensity: 0.02, ambient: 0.62, grade: { tint: 0xf0f4e4, sat: 0.86, contrast: 1.16 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'plaster', sky: { top: 0x010202, low: 0x030504, far: 'plain' } },
  ambience: { hum: 0.05, hvac: 0, drip: 0.35, wind: 0.25, machinery: 0, water: 0.05, tone: 41, reverb: 0.7, footstep: 'rock', oneshots: ['tv', 'whisper', 'knock', 'creak', 'phone'] },
  quirks: ['sanity_drain'], rooms: { min: 14, max: 19 }, runSeconds: 1320, powerCost: 58,
  modules: [
    room('threshold', 'The Window You Came In By', [22, 24, 6], 'n0 s0 e4', b => flags(pipes(yard(b, 'n0 s0 e4', [0, 4]), 'w', -3), [-2, 2], [-4, 0, 4]).put('court_moss', -6, 5).put('court_moss', 5, -6).put('trash_can', 7, 8).put('crate', -8, 8).put('bench', -9, 3, 1).put('court_dummy', 5, 6, 3), { role: 'threshold', features: OUT }),
    room('courtyard', 'The Courtyard', [38, 38, 6], 'n-8 s8 e-6 w6', b => pipes(escape(yard(b, 'n-8 s8 e-6 w6', [1, 4, 8, 10, 13, 15]), 'e', 9), 'n', 6).put('court_disc', 0, 0, 0).put('court_yardlamp', 0, 0, 0, { y: 6.4 }).put('court_moss', -9, -9).put('court_moss', 8, 5).put('court_moss', -6, 11).put('court_moss', 12, -12).put('bench', -7, 0, 1).put('bench', 7, 0, 3).put('dumpster', -16, -12, 1).put('corpse', 4, -8, 1).put('court_dummy', -12, 9).put('dead_tree', 11, 13), { doc: true, weight: 2, features: OUT }),
    room('light_well', 'Light Well', [13, 13, 6], 'n0 s0', b => pipes(flags(yard(b, 'n0 s0', [1]), [0], [-4, 0, 4]), 'e', 0).put('court_washing', 0, 1, 0, { y: 6.5 }).put('court_washing', 0, -2.4, 0, { y: 9.6 }).put('dumpster', -4.6, 3, 1).put('suitcase', 3.6, -4).put('court_moss', -3, -4), { weight: 1.6, features: OUT }),
    room('long_yard', 'The Narrow Yard', [14, 50, 6], 'n0 s0 w-10', b => { pipes(escape(escape(yard(b, 'n0 s0 w-10', [2, 5, 7, 12]), 'e', -14), 'e', 10), 'w', 8); for (const z of [-17, -6, 5, 16]) b.put('court_washing', 0, z, 0, { y: 5 + (Math.abs(z) % 3) }); return flags(b, [0], [-20, -12, -4, 4, 12, 20]).put('crate', -4, 1).put('crate', -4.2, 2.2).put('barrel', 4, 18).put('corpse', 1.6, 7).put('court_dummy', -3, -20).put('dumpster', -5, 15, 1); }, { doc: true, weight: 1.8, features: OUT }),
    room('counting', 'Ninety of Them, Perhaps', [30, 30, 6], 'n9 s-9 e0', b => { yard(b, 'n9 s-9 e0', [0, 2, 3, 5, 7, 9, 10, 12]); for (const [x, z, r] of [[-6, -6, 0], [6, -4, 3], [-4, 5, 1], [5, 7, 2]] as const) b.put('court_dummy', x, z, r); return b.put('chair', 0, 0).put('papers', 0.6, 0.4).put('crate', -11, 9).put('court_moss', 3, 2).put('court_moss', -8, 0); }, { doc: true, weight: 1.2, minDepth: 2, features: OUT }),
    room('party_window', 'Confetti', [24, 22, 6], 'w0 e0', b => pipes(yard(b, 'w0 e0', [1, 2, 9]), 's', -5).put('court_party', 1, -7).put('court_party', 3, -5.6, 1).put('court_party', -2, -6.4, 1).put('balloons', 3.4, -8).put('balloons', -1.4, -8.4).put('party_table', 1, -3).put('suitcase', -6, 5).put('court_moss', 6, 5), { weight: 1, features: OUT }),
    room('bins', 'Where the Bins Go', [20, 18, 6], 's-4 w-4', b => escape(yard(b, 's-4 w-4', [3]), 'n', 4).put('dumpster', -5, -6.6).put('dumpster', -2.6, -6.6).put('dumpster', 7.6, 2, 3).put('dumpster', 7.6, 4.4, 3).put('mattress', 2, 4).put('cardboard_boxes', 4.6, 6.4).put('fridge', 7.6, -3, 3).put('trash_can', 5.4, 0.4).put('court_moss', -3, 2), { weight: 1.3, features: OUT }),
    room('behind_blind', 'Behind the Blind', [7, 6, 2.7], 's0 e0', b => b.put('armchair', -1, -0.8, 0).put('court_dummy', 0.8, -2.2).wall('n', 'curtain', [-1.8, 0, 1.8]).put('tv', 2.6, 1.8, 3).put('desk_lamp', -2.8, -2.4).put('nightstand', -2.8, -2.4).wall('w', 'dresser', 1.4).put('mattress', -2.4, 0).light(0, 0.6, { kind: 'bulb', color: 0xffcc70, intensity: 0.8 }), { doc: true, weight: 1.3, minDepth: 1 }),
    room('other_side', 'The Room They Watch From', [11, 7, 2.8], 'w0 e0', b => b.wall('n', 'curtain', [-4.4, -2.7, -1, 0.7, 2.4, 4.1]).row('chair', -4, -1.6, 1.6, 0, 6, 2).put('court_dummy', -2.4, -2.4, 2).put('court_dummy', 2.4, -2.4, 2).wall('s', 'filing_cabinet', [-4, -3.4, 3]).wall('s', 'wardrobe', 1).light(-2.4, 0, { kind: 'bulb', color: 0xffcc70, intensity: 0.5, flicker: 0.5 }).light(3, 0.6, { kind: 'bulb', color: 0xffcc70, intensity: 0.5 }), { weight: 1, minDepth: 2 }),
    room('caretaker', 'Outpost Net Curtain', [22, 22, 6], 'n0 s0', b => pipes(yard(b, 'n0 s0', [2]), 'e', 3).put('field_tent', -7, -4, 1).put('field_tent', -7, 1, 1).put('meg_table', 5, 1, 3).put('meg_crate', 7.6, -3).put('meg_crate', 7.6, -4.4).put('radio_set', 5, 1, 3, { y: 0.75 }).put('campfire', -3, 0).put('dumpster', -6, 7).put('tarp_partition', 3, -3), { role: 'outpost', minDepth: 2, features: OUT }),
    room('no_wall', 'Door in the Brickwork', [26, 26, 6], 'n-6 e6', b => flags(yard(b, 'n-6 e6', [6, 8]), [0], [-2, 2, 6]).put('door_nowhere', 0, 3, 0, anomaly('door_nowhere')).put('court_dummy', 2, 4.4, 2).put('court_moss', -5, 5).put('court_moss', 5, -4).put('dead_tree', -8, 8).put('bench', 4, 8, 2), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('all_lit', 'Every Window', [40, 40, 6], 'n0 s0', b => { yard(b, 'n0 s0', [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; b.put('court_dummy', Math.sin(a) * 8, Math.cos(a) * 8, Math.round(a / 1.571) % 4); } return b.put('court_disc', 0, 0).put('court_yardlamp', 0, 0, 0, { y: 6.4 }).put('corpse', 1, 0.6, 0, { y: 0.22 }).put('corpse', -6, -12).put('corpse', 9, 12, 1).put('nest', -14, 6).put('dumpster', 15, -14, 3).put('dumpster', -16, -10, 1).put('crate', -3, 14).put('crate', 14, 14); }, { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.2 } }),
  ],
  loot: stock(['crate', 'suitcase', 'barrel', 'dresser', 'cabinet', 'fridge', 'nest', 'medkit', 'kitchen', 'floor', 'locker'], {
    crate: [['component.glass', 12, 0, 1, 3], ['tool.flashlight', 4], ['food.canned_soup', 6]], dresser: [['component.cloth', 12, 0, 1, 3], ['junk.jewelry', 7]], cabinet: [['research.document_page', 18, 0, 1, 2], ['component.lens', 7]], floor: [['component.glass', 9], ['junk.mug', 5]],
  }),
  jobs: [{ id: 'blinds', title: 'Blinds', hint: 'A window by itself, with the cord on your side. Somebody is standing at it. Four of these are open that should not be.', prop: 'court_pane', count: 4, minDepth: 2, verb: 'Lowering the blind, not hurrying', seconds: 4, noise: 7, sound: 'shutter', then: ['calm', 'hold'], prize: prize('court_bureau', 'caretaker\'s cupboard', ARMORY, [3, 5]), done: 'The last blind comes down. Up the whole height of the wall, one at a time, the lights go out. The caretaker has left you his keys and his other things.', rp: 60 }],
  events: [{ id: 'looking', name: 'the windows', every: [150, 260], lasts: [14, 22], warn: { text: 'Cords rattle, floor after floor. The blinds are going up.', seconds: 8, sound: 'shutter' }, sound: 'e_mimic', look: 'dark', unsafe: 'moving', sanity: 1.4, hunt: true, caught: 'They saw that. Stand where you are and be furniture.', end: 'Nothing worth seeing. The blinds come down again.' }],
  spawns: [
    { entity: 'entity.window', weight: 6, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.observer', weight: 2.4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.stalker', weight: 2.2, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling_hostile', weight: 1.8, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.partygoer', weight: 0.8, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_188', docs: 40, hint: 'The acorn from the end of a blind cord. There is a house on Level 9 missing one, and a room on Level 5 with one too many.' },
  killEvent: { id: 'kill.level_188', text: 'A blind goes down, high up on the left. Then the next one along. They have the decency to do it quietly.' },
  radio: 'distorted', megCache: 0.2, outpost: 0.25, scarcity: 0.5,
  canonNote: 'After Level 188 of the Backrooms wiki: a mossy concrete courtyard under a black sky, walls of windows with no rooms behind them, a wooden circle in the middle, foul pipes on one side, and confetti as the only warning of a party.',
  wikiUrl: page(188),
};
