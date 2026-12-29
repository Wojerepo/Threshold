import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { SIDES, span, WIKI } from './common.ts';

const room = roomsFor(377), OUT = { outdoor: true };
/** Mown in stripes, with a clipped hedge round it. */
const lawn = (b: RoomBuilder, gates: Partial<Record<string, number>>) => {
  for (const w of SIDES) {
    const L = span(b, w) / 2 - 0.05, at = gates[w];
    for (const [a, z] of at === undefined ? [[-L, L]] : [[-L, at - 1.05], [at + 1.05, L]]) { const n = Math.ceil((z! - a!) / 8); for (let i = 0; i < n; i++) b.wall(w, 'clipped_hedge', a! + 4 + (n > 1 ? (i * (z! - a! - 8)) / (n - 1) : 0)); }
  }
  const nx = Math.floor(b.w / 5), nz = Math.floor(b.d / 10);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.put(i % 2 ? 'lawn_dark' : 'lawn_band', (i - (nx - 1) / 2) * 5, (j - (nz - 1) / 2) * 10);
  return b;
};
const path = (b: RoomBuilder) => { for (let z = -b.d / 2 + 1.2, i = 0; z < b.d / 2 - 0.5; z += 1.25, i++) b.put('stepping_slab', i % 2 ? 0.16 : -0.14, z); return b; };
/** Ranks, all facing south. The way between the doors is left open. */
const ranks = (b: RoomBuilder, xs: number[], z0: number, dz: number, n: number, rot = 0) => { for (const x of xs) for (let i = 0; i < n; i++) b.put('garden_gnome', x, z0 + dz * i, rot); return b; };
const every = (a: number, b: number, s: number) => { const o: number[] = []; for (let v = a; v <= b + 1e-6; v += s) o.push(v); return o; };

