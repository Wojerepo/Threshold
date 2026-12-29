import type { FloorDef } from '@threshold/shared';
import { anomaly, BASE, loot, roomsFor, wiki } from './helpers.ts';

const room = roomsFor(3);

export const level_3: FloorDef = {
  id: 'floor.level_3', number: 3, name: 'Level 3', subtitle: 'Electrical Station',
  status: 'active',
  summary: 'Cramped tunnels around machines nobody runs. The best electronics anywhere, and plenty of company.',
  danger: 4, techEra: '1960s to 1980s substation',
  palette: {
    wall: 0x4b4a4c, wall2: 0x5a352c, floor: 0x3a3839, ceiling: 0x2d2c2e, trim: 0x6e3a2c, accent: 0xe0b03a,
    light: 0xffdba6, fog: 0x2e2927, fogDensity: 0.07, ambient: 0.16,
    grade: { tint: 0xf0d8c8, sat: 0.8, contrast: 1.15 },
    wallTex: 'brick', floorTex: 'grate', ceilTex: 'metal',
  },
  ambience: { hum: 0.8, hvac: 0.2, drip: 0.2, wind: 0.05, machinery: 1, water: 0, tone: 50, reverb: 0.5, footstep: 'metal', oneshots: ['pipe', 'knock', 'distant_steps', 'dog', 'elevator', 'creak'] },
  quirks: ['blackouts'],
  rooms: { min: 24, max: 32 }, runSeconds: 1080, powerCost: 42,
  modules: [
    room('threshold', 'Breaker Vestibule', [9, 9, 3], 'n0 s-2 e1 w-1', b => b
      .wall('n', 'electrical_panel', [-3.6, -2.5, 2.5, 3.6]).wall('s', 'shelf', 1.4).wall('s', 'locker', [2.6, 3.2, 3.8]).pipes('n').pipes('w').put('cable_coil', 3.4, -3.2).put('toolbox', -3.6, 3.8).wall('w', 'barrel', 2.4).wall('e', 'crate', -1.6).put('drain', 0, 0).wall('n', 'exit_sign', 0).wall('s', 'extinguisher', -3.4)
      .lit(2, 2, { kind: 'bulb' }, 4), { role: 'threshold' }),
    room('squeeze', 'Sideways Passage', [3, 11, 2.4], 'n0 s0', b => b
      .part(-1.5, -1.6, -0.4, -1.6).part(0.4, 1.4, 1.5, 1.4).pipes('w').pipes('e', 1.5).wall('w', 'electrical_panel', 3).wall('e', 'pipe_vertical', -3.4).wall('w', 'cable_coil', 0).wall('e', 'vent', 4.4).put('papers', 0, 3).wall('e', 'toolbox', 0).light(0, -3, { kind: 'bulb' }).light(0, 3.6, { kind: 'bulb', flicker: 0.8 }), { doc: true, weight: 1.8, features: { narrow: true, vents: [{ x: 1.4, z: 4.4 }] } }),
    room('cable_run', 'Cable Run', [12, 3.4, 2.6], 'w0 e0 s3', b => b
      .pipes('n').pipes('n', 1.4).wall('n', 'electrical_panel', [-4, -1, 2]).wall('s', 'cable_coil', [-4.6, -3.8]).wall('s', 'locker', [-1.4, -0.8]).wall('s', 'toolbox', 0.6).wall('n', 'pipe_vertical', 4.6).wall('s', 'barrel', 5).lit(3, 1, { kind: 'bulb' }, 2), { weight: 1.5, features: { narrow: true } }),
    room('segmented', 'Room Cut in Quarters', [11, 11, 3], 'n-3 s3 e-3 w3', b => b
      .part(0, -5.5, 0, -3.6).part(0, -1.8, 0, 1.8).part(0, 3.6, 0, 5.5).part(-5.5, 0, -3.6, 0).part(-1.8, 0, 1.8, 0).part(3.6, 0, 5.5, 0)
      .put('machine_block', 1.6, -1.2).wall('n', 'shelf', [1.4, 2.7]).put('crate', -1, -1).stack('crate', -4.8, -1, 2).wall('s', 'workbench', -2.4).wall('s', 'toolbox', -2.4, { y: 0.95 }).put('generator', 1, 1).wall('e', 'barrel', [1, 1.7]).wall('n', 'electrical_panel', -4.6).wall('w', 'cable_coil', 5).pipes('e').light(-3, -3, { kind: 'bulb' }).light(3, -3, { kind: 'bulb', flicker: 0.6 }).light(-3, 3, { kind: 'bulb' }).light(3, 3, { kind: 'bulb' }), { doc: true, weight: 1.3 }),
    room('transformer_hall', 'Transformer Hall', [18, 14, 5], 'n6 s-6 w-3', b => b
      .grid('machine_block', [-5, 0, 5], [-2.4, 2.4]).grid('fence', [-5, 0, 5], [0], 0).wall('n', 'electrical_panel', [-6, -4.8, -3.6, 0, 1.2]).pipes('s').pipes('s', 2).wall('e', 'generator', 1).wall('e', 'locker', [3, 3.6]).wall('s', 'cable_coil', [0, 1, 7]).wall('s', 'toolbox', 3).wall('w', 'extinguisher', 1).wall('e', 'shelf', -3)
      .lit(4, 2, { kind: 'sodium' }, 3), { doc: true, features: { vents: [{ x: 8.6, z: 5 }] } }),
    room('control_room', 'Control Room', [10, 8, 2.8], 'w1.5 s3', b => b
      .deskAt('n', -3.4).deskAt('n', -1.4).deskAt('n', 0.6).wall('n', 'electrical_panel', [2.6, 3.6]).put('machine_block', 3.7, 0, 3).wall('w', 'filing_cabinet', [-1.2, -1.8]).wall('s', 'whiteboard', -1).wall('s', 'water_cooler', 1).wall('s', 'desk', -2.4).put('radio_set', -2.4, 3.6, 2, { y: 0.75 }).put('papers', 0, 1).put('trash_can', 1.8, -3.6).lit(2, 1, {}, 2)),
    room('workshop', 'Electrician\'s Workshop', [10, 9, 3], 'n-3 e2', b => b
      .wall('s', 'workbench', [-3.4, -1.5]).wall('s', 'toolbox', [-3.4, -1.2], { y: 0.95 }).wall('w', 'shelf', [-1, 0.3, 1.6]).wall('n', 'shelf', [0.6, 1.9, 3.2]).put('table', 1.2, 0.4).put('monitor', 1.4, 0.4, 0, { y: 0.75 }).put('chair', 1.2, 1.2, 2).wall('e', 'battery_bank', -1).put('cable_coil', 4, 3.8).put('cable_coil', 3.2, 3.9).wall('e', 'locker', [-2.4, -3])
      .put('desk_lamp', 0.8, 0.3, 0, { y: 0.75 }).lit(2, 2, { kind: 'bulb' }, 4), { weight: 1.1 }),
    room('cold_hall', 'Hall Without Pipes', [4, 16, 3], 'n0 s0 e-4', b => b
      .part(-2, 2, -0.8, 2).wall('w', 'bulkhead', -5).wall('e', 'exit_sign', -4).put('mattress', 1.2, 3).put('corpse', -0.9, 5.6, 0, { chance: 0.5 }).wall('w', 'graffiti', -1).put('papers', 0, -1).wall('w', 'chair', 3.6).wall('e', 'bench', 6).wall('w', 'extinguisher', 7).lit(1, 3, { color: 0xcfe0f0, intensity: 0.6 }, 3), { weight: 0.8, minDepth: 2, features: { fog: 0.2 } }),
    room('lift_shaft', 'Service Lift', [8, 8, 3.4], 's0 e-1.5 n-2', b => b
      .part(0.8, -4, 0.8, -1.4).part(-4, 1.6, -1.6, 1.6).put('door_nowhere', 2.4, -3.8, 0).wall('w', 'crate', [-0.2, 0.9]).stack('crate', -3.4, 3.2, 2).wall('e', 'electrical_panel', 1).wall('s', 'locker', [1.8, 2.4]).wall('s', 'barrel', 3.4).put('toolbox', -2.2, 3.6).pipes('w').put('drain', 1, 1).lit(2, 2, { kind: 'bulb' }, 3)),
    room('turbine', 'Turbine Floor', [20, 16, 6], 'n0 s0 e5 w-5', b => b
      .grid('machine_block', [-6.4, -4.2, 4.2, 6.4], [0]).grid('boiler', [-5.3, 5.3], [4.6]).grid('pillar', [-2.6, 2.6], [-4, 4]).wall('n', 'pipe_vertical', [-8, -4, 4, 8]).pipes('n').pipes('n', 3.5).pipes('s').wall('w', 'electrical_panel', [2, 3, 4]).wall('e', 'workbench', -3).wall('e', 'toolbox', -3, { y: 0.95 }).put('barrel', 8.8, 7.2).put('barrel', 8, 7.4)
      .put('crate', -9, 7).put('drain', 0, 0).put('cable_coil', 1.6, 0.6).lit(4, 3, { kind: 'sodium' }, 4), { weight: 0.9, minDepth: 2, features: { steam: true, vents: [{ x: -9.8, z: 6 }] } }),
    room('locker_row', 'Night Shift Lockers', [8, 6, 2.8], 'w0 e0', b => b
      .along('n', 'locker', -3.4, 3.4, 0.55).along('s', 'locker', -3.4, 0, 0.55).put('bench', 0.4, -0.2).wall('s', 'bed', 2.6).wall('s', 'mattress', 1.2).put('suitcase', 1.4, 1).wall('e', 'medkit_wall', -1.6).lit(2, 1, { kind: 'bulb' }, 2), { minDepth: 1 }),
    room('live_arc', 'The Arc That Stayed', [10, 10, 4], 'n0 w3', b => b
      .put('anomaly_orb', 1.4, 0.6, 0, anomaly('orb')).put('fence', 1.4, -1.2).put('fence', 1.4, 2.4).put('machine_block', 4, 0.6, 3).wall('n', 'electrical_panel', [-3.4, 3]).put('cable_coil', -1, -1).put('cable_coil', 0, 1.6).wall('s', 'shelf', [-1, 0.3]).wall('s', 'crate', 3.4).wall('w', 'barrel', -1.6).put('corpse', -1.4, 0.6, 1).put('toolbox', -0.6, 3)
      .light(1.4, 0.6, { kind: 'glow', color: 0xbcd4ff, intensity: 1.4, range: 9, flicker: 0.5 }), { role: 'anomaly', minDepth: 3 }),
    room('static_closet', 'Relay Closet, Torn', [7, 8, 3], 'e1.5 s-1.5', b => b
      .put('anomaly_tear', 0, -2, 0, anomaly('static_tear')).wall('n', 'electrical_panel', [-2.4, 2.4]).wall('w', 'machine_block', -0.6).wall('e', 'shelf', -2.4).put('monitor', 1.8, -0.4, 3).put('monitor', 2.3, 0.2, 2).put('cable_coil', -0.6, 1).wall('s', 'desk', 1.6).wall('s', 'radio_set', 1.6, { y: 0.75 }).put('papers', 0.6, 0).wall('s', 'locker', 3).light(0, 1.6, { kind: 'bulb', flicker: 0.9 }), { role: 'anomaly', minDepth: 3 }),
    room('main_bus', 'Main Bus Chamber', [17, 16, 6], 'n-5 e4 s0', b => b
      .put('machine_block', 0, -2.4, 1).put('machine_block', -1.4, -2.4, 1).put('machine_block', 1.4, -2.4, 1).put('pillar', -4.4, 1.6).put('pillar', 4.4, 1.6).put('generator', 7.6, -4, 3).put('generator', 7.6, -2.4, 3).wall('w', 'battery_bank', [-2, 0, 2]).wall('n', 'electrical_panel', [-1, 0.2, 1.4, 2.6]).wall('s', 'crate', [-7.6, -6.5]).wall('s', 'shelf', [3, 4.3])
      .put('corpse', 2.4, 1.6).put('corpse', -2.6, 5).put('cable_coil', 0.6, 0.8).put('toolbox', 3, 0.4).pipes('n').pipes('w').lit(2, 2, { kind: 'sodium', intensity: 0.5 }, 2), { role: 'deep', doc: true, minDepth: 5, features: { vents: [{ x: 8.3, z: 7 }, { x: -8.3, z: 6 }] } }),
  ],
  loot: {
    desk: loot(BASE.desk, [['component.electronics', 5], ['blueprint.scanner', 0.8, 3], ['key.level_5', 1.2, 3]]),
    cabinet: loot(BASE.cabinet, [['blueprint.battery_bank', 1.5, 2], ['blueprint.noisemaker', 1.2, 1], ['blueprint.relay', 0.6, 4]]),
    locker: loot(BASE.locker, [['weapon.baton', 2, 1], ['key.level_5', 1.6, 3], ['weapon.extinguisher', 2], ['food.sandwich', 1]]),
    crate: loot(BASE.crate, [['component.wiring', 14, 0, 1, 3], ['component.electronics', 9, 0, 1, 2], ['cable.extension', 4], ['cable.outlet_strip', 3], ['power.generator_part', 4, 1], ['power.fuel_cell', 1, 4], ['food.canned_beans', 4], ['water.almond', 2]]),
    toolbox: loot(BASE.toolbox, [['component.wiring', 15, 0, 1, 3], ['component.electronics', 8, 0, 1, 2], ['weapon.welding_torch', 3, 2], ['cable.extension', 5], ['tool.scanner', 0.6, 4]]),
    medkit: loot(BASE.medkit), barrel: loot(BASE.barrel, [['power.fuel_can', 8]]),
    suitcase: loot(BASE.suitcase), floor: loot(BASE.floor, [['component.wiring', 8]]),
    corpse: loot(BASE.corpse, [['weapon.pistol', 1, 4], ['ammo.pistol', 3, 2, 2, 6], ['key.level_5', 4, 4], ['key.level_2', 2, 3], ['tech.spray', 2]]),
  },
  spawns: [
    { entity: 'entity.hound', weight: 4, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.faceling', weight: 2, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.faceling_hostile', weight: 1.5, minDepth: 4, max: 1, when: 'always' },
    { entity: 'entity.skin_stealer', weight: 2, minDepth: 4, max: 1, when: 'always' },
    { entity: 'entity.stalker', weight: 2, minDepth: 3, max: 1, when: 'late' },
    { entity: 'entity.deathmoth_male', weight: 2.5, minDepth: 2, max: 2, when: 'always' },
    { entity: 'entity.duller', weight: 1.5, minDepth: 3, max: 1, when: 'lowSanity' },
  ],
  unlock: { key: 'item.key.level_3', docs: 7, hint: 'One Level 2 door is always unlocked, but the selector wants a frequency. Maintenance lockers down there still carry it.' },
  killEvent: { id: 'kill.level_3', text: 'The machinery stops all at once, and in the quiet you can hear how close the breathing was.' },
  radio: 'distorted', megCache: 0, outpost: 0, scarcity: 0.4,
  canonNote: 'Thin tunnels, maintenance corridors and arbitrarily divided rooms under constant machinery noise, some too tight to walk through upright. Rated class 4, with hounds, facelings, skin-stealers, stalkers, male deathmoths and dullers. Lifts tend to lead to Levels 4 and 5.',
  wikiUrl: wiki(3),
};
