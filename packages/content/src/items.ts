import type { DeviceDef, ItemDef, LootContainerKind, Rarity, RequisitionDef, UseDef, WeaponDef } from '@threshold/shared';
import { KEYS_A } from './sets/keys_a.ts';
import { KEYS_B } from './sets/keys_b.ts';
import { KEYS_C } from './sets/keys_c.ts';
import { KEYS_D } from './sets/keys_d.ts';
import { KEYS_E } from './sets/keys_e.ts';
import { KEYS_F } from './sets/keys_f.ts';
import { KEYS_G } from './sets/keys_g.ts';
import { KEYS_H } from './sets/keys_h.ts';
import { KEYS_I } from './sets/keys_i.ts';
import { KEYS_J } from './sets/keys_j.ts';
import { KEYS_K } from './sets/keys_k.ts';

/**
 * Where an item turns up when no floor table names it. `weight` is relative to the average entry of the table it joins.
 * index.ts merges these into the floors listed in `sourceFloors`, so adding an item here is enough to make it findable.
 */
export interface LootHint { in: LootContainerKind[]; weight: number; minDepth?: number; max?: number }
export const LOOT_HINTS: Record<string, LootHint> = {};

const SETS = [...KEYS_A, ...KEYS_B, ...KEYS_C, ...KEYS_D, ...KEYS_E, ...KEYS_F, ...KEYS_G, ...KEYS_H, ...KEYS_I, ...KEYS_J, ...KEYS_K];
const ALL = ['0 1 2 3 4 5 6 7 8 9 10 11 16 17 20 31 33 34 36 37 40 46 52 80 128', ...SETS.map(k => k[0])].join(' ');
export const floorIds = (s: string) => s.split(' ').filter(Boolean).map(n => `floor.level_${n}`);

type Extra = Partial<Omit<ItemDef, 'requisition' | 'sourceFloors' | 'gridSize'>> & {
  size?: [number, number]; stack?: number; floors?: string;
  /** container kinds (space separated), relative weight, min depth, max count */
  loot?: [string, number, number?, number?];
  req?: RequisitionDef;
};
export function item(id: string, name: string, category: ItemDef['category'], weight: number, value: number, rarity: Rarity, description: string, x: Extra = {}): ItemDef {
  const { size = [1, 1], stack = 1, floors = ALL, loot, req: requisition, ...rest } = x;
  if (loot) LOOT_HINTS[id] = { in: loot[0].split(' ') as LootContainerKind[], weight: loot[1], minDepth: loot[2], max: loot[3] };
  return {
    id, name, category, gridSize: { w: size[0], h: size[1] }, weight, value, rarity, description,
    stackable: stack > 1, maxStack: stack, rotatable: size[0] !== size[1], carryItem: false, spoilageRate: 0,
    sourceFloors: floorIds(floors), ...(requisition ? { requisition } : {}), ...rest,
  };
}
/** Requisition entry. Cost is always written out so the economy can be read at a glance; the validator enforces cost > value. */
export const req = (rarityWeight: number, rcCost: number, stock = 1, blueprint?: string, components?: Record<string, number>): RequisitionDef =>
  ({ rarityWeight, rcCost, stock, ...(blueprint ? { blueprint: `item.blueprint.${blueprint}` } : {}), ...(components ? { components } : {}) });

/** Food helper. `mins` = minutes to spoil at the 1.0x carried rate; 0 = never. */
const food = (slug: string, name: string, kg: number, value: number, rarity: Rarity, mins: number, use: Omit<UseDef, 'time'> & { time?: number }, description: string, x: Extra = {}) =>
  item(`item.food.${slug}`, name, 'food', kg, value, rarity, description, { spoilageRate: mins ? +(1 / mins).toFixed(5) : 0, use: { time: 3, ...use }, ...x });
const water = (slug: string, name: string, kg: number, value: number, rarity: Rarity, use: Omit<UseDef, 'time'> & { time?: number }, description: string, x: Extra = {}) =>
  item(`item.water.${slug}`, name, 'water', kg, value, rarity, description, { use: { time: 2, ...use }, ...x });
const BOTTLE = 'item.junk.empty_bottle';

