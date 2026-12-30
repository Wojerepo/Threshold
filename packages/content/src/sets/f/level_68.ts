import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(68);
/** Rows of seats facing a screen on the north wall, with an aisle up the middle and one down each side. */
const house = (b: RoomBuilder, rows: number, z0 = 0, skip: (x: number, r: number) => boolean = () => false) => {
  b.wall('n', 'feeding_screen', 0); const xs = b.w >= 20 ? [-6.6, -3.1, 3.1, 6.6] : [-3.1, 3.1]; for (let r = 0; r < rows; r++) for (const x of xs) if (!skip(x, r)) b.grid('eater_seats', [x], [z0 + r * 1.75], 2); for (const s of [-1, 1]) b.light(s * b.w / 4, b.d / 2 - 3.2, { kind: 'bulb', intensity: 0.5, range: 9 }); return b;
};
/** Low amber lamps at the foot of the side walls. */
const feet = (b: RoomBuilder, n: number, k = 0.8) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) b.light(s * (b.w / 2 - 0.4), (i - (n - 1) / 2) * (b.d / n), { kind: 'glow', y: 0.4, color: 0xffa050, intensity: k, range: 7 }); return b; };

export const level_68: FloorDef = {
  id: 'floor.level_68', number: 68, name: 'Level 68', subtitle: 'The Eater', status: 'active',
  summary: 'A picture house with more screens than anyone has counted. The seats are red, damp, and the most comfortable you have ever been offered. There is always a programme about to start. Stand at the back.',
  danger: 3, techEra: 'Picture palace, 1940s, somewhat overgrown',
  palette: { wall: 0x4a1830, wall2: 0x34101c, floor: 0x5a1626, ceiling: 0x34181e, trim: 0xa87a34, accent: 0xa81c26, light: 0xffb070, fog: 0x240a10, fogDensity: 0.034, ambient: 0.32, grade: { tint: 0xffe2d6, sat: 1.16, contrast: 1.16 }, wallTex: 'panel', floorTex: 'carpet', ceilTex: 'plaster' },
  ambience: { hum: 0.25, hvac: 0.3, drip: 0.35, wind: 0, machinery: 0.3, water: 0.15, tone: 44, reverb: 0.4, footstep: 'carpet', oneshots: ['tv', 'whisper', 'moan', 'creak', 'splash'] },
  quirks: ['hallucinations', 'contaminated_food'], rooms: { min: 17, max: 24 }, runSeconds: 1200, powerCost: 35,
  modules: [
    room('threshold', 'Foyer', [18, 14, 4.2], 'n0 s0 w0', b => b.put('snack_counter', 5.4, -2, 3).put('snack_counter', 5.4, 1.2, 3).wall('w', 'coming_soon', [-4.6, -3, 3.4, 5]).put('ticket_booth', -4.6, -3.6).put('rope_stanchion', -2.2, 2.6, 1).put('rope_stanchion', -2.2, 4.4, 1).wall('n', 'padded_door', [-5.6, 5.6]).wall('e', 'gum_growth', -5.4).lit(2, 2, { kind: 'chandelier', intensity: 1.1 }), { role: 'threshold' }),
    room('screen_one', 'Screen One', [15, 20, 5.6], 's-6 s6 e-7.5', b => feet(house(b, 6, -3.2, (x, r) => x > 0 && r === 4), 3).put('sitter_seat', 1.9, 3.9, 2).put('sitter_seat', 4.1, 3.9, 2).wall('w', 'gum_growth', [2, 6]), { doc: true, weight: 1.8 }),
    room('corridor', 'All Screens', [5, 28, 3.4], 'n0 s0 w-7', b => b.wall('e', 'padded_door', [-10, -5, 0, 5, 10]).wall('w', 'padded_door', [-2, 3, 8]).wall('w', 'coming_soon', [0.5, 5.5, 11.6]).wall('e', 'coming_soon', [-7.5, 2.5]).wall('w', 'gum_growth', -11).put('trash_can', 2.1, 7.6).lit(1, 4, { kind: 'bulb', intensity: 0.8 }, 3), { doc: true, weight: 2 }),
    room('grand', 'The Grand', [24, 28, 7], 'n-10 s0 e9', b => feet(house(b, 6, -3.4, (x, r) => (r === 3 && x < -4) || (r === 6 && x > 4)), 4, 0.9).put('sitter_seat', -6, 1.85, 2).put('sitter_seat', 5.2, 7.2, 2).put('corpse', 0, 3).wall('w', 'gum_growth', [-4, 2, 7]).wall('e', 'gum_growth', [-6, 1]), { doc: true, weight: 1.3, minDepth: 1 }),
    room('concessions', 'Concessions', [13, 11, 3.4], 'n0 e2', b => b.put('snack_counter', -3.6, -2.4).put('snack_counter', -3.6, 1.6, 2).wall('w', 'vending_machine', [3.4, 4.6]).wall('s', 'freezer', [-1, 0.4]).wall('s', 'crate', 3).wall('e', 'coming_soon', -3).wall('s', 'gum_growth', 5).put('round_table', 3.4, -1.6).put('chair', 4.4, -1.6, 3).lit(2, 1, { kind: 'chandelier', intensity: 0.7 }), { weight: 1.2 }),
    room('projection', 'Projection Box', [8, 6, 2.8], 's0 w0', b => b.put('show_camera', 0.4, -1.2, 2).put('show_camera', 2.4, -1.2, 2).wall('e', 'shelf', 0.6).wall('n', 'filing_cabinet', [-3, -2.4]).wall('s', 'workbench', -2.6).put('cable_coil', 3, 2.2).wall('e', 'electrical_panel', -1.6).lit(1, 1, { kind: 'bulb', color: 0xffd0a0 }), { weight: 0.9 }),
    room('drapes', 'Behind the Curtain', [14, 9, 5], 'w0 e0', b => { for (const x of [-4.4, 0, 4.4]) b.put('gullet_drape', x, -2.6); return b.wall('s', 'gum_growth', [-1.6, 1.6, 5]).put('nest', 2, -0.6).put('crate', -5, 3.6).put('corpse', -1, 1.6, 1).light(-4, 2, { kind: 'bulb', intensity: 0.7 }).light(4, 2, { kind: 'bulb', intensity: 0.7, flicker: 0.5 }); }, { weight: 1.2, minDepth: 1 }),
    room('powder_room', 'Powder Room', [8, 8, 2.8], 'n0 s2', b => b.wall('w', 'dresser', [-2.6, -1.2, 0.2]).wall('w', 'chair', 2).put('armchair', 2.6, -2.4, 3).put('couch', 2.8, 0.4, 3).wall('n', 'painting', 2.6).wall('w', 'gum_growth', 2.8).put('rug', 0.6, 0).lit(1, 1, { kind: 'chandelier', intensity: 0.7 }), { weight: 0.8 }),
    room('small_house', 'Screen Forty', [12, 14, 4.8], 's0 w4', b => feet(b.wall('n', 'feeding_screen', 0).grid('eater_seats', [-3, 3], [-0.6, 1.4], 2).put('sitter_seat', 0, -0.6, 2).put('mannequin', 3.4, 4.6, 2).put('suitcase', -3, 3.2), 2), { weight: 1.4 }),
    room('standing_only', 'Standing Room Only', [16, 13, 3.6], 'n0 s0', b => b.put('meg_crate', -5.6, -4).put('meg_crate', -4.2, -4).put('meg_table', 5, -3.6).wall('w', 'meg_banner', 1.4).put('chair', 4, 2, 3).put('chair', 4.4, 3.4, 3).put('barrel', -7, 3).put('barrel', -7, 4).wall('n', 'padded_door', [-5, 5]).wall('e', 'coming_soon', [0, 1.6]).wall('s', 'gum_growth', 5).put('floor_lamp', 7.2, 5.6).put('floor_lamp', -7.2, 5.8).lit(2, 1, { kind: 'bulb', color: 0xfff0d8 }), { role: 'outpost', minDepth: 2 }),
    room('your_name', 'A Seat with Your Name On', [13, 14, 4.8], 's0 e3', b => feet(b.wall('n', 'feeding_screen', 0).put('sitter_seat', 0, 0, 2, anomaly('orb')).put('rope_stanchion', -1.8, 0, 1).put('rope_stanchion', 1.8, 0, 1).put('lantern_post', -4.6, -1).wall('w', 'gum_growth', 4), 2, 0.8), { role: 'anomaly', minDepth: 3 }),
    room('digestion', 'After the Feature', [24, 26, 6], 's-8 s8', b => feet(house(b, 5, -2.6, (_x, r) => r === 2), 3, 0.75).grid('sitter_seat', [-7.6, -6.2, -4.6, -3, 3, 4.6, 6.2, 7.6], [0.9], 2).put('gullet_drape', -9.6, 4, 1).put('gullet_drape', 9.6, 4, 3).put('nest', 0, 7).put('corpse', 3, 9, 1).put('corpse', -3.4, 8.4).put('meg_crate', 0, 10.6).wall('e', 'gum_growth', [-4, 0]).wall('w', 'gum_growth', [-3, 1]), { role: 'deep', minDepth: 5, features: { fog: 0.3 } }),
  ],
  loot: stock(['kitchen', 'vending', 'fridge', 'crate', 'desk', 'cabinet', 'dresser', 'toolbox', 'barrel', 'suitcase', 'nest', 'medkit'], {
    kitchen: [['food.candy_bar', 12], ['food.soda', 10], ['food.chips', 9], ['food.spoiled_mush', 7]], cabinet: [['tool.film', 12, 0, 1, 2], ['junk.vhs_tape', 9]], crate: [['tool.film', 7, 0, 1, 2], ['component.lens', 5], ['food.candy_bar', 8]], corpse: [['junk.wallet', 13], ['component.jelly', 8], ['junk.gold_watch', 4]], dresser: [['junk.jewelry', 6]], toolbox: [['component.lens', 8], ['component.motor', 4]],
  }),
  spawns: [
    { entity: 'entity.mangled', weight: 2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.clump', weight: 2.8, minDepth: 2, max: 2, when: 'always' }, { entity: 'entity.faceling', weight: 3, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.duller', weight: 2, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.skin_stealer', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_68', docs: 12, hint: 'Half a cinema ticket. The way in is a picture house on Level 11, and the ticket hall in the mall on Level 33 has torn a great many. One marks a place in a catalogue on Level 40.' },
  killEvent: { id: 'kill.level_68', text: 'The programme ends. Every seat in the building tips up, one row at a time, front to back, and something swallows.' },
  radio: 'distorted', megCache: 0.3, outpost: 0.3, scarcity: 0.35,
  canonNote: 'A vast cinema of long corridors and screening rooms in which everything seems to be alive. The red seats are coated in mucus, fungus grows on most of it, and people sit down without quite deciding to. Once a room is seated the chairs fuse to them, a film plays, and the audience is digested. No bases have been found. In THRESHOLD the seats are furniture: you are spared the choice, and there is a crew who stand.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-68',
};
