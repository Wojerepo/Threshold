/**
 * Rooms soldiers left behind. Any level can have one, now and then: whoever they were, they came through here too, and
 * they went on without their things. Never a banner and never a badge, because nobody has found out whose army it was.
 * Every floor gets two of the five, by its number, so the same place always has the same kind of company.
 */
import type { FloorDef, LootEntry, RoomModuleDef } from '@threshold/shared';
import { roomsFor, type RoomBuilder } from './floors/helpers.ts';

/** What is on the shelves and in the bags, next to the guns: clothes, armour, things to eat, things to mend with. */
export const KIT: LootEntry[] = ([
  ['gear.jacket_field', 5], ['gear.boots_combat', 5], ['gear.helmet_steel', 5], ['gear.mask_surplus', 5], ['gear.vest_soft', 3.5], ['gear.flak_jacket', 3], ['gear.shin_guards', 3], ['gear.neck_guard', 2.5],
  ['gear.gauntlets_plate', 2.5], ['gear.helmet_ballistic', 2], ['gear.vest_plate', 1], ['gear.helmet_riot', 1], ['gear.poncho', 2.5], ['gear.filter', 6, 1, 2], ['pack.backpack_hiker', 1.5], ['pack.rig_basic', 2.5],
  ['food.mre', 12, 1, 3], ['food.ration_chocolate', 9, 1, 3], ['food.canned_beans', 5, 1, 2], ['water.canteen', 9], ['medical.field_dressing', 7, 1, 2], ['medical.tourniquet', 4], ['medical.painkillers', 4], ['medical.first_aid', 2.5],
  ['tool.gun_oil', 5], ['tool.angle_lamp', 5], ['tool.repair_kit', 2.5], ['tool.rope', 4], ['tool.glowstick', 6, 3, 8], ['tool.extender', 2.5], ['power.battery', 7, 1, 2], ['component.cloth', 5, 1, 3],
  ['weapon.entrenching_tool', 3.5], ['weapon.trench_knife', 3], ['ammo.pistol', 5, 4, 12], ['ammo.shells', 4, 2, 6], ['ammo.carbine', 3, 6, 16], ['junk.dog_tags', 5], ['junk.medal', 1.2], ['research.map_case', 2.2],
] as [string, number, number?, number?][]).map(([id, weight, min = 1, max = min]) => ({ id: `item.${id}`, weight, min, max }));

const LAMP = { kind: 'bulb', intensity: 1.1, color: 0xffd08a } as const;
type Make = (room: ReturnType<typeof roomsFor>) => RoomModuleDef;
const opts = (slug: string) => ({ role: 'arms' as const, minDepth: 2, subject: `archive.room.${slug}` });
const bedroll = (b: RoomBuilder, xs: number[], z: number) => { for (const x of xs) b.put('shore_cot', x, z); return b; };