const FOOD: ItemDef[] = [
  // tins: the reason anyone survives the first week
  food('canned_beans', 'Canned Beans', 0.45, 8, 'common', 600, { food: 35 }, 'Beans in a sauce the label declines to describe. The date on the lid has not happened yet.', { stack: 3, req: req(100, 30, 2) }),
  food('canned_soup', 'Canned Soup', 0.45, 8, 'common', 600, { food: 22, water: 8 }, 'Edible cold, in the sense that most things are. Better hot.', { stack: 3, cooked: 'item.food.hot_soup', loot: ['kitchen crate locker', 0.7, 0, 2] }),
  food('canned_peaches', 'Canned Peaches', 0.5, 11, 'uncommon', 600, { food: 24, water: 12, sanity: 3 }, 'Bright orange, very sweet. People have fought over these and then shared them out of embarrassment.', { stack: 2, loot: ['kitchen crate meg', 0.4] }),
  food('canned_tuna', 'Canned Tuna', 0.2, 9, 'common', 600, { food: 24 }, 'Compact, dense, and audible to anyone within ten metres once opened. Socially, not acoustically.', { stack: 4, loot: ['kitchen crate locker', 0.6, 0, 2] }),
  food('canned_corn', 'Canned Corn', 0.4, 7, 'common', 600, { food: 22, water: 4 }, 'Sweet corn. The cob on the label has one row too many.', { stack: 3, loot: ['kitchen crate', 0.6, 0, 2] }),
  food('canned_meat', 'Luncheon Meat', 0.35, 12, 'uncommon', 500, { food: 42 }, 'A brick of pink. It does not say of what, and by the time you own it you have stopped asking.', { stack: 3, loot: ['kitchen crate meg', 0.4] }),
  // dry goods
  food('crackers', 'Crackers', 0.15, 5, 'common', 0, { food: 16, water: -4 }, 'A sleeve of dry squares. Costs a little water to swallow.', { stack: 4, req: req(100, 18, 2) }),
  food('chips', 'Bag of Chips', 0.08, 4, 'common', 0, { food: 12, water: -3, sanity: 1 }, 'Mostly air, sold by weight anyway. The crunch is the loudest thing on some floors.', { stack: 3, loot: ['vending desk kitchen', 0.8, 0, 2] }),
  food('candy_bar', 'Candy Bar', 0.06, 5, 'common', 0, { food: 12, sanity: 2, stamina: 10, time: 2 }, 'The brand does not exist. The caramel does.', { stack: 4, loot: ['vending desk suitcase car', 0.9, 0, 2] }),
  food('trail_mix', 'Trail Mix', 0.2, 8, 'common', 0, { food: 24, stamina: 10 }, 'Nuts, raisins, and the moral high ground.', { stack: 3, loot: ['suitcase locker car corpse', 0.5] }),
  food('granola_bar', 'Granola Bar', 0.05, 5, 'common', 0, { food: 15, water: -2, stamina: 6, time: 2 }, 'Oats, honey, and a wrapper that announces you to the whole corridor.', { stack: 4 }),
  food('jerky', 'Jerky', 0.1, 10, 'uncommon', 0, { food: 26, water: -4, time: 4 }, 'Will outlast you. Chewing takes a while; nobody has a meeting.', { stack: 4, loot: ['suitcase car vending corpse', 0.4] }),
  food('cereal', 'Dry Cereal', 0.35, 7, 'common', 0, { food: 25, water: -3 }, 'The cartoon mascot has been carefully scratched off every box ever found.', { size: [1, 2], loot: ['kitchen', 0.5] }),
  food('peanut_butter', 'Peanut Butter', 0.4, 14, 'uncommon', 0, { food: 45, water: -6, time: 4 }, 'Eaten with a finger, standing up, in the dark. As intended.', { loot: ['kitchen suitcase', 0.35] }),
  food('instant_noodles', 'Instant Noodles', 0.1, 6, 'common', 0, { food: 14, water: -5 }, 'Technically food in its raw state. Practically a dare.', { stack: 4, loot: ['desk kitchen vending locker', 0.7, 0, 2] }),
  food('rice', 'Bag of Rice', 0.5, 7, 'common', 0, { food: 6, sick: 0.1 }, 'Needs water and a stove, and pays both of them back.', { stack: 2, loot: ['kitchen crate', 0.5] }),
  food('mre', 'M.E.G. Field Ration', 0.6, 26, 'rare', 0, { food: 70, water: 4, sanity: 2, time: 6 }, 'Menu 14, "Chicken-Style". Contains a heater, a spoon, and a folded note wishing you luck.', { size: [1, 2], loot: ['meg locker', 0.6, 1] }),
  food('royal_ration', 'Royal Ration', 0.3, 45, 'epic', 0, { food: 80, water: 15, health: 10, sanity: 8, time: 4 }, 'A gilt tin with a crest nobody can place. Whatever is inside, it remembers being served on better plates.', { loot: ['meg dresser corpse', 0.12, 3], floors: '5 7 9 11 37' }),
  // perishables
  food('apple', 'Apple', 0.18, 4, 'common', 40, { food: 14, water: 5 }, 'Real, crisp and out of place. No tree has ever been reported.', { stack: 4, loot: ['fridge kitchen mailbox', 0.7, 0, 3], floors: '0 4 5 9 11' }),
  food('bread', 'Loaf of Bread', 0.5, 7, 'common', 35, { food: 30, water: -3 }, 'Pre-sliced. Every loaf has the same slice missing.', { size: [2, 1], loot: ['kitchen fridge', 0.6], floors: '4 5 9 11' }),
  food('sandwich', 'Office Sandwich', 0.25, 7, 'common', 22, { food: 30 }, 'Labelled DO NOT EAT - GREG. Greg has not been back.', { loot: ['fridge vending desk', 0.7], floors: '0 4 5 11' }),
  food('cheese', 'Block of Cheese', 0.3, 9, 'common', 40, { food: 28 }, 'Cheddar, by consensus.', { stack: 2, loot: ['fridge', 0.6], floors: '4 5 9 11' }),
  food('milk', 'Carton of Milk', 1.0, 6, 'common', 18, { food: 12, water: 24 }, 'The missing person on the side is holding a carton of milk. Drink it soon.', { size: [1, 2], loot: ['fridge', 0.6], floors: '4 5 9 11' }),
  food('eggs', 'Egg', 0.06, 4, 'common', 38, { food: 8, sick: 0.25 }, 'A single egg. Candled, scanned, and declared only an egg.', { stack: 6, cooked: 'item.food.fried_egg', loot: ['fridge nest', 0.6, 0, 3], floors: '4 5 9 11' }),
  food('raw_meat', 'Raw Meat', 0.5, 12, 'uncommon', 16, { food: 20, sick: 0.6 }, 'Butcher paper, no butcher. Cook it, freeze it, or drop it behind you when something is following.', { stack: 2, cooked: 'item.food.cooked_meat', loot: ['fridge kitchen', 0.45], floors: '2 5 9 11 37' }),
  food('raw_fish', 'Pale Fish', 0.4, 10, 'uncommon', 15, { food: 18, sick: 0.45 }, 'It has eyes, but they are clearly decorative.', { stack: 2, cooked: 'item.food.grilled_fish', loot: ['fridge poolbin barrel', 0.5], floors: '7 8 37' }),
  food('potato', 'Potato', 0.25, 4, 'common', 40, { food: 7, sick: 0.2 }, 'Loyal. Unexciting. Every settlement down here was founded on one of these.', { stack: 4, cooked: 'item.food.baked_potato', loot: ['kitchen crate barrel', 0.6, 0, 2], floors: '2 4 5 9 11' }),
  food('greens', 'Hydroponic Greens', 0.12, 6, 'common', 20, { food: 15, water: 8, sanity: 2 }, 'Grown under a purple light by someone who talks to it. Tastes like effort.', { stack: 4, loot: ['fridge', 0.2], floors: '9 11' }),
  food('frozen_dinner', 'Frozen Dinner', 0.4, 8, 'common', 20, { food: 16, sick: 0.2 }, 'Turkey, peas, and a brownie that has migrated into the peas. Defrosting as we speak.', { size: [2, 1], cooked: 'item.food.hot_dinner', loot: ['fridge', 0.7], floors: '4 5 9 11' }),
  food('mushroom', 'Cave Mushrooms', 0.15, 7, 'uncommon', 25, { food: 10, sanity: -4, sick: 0.3 }, 'Grey caps with a faint glow at the gills. Raw, they give you opinions.', { stack: 4, cooked: 'item.food.fried_mushrooms', loot: ['nest barrel floor', 0.6, 0, 3], floors: '8' }),
  // cooked
  food('cooked_meat', 'Seared Meat', 0.45, 20, 'uncommon', 45, { food: 55, sanity: 3, time: 4 }, 'Browned on both sides. The smell alone improves the building.', { stack: 2 }),
  food('grilled_fish', 'Grilled Fish', 0.35, 17, 'uncommon', 40, { food: 46, sanity: 2, time: 4 }, 'Flaky, mild, slightly luminous.', { stack: 2 }),
  food('fried_egg', 'Fried Egg', 0.06, 6, 'common', 40, { food: 16, sanity: 1 }, 'Sunny side up, for lack of any other sun.', { stack: 4 }),
  food('baked_potato', 'Baked Potato', 0.25, 8, 'common', 55, { food: 30, sanity: 1 }, 'Also a hand warmer for the first few minutes.', { stack: 4 }),
  food('fried_mushrooms', 'Fried Mushrooms', 0.14, 13, 'uncommon', 45, { food: 24, sanity: 4 }, 'Heat takes the glow out, and the opinions with it.', { stack: 4 }),
  food('hot_soup', 'Hot Soup', 0.45, 14, 'common', 50, { food: 34, water: 14, sanity: 4 }, 'The same soup, forgiven.', { stack: 2 }),
  food('noodles', 'Bowl of Noodles', 0.5, 15, 'common', 45, { food: 36, water: 18, sanity: 3 }, 'Three minutes, says the packet. Nobody down here agrees on a minute.', { stack: 2 }),
  food('rice_bowl', 'Bowl of Rice', 0.5, 14, 'common', 55, { food: 42, water: 10, sanity: 1 }, 'Plain rice. Quietly the best return on a bottle of water you will get.', { stack: 2 }),
  food('hot_dinner', 'Hot TV Dinner', 0.4, 15, 'common', 40, { food: 40, sanity: 4 }, 'Lava at the edges, ice in the middle. Just like home.', { size: [2, 1] }),
  food('omelette', 'Cheese Omelette', 0.35, 22, 'uncommon', 45, { food: 58, sanity: 5, time: 4 }, 'Folded once. Whoever made this is worth protecting.', {}),
  food('stew', 'Threshold Stew', 0.9, 40, 'rare', 60, { food: 85, water: 20, sanity: 10, health: 5, time: 6 }, 'Everything that was about to go off, plus time. Recipe varies; morale does not.', { size: [2, 1] }),
  food('chowder', 'Drowned Man\'s Chowder', 0.7, 34, 'rare', 45, { food: 70, water: 22, sanity: 8, time: 5 }, 'Named by a crew from Level 7 who found it funnier than anyone else did.', { size: [2, 1] }),
  food('jelly_toast', 'Jelly Toast', 0.2, 30, 'rare', 40, { food: 34, health: 6, sanity: 16 }, 'Moth jelly on bread. Tastes of honey and streetlight.', { stack: 2 }),
  // organic, with reservations
  food('thing_flesh', 'Leviathan Flesh', 0.8, 28, 'rare', 15, { food: 45, sanity: -6, sick: 0.1, time: 5 }, 'A grey slab from something that did not notice losing it. Smells of eggs. Field notes insist you eat it raw.', { size: [2, 1], cooked: 'item.food.thing_steak', loot: ['poolbin barrel nest floor', 0.3, 2], floors: '7' }),
  food('thing_steak', 'Leviathan Steak', 0.7, 15, 'rare', 40, { food: 50, sanity: -4, sick: 0.75, time: 5 }, 'Cooking it woke up everything living inside it. It looks delicious and it is moving very slightly.', { size: [2, 1] }),
  food('spider_leg', 'Troglosidae Leg', 0.6, 18, 'uncommon', 22, { food: 22, sick: 0.5, sanity: -3 }, 'As long as your arm and hinged the wrong way. Think of it as crab. Keep thinking it.', { size: [1, 3], cooked: 'item.food.cooked_spider' }),
  food('cooked_spider', 'Steamed Leg', 0.55, 26, 'uncommon', 45, { food: 56, time: 5 }, 'It really is like crab. This is somehow worse.', { size: [1, 3] }),
  food('anomalous_fruit', 'Unlisted Fruit', 0.25, 38, 'anomalous', 30, { food: 28, water: 18, sanity: -10, stamina: 40, sick: 0.1 }, 'Peels like an orange and bleeds like a plum. The pips are warm. You will feel excellent, briefly, and be watched a little more closely.', { stack: 2, floors: '8 11 37' }),
  food('window_pie', 'Pie From a Windowsill', 0.7, 24, 'anomalous', 0, { food: 60, sanity: -12, time: 5 }, 'Still warm. It is always still warm. There is one slice gone and you did not take it.', { size: [2, 2], loot: ['kitchen mailbox', 0.15, 1], floors: '9' }),
  food('spoiled_mush', 'Spoiled Mush', 0.3, 0, 'common', 0, { food: 4, sanity: -5, sick: 0.7 }, 'It was food. A compost bin will take it without comment.', { stack: 6 }),
];

