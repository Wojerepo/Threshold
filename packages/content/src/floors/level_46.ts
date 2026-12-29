import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, wiki, type RoomBuilder } from './helpers.ts';

const room = roomsFor(46), OUT = { outdoor: true, cover: 'dune' as const };
/** High sand all round, so that the only way on is a door. */
const dunes = (b: RoomBuilder) => { for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; b.along(w, 'dune', -L / 2 + 7, L / 2 - 7, 6.5); } return b; };

export const level_46: FloorDef = {
  id: 'floor.level_46', number: 46, name: 'Level 46', subtitle: 'The Empty Quarter', status: 'active',
  summary: 'Golden dunes, a hard sun and five oases that may or may not be where you left them. The heat is the first danger. The ruins are the second.',
  danger: 3, techEra: 'Dressed stone',
  palette: { wall: 0xd0a868, wall2: 0xb08a50, floor: 0xd2ab6c, ceiling: 0x101418, trim: 0x9a7c4c, accent: 0x3f8f8a, light: 0xfff0d0, fog: 0xe0c090, fogDensity: 0.0085, ambient: 0.85, grade: { tint: 0xfff4e0, sat: 1.04, contrast: 1.08 }, wallTex: 'field', floorTex: 'snow', ceilTex: 'sky', sky: { top: 0x3f7cc0, low: 0xe6d0a6, far: 'dunes', sun: { az: 232, el: 41, color: 0xffe2b0, k: 1.7 } } },
  ambience: { hum: 0, hvac: 0, drip: 0, wind: 0.75, machinery: 0, water: 0.05, tone: 55, reverb: 0.02, footstep: 'snow', oneshots: ['whisper', 'distant_steps', 'moan'] },
  quirks: ['heat', 'contaminated_water', 'no_live_shift'], rooms: { min: 9, max: 12 }, runSeconds: 1400, powerCost: 32,
  modules: [
    room('threshold', 'Sandstone Gateway', [54, 54, 6], 'n0 s0 e-8', b => dunes(b).put('ruin_column', -4, -6).put('ruin_column', 4, -6).put('ruin_column', -4, 2).put('ruin_column', 4, 2).put('ruin_wall', -11, -4, 1).put('crate', 8, 6).put('backpack_abandoned', 7, 8).put('barrel', -8, 7), { role: 'threshold', features: OUT }),
    room('dune_sea', 'Dune Sea', [100, 110, 6], 'n0 s14 w-10', b => dunes(b).put('dune', -18, -20).put('dune', 14, -26, 1).put('dune', 20, 6).put('dune', -14, 14, 1).put('dune', 4, 32).put('corpse', 1, -8).put('suitcase', 3, -7).put('car', -28, 34, 1).put('dead_tree', 0, 2).put('barrel', -31, 30), { weight: 2.3, doc: true, features: OUT }),
    room('oasis', 'Life\'s Spring', [76, 70, 6], 'n-10 s8 e0', b => { dunes(b); for (const [x, z] of [[-8, -8], [-10, -2], [-9, 5], [-2, 8], [6, 9], [11, 5], [12, -3], [7, -9], [0, -10], [-13, -8], [14, 9]] as const) b.put('palm', x, z); return b.put('field_tent', -17, 8, 1).put('campfire', -13, 9).put('crate', -18, 12).put('stone_well', 18, -8).put('mattress', -16, 4); }, { weight: 1.5, doc: true, features: { ...OUT, water: { depth: 0.7, rect: { x: 1, z: 0, w: 14, d: 11 } } } }),
    room('temple_court', 'Court of Scrolls', [70, 84, 6], 'n0 s0 w12', b => { dunes(b); for (const x of [-7, 7]) for (const z of [-26, -19, -12, -5, 2, 9]) b.put('ruin_column', x, z); return b.put('ruin_wall', -13, -26, 1).put('ruin_wall', -13, -21, 1).put('ruin_wall', 13, -26, 1).put('ruin_wall', 13, -12, 1).put('ruin_wall', -13, -4, 1).put('filing_cabinet', -11, -16, 1).put('filing_cabinet', 11, -20, 3).put('papers', 0, -14).put('crate', 9.6, 5).put('corpse', -3, 16); }, { weight: 1.5, minDepth: 1, doc: true, features: OUT }),
    room('buried_street', 'Buried Street', [60, 80, 6], 'n0 s0 e10', b => dunes(b).row('ruin_wall', -9, -24, 0, 6, 7, 1).row('ruin_wall', 9, -22, 0, 6, 7, 1).put('dune', 0, -14, 1).put('stone_well', 2, 6).put('crate', -7, 2).put('dresser', 7, -6, 3).put('barrel', 6.6, 12).put('nest', -6.4, 18), { weight: 1.4, minDepth: 2, features: OUT }),
    room('inner_temple', 'The Cool Hall', [14, 20, 4], 's0 n0', b => b.grid('pillar', [-4, 4], [-6, 0, 6]).wall('w', 'filing_cabinet', [-4, 4]).wall('e', 'filing_cabinet', [-4, 4]).wall('w', 'crate', 0).put('papers', 0, -3).put('papers', 1, 3).wall('e', 'bookshelf', 0).light(0, -5, { kind: 'bulb', color: 0xffc070 }).light(0, 5, { kind: 'bulb', color: 0xffc070 }), { weight: 1.1, doc: true }),
    room('store_vault', 'Grain Vault', [10, 9, 3], 'e0 w2', b => b.wall('n', 'barrel', [-3, -2, -1]).wall('n', 'crate', [1, 2.6]).wall('s', 'crate', [-2, 0]).wall('s', 'shelf', 3).put('corpse', 1, 0).lit(1, 1, { kind: 'bulb', color: 0xffc070 }), { weight: 0.8 }),
    room('caravan_camp', 'Caravan Camp', [58, 56, 6], 'n0 s0', b => dunes(b).put('field_tent', -9, -4, 1).put('field_tent', -9, 4, 1).put('field_tent', 9, -4, 3).put('meg_crate', 6, 3).put('meg_crate', -6, 0).put('meg_table', 7, 7).put('campfire', 0, 1).put('water_tank', 11, 5).put('palm', -13, -9).put('palm', 13, -10), { role: 'outpost', minDepth: 2, features: OUT }),
    room('mirage', 'Desert\'s Mirage', [66, 66, 6], 'w0 e0', b => dunes(b).put('door_nowhere', 0, 0, 0, anomaly('orb')).put('palm', -6, -6).put('palm', 7, 5).put('couch', 3, -5).put('tv', 3, -2, 2).put('corpse', -4, 6), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('sandstorm', 'Inside the Storm', [90, 110, 6], 'n0 s0', b => dunes(b).put('dune', -16, -20, 1).put('dune', 18, -4).put('dune', -10, 24).put('ruin_wall', 4, -28).put('ruin_wall', 0, 10, 1).put('corpse', 2, -10).put('corpse', -5, 0).put('corpse', 6, 30).put('nest', 1, -26).put('crate', 5, -26), { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.75 } }),
  ],
  loot: stock(['crate', 'cabinet', 'barrel', 'suitcase', 'dresser', 'car', 'nest', 'medkit', 'locker'], {
    crate: [['key.level_37', 1.2, 1], ['water.clean_bottle', 11, 0, 1, 2], ['component.cloth', 10, 0, 1, 3], ['tool.rope', 6]], barrel: [['water.dirty_bottle', 12, 0, 1, 2]], cabinet: [['key.level_37', 3], ['research.document_page', 20, 0, 1, 3], ['junk.gold_watch', 4], ['tech.fire_salt', 3, 2]], suitcase: [['junk.gold_watch', 4], ['medical.bandage', 6]],
  }),
  spawns: [
    { entity: 'entity.faceling_hostile', weight: 2, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.hound', weight: 2.4, minDepth: 2, max: 3, when: 'always' },
    { entity: 'entity.false_puddle', weight: 1.4, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_46', docs: 11, hint: 'Sand gets into Level 11 from somewhere. Look in the cars, and for a stone with the days scratched on it.' },
  killEvent: { id: 'kill.level_46', text: 'The dunes begin to move. All of them, slowly, toward the middle.' },
  radio: 'distorted', megCache: 0.25, outpost: 0.35, scarcity: 0.4,
  canonNote: 'A vast desert of golden dunes with lethal heat, scattered oases of bad water and ruins that hold ways out, where the usual creatures are made of sand. THRESHOLD keeps it at midday and adds the buried street and the vault.',
  wikiUrl: wiki(46),
};
