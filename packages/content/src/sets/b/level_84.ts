import { Rng, type FloorDef, type RoomModuleDef, type Wall } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(84), OUT = { outdoor: true }, LAWN = { outdoor: true }, WILD = { outdoor: true, cover: 'grass' as const };
type Doors = RoomModuleDef['doors'];
const S = 6;
/** Hedge all the way round, with an arch wherever there is a way out. `spec` repeats the room's doors. */
const ring = (b: RoomBuilder, spec: string) => {
  const doors: Doors = spec.split(' ').map(s => ({ wall: s[0] as Wall, at: Number(s.slice(1)) }));
  for (const w of ['n', 'e', 's', 'w'] as const) {
    const L = (w === 'n' || w === 's' ? b.w : b.d) / 2, cuts = doors.filter(d => d.wall === w).map(d => d.at).sort((p, q) => p - q);
    let from = -L; for (const to of [...cuts, null]) { const end = to === null ? L : to - 1.05, n = Math.max(1, Math.ceil((end - from) / S - 0.02)); if (end - from >= S) for (let i = 0; i < n; i++) b.wall(w, 'hedge_wall', from + S / 2 + (n > 1 ? i * ((end - from - S) / (n - 1)) : 0)); if (to !== null) { b.wall(w, 'hedge_arch', to); from = to + 1.05; } }
  }
  return b;
};
/** A maze of 6 m squares. Every square can be reached; `loops` extra gaps keep it from being only dead ends. */
const maze = (b: RoomBuilder, seed: number, loops: number, skip: (x: number, z: number) => boolean = () => false) => {
  const nx = b.w / S, nz = b.d / S, r = new Rng(seed), id = Array.from({ length: nx * nz }, (_, i) => i), root = (i: number): number => id[i] === i ? i : (id[i] = root(id[i]!));
  const edges: { a: number; b: number; x: number; z: number; v: boolean }[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -b.w / 2 + i * S, z = -b.d / 2 + j * S; if (i + 1 < nx) edges.push({ a: j * nx + i, b: j * nx + i + 1, x: x + S, z: z + S / 2, v: true }); if (j + 1 < nz) edges.push({ a: j * nx + i, b: (j + 1) * nx + i, x: x + S / 2, z: z + S, v: false }); }
  for (let i = edges.length - 1; i > 0; i--) { const j = r.int(0, i); [edges[i], edges[j]] = [edges[j]!, edges[i]!]; }
  const walls = edges.filter(e => { if (skip(e.x, e.z)) { id[root(e.a)] = root(e.b); return false; } return true; }).filter(e => { const p = root(e.a), q = root(e.b); if (p === q) return true; id[p] = q; return false; });
  for (const e of walls.slice(loops)) b.put('hedge_wall', e.x, e.z, e.v ? 1 : 0);
  return b;
};