const WATER: ItemDef[] = [
  water('clean_bottle', 'Bottled Water', 0.5, 6, 'common', { water: 35, returns: BOTTLE }, 'Clear, cold and tasteless. The best thing in the building.', { stack: 2, req: req(100, 24, 2) }),
  water('dirty_bottle', 'Murky Water', 0.5, 2, 'common', { water: 30, sick: 0.5, returns: BOTTLE }, 'Collected from a pipe, a pool or a carpet. Boil it, treat it, or gamble.', { stack: 2 }),
  water('almond', 'Almond Water', 0.5, 30, 'uncommon', { water: 40, sanity: 25, health: 5, returns: BOTTLE }, 'Sweet, with a little vanilla and a lot of mythology. Steadies the hands. Keep one back for the walk home.', { stack: 2 }),
  item('item.food.soda', 'Can of Soda', 'water', 0.35, 5, 'common', 'Flavour: Blue. Hisses when opened, so choose your moment.', { stack: 4, use: { time: 2, water: 18, food: 5, stamina: 8 }, req: req(75, 18, 2) }),
  water('coffee', 'Vending Coffee', 0.3, 6, 'common', { water: 12, stamina: 30, sanity: 3 }, 'Lukewarm since the previous tenant. Restores the will to walk, if not the reason.', { loot: ['vending desk kitchen', 0.5], floors: '0 4 5 11' }),
  water('energy_drink', 'Energy Drink', 0.4, 11, 'uncommon', { water: 14, stamina: 60, sanity: -4 }, 'The can lists eleven warnings and one ingredient.', { stack: 2, loot: ['vending car locker', 0.4] }),
  water('juice', 'Orange Juice', 0.4, 8, 'common', { water: 24, food: 8, sanity: 2 }, 'From concentrate. From what concentrate is a longer conversation.', { stack: 2, spoilageRate: 0.025, loot: ['fridge vending', 0.6], floors: '4 5 9 11' }),
  water('minibar', 'Minibar Miniature', 0.1, 10, 'uncommon', { water: -6, sanity: 14, stamina: -10 }, 'A tiny bottle of something brown. The hotel has already added it to your room.', { stack: 4, loot: ['fridge dresser suitcase', 0.5], floors: '5 9 11' }),
  water('jug', 'Cooler Jug', 5.0, 26, 'uncommon', { water: 100, time: 6 }, 'Five litres and a carrying problem. Drink it here, or haul it home and be thanked.', { size: [2, 3], loot: ['crate', 0.25], floors: '0 4 7 11' }),
  water('cashew', 'Cashew Water', 0.5, 0, 'anomalous', { water: 20, health: -60, sanity: -20, returns: BOTTLE }, 'Same bottle, same colour, wrong nut. Read the label. Then read it again to whoever is about to drink it.', { stack: 2, loot: ['vending fridge', 0.1, 1], floors: '0 4 5 11' }),
  water('purification_tabs', 'Purification Tablets', 0.02, 12, 'uncommon', { special: 'purify', time: 4 }, 'Each foil square makes one bottle of murky water merely unpleasant.', { stack: 6, secure: true, req: req(55, 45, 2) }),
];

const med = (slug: string, name: string, kg: number, value: number, rarity: Rarity, use: UseDef, description: string, x: Extra = {}) => item(`item.medical.${slug}`, name, 'medical', kg, value, rarity, description, { use, ...x });
const MEDICAL: ItemDef[] = [
  med('bandage', 'Bandage', 0.05, 8, 'common', { time: 3, health: 15, stopsBleed: true }, 'Strip of cloth, tied with conviction.', { stack: 4, req: req(80, 30, 2, undefined, { 'item.component.cloth': 1 }) }),
  med('first_aid', 'First Aid Kit', 0.8, 40, 'uncommon', { time: 7, health: 60, stopsBleed: true }, 'White box, green cross. The leaflet inside covers burns, sprains, and "other".', { size: [2, 1], req: req(18, 170, 1, 'first_aid', { 'item.component.cloth': 2 }) }),
  med('sedatives', 'Sedatives', 0.05, 30, 'uncommon', { time: 2, sanity: 35, stamina: -25 }, 'Takes the edge off. The edge is where you were getting your information.', { stack: 3, secure: true, req: req(14, 125, 1, 'first_aid', { 'item.component.glass': 1 }) }),
  med('antibiotics', 'Antibiotics', 0.05, 34, 'rare', { time: 2, health: 5, curesSick: true }, 'Finish the course, says the label, with touching optimism.', { stack: 3, secure: true }),
  med('painkillers', 'Painkillers', 0.04, 12, 'common', { time: 2, health: 10, stamina: 15 }, 'Someone has counted the tablets and written the number on the box. It is one off.', { stack: 4, loot: ['medkit desk dresser suitcase', 0.7] }),
  med('tourniquet', 'Tourniquet', 0.1, 14, 'uncommon', { time: 1.5, health: 3, stopsBleed: true }, 'Stops bleeding fast. Write the time on it, if you can find one.', { stack: 2, loot: ['medkit meg corpse', 0.5] }),
  med('antacid', 'Stomach Tablets', 0.05, 15, 'uncommon', { time: 3, curesSick: true, water: -5 }, 'Chalk and mint. Settles whatever you drank out of that carpet.', { stack: 3, loot: ['medkit desk dresser', 0.4] }),
  med('adrenaline', 'Adrenaline Pen', 0.05, 48, 'rare', { time: 1, health: 20, stamina: 100, sanity: -8 }, 'Remove cap. Press to thigh. Leave.', { secure: true, loot: ['medkit meg', 0.2, 2] }),
  med('vitamins', 'Vitamins', 0.08, 10, 'common', { time: 2, food: 5, stamina: 20 }, 'Vitamin D, for people who used to know a sun.', { stack: 3, loot: ['medkit dresser desk', 0.5], floors: '4 5 9 11 37' }),
  med('splint', 'Splint', 0.4, 12, 'common', { time: 6, health: 28 }, 'Two slats and some tape. Walk on it before you brag about it.', { size: [1, 2], stack: 2 }),
  med('jelly_salve', 'Jelly Salve', 0.1, 38, 'rare', { time: 4, health: 45, sanity: 6, stopsBleed: true }, 'Moth jelly worked into gauze. Wounds close under it with a faint, contented hum.', { stack: 2, secure: true }),
];

const POWER: ItemDef[] = [
  item('item.power.battery', 'Battery', 'power', 0.1, 9, 'common', 'Recharges one hungry device. The packet says it is a multipack; it never is.', { stack: 4, use: { time: 2, special: 'battery' }, req: req(90, 34, 2) }),
  item('item.power.fuel_can', 'Fuel Can', 'power', 6, 24, 'uncommon', 'Ten units of generator fuel in a red can. Heavy, loud when it sloshes, and the reason the lights are on.', { size: [2, 2], fuel: 10, req: req(45, 85, 1) }),
  item('item.power.fuel_bottle', 'Siphoned Fuel', 'power', 0.9, 7, 'common', 'A drinks bottle of something that is emphatically not a drink. Three units.', { size: [1, 2], stack: 2, fuel: 3, loot: ['car barrel toolbox', 0.6], floors: '1 2 3 9 11' }),
  item('item.power.fuel_cell', 'Fuel Cell', 'power', 2.5, 85, 'rare', 'Sealed M.E.G. cylinder worth twenty units. Warm to the touch and slightly heavier on one side, whichever side that is.', { size: [1, 2], fuel: 20 }),
  item('item.power.generator_part', 'Generator Part', 'power', 1.2, 38, 'rare', 'A machined something with three bolts and one correct orientation.', { size: [2, 1], req: req(8, 180, 1, 'generator', { 'item.component.scrap': 4 }) }),
];

