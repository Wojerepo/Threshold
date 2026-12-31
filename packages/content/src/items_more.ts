/** A second round of things to find, eat, burn, throw and trade. Same helpers and rules as items.ts. */
import type { ItemDef, Rarity, RecipeDef, UseDef } from '@threshold/shared';
import { item, req } from './items.ts';

type X = Parameters<typeof item>[7];
const C = 'item.component.', GLASS = `${C}glass`, SCRAP = `${C}scrap`, CLOTH = `${C}cloth`, WIRE = `${C}wiring`, TAPE = `${C}tape`, ELEC = `${C}electronics`, BOLT = `${C}fasteners`, SALT = `${C}salt`, LEATHER = `${C}leather`, VALVE = `${C}valve`, SPRING = `${C}springs`;
const BOTTLE = 'item.junk.empty_bottle', CLEAN = 'item.water.clean_bottle';
const food = (slug: string, name: string, kg: number, value: number, rarity: Rarity, mins: number, use: Omit<UseDef, 'time'> & { time?: number }, description: string, x: X = {}) =>
  item(`item.food.${slug}`, name, 'food', kg, value, rarity, description, { spoilageRate: mins ? +(1 / mins).toFixed(5) : 0, use: { time: 3, ...use }, ...x });
const drink = (slug: string, name: string, kg: number, value: number, rarity: Rarity, use: Omit<UseDef, 'time'> & { time?: number }, description: string, x: X = {}) =>
  item(`item.water.${slug}`, name, 'water', kg, value, rarity, description, { use: { time: 2, ...use }, ...x });

