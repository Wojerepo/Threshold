import type { FloorDef, Wall } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';
import { FINDS, fringe, page, prize } from './common.ts';

const room = roomsFor(290);
const RISER = ['cine_riser_a', 'cine_riser_b', 'cine_riser_c', 'cine_riser_d'] as const;
/** Curtains on three walls and either side of the picture. */
const framed = (b: RoomBuilder, gates: string) => fringe(b, gates, 'cine_drape', 3, 1.7, 0.3, ['e', 's', 'w']).wall('n', 'cine_drape', [-b.w / 2 + 1.5, b.w / 2 - 1.5]).wall('n', 'cine_screen', 0);
/** Screen to the north, seats climbing away from it on both sides of a level aisle. */
const house = (b: RoomBuilder, gates: string, rows = 6, lit = true) => {
  framed(b, gates);
  const x = b.w / 2 - 3.2, z0 = b.d / 2 - rows * 1.5 - 1.6;
  for (let r = 0; r < rows; r++) { const z = z0 + r * 1.5 + 0.75, k = Math.max(0, r - (rows - 4)); for (const s of [-1, 1]) { const y = r >= rows - 4 ? 0.3 * (k + 1) : 0; if (y) b.put(RISER[k]!, s * x, z); b.put('cine_seats', s * x, z, 2, y ? { y } : {}); } }
  if (lit) for (const w of ['e', 'w'] as Wall[]) b.wall(w, 'cine_sconce', [-b.d / 2 + 4, b.d / 2 - 5]);
  return b;
};
const posters = (b: RoomBuilder, w: Wall, at: number[]) => b.wall(w, 'cine_poster', at);
const warm = { kind: 'chandelier' as const, color: 0xffcc88, intensity: 0.8 };

