import type { RecipeDef } from '@threshold/shared';

const C = 'item.component.';
const SCRAP = `${C}scrap`, WIRE = `${C}wiring`, WOOD = `${C}wood`, CLOTH = `${C}cloth`, ELEC = `${C}electronics`, BOLT = `${C}fasteners`, GLASS = `${C}glass`, TAPE = `${C}tape`, FILTER = `${C}filter`, LENS = `${C}lens`, MOTOR = `${C}motor`, SALT = `${C}salt`, JELLY = `${C}jelly`, SILK = `${C}silk`;
const CLEAN = 'item.water.clean_bottle';

const r = (slug: string, name: string, station: RecipeDef['station'], inputs: Record<string, number>, out: string, time: number, x: { count?: number; bp?: string; docs?: string[]; power?: number } = {}): RecipeDef => ({
  id: `recipe.${slug}`, name, station, inputs, output: { id: out, count: x.count ?? 1 }, time,
  ...(x.power ? { power: x.power } : {}), blueprint: x.bp ? `item.blueprint.${x.bp}` : null, ...(x.docs ? { requiresDocs: x.docs } : {}),
});
/** Stove jobs draw the stove's own power; `power` is the extra lump for the cook itself. */
const cook = (slug: string, name: string, inputs: Record<string, number>, out: string, time = 12, count = 1) => r(slug, name, 'stove', inputs, `item.food.${out}`, time, { power: 1, count });