export const ARMS_ROOMS: Record<string, Make> = {
  /** A cage of rifles, all counted, and the count is wrong. */
  arms_cage: room => room('arms_cage', 'Rifle Store', [9, 8, 3], 's-2.6 e2', b => b.wall('n', 'arms_locker', [-3.4, -2.2, -1]).wall('n', 'gun_safe', 0.5).wall('n', 'kit_shelf', 2.6).wall('w', 'round_boxes', [-1.8, -0.2]).put('table', 0.6, 0.2).put('field_radio', 2.6, 2.6, 2).put('ammo_crate', 0.4, 0.2, 0, { y: 0.75 }).wall('e', 'kit_bags', -1.4).put('office_chair', 0.4, 1.2, 2).put('papers', -0.4, 1.7).wall('s', 'crate', 0.6).light(0.6, 0.2, LAMP).light(-2.2, -1.6, { ...LAMP, flicker: 0.4 }), opts('arms_cage')),
  /** Clothes for a hundred, folded by one. */
  quartermaster: room => room('quartermaster', 'Quartermaster', [10, 9, 3.2], 'w1 s2.6', b => b.wall('n', 'kit_shelf', [-3.8, -2, -0.2, 1.6]).wall('e', 'kit_shelf', [-1.8, 0]).put('sandbag_wall', -1.2, 0.4).put('sandbag_wall', 1.3, 0.4).wall('n', 'gun_safe', 3.6).wall('e', 'kit_bags', 2.2).put('ammo_crate', -3.6, -2.2).put('footlocker', 1.2, 2.8, 2).put('footlocker', -0.1, 2.8, 2).put('papers', -1, 1.6).light(-1.8, -1.8, LAMP).light(2.2, 1.8, LAMP), opts('quartermaster')),
  /** A road block, some way from any road. */
  checkpoint: room => room('checkpoint', 'Checkpoint', [12, 11, 3.4], 'n0 s0', b => b.put('sandbag_wall', -2.9, -0.4).put('sandbag_wall', 3, 0.6).put('sandbag_wall', -4.7, 0.9, 1).put('wire_coil', 3.6, -2.4).put('field_radio', -4.4, 3.4, 1).wall('w', 'arms_locker', -3.2).wall('e', 'round_boxes', 3.4).wall('e', 'kit_bags', 1.9).put('corpse', -2.6, 1.6, 1).put('table', -2.6, 3.6).put('shore_cot', 2.6, 3.9, 1).put('kit_stove', 4.9, -4.4).put('barrel', -5, -4.7).put('papers', 0.6, -1.4).light(-2.6, 3, LAMP).light(3.4, -1, { ...LAMP, flicker: 0.5 }), opts('checkpoint')),
  /** Six beds, made. */
  billet: room => room('billet', 'Billet', [12, 8, 3], 'e0 w0', b => bedroll(b, [-4.6, -2.6, -0.6, 1.4], -2.7).wall('n', 'arms_locker', 3.2).wall('n', 'kit_shelf', 4.9).put('footlocker', -4.6, -1.2).put('footlocker', -2.6, -1.2).put('footlocker', -0.6, -1.2).put('kit_stove', 0.2, 2.6).put('bench', -1.6, 2.4).put('table', 2.6, 2.6).wall('s', 'kit_bags', [-4.2]).wall('s', 'locker', [4.4, 5]).put('papers', 2.6, 1.6).light(-2.8, -0.6, LAMP).light(2.8, 0.6, LAMP), opts('billet')),
  /** Everything ready to go, and a lamp left on for whoever was coming back. */
  dump: room => room('dump', 'Ammunition Point', [10, 10, 3.4], 'n-3 e3', b => b.put('camo_net', 1.2, 0.6).put('round_boxes', -0.6, 0.2).put('round_boxes', 0.9, 0.2, 2).put('round_boxes', 2.4, 0.2).put('kit_bags', 0.6, 2.2, 1).put('ammo_crate', 2.5, 1.7, 1).put('ammo_crate', 2.5, 2.3, 1).wall('w', 'gun_safe', 1.4).wall('w', 'kit_shelf', 3.2).wall('s', 'sandbag_wall', [-1.4, 1.2]).wall('n', 'arms_locker', [1.4, 2.6]).put('oil_heater', -3.6, -0.8).put('corpse', -1.8, 2.8, 1).light(-2.9, 1.2, LAMP).light(1.6, 4, LAMP).light(2.4, -4, { ...LAMP, intensity: 0.5 }), opts('dump')),
};
const DESIGNS = Object.keys(ARMS_ROOMS);

/** The two a level can have. Levels that belong to soldiers already have better than this. */
export function armsRooms(f: Pick<FloorDef, 'number' | 'danger' | 'armsCache' | 'modules'>): RoomModuleDef[] {
  if (f.armsCache === 0 || f.modules.some(m => m.props.some(p => p.kind === 'arms_locker'))) return [];
  const make = roomsFor(f.number), i = f.number % DESIGNS.length; return [i, (i + 2) % DESIGNS.length].map(k => ARMS_ROOMS[DESIGNS[k]!]!(make));
}