export const level_290: FloorDef = {
  id: 'floor.level_290', number: 290, name: 'Level 290', subtitle: 'The Multiplex', status: 'active',
  summary: 'Every door leads to another screen and every screen is halfway through. The popcorn is fresh. There is nobody to sell it, and somebody in a red jacket who would like you to be quiet.',
  danger: 3, techEra: 'Picture palace to out-of-town, all at once',
  palette: { wall: 0x5a1c2a, wall2: 0x3a1420, floor: 0x5a2030, ceiling: 0x1a1418, trim: 0xd8a84a, accent: 0xd8a84a, light: 0xffcf90, fog: 0x1c0c12, fogDensity: 0.022, ambient: 0.22, pristine: true, grade: { tint: 0xfff0e4, sat: 1.1, contrast: 1.12 }, wallTex: 'concrete', floorTex: 'hotelcarpet', ceilTex: 'plaster' },
  ambience: { hum: 0.3, hvac: 0.35, drip: 0, wind: 0, machinery: 0.2, water: 0, tone: 73, reverb: 0.3, footstep: 'carpet', oneshots: ['tv', 'whisper', 'distant_steps', 'phone', 'creak'] },
  quirks: ['blackouts'], rooms: { min: 18, max: 25 }, runSeconds: 1320, powerCost: 38,
  modules: [
    room('threshold', 'Foyer', [18, 14, 5], 'n0 s0 w-3', b => posters(posters(b.put('cine_kiosk', -5, 1.6, 1).put('cine_marquee', 0, -5.8, 0, { y: 2.9 }).put('cine_counter', 5.8, -3.4, 3).put('rope_stanchion', -2, 3.6, 1).put('rope_stanchion', 2, 3.6, 1).put('plant', -8, -6).put('plant', 8, 6).put('cine_popcorn', 4, 0), 'n', [-6.6, -4.4, 4.4, 6.6]), 'e', [2, 4]).lit(2, 1, warm), { role: 'threshold' }),
    room('auditorium', 'An Auditorium', [17, 22, 7], 's0 e-6', b => house(b, 's0 e-6').put('cine_popcorn', 0.4, 2).put('cine_popcorn', -5, -6).put('suitcase', -4.4, -0.6), { doc: true, weight: 2.2 }),
    room('long_house', 'The Big One', [18, 30, 8], 's0 w-9 e-9', b => house(b, 's0 w-9 e-9', 8).put('cine_popcorn', 0, 6).put('cine_popcorn', 4, -8).put('corpse', -4, -6.6, 1).put('crate', 7.4, -5), { weight: 1.3, doc: true }),
    room('corridor', 'Screens 1 to Many', [5, 30, 3.6], 'n0 s0 e-8 w0', b => { for (const [w, at] of [['e', [-8]], ['w', [0]]] as [Wall, number[]][]) for (const a of at) b.wall(w, 'cine_number', a); return posters(posters(b.wall('w', 'cine_drape', [-9, 9]).wall('e', 'cine_drape', [4]), 'e', [-12, -4, -1, 9, 12]), 'w', [-12.6, -5.4, -3, 4, 12.6]).put('cine_popcorn', 0.8, 2).wall('e', 'bench', 1.6).lit(1, 5, { kind: 'bulb', intensity: 0.7 }, 4); }, { weight: 2.4 }),
    room('concessions', 'Concessions', [16, 11, 4.2], 'n-5 s5 w1', b => posters(b.wall('n', 'cine_counter', [-1.4, 2, 5.4]).put('cine_marquee', 2, -4, 0, { y: 2.5 }).put('round_table', -4.4, 2.6).put('chair', -4.4, 3.6, 2).put('chair', -4.4, 1.6).put('round_table', -1, 3).put('chair', -1, 2).put('cine_popcorn', 1, 0).put('cine_popcorn', -3, 0.6).put('cine_popcorn', 4, 1.6).wall('e', 'vending_machine', [0.6, 1.8]).put('trash_can', 7.2, 3.6), 's', [-5, 0]).lit(2, 1, warm), { doc: true, weight: 1.6 }),
    room('booth', 'Projection Booth', [5, 14, 3], 'n1 s1', b => b.wall('w', 'cine_projector', [-4, 0, 4]).wall('e', 'cine_reels', [-2.6, 1.4]).wall('e', 'cine_reels', 4).put('office_chair', 0, -2).wall('w', 'corkboard', 2).wall('e', 'electrical_panel', -0.6).light(0.6, -4, { kind: 'bulb', color: 0xff5040, intensity: 0.6 }).light(0.6, 4, { kind: 'bulb', color: 0xff5040, intensity: 0.6 }), { weight: 1.4 }),
    room('popcorn_room', 'Where the Popcorn Goes', [12, 12, 3.6], 'w0 s3', b => b.scatter('cine_popcorn_drift', 9, {}, 0.5).put('cine_popcorn', 0, 0).put('cine_popcorn', -3, 1).put('cine_popcorn', 3, 3).wall('n', 'cine_counter', -2).put('crate', 5, -5).lit(1, 2, { kind: 'bulb', intensity: 0.8 }), { weight: 1 }),
    room('gallery', 'Coming Soon', [18, 7, 4], 'w0 e0', b => posters(posters(b.put('rope_stanchion', -3, 0).put('rope_stanchion', 3, 0).put('standee', -6, -2).put('standee', 6, 2, 2).put('bench', 0, 1.9, 2), 'n', [-7.4, -5, -2.4, 0, 2.4, 5, 7.4]), 's', [-7, -4, 4, 7]).lit(2, 1, { ...warm, intensity: 0.6 }), { weight: 1.4 }),
    room('washroom', 'The Queue Was Always Here', [9, 9, 3.2], 's0 e2', b => b.wall('n', 'water_cooler', [-3, -1.6, -0.2]).wall('w', 'locker', [0, 0.6, 1.2]).part(1.4, -4.5, 1.4, -2).part(3, -4.5, 3, -2).wall('w', 'pool_bin', 3).put('drain', 0, 0).put('mannequin', 0, 2.4).put('mannequin', -0.8, 1.4).put('mannequin', -1.6, 0.4).lit(1, 2, { kind: 'bulb', color: 0xf4f4ff, intensity: 0.7, flicker: 0.4 }), { weight: 0.9 }),
    room('residence', 'Somebody Lives in Screen 9', [17, 20, 6.4], 's0 w-5', b => house(b, 's0 w-5', 4).put('bed', -5.6, -4.4, 1).put('rug', -1, -4).put('floor_lamp', -7, -6).put('round_table', 3, -4).put('armchair', 3, -2.8, 2).put('bookshelf', 7.6, -4, 3).put('stove', 7.6, -5.4, 3).put('fridge', 7.6, -6.4, 3).put('dresser', 4.6, -6.8), { weight: 1, doc: true, minDepth: 1 }),
    room('manager', 'Outpost Matinee', [11, 9, 3.4], 'n2 s-2', b => b.wall('w', 'meg_banner', 0, { y: 1.6 }).put('meg_table', 3.6, 1.4, 3).put('meg_crate', 4.6, -1).put('meg_crate', 4.6, -2.2).put('radio_set', 3.6, 1.4, 3, { y: 0.75 }).put('cine_seats', -2.4, -2.6).put('sleeping_bag', -3.4, 2.4).put('sleeping_bag', -4.6, 2.4).wall('n', 'cine_poster', -4.6).wall('e', 'cine_reels', 3).lit(1, 1, warm), { role: 'outpost', minDepth: 2 }),
    room('through_the_screen', 'Through the Screen', [17, 15, 6.4], 's0 e4', b => { return framed(b, 's0 e4').put('cine_seats', 0, 0.6, 2).put('anomaly_tear', 0, -5.4, 0, anomaly('static_tear')).put('cine_popcorn', 2, -2).put('rope_stanchion', -2.6, -3.6).put('rope_stanchion', 2.6, -3.6); }, { role: 'anomaly', minDepth: 2 }),
    room('full_house', 'Full House', [19, 28, 7], 's0 e-8', b => { house(b, 's0 e-8', 8, false); for (const [x, z] of [[-7.6, 1.4], [-5.9, 1.4], [-4.2, 2.9], [-8.1, 2.9], [5, 1.4], [7.3, 2.9], [8.4, 4.4], [-5.3, 4.4]] as const) b.put('mannequin', x, z, 2); return b.put('corpse', 0.4, 4).put('corpse', -0.6, -3, 1).put('nest', 7.6, -10).put('crate', -7.8, -9).put('cine_popcorn_drift', -4, -8); }, { role: 'deep', minDepth: 5, features: { fog: 0.2 } }),
  ],
  loot: stock(['kitchen', 'desk', 'cabinet', 'suitcase', 'crate', 'vending', 'locker', 'fridge', 'dresser', 'nest', 'medkit', 'floor', 'toolbox', 'poolbin'], {
    kitchen: [['food.candy_bar', 14], ['food.soda', 14], ['food.chips', 8], ['food.cereal', 0]], cabinet: [['junk.vhs_tape', 12], ['tool.film', 9], ['component.lens', 4]], floor: [['junk.wallet', 7], ['food.candy_bar', 8], ['junk.empty_bottle', 10]], desk: [['junk.keycard', 6], ['tool.flashlight', 5]],
  }),
  jobs: [{ id: 'reels', title: 'Changeovers', hint: 'A second projector with the next reel laced and nobody to start it. Three machines, three reels, and the reels are numbered.', prop: 'cine_changeover', count: 3, verb: 'Starting the next reel', seconds: 5, ordered: true, noise: 12, sound: 'generator', then: ['lights', 'hold'], prize: prize('cine_takings', 'takings safe', FINDS, [5, 7]), done: 'The house lights come up. Every screen shows the same thing, which is the end. The manager has left the takings out for you.', rp: 35 }],
  events: [{ id: 'feature', name: 'the feature', every: [220, 380], lasts: [18, 28], warn: { text: 'The lights go down. A card on the screen asks patrons to remain seated.', seconds: 10, sound: 'blackout' }, look: 'dark', unsafe: 'moving', sanity: 0.8, hunt: true, caught: 'A small light swings round to find your shoes. Keep still.', end: 'An interval. You may stretch your legs.' }],
  spawns: [
    { entity: 'entity.usher', weight: 4, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.smiler', weight: 1.6, minDepth: 3, max: 1, when: 'dark' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.window', weight: 1, minDepth: 3, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_290', docs: 15, hint: 'Half a ticket. Check the coat pockets at Level 31 and the bins outside the shops on Level 33.' },
  killEvent: { id: 'kill.level_290', text: 'The film burns through from the middle, white to brown to nothing. After a decent interval, applause.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.3, scarcity: 0.35,
  canonNote: 'After Level 290 of the Backrooms wiki: an unending cinema whose projectors and counters run themselves, whose films are not quite any film, and which has one contented resident. The ushers are an addition.',
  wikiUrl: page(290),
};
