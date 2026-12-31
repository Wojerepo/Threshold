import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { NIGHT, page, prize, WORKS } from './common.ts';

const room = roomsFor(595);
/** The crest: a black road north to south, the lake against the west side of it and nothing at all against the east. */
const crest = (b: RoomBuilder, boxes: number[] = [2]) => {
  const n = b.d / 10; for (let i = 0; i < n; i++) b.put('dam_road', 0, (i - (n - 1) / 2) * 10);
  for (let i = 0; i < b.d / 4; i++) { const z = -b.d / 2 + 2 + i * 4; b.put(boxes.includes(i) ? 'dam_rail_box' : 'dam_rail', -5.25, z, 1).put('dam_mesh', 5.25, z, 3); }
  for (let i = 0; i < b.d / 20; i++) b.put('dam_void', b.w / 2 - 8, -b.d / 2 + 10 + i * 20);
  return b;
};
const LAKE = (d: number) => ({ depth: 5, dark: true, rect: { x: -13.75, z: 0, w: 16.5, d } });
const over = (d: number) => ({ ...NIGHT, water: LAKE(d) });
/** At the foot of it, with the face going up one side. */
const foot = (b: RoomBuilder) => { for (let z = -b.d / 2 + 5; z < b.d / 2; z += 10) b.put('dam_face', -b.w / 2 + 1.25, z, 1); return b; };
/** Inside: a vault down the middle and a cable trough along each side of it. */
const gallery = (b: RoomBuilder) => { for (let z = -b.d / 2 + 2; z < b.d / 2; z += 4) b.put('gallery_vault', 0, z).put('gallery_kerb', -2.25, z, 1).put('gallery_kerb', 2.25, z, 1); return b; };

