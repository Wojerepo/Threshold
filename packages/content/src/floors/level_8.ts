import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(8);
const teal = { kind: 'glow', color: 0x3fd6c0 } as const;

export const level_8: FloorDef = {
  id: 'floor.level_8', number: 8, name: 'Level 8', subtitle: 'Cave System',
  status: 'active',
  summary: 'Caverns, cold water and very old webs. Your flashlight shows the way and tells everything where you are.',
  danger: 5, techEra: 'None, some abandoned camps',
  palette: {
    wall: 0x3d3129, wall2: 0x5a5852, floor: 0x332a23, ceiling: 0x241d18, trim: 0x6b6459, accent: 0x3fd6c0,
    light: 0x6fe0cf, fog: 0x15110e, fogDensity: 0.09, ambient: 0.08,
    grade: { tint: 0xd8e6dc, sat: 0.8, contrast: 1.18 },
    wallTex: 'rock', floorTex: 'rock', ceilTex: 'rock',
  },
  ambience: { hum: 0, hvac: 0, drip: 0.9, wind: 0.4, machinery: 0, water: 0.4, tone: 41, reverb: 1, footstep: 'rock', oneshots: ['flutter', 'splash', 'moan', 'creak', 'distant_steps'] },
  quirks: ['light_attracts', 'cold', 'contaminated_water'],
  rooms: { min: 22, max: 30 }, runSeconds: 1080, powerCost: 52,
  modules: [
    room('threshold', 'Mouth of the Burrow', [12, 11, 4], 'n0 s-3 e2', b => b
      .put('boulder', -4.6, -3.8).put('rock', 4.6, -3.8).camp(-3.6, 0.4, 1).put('crate', 4.8, 4.4).put('stalagmite', 2.4, 3.2).scatter('stalagmite', 4).scatter('mushroom_glow', 5).scatter('rock', 2).light(-3, 2, teal).light(3, -2, { ...teal, intensity: 0.7 }), { role: 'threshold' }),
    room('great_cavern', 'Great Cavern', [26, 24, 9], 'n-7 s7 e-5 w5', b => b
      .put('boulder', -8, -7).put('boulder', 7, 3).put('boulder', -2, 6, 1).scatter('stalagmite', 18).scatter('rock', 9).scatter('mushroom_glow', 10).scatter('crystal', 5).light(-8, 6, teal).light(8, -6, teal).light(0, 0, { ...teal, intensity: 0.6 }).light(9, 9, { kind: 'glow', color: 0x8fb7ff, intensity: 0.7 }), { doc: true, weight: 1.2, features: { fog: 0.2 } }),
    room('squeeze', 'Tight Burrow', [3, 12, 2.2], 'n0 s0', b => b
      .part(-1.5, -2.4, -0.5, -2.4).part(0.5, 0.6, 1.5, 0.6).part(-1.5, 3.2, -0.5, 3.2).put('mushroom_glow', 1.1, -1.4).put('mushroom_glow', -1.1, 1.4).put('mushroom_glow', 1.1, 4).put('crystal', -1.1, -4).put('backpack_abandoned', -1.1, 0).put('papers', 0.2, 2).light(0.8, -1.4, teal).light(0.8, 4, teal), { weight: 1.7, features: { narrow: true } }),
    room('burrow_bend', 'Burrow Bend', [8, 8, 2.8], 'n2 w2', b => b
      .put('boulder', -2.6, -2.7).put('boulder', 2.6, 2.6).put('rock', -0.4, -2.6, 1).put('stalagmite', 0.2, 3.3).put('mushroom_glow', 3.2, -0.6).put('mushroom_glow', -1, 0.6).put('crystal', 0.6, 0.4).put('web', 3.4, -2.6, 3).scatter('rock', 1).scatter('mushroom_glow', 3).light(0, 0, teal), { weight: 1.5, features: { webs: [{ x: 3, z: -2.6, r: 1 }] } }),
    room('still_lake', 'Still Lake', [24, 20, 7], 'n-7 e-7 s6', b => b
      .put('boulder', 1, 2).put('rock', -10, -3).put('buoy', 5, 4).scatter('stalagmite', 10).scatter('rock', 5).scatter('mushroom_glow', 8).scatter('crystal', 4).put('corpse', -9.6, -6, 1).light(-6, 4, { ...teal, y: 0.2 }).light(6, 6, { ...teal, y: 0.2 }).light(8, -6, teal), { doc: true, weight: 0.9, minDepth: 2, features: { water: { depth: 3.2, dark: true, current: { x: -0.4, z: 0.2 }, rect: { x: -1, z: 2, w: 13, d: 9 } } } }),
    room('web_gallery', 'Web Gallery', [16, 14, 5], 'n0 s5 w-3', b => b
      .put('web', -4, -3.4).put('web', -2.4, -3, 1).put('web', 3.6, -2.4, 1).put('web', 5, 1).put('web', -3, 3.6, 1).put('web', 1, 4.6).put('cocoon', -5.6, -5).put('cocoon', -4.6, 4.8).put('cocoon', 5.8, -4.6).put('cocoon', 2.4, 2.4).put('cocoon', -1.8, 5.8).put('nest', 5.4, 3).scatter('stalagmite', 5).scatter('rock', 3).light(5, 2, { ...teal, intensity: 0.5 }).light(-5, 0, { ...teal, intensity: 0.4 }), { doc: true, minDepth: 2, features: { webs: [{ x: -4, z: -3, r: 2 }, { x: 4.4, z: 0, r: 2.4 }, { x: -2, z: 4.4, r: 2 }] } }),
    room('moth_roost', 'Moth Roost', [15, 15, 8], 's0 e-4', b => b
      .put('nest', -4, -4.4).put('nest', -1, -5.6).put('nest', 3.6, -5.8).put('nest', -5.6, 1).put('dead_tree', 0, 0).put('dead_tree', -3, 3).put('corpse', -3, -2.4, 1).scatter('stalagmite', 8).scatter('rock', 4).scatter('cocoon', 2).scatter('crystal', 3).light(0, -5, { ...teal, intensity: 0.5 }), { minDepth: 3, weight: 0.9, features: { dark: true } }),
    room('crystal_pocket', 'Mineral Pocket', [9, 8, 4], 'w0 n2.5', b => b
      .put('rock', 3.4, 2.8).put('rock', -3.2, 3.2, 1).put('boulder', 0.6, 2.4).put('toolbox', -1.6, 1.6).put('crate', -3.6, -3).scatter('stalagmite', 3).scatter('crystal', 12).light(2, 0, { kind: 'glow', color: 0x8fb7ff }).light(-2, 1, teal), { weight: 0.8, minDepth: 1 }),
    room('fungus_shelf', 'Fungus Shelf', [14, 10, 5], 'n-4 s4 e0', b => b
      .part(-7, 0.4, -2.6, 0.4, 1.2).part(1.6, -5, 1.6, -2, 1.2).scatter('mushroom_glow', 20).put('dead_tree', 5, -3.4).scatter('rock', 4).scatter('stalagmite', 4).put('sleeping_bag', -5.6, 2.2).lit(3, 1, teal), { weight: 1.1 }),
    room('old_camp', 'Abandoned Dwellings', [18, 15, 6], 'n5 s-5 w0', b => b
      .part(-4, -7.5, -4, -4.4, 2.4).part(-8.9, -2.4, -5.4, -2.4, 2.4).put('table', -6.6, -4.6).put('chair', -6.6, -3.8, 2).put('bed', -8, -6.2, 0).put('crate', -4.8, -6.8).part(2, 1.4, 2, 7.5, 2.4).wall('s', 'bed', 4).wall('s', 'shelf', 6).wall('e', 'crate', [3, 4.1]).put('scaffold', 0, -2).camp(-1.4, 2, 0).put('barrel', 7.6, 1.4).put('chair', 6, 3, 1).put('fence', 5, 1.4).put('web', -7, -2.2).scatter('stalagmite', 4).scatter('mushroom_glow', 4)
      .light(-6, -5, { kind: 'bulb', color: 0xffc27a, intensity: 0.5, flicker: 0.5 }).light(4, 4, teal).light(-2, 5, teal), { doc: true, minDepth: 1 }),
    room('stream', 'Underground Stream', [8, 18, 4], 'n-2 s2', b => b
      .put('rock', 2.6, -5).put('rock', -2.8, 3).put('boulder', -2.4, -2).put('scaffold', 2.2, 1.4, 1).scatter('stalagmite', 5).scatter('mushroom_glow', 7).scatter('crystal', 2).lit(1, 3, { ...teal, intensity: 0.7 }), { weight: 1.2, features: { water: { depth: 0.5, dark: true, current: { x: 0, z: 0.7 }, rect: { x: 0, z: 0, w: 4, d: 18 } } } }),
    room('mineral_clock', 'Clock in the Flowstone', [9, 9, 4.4], 'e0 s-2', b => b
      .wall('n', 'anomaly_clock', 0, anomaly('wrong_clock')).put('boulder', -2.8, -3).put('stalagmite', 1.6, -3.4).put('stalagmite', 2.6, -3.7).put('stalagmite', -0.2, -0.6).put('chair', -0.2, -2.4, 2).scatter('crystal', 4).scatter('mushroom_glow', 3).scatter('rock', 2).put('papers', 1, 1).light(0, -3, teal), { role: 'anomaly', minDepth: 3 }),
    room('brood_hall', 'Brood Hall', [20, 18, 7], 'n0 w4 e-5', b => b
      .put('boulder', 0, 0).put('nest', -6, -5).put('nest', 6.4, 5.4).put('nest', 1, 6.4).put('cocoon', -7, -7).put('cocoon', -8.4, -2).put('cocoon', 7.4, 7.4).put('cocoon', 3, 5).put('cocoon', -3, 6.4).put('web', -5, -1.4).put('web', 4, 3, 1).put('web', -2, 4.6, 1).put('web', 6, -3).put('corpse', 3.4, 1.8).put('corpse', -4.4, 3.6, 1).put('meg_crate', 8.6, 0.4, 3).scatter('stalagmite', 9).scatter('rock', 4)
      .light(6, 5, { ...teal, intensity: 0.4 }), { role: 'deep', minDepth: 5, features: { dark: true, webs: [{ x: -5, z: -2, r: 2.5 }, { x: 4, z: 4, r: 2.5 }] } }),
    room('blue_sump', 'Blue Sump', [14, 13, 5], 's-4 n4', b => b
      .put('boulder', -4.4, -4).put('corpse', 5.6, 2, 0).put('backpack_abandoned', 5, 3.6).put('crate', 6, 4.6).put('rock', -5.6, 1.4).scatter('stalagmite', 6).scatter('crystal', 8).scatter('mushroom_glow', 4).light(0, 0, { kind: 'pool', y: -1, color: 0x2aa7c9 }).light(4, 4, teal), { role: 'deep', minDepth: 6, features: { water: { depth: 4, dark: true, rect: { x: -0.6, z: 0, w: 6, d: 5 } } } }),
  ],
  loot: {
    crate: loot(BASE.crate, [['food.canned_beans', 4], ['junk.minerals', 10, 0, 1, 2], ['power.fuel_can', 1, 2], ['weapon.spear', 3, 1], ['blueprint.hydroponics', 1.2, 3], ['food.mushroom', 6, 0, 1, 2]]),
    toolbox: loot(BASE.toolbox, [['junk.minerals', 12, 0, 1, 2], ['weapon.nail_gun', 0]]),
    nest: loot(BASE.nest, [['component.jelly', 14, 0, 1, 2], ['junk.minerals', 5], ['key.level_9', 2.5, 4], ['weapon.spear', 2], ['food.anomalous_fruit', 1, 4], ['junk.gold_watch', 2]]),
    barrel: loot(BASE.barrel),
    suitcase: loot(BASE.suitcase, [['food.mushroom', 5], ['key.level_9', 1.2, 3]]),
    corpse: loot(BASE.corpse, [['key.level_9', 5, 3], ['key.level_7', 3, 3], ['weapon.spear', 3], ['tool.beacon', 2, 3], ['research.water_sample', 3], ['component.jelly', 3]]),
    floor: loot(BASE.floor, [['junk.minerals', 8], ['food.mushroom', 6]]),
    meg: loot(BASE.meg, [['weapon.spear', 4], ['key.level_9', 4], ['tool.portable_purifier', 3]]),
  },
  spawns: [
    { entity: 'entity.mortisdoptera', weight: 5, minDepth: 2, max: 3, when: 'always' },
    { entity: 'entity.troglosidae', weight: 4, minDepth: 3, max: 2, when: 'always' },
  ],
  unlock: { key: 'item.key.level_8', docs: 14, hint: 'There are holes in Level 6 and trenches under Level 7 that arrive in the same place. The drowned carry the frequency.' },
  killEvent: { id: 'kill.level_8', text: 'Ten thousand wings open in the dark overhead, and the ceiling comes down to see what the light was.' },
  radio: 'blocked', megCache: 0, outpost: 0, scarcity: 0.6,
  canonNote: 'Tall caverns over a network of cramped burrows, with dangerously cold, dirty and strongly moving water. Light-seeking Mortisdoptera swarm here and large spider-like Troglosidae hunt. Old dwellings remain, and no dependable exit is recorded.',
  wikiUrl: wiki(8),
};
