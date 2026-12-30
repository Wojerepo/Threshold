import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(32), OUT = { outdoor: true };
/** Trees round the edge and thinning inward, one in four with somebody in it. `keep` says where a tree may stand. */
const wood = (b: RoomBuilder, n: number, keep: (x: number, z: number) => boolean, bones = 4, max = 7) => {
  let hung = b.props.filter(p => p.kind === 'bone_tree').length;
  for (let i = 0, k = 0; k < n && i < 700; i++) {
    const a = i * 2.39996, t = Math.sqrt(((i * 0.618034) % 1) * 0.8 + 0.2), x = Math.cos(a) * t * (b.w / 2 - 1.2), z = Math.sin(a) * t * (b.d / 2 - 1.2);
    if (!keep(x, z) || b.props.some(p => /tree|throne/.test(p.kind) && Math.hypot(p.x - x, p.z - z) < 3)) continue;
    const kind = k % bones === 1 && hung < max ? 'bone_tree' as const : 'night_tree' as const; if (kind === 'bone_tree') hung++; b.put(kind, x, z, k); k++;
  }
  return b;
};
const night = (b: RoomBuilder) => { b.put('crescent_moon', 0, 0); for (let z = -b.d / 2 + 4; z < b.d / 2 - 2; z += 6) b.put('leaf_spill', Math.sin(z * 0.21) * 1.6, z, Math.round(z)); return b; };
const lane = (r: number) => (x: number) => Math.abs(x) > r;