export const BASE_RECIPES: RecipeDef[] = [
  // known from the start: by hand
  r('bandage', 'Tear Bandages', 'hand', { [CLOTH]: 2 }, 'item.medical.bandage', 4),
  r('splint', 'Tape a Splint', 'hand', { [WOOD]: 1, [TAPE]: 1 }, 'item.medical.splint', 6),
  r('spear', 'Improvised Spear', 'hand', { [WOOD]: 2, [SCRAP]: 1, [TAPE]: 1 }, 'item.weapon.spear', 8),
  r('net_pole', 'Weighted Net', 'hand', { 'item.weapon.pool_pole': 1, [CLOTH]: 2, [SCRAP]: 1 }, 'item.weapon.net_pole', 8),
  r('sandwich', 'Make a Sandwich', 'hand', { 'item.food.bread': 1, 'item.food.cheese': 1 }, 'item.food.sandwich', 5, { count: 2 }),
  r('jelly_toast', 'Jelly Toast', 'hand', { 'item.food.bread': 1, [JELLY]: 1 }, 'item.food.jelly_toast', 5, { count: 2 }),
  // known from the start: bench
  r('cable_short', 'Short Cable', 'bench', { [WIRE]: 3, [TAPE]: 1 }, 'item.cable.short', 8),
  r('repair_kit', 'Repair Kit', 'bench', { [SCRAP]: 2, [BOLT]: 2, [TAPE]: 1 }, 'item.tool.repair_kit', 10),
  r('table_folding', 'Folding Table', 'bench', { [WOOD]: 3, [BOLT]: 2 }, 'furniture.table.folding', 14),
  r('compost_bin', 'Compost Bin', 'bench', { [WOOD]: 4, [BOLT]: 2 }, 'furniture.compost.bin', 14),
  r('silk_bandage', 'Silk Dressings', 'bench', { [SILK]: 1, [CLOTH]: 1 }, 'item.medical.bandage', 8, { count: 4 }),
  // known from the start: stove
  r('boil_water', 'Boil Murky Water', 'stove', { 'item.water.dirty_bottle': 1 }, CLEAN, 8, { power: 1 }),
  cook('cooked_meat', 'Sear Meat', { 'item.food.raw_meat': 1 }, 'cooked_meat'),
  cook('grilled_fish', 'Grill Fish', { 'item.food.raw_fish': 1 }, 'grilled_fish'),
  cook('fried_egg', 'Fry an Egg', { 'item.food.eggs': 1 }, 'fried_egg', 6),
  cook('baked_potato', 'Bake a Potato', { 'item.food.potato': 1 }, 'baked_potato', 16),
  cook('fried_mushrooms', 'Fry Cave Mushrooms', { 'item.food.mushroom': 1 }, 'fried_mushrooms', 8),
  cook('hot_soup', 'Heat Soup', { 'item.food.canned_soup': 1 }, 'hot_soup', 8),
  cook('hot_dinner', 'Heat a Frozen Dinner', { 'item.food.frozen_dinner': 1 }, 'hot_dinner', 10),
  cook('noodles', 'Boil Noodles', { 'item.food.instant_noodles': 1, [CLEAN]: 1 }, 'noodles', 8),
  cook('rice_bowl', 'Cook Rice', { 'item.food.rice': 1, [CLEAN]: 1 }, 'rice_bowl', 14, 2),
  cook('omelette', 'Cheese Omelette', { 'item.food.eggs': 2, 'item.food.cheese': 1 }, 'omelette', 10),
  cook('stew', 'Threshold Stew', { 'item.food.raw_meat': 1, 'item.food.potato': 2, 'item.food.canned_corn': 1, [CLEAN]: 1 }, 'stew', 24),
  cook('chowder', 'Drowned Man\'s Chowder', { 'item.food.raw_fish': 1, 'item.food.potato': 1, 'item.food.milk': 1 }, 'chowder', 20),
  cook('cooked_spider', 'Steam a Troglosidae Leg', { 'item.food.spider_leg': 1 }, 'cooked_spider', 14),
  cook('thing_steak', 'Cook Leviathan (Inadvisable)', { 'item.food.thing_flesh': 1 }, 'thing_steak', 14),
  r('blank_key', 'Hungry Blank', 'bench', { 'item.component.brass': 6, [ELEC]: 1 }, 'item.tool.blank_key', 12),
  // blueprint-gated
  r('spray', 'Anti-Entity Spray', 'bench', { 'item.water.almond': 1, [SALT]: 1, [GLASS]: 1, 'item.research.entity_sample': 1 }, 'item.tech.spray', 14, { bp: 'spray', docs: ['archive.entity.smiler'], count: 2 }),
  r('fire_salt', 'Fire Salt', 'bench', { [SALT]: 2, 'item.power.fuel_bottle': 1, 'item.research.entity_sample': 1 }, 'item.tech.fire_salt', 14, { bp: 'fire_salt', docs: ['archive.entity.hound'], count: 2 }),
  r('noisemaker', 'Noisemaker', 'bench', { [SCRAP]: 1, [MOTOR]: 1, [BOLT]: 1 }, 'item.tech.noisemaker', 10, { bp: 'noisemaker', count: 2 }),
  r('extender', 'Signal Extender', 'bench', { [ELEC]: 1, [WIRE]: 2, [SCRAP]: 1, 'item.power.battery': 1 }, 'item.tool.extender', 12, { count: 2 }),
  r('rope', 'Guide Rope', 'hand', { [CLOTH]: 4, [TAPE]: 1 }, 'item.tool.rope', 10),
  r('glowstick', 'Glowsticks', 'hand', { [GLASS]: 1, [SALT]: 1 }, 'item.tool.glowstick', 8, { count: 10 }),
  r('beacon', 'Anchor Beacon', 'bench', { [ELEC]: 2, [WIRE]: 2, [SCRAP]: 2, 'item.power.battery': 1 }, 'item.tool.beacon', 18, { bp: 'beacon', docs: ['archive.anomaly.rearrangement'], power: 5 }),
  r('battery_bank', 'Battery Bank', 'bench', { 'item.power.battery': 6, [WIRE]: 6, [ELEC]: 2, [SCRAP]: 4 }, 'furniture.battery.bank', 30, { bp: 'battery_bank' }),
  r('purifier_unit', 'Purifier Unit', 'bench', { [FILTER]: 3, [SCRAP]: 4, [WIRE]: 3, [GLASS]: 2, [MOTOR]: 1 }, 'furniture.purifier.unit', 28, { bp: 'purifier_unit' }),
  r('portable_purifier', 'Pump Purifier', 'bench', { [FILTER]: 2, [SCRAP]: 1, 'item.junk.empty_bottle': 1, [TAPE]: 1 }, 'item.tool.portable_purifier', 16, { bp: 'purifier_unit' }),
  r('hydroponics', 'Hydroponics Tray', 'bench', { [SCRAP]: 3, [WIRE]: 3, [GLASS]: 3, 'item.component.seeds': 2 }, 'furniture.hydroponics.tray', 26, { bp: 'hydroponics' }),
  r('seeds', 'Save Seeds', 'hand', { 'item.food.greens': 2 }, 'item.component.seeds', 6, { bp: 'hydroponics' }),
  r('outlet_strip', 'Outlet Strip', 'bench', { [WIRE]: 3, [ELEC]: 1, [SCRAP]: 1 }, 'item.cable.outlet_strip', 12, { bp: 'outlet_strip' }),
  r('extension_cord', 'Extension Cord', 'bench', { 'item.cable.short': 2, [TAPE]: 1 }, 'item.cable.extension', 10, { bp: 'extension_cord' }),
  r('backpack_hiker', 'Hiker\'s Pack', 'bench', { 'item.pack.backpack_school': 1, [CLOTH]: 8, [SCRAP]: 2, [TAPE]: 1 }, 'item.pack.backpack_hiker', 24, { bp: 'backpack_hiker' }),
  r('rig_basic', 'Tool Vest', 'bench', { [CLOTH]: 5, [TAPE]: 1 }, 'item.pack.rig_basic', 14, { bp: 'backpack_hiker' }),
  r('generator_part', 'Machine a Generator Part', 'bench', { [SCRAP]: 6, [MOTOR]: 1, [BOLT]: 2 }, 'item.power.generator_part', 20, { bp: 'generator', power: 5 }),
  r('generator', 'Portable Generator', 'bench', { 'item.power.generator_part': 3, [SCRAP]: 8, [WIRE]: 4, [BOLT]: 4 }, 'furniture.generator.portable', 40, { bp: 'generator' }),
  r('fridge_basic', 'Rebuilt Refrigerator', 'bench', { [SCRAP]: 8, [MOTOR]: 2, [WIRE]: 5, [ELEC]: 1 }, 'furniture.fridge.basic', 32, { bp: 'refrigeration' }),
  r('freezer_chest', 'Chest Freezer', 'bench', { [SCRAP]: 10, [MOTOR]: 3, [WIRE]: 6, [ELEC]: 1 }, 'furniture.freezer.chest', 36, { bp: 'refrigeration' }),
  r('first_aid', 'First Aid Kit', 'bench', { 'item.medical.bandage': 3, 'item.medical.painkillers': 1, [TAPE]: 1 }, 'item.medical.first_aid', 12, { bp: 'first_aid' }),
  r('antibiotics', 'Culture Antibiotics', 'bench', { 'item.food.spoiled_mush': 3, [GLASS]: 1, [SALT]: 1 }, 'item.medical.antibiotics', 20, { bp: 'first_aid' }),
  r('jelly_salve', 'Jelly Salve', 'bench', { [JELLY]: 1, 'item.medical.bandage': 1 }, 'item.medical.jelly_salve', 10, { bp: 'first_aid', docs: ['archive.entity.deathmoth'], count: 2 }),
  r('film', 'Respool Film', 'bench', { [GLASS]: 1, [TAPE]: 1 }, 'item.tool.film', 8, { bp: 'optics', count: 2 }),
  r('camera', 'Stills Camera', 'bench', { [LENS]: 1, [ELEC]: 2, [SCRAP]: 1, [BOLT]: 1 }, 'item.tool.camera', 20, { bp: 'optics' }),
  r('scanner', 'Handheld Scanner', 'bench', { [LENS]: 1, [ELEC]: 4, [WIRE]: 2 }, 'item.tool.scanner', 24, { bp: 'scanner', power: 5 }),
  r('portable_stove', 'Camp Stove', 'bench', { [SCRAP]: 4, [BOLT]: 2, 'item.power.fuel_bottle': 1 }, 'item.tool.portable_stove', 16, { bp: 'portable_stove' }),
  r('nails', 'Collated Nails', 'bench', { [BOLT]: 2, [SCRAP]: 1 }, 'item.ammo.nails', 8, { bp: 'nail_gun_ammo', count: 12 }),
  r('party_cake', 'Party Cake', 'stove', { 'item.food.bread': 1, 'item.food.eggs': 2, 'item.food.candy_bar': 2 }, 'item.tech.party_cake', 20, { bp: 'party_cake', docs: ['archive.entity.partygoer'], power: 1 }),
  r('workbench', 'Workbench', 'hand', { [WOOD]: 6, [SCRAP]: 3, [BOLT]: 5 }, 'furniture.table.workbench', 30, { bp: 'joinery' }),
  r('shelf_metal', 'Metal Shelving', 'bench', { [SCRAP]: 6, [BOLT]: 3 }, 'furniture.shelf.metal', 16, { bp: 'joinery' }),
  r('mattress', 'Stuff a Mattress', 'bench', { [CLOTH]: 10 }, 'furniture.mattress.single', 16, { bp: 'upholstery' }),
  r('armchair', 'Armchair', 'bench', { [CLOTH]: 6, [WOOD]: 4, [BOLT]: 2 }, 'furniture.chair.armchair', 22, { bp: 'upholstery' }),
  r('relay', 'Threshold Relay', 'bench', { 'item.research.anomalous_shard': 2, 'item.power.fuel_cell': 2, 'item.power.generator_part': 2, [ELEC]: 12, [WIRE]: 10, [SILK]: 2 }, 'item.tech.relay', 90, { bp: 'relay', docs: ['archive.anomaly.threshold', 'archive.anomaly.asymmetric_door'], power: 60 }),
];