export const level_377: FloorDef = {
  id: 'floor.level_377', number: 377, name: 'Level 377', subtitle: 'All Facing the Same Way', status: 'active',
  summary: 'Miles of excellent lawn under a clear blue sky, kept by nobody and occupied by garden gnomes. They all face the same way. Please check that they all still face the same way.',
  danger: 3, techEra: 'Suburban, horticultural',
  palette: { wall: 0x4f9a34, wall2: 0x3f7a2a, floor: 0x3fae38, ceiling: 0x101418, trim: 0x5a6a3a, accent: 0xc42a24, light: 0xfff6dc, fog: 0xbcdcf0, fogDensity: 0.0055, ambient: 0.95, pristine: true, grade: { tint: 0xfffff2, sat: 1.16, contrast: 1.03 }, wallTex: 'field', floorTex: 'carpet', ceilTex: 'sky', sky: { top: 0x3f8fdc, low: 0xcfe8f6, far: 'plain', sun: { az: 150, el: 47, color: 0xfff2cc, k: 1.35 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.4, machinery: 0, water: 0.05, tone: 74, reverb: 0.03, footstep: 'carpet', oneshots: ['creak', 'flutter', 'whisper', 'knock'] },
  quirks: ['no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1380, powerCost: 28,
  modules: [
    room('threshold', 'The Garden Gate', [45, 40, 5], 'n0 s0 e8', b => ranks(path(lawn(b, { n: 0, s: 0, e: 8 })), [-9, -7, -5, 5, 7, 9], -14, 3, 4).put('toadstool', -4.6, 9).put('toadstool', -6, 10.2).put('barrow', 5, 10, 1).put('crate', 7, 11).put('bench', -9, 12, 2), { role: 'threshold', features: OUT }),
    room('the_field', 'All of Them', [80, 80, 5], 'n0 s0 e10 w-10', b => ranks(ranks(path(lawn(b, { n: 0, s: 0, e: 10, w: -10 })), [...every(-16.6, -2.6, 2.8), ...every(2.6, 16.6, 2.8)], -28, 3.1, 4), [...every(-13.8, -2.6, 2.8), ...every(2.6, 13.8, 2.8)], 14, 3.4, 3).put('gnome_vast', 27, -26).put('barrow', 7, 3, 1).put('corpse', -8, 4), { weight: 2, doc: true, features: OUT }),
    room('audience', 'The Address', [70, 80, 5], 'n-14 s14 w0', b => { lawn(b, { n: -14, s: 14, w: 0 }).put('gnome_vast', 0, -22, 0); for (let r = 0; r < 6; r++) { const n = 7 + r * 2; for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 1.9, R = 10 + r * 2.4; b.put('garden_gnome', Math.sin(a) * R, -22 + Math.cos(a) * R, 2); } } return b.put('toadstool', -12, -24).put('toadstool', 12, -24).put('suitcase', 0, 8); }, { weight: 1.5, minDepth: 1, doc: true, features: OUT }),
    room('toadstools', 'The Toadstool Ring', [55, 60, 5], 'n0 s0 e0', b => { lawn(b, { n: 0, s: 0, e: 0 }); const pts: [string, number, number][] = [['toadstool', -4, 14], ['toadstool_high', -6.4, 12.4], ['toadstool_high', -9, 11], ['toadstool', -11.4, 9.4], ['toadstool_high', -13, 7], ['toadstool_high', -14, 4.4], ['toadstool', -14.4, 1.6], ['toadstool_high', -14, -1.2], ['toadstool_high', -12.8, -3.9], ['toadstool', -10.8, -6], ['toadstool_high', -8.2, -7.4], ['toadstool_high', -5.6, -8.6], ['toadstool', -3.4, -10.2]]; for (const [k, x, z] of pts) b.put(k as 'toadstool', x, z); return ranks(b.put('gnome_house', 10, -9, 3).put('gnome_house', 14, 8, 3).put('crate', -14, 4.4, 0, { y: 1.2, noHaul: true }), [-9, -7.4, -5.8], -1, 2, 4).put('toadstool', 7, 2).put('toadstool', 8.4, 3.2); }, { weight: 1.5, doc: true, features: OUT }),
    room('close_order', 'Close Order', [50, 50, 5], 'n-8 s8', b => { lawn(b, { n: -8, s: 8 }); for (const z of [-12, -6.5, -1, 4.5]) for (let i = 0; i < 23; i++) { const x = -16 + i * 1.02, k = (z + 12) / 5.5; if (k % 2 ? i < 21 : i > 1) b.put('garden_gnome', x + (k % 2 ? 0 : 8), z); } return b.put('crate', 0, 15).put('barrow', 14, 16, 1); }, { weight: 1.3, features: OUT }),
    room('village', 'Model Village', [65, 60, 5], 'n0 s0 w8', b => path(lawn(b, { n: 0, s: 0, w: 8 })).put('gnome_house', -9, -12, 1).put('gnome_house', -10, -2, 1).put('gnome_house', 9, -8, 3).put('gnome_house', 10, 4, 3).put('gnome_house', 17, -2, 3).put('fence', 5.4, -13, 1).put('fence', 5.4, 8.6, 1).put('fence', -5.4, -6.4, 1).put('mailbox', -5.4, -11, 1).put('mailbox', 5.4, -6, 3).put('stone_well', -8, 8).put('bench', 6, 14, 2).put('garden_gnome', -4, -2).put('garden_gnome', 4, 1).put('garden_gnome', 5, -1).put('garden_gnome', -6, 5).put('garden_gnome', 13, 9).put('garden_gnome', -14, -7), { weight: 1.4, doc: true, features: OUT }),
    room('potting_shed', 'The Potting Shed', [10, 8, 2.9], 's0 e1', b => b.wall('n', 'workbench', [-3.4, -1.4]).wall('n', 'shelf', [0.6, 1.9]).wall('w', 'crate', 0).wall('w', 'barrel', [1.4, 2.2]).put('barrow', 2.6, 2.6, 1).wall('n', 'plant', 3.4).put('garden_gnome', -3.4, -3.4, 0, { y: 0.95 }).put('garden_gnome', 1.8, -1.4).put('garden_gnome', 2.5, -1.4).put('garden_gnome', 3.2, -1.4).wall('n', 'toolbox', -1.4, { y: 0.95 }).lit(1, 1, { kind: 'bulb', intensity: 1.3 }), { weight: 0.9 }),
    room('glaze_room', 'Seconds', [14, 11, 3], 'w0 e2', b => { for (const z of [-3.6, -1.8, 3.4]) for (let i = 0; i < 9; i++) b.put('garden_gnome', -5 + i * 1.1, z); return b.wall('n', 'shelf', [-6, 6]).wall('s', 'table', [-3, 0]).wall('n', 'cardboard_boxes', 0).put('chair', 0, 4, 2).lit(3, 1, { kind: 'bulb', intensity: 1.3 }); }, { weight: 0.8 }),
    room('head_gardener', 'Outpost Trowel', [55, 50, 5], 'n0 s0', b => lawn(b, { n: 0, s: 0 }).put('field_tent', -9, -4, 1).put('field_tent', -9, 1, 1).put('meg_table', -6, 6).put('garden_gnome', -6, 6, 0, { y: 0.75 }).put('meg_crate', -9, 6).put('meg_crate', -9, 7.2).put('campfire', -5, -1).put('water_tank', 10, -5).put('barrow', 8, 2).put('gnome_house', 13, 6, 3).put('radio_station', 9, -9), { role: 'outpost', minDepth: 2, features: OUT }),
    room('empty_plinth', 'One Fewer', [55, 60, 5], 'w0 e0', b => { lawn(b, { w: 0, e: 0 }); for (const x of every(-12, 12, 3)) for (const z of [-15, -12, -9, -6]) if (!(x === 3 && z === -9)) b.put('garden_gnome', x, z); return b.put('stepping_slab', 3, -9, 0, anomaly('orb')).put('toadstool', -9, 8).put('toadstool_high', 9, 9); }, { role: 'anomaly', minDepth: 3, features: OUT }),
    room('long_border', 'The Long Border', [45, 110, 5], 'n0 s0', b => ranks(path(lawn(b, { n: 0, s: 0 })), [-4, 4], -46, 4.2, 23).put('gnome_house', 13, -20, 3).put('barrow', -8, 10).put('toadstool', -9, -30).put('toadstool_high', -10.6, -29).put('bench', 8, 24, 3), { weight: 1.7, features: OUT }),
    room('turned_round', 'Facing You', [80, 100, 5], 'n0 s0', b => { path(lawn(b, { n: 0, s: 0 })); for (const x of [...every(-13.5, -3, 3.5), ...every(3, 13.5, 3.5)]) for (let i = 0; i < 8; i++) b.put('garden_gnome', x, -30 + i * 7, x < 0 ? 1 : 3); return b.put('gnome_vast', -28, 0, 1).put('gnome_vast', 28, -10, 3).put('corpse', 2, -12).put('corpse', -2.4, 20, 1).put('nest', 6, 34).put('crate', -7, -40); }, { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.35 } }),
  ],
  loot: stock(['crate', 'dresser', 'toolbox', 'barrel', 'suitcase', 'nest', 'medkit', 'mailbox'], {
    crate: [['component.seeds', 14, 0, 1, 3], ['component.wood', 10, 0, 1, 3], ['tool.rope', 5], ['food.potato', 7, 0, 1, 2]], toolbox: [['component.fasteners', 9, 0, 1, 3], ['weapon.hammer', 6]], dresser: [['food.mushroom', 10, 0, 1, 3], ['junk.toy', 6]], mailbox: [['component.seeds', 8]], floor: [['component.seeds', 6], ['food.greens', 4]],
  }),
  spawns: [
    { entity: 'entity.other_gnome', weight: 4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 1.4, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 1.4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.hound', weight: 1.2, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_377', docs: 7, hint: 'A green latch, found on Levels 0, 1 and 4. Put it down, wait, and follow the end that points.' },
  killEvent: { id: 'kill.level_377', text: 'A sound like a great many plates being set down. They are all facing the other way now, which is towards you.' },
  radio: 'clear', megCache: 0.25, outpost: 0.4, scarcity: 0.35,
  canonNote: 'Not canon. An invention of THRESHOLD: an open lawn stocked with garden gnomes that agree about something.',
  wikiUrl: WIKI,
};
