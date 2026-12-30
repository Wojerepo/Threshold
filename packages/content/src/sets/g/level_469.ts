import { Rng, type FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { page, prize, WORKS } from './common.ts';

const room = roomsFor(469), OUT = { outdoor: true, cover: 'grass' as const };
/** Flowers over everything except the ways through and whatever is already standing there. */
const bloom = (b: RoomBuilder, seed: number, n: number, keep: (x: number, z: number) => boolean = () => false) => {
  const r = new Rng(seed), at: [number, number][] = []; b.put('bonnet_haze', 0, 0);
  const free = (x: number, z: number) => !keep(x, z) && !b.props.some(p => !/bonnet|road/.test(p.kind) && Math.abs(p.x - x) < 2.4 && Math.abs(p.z - z) < 2.4) && !at.some(([a, c]) => Math.hypot(a - x, c - z) < 4);
  for (let t = 0; t < 3000 && at.length < n; t++) { const x = r.range(-b.w / 2 + 2.5, b.w / 2 - 2.5), z = r.range(-b.d / 2 + 2.5, b.d / 2 - 2.5); if (free(x, z)) at.push([x, z]); }
  at.forEach(([x, z], i) => b.put(i % 9 === 4 ? 'bonnet_mixed' : 'bonnet_patch', x, z, i % 4)); return b;
};
/** The road runs north to south at x and there is only one of it. */
const road = (b: RoomBuilder, x = 0) => { const n = Math.ceil(b.d / 10); for (let i = 0; i < n; i++) b.put('road_strip', x, (i - (n - 1) / 2) * ((b.d - 10) / Math.max(1, n - 1))); return b; };
/** Wire on both sides of it, with a gap wherever `gaps` says. */
const wired = (b: RoomBuilder, x: number, gaps: number[] = []) => { for (const s of [-1, 1]) for (let z = -b.d / 2 + 2; z <= b.d / 2 - 2; z += 4) if (!gaps.some(q => Math.abs(q - z) < 4)) b.put('post_wire', x + s * 6, z, 1); return b; };
const onRoad = (x0 = 0) => (x: number) => Math.abs(x - x0) < 7.4;

export const level_469: FloorDef = {
  id: 'floor.level_469', number: 469, name: 'Level 469', subtitle: 'The Bluebonnet Fields', status: 'active',
  summary: 'One road, one warm afternoon, and blue flowers to the horizon on both sides. Follow the road and you will come back to yourself. Nothing here means you any harm, or anything else.',
  danger: 1, techEra: 'Late April, any year',
  palette: { wall: 0x5a6a3a, wall2: 0x4a5a8a, floor: 0x7f9458, ceiling: 0x101418, trim: 0x7a6a4a, accent: 0x4a58d0, light: 0xfff4dc, fog: 0xc8d8f0, fogDensity: 0.0042, ambient: 0.95, grade: { tint: 0xfffaf0, sat: 1.12, contrast: 1.03 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'sky', sky: { top: 0x2f78dc, low: 0xd4e8fa, far: 'plain', sun: { az: 224, el: 52, color: 0xfff0d0, k: 1.25 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.4, machinery: 0, water: 0, tone: 98, reverb: 0.02, footstep: 'rock', oneshots: ['flutter', 'creak', 'dog', 'phone'] },
  quirks: ['safe', 'no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1440, powerCost: 26,
  modules: [
    room('threshold', 'The Shoulder', [44, 44, 5], 'n0 s0 e8', b => bloom(wired(road(b), 0, [8]).put('car', 3, 6).put('loop_sign', 5, -9).put('suitcase', 4.8, 3.4).put('backpack_abandoned', 5.2, 4.4, 1).put('crate', -5, -4), 46901, 42, (x, z) => onRoad()(x) || Math.abs(z - 8) < 1.8 && x > 0), { role: 'threshold', features: OUT }),
    room('open_field', 'Up to the Knees', [60, 60, 5], 'n-10 s10 e0 w0', b => bloom(b.put('live_oak', 6, -8).put('bench', 6, -4.6).put('cooler_box', 7.6, -4.8).put('corpse', -14, 12).put('suitcase', -13, 13.4), 46902, 78, (x, z) => Math.abs(z) < 1.4 || Math.abs(x + 10) < 1.3 && z < 0 || Math.abs(x - 10) < 1.3 && z > 0), { doc: true, weight: 2, features: OUT }),
    room('rest_stop', 'The Trailer', [46, 50, 5], 'n0 s0 w-6', b => bloom(road(b).put('rest_trailer', 8.4, -4).put('picnic_table', 9, 6).put('lounge_chair', 13, 5, 3).put('lounge_chair', 13, 7, 3).put('campfire', 11, 9).put('water_tank', 11.6, -8).put('crate', 11.4, 1).put('car', -3, 14).put('loop_sign', -5, -13), 46903, 40, (x, z) => onRoad()(x) || (x > 5 && x < 16 && z > -11 && z < 11) || Math.abs(z + 6) < 1.4 && x < 0), { doc: true, weight: 1.6, features: OUT }),
    room('curtained_car', 'A Green Car With Curtains', [40, 44, 5], 's0 n0', b => bloom(wired(road(b), 0, [-2, 2]).put('curtain_wagon', 8.4, 0, 1).put('chair', 9.6, 2.8, 2).put('round_table', 8, 3.6).put('plant', 11.4, 0.6).put('plant', 11.6, -1).put('mailbox', 5, 3, 3).put('tarp_partition', 8.4, -3).put('camp_pine', -14, -12), 46904, 38, (x, z) => onRoad()(x) || (x > 0 && x < 13 && Math.abs(z) < 5)), { doc: true, weight: 1.4, features: OUT }),
    room('parked', 'Everyone Pulled Over', [40, 80, 5], 'n0 s0', b => { road(b); for (const [x, z] of [[3.2, -30], [-3.2, -22], [3.2, -21], [3.2, -12], [-3.2, -6], [3.2, 0], [-3.2, 6], [-3.2, 14], [3.2, 18], [3.2, 27]] as const) b.put('car', x, z, x > 0 ? 0 : 2); return bloom(b.put('suitcase', 5, -17).put('corpse', 5.6, 8, 1).put('luggage_cart', -5.4, 1).put('loop_sign', 5.4, 34), 46905, 56, onRoad()); }, { weight: 1.7, features: OUT }),
    room('oak', 'The Only Shade', [46, 44, 5], 'e0 w0 s8', b => bloom(b.put('live_oak', 0, -5).put('live_oak', 9, -13).put('picnic_table', -4, -3).put('crate', 3, -3).put('barrel', 4.4, -3.6).put('rowing_boat', 12, 8, 1).put('sleeping_bag', 2.6, -7.4).put('dirt_path', 0, 0.6, 1).put('dirt_path', -6, 0.4, 1).put('dirt_path', 7, -0.2, 1), 46906, 50, (x, z) => Math.abs(z) < 1.5 || Math.abs(x - 8) < 1.3 && z > 0), { weight: 1.3, features: OUT }),
    room('crossing', 'Where the Road Meets Itself', [56, 56, 5], 'n0 s0 e0 w0', b => { road(b); for (const x of [-23, -13.6, 13.6, 23]) b.put('road_strip', x, 0, 1); return bloom(b.put('road_strip', 4.6, 0, 1, { y: 0.004 }).put('loop_sign', 5, -5).put('loop_sign', -5, 5, 2).put('loop_sign', 5, 5, 1).put('loop_sign', -5, -5, 3).put('car', -14, 2, 1).put('crate', 8, 8), 46907, 52, (x, z) => Math.abs(x) < 5 || Math.abs(z) < 5); }, { doc: true, weight: 1.4, features: OUT }),
    room('fence_line', 'Fence Line', [36, 60, 5], 'n-8 s8', b => { for (let x = -16; x <= 16; x += 4) if (Math.abs(x - 4) > 2) b.put('post_wire', x, -10); for (let x = -16; x <= 16; x += 4) if (Math.abs(x + 8) > 2) b.put('post_wire', x, 8); return bloom(b.put('scarecrow', 2, -2).put('hay_bale', -8, -2).put('hay_bale', -6.4, -1.2, 1).put('barrel', 13, 9.4).put('crate', 12, 10).put('live_oak', -11, 22), 46908, 48); }, { weight: 1.2, features: OUT }),
    room('dashboard', 'Inside the Trailer', [4.6, 13, 2.8], 'n0 s0', b => b.wall('w', 'shelf', [-4.6, -3.3, 1.6]).wall('e', 'cooler_box', [-4]).wall('e', 'mattress', 1).wall('w', 'crate', -0.4).put('footlocker', 1.9, -1.4, 1).wall('e', 'corkboard', -2.8).wall('w', 'toolbox', 3.2).put('rug', 0, 2, 1).lit(1, 2, { kind: 'bulb', color: 0xffe0a8 }), { weight: 0.8 }),
    room('meg_layby', 'Outpost Layby', [44, 44, 5], 'n0 s0', b => bloom(road(b).put('field_tent', 9, -5, 3).put('field_tent', 9, 0, 3).put('meg_table', 9, 5).put('meg_crate', 11, 5).put('meg_crate', 11, 6).put('campfire', 13, 1).put('car', -3, 8).put('water_tank', 12, -8).put('radio_station', 7, 8, 1), 46909, 38, (x, z) => onRoad()(x) || (x > 5 && x < 15 && Math.abs(z) < 10)), { role: 'outpost', minDepth: 2, features: OUT }),
    room('ringing', 'A Phone in a Field', [50, 50, 5], 'n6 s-6', b => bloom(b.put('phone_booth', 0, -2, 0, anomaly('ringing_booth')).put('power_pole', 4, -4).put('power_pole', 18, -14).put('chair', 1.6, -1, 3), 46910, 60, (x, z) => Math.hypot(x, z + 2) < 4), { role: 'anomaly', minDepth: 2, features: OUT }),
    room('same_afternoon', 'The Same Afternoon', [60, 80, 5], 'n0 s0', b => { road(b); for (const [x, z] of [[8, -28], [11, -20], [-9, -14], [-12, 2], [9, 10], [-8, 24]] as const) b.put('corpse', x, z, Math.abs(z) % 4); return bloom(b.put('curtain_wagon', 3, -10).put('curtain_wagon', -3, 12, 2).put('live_oak', 16, -4).put('nest', 15, -1).put('crate', -14, 4).put('loop_sign', 5, 30).put('loop_sign', 5, -34), 46911, 70, onRoad()); }, { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.12 } }),
  ],
  loot: stock(['car', 'crate', 'suitcase', 'barrel', 'locker', 'fridge', 'mailbox', 'nest', 'medkit', 'floor', 'toolbox', 'cabinet'], {
    car: [['junk.license_plate', 8], ['food.trail_mix', 7], ['water.clean_bottle', 8], ['junk.toy', 4]], floor: [['component.seeds', 12, 0, 1, 2], ['food.greens', 5]], crate: [['food.canned_peaches', 8], ['water.jug', 3], ['tool.rope', 3]], fridge: [['food.soda', 12], ['food.sandwich', 9], ['food.apple', 9]], mailbox: [['component.seeds', 10]],
  }),
  jobs: [{ id: 'callboxes', title: 'Call boxes', hint: 'It rings when you touch it. A voice asks you to do the next one along. They are numbered, and there are three.', prop: 'roadside_phone', count: 3, verb: 'Holding for an operator', seconds: 5, ordered: true, noise: 5, sound: 'record', then: ['hold'], prize: prize('glove_strongbox', 'breakdown box', WORKS, [4, 6]), done: 'Help is on its way. It has been on its way for some years, but it has left you a box.', rp: 25 }],
  spawns: [],
  unlock: { key: 'item.key.level_469', docs: 8, hint: 'A pressed blue flower. Somebody on Level 10 was using them as bookmarks, and there is one in a car on Level 80.' },
  killEvent: { id: 'kill.level_469', text: 'The wind drops, and every flower stands up straight. It is still the afternoon.' },
  radio: 'clear', megCache: 0.25, outpost: 0.35, scarcity: 0.35,
  canonNote: 'After Level 469 of the Backrooms wiki: perpetual spring daylight, one looping road between flower fields, cars on the shoulder and a lorry trailer kept as a rest stop. No creatures, there or here. What it takes is time.',
  wikiUrl: page(469),
};
