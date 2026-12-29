import type { FloorDef, Wall } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(57);
const hang = (b: RoomBuilder, w: Wall, at: number[]) => b.wall(w, 'gallery_painting', at, { y: 1.0 });
/** A free-standing screen with a picture on each face. */
const screen = (b: RoomBuilder, x: number, z: number, vertical = false) => vertical ? b.part(x, z - 1.7, x, z + 1.7, 3.2).put('gallery_painting', x + 0.17, z, 1, { y: 1.0 }).put('gallery_painting', x - 0.17, z, 3, { y: 1.0 })
  : b.part(x - 1.7, z, x + 1.7, z, 3.2).put('gallery_painting', x, z + 0.17, 0, { y: 1.0 }).put('gallery_painting', x, z - 0.17, 2, { y: 1.0 });

export const level_57: FloorDef = {
  id: 'floor.level_57', number: 57, name: 'Level 57', subtitle: 'Diurnal Art Gallery', status: 'active',
  summary: 'A bright, quiet gallery with a bar by the door. Every picture is of somewhere you could end up. Look, by all means. Do not lean in.',
  danger: 2, techEra: 'Opening night, undated',
  palette: { wall: 0xfff0d4, wall2: 0xf0dfc0, floor: 0xb88e5c, ceiling: 0xf4f1ea, trim: 0xe4ddcc, accent: 0x3c5c9a, light: 0xfff0d2, fog: 0xcfc6b4, fogDensity: 0.01, ambient: 0.72, pristine: true, grade: { tint: 0xfff4e0, sat: 1.02, contrast: 1.04 }, wallTex: 'siding', floorTex: 'wood', ceilTex: 'plaster' },
  ambience: { hum: 0.08, hvac: 0.35, drip: 0, wind: 0, machinery: 0, water: 0.04, tone: 98, reverb: 0.6, footstep: 'wood', oneshots: ['distant_steps', 'whisper', 'creak', 'splash'] },
  quirks: ['hallucinations'], rooms: { min: 18, max: 26 }, runSeconds: 1380, powerCost: 34,
  modules: [
    room('threshold', 'The Registry', [15, 12, 4.2], 'n0 s0 e3', b => hang(b.put('gallery_bar', -4.4, -2.6).wall('w', 'chair', [1, 2, 3]).put('bust_plinth', 3.6, -5.2).put('bust_plinth', 6, -5.2).wall('n', 'plant', [-7, -1.6]).put('rope_stanchion', 5.4, -2.4).put('table', -5.6, 4.6).put('papers', -5.6, 4.6, 0, { y: 0.75 }), 's', [4.8]).lit(3, 2), { role: 'threshold' }),
    room('cozy_gallery', 'The Cozy Gallery', [14, 34, 4.4], 'n0 s0 e-8 w8', b => { hang(hang(b, 'e', [-13.6, -4.4, -0.6, 3.2, 7, 10.8, 14.6]), 'w', [-14.6, -10.8, -7, -3.2, 0.6, 4.4, 14.2]); screen(b, -3, -9.4); screen(b, 3.2, -4); screen(b, -3, 5); screen(b, 3.2, 10.4); return b.put('bench', 0, 0, 1).put('rope_stanchion', 5.6, 3.4, 1).put('bust_plinth', 0, -13).put('plant', -6.4, 5.4).lit(2, 5, { intensity: 1.1 }); }, { doc: true, weight: 2.2 }),
    room('rotunda', 'Rotunda', [20, 20, 5.4], 'n0 s0 e0 w0', b => { for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.3927; b.put('bust_plinth', Math.cos(a) * 6, Math.sin(a) * 6, Math.round(5 - i / 2) % 4); } for (const w of ['n', 's', 'e', 'w'] as const) hang(b, w, [-7.6, -3.8, 3.8, 7.6]); return b.put('couch', -1.4, 0, 3).put('couch', 1.4, 0, 1).put('rug', 0, 0).put('plant', 9.2, 9.2).put('plant', -9.2, -9.2).lit(3, 3, { intensity: 1.15 }); }, { doc: true, weight: 1.3 }),
    room('passage', 'Connecting Passage', [5, 22, 4], 'n0 s0', b => hang(hang(b, 'w', [-7.4, -2.4, 2.6, 7.6]), 'e', [-5, 0, 5]).put('rope_stanchion', 1.6, 0, 1).put('plant', -2, 10).lit(1, 5), { weight: 1.8 }),
    room('marine_room', 'The Marine Room', [16, 14, 4.6], 'w3 e-3', b => hang(hang(hang(b, 'n', [-5.4, -1.6, 2.2, 6]), 's', [-6, -2, 2, 6]), 'w', [-3]).put('bench', -1.4, 0).put('bench', 1.6, 0).put('rope_stanchion', -1.6, -5.2).put('papers', 3, 1.4).lit(3, 2), { doc: true, weight: 1.3 }),
    room('sculpture_court', 'Sculpture Court', [20, 18, 6], 'n-5 s5 e2', b => { b.grid('bust_plinth', [-7, -2.4, 2.4, 7], [-5.6, 0, 5.2]); return hang(b, 'w', [-6, 0, 6]).put('mannequin', 0, 2.6).put('dust_sheet', 8.6, 7.4).put('dust_sheet', -8.4, 7.6).put('plant', 9.2, -8.2).lit(3, 3, { intensity: 1.1 }); }, { weight: 1.2 }),
    room('canvas_store', 'Canvas Store', [12, 11, 3.4], 's0 e2', b => b.along('n', 'shelf', -5.2, 5.2, 1.3).row('shelf', -4, -1, 1.3, 0, 5).put('cardboard_boxes', -5, 3).put('dust_sheet', -4.4, 4.6).put('easel', 2, 3.4, 2).put('gallery_painting', 5.6, -1.4, 3, { y: 0.02 }).put('gallery_painting', -5.8, 0.6, 1, { y: 0.02 }).wall('w', 'toolbox', 2).lit(2, 2), { weight: 1 }),
    room('cloakroom', 'Cloakroom', [9, 8, 3.2], 'n0 w1', b => b.along('e', 'locker', -3.4, 3.4, 0.55).wall('s', 'wardrobe', [-2.4, -1]).put('reception_desk', 0.6, -0.4).wall('s', 'suitcase', [1, 2]).wall('n', 'plant', -3.8).put('chair', 2.6, 2.4).lit(2, 1), { weight: 0.9 }),
    room('studio', 'The Painter\'s Studio', [15, 13, 4.4], 's-4 e2', b => b.put('painters_tent', -4.4, -3.6).put('easel', 0.4, -3).put('easel', 2.6, -1.4, 3).put('easel', 4.4, -4, 0).put('couch', -5.8, 2.4, 1).put('rug', -3.4, 2.4).wall('n', 'shelf', [1.6, 2.9]).put('table', 1.8, 3.6).put('papers', 1.8, 3.6, 0, { y: 0.75 }).put('papers', 0, 0.6).put('papers', 3.4, 1).wall('w', 'bookshelf', -0.4).put('gallery_painting', 7.2, -3.2, 3, { y: 0.02 }).lit(2, 2, { intensity: 1.2 }), { doc: true, minDepth: 2, weight: 1.1 }),
    room('clay_room', 'Clay Room', [11, 10, 3.6], 'n-2 w2', b => b.wall('n', 'workbench', [1.4, 3.6]).wall('e', 'shelf', [-2.4, -1, 0.4]).put('round_table', -1, 1).put('chair', -1, 2, 2).put('bust_plinth', 2.4, 3.4, 2).put('bust_plinth', 3.8, 3.4, 2).put('curtain', -4.4, -4.8).put('curtain', -5.3, -2.4, 1).put('barrel', 4.8, 4.2).put('mannequin', -4.4, -3.6, 1).lit(2, 2, { intensity: 0.8 }), { minDepth: 2, weight: 0.9 }),
    room('members_room', 'Members\' Room', [13, 11, 3.6], 'e0 s3', b => hang(b.put('couch', -4, -1, 1).put('armchair', -2.4, -3.4, 0).put('rug', -2.4, -1).put('meg_crate', 3.4, -4.4).put('meg_crate', 4.8, -4.4).put('meg_table', 0.4, -4.6).put('sleeping_bag', -5, 3.6).put('sleeping_bag', -3.6, 3.6).wall('w', 'meg_banner', 2, { y: 1.8 }), 'n', [-4.6]).wall('w', 'water_cooler', 4.6).lit(2, 2), { role: 'outpost', minDepth: 2 }),
    room('do_not_approach', 'At Any Cost', [11, 16, 4.4], 's0 e5', b => b.wall('n', 'gallery_painting', 0, { y: 1.0, ...anomaly('door_nowhere') }).put('rope_stanchion', -1.8, -5.2).put('rope_stanchion', 0, -5.2).put('rope_stanchion', 1.8, -5.2).put('door_nowhere', 0, -3.2).put('chair', -4.4, 4).put('bust_plinth', -4, -7.2).put('bust_plinth', 4, -7.2).light(0, -5, { intensity: 1.4 }).light(0, 3, { intensity: 0.5 }), { role: 'anomaly', minDepth: 3 }),
    room('evening_hang', 'The Evening Hang', [26, 22, 5], 'n-8 s8', b => { screen(b, -6, -3, true); screen(b, 0, 4); screen(b, 6, -3, true); hang(hang(hang(hang(b, 'n', [0, 6]), 's', [-6, 0]), 'e', [-6, 0, 6]), 'w', [-6, 0, 6]); return b.put('corpse', 2.6, -6).put('corpse', -8, 6, 1).put('bust_plinth', 0, -4).put('dust_sheet', 10, -8).put('nest', -10.6, -8.6).put('wheelchair', 8, 6).light(0, -4, { intensity: 0.55 }).light(-8, 5, { intensity: 0.4, flicker: 0.4 }).light(8, 5, { intensity: 0.4 }); }, { role: 'deep', minDepth: 5, doc: true, features: { fog: 0.15 } }),
  ],
  loot: stock(['desk', 'cabinet', 'crate', 'locker', 'suitcase', 'dresser', 'toolbox', 'kitchen', 'barrel', 'nest', 'medkit'], {
    kitchen: [['water.almond', 9, 0, 1, 2], ['food.soda', 8], ['component.glass', 8, 0, 1, 2]], crate: [['component.cloth', 12, 0, 1, 3], ['component.wood', 8, 0, 1, 2]], locker: [['junk.jewelry', 3], ['tool.camera', 2, 1]], cabinet: [['research.document_page', 16, 0, 1, 2], ['tool.film', 7]], toolbox: [['weapon.box_cutter', 8], ['weapon.hammer', 5]],
  }),
  spawns: [
    { entity: 'entity.faceling', weight: 4, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.window', weight: 3, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.observer', weight: 2, minDepth: 2, max: 1, when: 'always' },
    { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_57', docs: 8, hint: 'A brush that never dries. The hotel on Level 5 keeps one in a vase, and it has been seen in a desk on Level 4 and in the ice on Level 56.' },
  killEvent: { id: 'kill.level_57', text: 'A bell. The gallery is closing. In every frame at once, the light goes from afternoon to evening.' },
  radio: 'clear', megCache: 0.3, outpost: 0.35, scarcity: 0.3,
  canonNote: 'A daylit gallery reached through its own paintings: a front room whose desk doubles as a bar, then halls of pictures of other levels that leak sound and air when approached, and one canvas nobody should go near. A friendly painter in pyjamas and a tall veiled sculptor live there; THRESHOLD leaves their tent and clay but not them, and lets the bad pictures be Windows.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-57',
};
