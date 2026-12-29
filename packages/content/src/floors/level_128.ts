import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from './helpers.ts';

const room = roomsFor(128), OUT = { outdoor: true, cover: 'grass' as const };
/** Old field walls round the edge. Nobody knows whose fields. */
const walled = (b: RoomBuilder) => { for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; b.along(w, 'stone_wall', -L / 2 + 2, L / 2 - 2, 4); } return b; };
const above = (b: RoomBuilder, list: [number, number, number, number][]) => { for (const [x, z, y, r] of list) b.put('floating_room', x, z, r, { y }); return b; };

export const level_128: FloorDef = {
  id: 'floor.level_128', number: 128, name: 'Level 128', subtitle: 'The Great Outdoors', status: 'active',
  summary: 'Grass to the edge of sight, under a blue that has no sun in it. Stone pillars hold up nothing. Other people\'s rooms hang overhead with their lights on.',
  danger: 2, techEra: 'None. Then, overhead, all of them',
  palette: { wall: 0x7f8b5a, wall2: 0x646e48, floor: 0x9db268, ceiling: 0x101418, trim: 0x6b6a5a, accent: 0xd8c878, light: 0xe4efff, fog: 0xa9bccb, fogDensity: 0.0095, ambient: 1.15, grade: { tint: 0xf4faff, sat: 0.98, contrast: 1.04 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x5c86b4, low: 0xb8cbd9, far: 'pillars', sun: { az: 200, el: 58, color: 0xdfeaff, k: 0.62 } } },
  ambience: { hum: 0.06, hvac: 0, drip: 0, wind: 0.85, machinery: 0, water: 0, tone: 65, reverb: 0.04, footstep: 'rock', oneshots: ['flutter', 'creak', 'distant_steps', 'phone'] },
  quirks: ['no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1500, powerCost: 30,
  modules: [
    room('threshold', 'A Door in the Grass', [56, 56, 6], 'n0 s0 e10 w-8', b => above(walled(b), [[-12, -14, 24, 0]]).put('great_pillar', 17, -15).put('field_tent', -9, 11, 1).put('crate', -6, 13).put('backpack_abandoned', -6.4, 9.6).put('signpost', 3, -4), { role: 'threshold', features: OUT }),
    room('meadow', 'The Long Meadow', [90, 110, 6], 'n0 s-10 e20', b => above(walled(b), [[18, -30, 28, 1], [-26, 8, 34, 0], [10, 36, 22, 2]]).put('great_pillar', -20, -26).put('dead_tree', 14, 6).put('bench', 16, 8, 2).put('corpse', -8, 22).put('suitcase', -6.6, 23).scatter('boulder', 12), { weight: 2.2, doc: true, features: OUT }),
    room('pillar_field', 'Pillar Field', [110, 100, 6], 'n10 s0 w0 e-20', b => above(walled(b).grid('great_pillar', [-34, 0, 34], [-30, 30]), [[-16, 0, 30, 0], [20, 4, 38, 1]]).put('crate', 6.6, -26).put('crate', 6.4, -28.6).put('barrel', -28, 26).put('nest', 39.6, 33).scatter('boulder', 10), { weight: 1.8, doc: true, features: OUT }),
    room('under_the_rooms', 'Under the Rooms', [80, 80, 6], 'n0 s12 w-14', b => above(walled(b), [[-22, -20, 16, 0], [-4, -24, 21, 1], [16, -14, 14, 2], [-18, 6, 19, 3], [8, 10, 25, 0], [24, 22, 15, 1], [-8, 28, 17, 2]]).put('couch', 15, -12).put('tv', 18, -11, 1).put('chair', -20, -17).put('desk', -21, 7).put('papers', -19, 9).put('filing_cabinet', 24, 20).put('suitcase', -7, 26).put('fridge', 4, 12), { weight: 1.7, doc: true, features: OUT }),
    room('dropped_room', 'The One That Fell', [70, 64, 6], 'n0 e0 s-12', b => above(walled(b), [[-20, -14, 26, 0]]).put('ruin_wall', 8, -4).put('ruin_wall', 12, -2, 1).put('ruin_wall', 4, 0, 1).put('desk', 8, 0).put('monitor', 10, 2.6).put('filing_cabinet', 6, -2.4).put('filing_cabinet', 9.4, -2.6).put('corpse', 13.6, 4).put('locker', 6, 3).put('papers', 11, 5), { weight: 1.3, minDepth: 2, doc: true, features: OUT }),
    room('sheepfold', 'Empty Fold', [52, 60, 6], 'n0 s0 e-14', b => walled(b).row('stone_wall', -12, -8, 4, 0, 6).row('stone_wall', -14, -6, 0, 4, 5, 1).row('stone_wall', 10, -6, 0, 4, 3, 1).row('stone_wall', -12, 14, 4, 0, 6).put('hay_bale', -10, -5).put('hay_bale', -10, 11).put('stone_well', 0, 3).put('barrel', 5, -5).put('crate', 6.8, -5), { weight: 1.3, features: OUT }),
    room('cloakroom', 'A Room That Was Up There', [9, 7, 2.8], 's0 e0', b => b.deskAt('n', -2).wall('n', 'filing_cabinet', 1).wall('w', 'locker', [-1, 0]).wall('n', 'filing_cabinet', 2.4).put('office_chair', 1, 1).put('papers', 0, 1.6).lit(2, 1), { weight: 0.8 }),
    room('lodging', 'Lodging With a View', [10, 8, 2.8], 'w0 n2', b => b.bed('e', -1.5).wall('e', 'dresser', 1.6).wall('s', 'couch', -1).wall('s', 'bookshelf', 2.6).wall('n', 'fridge', -3).put('rug', 0, 0).wall('w', 'painting', 2.4).lit(2, 1), { weight: 0.8, doc: true }),
    room('outpost_bravo', 'Outpost Bravo', [64, 56, 6], 'n0 s0', b => above(walled(b), [[0, -16, 15, 0]]).put('great_pillar', -18, -10).put('field_tent', -8, 2, 1).put('field_tent', -8, 7, 1).put('field_tent', 9, 2, 3).put('field_tent', 9, 7, 3).put('meg_table', 0, 0).put('meg_crate', 3, 0).put('meg_crate', -3, -1).put('radio_station', 0, -5).put('campfire', 0, 6).put('water_tank', 14, -4), { role: 'outpost', minDepth: 2, features: OUT }),
    room('slow_fall', 'Where Things Fall Slowly', [60, 60, 6], 'w0 e0', b => above(walled(b), [[0, 0, 12, 0], [14, -14, 20, 1]]).put('chair', 0, 2, 0, { y: 3.4 }).put('suitcase', -2, 1, 0, { y: 2.1 }).put('anomaly_orb', 0, 0, 0, anomaly('orb')).put('corpse', 5, 5), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('no_nearer', 'No Nearer', [100, 130, 6], 'n0 s0', b => above(walled(b), [[-24, 30, 30, 0], [22, -34, 20, 1]]).put('great_pillar', 0, -34).put('great_pillar', -30, 10).put('great_pillar', 32, 34).put('corpse', 3, 20).put('corpse', -4, 44).put('nest', 6.6, -30).put('crate', -6.6, -32).scatter('boulder', 8), { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.3 } }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'locker', 'barrel', 'suitcase', 'dresser', 'fridge', 'nest', 'medkit', 'kitchen'], {
    crate: [['component.wood', 9, 0, 1, 3], ['tool.rope', 7], ['food.mre', 5]], suitcase: [['tool.film', 7], ['tool.camera', 3]], desk: [['research.document_page', 14, 0, 1, 2]], locker: [['component.cloth', 11, 0, 1, 3]],
  }),
  spawns: [
    { entity: 'entity.clump', weight: 2, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 2, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 2, minDepth: 2, max: 3, when: 'always' },
    { entity: 'entity.observer', weight: 1, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.hound', weight: 1.4, minDepth: 4, max: 2, when: 'late' },
  ],
  unlock: { key: 'item.key.level_128', docs: 10, hint: 'A window on Level 4 opens onto grass, a long way down. The latch comes off in your hand.' },
  killEvent: { id: 'kill.level_128', text: 'Overhead, one after another, the hanging rooms switch their lights off.' },
  radio: 'clear', megCache: 0.35, outpost: 0.5, scarcity: 0.3,
  canonNote: 'A flat plain of tall grass under a constant sunless blue, with stone pillars a long way apart and rooms from other levels hanging in the air, where falling things slow down before they land. THRESHOLD brings the pillars closer together and adds the field walls and the room that came down.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-128',
};
