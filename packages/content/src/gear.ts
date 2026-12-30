import type { ItemDef, Rarity, WearDef } from '@threshold/shared';
import { item, req } from './items.ts';

const C = 'item.component.', CLOTH = `${C}cloth`, SCRAP = `${C}scrap`, FILTER = `${C}filter`;
interface G { size?: [number, number]; floors?: string; loot?: [string, number, number?]; rc?: [number, number]; dur?: number; noReq?: boolean }
export const g = (slug: string, name: string, slot: WearDef['slot'], kg: number, value: number, rarity: Rarity, wear: Omit<WearDef, 'slot' | 'model'>, description: string, x: G = {}): ItemDef =>
  item(`item.gear.${slug}`, name, 'gear', kg, value, rarity, description, {
    size: x.size ?? (slot === 'body' ? [3, 4] : slot === 'accessory' || slot === 'hands' ? [1, 1] : [2, 2]), ...(x.floors ? { floors: x.floors } : {}), ...(x.loot ? { loot: x.loot } : {}),
    ...(x.rc ? { req: req(x.rc[0], x.rc[1]) } : {}), wear: { slot, model: slug, ...wear }, salvage: { [slot === 'head' ? FILTER : slot === 'body' ? CLOTH : slot === 'headwear' && !wear.light ? SCRAP : CLOTH]: slot === 'body' ? 3 : 1 },
  });
