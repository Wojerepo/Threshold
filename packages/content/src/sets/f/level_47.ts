import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(47), OUT = { outdoor: true };
/** Very large trees, well apart, with fern between. The trail keeps its line whatever the rest does. */
const old = (b: RoomBuilder, n: number, keep: (x: number, z: number) => boolean, ferns = 12) => {
  n = Math.min(n, 17); for (let i = 0, k = 0; k < n && i < 700; i++) { const a = i * 2.39996, t = Math.sqrt(((i * 0.618034) % 1) * 0.85 + 0.15), x = Math.cos(a) * t * (b.w / 2 - 2), z = Math.sin(a) * t * (b.d / 2 - 2); if (!keep(x, z) || b.props.some(p => p.kind === 'adder_tree' && Math.hypot(p.x - x, p.z - z) < 4.7) || b.props.some(p => /log|skin|megalith|manor|tent/.test(p.kind) && Math.hypot(p.x - x, p.z - z) < 5) || b.props.some(p => !/fern|trail/.test(p.kind) && Math.hypot(p.x - x, p.z - z) < 2.6)) continue; b.put('adder_tree', x, z, k); k++; }
  for (let i = 0, k = 0; k < Math.min(ferns, 9) && i < 200; i++) { const x = (((i * 0.7548) % 1) - 0.5) * (b.w - 4), z = (((i * 0.5698) % 1) - 0.5) * (b.d - 4); if (Math.abs(x) < 2.6 || b.props.some(p => Math.hypot(p.x - x, p.z - z) < 1.9)) continue; b.put('fern_bank', x, z, i); k++; }
  return b;
};
const trail = (b: RoomBuilder) => { const n = Math.floor(b.d / 8); for (let i = 0; i < n; i++) b.put('serpent_trail', 0, (i - (n - 1) / 2) * 8); return b; };
const off = (r: number) => (x: number) => Math.abs(x) > r;

