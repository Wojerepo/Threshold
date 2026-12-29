import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki } from './helpers.ts';

const room = roomsFor(34);
export const level_34: FloorDef = {
  id: 'floor.level_34', number: 34, name: 'Level 34', subtitle: 'Sewer System', status: 'active',
  summary: 'Brick tunnels, no lights of their own, and water you should not drink. When you see a smile ahead, look at the floor.',
  danger: 4, techEra: 'Victorian to mid-century works',
  palette: { wall: 0x7a5a48, wall2: 0x5f625a, floor: 0x5c5c52, ceiling: 0x5a483c, trim: 0x46423a, accent: 0x8a9a5a, light: 0xd8c890, fog: 0x1a1e16, fogDensity: 0.06, ambient: 0.16, grade: { tint: 0xeaf0d4, sat: 0.8, contrast: 1.14 }, wallTex: 'brick', floorTex: 'concrete', ceilTex: 'concrete' },
  ambience: { hum: 0, hvac: 0, drip: 0.9, wind: 0.2, machinery: 0.15, water: 0.6, tone: 38, reverb: 0.9, footstep: 'water', oneshots: ['splash', 'pipe', 'moan', 'distant_steps', 'whisper'] },
  quirks: ['contaminated_water', 'lights_out', 'light_attracts'], rooms: { min: 24, max: 34 }, runSeconds: 1140, powerCost: 52,
  modules: [
    room('threshold', 'Works Entrance', [10, 9, 3], 'n0 s0 e-1', b => b.wall('w', 'sewer_ladder', 1).wall('w', 'locker', [-3, -2.4]).put('toolbox', 3.6, 3.6).put('crate', -3.6, 3.6).wall('n', 'electrical_panel', 3).pipes('n').put('drain', 0, 1).put('barrel', 4.2, -3.6).lit(2, 1, { kind: 'bulb' }), { role: 'threshold' }),
    room('brick_tunnel', 'Brick Tunnel', [3.2, 22, 2.4], 'n0 s0', b => b.pipes('w', 1.9).put('drain', 0, -4).wall('e', 'valve', 5).wall('e', 'graffiti', -6).light(0, 7, { kind: 'bulb', intensity: 0.4, flicker: 0.5 }), { weight: 2.6, features: { narrow: true, water: { depth: 0.15 } } }),
    room('bend', 'Bricked Bend', [8, 8, 2.5], 'n2 e2 w-2', b => b.put('rock', -2.6, 2.6).wall('s', 'pipe_run', 0, { y: 1.9 }).wall('s', 'sluice_gate', -1).put('drain', 1, 0), { weight: 1.8, features: { water: { depth: 0.15 } } }),
    room('junction', 'Junction Room', [14, 14, 4.6], 'n0 s0 e0 w0', b => b.grid('pillar', [-4.6, 4.6], [-4.6, 4.6]).wall('n', 'sluice_gate', [-4.6, 4.6]).wall('s', 'sluice_gate', -4.6).wall('e', 'sewer_ladder', -4).put('corpse', 5.6, 3).light(0, 0, { kind: 'bulb', intensity: 0.7 }), { doc: true, weight: 1, features: { water: { depth: 1.0, dark: true, rect: { x: 0, z: 0, w: 6, d: 6 } } } }),
    room('outfall', 'Outfall Gallery', [16, 10, 3.6], 'w0 e0 s-5', b => b.wall('n', 'sluice_gate', [-5, 0, 5]).pipes('n', 3).wall('s', 'valve', [0, 3]).put('barrel', 6.6, 3.6).put('barrel', 5.8, 3.8).put('shopping_cart', -3, 3.4, 1).lit(2, 1, { kind: 'bulb', intensity: 0.5 }, 2), { doc: true, features: { water: { depth: 0.4, dark: true, current: { x: 0.5, z: 0 }, rect: { x: 0, z: -2, w: 14, d: 4 } } } }),
    room('pump_house', 'Pump House', [12, 11, 4], 'n-3 s3', b => b.put('machine_block', -2.6, 0).put('machine_block', 2.6, 0).pipes('e').pipes('w').wall('e', 'electrical_panel', [2, 3.4]).wall('n', 'workbench', 2.6).wall('n', 'toolbox', 2.6, { y: 0.95 }).wall('s', 'locker', [-4, -3.4]).put('cable_coil', 0, 3.4).lit(2, 1, { kind: 'sodium' }, 2), { doc: true, minDepth: 2 }),
    room('storm_drain', 'Storm Drain', [9, 20, 4.4], 'n0 s0 e5', b => b.wall('w', 'sluice_gate', [-6, 0]).put('rock', 2.6, -5).put('boulder', -2.4, 5).put('shopping_cart', 1, 3).wall('e', 'graffiti', [-2, 1]).light(0, -6, { kind: 'bulb', intensity: 0.5 }), { features: { water: { depth: 0.3, dark: true, current: { x: 0, z: 0.4 } } } }),
    room('rat_run', 'Rat Run', [3, 14, 2.3], 'n0 s0 e4', b => b.put('nest', 0.6, -2).put('nest', -0.6, 1).pipes('e', 1.8).put('papers', 0, -5), { weight: 1.4, features: { narrow: true, vents: [{ x: 0, z: -4 }], water: { depth: 0.1 } } }),
    room('grate_light', 'Under the Grate', [8, 8, 5], 's0 w0', b => b.wall('n', 'sewer_ladder', 0).put('bench', 2.4, 0, 3).put('campfire', 0, 0).put('sleeping_bag', -1.6, -2).put('backpack_abandoned', 1.4, -2.6).light(0, -2.4, { kind: 'glow', color: 0xcfe0ea, intensity: 1, y: 4.6, range: 9 }), { minDepth: 2 }),
    room('false_window', 'A Window, Down Here', [9, 8, 2.8], 'e0 s-2', b => b.wall('n', 'porthole', 0, anomaly('false_shore')).put('armchair', 0, 0, 2).put('rug', 0, 0).wall('w', 'painting', 0).light(0, -2, { kind: 'glow', color: 0xffe0a0, intensity: 0.9, y: 1.6 }), { role: 'anomaly', minDepth: 3 }),
    room('fatberg', 'The Blockage', [15, 13, 3.4], 'n0 e-3', b => b.put('boulder', -3, 2).put('boulder', -4.6, 3.4).put('rock', -1, 3.6).put('cocoon', 4, 3).put('cocoon', 5.2, 3.6).put('nest', 2, 4).put('corpse', 1, -1).put('corpse', -2, -2.4, 1).wall('s', 'sluice_gate', 3), { role: 'deep', minDepth: 5, features: { dark: true, fog: 0.35, water: { depth: 0.35, dark: true }, vents: [{ x: 4, z: 0 }], webs: [{ x: 5, z: 4, r: 1.6 }] } }),
  ],
  loot: stock(['locker', 'crate', 'toolbox', 'barrel', 'nest', 'suitcase', 'desk'], {
    toolbox: [['weapon.pipe_wrench', 14], ['weapon.pool_hook', 3], ['tool.crowbar', 7]], barrel: [['junk.empty_bottle', 12]], locker: [['gear.filter', 6], ['tool.rope', 5], ['tool.glowstick', 9, 0, 1, 3], ['power.battery', 9, 0, 1, 2]], nest: [['junk.gold_watch', 4], ['junk.jewelry', 3]], crate: [['tool.chalk', 5, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.smiler', weight: 6, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.hound', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.clump', weight: 3, minDepth: 2, max: 2, when: 'vents' }, { entity: 'entity.false_puddle', weight: 3, minDepth: 2, max: 2, when: 'water' }, { entity: 'entity.skin_stealer', weight: 0.8, minDepth: 5, max: 1, when: 'late' }, { entity: 'entity.troglosidae', weight: 1.5, minDepth: 4, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_34', docs: 18, hint: 'A lifting key for a manhole. Level 2 maintenance had one, and so does whoever fell on Level 11.' },
  killEvent: { id: 'kill.level_34', text: 'Upstream, a gate opens that has been shut for ninety years.' },
  radio: 'blocked', megCache: 0.2, outpost: 0.05, scarcity: 0.45,
  canonNote: 'Low sewer tunnels, brick above and stone below, with no light and contaminated water. Smilers are common, and more of them means a junction room is close. A few hounds. Grates above lead out.',
  wikiUrl: wiki(34),
};
