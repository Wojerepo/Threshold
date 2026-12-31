import type { FloorDef } from '@threshold/shared';
import { anomaly, roomsFor, stock, type RoomBuilder } from '../../floors/helpers.ts';

const room = roomsFor(35), WARM = 0xffb464, GREEN = 0x58f0a0, BLUE = 0x5a90ff;
/** Columns on a six metre grid, with one lamp to a bay: mostly warm, some green, some blue. */
const deck = (b: RoomBuilder, tint = 3, skip: (x: number, z: number) => boolean = () => false) => {
  const nx = Math.floor((b.w - 4) / 7), nz = Math.floor((b.d - 4) / 7);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = (i - (nx - 1) / 2) * 7, z = (j - (nz - 1) / 2) * 7; if (!skip(x, z)) b.grid('deck_column', [x], [z]); }
  let k = 0; for (let x = -b.w / 2 + 4.5; x < b.w / 2 - 2; x += 8.6) for (let z = -b.d / 2 + 4.5; z < b.d / 2 - 2; z += 8.6, k++) { const c = k % tint === 1 ? (k % 2 ? GREEN : BLUE) : WARM; b.light(x, z, { kind: 'sodium', color: c, intensity: c === WARM ? 0.95 : 0.85, ...(k % 7 === 5 ? { flicker: 0.5 } : {}) }); }
  return b;
};
/** Two bays, back to a wall. */
const bays = (b: RoomBuilder, wall: 'n' | 's' | 'e' | 'w', from: number, to: number) => { b.along(wall, 'bay_stencil', from, to, 5.05); return b; };