export const level_47: FloorDef = {
  id: 'floor.level_47', number: 47, name: 'Level 47', subtitle: 'The Adderwood', status: 'active',
  summary: 'A very old wood in a fog that has never lifted by day. Whatever you are not looking at has not decided what it is yet, apart from the trail. Do not step on the snakes. This is not a figure of speech.',
  danger: 3, techEra: 'Older than that',
  palette: { wall: 0x5e6a48, wall2: 0x48543a, floor: 0x5c6a3e, ceiling: 0x101418, trim: 0x4a4a38, accent: 0xa82a22, light: 0xe4ecd8, fog: 0x8c9c84, fogDensity: 0.046, ambient: 1.05, grade: { tint: 0xeefae4, sat: 1.12, contrast: 1.08 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x8a9a86, low: 0xb0bea6, far: 'plain' } },
  ambience: { hum: 0, hvac: 0, drip: 0.45, wind: 0.2, machinery: 0, water: 0.25, tone: 52, reverb: 0.12, footstep: 'rock', oneshots: ['creak', 'dog', 'flutter', 'whisper', 'distant_steps'] },
  quirks: ['fast_shift', 'electronics_dead'], rooms: { min: 12, max: 17 }, runSeconds: 1260, powerCost: 40,
  modules: [
    room('threshold', 'Start of the Trail', [36, 40, 6], 'n0 s0 e-8', b => old(trail(b).put('hollow_log', 7, 6, 1).put('signpost', 2.6, -13).put('crate', -5, 9), 17, (x, z) => Math.abs(x) > 4 && !(x > 0 && Math.abs(z + 8) < 3)), { role: 'threshold', features: OUT }),
    room('serpentine', 'The Serpentine', [30, 72, 6], 'n0 s0', b => old(trail(b).put('hollow_log', -6.6, -12).put('corpse', 2.6, 9).put('lantern_post', 2.4, -24), 26, off(4), 18), { doc: true, weight: 2.1, features: OUT }),
    room('fallen_giant', 'Fallen Giant', [46, 44, 6], 'n0 s0 w0', b => old(trail(b).put('hollow_log', -8, -6).put('hollow_log', -13, -5.6).put('hollow_log', 7.4, 8, 1).put('suitcase', -8, -3.6).put('nest', 9.6, 8), 24, (x, z) => Math.abs(x) > 4.4 && !(x < 0 && Math.abs(z) < 3), 16), { weight: 1.5, features: OUT }),
    room('old_skin', 'What It Left', [42, 46, 6], 'n0 s0 e0', b => old(trail(b).put('shed_skin', -7, -3).put('shed_skin', 8, 9, 1).put('rock', -10, 6).put('corpse', -4.6, 5, 1).put('barrel', 6, -9), 21, (x, z) => Math.abs(x) > 5 && !(x > 0 && Math.abs(z) < 3)), { doc: true, weight: 1.6, minDepth: 1, features: OUT }),
    room('stream', 'Water You Can Drink', [40, 40, 6], 'n0 e10 w10', b => { b.put('rock', -6, -1).put('rock', 7, 0.6).put('causeway_deck', 0, -2).put('fern_bank', -9, -6.4).put('fern_bank', 9, 2).put('crate', 5.4, 6); for (const z of [-16, -8, 8, 16]) b.put('serpent_trail', 0, z); return old(b, 12, (x, z) => Math.abs(x) > 4 && Math.abs(z + 2) > 5 && !(Math.abs(z - 10) < 3), 8); }, { weight: 1.2, features: { ...OUT, water: { depth: 0.4, rect: { x: 0, z: -2, w: 40, d: 5 } } } }),
    room('mushroom_ring', 'Ring', [38, 38, 6], 'n0 s0 e0 w0', b => { for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.26; b.put(i % 3 ? 'toadstool' : 'mushroom_glow', Math.cos(a) * 6.6, Math.sin(a) * 6.6); } return old(b.put('campfire', 0.4, 0.6).put('backpack_abandoned', 1.6, 1.8), 13, (x, z) => Math.hypot(x, z) > 11 && Math.abs(x) > 3.6 && Math.abs(z) > 3.6, 9); }, { weight: 1.2, features: OUT }),
    room('glade_stone', 'The Glade, with a Stone', [46, 46, 6], 'n0 s0', b => old(trail(b).put('adder_megalith', -6, -2, 1).put('red_brazier', -5, 2).put('red_brazier', -5, -6).put('standing_stone', -10, 6).put('standing_stone', -12, -8, 1).put('meg_crate', 7, 4), 20, (x, z) => Math.hypot(x, z) > 14 && Math.abs(x) > 4), { doc: true, weight: 1.2, minDepth: 2, features: OUT }),
    room('glade_house', 'The Glade, with a House', [44, 50, 6], 's0 e12', b => old(b.put('manor_front', 0, -12).put('red_brazier', -4, -7).put('red_brazier', 4, -7).put('serpent_trail', 0, -6).put('serpent_trail', 0, 2).put('serpent_trail', 0, 10).put('serpent_trail', 0, 18).put('bench', 8, -8, 3), 19, (x, z) => Math.hypot(x, z + 6) > 13 && Math.abs(x) > 4 && !(x > 0 && Math.abs(z - 12) < 3)), { weight: 1.1, minDepth: 2, features: OUT }),
    room('order_hall', 'Robing Room', [12, 10, 3.2], 'n0 s0', b => b.wall('w', 'wardrobe', [-3, -1.4, 2.6]).wall('e', 'bookshelf', [-3.6, -2.4, -1.2]).put('round_table', 2.6, 2).put('red_brazier', -2.6, 0.6).wall('e', 'crate', 3.6).put('rug', 1, -1).wall('n', 'painting', [-3, 3]).lit(1, 1, { kind: 'chandelier', color: 0xff9a5a, intensity: 0.8 }), { weight: 0.8, minDepth: 2 }),
    room('gamekeeper', 'Gamekeeper\'s Hut', [9, 8, 2.8], 's0 w1', b => b.bed('n', -2.4).wall('n', 'wood_stove', 1).wall('e', 'locker', [-2, -1.4]).wall('e', 'workbench', 1.6).wall('n', 'crate', 3).put('rug', -0.6, 1.6).lit(1, 1, { kind: 'bulb', color: 0xffc888 }), { weight: 0.8 }),
    room('back_to_back', 'Back to Back Camp', [38, 38, 6], 'n0 s0', b => old(trail(b).put('field_tent', -7, -3, 1).put('field_tent', -7, 3, 1).put('campfire', 5, 0).put('meg_crate', 7.6, -3).put('meg_table', 8, 2, 3).put('chair', 5, 2, 0).put('chair', 5, -2, 2), 12, (x, z) => Math.abs(x) > 4 && Math.hypot(x, z) > 12), { role: 'outpost', minDepth: 2, features: OUT }),
    room('undecided', 'Not Decided Yet', [40, 42, 6], 'n0 s0', b => old(trail(b).put('door_nowhere', -5, -3, 1, anomaly('door_nowhere')).put('hollow_log', 7, 4, 1).put('chair', -4, 1, 3), 13, off(4)), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('great_adder', 'Where the Great Adder Sleeps', [56, 66, 6], 'n0 s0', b => { trail(b); for (const [x, z, r] of [[-7, -14, 0], [8, -9, 0], [7, 6, 1], [-7, 13, 0]] as const) b.put('shed_skin', x, z, r); return old(b.put('adder_megalith', 5, -20).put('corpse', 2.8, -4).put('corpse', -3, 7, 1).put('corpse', 3, 12).put('nest', -5, -5).put('nest', 12, 1).put('meg_crate', -4.6, 20), 16, (x, z) => Math.abs(x) > 14 || (Math.abs(z) > 27 && Math.abs(x) > 4), 14); }, { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.15 } }),
  ],
  loot: stock(['crate', 'barrel', 'suitcase', 'dresser', 'cabinet', 'locker', 'toolbox', 'nest', 'medkit'], {
    crate: [['food.mushroom', 12, 0, 1, 3], ['component.wood', 10, 0, 1, 3], ['tool.rope', 6]], dresser: [['component.cloth', 14, 0, 1, 2], ['junk.jewelry', 4]], cabinet: [['research.field_notes', 6]], locker: [['weapon.fire_axe', 2, 1], ['gear.trapper_hat', 3], ['tool.lantern', 4]], nest: [['food.eggs', 7], ['component.silk', 6]],
  }),
  spawns: [
    { entity: 'entity.black_shuck', weight: 3, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling_hostile', weight: 2.2, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.observer', weight: 1, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.troglosidae', weight: 0.8, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_47', docs: 18, hint: 'One dark red scale, the size of a saucer. The wheat on Level 10 has been flattened by whatever lost it. Others have been found under the hedge on Level 84 and at the edge of the campground, Level 118.' },
  killEvent: { id: 'kill.level_47', text: 'Every bird in the wood stops. The fog to one side of the trail goes slowly red, from the ground up, and begins to turn its head.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.3, scarcity: 0.45,
  canonNote: 'An ancient mossy forest, foggy by day, whose unwatched parts have not settled on a state. One winding trail stays put and may end at a glade holding either a manor or a megalith, home of a robed and masked snake cult. Black Shucks stalk people at length. Hurting any snake brings the Great Adder, which nobody has outrun. THRESHOLD keeps to daytime, shows the Adder only by what it has shed, and lets the Shucks out before dark.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-47',
};
