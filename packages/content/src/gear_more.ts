/** Second wardrobe. Mostly for being told apart in the dark: small numbers, different outlines. Models are built by art/characters/gear_x.py. */
import type { ItemDef } from '@threshold/shared';
import { g } from './gear.ts';
import { item, req } from './items.ts';

const pack = (slug: string, name: string, slot: 'rig' | 'backpack', w: number, h: number, kg: number, value: number, rarity: ItemDef['rarity'], description: string, x: Parameters<typeof item>[7] = {}): ItemDef =>
  item(`item.pack.${slug}`, name, 'pack', kg, value, rarity, description, { size: [slot === 'rig' ? 2 : 3, slot === 'rig' ? 2 : 3], pack: { slot, w, h }, ...x });

const C = 'item.component.', K = { leather: `${C}leather`, scrap: `${C}scrap`, cloth: `${C}cloth`, glass: `${C}glass`, wood: `${C}wood`, filter: `${C}filter`, wiring: `${C}wiring` };
/** What a piece comes apart into where the usual answer for its slot would be wrong. */
const PARTS: Record<string, Record<string, number>> = {
  mask_welder: { [K.scrap]: 2, [K.filter]: 1 }, mask_beak: { [K.leather]: 2, [K.glass]: 1 }, mask_goggles: { [K.cloth]: 1, [K.glass]: 1 },
  miner_helmet: { [K.leather]: 1, [K.wiring]: 1, [K.scrap]: 1 }, rain_hat: { [K.cloth]: 1 }, ear_defenders: { [K.scrap]: 1 }, watch_cap: { [K.cloth]: 1 }, flat_cap: { [K.cloth]: 1 },
  coat_oilskin: { [K.cloth]: 4, [K.leather]: 1 }, poncho: { [K.cloth]: 5 }, robe_hotel: { [K.cloth]: 4 }, gloves_welder: { [K.leather]: 2 },
  boots_wellington: { [K.scrap]: 1 }, boots_clogs: { [K.wood]: 1, [K.leather]: 1 }, satchel: { [K.leather]: 1, [K.cloth]: 1 }, vest_cork: { [K.wood]: 1, [K.cloth]: 2 }, key_ring: { [K.scrap]: 2 }, umbrella: { [K.cloth]: 1, [K.scrap]: 1 },
};
const WARDROBE: ItemDef[] = [
  // respirators with a face of their own
  g('mask_goggles', 'Scarf and Goggles', 'head', 0.35, 14, 'common', { gas: 0.35, filter: 420, visor: 'round', sanity: 1.02 }, 'A check scarf, a charcoal pad, and goggles off a motorcycle nobody has found yet. Smells of soup.', { loot: ['car locker suitcase', 0.45], rc: [18, 48] }),
  g('mask_welder', 'Welding Mask', 'head', 1.6, 48, 'uncommon', { gas: 0.6, filter: 900, armor: 0.08, visor: 'half', sanity: 1.06, thirst: 1.05 }, 'A steel plate with a dark window, and a respirator behind it. You see less. You are also seen less, which seems fair.', { loot: ['toolbox locker crate', 0.3, 1], floors: '1 2 3 11 17 34', rc: [8, 180] }),
  g('mask_beak', 'Stuffed Beak', 'head', 0.7, 55, 'rare', { gas: 0.55, filter: 1300, visor: 'round', sanity: 0.98 }, 'Waxed leather, glass eyes, and a beak packed with herbs. The herbs are fresh. There is nowhere down here to pick them.', { loot: ['dresser corpse suitcase', 0.18, 1], floors: '5 7 8 9 16 52' }),
  g('mask_escape', 'Escape Hood', 'head', 0.5, 34, 'uncommon', { gas: 0.8, sealed: 0.1, filter: 600, visor: 'panoramic', noise: 1.1, sanity: 1.08 }, 'An orange bag with a window and a tin of clean air. For leaving a building once. The instructions end at the front door.', { loot: ['medkit locker cabinet', 0.3], floors: '1 2 3 4 11 16 33 36', rc: [10, 130] }),
  // headwear
  g('miner_helmet', 'Miner\'s Helmet', 'headwear', 0.7, 44, 'uncommon', { armor: 0.09, light: true }, 'Hardened leather and a brass lamp. The number inside is on no list, and the lamp was still warm.', { loot: ['locker crate toolbox', 0.28, 1], floors: '2 3 8 17 34 46', rc: [7, 170] }),
  g('rain_hat', 'Wide Rain Hat', 'headwear', 0.35, 13, 'common', { armor: 0.01, sealed: 0.03 }, 'Oiled yellow canvas, brim to the shoulders. It has never rained here. The hat is wet.', { loot: ['locker crate car', 0.4], floors: '1 7 9 10 11 34 37 52', rc: [18, 44] }),
  g('ear_defenders', 'Ear Defenders', 'headwear', 0.25, 12, 'common', { sanity: 0.96, noise: 1.01 }, 'Take the edge off everything except the one sound you put them on for.', { loot: ['toolbox locker crate', 0.45], floors: '1 2 3 11 17 20 34', rc: [18, 42] }),
  g('watch_cap', 'Night-Watch Cap', 'headwear', 0.2, 16, 'common', { sanity: 0.95 }, 'A peaked cap with a blank brass plate. While you have it on, you are the one who is meant to be here.', { loot: ['locker desk dresser', 0.35], floors: '0 1 4 5 11 16 20 33 40', rc: [14, 58] }),
  g('flat_cap', 'Patched Flat Cap', 'headwear', 0.12, 9, 'common', { cold: 0.04, sanity: 0.97 }, 'Tweed, with one red patch. Somebody\'s grandfather would like a word, and it would be a kind one.', { size: [1, 1], loot: ['dresser suitcase car', 0.4], floors: '4 5 9 10 11 52', rc: [18, 32] }),
  // clothes
  g('coat_oilskin', 'Long Oilskin Coat', 'body', 3.6, 58, 'uncommon', { sealed: 0.3, cold: 0.25, armor: 0.06, thirst: 1.08, speed: 0.98, noise: 1.06 }, 'To the knee, with a cape across the shoulders. It creaks when you breathe, and once or twice when you did not.', { loot: ['locker dresser car', 0.28], floors: '1 5 7 9 10 11 34 37 46 52', rc: [8, 190] }),
  g('uniform_caretaker', 'Caretaker\'s Uniform', 'body', 2.1, 26, 'common', { armor: 0.05, heat: 0.05, cold: 0.1, sanity: 0.97 }, 'Bib, braces, check shirt, a rag in the back pocket. The name tag is blank and people keep reading it out.', { loot: ['locker toolbox', 0.4], floors: '0 1 4 5 16 20 33 40', rc: [14, 82] }),
  g('vest_quilted', 'Quilted Vest', 'body', 1.7, 28, 'common', { cold: 0.3, armor: 0.03, speed: 1.01 }, 'Rust-red padding over a thick grey jumper. The pockets are warm before you put your hands in.', { loot: ['dresser car suitcase', 0.38], floors: '5 6 7 9 10 11 80', rc: [14, 88] }),
  g('poncho', 'Blanket Poncho', 'body', 2.4, 30, 'uncommon', { cold: 0.35, noise: 0.95, armor: 0.02 }, 'One blanket, one hole, good stripes. From the back you could be anybody, or furniture.', { loot: ['suitcase dresser corpse', 0.28], floors: '6 8 9 10 46 80 128', rc: [10, 105] }),
  g('coat_lab', 'Lab Coat', 'body', 1.4, 24, 'common', { sealed: 0.12, heat: 0.03, sanity: 0.96 }, 'White, more or less. Three pens in the pocket, and the red one has been used the most.', { loot: ['locker cabinet medkit', 0.38], floors: '1 3 4 11 16 17', rc: [14, 78] }),
  g('cardigan', 'Patched Cardigan', 'body', 1.6, 18, 'common', { cold: 0.18, noise: 0.9, sanity: 0.93 }, 'Mustard wool, leather elbows, mended by three different hands. The last of them was yours, though you do not sew.', { loot: ['dresser suitcase', 0.42], floors: '4 5 9 11 33 40 52', rc: [16, 60] }),
  g('robe_hotel', 'Hotel Dressing Gown', 'body', 1.8, 32, 'uncommon', { cold: 0.2, noise: 0.88, sanity: 0.94 }, 'Property of the hotel. They know you have it. They have already sent up slippers.', { loot: ['dresser suitcase', 0.4], floors: '5', rc: [8, 110] }),
  // hands
  g('gloves_fingerless', 'Fingerless Mittens', 'hands', 0.08, 6, 'common', { cold: 0.06 }, 'Knitted, with the ends left off. You can still turn a page, or a key, or a very small screw.', { loot: ['dresser suitcase desk', 0.45], rc: [18, 22] }),
  g('gloves_welder', 'Welding Gauntlets', 'hands', 0.5, 22, 'uncommon', { heat: 0.12, armor: 0.04 }, 'Thick hide, burnt in places. Shaking hands in these is mostly guesswork.', { loot: ['toolbox locker', 0.35], floors: '1 2 3 11 17 34', rc: [12, 74] }),
  g('gloves_mitts', 'Boiled Wool Mitts', 'hands', 0.15, 10, 'common', { cold: 0.16 }, 'Warm as a loaf. You will be pointing with your whole hand.', { loot: ['dresser car suitcase', 0.35], floors: '5 6 7 9 80', rc: [14, 36] }),
  // feet. The names of the models begin with boots_ so that they are heard as footwear.
  g('boots_wellington', 'Yellow Wellingtons', 'feet', 1.7, 15, 'common', { sealed: 0.16, noise: 1.06 }, 'Bright, tall, slightly too big. There is a name in marker pen inside, and a year that has not been.', { loot: ['locker crate poolbin', 0.4], floors: '1 7 9 10 11 34 37', rc: [16, 52] }),
  g('boots_slippers', 'Fleece Slippers', 'feet', 0.4, 12, 'common', { noise: 0.68, cold: 0.05, sanity: 0.96, speed: 0.99 }, 'Green felt, warm cuff, a bobble on the toe. Nothing has ever heard you coming, and one or two things have been very sorry.', { loot: ['dresser suitcase', 0.4], floors: '5 9 16 40', rc: [14, 46] }),
  g('boots_clogs', 'Wooden Clogs', 'feet', 1.3, 14, 'uncommon', { armor: 0.04, noise: 1.18 }, 'Carved from one piece each. They announce you. Somewhere further along, they are answered.', { loot: ['crate barrel dresser', 0.28], floors: '9 10 46 52 128', rc: [10, 56] }),
  // accessories
  g('vest_hivis', 'Reflective Vest', 'accessory', 0.25, 9, 'common', { sanity: 0.97 }, 'Orange mesh, two bright bands. Everyone assumes you are fixing it.', { size: [2, 2], loot: ['locker car toolbox', 0.5], rc: [22, 30] }),
  g('satchel', 'Canvas Satchel', 'accessory', 0.7, 20, 'common', { speed: 1.01 }, 'Worn on one hip. It holds a tin, a folded map of a different place, and no more than that, however you pack it.', { size: [2, 2], loot: ['desk car suitcase', 0.35], rc: [14, 64] }),
  g('vest_cork', 'Cork Life Vest', 'accessory', 1.1, 34, 'uncommon', { armor: 0.05, cold: 0.05, speed: 0.99 }, 'Sixteen blocks of cork in canvas. The stencil says how many passengers there were and does not say how many vests.', { size: [2, 3], loot: ['locker poolbin crate', 0.35, 1], floors: '7 17 37', rc: [7, 130] }),
  g('key_ring', 'Caretaker\'s Key Ring', 'accessory', 0.5, 16, 'common', { noise: 1.05, sanity: 0.93 }, 'Thirteen keys on a ring the size of a saucer. None of them open anything. It is very hard to feel lost while carrying it.', { loot: ['desk locker corpse', 0.35], floors: '0 1 4 5 16 20 33', rc: [12, 54] }),
  g('umbrella', 'Furled Umbrella', 'accessory', 0.6, 14, 'common', { sanity: 0.96 }, 'Hung from the belt like a sword. Nobody has opened it indoors, and it is always indoors.', { size: [1, 3], loot: ['car locker suitcase', 0.35], floors: '4 5 9 11 33 36', rc: [14, 48] }),
  // carrying things
  pack('rig_apron', 'Carpenter\'s Apron', 'rig', 4, 2, 0.9, 38, 'uncommon', 'Thick hide from collar to thigh, with a pocket for every pencil you will ever lose.', { loot: ['toolbox locker crate', 0.25], floors: '1 2 3 9 11 34 52', req: req(12, 135, 1, undefined, { 'item.component.leather': 3 }), salvage: { [K.leather]: 3 } }),
  pack('backpack_basket', 'Wicker Pack Basket', 'backpack', 5, 5, 1.4, 42, 'uncommon', 'Woven willow with leather straps and a cloth over the top. Things settle to the bottom of it, and the bottom is a little further down than it looks.', { loot: ['crate barrel car', 0.22], floors: '8 9 10 46 52 128', req: req(12, 150, 1, undefined, { 'item.component.wood': 3, 'item.component.leather': 1 }), salvage: { [K.wood]: 2, [K.leather]: 1 } }),
];
export const GEAR_MORE: ItemDef[] = WARDROBE.map(i => (PARTS[i.id.slice(10)] ? { ...i, salvage: PARTS[i.id.slice(10)]! } : i));