export const level_32: FloorDef = {
  id: 'floor.level_32', number: 32, name: 'Level 32', subtitle: 'Forest of the Skeleton Queen', status: 'active',
  summary: 'It is always the same hour of the same night. The moon is a thin one, the leaves are orange, and the trees are full of people who no longer weigh very much. She will want to see you. Be polite.',
  danger: 5, techEra: 'None, or all of it, in pockets',
  palette: { wall: 0x3c3440, wall2: 0x2c2632, floor: 0x5a4648, ceiling: 0x06070c, trim: 0x3a3036, accent: 0xc4602a, light: 0xb4c8f0, fog: 0x1a2036, fogDensity: 0.018, ambient: 0.75, grade: { tint: 0xdce6ff, sat: 1.06, contrast: 1.16 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x080a16, low: 0x242c48, far: 'plain', sun: { az: 200, el: 31, color: 0x9cb4e4, k: 0.72 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.75, machinery: 0, water: 0, tone: 38, reverb: 0.05, footstep: 'rock', oneshots: ['creak', 'knock', 'whisper', 'distant_steps', 'moan'] },
  quirks: ['sanity_drain', 'no_live_shift'], rooms: { min: 11, max: 15 }, runSeconds: 1140, powerCost: 56,
  modules: [
    room('threshold', 'Lost in the Trees', [40, 40, 6], 'n0 s0 w-6', b => wood(night(b).put('bone_tree', -5, -8).put('root_snarl', 5, 3, 1).put('backpack_abandoned', 2.4, 4.6).put('suitcase', 3.4, 5.4), 34, (x, z) => Math.abs(x) > 3 && Math.hypot(x, z) > 8 && !(x < 0 && Math.abs(z + 6) < 2.6)), { role: 'threshold', features: OUT }),
    room('hanging_row', 'The Hanging Row', [32, 76, 6], 'n0 s0', b => { night(b); for (let i = 0; i < 4; i++) { b.put('bone_tree', -4.4, -27 + i * 17, i).put('bone_tree', 4.4, -19 + i * 17, i + 2); } return wood(b.put('skull_heap', 2.8, -8).put('corpse', -2.6, 12).put('root_snarl', -2.4, 26), 34, lane(6.4), 99); }, { doc: true, weight: 1.9, features: OUT }),
    room('leaf_hollow', 'Leaf Hollow', [52, 50, 6], 'n0 s0 e8', b => { night(b); for (let i = 0; i < 9; i++) b.put('leaf_spill', 6 + Math.cos(i * 2.4) * (1 + i * 0.6), 2 + Math.sin(i * 2.4) * (1 + i * 0.6), i); return wood(b.put('bone_tree', 7, 1).put('skull_heap', 10, 4, 1).put('nest', 4.6, 3.4).put('root_snarl', -5, -6).put('root_snarl', -8, 4, 1).put('crate', -7, 9), 38, (x, z) => Math.abs(x) > 3 && Math.hypot(x - 6, z - 2) > 9 && !(x > 0 && Math.abs(z - 8) < 2.6)); }, { weight: 1.6, features: OUT }),
    room('root_field', 'Where the Ground Moves', [48, 56, 6], 'n-6 s6 w0', b => { night(b); b.put('bone_tree', -9, -5).put('bone_tree', 9, 11, 1).put('bone_tree', -11, 6, 2); for (const [x, z, r] of [[-2, -14, 0], [3, -9, 1], [-5.4, -8, 1], [8, -13, 0], [-9, 1, 0], [1, -3, 0], [6, 0, 1], [-4, 5, 1], [11, 5, 0], [2, 9, 0], [-8, 12, 1], [-1, 16, 0]] as const) b.put('root_snarl', x, z, r); return wood(b.put('corpse', 4, 4).put('corpse', -3, -1, 1).put('suitcase', 7, 8), 32, (x, z) => Math.hypot(x, z) > 14 && !(Math.abs(x + 6) < 3 && z < 0) && !(Math.abs(x - 6) < 3 && z > 0) && !(x < 0 && Math.abs(z) < 3)); }, { doc: true, weight: 1.5, minDepth: 1, features: OUT }),
    room('listening', 'They Are Talking', [44, 44, 6], 'n0 s0 e0 w0', b => { night(b); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; b.put('bone_tree', Math.cos(a) * 9, Math.sin(a) * 9, i); } return wood(b.put('chair', 0.9, 2.4, 2).put('crate', -4, 3), 26, (x, z) => Math.hypot(x, z) > 14.5 && Math.abs(x) > 3 && Math.abs(z) > 3, 99); }, { doc: true, weight: 1.4, minDepth: 1, features: OUT }),
    room('dead_ends', 'Three Ways, One Tree', [46, 46, 6], 'n0 e0 w0', b => wood(night(b).put('bone_tree', 0, 5).put('signpost', 2.6, 1.6).put('signpost', -2.6, 1.6, 1).put('skull_heap', 0, 8.4).put('barrel', -7, -7), 34, (x, z) => Math.hypot(x, z) > 11 && !(Math.abs(z) < 3) && !(Math.abs(x) < 3 && z < 0)), { weight: 1.3, features: OUT }),
    room('cabin', 'Woodcutter\'s Room', [9, 8, 2.8], 's0 e1', b => b.bed('n', -2.6).wall('n', 'wood_stove', 1.2).wall('w', 'dresser', 1.6).wall('n', 'shelf', 3).put('round_table', 0.4, 0.8).put('chair', -0.6, 1.2, 1).put('rug', 0, 2).wall('s', 'crate', -3.2).lit(1, 1, { kind: 'bulb', color: 0xffb870, intensity: 0.8 }), { weight: 0.9 }),
    room('root_cellar', 'Root Cellar', [8, 12, 2.5], 'n0 s0', b => b.put('root_snarl', -2.4, -2, 1).put('root_snarl', 2.6, 3, 1).wall('w', 'shelf', [1.4, 2.7, 4]).wall('e', 'barrel', [-4.6, -3.8, -3]).put('corpse', 1.6, 0.4, 1).wall('e', 'crate', 0.4).lit(1, 2, { kind: 'bulb', color: 0xffb870, intensity: 0.7 }, 2), { weight: 0.8 }),
    room('witnesses', 'Lantern Camp, Kept Small', [40, 40, 6], 'n0 s0', b => wood(night(b).put('field_tent', -7, -3, 1).put('field_tent', -7, 3, 1).put('campfire', -3, 0).put('meg_crate', 5, -2).put('meg_table', 6, 2, 3).put('lantern_post', 3, -5).put('lantern_post', 3, 6).put('water_tank', -9, 7), 30, (x, z) => Math.abs(x) > 3 && Math.hypot(x, z) > 12), { role: 'outpost', minDepth: 2, features: OUT }),
    room('orange_dress', 'She Was Here a Moment Ago', [42, 48, 6], 'n0 s0', b => wood(night(b).put('mannequin', -4, -6, 1).put('anomaly_orb', 5, -5, 0, anomaly('orb')).put('bone_tree', 8, -9).put('armchair', -5.4, -5, 1).put('leaf_spill', -4, -6).put('leaf_spill', 5, -5), 34, (x, z) => Math.abs(x) > 3 && Math.hypot(x, z + 5) > 10), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('court', 'The Court', [54, 64, 6], 's0 e10 w10', b => { night(b); b.put('root_throne', 0, -14); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.put('bone_tree', s * (5.4 + (i % 2)), -9 + i * 7.6, i); return wood(b.put('skull_heap', -3, -12.6).put('skull_heap', 3, -12.6, 1).put('skull_heap', -3.6, -9.6).put('corpse', 2, -6).put('corpse', -1.8, 2, 1).put('meg_crate', 4, -10).put('nest', 9, -13), 34, (x, z) => Math.abs(x) > 9 && !(Math.abs(z - 10) < 3), 99); }, { role: 'deep', minDepth: 5, doc: true, weight: 1.2, features: { ...OUT, fog: 0.12 } }),
  ],
  loot: stock(['crate', 'barrel', 'suitcase', 'corpse', 'dresser', 'nest', 'medkit'], {
    corpse: [['junk.jewelry', 7], ['junk.gold_watch', 5], ['tech.fire_salt', 5, 1], ['research.field_notes', 5]], crate: [['tool.rope', 8], ['tool.lantern', 3], ['component.wood', 9, 0, 1, 3], ['weapon.fire_axe', 2, 2]], nest: [['junk.jewelry', 5], ['research.anomalous_shard', 1.2, 4]], suitcase: [['tool.camera', 2], ['medical.sedatives', 5]],
  }),
  spawns: [
    { entity: 'entity.skeleton_queen', weight: 3.2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.hound', weight: 2.4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 2.2, minDepth: 1, max: 2, when: 'always' },
    { entity: 'entity.observer', weight: 1.2, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.ghoul', weight: 1.4, minDepth: 3, max: 2, when: 'late' },
  ],
  unlock: { key: 'item.key.level_32', docs: 32, hint: 'A finger bone with a ring on it. The river bed of Level 49 turns them up, the causeway on Level 144 has been dropping them, and somebody at the campground, Level 118, is missing one.' },
  killEvent: { id: 'kill.level_32', text: 'All through the forest the ropes creak at once. Everyone in the trees has turned to look at the same place, and it is behind you.' },
  radio: 'distorted', megCache: 0.2, outpost: 0.25, scarcity: 0.55,
  canonNote: 'An endless wood under a crescent moon with skeletons hung in the branches, which clatter and are said to talk. A silent pale woman in an orange dress leads people on until she stops being that and becomes the Skeleton Queen, who commands the trees and the ground. Respect may earn release. The cabin, cellar, camp and court are THRESHOLD\'s own, and here the Queen can be faced down for as long as you keep your eyes on her.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-32',
};
