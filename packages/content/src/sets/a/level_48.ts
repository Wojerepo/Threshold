import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(48), INLAND = { outdoor: true, cover: 'steppe' as const };
/** 90 m of beach: the sea takes the last 22 m to the south and everything beyond. */
const sea = (d: number) => ({ outdoor: true, cover: 'dune' as const, water: { depth: 0.9, rect: { x: 0, z: d / 2 - 11, w: 90, d: 22 } } });
const palms = (b: RoomBuilder, n: number, z0: number, z1: number) => { for (let i = 0; i < n; i++) { const x = -34 + ((i * 31.7) % 68); if (Math.abs(x) > 3) b.put('palm', x, z0 + ((i * 7.3) % (z1 - z0)), i); } return b; };
const beach = (b: RoomBuilder) => { b.wall('s', 'sea_beyond', 0, { y: 0.9 }); b.along('n', 'dune', -36, 36, 13); return palms(b, 11, -b.d / 2 + 9, -b.d / 2 + 17); };
const grove = (b: RoomBuilder) => { for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; b.along(w, 'berm', -L / 2 + 6, L / 2 - 6, 15); } return b; };
const warm = { kind: 'bulb', color: 0xffc88a } as const;

export const level_48: FloorDef = {
  id: 'floor.level_48', number: 48, name: 'Level 48', subtitle: 'The Sunset Beach', status: 'active',
  summary: 'The sun has been going down since before anyone arrived. Warm sand, a warm sea, and very good houses with nobody\'s name on the letterbox. Rest here. Do not lie completely still.',
  danger: 1, techEra: 'Holiday, any year',
  palette: { wall: 0xd8ae7a, wall2: 0xb48a5c, floor: 0xffe6c0, ceiling: 0x101418, trim: 0x9a7044, accent: 0x6a4658, light: 0xffc890, fog: 0xb87a86, fogDensity: 0.0062, ambient: 1.6, grade: { tint: 0xffeedd, sat: 1.12, contrast: 1.05 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'sky', sky: { top: 0x5a5a94, low: 0xf2a868, far: 'plain', sun: { az: 186, el: 17, color: 0xffb468, k: 2.4 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.35, machinery: 0, water: 0.9, tone: 73, reverb: 0.03, footstep: 'snow', oneshots: ['splash', 'flutter', 'distant_steps'] },
  quirks: ['no_live_shift', 'contaminated_water'], rooms: { min: 9, max: 12 }, runSeconds: 1500, powerCost: 30,
  modules: [
    room('threshold', 'High Water Mark', [90, 64, 6], 'n0 e-14 w-14', b => beach(b).put('parasol', -6, 4).put('parasol', 7, 5).put('lounge_chair', -3.8, 4, 2).put('lounge_chair', 9.4, 5, 2).put('rowing_boat', 13, 6, 1).put('float_ring', -9, 7).put('crate', 4, -4).put('signpost', 3, -14), { role: 'threshold', features: sea(64) }),
    room('long_beach', 'The Long Beach', [90, 80, 6], 'n-10 e-10 w-10', b => beach(b).put('parasol', 2, 10).put('parasol', -13, 12).put('parasol', 18, 9).put('lounge_chair', 4.2, 10, 2).put('lounge_chair', -10.6, 12, 2).put('rowing_boat', -20, 13, 1).put('rowing_boat', 12, 14).put('buoy', -6, 27).put('buoy', 14, 33).put('campfire', -4, 0).put('suitcase', 2.6, 8).put('corpse', 20, 11.4), { weight: 2.2, doc: true, features: sea(80) }),
    room('beach_houses', 'Shore Drive', [90, 84, 6], 'n0 e-6 w-6', b => { beach(b); for (const x of [-26, -13, 13, 26]) b.put('beach_house', x, -12); return b.put('fence', -7, -9).put('mailbox', -7.4, -7).put('mailbox', 7.6, -7).put('mailbox', 20, -7).put('parasol', -10, 9).put('parasol', 11, 11).put('lounge_chair', -7.6, 9, 2).put('car', 4.4, -20, 0).put('rowing_boat', 1, 14).put('bench', 0, 4, 0); }, { weight: 1.7, doc: true, features: sea(84) }),
    room('fishing_pier', 'Fishing Pier', [90, 76, 6], 'n10 e-10 w-10', b => { beach(b); for (let i = 0; i < 3; i++) b.put('pier_tile_block', 0, 18 + i * 6.05); return b.put('bench', 0, 32, 0, { y: 1.43 }).put('barrel', -0.8, 24, 0, { y: 1.43 }).put('crate', 0.6, 28.6, 0, { y: 1.43 }).put('rowing_boat', -6, 12, 1).put('rowing_boat', 6.4, 11).put('shelf', 9, 2, 2).put('field_tent', 13, 0, 3).put('buoy', 9, 30); }, { weight: 1.4, minDepth: 1, doc: true, features: sea(76) }),
    room('palm_grove', 'The Grove', [70, 66, 6], 'n0 s0 e8', b => { grove(b); for (let i = 0; i < 12; i++) { const a = i * 2.39996, r = 6 + 6.4 * Math.sqrt(i); if (Math.abs(Math.cos(a) * r) > 2.6) b.put('palm', Math.cos(a) * r, Math.sin(a) * r, i); } return b.scatter('hedge', 6, {}, 1.4).scatter('rock', 8).put('corpse', 3, 6).put('nest', -9, -9).put('backpack_abandoned', 3.9, 7); }, { weight: 1.6, features: INLAND }),
    room('fruit_farm', 'Fruit Farm', [72, 60, 6], 'n0 s0 w0', b => { grove(b); for (const x of [-16, -11, -6, 6, 11, 16]) for (const z of [-14, -9, -4]) b.put('hedge', x, z); return b.put('caravan', 13, 9, 1).put('water_tank', 9, 13).put('plough', -8, 7).put('crate', -12, 6).put('crate', -13.1, 6).put('crate', -12.5, 6, 1, { y: 0.9 }).put('barrel', 8, 6).put('scarecrow', 0, -10).put('stone_well', -6, 14); }, { weight: 1.3, features: INLAND }),
    room('living_room', 'Somebody\'s Good Room', [13, 11, 3.2], 's0 e-2', b => b.lounge(-3, -2.6).put('armchair', -0.4, -1.4, 3).dining(3.4, 2.2).wall('n', 'bookshelf', [1, 2.2]).wall('n', 'painting', 4.4).wall('w', 'plant', 3.6).wall('w', 'curtain', 1).put('floor_lamp', -5.4, -4.6).put('rug', 3.4, 2.2).lit(2, 2, warm), { weight: 1.3 }),
    room('guest_room', 'Guest Room', [9, 8, 3], 'w0 n1', b => b.bed('e', -1).wall('s', 'wardrobe', -2).wall('s', 'dresser', 0.6).put('rug', 0.4, 0).put('suitcase', -1.6, 2).wall('e', 'painting', 2.4).put('parasol', -3.2, -2.6).put('armchair', 3.4, 3.2, 3).lit(1, 1, warm), { weight: 1.1 }),
    room('hotel_bar', 'Hotel Bar', [14, 11, 3.4], 'n0 w2', b => b.put('reception_desk', 2, -2).put('reception_desk', 5.05, -2).wall('e', 'fridge', -4.4).wall('n', 'shelf', [2.4, 3.8]).dining(-3, 2.6, 0, 'round_table').dining(1, 2.8, 0, 'round_table').put('piano', -5.6, -3.4, 1).wall('s', 'neon_sign', 3).put('plant', 6.4, 4.8).wall('w', 'departures_board', -1).lit(3, 1, warm), { weight: 1.2 }),
    room('beach_camp', 'Rest Camp', [90, 60, 6], 'n0 e-14', b => beach(b).put('field_tent', -9, -4, 1).put('field_tent', -9, 2, 1).put('meg_crate', 6, -5).put('meg_crate', 6, -3.8).put('meg_table', 8, 0).put('campfire', 0, 1).put('sleeping_bag', 2, 2.4, 1).put('parasol', 9, 5).put('water_tank', 12, -4), { role: 'outpost', minDepth: 1, features: sea(60) }),
    room('orb_beach', 'The Second Sun', [90, 70, 6], 'n0 w-12', b => beach(b).put('anomaly_orb', 0, 8, 0, anomaly('orb')).row('lounge_chair', -4, 3, 1.6, 0, 6, 2).put('parasol', -8, 5).put('float_ring', 5, 9), { role: 'anomaly', minDepth: 2, features: sea(70) }),
    room('stairs_beach', 'Lifeguard Stairs', [90, 66, 6], 'n10 e-12', b => beach(b).put('stairs_nowhere', 0, 6, 0, anomaly('stairs_nowhere')).put('float_ring', 2, 9).put('pool_bin', -2.6, 5).put('parasol', 7, 6), { role: 'anomaly', minDepth: 3, weight: 0.7, features: sea(66) }),
    room('shadow_shore', 'Where They Lay Down', [90, 90, 6], 'n-10 w-16', b => { beach(b); for (const [x, z] of [[-8, 14], [-4.6, 15], [-1, 13.6], [3, 15.2], [6.4, 14], [11, 15]] as const) b.put('corpse', x, z); return b.put('parasol', -6, 9).put('parasol', 4, 10).row('lounge_chair', -9, 5, 2.4, 0, 8, 2).put('beach_house', 18, -14).put('nest', 14, 3).put('suitcase', 0, 8); }, { role: 'deep', minDepth: 5, doc: true, features: { ...sea(90), fog: 0.3 } }),
  ],
  loot: stock(['crate', 'suitcase', 'poolbin', 'mailbox', 'car', 'kitchen', 'dresser', 'cabinet', 'desk', 'fridge', 'barrel', 'nest', 'medkit'], {
    crate: [['food.raw_fish', 9], ['water.clean_bottle', 11, 0, 1, 2], ['food.anomalous_fruit', 2, 2], ['component.seeds', 5]], fridge: [['water.juice', 14, 0, 1, 2], ['water.minibar', 8]], suitcase: [['tool.camera', 3], ['tool.film', 7], ['junk.gold_watch', 3], ['component.cloth', 12, 0, 1, 2]], kitchen: [['food.apple', 8], ['food.bread', 6]], dresser: [['junk.jewelry', 3, 1]], desk: [['water.minibar', 6], ['junk.hotel_silver', 6]], nest: [['food.anomalous_fruit', 5]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 5, minDepth: 1, max: 4, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 1.6, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.stalker', weight: 2, minDepth: 3, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_48', docs: 8, hint: 'A house key on a cork float. It has been found in glove boxes on Level 11, and in the oases on Level 46 by people who had stopped believing in water.' },
  killEvent: { id: 'kill.level_48', text: 'The sun sets.' },
  radio: 'clear', megCache: 0.35, outpost: 0.5, scarcity: 0.15,
  canonNote: 'An endless warm beach held at sunset, with a mild sea, tropical woodland behind, and handsome empty houses and hotels. It is rated habitable, its brightly coloured animals are gentle, and farmers live inland. One unconfirmed story says a shadow takes people who play dead on the sand, which is the Stalker\'s part here. The animals are not shown: the neutral holidaymakers are THRESHOLD\'s.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-48',
};
