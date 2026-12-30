/** Armour. It stops things, and it weighs what it weighs. Nobody's uniform: plain cloth, plain plate, no badges. */
import type { ItemDef, Rarity, WearDef } from '@threshold/shared';
import { item, req } from './items.ts';

const C = 'item.component.', CLOTH = `${C}cloth`, SCRAP = `${C}scrap`, TAPE = `${C}tape`, FAST = `${C}fasteners`, GLASS = `${C}glass`;
const FL = '1 2 4 9 11';
const a = (slug: string, name: string, slot: WearDef['slot'], kg: number, value: number, rarity: Rarity, size: [number, number], wear: Omit<WearDef, 'slot' | 'model'>, salvage: Record<string, number>, loot: [string, number, number?], description: string, rc?: [number, number]): ItemDef =>
  item(`item.gear.${slug}`, name, 'gear', kg, value, rarity, description, { size, floors: FL, loot, ...(rc ? { req: req(rc[0], rc[1]) } : {}), wear: { slot, model: slug, ...wear }, salvage });

export const ARMOUR: ItemDef[] = [
  // bodies
  a('vest_soft', 'Soft Vest', 'body', 3.2, 95, 'uncommon', [3, 3], { armor: 0.16, cold: 0.12, thirst: 1.05, speed: 0.99 }, { [CLOTH]: 4, [TAPE]: 1 }, ['armory locker meg car', 0.35, 1], 'Layered cloth panels over a shirt somebody ironed. It stops small arguments.', [8, 220]),
  a('vest_plate', 'Plate Vest', 'body', 9, 210, 'epic', [3, 4], { armor: 0.32, cold: 0.12, thirst: 1.2, speed: 0.9, noise: 1.12 }, { [CLOTH]: 3, [SCRAP]: 5, [FAST]: 2 }, ['armory locker meg', 0.14, 3], 'Two plates, front and back, and three pouches for things you have run out of. The front plate has a dent. The back one has two.'),
  a('flak_jacket', 'Flak Jacket', 'body', 5.5, 120, 'rare', [3, 4], { armor: 0.22, cold: 0.22, heat: 0.05, thirst: 1.12, speed: 0.95, noise: 1.06 }, { [CLOTH]: 5, [SCRAP]: 1 }, ['armory locker crate car', 0.25, 2], 'Canvas, quilted in blocks, with a high collar. Somebody has written the number of days left on the shoulder and crossed them all off.'),
  a('suit_riot', 'Riot Suit', 'body', 10.5, 240, 'epic', [4, 5], { armor: 0.36, cold: 0.3, heat: 0.2, sealed: 0.1, thirst: 1.35, speed: 0.84, noise: 1.25, sanity: 0.95 }, { [CLOTH]: 4, [SCRAP]: 4, [TAPE]: 2 }, ['armory locker', 0.1, 4], 'Hard shells strapped over black cloth, shin to shoulder. You are very hard to hurt and even harder to hide.'),
  // heads: the breathing gear always shows below
  a('helmet_steel', 'Steel Helmet', 'headwear', 1.4, 45, 'uncommon', [2, 2], { armor: 0.13, noise: 1.04, thirst: 1.02 }, { [SCRAP]: 3, [CLOTH]: 1 }, ['armory locker crate car corpse', 0.45], 'One pressing of steel, a leather liner, a net to keep the leaves in. It has also been a wash basin.', [10, 110]),
  a('helmet_ballistic', 'Ballistic Helmet', 'headwear', 1.5, 140, 'rare', [2, 2], { armor: 0.18, thirst: 1.03 }, { [SCRAP]: 2, [CLOTH]: 2 }, ['armory locker meg', 0.2, 2], 'Moulded shell, rails at the sides, pads that remember a different head.'),
  a('helmet_riot', 'Riot Helmet', 'headwear', 2, 125, 'rare', [2, 3], { armor: 0.21, thirst: 1.08, noise: 1.05, sanity: 1.03 }, { [SCRAP]: 2, [GLASS]: 1, [CLOTH]: 1 }, ['armory locker', 0.2, 2], 'A clear visor, a neck skirt, a scratch at eye level where something was sure of itself.'),
  // hands, feet, and the bits between
  a('gauntlets_plate', 'Armoured Gauntlets', 'hands', 0.7, 65, 'rare', [2, 1], { armor: 0.07, heat: 0.05 }, { [CLOTH]: 1, [SCRAP]: 1 }, ['armory locker meg', 0.35, 1], 'Plated over the knuckles and up the wrist. Good for doors that open the wrong way.'),
  a('boots_combat', 'Combat Boots', 'feet', 1.9, 48, 'uncommon', [2, 2], { armor: 0.05, cold: 0.06, noise: 1.05 }, { [CLOTH]: 1, [SCRAP]: 1 }, ['armory locker car corpse', 0.45], 'Laced to the shin, buckled over that. They were polished once, by someone with nothing else to do.', [12, 105]),
  a('shin_guards', 'Knee and Shin Guards', 'accessory', 1.5, 55, 'uncommon', [2, 2], { armor: 0.08, speed: 0.98, noise: 1.06 }, { [SCRAP]: 2, [CLOTH]: 1 }, ['armory locker crate', 0.4], 'Hard caps and long shells, buckled behind the calf. Most of what is down there comes at you from down there.', [10, 115]),
  a('neck_guard', 'Neck Guard', 'accessory', 0.8, 60, 'rare', [2, 1], { armor: 0.06, cold: 0.05, thirst: 1.04 }, { [CLOTH]: 2, [SCRAP]: 1 }, ['armory locker meg', 0.3, 1], 'A stiff collar with a plate at the throat. You will find you look over your shoulder with your whole body.'),
];