export const MORE_ITEMS: ItemDef[] = [
  // issued to somebody
  drink('canteen', 'Field Canteen', 0.9, 14, 'common', { water: 46, stamina: 6, time: 3 }, 'Dented enamel in a wool jacket, still full. The name scratched on the base has been scratched out, politely.', { size: [1, 2], loot: ['armory locker kit', 0.4], floors: '1 2 3 4 8 11 17 34', req: req(26, 36, 1), salvage: { [SCRAP]: 1, [CLOTH]: 1 } }),
  food('ration_chocolate', 'Ration Chocolate', 0.12, 9, 'common', 0, { food: 18, stamina: 25, sanity: 3, time: 3 }, 'Made to taste only slightly better than a boiled potato, so that nobody would eat it early. It worked. Here it is.', { stack: 4, loot: ['armory locker car kit', 0.5, 0, 2], req: req(36, 26, 2), salvage: { 'item.food.spoiled_mush': 1 } }),
  item('item.medical.field_dressing', 'Field Dressing', 'medical', 0.1, 16, 'uncommon', 'A pad, two long tails, and a diagram of a calm man putting it on himself.', { stack: 3, use: { health: 34, time: 3 }, loot: ['armory medkit kit', 0.35], req: req(20, 60, 1), salvage: { [CLOTH]: 1 } }),
  item('item.tool.gun_oil', 'Gun Oil and Pull-Through', 'tool', 0.3, 30, 'uncommon', 'Oil, a brush, and a cord with a rag on the end. Good for anything with a mechanism, and for the nerves of the person doing it.', { size: [2, 1], use: { time: 6, special: 'repair' }, loot: ['armory locker toolbox kit', 0.3], req: req(12, 110, 1), salvage: { [SCRAP]: 1, [CLOTH]: 1 } }),
  item('item.tool.angle_lamp', 'Angle-Head Lamp', 'tool', 0.35, 34, 'uncommon', 'Olive plastic with the lamp on sideways, so it can hang from a strap and look where you are going.', { size: [1, 2], device: { kind: 'flashlight', charge: 1300, signal: false }, loot: ['armory locker kit', 0.3], floors: '1 2 3 4 8 11 17 34', req: req(12, 120, 1), salvage: { [WIRE]: 1, [SCRAP]: 1 } }),
  item('item.junk.dog_tags', 'Identity Discs', 'junk', 0.02, 24, 'uncommon', 'Two discs on a bootlace. Name, number, blood group. Under religion it says "not any more".', { stack: 6, secure: true, loot: ['armory corpse kit', 0.35], salvage: { [SCRAP]: 1 } }),
  item('item.junk.medal', 'Campaign Medal', 'junk', 0.04, 58, 'rare', 'Bronze, with a striped ribbon. The campaign is a corridor number.', { secure: true, loot: ['armory dresser kit', 0.12], salvage: { [SCRAP]: 1, [CLOTH]: 1 } }),
  item('item.research.map_case', 'Map Case', 'research', 0.5, 44, 'rare', 'Six sheets under scratched celluloid, in grease pencil. The front line goes through a kitchen, up some stairs, and round again.', { size: [2, 2], secure: true, loot: ['armory kit', 0.16], salvage: { 'item.research.document_page': 1, [CLOTH]: 1 } }),
  // food
  food('pickles', 'Jar of Pickles', 0.6, 9, 'common', 0, { food: 18, water: 6, sick: 0.04 }, 'Seven gherkins and one thing that is nearly a gherkin. Everybody leaves it until last.', { loot: ['kitchen fridge crate', 0.5], req: req(40, 26, 1), salvage: { [GLASS]: 1 } }),
  food('honey', 'Jar of Honey', 0.5, 22, 'uncommon', 0, { food: 26, sanity: 6, health: 4, stamina: 15 }, 'It does not go off. The label shows a bee with the right number of legs, which took some of us a while to notice.', { loot: ['kitchen dresser meg', 0.25], salvage: { [GLASS]: 1 } }),
  food('shortbread', 'Shortbread Tin', 0.6, 16, 'uncommon', 0, { food: 40, water: -8, sanity: 5, time: 4 }, 'Nine times in ten it is sewing things. This is the tenth.', { size: [2, 1], loot: ['dresser desk suitcase kitchen', 0.3], req: req(18, 60, 1), salvage: { [SCRAP]: 1 } }),
  food('boiled_sweets', 'Bag of Boiled Sweets', 0.12, 6, 'common', 0, { food: 7, sanity: 3, stamina: 12, time: 2 }, 'All one lump by now. You break a piece off on the corner of something.', { stack: 4, loot: ['desk car suitcase vending', 0.6, 0, 2], req: req(60, 20, 2), salvage: { 'item.food.spoiled_mush': 1 } }),
  food('raised_pie', 'Raised Pie', 0.6, 14, 'common', 30, { food: 48, sanity: 2, time: 4 }, 'Hot-water crust, crimped by hand. There are four thumbprints along the edge and they are all from left thumbs.', { size: [2, 1], loot: ['fridge kitchen', 0.4], floors: '1 4 5 9 11 16 20', salvage: { 'item.food.spoiled_mush': 1 } }),
  food('dried_apricots', 'Dried Apricots', 0.15, 7, 'common', 0, { food: 16, stamina: 8, water: -2 }, 'Small, orange and leathery. They look like ears, so do not look.', { stack: 4, loot: ['suitcase locker kitchen', 0.45], salvage: { 'item.component.seeds': 1 } }),
  // drink
  drink('tea_flask', 'Flask of Tea', 0.8, 20, 'uncommon', { water: 34, sanity: 14, stamina: 15, time: 4 }, 'Still hot, still with milk in. Whoever poured it cannot have gone far. That was some time ago now.', { size: [1, 2], loot: ['car locker desk', 0.3], floors: '1 2 3 4 5 9 11 16 20 34', salvage: { [SCRAP]: 1, [GLASS]: 1 } }),
  drink('ginger_beer', 'Stone Ginger Beer', 0.7, 12, 'common', { water: 26, food: 4, sanity: 3, stamina: 12, returns: BOTTLE }, 'A brown stone bottle with a wire cork. It has been waiting to go off for a very long time.', { stack: 2, loot: ['kitchen crate barrel', 0.45], req: req(32, 34, 1), salvage: { [GLASS]: 1 } }),
  drink('nerve_tonic', 'Nerve Tonic', 0.3, 26, 'uncommon', { water: 4, sanity: 28, health: -3, stamina: -12, returns: BOTTLE }, 'One spoonful for the nerves. Two for the family. The dose for a building is not given.', { stack: 2, secure: true, loot: ['medkit dresser desk', 0.3], salvage: { [GLASS]: 1 } }),
  // light and tools
  item('item.tool.safety_lamp', 'Brass Safety Lamp', 'tool', 1.5, 46, 'uncommon', 'Gauze, brass and a small yellow flame that wants for nothing but a new battery. Nobody has found where the battery goes. They fit it anyway.', { size: [1, 2], device: { kind: 'lantern', charge: 1700, signal: false }, loot: ['locker crate toolbox', 0.22, 1], floors: '2 3 8 34 46 52', req: req(10, 175, 1, undefined, { [GLASS]: 1 }), salvage: { [SCRAP]: 2, [GLASS]: 1, [WIRE]: 1 } }),
  item('item.tool.penlight', 'Penlight', 'tool', 0.05, 14, 'common', 'A doctor\'s torch. Good for one pupil at a time.', { device: { kind: 'flashlight', charge: 420, signal: false }, loot: ['medkit desk suitcase', 0.45], req: req(34, 52, 1), salvage: { [WIRE]: 1, [SCRAP]: 1 } }),
  // parts
  item(LEATHER, 'Leather Offcuts', 'component', 0.25, 5, 'common', 'Belts, satchel flaps, one tongue of a shoe. Smells of a good shop.', { stack: 8, loot: ['suitcase dresser crate', 0.6, 0, 2], salvage: { [CLOTH]: 1 } }),
  item(VALVE, 'Radio Valves', 'component', 0.08, 15, 'uncommon', 'Glass bulbs with a little silver city inside. Two of them glow in the box if you do not look straight at them.', { stack: 6, loot: ['desk cabinet crate', 0.3], req: req(16, 62, 1), salvage: { [GLASS]: 1 } }),
  item(SPRING, 'Clock Springs', 'component', 0.1, 9, 'common', 'Blue steel, tightly coiled. Kept in a tin, because of last time.', { stack: 6, loot: ['desk dresser toolbox', 0.45, 0, 2], salvage: { [SCRAP]: 1 } }),
  // paper and evidence
  item('item.research.wall_core', 'Wall Core', 'research', 0.9, 30, 'uncommon', 'A finger of wall, drilled out and labelled. Plaster, brick, plaster, brick, plaster, brick. They stopped at two metres because the drill did.', { size: [1, 2], secure: true, loot: ['meg crate locker', 0.25, 1], salvage: { 'item.junk.minerals': 1 } }),
  item('item.research.tape_reel', 'Reel of Tape', 'research', 0.3, 32, 'uncommon', 'Forty minutes of an empty room. At minute thirty-one somebody in the room says "again".', { secure: true, use: { time: 6, special: 'read' }, loot: ['cabinet desk meg', 0.22, 1], salvage: { [TAPE]: 1, [SCRAP]: 1 } }),
  item('item.research.star_chart', 'Chart of No Sky', 'research', 0.05, 40, 'rare', 'A star chart, carefully inked, on the back of a floor plan. The two line up.', { size: [2, 1], secure: true, use: { time: 6, special: 'read' }, loot: ['cabinet corpse meg', 0.12, 2], salvage: { 'item.research.document_page': 1 } }),
  // things people kept
  item('item.junk.music_box', 'Music Box', 'junk', 0.4, 36, 'uncommon', 'Eighteen notes, one tooth missing. You hum the missing one without meaning to.', { loot: ['dresser suitcase', 0.25], salvage: { [SPRING]: 1, 'item.component.wood': 1 } }),
  item('item.junk.false_teeth', 'False Teeth', 'junk', 0.06, 9, 'common', 'Uppers and lowers, in a glass. Turn the glass round if you want to sleep.', { loot: ['dresser medkit suitcase', 0.4], salvage: { [GLASS]: 1 } }),
  item('item.junk.barometer', 'Banjo Barometer', 'junk', 1.1, 38, 'uncommon', 'Set to CHANGE. Tap it and it goes to CHANGE.', { size: [1, 3], loot: ['dresser cabinet', 0.2], floors: '4 5 9 11 16', salvage: { [GLASS]: 1, 'item.component.wood': 1 } }),
  item('item.junk.china_head', 'China Doll\'s Head', 'junk', 0.25, 28, 'uncommon', 'Painted cheeks, real lashes, no body. The hairline has been filled in with pencil, recently.', { loot: ['dresser suitcase crate mailbox', 0.22], salvage: { [GLASS]: 1 } }),
  item('item.junk.postcards', 'Bundle of Postcards', 'junk', 0.12, 8, 'common', 'Thirty views of the same pier. "Weather fine, wish you were here" on every one, and your address.', { stack: 4, loot: ['desk mailbox suitcase', 0.45], salvage: { 'item.research.document_page': 1 } }),
  // to hit things with
  item('item.weapon.sickle', 'Hay Sickle', 'weapon', 0.7, 24, 'uncommon', 'Kept sharp by somebody with a great deal of grass and one song.', { size: [1, 2], weapon: { kind: 'melee', damage: 28, reach: 1.35, cooldown: 0.75, stamina: 8, noise: 7, durability: 55, bonus: { 'entity.troglosidae': 1.3, 'entity.clump': 1.2 } }, loot: ['crate barrel toolbox', 0.3], floors: '9 10 34 46 52 128', salvage: { [SCRAP]: 1, 'item.component.wood': 1 } }),
  item('item.weapon.golf_club', 'Bent Golf Club', 'weapon', 0.6, 15, 'common', 'A seven iron. It was straight when it went in the car.', { size: [1, 4], weapon: { kind: 'melee', damage: 23, reach: 1.9, cooldown: 0.95, stamina: 9, noise: 10, durability: 45 }, loot: ['car locker suitcase', 0.4], floors: '1 4 5 9 11 33 40', req: req(18, 70, 1), salvage: { [SCRAP]: 1, [LEATHER]: 1 } }),
  item('item.weapon.rolling_pin', 'Rolling Pin', 'weapon', 0.9, 9, 'common', 'Floured. It has been a very long wait at the top of those stairs.', { size: [1, 2], weapon: { kind: 'melee', damage: 19, reach: 1.2, cooldown: 0.7, stamina: 7, noise: 9, durability: 90 }, loot: ['kitchen', 0.6], floors: '4 5 9 11 33', salvage: { 'item.component.wood': 1 } }),
  // to throw
  item('item.tech.alarm_clock', 'Wind-up Alarm Clock', 'tech', 0.4, 16, 'common', 'Two bells and a hammer. Wind it, throw it, and let somebody else be late.', { stack: 2, use: { time: 0.8, special: 'noise' }, loot: ['dresser desk suitcase', 0.4], floors: '4 5 9 11 16 40', req: req(22, 58, 1, undefined, { [SPRING]: 1 }), salvage: { [SPRING]: 1, [SCRAP]: 1 } }),
  item('item.tech.flash_powder', 'Flash Powder', 'tech', 0.1, 30, 'uncommon', 'A photographer\'s tin. "For happy groups." It goes off all at once, and so do they.', { stack: 3, use: { time: 0.6, special: 'firesalt' }, loot: ['desk cabinet meg', 0.18, 1], salvage: { [SALT]: 1, [SCRAP]: 1 } }),
];

