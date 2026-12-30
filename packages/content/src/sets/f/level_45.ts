import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(45), OUT = { outdoor: true };
const over = (b: RoomBuilder) => b.put('void_sheet', 0, 0).put('void_towers', 0, 0);
/** A roof: decking to the edge and a parapet round it, with rail to close up to the way across. Sides are multiples of four. */
const roof = (b: RoomBuilder) => {
  over(b); for (let x = -b.w / 2 + 2; x < b.w / 2; x += 4) for (let z = -b.d / 2 + 2; z < b.d / 2; z += 4) b.put('roof_deck', x, z);
  for (const w of ['n', 's'] as const) b.along(w, 'roof_parapet', -b.w / 2 + 2, b.w / 2 - 2, 4); for (const w of ['e', 'w'] as const) b.along(w, 'roof_parapet', -b.d / 2 + 2.6, b.d / 2 - 2.6, 4);
  for (const [x, z] of [[-b.w / 4, -b.d / 4], [b.w / 4, b.d / 4], [b.w / 4, -b.d / 4], [-b.w / 4, b.d / 4]] as const) b.light(x, z, { kind: 'street', y: 6, intensity: 0.8 }); return b;
};
/** A fire escape. It is the only sensible way between buildings and it does not go down. */
const escape = (b: RoomBuilder) => { over(b); for (let z = -b.d / 2 + 2.5; z < b.d / 2; z += 5) b.put('escape_grate', 0, z); for (let z = -b.d / 2 + 6; z < b.d / 2; z += 14) b.light(0, z, { kind: 'street', y: 5.6, intensity: 0.8 }); return b; };
/** A desk of the house pattern, chair included, both of them solid foam. */
const post = (b: RoomBuilder, x: number, z: number, rot = 0) => { const o = [[0, 0.85], [0.85, 0], [0, -0.85], [-0.85, 0]][rot]!; return b.put('styro_desk', x, z, rot).put('styro_chair', x + o[0]!, z + o[1]!, rot + 2); };

