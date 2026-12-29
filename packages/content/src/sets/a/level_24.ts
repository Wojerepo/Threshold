import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(24), OUT = { outdoor: true };
/** The same eleven bodies hang over every part of it, and the crater walls close it in. */
const sky = (b: RoomBuilder) => { b.put('solar_model', 0, 0); for (const w of ['n', 'e', 's', 'w'] as const) { const L = w === 'n' || w === 's' ? b.w : b.d; b.along(w, 'berm', -L / 2 + 6, L / 2 - 6, 16); } return b; };
const lamp = { kind: 'bulb', color: 0xfff0d0 } as const;

export const level_24: FloorDef = {
  id: 'floor.level_24', number: 24, name: 'Level 24', subtitle: 'The Painted Moon', status: 'active',
  summary: 'The Moon, full size and made of plastic, under thirty metres of grey lead paint. You weigh what you always weigh. Do not breathe the mist, do not dig without a permit, and do not look for whoever did the painting.',
  danger: 2, techEra: 'Moulded polystyrene',
  palette: { wall: 0x97989a, wall2: 0x77787c, floor: 0x9a9b9d, ceiling: 0x101418, trim: 0x5c5d60, accent: 0xd0932a, light: 0xfff4e0, fog: 0x14151a, fogDensity: 0.0035, ambient: 0.2, grade: { tint: 0xe8f0ff, sat: 0.74, contrast: 1.16 }, wallTex: 'field', floorTex: 'concrete', ceilTex: 'sky', sky: { top: 0x020205, low: 0x08090e, stars: 1, far: 'plain', sun: { az: 214, el: 34, color: 0xf2f6ff, k: 1.6 } } },
  ambience: { hum: 0.05, hvac: 0, drip: 0, wind: 0.25, machinery: 0.1, water: 0, tone: 40, reverb: 0.05, footstep: 'concrete', oneshots: ['distant_steps', 'moan', 'creak'] },
  quirks: ['no_live_shift', 'contaminated_water'], rooms: { min: 9, max: 12 }, runSeconds: 1380, powerCost: 38,
  modules: [
    room('threshold', 'Mare Frigoris', [60, 56, 6], 'n0 s0 e-8', b => sky(b).put('lunar_crater', -11, 3).put('lunar_crater', 13, 9).put('crate', 6, 4).put('crate', 7.2, 4.4).put('barrel', 8.4, 3.8).put('signpost', 3.4, -8).put('boulder', -14, -10), { role: 'threshold', features: OUT }),
    room('open_plain', 'The Grey Plain', [110, 100, 6], 'n0 s12 w-14', b => { sky(b); for (const [x, z] of [[-14, -18], [16, -12], [-24, 12], [8, 16], [30, 22], [-6, 34], [28, -34]] as const) b.put('lunar_crater', x, z); return b.put('corpse', 3, -6).put('barrel', 4.4, -7).put('suitcase', 2, -7.4).scatter('boulder', 9).scatter('rock', 7); }, { weight: 2.3, doc: true, features: OUT }),
    room('footprint', 'One Small Step', [90, 90, 6], 'n-10 s10 e0', b => sky(b).put('giant_footprint', -4, 8).put('giant_footprint', 6, -14).put('giant_footprint', -5, -34).put('lunar_crater', 22, 14).put('lunar_crater', -26, -10).put('field_tent', 15, 2, 3).put('crate', 13, 5).put('corpse', 6, -10).scatter('rock', 14), { weight: 1.4, minDepth: 1, doc: true, features: OUT }),
    room('works_yard', 'Plastic Works', [70, 64, 6], 'n0 s0 w8', b => sky(b).put('moon_scraper', 9, -8, 1).put('moon_scraper', -10, -14).put('caravan', 14, 9).put('caravan', 18, 9).put('caravan', 22, 9).put('generator_large', 9, 10).put('barrel', 7, 11).put('barrel', 6.4, 10.2).put('barrel', 7.2, 9.8).put('crate', -8, 4).put('crate', -9.2, 4.2).put('pallet', -8, 6).put('power_pole', 5, 0).put('power_pole', 5, 18).light(9, 6, { kind: 'street' }).light(5, -4, { kind: 'street' }), { weight: 1.5, doc: true, features: OUT }),
    room('bluehole', 'Bluehole', [80, 76, 6], 'n0 s0', b => { sky(b); for (const [x, z] of [[-10, -9], [0, -12], [10, -9], [-13, 1], [13, 1], [-9, 10], [9, 10]] as const) b.put('berm', x, z, Math.abs(x) > 11 ? 1 : 0); return b.put('scaffold', -3.6, -5).put('scaffold', 3.4, 5.2, 2).put('moon_scraper', 0, 1.4, 1).put('corpse', 4.4, -4).put('corpse', -5, 3.4, 1).put('corpse', 2, 6.8).put('barrel', -6, -5).put('barrel', 6, 6).put('nest', -6, 5.6); }, { weight: 1.3, minDepth: 2, doc: true, features: OUT }),
    room('mite_field', 'Where the Dust Settles', [84, 80, 6], 'n8 s-8 e10', b => { sky(b); for (const [x, z] of [[-12, -10], [4, -18], [15, 4], [-8, 14], [6, 24]] as const) b.put('lunar_crater', x, z).put('nest', x, z); return b.scatter('nest', 3).put('corpse', 0, 0).put('backpack_abandoned', 1, 0.6).scatter('rock', 10); }, { weight: 1.4, features: OUT }),
    room('site_hut', 'Site Hut', [9, 8, 2.8], 's0 n2', b => b.wall('w', 'locker', [-2.4, -1.85, -1.3]).desk(1.8, -2.4).wall('e', 'filing_cabinet', [0, 0.6]).wall('w', 'medkit_wall', 1).wall('n', 'corkboard', -2).put('table', -1.6, 1.6).put('chair', -1.6, 2.5, 2).lit(2, 1, lamp), { weight: 1.3 }),
    room('bunk_hut', 'Bunk Hut', [10, 7, 2.8], 'e0 w0', b => b.wall('n', 'bunk_bed', [-3.6, -1.8, 1.8, 3.6]).wall('s', 'footlocker', [-3.4, -1.8]).wall('s', 'locker', [1.6, 2.2, 2.8]).wall('s', 'wood_stove', 0).put('mannequin', 4.2, 2.4, 3).put('sleeping_bag', -1.4, 0.6, 1).lit(2, 1, lamp), { weight: 1.2 }),
    room('pump_hut', 'Thinner Store', [8, 8, 2.8], 'n0 e0', b => b.wall('w', 'barrel', [-3, -2.3, -1.6, -0.9]).wall('s', 'barrel', [-3, -2.3]).wall('s', 'shelf', [0, 1.4]).put('water_tank', 2.8, 2.8).wall('n', 'workbench', -2.2).wall('n', 'toolbox', -2.2, { y: 0.95 }).put('drain', 0, 0).lit(1, 1, lamp), { weight: 1 }),
    room('crew_camp', 'Second Shift Camp', [60, 56, 6], 'n0 s0', b => sky(b).put('field_tent', -9, -5, 1).put('field_tent', -9, 2, 1).put('meg_crate', 6, -4).put('meg_crate', 6, -2.8).put('meg_table', 7, 3).put('water_tank', 11, -2).put('campfire', -4, -1).put('moon_scraper', 14, 9, 1).put('lunar_crater', -14, 14), { role: 'outpost', minDepth: 2, features: OUT }),
    room('second_shadow', 'The Lamp Nobody Hung', [70, 70, 6], 'n0 w0', b => sky(b).put('lunar_crater', 0, 0).put('anomaly_orb', 0, 0, 0, anomaly('orb')).put('lunar_crater', 14, -12).put('chair', 3.6, 3.4, 1).put('chair', 4.4, 2, 1).put('corpse', -4.8, 3), { role: 'anomaly', minDepth: 3, features: OUT }),
    room('beauford', 'Where He Sat Down', [110, 110, 6], 'n-10 s10', b => sky(b).put('giant_footprint', -8, 30).put('giant_footprint', 3, 14).put('giant_footprint', -6, -4).put('lunar_crater', 6, -24).put('lunar_crater', -4, -27).put('moon_scraper', 12, -10, 1).put('corpse', 9, -8).put('corpse', 7, 2, 1).put('corpse', -11, 9).put('nest', -9, -12).put('crate', 10, 4).scatter('boulder', 9), { role: 'deep', minDepth: 5, doc: true, features: { ...OUT, fog: 0.3 } }),
  ],
  loot: stock(['crate', 'barrel', 'locker', 'desk', 'cabinet', 'toolbox', 'kitchen', 'suitcase', 'nest', 'medkit'], {
    crate: [['food.canned_meat', 8], ['food.mre', 5], ['component.scrap', 12, 0, 1, 3], ['component.filter', 4]], barrel: [['power.fuel_can', 9], ['junk.minerals', 6]], locker: [['component.filter', 7, 0, 1, 2], ['tool.rope', 5], ['weapon.ice_axe', 2, 1]], toolbox: [['component.motor', 6], ['weapon.hammer', 5]], desk: [['junk.keycard', 5], ['research.document_page', 12]], nest: [['junk.minerals', 6]],
  }),
  spawns: [
    { entity: 'entity.moon_mite', weight: 6, minDepth: 1, max: 6, when: 'always' }, { entity: 'entity.mangled', weight: 1.4, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.observer', weight: 1.2, minDepth: 3, max: 1, when: 'always' }, { entity: 'entity.stalker', weight: 1, minDepth: 5, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_24', docs: 10, hint: 'There is a painting of the Moon in the hotel, Level 5, with a piece chipped out of it. A cabinet on Level 40 pays out the same grey lumps as prizes.' },
  killEvent: { id: 'kill.level_24', text: 'The Sun is switched off. In the quiet you can hear somebody very large put down a brush.' },
  radio: 'clear', megCache: 0.3, outpost: 0.35, scarcity: 0.4,
  canonNote: 'A plastic model of the solar system at full scale, seen from a Moon coated in thick grey lead paint, with ordinary gravity, solvent mists, dust storms, a mine with a bad record and its replacement. Harmless outsized dust mites live on it, and an enormous person brings the weather. The figures at depth, and whatever is left of the first shift, are THRESHOLD\'s.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-24',
};
