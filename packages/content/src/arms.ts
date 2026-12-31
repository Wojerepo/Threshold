/** Firearms, what they fire, and hand weapons that belong with them. None are a real maker's product. */
import type { ItemDef, LootEntry, WeaponDef } from '@threshold/shared';
import { item } from './items.ts';

type W = Omit<WeaponDef, 'kind'>;
const A = { pistol: 'item.ammo.pistol', revolver: 'item.ammo.revolver', rimfire: 'item.ammo.rimfire', shells: 'item.ammo.shells', carbine: 'item.ammo.carbine', rifle: 'item.ammo.rifle' };
const FL = '4 9 11';
const gun = (slug: string, name: string, kg: number, value: number, rarity: ItemDef['rarity'], size: [number, number], w: Omit<W, 'stamina'>, description: string): ItemDef =>
  item(`item.weapon.${slug}`, name, 'weapon', kg, value, rarity, description, { size, floors: FL, loot: ['armory locker corpse car', KEPT[slug] ?? 0.012, KEPT[slug] ? 1 : 3], weapon: { kind: 'gun', stamina: 0, ...w } });
/** The sort of gun people keep in a drawer or a truck turns up now and then in ordinary places. */
const KEPT: Record<string, number> = { pocket_pistol: 0.14, snub_revolver: 0.1, single_shotgun: 0.1, rimfire_rifle: 0.1, revolver: 0.05, double_barrel: 0.05, compact_pistol: 0.05 };
const mel = (slug: string, name: string, kg: number, value: number, rarity: ItemDef['rarity'], size: [number, number], w: W, description: string, loot: [string, number, number?], floors = '1 2 4 9 11'): ItemDef =>
  item(`item.weapon.${slug}`, name, 'weapon', kg, value, rarity, description, { size, floors, loot, weapon: { kind: 'melee', ...w } });
const box = (slug: string, name: string, kg: number, value: number, rarity: ItemDef['rarity'], stack: number, description: string, loot: [string, number, number?, number?], floors = FL): ItemDef =>
  item(`item.ammo.${slug}`, name, 'ammo', kg, value, rarity, description, { stack, floors, loot });