export const GEAR: ItemDef[] = [
  // respirators: nobody goes in without one
  g('mask_dust', 'Dust Mask', 'head', 0.05, 5, 'common', { gas: 0.25, filter: 240, visor: 'none', sanity: 1.05 }, 'Moulded paper and two elastic straps. Better than nothing, which is the whole of its reputation.', { loot: ['toolbox crate medkit locker', 0.8], rc: [40, 20] }),
  g('mask_improvised', 'Bottle Respirator', 'head', 0.3, 9, 'common', { gas: 0.4, filter: 360, visor: 'half', sanity: 1.05 }, 'A cut bottle, three shirts and a roll of tape. Everything looks slightly green from in here.', { loot: ['corpse suitcase locker', 0.5] }),
  g('mask_half', 'Half-Face Respirator', 'head', 0.4, 26, 'common', { gas: 0.6, filter: 900, visor: 'none' }, 'Rubber, webbing, two cartridges. It leaves a mark that never quite fades.', { loot: ['toolbox locker crate', 0.6], rc: [26, 95] }),
  g('mask_fullface', 'Full-Face Respirator', 'head', 0.8, 60, 'uncommon', { gas: 0.85, sealed: 0.15, armor: 0.04, filter: 1100, visor: 'panoramic', thirst: 1.05 }, 'A wide curved lens and a proper seal. You can hear yourself think, and also breathe.', { loot: ['locker crate meg', 0.35, 2], floors: '1 2 3 7 8 11 4', rc: [8, 260] }),
  g('mask_surplus', 'Surplus Gas Mask', 'head', 1.1, 42, 'uncommon', { gas: 0.75, sealed: 0.1, filter: 1500, visor: 'round', sanity: 1.12, noise: 1.05 }, 'Grey rubber, round eyes, a long hose to a tin on the hip. Smells of somebody else\'s war.', { loot: ['locker crate car corpse', 0.4, 1], floors: '1 2 3 9 11 5' }),
  g('mask_canister', 'Canister Mask', 'head', 0.9, 85, 'rare', { gas: 0.92, sealed: 0.2, armor: 0.06, filter: 1800, visor: 'full' }, 'Service issue, service unknown. The canister is dated next year.', { loot: ['locker crate meg corpse', 0.2, 3], floors: '1 2 3 9 11' }),
  g('mask_rebreather', 'Rebreather', 'head', 4.2, 130, 'rare', { gas: 1, sealed: 0.2, filter: 1500, air: 180, visor: 'full', thirst: 1.05, speed: 0.97 }, 'Carries its own air in a chest bag. Three minutes under, if you do not panic. Do not panic.', { size: [3, 3], loot: ['locker poolbin meg', 0.3, 2], floors: '7 37 11' }),
  g('mask_meg', 'M.E.G. Field Mask', 'head', 0.7, 190, 'epic', { gas: 0.95, sealed: 0.25, armor: 0.06, filter: 2400, visor: 'panoramic', light: true, sanity: 0.95 }, 'Tinted lens, whisper valve, a small lamp by the temple. The status light has never once been red.', { loot: ['meg', 0.35, 3], floors: '1 2 4 9 11 8' }),
  // headwear
  g('hardhat', 'Hard Hat', 'headwear', 0.4, 16, 'common', { armor: 0.07 }, 'Scuffed yellow shell. The last owner wrote their blood type inside, then crossed it out.', { loot: ['locker toolbox crate', 0.5], floors: '1 2 3 11', rc: [18, 60] }),
  g('headlamp', 'Headlamp', 'headwear', 0.15, 30, 'uncommon', { light: true }, 'Light where you look, both hands free. Everything you look at knows it.', { size: [1, 1], loot: ['locker toolbox suitcase car', 0.4], rc: [12, 120] }),
  g('beanie', 'Wool Beanie', 'headwear', 0.1, 8, 'common', { cold: 0.08, sanity: 0.96 }, 'Knitted by someone patient.', { size: [1, 1], loot: ['dresser suitcase car', 0.5], floors: '4 5 6 7 9 11' }),
  g('trapper_hat', 'Trapper Hat', 'headwear', 0.3, 18, 'uncommon', { cold: 0.2, noise: 1.02 }, 'Fur flaps over the ears. You will hear less, and sleep better.', { loot: ['dresser car suitcase locker', 0.35], floors: '5 6 7 9' }),
  g('helmet_rescue', 'Rescue Helmet', 'headwear', 0.6, 70, 'rare', { armor: 0.12, light: true }, 'Vented shell, chin strap, a lamp in a bracket. Made for going down and coming back.', { loot: ['locker crate meg', 0.2, 2], floors: '3 7 8 11' }),
  // suits and clothing
  g('jacket_field', 'Work Jacket', 'body', 2.2, 24, 'common', { armor: 0.05, cold: 0.15 }, 'Hooded jacket, thick jumper, trousers with too many pockets. All of them have something in.', { loot: ['locker dresser car', 0.4], rc: [14, 85] }),
  g('coveralls', 'Boiler Suit', 'body', 1.8, 20, 'common', { armor: 0.06, sealed: 0.1, heat: 0.15, cold: 0.08 }, 'Oil in the weave, a name tape that says only TUESDAY.', { loot: ['locker toolbox crate', 0.5], floors: '1 2 3 7 11' }),
  g('hazmat_light', 'Disposable Suit', 'body', 0.6, 26, 'common', { sealed: 0.45, gas: 0.05, thirst: 1.1, noise: 1.2 }, 'White, papery, one careful owner. Rustles.', { loot: ['medkit locker crate', 0.5], rc: [16, 90] }),
  g('hazmat_yellow', 'Splash Suit', 'body', 3, 75, 'uncommon', { sealed: 0.75, gas: 0.1, armor: 0.06, cold: 0.15, thirst: 1.25, speed: 0.96, noise: 1.12 }, 'Heavy yellow laminate with taped seams. In some corridors you are the brightest thing for a mile.', { loot: ['locker crate meg', 0.3, 2], floors: '1 2 3 37 11 0' }),
  g('hazmat_orange', 'Chemical Suit', 'body', 4.2, 120, 'rare', { sealed: 0.88, gas: 0.15, armor: 0.12, heat: 0.3, cold: 0.25, thirst: 1.35, speed: 0.93, noise: 1.12 }, 'Orange, reinforced, harnessed. Someone has patched the left knee eleven times.', { loot: ['locker crate meg', 0.22, 3], floors: '1 2 3 7 11' }),
  g('hazmat_sealed', 'Encapsulating Suit', 'body', 8.5, 240, 'epic', { sealed: 1, gas: 1, armor: 0.15, heat: 0.45, cold: 0.45, air: 60, thirst: 1.6, speed: 0.82, noise: 1.3, sanity: 0.92, blocks: ['headwear'] }, 'You are inside a room inside a room. Very safe, very slow, very alone.', { size: [4, 5], loot: ['meg locker', 0.12, 5], floors: '1 2 3 11' }),
  g('suit_meg', 'M.E.G. Field Suit', 'body', 4, 260, 'epic', { armor: 0.2, sealed: 0.4, gas: 0.1, cold: 0.3, heat: 0.25, thirst: 1.08, noise: 0.85, sanity: 0.94 }, 'Dark olive, quiet, padded where it matters. The label says PROPERTY OF, and then nothing.', { loot: ['meg', 0.25, 4], floors: '1 2 4 9 11 8' }),
  g('parka', 'Expedition Parka', 'body', 3.4, 65, 'uncommon', { cold: 0.65, armor: 0.07, thirst: 1.12, speed: 0.97, sanity: 0.95 }, 'Down to the thigh, up to the eyes. There is a boarding pass in the lining for a flight that never left.', { loot: ['dresser car locker suitcase', 0.3, 1], floors: '5 6 7 9' }),
  g('drysuit', 'Drysuit', 'body', 3.8, 95, 'rare', { sealed: 0.7, cold: 0.55, armor: 0.04, thirst: 1.2, speed: 0.95 }, 'Rubber seals at neck and wrist. The water stays out. Whatever is in the water has other ideas.', { loot: ['locker poolbin meg', 0.35, 2], floors: '7 37 8' }),
  g('turnout', 'Turnout Gear', 'body', 6.5, 110, 'rare', { armor: 0.18, heat: 0.75, cold: 0.3, sealed: 0.2, thirst: 1.4, speed: 0.9, noise: 1.1 }, 'A fire crew\'s coat and trousers, still smelling of it.', { loot: ['locker crate', 0.22, 2], floors: '1 2 3 5 11' }),
  // hands
  g('gloves_work', 'Work Gloves', 'hands', 0.2, 9, 'common', { armor: 0.02 }, 'Leather palms, frayed cuffs.', { loot: ['toolbox locker crate', 0.6], rc: [16, 32] }),
  g('gloves_nitrile', 'Nitrile Gloves', 'hands', 0.02, 4, 'common', { sealed: 0.08 }, 'Blue, thin, gone by Thursday.', { loot: ['medkit crate desk', 0.6], rc: [20, 16] }),
  g('gloves_rubber', 'Chemical Gauntlets', 'hands', 0.35, 20, 'uncommon', { sealed: 0.15, heat: 0.05 }, 'Black rubber to the elbow. Turning a page takes planning.', { loot: ['locker crate poolbin', 0.4], floors: '1 2 3 7 37 11' }),
  g('gloves_winter', 'Winter Gloves', 'hands', 0.25, 14, 'uncommon', { cold: 0.12 }, 'Insulated, one string between them, as if you were six.', { loot: ['dresser car suitcase', 0.35], floors: '5 6 7 9' }),
  g('gloves_meg', 'Field Gloves', 'hands', 0.2, 55, 'rare', { armor: 0.05, sealed: 0.06, cold: 0.05 }, 'Padded knuckles, bare fingertip on the trigger side.', { loot: ['meg', 0.4, 2], floors: '1 2 4 9 11' }),
  // feet
  g('boots_work', 'Work Boots', 'feet', 1.6, 18, 'common', { armor: 0.03 }, 'Steel toes. They have kicked open more doors than you have.', { loot: ['locker crate car', 0.5], rc: [14, 65] }),
  g('sneakers', 'Canvas Shoes', 'feet', 0.6, 10, 'common', { noise: 0.72, speed: 1.02 }, 'Worn smooth and very nearly silent.', { loot: ['dresser suitcase locker', 0.5] }),
  g('boots_rubber', 'Rubber Boots', 'feet', 1.8, 16, 'common', { sealed: 0.15, noise: 1.08 }, 'Knee-high. Good in puddles, provided it is a puddle.', { loot: ['locker crate poolbin car', 0.45], floors: '1 2 3 7 8 37 9' }),
  g('boots_winter', 'Snow Boots', 'feet', 2, 26, 'uncommon', { cold: 0.18, speed: 0.99 }, 'Felt-lined. Your toes send their thanks.', { loot: ['dresser car locker', 0.3], floors: '5 6 7 9' }),
  g('boots_meg', 'Field Boots', 'feet', 1.1, 60, 'rare', { armor: 0.04, noise: 0.78, sealed: 0.05 }, 'Soft sole, hard ankle.', { loot: ['meg locker', 0.25, 2], floors: '1 2 4 9 11 8' }),
  // accessories
  g('kneepads', 'Knee and Elbow Pads', 'accessory', 0.6, 14, 'common', { armor: 0.05 }, 'For crawling. You will be crawling.', { loot: ['locker toolbox crate', 0.4], rc: [12, 55] }),
  g('chest_lamp', 'Chest Lamp', 'accessory', 0.35, 34, 'uncommon', { light: true }, 'An angled lamp on a strap. Lights the floor, which is where the trouble is.', { size: [1, 2], loot: ['locker toolbox crate', 0.3], floors: '1 2 3 8 11' }),
  g('dosimeter', 'Dosimeter', 'accessory', 0.1, 45, 'uncommon', { sanity: 0.94 }, 'Ticks faster near things that should not be where they are. It is a comfort to have it in writing.', { loot: ['desk meg locker', 0.25, 1], floors: '1 2 3 4 11' }),
  g('lanyard', 'ID Lanyard', 'accessory', 0.05, 12, 'common', { sanity: 0.95 }, 'A photo card, a whistle, two keys that open nothing. Proof that you were somebody.', { loot: ['desk corpse suitcase', 0.4], floors: '0 1 3 4 11' }),
  g('harness', 'Climbing Harness', 'accessory', 0.9, 38, 'uncommon', { armor: 0.03, speed: 1.02 }, 'Webbing and steel. Spreads the load of whatever you are dragging home.', { size: [2, 1], loot: ['locker crate car', 0.25, 1], floors: '1 3 7 8 11' }),
  g('glowsticks', 'Glowstick Bandolier', 'accessory', 0.2, 22, 'uncommon', { light: true, sanity: 0.95 }, 'Twelve little tubes of somebody else\'s party.', { loot: ['car suitcase meg', 0.3], floors: '5 8 9 11 37' }),
  g('scarf', 'Knitted Scarf', 'accessory', 0.15, 10, 'common', { cold: 0.1, sanity: 0.94 }, 'Long, uneven, clearly a first attempt. Clearly loved.', { loot: ['dresser suitcase car', 0.4], floors: '4 5 6 9' }),
  g('tool_belt', 'Tool Belt', 'accessory', 0.7, 24, 'uncommon', { armor: 0.02, noise: 1.04 }, 'Leather pouches worn to the shape of the tools. You work faster with it on.', { size: [2, 1], loot: ['toolbox locker', 0.35], floors: '1 2 3 11' }),
  item('item.gear.filter', 'Spare Filter', 'medical', 0.15, 14, 'common', 'A sealed cartridge pair. Fits everything, somehow.', { stack: 4, size: [1, 1], loot: ['toolbox locker medkit crate', 0.8, 0, 2], req: req(50, 48, 2), use: { time: 3, special: 'filter' } }),
];
