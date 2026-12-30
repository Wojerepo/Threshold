import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(42), OUT = { outdoor: true, cover: 'steppe' as const }, SEA = { outdoor: true };
/** The thing over the horizon is in the same place wherever you stand. */
const under = (b: RoomBuilder) => b.put('hanging_mass', 0, 0);
/** A pier: planks the whole length, and past the rope nothing to stand on. */
const pier = (b: RoomBuilder) => { b.put('black_sea', 0, 0); for (let z = -b.d / 2 + 4; z < b.d / 2; z += 8) b.put('black_pier', 0, z); return under(b); };
const hung = (b: RoomBuilder, at: readonly (readonly [number, number])[]) => { for (const [x, z] of at) b.put('tilt_pillar', x, z); return b; };

export const level_42: FloorDef = {
  id: 'floor.level_42', number: 42, name: 'Level 42', subtitle: 'a place of interest', status: 'active',
  summary: 'The survey of this level is unfinished and its author has asked not to be named, or has forgotten the name. There is a pier, a hill, some stones that do not touch the ground, and signs directing you to all of it.',
  danger: 4, techEra: 'Signposted recently',
  palette: { wall: 0x8a7ca0, wall2: 0x5e5274, floor: 0x9a8a96, ceiling: 0x201a2c, trim: 0x4a4058, accent: 0x6a3c1e, light: 0xd4b8ff, fog: 0x7a659c, fogDensity: 0.0105, ambient: 1.25, grade: { tint: 0xe8d8ff, sat: 1.04, contrast: 1.1 }, wallTex: 'field', floorTex: 'rock', ceilTex: 'sky', sky: { top: 0x4a3a6c, low: 0xa088c4, far: 'plain' } },
  ambience: { hum: 0.1, hvac: 0, drip: 0, wind: 0.3, machinery: 0, water: 0.35, tone: 73, reverb: 0.5, footstep: 'rock', oneshots: ['whisper', 'moan', 'splash', 'creak'] },
  quirks: ['sanity_drain', 'isolation', 'hallucinations'], rooms: { min: 10, max: 14 }, runSeconds: 1140, powerCost: 48,
  modules: [
    room('threshold', 'You Are Here', [48, 44, 6], 'n0 s0 e8', b => hung(under(b).put('interest_sign', 3.4, -6).put('interest_sign', -4, 6, 1).put('bench', 5.6, -2, 3).put('trash_can', 5.8, -4).put('basalt_stack', -12, -9).put('basalt_stack', 14, -6, 1).put('crate', -8, 10), [[-9, 2], [13, 14], [-16, 13]]), { role: 'threshold', features: OUT }),
    room('pier', 'The Pier', [3.2, 56, 6], 'n0 s0', b => pier(b).put('bench', -1.2, 10, 1).put('suitcase', 1.1, -12).put('lantern_post', 1.2, 20).put('lantern_post', -1.2, -18, 2), { doc: true, weight: 1.9, features: SEA }),
    room('pier_cross', 'The Pier, Continued', [32, 32, 6], 'n0 s0 e0 w0', b => { under(b.put('black_sea', 0, 0)); for (const s of [-1, 1]) { for (const q of [4, 12]) b.put('black_pier', 0, s * q).put('black_pier', s * q, 0, 1); } return b.put('buoy', 7, 7).put('buoy', -9, -8).put('rowboat', 6, -3.4, 1).put('float_ring', -5, 6).put('interest_sign', 2.6, 2.6, 0); }, { weight: 1.2, features: SEA }),
    room('leaning_stones', 'Stones, Hanging', [64, 60, 6], 'n0 s0 w-10', b => hung(under(b).put('interest_sign', 4, 8, 3).put('corpse', -4, 2).put('basalt_stack', 18, 16).put('crate', 10, -3), [[-10, -12], [-4, -20], [8, -14], [16, -6], [12, 6], [-14, 4], [-20, 16], [6, 18], [-7, 12], [22, -20]]), { doc: true, weight: 1.8, features: OUT }),
    room('shards', 'Somebody Else in the Glass', [50, 50, 6], 'n0 s0 e0', b => { under(b); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283 + 0.22, r = i % 2 ? 9 : 12.5; if (Math.abs(Math.cos(a) * r) > 2.6 && !(Math.cos(a) > 0 && Math.abs(Math.sin(a) * r) < 2.6)) b.put('shard_stand', Math.cos(a) * r, Math.sin(a) * r, Math.abs(Math.cos(a)) > 0.7 ? 1 : 0); } return b.put('chair', 3, 0.8, 3).put('suitcase', 3.8, 1.6).put('nest', -4, -4); }, { doc: true, weight: 1.4, minDepth: 1, features: OUT }),
    room('spires', 'No Floor to Speak Of', [54, 58, 6], 'n6 s-6', b => { under(b); for (const [x, z, r] of [[-3, -18, 0], [1, -12, 1], [9, -9, 0], [-8, -9, 1], [-1, -4, 0], [6, -1, 1], [-12, 1, 0], [-4, 5, 1], [12, 8, 0], [3, 9, 0], [-10, 13, 1], [6, 17, 0], [18, -2, 1], [-19, -6, 0]] as const) b.put('basalt_stack', x, z, r); return hung(b.put('corpse', 2, 3).put('barrel', -7, -2), [[14, 17], [-16, 20]]); }, { weight: 1.5, minDepth: 1, features: OUT }),
    room('hill', 'The Hill', [60, 56, 6], 'n0 s0 e-8', b => { under(b); for (const [x, z] of [[-13, -8], [-15, 0], [-12, 8], [12, 10], [15, 3]] as const) b.put('berm', x, z, 1); return hung(b.put('interest_sign', -4, -3, 1).put('bench', -7, 0, 1).put('bench', -7, 3, 1).put('phone_booth', 5, -10, 2).put('suitcase', -6, -5), [[8, -4], [-6, 15]]); }, { weight: 1.4, features: OUT }),
    room('visitor_centre', 'Visitor Centre', [12, 10, 3], 's0 e2', b => b.wall('n', 'reception_desk', -1).wall('w', 'bookshelf', [-3, -1.8]).wall('n', 'painting', [2.4, 4]).put('gallery_bench', 1, 1.2).put('model_town', -3.2, 2.2).wall('e', 'vending_machine', -3).wall('s', 'trash_can', 2).put('phone', -1.6, -4.4, 0, { y: 1.1 }).lit(2, 1, { kind: 'panel', color: 0xf0e0ff }), { weight: 0.9 }),
    room('back_office', 'Text to Be Added', [9, 9, 2.8], 'n0 w0', b => b.desk(2, 1.6, 3).desk(-1.4, 2.6, 2, {}, false).wall('e', 'filing_cabinet', [-3.6, -3, -2.4]).wall('s', 'whiteboard', 2.6).put('papers', 0, -1).put('papers', 1.6, 0.2, 1).put('mannequin', 3.4, 3.6, 3).lit(1, 1, { kind: 'panel', color: 0xf0e0ff, flicker: 0.4 }), { weight: 0.8 }),
    room('surveyors', 'Survey Party', [46, 44, 6], 'n0 s0', b => hung(under(b).put('field_tent', -8, -4, 1).put('field_tent', -8, 2, 1).put('meg_crate', 6, -4).put('meg_table', 7, 1, 3).put('campfire', -3.4, -1).put('water_tank', -11, 7).put('easel', 4, 5).put('interest_sign', 3, -9), [[13, -11], [-15, -13]]), { role: 'outpost', minDepth: 2, features: OUT }),
    room('someone', 'Meeting Someone', [3.2, 44, 6], 'n0 s0', b => pier(b).put('anomaly_tear', 0.8, 0, 1, anomaly('static_tear')).put('chair', -1, 3, 1).put('mannequin', 1.1, 8, 3), { role: 'anomaly', minDepth: 3, features: SEA }),
    room('beneath', 'Directly Underneath', [70, 80, 6], 'n0 s0', b => { under(b); for (let i = 0; i < 9; i++) b.put('shard_stand', (i % 2 ? 1 : -1) * (6 + (i * 3.7) % 14), -28 + i * 7, i); return hung(b.put('interest_sign', 3, 2).put('interest_sign', -3, -8, 1).put('interest_sign', 5, -16, 2).put('corpse', -3.4, 6).put('corpse', 3, -10, 1).put('meg_crate', 7, 4).put('nest', -8, -4), [[-16, -20], [15, -24], [-20, 4], [20, 10], [-12, 26], [12, 30], [-8, -32]]); }, { role: 'deep', minDepth: 5, features: { ...OUT, fog: 0.12 } }),
  ],
  loot: stock(['crate', 'barrel', 'suitcase', 'desk', 'cabinet', 'vending', 'nest', 'medkit', 'mailbox'], {
    suitcase: [['junk.wallet', 12], ['junk.snow_globe', 8], ['tool.camera', 3], ['tool.film', 8]], desk: [['research.document_page', 16, 0, 1, 2], ['research.field_notes', 7], ['junk.desk_toy', 5]], crate: [['water.almond', 5], ['tool.rope', 6]], nest: [['research.anomalous_shard', 3, 2]], cabinet: [['junk.snow_globe', 6]],
  }),
  spawns: [
    { entity: 'entity.observer', weight: 3, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.skin_stealer', weight: 2, minDepth: 2, max: 1, when: 'always' }, { entity: 'entity.duller', weight: 2.6, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.false_puddle', weight: 1.6, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.stalker', weight: 1.6, minDepth: 4, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_42', docs: 24, hint: 'A brown and white visitor leaflet. They blow about on the shore of Level 41 and turn up on the moon, Level 24. The town on Level 94 has a rack of them and no idea why.' },
  killEvent: { id: 'kill.level_42', text: 'The thing over the horizon comes down by about a metre. You find that you have to look at the back of your hand to remember which one of the crew you are.' },
  radio: 'blocked', megCache: 0.2, outpost: 0.2, scarcity: 0.5,
  canonNote: 'The page is an unfinished draft on purpose: several surveys of one place that do not agree. Dry grass with tilted pillars out of reach, basalt over an abyss, a black pier over a black sea, a hill, shards like mirrors, an even violet light from no direction and a vast round mass near the ground. What it costs people is their idea of who they are. The road signs and the visitor centre are THRESHOLD\'s.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-42',
};