export const ARMS: ItemDef[] = [
  // pistols
  gun('pocket_pistol', 'Pocket Pistol', 0.4, 70, 'uncommon', [1, 1], { damage: 24, reach: 12, cooldown: 0.32, noise: 32, durability: 140, ammo: A.rimfire, mag: 7, reload: 1.9, action: 'semi', spread: 0.05 }, 'Small enough to forget you have it. It was in a coat pocket, and so was a cinema ticket.'),
  gun('target_pistol', 'Target Pistol', 1.1, 105, 'rare', [2, 1], { damage: 29, reach: 22, cooldown: 0.36, noise: 30, durability: 220, ammo: A.rimfire, mag: 10, reload: 2, action: 'semi', spread: 0.012 }, 'A club gun with a carved grip. Quiet, exact, and used to paper.'),
  gun('compact_pistol', 'Compact Pistol', 0.8, 120, 'rare', [2, 1], { damage: 40, reach: 17, cooldown: 0.36, noise: 46, durability: 180, ammo: A.pistol, mag: 10, reload: 2.1, action: 'semi', spread: 0.035 }, 'Black, square, dependable. The serial number is a telephone number. Nobody picks up.'),
  gun('heavy_pistol', 'Heavy Pistol', 1.4, 180, 'epic', [2, 1], { damage: 68, reach: 22, cooldown: 0.6, noise: 54, durability: 150, ammo: A.revolver, mag: 7, reload: 2.5, action: 'semi', spread: 0.03 }, 'Made for somebody with larger hands and larger worries.'),
  gun('revolver', 'Service Revolver', 1.1, 135, 'rare', [2, 1], { damage: 62, reach: 22, cooldown: 0.62, noise: 50, durability: 240, ammo: A.revolver, mag: 6, reload: 0.75, single: true, action: 'revolver', spread: 0.025 }, 'Six chambers, loaded by hand, one at a time. You will learn to count to six.'),
  gun('snub_revolver', 'Snub Revolver', 0.6, 95, 'uncommon', [1, 1], { damage: 52, reach: 12, cooldown: 0.55, noise: 48, durability: 180, ammo: A.revolver, mag: 5, reload: 0.75, single: true, action: 'revolver', spread: 0.06 }, 'Five chambers. The sixth is where most people go wrong.'),
  gun('machine_pistol', 'Machine Pistol', 1.5, 230, 'epic', [2, 1], { damage: 30, reach: 13, cooldown: 0.1, noise: 52, durability: 420, ammo: A.pistol, mag: 20, reload: 2.5, action: 'auto', spread: 0.075 }, 'Empties itself in two seconds. Most of it goes near what you meant.'),
  gun('submachine_gun', 'Submachine Gun', 3.2, 270, 'epic', [3, 2], { damage: 34, reach: 22, cooldown: 0.105, noise: 50, durability: 600, ammo: A.pistol, mag: 30, reload: 2.9, action: 'auto', spread: 0.04 }, 'Pressed steel and a folding stock. The strap has a name sewn in it, unpicked.'),
  // shotguns
  gun('single_shotgun', 'Single-Barrel Shotgun', 2.6, 85, 'uncommon', [4, 1], { damage: 15, pellets: 9, reach: 18, cooldown: 0.4, noise: 60, durability: 160, ammo: A.shells, mag: 1, reload: 1.8, action: 'break', spread: 0.07 }, 'A farm gun. One shell, then a conversation with yourself about the next one.'),
  gun('double_barrel', 'Double-Barrel Shotgun', 3.2, 140, 'rare', [4, 1], { damage: 15, pellets: 9, reach: 18, cooldown: 0.32, noise: 62, durability: 180, ammo: A.shells, mag: 2, reload: 1.3, single: true, action: 'break', spread: 0.075 }, 'Two triggers, two chances. It hangs over a great many fireplaces, and this one came off the wall.'),
  gun('sawn_off', 'Sawn-Off Shotgun', 1.9, 115, 'uncommon', [2, 1], { damage: 14, pellets: 9, reach: 9, cooldown: 0.32, noise: 64, durability: 120, ammo: A.shells, mag: 2, reload: 1.3, single: true, action: 'break', spread: 0.17 }, 'Somebody made it shorter with a hacksaw and did not sand the edge.'),
  gun('pump_shotgun', 'Pump Shotgun', 3.4, 210, 'rare', [4, 1], { damage: 15, pellets: 9, reach: 18, cooldown: 0.95, noise: 62, durability: 220, ammo: A.shells, mag: 6, reload: 0.7, single: true, action: 'pump', spread: 0.07 }, 'The sound it makes when you work it is a complete sentence.'),
  gun('auto_shotgun', 'Self-Loading Shotgun', 3.8, 290, 'epic', [4, 1], { damage: 14, pellets: 8, reach: 17, cooldown: 0.42, noise: 62, durability: 200, ammo: A.shells, mag: 5, reload: 0.75, single: true, action: 'semi', spread: 0.08 }, 'It does the work for you, which leaves you free to panic.'),
  // rifles
  gun('rimfire_rifle', 'Rimfire Rifle', 2.4, 90, 'uncommon', [4, 1], { damage: 36, reach: 34, cooldown: 0.85, noise: 28, durability: 260, ammo: A.rimfire, mag: 8, reload: 2.4, action: 'bolt', spread: 0.01 }, 'For rabbits, and for teaching children to be careful. Almost polite.'),
  gun('hunting_rifle', 'Hunting Rifle', 3.6, 200, 'rare', [5, 1], { damage: 125, reach: 48, cooldown: 1.55, noise: 66, durability: 200, ammo: A.rifle, mag: 5, reload: 0.85, single: true, action: 'bolt', spread: 0.006 }, 'Walnut, oiled every autumn by someone who expected another one.'),
  gun('lever_rifle', 'Lever Rifle', 3.1, 185, 'rare', [4, 1], { damage: 78, reach: 34, cooldown: 0.82, noise: 56, durability: 240, ammo: A.revolver, mag: 8, reload: 0.6, single: true, action: 'lever', spread: 0.014 }, 'Eight rounds and a brass loading gate. It has been to more places than the map admits.'),
  gun('carbine', 'Carbine', 2.9, 240, 'epic', [4, 1], { damage: 56, reach: 36, cooldown: 0.28, noise: 56, durability: 380, ammo: A.carbine, mag: 15, reload: 2.5, action: 'semi', spread: 0.018 }, 'Short, handy, issued to drivers and cooks. The stock is burned with a unit number that was never raised.'),
  gun('service_rifle', 'Service Rifle', 3.7, 330, 'epic', [5, 2], { damage: 48, reach: 42, cooldown: 0.115, noise: 60, durability: 700, ammo: A.carbine, mag: 30, reload: 2.8, action: 'auto', spread: 0.024 }, 'Thousands were made for a war in a country with no neighbours.'),
  gun('battle_rifle', 'Battle Rifle', 4.6, 340, 'epic', [5, 1], { damage: 96, reach: 46, cooldown: 0.36, noise: 68, durability: 360, ammo: A.rifle, mag: 20, reload: 3.1, action: 'semi', spread: 0.014 }, 'Long, heavy and entirely sure of itself. Your shoulder will remember.'),
  gun('marksman_rifle', 'Marksman Rifle', 4.9, 420, 'epic', [5, 1], { damage: 135, reach: 60, cooldown: 0.75, noise: 66, durability: 220, ammo: A.rifle, mag: 10, reload: 3.2, action: 'semi', spread: 0.003 }, 'There are eleven notches in the stock and a twelfth that somebody started.'),
  // hand weapons from the same crates
  mel('trench_knife', 'Trench Knife', 0.5, 30, 'uncommon', [1, 2], { damage: 25, reach: 1.2, cooldown: 0.48, stamina: 5, noise: 5, durability: 90, arc: 0.45 }, 'A blade with a fist for a handle. Two ideas at once.', ['armory locker corpse', 0.3]),
  mel('entrenching_tool', 'Entrenching Tool', 1.4, 24, 'common', [1, 2], { damage: 28, reach: 1.4, cooldown: 0.85, stamina: 9, noise: 10, durability: 150, arc: 0.8 }, 'A folding spade with one sharpened edge. It has dug worse holes than this one.', ['armory crate toolbox', 0.45]),
  mel('machete', 'Machete', 0.9, 28, 'uncommon', [1, 3], { damage: 32, reach: 1.55, cooldown: 0.72, stamina: 9, noise: 7, durability: 85, arc: 0.95 }, 'For paths. It does not mind what is standing on them.', ['armory crate car', 0.3]),
  mel('hatchet', 'Hatchet', 0.8, 22, 'common', [1, 2], { damage: 30, reach: 1.25, cooldown: 0.78, stamina: 9, noise: 9, durability: 90, arc: 0.6, pry: true }, 'Splits kindling, doors and differences.', ['toolbox crate car', 0.35], '1 2 9 11'),
  mel('sledgehammer', 'Sledgehammer', 5.5, 48, 'rare', [1, 4], { damage: 64, reach: 1.7, cooldown: 1.75, stamina: 24, noise: 18, durability: 180, arc: 0.7, breach: true }, 'You do not swing it so much as start it.', ['toolbox crate', 0.2, 2], '1 2 3 11'),
  mel('riot_baton', 'Riot Baton', 0.8, 26, 'uncommon', [1, 3], { damage: 24, reach: 1.65, cooldown: 0.62, stamina: 7, noise: 8, durability: 160, arc: 0.85 }, 'Long, black and rubber. It has a policy written along it in raised letters.', ['armory locker', 0.35]),
  mel('sabre', 'Dress Sabre', 1.1, 95, 'rare', [1, 4], { damage: 38, reach: 1.9, cooldown: 0.85, stamina: 10, noise: 7, durability: 60, arc: 1 }, 'For parades. The edge is not ceremonial.', ['armory desk', 0.1, 2]),
  // ammunition
  box('rimfire', 'Rimfire Rounds', 0.005, 3, 'common', 50, 'A tin that rattles. Fifty when full, and it is never full.', ['armory locker toolbox car crate', 0.5, 0, 16]),
  box('revolver', 'Revolver Rounds', 0.018, 9, 'uncommon', 24, 'Fat, blunt and heavy for their size.', ['armory locker desk', 0.3, 0, 8]),
  box('shells', 'Shotgun Shells', 0.045, 8, 'uncommon', 16, 'Red paper and brass. Someone has numbered each one and skipped nine.', ['armory locker car crate', 0.35, 0, 6]),
  box('carbine', 'Carbine Rounds', 0.013, 8, 'rare', 30, 'On stripper clips, in a bandolier, in the wrong calibre for every document you have.', ['armory', 0.5, 0, 15]),
  box('rifle', 'Rifle Cartridges', 0.026, 14, 'rare', 20, 'As long as your finger. The date on the base is next spring.', ['armory locker', 0.25, 1, 8]),
];
/** What soldiers left in their lockers. For any floor with a `gun_safe`, a job that ends in one, or an 'armory' container. */
export const ARMORY: LootEntry[] = ([
  ['weapon.compact_pistol', 3], ['weapon.pistol', 3], ['weapon.revolver', 3], ['weapon.snub_revolver', 3], ['weapon.pocket_pistol', 3], ['weapon.heavy_pistol', 1.4], ['weapon.machine_pistol', 0.9], ['weapon.submachine_gun', 1.4],
  ['weapon.single_shotgun', 2.5], ['weapon.double_barrel', 1.8], ['weapon.sawn_off', 1.6], ['weapon.pump_shotgun', 2], ['weapon.auto_shotgun', 0.7], ['weapon.rimfire_rifle', 2.5], ['weapon.hunting_rifle', 1.6], ['weapon.lever_rifle', 1.6],
  ['weapon.carbine', 1.6], ['weapon.service_rifle', 1.1], ['weapon.battle_rifle', 0.7], ['weapon.marksman_rifle', 0.45], ['weapon.trench_knife', 2], ['weapon.entrenching_tool', 2], ['weapon.riot_baton', 1.5], ['weapon.sabre', 0.5],
  ['ammo.pistol', 9, 6, 16], ['ammo.revolver', 7, 4, 12], ['ammo.rimfire', 8, 10, 30], ['ammo.shells', 8, 4, 10], ['ammo.carbine', 7, 8, 30], ['ammo.rifle', 5, 4, 12], ['medical.bandage', 3, 1, 2], ['medical.first_aid', 1.2],
  ['gear.vest_soft', 1.6], ['gear.flak_jacket', 1.2], ['gear.vest_plate', 0.6], ['gear.suit_riot', 0.35], ['gear.helmet_steel', 2], ['gear.helmet_ballistic', 0.9], ['gear.helmet_riot', 0.8], ['gear.gauntlets_plate', 1.2], ['gear.boots_combat', 1.6], ['gear.shin_guards', 1.5], ['gear.neck_guard', 1.2],
] as [string, number, number?, number?][]).map(([id, weight, min = 1, max = min]) => ({ id: `item.${id}`, weight, min, max }));