const dev = (slug: string, name: string, kg: number, value: number, rarity: Rarity, device: DeviceDef, description: string, x: Extra = {}) => item(`item.tool.${slug}`, name, 'tool', kg, value, rarity, description, { device, ...x });
const TOOLS: ItemDef[] = [
  dev('flashlight', 'Flashlight', 0.4, 22, 'common', { kind: 'flashlight', charge: 900, signal: false }, 'Fifteen minutes of certainty. Some things hate it, some things love it; the Archive keeps a list.', { size: [1, 2], req: req(50, 85, 1) }),
  dev('lantern', 'Camp Lantern', 0.9, 34, 'uncommon', { kind: 'lantern', charge: 1200, signal: false }, 'Lights a whole room evenly, including the people standing in it.', { size: [1, 2], loot: ['locker crate meg', 0.3], req: req(20, 140, 1, undefined, { 'item.component.glass': 1 }) }),
  item('item.tool.crowbar', 'Crowbar', 'tool', 2.2, 30, 'uncommon', 'Opens lockers, crates, doors and discussions.', { size: [1, 3], weapon: { kind: 'melee', damage: 26, reach: 1.7, cooldown: 0.9, stamina: 11, noise: 11, durability: 90, pry: true, breach: true }, req: req(22, 125, 1, undefined, { 'item.component.scrap': 3 }) }),
  item('item.tool.repair_kit', 'Repair Kit', 'tool', 0.9, 26, 'uncommon', 'Tape, glue, screws and a small tin of optimism. Fixes the thing in your hands.', { size: [2, 1], use: { time: 8, special: 'repair' }, req: req(28, 110, 1) }),
  dev('camera', 'Stills Camera', 0.7, 60, 'uncommon', { kind: 'camera', charge: 12, signal: false }, 'Twelve frames and an honest flash. The Archive pays for what you point it at, not for how you felt.', { size: [2, 1], req: req(16, 240, 1, 'optics', { 'item.component.electronics': 1, 'item.component.lens': 1 }) }),
  dev('video_camera', 'Camcorder', 1.3, 110, 'rare', { kind: 'video', charge: 180, signal: true }, 'Three minutes of tape. Some things only make sense as footage, and a few only happen because you are filming.', { size: [2, 2], req: req(8, 430, 1, 'optics', { 'item.component.electronics': 3, 'item.component.lens': 1 }) }),
  dev('scanner', 'Handheld Scanner', 0.8, 90, 'rare', { kind: 'scanner', charge: 40, signal: true }, 'Tells you what a thing is made of and how sure it is. Beeps. Cannot be made not to beep.', { size: [1, 2], req: req(8, 360, 1, 'scanner', { 'item.component.electronics': 3 }) }),
  item('item.tool.film', 'Film Roll', 'tool', 0.05, 11, 'common', 'Twelve more chances to hold still.', { stack: 4, secure: true, use: { time: 4, special: 'film' }, req: req(60, 42, 2) }),
  item('item.tool.glowstick', 'Glowstick', 'tool', 0.03, 3, 'common', 'Crack, shake, drop. Burns in your colour until the door closes.', { size: [1, 1], stack: 20, use: { time: 0, special: 'glow' }, loot: ['locker toolbox crate car suitcase meg', 0.7, 6], req: req(80, 12, 10) }),
  item('item.tool.chalk', 'Chalk', 'tool', 0.02, 2, 'common', 'Draws an arrow the way you are facing. Someone has already used the other end.', { size: [1, 1], stack: 20, use: { time: 0, special: 'chalk' }, loot: ['desk toolbox locker suitcase', 0.6, 6], req: req(80, 8, 10) }),
  item('item.tool.rope', 'Guide Rope', 'tool', 1.4, 24, 'common', 'Sixty metres. Use it to start paying out, use it again to tie off. Follow it home by hand.', { size: [2, 1], stack: 1, use: { time: 0, special: 'rope' }, loot: ['locker toolbox crate car', 0.5], req: req(50, 48, 1) }),
  item('item.tool.extender', 'Signal Extender', 'tool', 0.8, 40, 'uncommon', 'Carries the door\u2019s signal four rooms further. Plant the next one before the compass gives up. Radios use it too.', { size: [1, 1], stack: 4, use: { time: 2.5, special: 'extender' }, loot: ['crate locker meg toolbox', 0.35], req: req(45, 85, 2) }),
  item('item.tool.beacon', 'Anchor Beacon', 'tool', 1.6, 70, 'rare', 'A signal extender built by people who meant it. Carries the door six rooms further, and settles whatever room it stands in.', { size: [1, 2], stack: 1, use: { time: 4, special: 'beacon' } }),
  item('item.tool.portable_stove', 'Camp Stove', 'tool', 1.8, 48, 'uncommon', 'A folding burner good for a dozen meals. The smell of cooking travels, and not everything it reaches is a guest.', { size: [2, 2], use: { time: 12, special: 'stove', keep: true }, weapon: { kind: 'melee', damage: 12, reach: 1.2, cooldown: 1.2, stamina: 10, noise: 10, durability: 12 }, req: req(15, 190, 1, 'portable_stove', { 'item.component.scrap': 3 }) }),
  dev('portable_purifier', 'Pump Purifier', 1.1, 75, 'rare', { kind: 'purifier', charge: 10, signal: false }, 'Squeeze the handle, get water. Ten bottles before the filter gives up.', { size: [1, 2], use: { time: 8, special: 'purify', keep: true } }),
];

const wpn = (slug: string, name: string, kg: number, value: number, rarity: Rarity, w: Omit<WeaponDef, 'kind'> & { kind?: WeaponDef['kind'] }, description: string, x: Extra = {}) =>
  item(`item.weapon.${slug}`, name, 'weapon', kg, value, rarity, description, { size: [1, 2], weapon: { kind: 'melee', ...w }, ...x });