const r = (slug: string, name: string, station: RecipeDef['station'], inputs: Record<string, number>, out: string, time: number, count = 1, power = 0): RecipeDef =>
  ({ id: `recipe.${slug}`, name, station, inputs, output: { id: out, count }, time, ...(power ? { power } : {}), blueprint: null });
export const MORE_RECIPES: RecipeDef[] = [
  r('tea_flask', 'Brew a Flask of Tea', 'stove', { [CLEAN]: 1, 'item.food.greens': 1, 'item.food.boiled_sweets': 1 }, 'item.water.tea_flask', 10, 1, 1),
  r('raised_pie', 'Bake a Raised Pie', 'stove', { 'item.food.raw_meat': 1, 'item.food.bread': 1, 'item.food.eggs': 1 }, 'item.food.raised_pie', 18, 2, 1),
  r('alarm_clock', 'Wind-up Alarm Clock', 'bench', { [SPRING]: 2, [SCRAP]: 1, [BOLT]: 1 }, 'item.tech.alarm_clock', 10),
  r('flash_powder', 'Mix Flash Powder', 'bench', { [SALT]: 2, 'item.power.battery': 1, [GLASS]: 1 }, 'item.tech.flash_powder', 12),
  r('safety_lamp', 'Brass Safety Lamp', 'bench', { [SCRAP]: 2, [GLASS]: 1, [WIRE]: 1, 'item.power.battery': 1, [LEATHER]: 1 }, 'item.tool.safety_lamp', 16),
  r('radio_valved', 'Build a Handheld Radio', 'bench', { [VALVE]: 2, [ELEC]: 1, [WIRE]: 2, 'item.power.battery': 1 }, 'item.tech.radio', 18),
  r('gloves_welder', 'Stitch Welding Gauntlets', 'bench', { [LEATHER]: 4, [TAPE]: 1 }, 'item.gear.gloves_welder', 12),
  r('satchel', 'Stitch a Satchel', 'bench', { [LEATHER]: 3, [CLOTH]: 3 }, 'item.gear.satchel', 14),
  r('gloves_fingerless', 'Cut Down Some Gloves', 'hand', { [CLOTH]: 2 }, 'item.gear.gloves_fingerless', 6),
  r('poncho', 'Cut a Hole in a Blanket', 'hand', { [CLOTH]: 7, [LEATHER]: 1 }, 'item.gear.poncho', 10),
];
