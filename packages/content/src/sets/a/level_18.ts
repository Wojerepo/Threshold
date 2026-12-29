import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(18);
/** The mural goes all the way round, stopping at each doorway named in `doors`. */
const mural = (b: RoomBuilder, doors: string) => {
  const D = 0.72, FACE = { n: 0, w: 1, s: 2, e: 3 } as const;
  for (const w of ['n', 'e', 's', 'w'] as const) {
    const flat = w === 'n' || w === 's', L = (flat ? b.w : b.d) / 2, cuts = doors.split(' ').filter(s => s[0] === w).map(s => Number(s.slice(1))).sort((p, q) => p - q);
    let from = -L;
    for (const to of [...cuts.map(at => at - D), L]) { // every stretch of wall is filled; panels lap a little, one behind the other
      const n = Math.ceil(to - from - 0.02), step = n > 1 ? (to - from - 1) / (n - 1) : 0;
      if (to - from >= 1) for (let i = 0; i < n; i++) { const a = from + 0.5 + i * step, off = 0.024 + (i % 2) * 0.02; b.put('mural_panel', flat ? a : (w === 'e' ? 1 : -1) * (b.w / 2 - off), flat ? (w === 's' ? 1 : -1) * (b.d / 2 - off) : a, FACE[w]); }
      from = to + 2 * D;
    }
  }
  return b;
};
const soft = { kind: 'panel', color: 0xfff1dc } as const;
export const level_18: FloorDef = {
  id: 'floor.level_18', number: 18, name: 'Level 18', subtitle: 'Memories', status: 'active',
  summary: 'A nursery, probably yours. The pegs are at the height you remember and the light comes from an afternoon. Nothing here will chase you. Several people have stayed.',
  danger: 1, techEra: 'Whenever you were four',
  palette: { wall: 0xbcdcd8, wall2: 0xf2cfa8, floor: 0xc99a5c, ceiling: 0xf6f2ea, trim: 0xd98a4a, accent: 0xe0a62a, light: 0xfff4e0, fog: 0xf0e2cc, fogDensity: 0.028, ambient: 0.66, pristine: true, grade: { tint: 0xfffaf2, sat: 1.12, contrast: 0.95 }, wallTex: 'siding', floorTex: 'wood', ceilTex: 'droptile', sky: { top: 0x7fb4d8, low: 0xf6dfae, far: 'plain', sun: { az: 215, el: 28, color: 0xffd9a0, k: 0.9 } } },
  ambience: { hum: 0.25, hvac: 0.15, drip: 0, wind: 0.1, machinery: 0, water: 0, tone: 98, reverb: 0.35, footstep: 'carpet', oneshots: ['whisper', 'creak', 'tv', 'distant_steps'] },
  quirks: ['sanity_drain', 'hallucinations'], rooms: { min: 18, max: 25 }, runSeconds: 1200, powerCost: 26,
  modules: [
    room('threshold', 'Cloakroom', [10, 9, 2.9], 'n0 s0 e2', b => mural(b, 'n0 s0 e2').wall('w', 'cubby_shelf', [-2.8, -0.9, 1]).wall('e', 'cubby_shelf', -2.4).put('bench', 0, 1.8, 1).wall('n', 'corkboard', -3).wall('s', 'painting', 3).put('rug', 2.6, -2).put('plant', 4.4, 3.8).lit(2, 2, soft), { role: 'threshold' }),
    room('playroom', 'Playroom', [15, 13, 3], 'n-4 s4 w0', b => mural(b, 'n-4 s4 w0').put('nursery_slide', 4.6, -3.4).put('tiny_table', -2.4, -2.6).put('tiny_table', -0.4, 2.6).put('plush_dino', 6, 3.6, 3).wall('n', 'cubby_shelf', [0, 1.9]).put('rug', 4.6, 1.2).put('balloons', -6.6, -5.4).wall('e', 'bookshelf', [0.6, 1.8]).wall('s', 'corkboard', -3).lit(3, 2, soft), { weight: 2, doc: true }),
    room('nap_room', 'Nap Room', [13, 10, 2.9], 'e0 s-3', b => mural(b, 'e0 s-3').grid('sleeping_bag', [-4.6, -2.8, -1, 0.8], [-3.4]).grid('sleeping_bag', [-4.6, 0.8, 2.6], [1.6], 2).put('plush_dino', 5.4, -3.8, 3).wall('w', 'curtain', [-1, 1]).wall('n', 'painting', 4).put('floor_lamp', 5.8, 3.8).put('tv', 3, -4.2).light(0, 0, { ...soft, intensity: 0.45, color: 0xffc890 }), { weight: 1.4, doc: true }),
    room('corridor', 'Corridor of Pictures', [3.4, 18, 2.9], 'n0 s0 e5 w-5', b => mural(b, 'n0 s0 e5 w-5').wall('e', 'painting', [-7, -5.4, -3.8, -2.2]).wall('w', 'painting', [-2, -0.4, 1.2, 2.8]).wall('w', 'cubby_shelf', 7).wall('e', 'corkboard', 0.6).put('trash_can', 1.3, 8).lit(1, 4, soft, 4), { weight: 1.8 }),
    room('kitchenette', 'Snack Kitchen', [9, 8, 2.9], 'w0 s2', b => b.wall('n', 'kitchen_counter', [-2.4, -0.75]).wall('n', 'fridge', 0.6).wall('n', 'stove', 1.5).put('tiny_table', -1.4, 1.4).put('tiny_table', 2.6, -0.6).wall('e', 'water_cooler', 2).wall('s', 'corkboard', -2).put('trash_can', 4, -3.4).lit(2, 1, soft), { weight: 1.2 }),
    room('story_corner', 'Story Corner', [11, 10, 2.9], 'n2 e-2', b => b.put('rug', -1.6, 0.6).put('rug', 0.9, 0.6).put('armchair', -0.4, -2, 0).put('plush_dino', 2, -2.6).along('w', 'bookshelf', -3.6, 3.6, 1.2).wall('s', 'bookshelf', [-3, -1.8, 2]).put('floor_lamp', -1.6, -2.4).put('chair', -2, 2.4, 2).lit(2, 1, soft), { weight: 1.3, doc: true }),
    room('classroom', 'Letters and Numbers', [13, 11, 3], 's0 w3', b => mural(b, 's0 w3').wall('n', 'chalkboard', 0).grid('tiny_table', [-3.4, 0, 3.4], [-0.6, 2.4]).put('desk', -4, -4).put('piano', 4.8, -4.4).wall('e', 'cubby_shelf', [0, 2]).wall('s', 'corkboard', [-4, 4]).lit(2, 2, soft), { weight: 1.4 }),
    room('playground', 'Playground', [24, 20, 4], 'n0 s-6 e4', b => mural(b, 'n0 s-6 e4').put('nursery_slide', -4, -2, 1).put('nursery_slide', 5, 3).grid('hedge', [-9, -6.8, 6.8, 9], [-8.6]).put('dead_tree', 7.4, -4).put('bench', 7.4, -1.6).put('plush_dino', -8, 5, 1).put('tiny_table', 0, 4.4).put('balloons', 1.6, 5.6).wall('w', 'fence', [-2, 0.6]).scatter('wheat', 4), { weight: 1.3, doc: true, features: { outdoor: true } }),
    room('bedroom', 'Your Bedroom', [8, 7, 2.7], 's0 e1', b => b.bed('n', -1.6).put('plush_dino', 2.6, -2.4, 3).wall('w', 'wardrobe', 1.6).put('rug', 0.4, 0.8).wall('e', 'bookshelf', -0.8).put('tv', 3.2, 2.9, 2).wall('n', 'painting', 1).put('loft_horse', -2, 1.4, 1).light(0, 0, { ...soft, intensity: 0.6, color: 0xffcc94 }), { weight: 1.2, minDepth: 1 }),
    room('children', 'Where the Children Live', [15, 12, 3], 'n-4 e3', b => mural(b, 'n-4 e3').camp(-4.4, -1, 0, false).camp(-2.4, -1, 0, false).camp(3.4, -3.4, 0, false).put('tiny_table', 0.4, 2).put('meg_crate', 6, -4.6).put('meg_table', -5, 4.4).wall('w', 'meg_banner', 1).wall('s', 'cubby_shelf', [0, 1.9]).put('balloons', 6.4, 4.8).lit(2, 2, soft), { role: 'outpost', minDepth: 2 }),
    room('lost_door', 'The Door on the Rug', [9, 9, 2.9], 'n0 w0', b => b.put('door_nowhere', 0, 0.6, 0, anomaly('door_nowhere')).put('rug', 0, 0.6).put('plush_dino', 2.6, 2.2, 2).put('chair', -2.4, -2.8).wall('e', 'cubby_shelf', -1).light(0, 1, { ...soft, intensity: 0.7 }), { role: 'anomaly', minDepth: 2 }),
    room('home_time', 'Home Time', [16, 14, 3], 'n-5 s5', b => mural(b, 'n-5 s5').wall('e', 'anomaly_clock', 0, anomaly('wrong_clock')).along('w', 'cubby_shelf', -5.6, 5.6, 1.9).row('chair', -2.4, -1, 0.8, 0, 7, 2).put('suitcase', 0, 2.4).put('plush_dino', 6.4, -5.6, 3).lit(2, 2, { ...soft, intensity: 0.5 }), { role: 'anomaly', minDepth: 3, weight: 0.8 }),
    room('void_nursery', 'If You Have No Such Memory', [22, 20, 4], 'n0 w-6', b => mural(b, 'n0 w-6').put('tiny_table', 0, 0).put('plush_dino', 1.8, 1.4, 3).put('corpse', -4, 3).put('corpse', 5, -5, 1).put('cubby_shelf', -6, -7).put('nursery_slide', 7, 5, 2).scatter('chair', 7).light(0, 0, { ...soft, intensity: 0.8, range: 9 }), { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.45 } }),
  ],
  loot: stock(['desk', 'cabinet', 'locker', 'suitcase', 'kitchen', 'fridge', 'dresser', 'medkit', 'crate'], {
    locker: [['junk.toy', 12], ['pack.backpack_school', 7], ['food.sandwich', 8], ['food.apple', 7], ['component.cloth', 10, 0, 1, 2]], suitcase: [['junk.toy', 12], ['food.trail_mix', 6], ['water.clean_bottle', 9, 0, 1, 2], ['water.juice', 7]], kitchen: [['food.cereal', 9], ['food.peanut_butter', 6]], fridge: [['food.milk', 10], ['water.juice', 9]], floor: [['junk.toy', 10], ['tool.chalk', 9, 0, 1, 2], ['food.candy_bar', 6]], cabinet: [['junk.toy', 6], ['junk.snow_globe', 3]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.duller', weight: 3.5, minDepth: 2, max: 3, when: 'lowSanity' }, { entity: 'entity.window', weight: 1.4, minDepth: 3, max: 1, when: 'always' },
  ],
  unlock: { key: 'item.key.level_18', docs: 9, hint: 'A wooden peg tag with your name on it. One turned up in a bunk on the ship, Level 17, and one in a locker at the school, Level 52.' },
  killEvent: { id: 'kill.level_18', text: 'Somebody\'s mother is at the door. She says she has come for the last one.' },
  radio: 'clear', megCache: 0.25, outpost: 0.4, scarcity: 0.2,
  canonNote: 'Takes the form of something from your early childhood, most often a day nursery. Nothing attacks, but voices go over old regrets and comfortable people stop leaving. A sentient plush dinosaur guides visitors, and a small community lives there and dislikes it. Here the dinosaur does not walk. It is simply in more rooms than it should be.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-18',
};