const S = 'entity.smiler', CL = 'entity.clump', TR = 'entity.troglosidae', HD = 'entity.hound', DU = 'entity.duller', PG = 'entity.partygoer', SK = 'entity.skin_stealer', MD = 'entity.mortisdoptera', MM = 'entity.deathmoth_male', MF = 'entity.deathmoth_female';
const WEAPONS: ItemDef[] = [
  wpn('box_cutter', 'Box Cutter', 0.1, 8, 'common', { damage: 13, reach: 1.1, cooldown: 0.5, stamina: 5, noise: 6, durability: 30 }, 'From a mailroom drawer. Quick, quiet, and you have to be extremely close.', { size: [1, 1], floors: '0 4 11' }),
  wpn('letter_opener', 'Letter Opener', 0.15, 9, 'common', { damage: 14, reach: 1.1, cooldown: 0.55, stamina: 5, noise: 6, durability: 25 }, 'Brass, engraved "20 Years of Service". Whose service is unclear.', { size: [1, 1], floors: '4 5 11' }),
  wpn('stapler', 'Heavy-Duty Stapler', 0.9, 7, 'common', { damage: 12, reach: 1.1, cooldown: 0.6, stamina: 6, noise: 8, durability: 45 }, 'Unfolds into a perfectly adequate club. Approved for up to sixty sheets.', { size: [1, 1], floors: '4 11' }),
  wpn('kitchen_knife', 'Kitchen Knife', 0.25, 13, 'common', { damage: 20, reach: 1.2, cooldown: 0.6, stamina: 6, noise: 6, durability: 40 }, 'Eight inches of steel from somebody\'s good drawer.', { floors: '5 9 11' }),
  wpn('cleaver', 'Cleaver', 0.7, 22, 'uncommon', { damage: 30, reach: 1.2, cooldown: 0.9, stamina: 10, noise: 8, durability: 55, bonus: { [CL]: 1.5, [TR]: 1.25 } }, 'Hotel kitchen issue. Outstanding on joints, which some things here are mostly made of.', { floors: '5 9' }),
  wpn('frying_pan', 'Frying Pan', 1.4, 14, 'common', { damage: 22, reach: 1.3, cooldown: 0.95, stamina: 10, noise: 14, durability: 120 }, 'Cast iron. Rings like a church bell and lasts about as long.', { size: [2, 2], floors: '4 5 9' }),
  wpn('pipe_wrench', 'Pipe Wrench', 2.4, 24, 'uncommon', { damage: 32, reach: 1.4, cooldown: 1.15, stamina: 14, noise: 11, durability: 110 }, 'Three kilos of plumbing. The jaw is rusted open in an expression of surprise.', { size: [1, 3], floors: '1 2 3 7' }),
  wpn('extinguisher', 'Fire Extinguisher', 5.0, 20, 'common', { damage: 28, reach: 1.3, cooldown: 1.35, stamina: 17, noise: 14, durability: 60, breach: true }, 'Inspected yearly, according to a tag with too many years on it. Swing low.', { size: [2, 3], floors: '0 1 4 5 11' }),
  wpn('fire_axe', 'Fire Axe', 3.0, 55, 'rare', { damage: 45, reach: 1.7, cooldown: 1.3, stamina: 18, noise: 13, durability: 80, pry: true, breach: true }, 'Break glass, it says, and someone already had. Goes through doors and the idea of doors.', { size: [1, 4], floors: '1 4 5 11' }),
  wpn('pool_pole', 'Pool Pole', 1.1, 10, 'common', { damage: 16, reach: 2.6, cooldown: 0.95, stamina: 9, noise: 8, durability: 40 }, 'Two and a half metres of aluminium and personal space.', { size: [1, 4], floors: '7 37' }),
  wpn('pool_hook', 'Shepherd\'s Hook', 1.6, 16, 'uncommon', { damage: 21, reach: 2.4, cooldown: 1.1, stamina: 11, noise: 9, durability: 60 }, 'For pulling people out of water. Works equally well on things you would like to stay in it.', { size: [1, 4], floors: '7 37' }),
  wpn('net_pole', 'Weighted Net', 1.5, 20, 'uncommon', { damage: 15, reach: 2.3, cooldown: 1.0, stamina: 10, noise: 7, durability: 35, bonus: { [MD]: 2.5, [MM]: 2, [MF]: 1.7 } }, 'Pool net, lead shot, spite. The first argument a moth swarm has ever lost.', { size: [1, 4], floors: '7 8 37' }),
  wpn('chain', 'Length of Chain', 2.8, 15, 'common', { damage: 25, reach: 1.9, cooldown: 1.05, stamina: 13, noise: 14, durability: 150 }, 'Swings wide, rattles always. You will not be sneaking anywhere with it.', { size: [2, 1], floors: '1 2 7 8' }),
  wpn('baton', 'M.E.G. Baton', 0.8, 45, 'rare', { damage: 27, reach: 1.5, cooldown: 0.7, stamina: 8, noise: 8, durability: 140, bonus: { [SK]: 1.25 } }, 'Telescoping, balanced, well made. Issued with a two-hour course that you did not take.', { floors: '1 4 9 11' }),
  wpn('welding_torch', 'Welding Torch', 2.6, 60, 'rare', { damage: 18, reach: 1.4, cooldown: 0.5, stamina: 6, noise: 9, durability: 60, bonus: { [S]: 2.5, [CL]: 2, [DU]: 1.5, [TR]: 1.8, [MF]: 1.8 } }, 'A short blue argument that most of the Archive\'s worst entries cannot answer.', { size: [2, 2], floors: '1 2 3 7' }),
  wpn('spear', 'Improvised Spear', 1.3, 14, 'common', { damage: 24, reach: 2.2, cooldown: 0.9, stamina: 10, noise: 7, durability: 30 }, 'Broom handle, sharpened scrap, tape. The oldest idea there is, and still holding up.', { size: [1, 4] }),
  wpn('hammer', 'Claw Hammer', 0.7, 13, 'common', { damage: 22, reach: 1.2, cooldown: 0.75, stamina: 8, noise: 10, durability: 90, pry: true }, 'One end makes problems, the other removes nails.', { loot: ['toolbox crate car', 0.6], floors: '1 2 3 9' }),
  wpn('bat', 'Baseball Bat', 1.0, 16, 'common', { damage: 25, reach: 1.6, cooldown: 0.9, stamina: 10, noise: 11, durability: 60, breach: false }, 'From a boy\'s bedroom in a street with no boys. Initials on the grip.', { size: [1, 3], loot: ['car dresser locker', 0.5], floors: '9 11' }),
  wpn('ice_axe', 'Ice Axe', 0.8, 36, 'rare', { damage: 34, reach: 1.4, cooldown: 0.95, stamina: 11, noise: 9, durability: 75, pry: true, bonus: { [TR]: 1.3 } }, 'Belonged to a caving party of six. There was only the one axe left, wedged very high up.', { size: [1, 3], loot: ['corpse locker crate', 0.4, 1], floors: '8' }),
  wpn('nail_gun', 'Nail Gun', 2.9, 58, 'rare', { kind: 'gun', damage: 17, reach: 9, cooldown: 0.5, stamina: 2, noise: 20, durability: 240, ammo: 'item.ammo.nails', mag: 12, reload: 3.5 }, 'Safety tip filed off by a previous owner with nine fingers\' worth of handwriting.', { size: [2, 2], floors: '1 2 11' }),
  wpn('pistol', 'Service Pistol', 1.0, 150, 'epic', { kind: 'gun', damage: 48, reach: 22, cooldown: 0.5, stamina: 2, noise: 50, durability: 160, ammo: 'item.ammo.pistol', mag: 8, reload: 2.2 }, 'Solves one problem and announces you to the next four.', { size: [2, 1], floors: '4 9 11' }),
  wpn('kalthoff', 'Kalthoff Repeater', 4.6, 300, 'epic', { kind: 'gun', damage: 110, reach: 32, cooldown: 1.4, stamina: 6, noise: 60, durability: 90, ammo: 'item.ammo.kalthoff', mag: 6, reload: 5.5, bonus: { [HD]: 1.2, [PG]: 1.2 } }, 'A repeating flintlock some three centuries ahead of its time, or behind it. Nobody makes the shot. Nobody should make the noise.', { size: [2, 5], floors: '5 9 11' }),
  item('item.weapon.chlorine', 'Chlorine Canister', 'weapon', 1.8, 32, 'uncommon', 'Pool chemicals in a vessel that is no longer safe to hold for long. Throw it, then be upwind, if there is a wind.', { size: [1, 2], floors: '7 37', use: { time: 1, special: 'chlorine' }, weapon: { kind: 'thrown', damage: 30, reach: 11, cooldown: 1.2, stamina: 9, noise: 14, durability: 1 } }),
  wpn('glitched_pipe', 'Glitched Pipe', 1.9, 120, 'anomalous', { damage: 38, reach: 1.7, cooldown: 0.9, stamina: 12, noise: 12, durability: 66, unstable: true }, 'Part of it is somewhere else. When it connects, it connects with both.', { size: [1, 3], floors: '2 6 7 8', loot: ['nest corpse', 0.1, 4] }),
  wpn('null_blade', 'Null Blade', 0.4, 0, 'anomalous', { damage: 42, reach: 1.4, cooldown: 0.6, stamina: 9, noise: 0, durability: 40, unstable: true, bonus: { [S]: 1.5, [DU]: 1.5 } }, 'A knife-shaped absence of room. Makes no sound at all, and neither, briefly, do you.', { unique: true, floors: '6 8 37', loot: ['corpse nest', 0.05, 5] }),
];
const AMMO: ItemDef[] = [
  item('item.ammo.nails', 'Box of Nails', 'ammo', 0.02, 1, 'common', 'Collated framing nails. They fit the gun and, regrettably, your boot.', { stack: 24, floors: '1 2 9 11' }),
  item('item.ammo.pistol', 'Pistol Rounds', 'ammo', 0.015, 14, 'rare', 'Counted twice and wrapped in a handkerchief by someone who then did not get to use them.', { stack: 16, floors: '4 9 11' }),
  item('item.ammo.kalthoff', 'Kalthoff Ball & Powder', 'ammo', 0.05, 30, 'epic', 'A lead ball and a measure of black powder in waxed paper. The supply is what is left, minus this.', { stack: 6, floors: '5 9 11' }),
];