export const level_35: FloorDef = {
  id: 'floor.level_35', number: 35, name: 'Level 35', subtitle: 'An Empty Car Park', status: 'active',
  summary: 'Six floors of parking and almost nothing parked. The lamps are amber, except where they are green or blue. If you find a vehicle, find out which one it is before you open the door.',
  danger: 2, techEra: 'Municipal concrete, 1970s, with later vehicles',
  palette: { wall: 0x9a988c, wall2: 0x5c7a80, floor: 0x54545a, ceiling: 0x7c7a72, trim: 0xc8a030, accent: 0x2f7a8c, light: WARM, fog: 0x2e2a22, fogDensity: 0.02, ambient: 0.24, grade: { tint: 0xfff0dc, sat: 1.18, contrast: 1.12 }, wallTex: 'concrete', floorTex: 'asphalt', ceilTex: 'concrete' },
  ambience: { hum: 0.5, hvac: 0.25, drip: 0.3, wind: 0.15, machinery: 0.1, water: 0, tone: 58, reverb: 0.85, footstep: 'asphalt', oneshots: ['distant_steps', 'siren', 'knock', 'elevator', 'creak'] },
  quirks: [], rooms: { min: 18, max: 25 }, runSeconds: 1260, powerCost: 30,
  modules: [
    room('threshold', 'Level C', [18, 18, 3], 'n0 s0 e5', b => deck(bays(b, 'w', -5, 6), 4).put('pay_station', 4.6, 7.6, 2).put('barrier_arm', 5.6, -5.6).put('trash_can', 6.4, 7.8), { role: 'threshold' }),
    room('empty_deck', 'Nobody Parks Here', [32, 26, 3], 'n0 s0 w0', b => deck(bays(bays(b, 'e', -9, 10), 'n', -12.6, 13), 3).put('car', 12.4, 4, 3).put('barrel', -14.6, 11.6).put('crate', -14, -11.8), { doc: true, weight: 1.9 }),
    room('ramp', 'Up to the Same Floor', [20, 24, 3], 'n-6 s0 e6', b => deck(b.put('deck_ramp', 3.4, -4.4), 3, (x, z) => Math.abs(x - 3.4) < 3.6 && Math.abs(z + 4.4) < 5).put('barrier_arm', 3.2, 1.2).put('dumpster', -8.6, 4, 1).put('toolbox', -8.8, 8), { doc: true, weight: 1.6 }),
    room('hearse_bay', 'Reserved', [18, 16, 3], 's0 e3', b => bays(b, 'w', -5, 6).put('hearse', -5.6, -3.2, 1).put('deck_column', 1.8, -3.4).put('deck_column', 1.8, 3.6).put('plant', -8.4, -7.2).put('plant', -8.4, 0.4).light(-5, -3.2, { kind: 'sodium', color: BLUE, intensity: 1.2 }).light(4, 3, { kind: 'sodium', color: WARM }).light(4, -5, { kind: 'sodium', color: WARM, flicker: 0.6 }), { weight: 1.1, minDepth: 1 }),
    room('school_run', 'The School Run', [22, 20, 3], 'n-6 s-6', b => bays(b, 'w', -7, 8).put('yellow_coach', 4.6, 0).put('deck_column', -2.4, -3.6).put('deck_column', -2.4, 3.6).put('suitcase', 1.6, 5.4).put('suitcase', 2, 6.2, 1).put('suitcase', 7.4, -5).light(4, -7.6, { kind: 'sodium', color: GREEN, intensity: 1.0 }).light(8.6, 3, { kind: 'sodium', color: GREEN, intensity: 0.8 }).light(-7, 0, { kind: 'sodium', color: WARM }).light(-1, 7.6, { kind: 'sodium', color: WARM, flicker: 0.4 }), { weight: 1.2, minDepth: 1, doc: true }),
    room('called_out', 'Called Out', [20, 18, 3], 'n0 w4 e-4', b => bays(b, 's', -7.4, 8).put('aid_van', 5.4, 3.4, 3).put('hospital_bed', 1, 2.6, 1).put('medkit_wall', -4, 8.9, 2).put('deck_column', -4, -3).put('deck_column', 4, -3).light(-5, 2, { kind: 'sodium', color: WARM }).light(5, -4, { kind: 'sodium', color: BLUE, intensity: 0.9 }).light(-5, -6, { kind: 'sodium', color: WARM }), { weight: 1.2 }),
    room('stairwell', 'Stairwell, Any Floor', [5, 12, 3], 'n0 s0', b => b.put('stairs_nowhere', -1.5, -2.6).wall('e', 'graffiti', [-2, 3]).wall('w', 'electrical_panel', 3).put('extinguisher', 2.2, -4.6, 3, { y: 0.7 }).light(0, -4, { kind: 'bulb', color: GREEN, intensity: 0.9 }).light(0, 3.4, { kind: 'bulb', color: 0xfff0d8, flicker: 0.5 }), { weight: 1.1 }),
    room('ticket_office', 'Ticket Office', [8, 7, 2.6], 's0 w1', b => b.deskAt('n', -1.6).wall('n', 'filing_cabinet', [0.4, 0.95]).wall('e', 'locker', [-1.6, -1]).wall('e', 'corkboard', 1.4).wall('n', 'corkboard', 2.6).put('chair', 2.4, 1.8, 3).put('pay_station', -3.2, -3.1).lit(1, 1, { kind: 'panel', color: 0xf0f4e0 }), { weight: 0.9 }),
    room('long_ramp', 'One Way', [8, 34, 3], 'n0 s0', b => { for (let z = -12; z <= 12; z += 6) b.put('deck_column', z % 12 ? -3.4 : 3.4, z); for (let i = 0; i < 5; i++) b.light(0, -14 + i * 7, { kind: 'sodium', color: [WARM, GREEN, WARM, BLUE, WARM][i], intensity: 0.95 }); return b.put('barrier_arm', -2, 8.8).wall('e', 'graffiti', [-6, 7]).put('trash_can', 3.4, -9).put('barrel', -3.4, 3); }, { weight: 1.4 }),
    room('wardens', 'Double Parked', [20, 18, 3], 'n0 s0', b => deck(b, 5).put('meg_crate', -7, -5).put('meg_crate', -7, -3.8).put('meg_table', -7, 3.6, 1).put('field_tent', 7, 4, 3).put('generator', 8.6, -4, 3).put('car', 6.6, -6.4, 1).put('campfire', 5.4, 0.6).wall('w', 'meg_banner', 0.6), { role: 'outpost', minDepth: 2 }),
    room('bay_zero', 'Bay 000', [16, 16, 3], 'n0 s0', b => bays(b, 'w', -5, 5).put('anomaly_clock', -7.9, 0, 1, anomaly('wrong_clock')).put('chair', -5.6, 0, 1).light(-4.6, 0, { kind: 'sodium', color: BLUE, intensity: 1.2 }).light(4, 5, { kind: 'sodium', color: WARM }).light(4, -5, { kind: 'sodium', color: GREEN, intensity: 0.7 }), { role: 'anomaly', minDepth: 2 }),
    room('it_fills', 'It Fills Up', [34, 30, 3], 'n0 s0 e0', b => { for (const [x, z, r] of [[-13, -10, 1], [-13, -4, 1], [-13, 3, 1], [-13, 9, 3], [-6.4, -9, 1], [-6.4, -2.4, 3], [-6.4, 4.4, 1], [-6.4, 11, 1], [6.6, -11, 3], [6.6, -4.8, 1], [6.8, 6, 1], [6.8, 12, 3], [13, -9, 1], [13.4, 7, 1]] as const) b.put('car', x, z, r); return deck(b.put('corpse', 2.2, 5).put('corpse', -2.4, -6, 1).put('nest', 13, 12), 2, (x, z) => b.props.some(p => p.kind === 'car' && Math.abs(p.x - x) < 3 && Math.abs(p.z - z) < 1.8)); }, { role: 'deep', minDepth: 5, features: { fog: 0.25 } }),
  ],
  loot: stock(['car', 'medkit', 'crate', 'barrel', 'suitcase', 'toolbox', 'desk', 'cabinet', 'locker', 'nest'], {
    car: [['power.fuel_can', 11], ['junk.license_plate', 10], ['component.motor', 3], ['tool.flashlight', 4], ['component.electronics', 4]], medkit: [['medical.adrenaline', 4], ['medical.splint', 5], ['medical.painkillers', 7]], toolbox: [['weapon.pipe_wrench', 8], ['component.motor', 5]], suitcase: [['junk.toy', 8], ['food.apple', 6], ['tool.chalk', 5]],
  }),
  spawns: [
    { entity: 'entity.smiler', weight: 2, minDepth: 3, max: 1, when: 'dark' }, { entity: 'entity.faceling', weight: 2.6, minDepth: 1, max: 2, when: 'always' }, { entity: 'entity.duller', weight: 2.2, minDepth: 1, max: 1, when: 'always' }, { entity: 'entity.deathmoth_male', weight: 2, minDepth: 1, max: 3, when: 'always' }, { entity: 'entity.hound', weight: 1, minDepth: 4, max: 1, when: 'late' },
  ],
  unlock: { key: 'item.key.level_35', docs: 9, hint: 'A parking stub. The sewers of Level 34 share a wall with the car park and it is a poor wall. Level 1 has a few in its lockers, and the long stay on Level 361 has the machine.' },
  killEvent: { id: 'kill.level_35', text: 'Somewhere above, an engine starts. Then one on this floor. Headlamps come on in bays that were empty when you walked through them.' },
  radio: 'clear', megCache: 0.35, outpost: 0.3, scarcity: 0.4,
  canonNote: 'A six floor concrete garage, finite, with a dark drop outside it. The light is mostly warm with dimmer green and blue mixed in. Vehicles are rare and each does something different to whoever gets in: the ambulance and the army truck take people elsewhere, the hearse should be left alone, and the school bus laughs and has Smilers in it. Going near an exit makes the place fill with cars. In THRESHOLD the vehicles can be searched and one can be hidden in, but none of them goes anywhere.',
  wikiUrl: 'https://backrooms-wiki.wikidot.com/level-35',
};
