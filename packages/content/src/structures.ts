import type { FurnitureDef, ItemDef, PropKind } from '@threshold/shared';
import { furn } from './furniture.ts';

const C = 'item.component.';
const SCRAP = `${C}scrap`, WIRE = `${C}wiring`, WOOD = `${C}wood`, CLOTH = `${C}cloth`, ELEC = `${C}electronics`, BOLT = `${C}fasteners`, GLASS = `${C}glass`, TAPE = `${C}tape`, FILTER = `${C}filter`, MOTOR = `${C}motor`;
type Build = NonNullable<FurnitureDef['build']>;
/** Pieces put up in place from the build menu. They can still be unbolted and moved, at a loss. */
const b = (slug: string, name: string, prop: PropKind, kg: number, group: Build['group'], tier: number, cost: Record<string, number>, effect: string, description: string, x: Partial<FurnitureDef> & { blueprint?: string } = {}): ItemDef => {
  const { blueprint, ...f } = x;
  const salvage = Object.fromEntries(Object.entries(cost).map(([k, n]) => [k, Math.max(1, Math.floor(n * 0.6))]));
  return { ...furn(slug, name, prop, kg, 0, 'common', effect, description, { ...f, salvage, unique: true, build: { group, tier, cost, ...(blueprint ? { blueprint: `item.blueprint.${blueprint}` } : {}) } }), sourceFloors: [] };
};
export const STRUCTURES: ItemDef[] = [
  // structure
  b('wall.plank', 'Plank Wall', 'build_wall', 60, 'structure', 0, { [WOOD]: 3, [BOLT]: 2 }, 'A solid partition. Makes a room out of a corner.', 'Mismatched boards on a welded frame. The gaps have been stuffed with whatever was going.', { structure: 'wall', twoPlayer: true }),
  b('wall.door', 'Framed Doorway', 'build_wall_door', 50, 'structure', 0, { [WOOD]: 3, [BOLT]: 2, [SCRAP]: 1 }, 'A partition you can walk through.', 'The frame is square. You checked it four times, because nothing else here is.', { structure: 'door', twoPlayer: true }),
  b('wall.window', 'Wire-Glass Wall', 'build_wall_window', 55, 'structure', 1, { [WOOD]: 2, [GLASS]: 2, [BOLT]: 2 }, 'A partition that lets the light through.', 'Office glazing with wire in it. Somebody has written BACK SOON on the other side.', { structure: 'wall', twoPlayer: true }),
  b('wall.mesh', 'Mesh Cage Panel', 'build_wall_mesh', 24, 'structure', 1, { [SCRAP]: 4, [BOLT]: 2 }, 'A see-through cage wall, for the generator or for peace of mind.', 'Warehouse mesh on angle iron. Hums very slightly when the lights are on.', { structure: 'wall' }),
  b('wall.sandbag', 'Sandbag Line', 'build_wall_sandbag', 90, 'structure', 1, { [CLOTH]: 4, [SCRAP]: 2 }, 'Waist-high cover. Things that get in go round it.', 'Filled with carpet, mostly. There is no sand here.', { structure: 'wall', twoPlayer: true }),
  b('partition.tarp', 'Tarp Partition', 'tarp_partition', 5, 'structure', 0, { [CLOTH]: 3, [TAPE]: 1 }, 'Cheap privacy on a rope.', 'It moves when there is no draught. You have decided that is the generator.', { structure: 'wall', sanity: 0.1 }),
  b('pillar.prop', 'Timber Prop', 'build_pillar', 22, 'structure', 0, { [WOOD]: 2, [SCRAP]: 1 }, 'Holds the ceiling where it is. Makes a breach less likely.', 'A mine prop on a steel jack. Tighten it a quarter turn every morning.', { structure: 'pillar' }),
  b('floor.wood', 'Board Floor', 'build_floor_wood', 18, 'structure', 0, { [WOOD]: 2 }, 'Warm underfoot. A little comfort.', 'Pallet boards, planed on the side that shows.', { structure: 'floor', sanity: 0.15 }),
  b('floor.tile', 'Tiled Floor', 'build_floor_tile', 26, 'structure', 1, { [GLASS]: 1, [SCRAP]: 1, [TAPE]: 1 }, 'Easy to hose down.', 'Lifted from the pools. They are always a bit damp.', { structure: 'floor' }),
  b('floor.metal', 'Deck Plate', 'build_floor_metal', 34, 'structure', 1, { [SCRAP]: 3 }, 'Chequer plate for the workshop.', 'Loud, which is the idea. Nothing crosses it quietly.', { structure: 'floor' }),
  // power
  b('generator.large', 'Diesel Generator', 'generator_large', 95, 'power', 2, { [MOTOR]: 2, [SCRAP]: 8, [WIRE]: 5, [ELEC]: 2 }, 'Makes 28 units a minute. A 60-unit tank lasts about an hour and a half.', 'Painted green by a government that has never existed.', { twoPlayer: true, generation: 28, fuelPerMin: 0.65, fuelCap: 60, blueprint: 'battery_bank' }),
  b('battery.shelf', 'Battery Shelf', 'battery_shelf', 16, 'power', 0, { [SCRAP]: 3, [WIRE]: 2 }, 'Stores 50 more units. Needs a cable.', 'Six torch batteries, a car battery, and a great deal of tape.', { capacity: 50 }),
  b('generator.pedal', 'Pedal Generator', 'pedal_generator', 24, 'power', 0, { [SCRAP]: 4, [WIRE]: 2, [BOLT]: 2 }, 'Nine units for nine seconds of hard work. No fuel, no cable.', 'Half a bicycle. The other half is on another level, still going.', { station: 'crank' }),
  b('switch.wall', 'Wall Switch', 'wall_switch', 0.5, 'power', 0, { [WIRE]: 1, [SCRAP]: 1 }, 'One click for every lamp within seven metres.', 'Up is on. Down is also on, for about a second, and then it is off.', { hang: true, station: 'switch' }),
  b('sensor.motion', 'Motion Sensor', 'motion_sensor', 0.4, 'power', 1, { [ELEC]: 1, [WIRE]: 1 }, 'Lamps within seven metres only use power while somebody is near.', 'Its red eye blinks when it sees you. Sometimes it blinks when it does not.', { hang: true, station: 'sensor' }),
  b('relay.starter', 'Auto-Start Relay', 'auto_starter', 4, 'power', 1, { [ELEC]: 1, [WIRE]: 3, [SCRAP]: 2 }, 'Rests the generators when the bank is full, and starts them again at a third.', 'It clicks, thinks about it, and pulls the cord for you.', { hang: true, station: 'starter' }),
  b('relay.shedder', 'Load Shedder', 'load_shedder', 4, 'power', 1, { [ELEC]: 1, [WIRE]: 2, [SCRAP]: 2 }, 'When the bank falls to a quarter it cuts radios, televisions and trays, and keeps the cold running.', 'Four brass contacts and a firm idea of what matters.', { hang: true, station: 'shedder' }),
  // light
  b('lamp.tube', 'Low-Energy Tube', 'tube_lamp', 1.5, 'light', 1, { [GLASS]: 1, [ELEC]: 1 }, 'As bright as a ceiling lamp on a quarter of the power.', 'It takes a moment to decide to come on.', { hang: true, draw: 0.15, light: { color: 0xf2f6ff, intensity: 1.0, range: 7 } }),
  b('lamp.ceiling', 'Enamel Ceiling Lamp', 'ceiling_lamp', 3, 'light', 0, { [SCRAP]: 1, [WIRE]: 1, [GLASS]: 1 }, 'Hard, warm light over one spot.', 'A dented enamel shade on a length of chain.', { hang: true, draw: 0.6, light: { color: 0xffc98a, intensity: 1.1, range: 7 } }),
  b('lamp.wall', 'Bulkhead Lamp', 'wall_lamp', 2, 'light', 0, { [SCRAP]: 1, [WIRE]: 1 }, 'A caged lamp for a wall.', 'The cage is to protect the bulb. Probably.', { hang: true, draw: 0.4, light: { color: 0xffb870, intensity: 0.7, range: 5 } }),
  b('lamp.string', 'String Lights', 'string_lights', 1, 'light', 0, { [WIRE]: 2, [GLASS]: 1 }, 'Weak light, strong comfort.', 'Eleven bulbs. Twelve sockets.', { hang: true, draw: 0.3, sanity: 0.5, light: { color: 0xffb060, intensity: 0.45, range: 4.5 } }),
  // storage
  b('crate.foot', 'Footlocker', 'footlocker', 16, 'storage', 0, { [WOOD]: 2, [BOLT]: 1 }, '6x3 storage at the end of a bunk.', 'Stencilled with a name, painted out, stencilled with yours.', { storage: { w: 6, h: 3, kind: 'general' } }),
  b('crate.ammo', 'Ammunition Crate', 'ammo_crate', 12, 'storage', 0, { [SCRAP]: 2, [WOOD]: 1 }, '5x2 storage for small heavy things.', 'Rope handles, felt lining. Overqualified for what is in it.', { storage: { w: 5, h: 2, kind: 'general' } }),
  b('rack.weapon', 'Weapon Rack', 'gun_rack', 18, 'storage', 1, { [WOOD]: 3, [SCRAP]: 2 }, '8x4 storage for long tools and weapons.', 'Built for rifles. Mostly holds pipes.', { storage: { w: 8, h: 4, kind: 'general' } }),
  b('cabinet.medical', 'Medical Cabinet', 'medical_cabinet', 20, 'storage', 1, { [SCRAP]: 3, [GLASS]: 1 }, '4x4 storage. Treating yourself nearby is a small comfort.', 'White enamel, one hinge, no questions.', { storage: { w: 4, h: 4, kind: 'general' }, sanity: 0.2 }),
  b('stand.gear', 'Gear Stand', 'gear_stand', 9, 'storage', 0, { [WOOD]: 2, [SCRAP]: 1 }, 'Holds a suit, a mask and everything that goes with it. 5x6.', 'A mannequin of pipe and broom handle. Turn it to face the wall at night.', { station: 'gearstand', storage: { w: 5, h: 6, kind: 'general' } }),
  // living
  b('bed.bunk', 'Bunk Bed', 'bunk_bed', 48, 'living', 0, { [WOOD]: 4, [CLOTH]: 3, [BOLT]: 3 }, 'Sleeps two. Restores composure and strength.', 'Top bunk is warmer. Bottom bunk is nearer the door. Choose.', { twoPlayer: true, station: 'bed', sanity: 0.5 }),
  b('stove.wood', 'Wood Stove', 'wood_stove', 70, 'living', 1, { [SCRAP]: 7, [BOLT]: 3 }, 'Cooks without power and takes the chill off the whole base.', 'The flue goes up through the ceiling and out into something that draws well.', { twoPlayer: true, station: 'stove', sanity: 0.9, light: { color: 0xff8a3c, intensity: 0.7, range: 4.5 } }),
  b('kitchen.unit', 'Kitchen Unit', 'kitchen_unit', 40, 'living', 1, { [WOOD]: 4, [SCRAP]: 2, [BOLT]: 2 }, '6x3 dry storage and a hotplate. Needs power to cook.', 'A real worktop, with a ring where someone put down a hot pan, once, for ever.', { twoPlayer: true, station: 'stove', draw: 3, storage: { w: 6, h: 3, kind: 'shelf' } }),
  b('tank.water', 'Rain Tank', 'water_tank', 38, 'living', 1, { [SCRAP]: 5, [FILTER]: 1, [TAPE]: 1 }, 'Collects clean water slowly. No power needed.', 'There is no rain. It fills anyway.', { station: 'watercooler', sanity: 0.1 }),
  b('shower.stall', 'Decontamination Shower', 'shower', 44, 'living', 2, { [SCRAP]: 5, [FILTER]: 1, [MOTOR]: 1, [GLASS]: 1 }, 'Washes off sickness and a surprising amount of dread.', 'Lukewarm, orange for the first ten seconds, wonderful.', { twoPlayer: true, station: 'shower', draw: 1.5, sanity: 0.3 }),
  b('scrubber.air', 'Air Scrubber', 'air_scrubber', 46, 'living', 2, { [FILTER]: 3, [MOTOR]: 1, [SCRAP]: 4, [WIRE]: 2 }, 'Clean air. Everyone at home recovers faster, and masks refill beside it.', 'It breathes in for four seconds and out for five.', { station: 'purifier', draw: 2.5, sanity: 0.6, blueprint: 'purifier_unit' }),
  b('radio.station', 'Listening Post', 'radio_station', 30, 'living', 2, { [ELEC]: 4, [WIRE]: 3, [WOOD]: 2 }, 'Voices, music, and now and then a warning.', 'Four receivers. One is not plugged in, and it is the best of them.', { station: 'radio', draw: 1.2, sanity: 0.8 }),
  b('board.map', 'Map Board', 'map_board', 8, 'living', 0, { [WOOD]: 1, [CLOTH]: 1 }, 'Pins, string, and the illusion of a plan.', 'Every map on it is accurate. None of them agree.', { hang: true, station: 'map', sanity: 0.3 }),
  // work
  b('bench.heavy', 'Heavy Workbench', 'workbench_heavy', 85, 'work', 1, { [WOOD]: 5, [SCRAP]: 6, [BOLT]: 5 }, 'Vise, grinder, tool board. Crafts a third faster and repairs better.', 'You could rebuild an engine on it. You could rebuild most things on it.', { twoPlayer: true, station: 'bench', storage: { w: 6, h: 2, kind: 'general' }, blueprint: 'joinery' }),
  b('bench.electronics', 'Electronics Bench', 'electronics_bench', 42, 'work', 2, { [ELEC]: 3, [WIRE]: 4, [WOOD]: 3, [GLASS]: 1 }, 'Develops footage in a third of the time.', 'An oscilloscope draws the same slow face, over and over.', { twoPlayer: true, station: 'research', draw: 1.2, storage: { w: 4, h: 2, kind: 'general' } }),
  b('still.water', 'Still', 'distillery', 40, 'work', 1, { [SCRAP]: 4, [GLASS]: 3, [TAPE]: 1 }, 'Turns dirty water clean without power.', 'Copper coil, glass jars, a drip like a slow clock.', { twoPlayer: true, station: 'purifier' }),
];