const COMPONENTS: ItemDef[] = [
  item('item.component.scrap', 'Scrap Metal', 'component', 0.5, 3, 'common', 'Brackets, plates, half a hinge. Raw material for the other half.', { stack: 10 }),
  item('item.component.wiring', 'Copper Wiring', 'component', 0.15, 5, 'common', 'Stripped from a wall that did not need it, as far as you know.', { stack: 10, req: req(60, 18, 2) }),
  item('item.component.cloth', 'Cloth', 'component', 0.1, 3, 'common', 'Curtain, mostly. Some shirt.', { stack: 10 }),
  item('item.component.glass', 'Glassware', 'component', 0.2, 4, 'common', 'Jars, vials, one good beaker. Wrapped in the cloth you also need.', { stack: 6 }),
  item('item.component.electronics', 'Electronics', 'component', 0.2, 13, 'uncommon', 'Boards and chips with handwritten part numbers. Somebody was keeping track.', { stack: 6, req: req(22, 55, 1) }),
  item('item.component.jelly', 'Moth Jelly', 'component', 0.25, 40, 'rare', 'Amber, faintly warm, humming at the edge of hearing. Worth money, worth more on a wound, wonderful on toast.', { stack: 4, use: { time: 3, food: 14, sanity: 20, health: 4 }, floors: '5 8 11' }),
  item('item.component.wood', 'Timber', 'component', 0.7, 3, 'common', 'Straight enough. Do not count the rings.', { stack: 6, size: [1, 2], loot: ['crate barrel floor', 0.7, 0, 3] }),
  item('item.component.fasteners', 'Screws & Bolts', 'component', 0.1, 3, 'common', 'A tin of assorted. The one you want is at the bottom, always, everywhere, on every level.', { stack: 10, loot: ['toolbox crate desk car', 0.9, 0, 4] }),
  item('item.component.tape', 'Duct Tape', 'component', 0.2, 6, 'common', 'Load-bearing.', { stack: 4, loot: ['toolbox desk car locker', 0.8, 0, 2] }),
  item('item.component.lens', 'Optical Lens', 'component', 0.1, 18, 'uncommon', 'Looked through one way it is a lens. The other way is also a lens, but you put it down.', { stack: 4, loot: ['desk cabinet meg', 0.3] }),
  item('item.component.motor', 'Small Motor', 'component', 1.1, 20, 'uncommon', 'Pulled from a fan, a fridge or a very old toy.', { stack: 2, size: [2, 1], loot: ['toolbox crate car', 0.35] }),
  item('item.component.filter', 'Carbon Filter', 'component', 0.3, 16, 'uncommon', 'Catches grit, odours and most rumours.', { stack: 4, loot: ['crate toolbox poolbin meg', 0.4] }),
  item('item.component.salt', 'Coarse Salt', 'component', 0.3, 6, 'common', 'Kitchen salt, or road salt, or a line somebody poured and later needed to cross.', { stack: 5, loot: ['kitchen barrel', 0.5, 0, 2], floors: '5 7 9 11 37' }),
  item('item.component.silk', 'Cave Silk', 'component', 0.05, 26, 'rare', 'Stronger than it has any right to be. Wash it first; the owner had venom.', { stack: 6, loot: ['nest', 0.6, 1, 2], floors: '8' }),
  item('item.component.seeds', 'Seed Packet', 'component', 0.02, 9, 'uncommon', 'Lettuce, says the picture. The instructions assume weather.', { stack: 6, secure: true, loot: ['desk kitchen mailbox dresser', 0.4] }),
];
const JUNK: ItemDef[] = [
  item(BOTTLE, 'Empty Bottle', 'junk', 0.04, 1, 'common', 'A bottle, minus the point of a bottle. Fill it somewhere sensible.', { stack: 6 }),
  item('item.junk.mug', 'Novelty Mug', 'junk', 0.35, 5, 'common', 'WORLD\'S OKAYEST BOSS. The handle is on the inside.', { loot: ['desk kitchen', 0.5], floors: '0 4 11', salvage: { 'item.component.glass': 1 } }),
  item('item.junk.desk_toy', 'Swinging Desk Toy', 'junk', 0.5, 14, 'uncommon', 'Five steel balls that click forever. It was already going when you opened the drawer.', { loot: ['desk', 0.3], floors: '4 11', salvage: { 'item.component.scrap': 1 } }),
  item('item.junk.wall_clock', 'Wall Clock', 'junk', 0.8, 15, 'common', 'Runs fast on Level 0 and backwards on Tuesdays. Useful only as decoration and motor.', { size: [2, 2], loot: ['desk cabinet dresser', 0.3], floors: '0 4 5 9', salvage: { 'item.component.scrap': 1, 'item.component.wiring': 1 } }),
  item('item.junk.hotel_silver', 'Hotel Silverware', 'junk', 0.6, 34, 'uncommon', 'Monogrammed T.O.R. Light, valuable, and probably going on the bill.', { stack: 2, loot: ['kitchen dresser suitcase', 0.4], floors: '5' }),
  item('item.junk.jewelry', 'Costume Jewellery', 'junk', 0.1, 48, 'rare', 'A brooch, two rings and somebody\'s initials. The terminal does not ask.', { stack: 3, loot: ['dresser suitcase corpse', 0.25, 1], floors: '5 9 11' }),
  item('item.junk.snow_globe', 'Snow Globe', 'junk', 0.5, 40, 'rare', 'A tiny yellow room. It does not snow until you look away.', { loot: ['dresser suitcase mailbox', 0.2, 1], floors: '5 9 11' }),
  item('item.junk.pool_toy', 'Rubber Duck', 'junk', 0.08, 12, 'uncommon', 'Faces you. Turn it round and give it a minute.', { loot: ['poolbin', 0.6], floors: '7 37' }),
  item('item.junk.license_plate', 'Licence Plate', 'junk', 0.4, 18, 'uncommon', 'State of ___. The motto reads YOU ARE HERE.', { size: [2, 1], loot: ['car crate', 0.4], floors: '1 9 11', salvage: { 'item.component.scrap': 1 } }),
  item('item.junk.circuit_tangle', 'Dead Radio Guts', 'junk', 0.6, 16, 'common', 'Will never play anything again. Still worth pulling apart.', { size: [2, 1], loot: ['desk toolbox crate', 0.5], salvage: { 'item.component.electronics': 1, 'item.component.wiring': 1 } }),
  item('item.junk.toy', 'One-Eyed Bear', 'junk', 0.3, 12, 'common', 'Much loved. The remaining eye is good at finding you across a room.', { salvage: { 'item.component.cloth': 1 } }),
  item('item.junk.paperclips', 'Box of Paperclips', 'junk', 0.08, 3, 'common', 'One hundred, says the box. It has been one hundred since you started taking them.', { stack: 5 }),
  item('item.junk.old_newspaper', 'Old Newspaper', 'junk', 0.2, 4, 'common', 'Tomorrow\'s, from a town that is not on anything. The crossword is already done, in your handwriting.', { stack: 4 }),
  item('item.junk.keycard', 'Expired Keycard', 'junk', 0.02, 13, 'uncommon', 'The photograph has been worn down to a smile. Collectors at the terminal pay for the lanyard.', { stack: 4 }),
  item('item.junk.trophy', 'Sales Trophy', 'junk', 1.4, 32, 'uncommon', 'Regional Runner-Up, Third Quarter. Heavy, hollow, and the plaque has room for one more name.', { size: [1, 2], salvage: { 'item.component.scrap': 2 } }),
  item('item.junk.wallet', 'Lost Wallet', 'junk', 0.12, 10, 'common', 'Cash from three countries, two of them real. The family photo includes everyone but the owner.', { stack: 3 }),
  item('item.junk.gold_watch', 'Gold Watch', 'junk', 0.1, 55, 'rare', 'Stopped at 3:14. Engraved "come home soon", which someone took as an instruction and someone else did not.', { stack: 2 }),
  item('item.junk.cutlery', 'Mixed Cutlery', 'junk', 0.3, 6, 'common', 'All forks. You keep checking and it is all forks.', { stack: 4, salvage: { 'item.component.scrap': 1 } }),
  item('item.junk.minerals', 'Glittering Minerals', 'junk', 0.9, 19, 'uncommon', 'Prised out of a cave wall. Grows very slightly in the dark and denies it in the light.', { stack: 4, floors: '8' }),
];

const CABLES: ItemDef[] = [
  item('item.cable.short', 'Short Cable', 'cable', 0.8, 9, 'common', 'Four metres of dependable lead. Longer runs lose more on the way.', { stack: 3, cable: { length: 4 }, req: req(60, 34, 2) }),
  item('item.cable.extension', 'Extension Cord', 'cable', 1.6, 18, 'common', 'Ten orange metres. Everything at the far end runs a little sulky.', { size: [2, 1], cable: { length: 10 }, req: req(35, 70, 1, 'extension_cord', { 'item.component.wiring': 3 }) }),
  item('item.cable.outlet_strip', 'Outlet Strip', 'cable', 0.7, 30, 'uncommon', 'Adds sockets to the wall of your choosing. Does not add power, a point it will let you discover.', { size: [2, 1], use: { time: 6, special: 'outlet' }, req: req(18, 120, 1, 'outlet_strip', { 'item.component.wiring': 2, 'item.component.electronics': 1 }) }),
];
const pack = (slug: string, name: string, slot: 'rig' | 'backpack', w: number, h: number, kg: number, value: number, rarity: Rarity, description: string, x: Extra = {}) =>
  item(`item.pack.${slug}`, name, 'pack', kg, value, rarity, description, { size: [slot === 'rig' ? 2 : 3, slot === 'rig' ? 2 : 3], pack: { slot, w, h }, ...x });