export const level_595: FloorDef = {
  id: 'floor.level_595', number: 595, name: 'Level 595', subtitle: 'The Damned Dam', status: 'active',
  summary: 'A road along the top of a dam with no ends. On one side, a black lake as high as your knees. On the other, the drop. It is always night, the moon does not move, and the concrete is not what it was.',
  danger: 2, techEra: 'Public works, long overdue',
  palette: { wall: 0x5c5f5c, wall2: 0x44474a, floor: 0x4c4f4a, ceiling: 0x020304, trim: 0x3c3f40, accent: 0xff3a24, light: 0xc4d4ea, fog: 0x10161f, fogDensity: 0.02, ambient: 0.22, grade: { tint: 0xdfe8ff, sat: 0.7, contrast: 1.16 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x020408, low: 0x0c131d, stars: 0.35, far: 'plain', sun: { az: 262, el: 27, color: 0xc4d6f4, k: 0.1 } } },
  ambience: { hum: 0.05, hvac: 0, drip: 0.35, wind: 0.55, machinery: 0.12, water: 0.7, tone: 36, reverb: 0.22, footstep: 'asphalt', oneshots: ['creak', 'moan', 'splash', 'distant_steps', 'pipe'] },
  quirks: ['cold', 'no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1380, powerCost: 29,
  modules: [
    room('threshold', 'The Maintenance Road', [44, 60, 5], 'n0 s0', b => crest(b, [3, 11]).put('conex_lit', -2.6, -8).put('crate', 2.8, -14).put('barrel', 3.8, -12.6).put('backpack_abandoned', 2.6, 16).put('stake_lantern', 3.9, 4), { role: 'threshold', features: over(60) }),
    room('crest', 'Along the Top', [44, 100, 5], 'n0 s0', b => crest(b, [4, 13, 20]).put('car', 2.2, -26).put('suitcase', 3.6, -21).put('corpse', -3.6, 18).put('barrel', -4, 31).put('red_beacon', -4.86, 0, 1, { y: 1.05 }), { doc: true, weight: 2.4, features: over(100) }),
    room('intake', 'Intake Tower', [44, 80, 5], 'n0 s0', b => { crest(b, [6, 12]); b.put('intake_tower', -9.5, 0, 1); return b.put('crate', 3.4, -6).put('workbench', -3.4, 9, 1).put('stake_lantern', -3.6, 6).put('corpse', 1.6, -17, 1); }, { doc: true, weight: 1.6, features: over(80) }),
    room('site_yard', 'Remodelling Works', [54, 50, 5], 'n-6 s6 e0', b => { for (const [x, z, r, l] of [[-18, -8, 0, 0], [-14.6, -8, 0, 1], [-18, 6, 1, 0], [12, -16, 1, 1], [16, 8, 0, 0], [19.4, 8, 0, 0]] as const) b.put(l ? 'conex_lit' : 'conex', x, z, r); return b.put('scaffold', -8, 8).put('forklift', 3, -8, 1).put('pallet', -4, -2).put('pallet', -2.6, -2).put('crate', -4, 12).put('crate', -2.8, 12.4).put('barrel', 9, 6).put('barrel', 9.8, 6.5).put('generator_large', 8, -8).put('toolbox', 6.6, -7).put('cable_coil', 5, 3).scatter('rock', 7).scatter('berm', 4); }, { doc: true, weight: 1.4, features: NIGHT }),
    room('foot', 'The Face', [40, 80, 5], 'n4 s4 e-14', b => foot(b).put('conex', 12, 10).put('barrel', 8, 20).put('crate', -10, -9).put('corpse', -11, 14).put('stake_lantern', 1.4, 0).put('stake_lantern', 1.4, -26).scatter('boulder', 9).scatter('rock', 14).scatter('dead_tree', 7), { doc: true, weight: 1.7, features: NIGHT }),
    room('spillway', 'Spillway', [44, 60, 5], 'n9 s9', b => { foot(b); for (const z of [-20, -13.4, -6.8]) b.put('spill_gate', -13.8, z, 1); return b.put('crate', 6, -4).put('scaffold', -4, 10, 1).put('barrel', 12, 12).put('valve', -12.9, -16.7, 1).put('stake_lantern', 7, 14).put('corpse', 5, -18).scatter('rock', 12).scatter('boulder', 5); }, { weight: 1.3, minDepth: 1, features: { ...NIGHT, water: { depth: 0.5, dark: true, current: { x: 0.35, z: 0.1 }, rect: { x: -6.5, z: -10, w: 12, d: 26 } } } }),
    room('gallery', 'Inspection Gallery', [5.6, 36, 4], 'n0 s0', b => gallery(b).put('toolbox', 1.4, -9).put('corpse', -1.1, 6).put('red_beacon', 2.5, -14, 3).put('red_beacon', -2.5, 13, 1).put('papers', 0.4, 2), { weight: 1.7, features: { ...NIGHT, narrow: true } }),
    room('gallery_wet', 'Where It Comes Through', [5.6, 28, 4], 'n0 s0', b => gallery(b).put('barrel', 1.4, 4).put('crate', -1.2, -6).put('hulk_lantern', 1.7, -1, 0).put('suitcase', 1.2, 9), { doc: true, weight: 1.3, minDepth: 2, features: { ...NIGHT, narrow: true, fog: 0.25, water: { depth: 0.18, dark: true, current: { x: 0, z: 0.4 } } } }),
    room('cedars', 'Plastic Cedars', [60, 60, 5], 'n-8 s8 w0', b => b.put('field_tent', 12, 8, 3).put('sleeping_bag', 8, 11).put('stake_lantern', 7, 6).put('crate', 14, 12).scatter('camp_pine', 34).scatter('dead_tree', 16).scatter('boulder', 5).scatter('rock', 9).put('corpse', -15, 13), { weight: 1.4, features: NIGHT }),
    room('site_office', 'Site Office', [9, 6, 2.6], 'w0 e0', b => b.deskAt('n', -2.6, false).deskAt('n', 1.2, false).wall('n', 'filing_cabinet', [3, 3.6]).wall('s', 'locker', [-3.6, -3, -2.4]).wall('s', 'whiteboard', 0).wall('s', 'water_cooler', 2.4).wall('n', 'corkboard', -0.6).put('papers', 0, 1).lit(1, 1, { kind: 'bulb', intensity: 0.6, flicker: 0.2 }), { weight: 0.9 }),
    room('camp', 'Outpost Freeboard', [50, 46, 5], 'n0 s0', b => b.put('field_tent', -9, -6, 1).put('field_tent', -9, 0, 1).put('meg_table', -9, 6).put('meg_crate', -11.4, 6).put('meg_crate', -11.4, 7.2).put('campfire', -5, -2).put('radio_station', 8, -8).put('water_tank', 11, -6).put('conex_lit', 14, 6).put('stake_lantern', 3, 12).scatter('camp_pine', 12).scatter('rock', 6), { role: 'outpost', minDepth: 2, features: NIGHT }),
    room('half_moon', 'The Other Moon', [44, 60, 5], 'n0 s0', b => crest(b, [5]).put('anomaly_orb', -10, -6, 0, { ...anomaly('orb'), y: 5.6 }).put('chair', -3.6, -6, 3).put('chair', -3.6, -4.8, 3).put('suitcase', -3.7, -7.4), { role: 'anomaly', minDepth: 3, features: over(60) }),
    room('breach', 'The Worst of It', [44, 100, 5], 'n0 s0', b => { crest(b, [9, 17]); b.put('intake_tower', -9.6, -24, 1); for (const [x, z, r] of [[-2, -14, 0], [2.4, 2, 1], [-1.8, 19, 0]] as const) b.put('road_breach', x, z, r); return b.put('car', 2.6, -30, 2).put('car', -2.6, 30).put('corpse', 1, 10).put('corpse', -3, -6, 1).put('nest', 3, 38).put('crate', -3.4, -38); }, { role: 'deep', doc: true, minDepth: 5, features: { ...over(100), fog: 0.25 } }),
  ],
  loot: stock(['crate', 'toolbox', 'car', 'barrel', 'locker', 'desk', 'cabinet', 'suitcase', 'nest', 'medkit'], {
    toolbox: [['power.battery', 12, 0, 1, 2], ['component.electronics', 6], ['component.wiring', 12, 0, 1, 3]], crate: [['tool.rope', 5], ['food.canned_beans', 10], ['food.mre', 4]], barrel: [['power.fuel_can', 8]], locker: [['weapon.pipe_wrench', 6], ['gear.hardhat', 4]],
  }),
  jobs: [{ id: 'spill', title: 'Spill gates', hint: 'Three gate wheels, stamped with numerals. Opened in order they would take the weight off the wall.', prop: 'valve_wheel', count: 3, verb: 'Opening the gate', seconds: 5, ordered: true, noise: 18, sound: 'clank', then: ['hold'], prize: prize('gun_safe', 'site foreman\'s safe', WORKS, [5, 7]), done: 'Far below, water starts to fall. The road stops humming. The foreman\'s safe has opened, which he would not have liked.', rp: 30 }],
  events: [{ id: 'settling', name: 'the dam', every: [230, 380], lasts: [10, 16], warn: { text: 'The road hums under your boots. Get down.', seconds: 8, sound: 'rumble' }, look: 'quake', unsafe: 'standing', hurt: 1.8, caught: 'The road throws you. Crouch.', end: 'It holds. A new crack has joined the others.' }],
  spawns: [
    { entity: 'entity.stalker', weight: 2, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.smiler', weight: 2, minDepth: 2, max: 2, when: 'dark' }, { entity: 'entity.the_thing_on_level_7', weight: 1.4, minDepth: 3, max: 1, when: 'water' },
    { entity: 'entity.hound', weight: 1.2, minDepth: 3, max: 1, when: 'late' }, { entity: 'entity.duller', weight: 1.4, minDepth: 2, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_595', docs: 9, hint: 'A brass gauge tag from a waterworks. Level 7 has had one wash up, and so have the pools on Level 37.' },
  killEvent: { id: 'kill.level_595', text: 'The lake is level with the road now. You had not noticed it rising. It is very quiet about it.' },
  radio: 'distorted', megCache: 0.3, outpost: 0.45, scarcity: 0.4,
  canonNote: 'After Level 595 of the Backrooms wiki, by Wondrous Expanse: an endless failing dam in perpetual night under a fixed moon, with a lake to the west, plastic-trunked woods to the east, steel boxes in the guardrails and a camp of remodellers. Nothing hostile is listed there. The galleries inside, the gate wheels and what comes after dark are THRESHOLD\'s.',
  wikiUrl: page(595),
};