export const level_45: FloorDef = {
  id: 'floor.level_45', number: 45, name: 'Level 45', subtitle: 'Abyss Inc.', status: 'active',
  summary: 'Thirty-three office towers hanging in the dark with nothing under them. The offices are complete in every detail and carved from packing foam. Use the fire escapes. Do not use the lifts, which are drawings.',
  danger: 1, techEra: 'Head office, 1930s, refitted in foam',
  palette: { wall: 0x2f5a62, wall2: 0x23444c, floor: 0x3a3640, ceiling: 0x8a8678, trim: 0xb08c4a, accent: 0xffe04a, light: 0xffecc8, fog: 0x04060c, fogDensity: 0.0042, ambient: 0.5, pristine: true, grade: { tint: 0xf4f6ff, sat: 1.06, contrast: 1.14 }, wallTex: 'field', floorTex: 'tile', ceilTex: 'plaster', sky: { top: 0x000001, low: 0x020308, far: 'plain' } },
  ambience: { hum: 0.3, hvac: 0.35, drip: 0, wind: 0.5, machinery: 0, water: 0, tone: 98, reverb: 0.35, footstep: 'tile', oneshots: ['flutter', 'elevator', 'creak', 'phone'] },
  quirks: ['no_live_shift'], rooms: { min: 14, max: 19 }, runSeconds: 1320, powerCost: 26,
  modules: [
    room('threshold', 'Ground Floor, for Want of a Ground', [16, 14, 4], 'n0 s0 e0', b => post(b.wall('n', 'night_window', [-5, 5]).wall('w', 'night_window', [-3, 1]), -4.4, 1.4).put('styro_plant', 6.6, -5.6).put('styro_plant', -7.2, 6).put('styro_cooler', 7.6, 3, 3).put('reception_desk', 4, 2.6, 2).lit(2, 2), { role: 'threshold' }),
    room('open_plan', 'Open Plan', [24, 18, 3.4], 'n0 s0 w0', b => { for (const x of [-8.6, -5.4, 5.4, 8.6]) for (const z of [-5, 0.6, 5.4]) if (!(x < 0 && z === 0.6)) post(b, x, z, 0); return b.wall('e', 'night_window', [-6, -2, 2, 6]).put('styro_cooler', -11.6, -7, 1).put('styro_plant', 2.6, -8.2).wall('n', 'styro_cabinet', [-10, -9, 4.6]).lit(3, 2); }, { doc: true, weight: 1.8 }),
    room('rooftop', 'The Roof', [24, 28, 6], 'n0 s0 e4', b => roof(b).put('roof_plant', -6, -6).put('roof_plant', 7, 8, 1).put('roof_tank', 7, -8).put('crate', -8, 5).put('lounge_chair', -5, 9, 1).put('styro_plant', -4, 11), { doc: true, weight: 1.7, features: OUT }),
    room('fire_escape', 'Fire Escape', [2.6, 30, 6], 'n0 s0', b => escape(b), { weight: 2, features: OUT }),
    room('long_escape', 'Fire Escape to Another Building', [2.6, 50, 6], 'n0 s0', b => escape(b).put('backpack_abandoned', 0.8, 4), { doc: true, weight: 1.3, minDepth: 1, features: OUT }),
    room('board_room', 'Board Room', [14, 9, 3.4], 's0 w0', b => { for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) b.put('styro_desk', x, -0.4, 0).put('styro_chair', x, 0.6, 2).put('styro_chair', x, -1.5, 0); return b.wall('n', 'night_window', [-4, 0, 4]).put('styro_plant', 6.2, 3.6).wall('e', 'painting', 0).lit(3, 1, { kind: 'chandelier', intensity: 0.7 }); }, { weight: 1.1 }),
    room('lift_lobby', 'Lift Lobby', [10, 12, 3.6], 'n0 s0 e3', b => b.wall('w', 'door_nowhere', [-3, 0, 3]).wall('e', 'door_nowhere', -2).put('styro_plant', -4.2, -5.2).put('styro_plant', 4.2, -5.2).put('gallery_bench', 1.4, 0.6, 1).put('trash_can', 4.4, 0.2).lit(1, 2, { kind: 'chandelier', intensity: 0.8 }), { weight: 1.3 }),
    room('carving_room', 'Where It Is Made', [13, 11, 3.4], 'n0 e0', b => post(b.wall('w', 'shelf', [-4, -2.7]).put('workbench', -2, 1.8).put('styro_cabinet', 2.4, 2.4, 1).put('styro_cooler', 3.6, 3.6).put('styro_chair', -4.4, 3).put('styro_chair', -3.6, 3.8, 1).put('cardboard_boxes', 5.4, 4.6).put('toolbox', -2, 1.8, 0, { y: 0.95 }), 3, -3, 0).lit(2, 1), { weight: 1 }),
    room('outer_office', 'Outer Building, Power Off', [18, 13, 3.2], 'n0 s0', b => { for (const [x, z, r] of [[-6, -3, 0], [-6, 1.4, 1], [5.6, -3.2, 2], [6, 2.4, 0]] as const) post(b, x, z, r); return b.wall('w', 'night_window', [-3, 1, 5]).wall('e', 'night_window', -1).put('nest', 3, 4.6).put('cocoon', 8, 5.6).put('corpse', -2.6, 3).lit(2, 1, { flicker: 0.8, intensity: 0.5 }); }, { weight: 1.2, minDepth: 2 }),
    room('consortium', 'Research Consortium, Reception', [18, 14, 4], 'n0 s0 w0', b => b.put('reception_desk', 4, -4).put('meg_crate', 7.6, -5).put('meg_table', 7.4, 1, 3).wall('e', 'filing_cabinet', [3, 3.6, 4.2, 4.8]).put('lab_console', -5.4, -5.6).put('couch', -4, 4.4, 2).put('round_table', -4, 2.8).wall('w', 'night_window', [-4, 4]).wall('n', 'map_board', -2.4, { y: 1 }).lit(3, 2), { role: 'outpost', minDepth: 2 }),
    room('constellation', 'The Constellation', [20, 20, 6], 'n0 s0', b => roof(b).put('anomaly_orb', -5, 0, 0, anomaly('orb')).put('styro_chair', -2.6, 0.4, 3).put('styro_chair', -4.4, 3, 2).put('roof_plant', 6, -5, 1).put('styro_cabinet', 7, 4), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('sideways', 'The Building That Is Lying Down', [28, 40, 6], 'n0 s0', b => { roof(b).put('roof_tank', 8, -11).put('roof_plant', -8, -8).put('roof_plant', -8, 3, 1).put('roof_plant', 8, 12); for (const [x, z] of [[4, -3], [-4, 10], [5, 5]] as const) post(b, x, z, 1); return b.put('nest', -9, 13).put('nest', 10, 1).put('cocoon', 9, 5).put('corpse', 3, 9).put('corpse', -3.4, -13, 1).put('meg_crate', -5, 15); }, { role: 'deep', minDepth: 5, features: OUT }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'toolbox', 'nest', 'suitcase', 'medkit'], {
    cabinet: [['research.document_page', 20, 0, 1, 2], ['research.meg_report', 5], ['component.electronics', 3], ['junk.desk_toy', 6]], desk: [['junk.desk_toy', 9], ['water.coffee', 6], ['component.electronics', 4]], crate: [['component.lens', 5], ['tech.radio', 3], ['component.tape', 7]], nest: [['component.silk', 9, 0, 1, 2]],
  }),
  spawns: [
    { entity: 'entity.curabitur_bird', weight: 5, minDepth: 0, max: 5, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 3, minDepth: 2, max: 3, when: 'always' }, { entity: 'entity.deathmoth_female', weight: 1, minDepth: 4, max: 1, when: 'late' }, { entity: 'entity.faceling', weight: 2, minDepth: 1, max: 2, when: 'always' },
  ],
  unlock: { key: 'item.key.level_45', docs: 6, hint: 'A coin carved out of packing foam. The desks of Level 4 have a few among the paperclips. The rest have drifted, to Level 11 and as far out as the station on Level 78.' },
  killEvent: { id: 'kill.level_45', text: 'The windows of the other towers go out from the bottom up. The birds hold their shape a little longer, and then that goes as well.' },
  radio: 'clear', megCache: 0.35, outpost: 0.45, scarcity: 0.65,
  canonNote: 'A black void with about thirty-three skyscrapers in it, near copies of real ones, set out round a famous spire and each with its own idea of down. All the office equipment is polystyrene sculpture. Fire escapes are the only safe way across. Curabitur Birds glow yellow like stars and keep the Deathmoths of the outer buildings in check, and a research consortium has the middle one. In THRESHOLD you cannot fall off, though you can think about it.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-45',
};