const PACKS: ItemDef[] = [
  pack('rig_basic', 'Tool Vest', 'rig', 2, 3, 0.7, 25, 'common', 'Hi-vis, six pockets, one previous owner.', { req: req(24, 100, 1, undefined, { 'item.component.cloth': 3 }) }),
  pack('rig_meg', 'M.E.G. Chest Rig', 'rig', 3, 3, 1.1, 90, 'rare', 'Nine pouches where your hands already are. Smells of other people\'s expeditions.', { floors: '1 4 9 11' }),
  pack('backpack_school', 'School Backpack', 'backpack', 4, 5, 0.6, 24, 'common', 'Name tag filled in with a phone number that is only four digits long.', { floors: '0 4 5 9 11', req: req(26, 100, 1, undefined, { 'item.component.cloth': 4 }) }),
  pack('backpack_hiker', 'Hiker\'s Pack', 'backpack', 5, 6, 1.6, 75, 'uncommon', 'Frame, hip belt, and enough straps to make leaving it behind a real decision.', { floors: '7 8 9 11' }),
  pack('backpack_meg', 'M.E.G. Expedition Pack', 'backpack', 6, 7, 2.2, 170, 'epic', 'The good one. If you found it full, ask yourself about the timing.', { floors: '8 9 11 37' }),
];

const doc = (slug: string, name: string, value: number, rarity: Rarity, description: string, x: Extra = {}) => item(`item.research.${slug}`, name, 'research', 0.05, value, rarity, description, { secure: true, ...x });
const RESEARCH: ItemDef[] = [
  doc('document_page', 'Loose Page', 10, 'common', 'One page from the middle of someone\'s report. It begins "which is why we no longer".', { stack: 10, use: { time: 4, special: 'read' } }),
  doc('field_notes', 'Field Notes', 28, 'uncommon', 'A waterproof notebook. The handwriting gets neater towards the end, which is not comforting.', { stack: 3, use: { time: 6, special: 'read' }, loot: ['corpse desk meg', 0.35, 1] }),
  doc('meg_report', 'M.E.G. Incident Report', 45, 'rare', 'Four pages, three of them redacted, one of them your floor.', { stack: 3, use: { time: 6, special: 'read' }, loot: ['meg cabinet', 0.35, 1] }),
  item('item.junk.vhs_tape', 'Unlabelled Tape', 'research', 0.2, 24, 'uncommon', 'Someone\'s last expedition, or their holiday. The first ten seconds are the same either way.', { secure: true, use: { time: 6, special: 'read' } }),
  doc('entity_sample', 'Entity Sample', 35, 'uncommon', 'Tissue, fibre or film in a sealed vial. Please do not name it.', { stack: 5 }),
  doc('water_sample', 'Water Sample', 14, 'common', 'Drawn, sealed and labelled. Settles into layers nobody poured.', { stack: 5, floors: '2 7 8 37' }),
  doc('anomalous_shard', 'Anomalous Shard', 95, 'anomalous', 'A sliver of somewhere that has been edited. Casts the shadow of a larger object.', { stack: 3, loot: ['nest meg corpse', 0.15, 4], floors: '5 6 7 8 9 11 37' }),
];

const TECH: ItemDef[] = [
  item('item.tech.spray', 'Anti-Entity Spray', 'tech', 0.4, 42, 'rare', 'Point away from face. Most things with a body dislike it, and a few without.', { size: [1, 2], stack: 2, use: { time: 0.6, special: 'spray' } }),
  item('item.tech.fire_salt', 'Fire Salt', 'tech', 0.15, 36, 'rare', 'Red crystals that go up in a sheet of light when dropped. Sold to nobody, borrowed by everybody.', { stack: 3, use: { time: 0.6, special: 'firesalt' } }),
  item('item.tech.greek_fire', 'Greek Fire', 'tech', 0.9, 110, 'epic', 'A clay pot that sloshes. Burns on carpet, concrete and water, and does not take requests.', { size: [1, 2], stack: 2, floors: '5 7 8 9', use: { time: 0.8, special: 'greekfire' } }),
  item('item.tech.radio', 'Handheld Radio', 'tech', 0.5, 40, 'uncommon', 'Half an hour of talking to people you can no longer see. Listen for the second voice.', { size: [1, 2], device: { kind: 'radio', charge: 1800, signal: true }, req: req(20, 160, 1, undefined, { 'item.component.electronics': 1 }) }),
  item('item.tech.relay', 'Threshold Relay', 'tech', 4.0, 0, 'epic', 'Holds a sealed door to its original agreement, once. Everyone who understood it signed the plans and left by another way.', { size: [2, 2], unique: true, use: { time: 10, special: 'relay' } }),
  item('item.tech.party_cake', 'Party Cake', 'tech', 0.8, 26, 'uncommon', 'Three candles, already lit. Leave it on the floor and it stops being about you for a while. Do not have a slice.', { size: [2, 1], floors: '5 9 11 37', use: { time: 1, special: 'cake' } }),
  item('item.tech.noisemaker', 'Noisemaker', 'tech', 0.3, 18, 'uncommon', 'Wind it, throw it, be somewhere else. Plays eleven seconds of a tune you almost know.', { stack: 3, use: { time: 0.8, special: 'noise' } }),
  item('item.tech.meg_lamp', 'M.E.G. Search Lamp', 'tech', 0.9, 95, 'rare', 'Half an hour of hard white light in a rubber housing. Stencilled: RETURN TO STORES.', { size: [1, 2], device: { kind: 'flashlight', charge: 1800, signal: false }, loot: ['meg', 0.4, 1] }),
];

/** Threshold keys. `rune` is what the selector shows; `frequency` (Hz) is the tone it hums at. */
const key = (n: number, name: string, rune: string, frequency: number, floors: string, description: string) =>
  item(`item.key.level_${n}`, name, 'key', 0.1, 0, 'rare', description, { unique: true, secure: true, floors, key: { floorId: `floor.level_${n}`, rune, frequency }, loot: ['corpse meg desk cabinet locker suitcase nest poolbin', 0.4, 2] });
const KEYS: ItemDef[] = [
  ...SETS.map(k => key(...k)),
  key(0, 'Yellowed Key', 'ᚠ', 60, '4', 'The paper tag says "lobby". It buzzes at the same pitch as the lights.'),
  key(1, 'Bay Door Key', 'ᚢ', 82.4, '0 4', 'Greased, industrial, and never entirely dry.'),
  key(2, 'Hot Brass Key', 'ᚦ', 98, '0 1 4', 'Warm in the pocket. Warmer the longer you stand still.'),
  key(3, 'Fused Key', 'ᚨ', 110, '1 2 4', 'Two keys welded by a large current. It opens one door, twice.'),
  key(5, 'Room 0 Key', 'ᚱ', 146.8, '2 3 4', 'Hotel fob, tasselled. Checkout time has been scratched away.'),
  key(6, 'Lightless Key', 'ᚲ', 41.2, '2 5', 'You can find it by touch only. Under a flashlight it is merely a gap in your palm.'),
  key(7, 'Salt-Eaten Key', 'ᚷ', 36.7, '5 6', 'Pitted and green. There is always a little water under it.'),
  key(8, 'Chalk Key', 'ᚹ', 73.4, '2 5 7', 'Limestone, cut by something patient. Do not drop it.'),
  key(9, 'Front Door Key', 'ᚺ', 164.8, '8 11', 'An ordinary house key on a ring shaped like a house. It fits every house on the street.'),
  key(11, 'Transit Key', 'ᚾ', 130.8, '4 5 9', 'Municipal brass. PROPERTY OF THE CITY OF, and then nothing.'),
  key(37, 'Tiled Key', 'ᛁ', 220, '0 7 9 11 46', 'White ceramic, blue edge, smelling faintly of a school trip.'),
  key(10, 'Gate Key', 'ᛃ', 48.9, '4 9', 'A five-barred gate key with chaff in the teeth. It smells of rain that has not started.'),
  key(40, 'Membership Card', 'ᚨ', 155.6, '4 0', 'Laminated. The photograph is of the back of somebody\'s head, and the coat is yours.'),
  key(52, 'Caretaker\'s Ring', 'ᚺ', 116.5, '4 1', 'A ring for forty keys. One is left, and it is warm from a pocket.'),
  key(20, 'Padlock Key', 'ᚢ', 69.3, '1 5', 'Stamped with a unit number. The digits add up to more each time you try.'),
  key(31, 'Green Play Card', 'ᚲ', 196, '4 11', 'Good for unlimited games. The small print is blank, and goes on for some time.'),
  key(33, 'Shutter Key', 'ᚷ', 138.6, '11 1', 'On a plastic coil, the kind that stretches. It has been stretched a long way.'),
  key(16, 'Ward Key', 'ᚹ', 92.5, '5 9', 'Heavy, plain, and made to be used from one side only.'),
  key(36, 'Open Ticket', 'ᚾ', 174.6, '5 11', 'No date, no destination, no seat. Non-transferable.'),
  key(34, 'Lifting Key', 'ᚦ', 43.7, '2 11', 'A T-bar for manhole covers. The worn end is the end you do not hold.'),
  key(80, 'Odometer Drum', 'ᚱ', 58.3, '9 11', 'One wheel out of a dashboard. It has been round so many times that the numbers have worn into each other.'),
  key(128, 'Latch of No Door', 'ᚷ', 103.8, '0 4 10', 'A window latch with grass seed in the hinge. The window it came from is a long way up.'),
  key(46, 'Sandstone Tally', 'ᚲ', 184.9, '9 11 37', 'A flat stone with a line scratched for every day. It is warm on one side at all hours.'),
  key(17, 'Hatch Key', 'ᛁ', 123.5, '7 11', 'Tied to a dog tag. The name has been filed off and stamped again, several times.'),
];