export const level_84: FloorDef = {
  id: 'floor.level_84', number: 84, name: 'Level 84', subtitle: 'The Shifting Hedge Maze', status: 'active',
  summary: 'Hedges three metres high in a fog that never burns off, clipped by nobody you will meet. Now and then the path opens on a park, or on a sitting room with no house round it.',
  danger: 3, techEra: 'Ornamental',
  palette: { wall: 0x7a8a6a, wall2: 0x5c6c50, floor: 0x4c6e08, ceiling: 0x101418, trim: 0x5a5a4c, accent: 0xd8c8b0, light: 0xe8f0e4, fog: 0x93a888, fogDensity: 0.016, ambient: 0.95, grade: { tint: 0xf0f8ec, sat: 1.18, contrast: 1.1 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'sky', sky: { top: 0x8fa3a0, low: 0xb4c2ac, far: 'plain', sun: { az: 118, el: 62, color: 0xf0f4e4, k: 0.5 } } },
  ambience: { hum: 0, hvac: 0, drip: 0.1, wind: 0.45, machinery: 0, water: 0, tone: 61, reverb: 0.04, footstep: 'rock', oneshots: ['creak', 'whisper', 'distant_steps', 'flutter', 'dog'] },
  quirks: ['fast_shift'], rooms: { min: 13, max: 18 }, runSeconds: 1380, powerCost: 34,
  modules: [
    room('threshold', 'The Garden Gate', [30, 30, 5], 'n3 s-3 e3', b => ring(b, 'n3 s-3 e3').put('hedge_wall', -9, -3).put('hedge_wall', 6, 0, 1).put('topiary', 0.6, -11).put('topiary', 5.4, -11).put('bench', -9, 5, 0).put('signpost', -0.6, 8).put('crate', 10, 9).put('backpack_abandoned', 9, 10.2).put('dirt_path', -3, 10).put('dirt_path', -1.6, 4.4).light(0, 0, { y: 6, intensity: 0.8, range: 26 }), { role: 'threshold', features: OUT }),
    room('maze', 'Maze', [36, 36, 5], 'n3 s-3 e9 w-9', b => maze(ring(b, 'n3 s-3 e9 w-9'), 841, 3).put('corpse', 15, -15).put('suitcase', -15, 14.6).light(0, 0, { y: 6, intensity: 0.7, range: 30 }), { doc: true, weight: 2.4, features: OUT }),
    room('maze_long', 'Long Walks', [24, 54, 5], 'n-3 s3 w6', b => maze(ring(b, 'n-3 s3 w6'), 94, 2).put('bench', 9.6, 3, 3).put('topiary', -9.4, 21).put('crate', 9.4, -21).light(0, -12, { y: 6, intensity: 0.7, range: 26 }).light(0, 14, { y: 6, intensity: 0.7, range: 26 }), { weight: 1.8, features: OUT }),
    room('dead_end', 'Dead End With a Bench', [24, 24, 5], 'n-3 e-9', b => maze(ring(b, 'n-3 e-9'), 17, 1).put('bench', 9, 9.4, 2).put('corpse', 7, 9.2).put('papers', 5.4, 8.6).light(0, 0, { y: 6, intensity: 0.7, range: 22 }), { weight: 1.3, features: OUT }),
    room('safety_park', 'Safety Park', [54, 54, 5], 'n-3 s3 e9 w-9', b => { ring(b, 'n-3 s3 e9 w-9'); for (const [x, z] of [[-14, -14], [14, -15], [-15, 13], [15, 15], [-20, 2], [20, -4]] as const) b.put('dead_tree', x, z); for (const [x, z, r] of [[-7, -3, 1], [7, 3, 3], [-3, 7, 0], [3, -7, 2]] as const) b.put('bench', x, z, r); b.grid('topiary', [-4.6, 4.6], [-4.6, 4.6]); for (let i = 0; i < 4; i++) b.put('dirt_path', -2.4 + i * 0.3, -23 + i * 5.4).put('dirt_path', 1.4 + i * 0.4, 7 + i * 5.4); return b.put('stone_well', 0, 0).put('crate', 12, 6).put('crate', 13.2, 6.4).put('crate', -12, -7).put('barrel', -11, -8).light(0, 0, { y: 6, intensity: 0.8, range: 36 }); }, { doc: true, weight: 1.3, features: LAWN }),
    room('parlour', 'Parlour, No House', [24, 24, 5], 's3 w-3', b => ring(b, 's3 w-3').put('rug', 0, -2).put('couch', 0, -5).put('armchair', -3.4, -2.4, 1).put('tv', 0, 0.6, 2).put('floor_lamp', 2, -5).put('bookshelf', 4.4, -6).put('piano', -5.4, -7).put('round_table', 3.4, -1.6).put('dresser', 7.4, 3, 3).put('painting', -4, -10.16, 0, { y: 1.5 }).light(0, -3, { y: 6, intensity: 0.8, range: 20 }), { doc: true, weight: 1.4, features: OUT }),
    room('kitchen_garden', 'Kitchen, Overturned', [24, 24, 5], 'n3 e3', b => ring(b, 'n3 e3').put('fridge', -7, -6).put('kitchen_counter', -5.4, -6).put('kitchen_counter', -3.7, -6).put('stove', -2.4, -6).put('table', -2, 1, 1).put('chair', 1, 2.4, 1).put('chair', -5, 3, 2).put('kitchen_counter', 4, 6, 1).put('trash_can', 6, 5).put('papers', 0, 4).put('nest', -7.6, 7).put('corpse', 2.6, 6.4).light(0, 0, { y: 6, intensity: 0.7, range: 20 }), { minDepth: 2, features: OUT }),
    room('summerhouse', 'Summerhouse', [9, 8, 2.8], 's0 n1.5', b => b.bed('w', -2).wall('n', 'dresser', -2.6).wall('e', 'bookshelf', [-2, -0.8]).put('rug', 0.6, 0.6).wall('e', 'armchair', 1.6).wall('s', 'crate', -3).wall('w', 'painting', 1.4).lit(1, 1, { kind: 'bulb' }), { weight: 0.8 }),
    room('market_hub', 'Green Market', [48, 42, 5], 'n3 s-3', b => ring(b, 'n3 s-3').put('field_tent', -14, -6, 1).put('field_tent', -14, 1, 1).put('field_tent', 14, -6, 3).put('meg_table', -5, -3).put('meg_table', 5, -3).put('meg_crate', -5, -5.4).put('meg_crate', 5, -5.4).put('meg_crate', 13, 2, 1).put('campfire', 0, 1).put('bench', -2.6, 1, 1).put('bench', 2.6, 1, 3).put('water_tank', -13, 8).put('shelf', 9, -9).put('shelf', 10.4, -9).put('topiary', -8, 12).put('topiary', 8, 12).light(0, 0, { y: 6, intensity: 0.8, range: 34 }), { role: 'outpost', minDepth: 2, features: LAWN }),
    room('statue_park', 'The One That Weeps', [42, 42, 5], 'n-3 s3', b => { ring(b, 'n-3 s3'); for (let i = 0; i < 10; i++) { const a = i * 0.6283 + 0.3; b.put('topiary', Math.cos(a) * 11, Math.sin(a) * 11); } return b.put('weeping_statue', 0, 0, 0, anomaly('orb')).put('papers', 1.6, 3).put('bench', -6, 6, 1).light(0, 3, { y: 6, intensity: 1, range: 26 }); }, { role: 'anomaly', minDepth: 3, features: WILD }),
    room('frozen_waste', 'Winter Park', [42, 48, 5], 'n3 w-9', b => { ring(b, 'n3 w-9'); for (const [x, z] of [[-10, -12], [9, -9], [-12, 10], [12, 12], [2, 4]] as const) b.put('dead_tree', x, z); for (const x of [-13, 0, 13]) for (const z of [-16, -5.4, 5.4, 16]) b.put('snow_sheet', x, z, (x + z) & 3); for (let i = 0; i < 26; i++) b.put('snow_drift', -17 + (i * 7.3) % 35, -20 + (i * 11.9) % 40, i); return b.put('frozen_figure', 0, -4).put('frozen_figure', 6, 7, 3).put('crate', -7, 4).put('crate', 11, -2).put('bench', -4, 12, 2).light(0, 0, { y: 6, intensity: 0.8, range: 30 }); }, { minDepth: 3, weight: 0.8, doc: true, features: { outdoor: true } }),
    room('the_middle', 'The Middle', [42, 42, 5], 'n6 s-6', b => maze(ring(b, 'n6 s-6'), 8412, 2, (x, z) => Math.abs(x) < 7 && Math.abs(z) < 7).put('weeping_statue', 0, 0).put('nest', 4, 4).put('nest', -4, 3).put('corpse', 2, -4).put('corpse', -3, -2, 1).put('corpse', 5, 0, 2).put('meg_crate', -5, 5).light(0, 0, { y: 6, intensity: 0.4, range: 26 }), { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.35 } }),
  ],
  loot: stock(['crate', 'barrel', 'suitcase', 'kitchen', 'dresser', 'cabinet', 'fridge', 'nest', 'medkit'], {
    crate: [['water.almond', 9, 0, 1, 2], ['weapon.bat', 3, 1], ['weapon.spear', 2, 2], ['component.wood', 9, 0, 1, 3], ['tool.rope', 5], ['tool.chalk', 6, 0, 1, 2]], cabinet: [['junk.trophy', 3]], suitcase: [['tool.chalk', 5], ['tool.glowstick', 5, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.hound', weight: 3, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.smiler', weight: 3, minDepth: 3, max: 2, when: 'late' }, { entity: 'entity.faceling', weight: 1.4, minDepth: 1, max: 2, when: 'always' },
    { entity: 'entity.skin_stealer', weight: 1.4, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.stalker', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_84', docs: 9, hint: 'A gate key with leaves on it. The lawns on Level 9 are too even, the hedges on Level 10 end too soon, and something on the shore at Level 97 has been clipped.' },
  killEvent: { id: 'kill.level_84', text: 'The sky goes dark green. All round you the hedges take one step in.' },
  radio: 'clear', megCache: 0.35, outpost: 0.45, scarcity: 0.3,
  canonNote: 'A foggy maze of tall hedges that rearranges itself, broken up by furnished corners with no house and by parks that mostly keep still and hold traders, crates and camps. Some parks have gone odd: one is frozen, one has a weeping statue. Smilers and Hounds roam it, with the occasional Faceling or Skin-Stealer, and all of them come into the parks when the sky darkens.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-84',
};