const bp = (slug: string, name: string, recipes: string[], rarity: Rarity, minDepth: number, description: string, floors = ALL) =>
  item(`item.blueprint.${slug}`, name, 'blueprint', 0.05, 0, rarity, description, {
    unique: true, secure: true, floors, blueprint: { recipes: recipes.map(r => `recipe.${r}`) }, use: { time: 5, special: 'read' },
    loot: ['cabinet desk toolbox meg corpse', rarity === 'epic' ? 0.06 : rarity === 'rare' ? 0.12 : 0.2, minDepth],
  });
const BLUEPRINTS: ItemDef[] = [
  bp('spray', 'Blueprint: Anti-Entity Spray', ['spray'], 'uncommon', 1, 'Lab sheet, coffee ring, underlined twice: "NOT for use on facelings, they just look disappointed".'),
  bp('fire_salt', 'Blueprint: Fire Salt', ['fire_salt'], 'uncommon', 1, 'The margins are singed, which counts as peer review.'),
  bp('noisemaker', 'Blueprint: Noisemaker', ['noisemaker'], 'uncommon', 0, 'A clockwork diagram with the note "louder" added in four different hands.'),
  bp('beacon', 'Blueprint: Anchor Beacon', ['beacon'], 'rare', 2, 'How to persuade a room. The mathematics is mostly apology.'),
  bp('battery_bank', 'Blueprint: Battery Bank', ['battery_bank'], 'uncommon', 1, 'A wiring plan for storing tomorrow\'s light.'),
  bp('purifier_unit', 'Blueprint: Water Purifier', ['purifier_unit', 'portable_purifier'], 'uncommon', 1, 'Two designs, one filter. Drawn by someone who had clearly been very ill.'),
  bp('hydroponics', 'Blueprint: Hydroponics Tray', ['hydroponics', 'seeds'], 'uncommon', 1, 'Lettuce without sun. The author has named each plant in the diagram.'),
  bp('extension_cord', 'Blueprint: Extension Cord', ['extension_cord'], 'common', 0, 'Page one: turn it off first. Page two is missing and slightly charred.'),
  bp('outlet_strip', 'Blueprint: Outlet Strip', ['outlet_strip'], 'common', 0, 'A diagram of one socket becoming six, like a family tree with worse judgement.'),
  bp('portable_stove', 'Blueprint: Camp Stove', ['portable_stove'], 'uncommon', 1, 'Drawn on the back of a menu. The menu is better, but the stove exists.'),
  bp('nail_gun_ammo', 'Blueprint: Collated Nails', ['nails'], 'uncommon', 1, 'How to make a great many small, straight things that all face the same way.'),
  bp('party_cake', 'Blueprint: Celebration Sponge', ['party_cake'], 'rare', 3, 'A recipe card with a yellow thumbprint. Serves: everyone.', '5 9 11 37'),
  bp('backpack_hiker', 'Blueprint: Load Carriage', ['backpack_hiker', 'rig_basic'], 'uncommon', 1, 'Sewing pattern, full scale, folded into a square you will never manage again.'),
  bp('generator', 'Blueprint: Generator Overhaul', ['generator_part', 'generator'], 'rare', 2, 'An exploded view. In the photograph, so is the generator.'),
  bp('refrigeration', 'Blueprint: Cold Storage', ['freezer_chest', 'fridge_basic'], 'uncommon', 1, 'Explains how to move heat from where it is to where you are.'),
  bp('first_aid', 'Blueprint: Field Medicine', ['first_aid', 'antibiotics', 'jelly_salve'], 'uncommon', 1, 'A medic\'s pocket cards, laminated. Card nine has been removed and card ten says "ignore card nine".'),
  bp('optics', 'Blueprint: Optics & Recording', ['film', 'camera'], 'uncommon', 1, 'For building a machine that sees less than you do and remembers it better.'),
  bp('scanner', 'Blueprint: Handheld Scanner', ['scanner'], 'uncommon', 2, 'A schematic with one component labelled only "ask it".'),
  bp('joinery', 'Blueprint: Joinery', ['workbench', 'shelf_metal'], 'common', 0, 'Flat-pack instructions with no words and one alarming illustration.'),
  bp('upholstery', 'Blueprint: Upholstery', ['mattress', 'armchair'], 'common', 0, 'Comfort, in six steps. Step four needs two people and an apology.'),
  bp('relay', 'Blueprint: Threshold Relay', ['relay'], 'epic', 4, 'Eleven sheets. The last one is a list of names, all but one struck through.', '2 5 6 7 8 9 11 37'),
];

const REPURPOSED: ItemDef[] = [
  item('item.component.brass', 'Key Brass', 'component', 0.03, 2, 'common', 'Filed off old keys. It still smells of pockets.', { stack: 30, floors: '' }),
  item('item.tool.blank_key', 'Hungry Blank', 'tool', 0.05, 30, 'rare', 'A key with no teeth yet. Hold it long enough and it grows some, for a door you have not met.', { stack: 3, floors: '', use: { time: 5, special: 'cutkey' } }),
];
export const BASE_ITEMS: ItemDef[] = [
  ...FOOD, ...WATER, ...MEDICAL, ...POWER, ...TOOLS, ...WEAPONS, ...AMMO, ...COMPONENTS, ...REPURPOSED, ...JUNK, ...CABLES, ...PACKS, ...RESEARCH, ...TECH, ...KEYS, ...BLUEPRINTS,
];

/** Fallback hints for canonical items: used only if no floor table places them. */
const fallback = (kinds: string, weight: number, ids: string, minDepth?: number) => {
  for (const id of ids.split(' ')) LOOT_HINTS[`item.${id}`] ??= { in: kinds.split(' ') as LootContainerKind[], weight, minDepth };
};
fallback('kitchen crate vending locker fridge', 0.8, 'food.canned_beans food.crackers water.clean_bottle water.dirty_bottle junk.empty_bottle');
fallback('fridge vending meg locker', 0.3, 'water.almond');
fallback('medkit locker suitcase', 0.6, 'water.purification_tabs medical.bandage medical.first_aid medical.sedatives medical.antibiotics');
fallback('toolbox crate car barrel desk', 0.5, 'power.battery power.fuel_can power.generator_part tool.flashlight tool.crowbar tool.repair_kit tool.film cable.short cable.extension cable.outlet_strip');
fallback('meg', 0.3, 'power.fuel_cell tool.camera tool.video_camera tool.scanner tool.beacon tool.portable_purifier tech.spray tech.fire_salt tech.radio weapon.baton pack.rig_meg pack.backpack_meg', 1);
fallback('crate suitcase locker car', 0.3, 'tool.portable_stove pack.rig_basic pack.backpack_school pack.backpack_hiker tech.noisemaker tech.party_cake');
fallback('desk crate kitchen toolbox locker poolbin car', 0.35, 'weapon.box_cutter weapon.letter_opener weapon.stapler weapon.kitchen_knife weapon.cleaver weapon.frying_pan weapon.pipe_wrench weapon.extinguisher weapon.pool_pole weapon.pool_hook weapon.net_pole weapon.chain weapon.welding_torch weapon.chlorine ammo.nails');
fallback('locker corpse crate', 0.12, 'weapon.fire_axe weapon.nail_gun weapon.pistol weapon.kalthoff ammo.pistol ammo.kalthoff tech.greek_fire', 2);
fallback('crate toolbox desk dresser', 0.8, 'component.scrap component.wiring component.cloth component.glass component.electronics');
fallback('nest corpse barrel', 0.4, 'component.jelly research.entity_sample research.water_sample');
fallback('desk cabinet corpse', 0.6, 'research.document_page');
