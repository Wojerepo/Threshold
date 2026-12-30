import type { LootEntry } from '@threshold/shared';
import { ARMORY } from '../../arms.ts';

/** How far in the better things are kept. */
const DEEP: Record<string, number> = { heavy_pistol: 2, submachine_gun: 2, carbine: 2, lever_rifle: 1, machine_pistol: 3, service_rifle: 3, auto_shotgun: 3, battle_rifle: 4, marksman_rifle: 4 };
/**
 * Soldiers' lockers, leaning one way or the other. `tilt` multiplies the weight of whatever its pattern matches,
 * so that a fort is mostly rifles and a guard hut mostly pistols. Rounds come with whatever is favoured.
 */
export const arms = (...tilt: [RegExp, number][]): LootEntry[] => ARMORY.map(e => {
  const k = tilt.reduce((a, [re, n]) => (re.test(e.id) ? a * n : a), 1), d = DEEP[e.id.replace('item.weapon.', '')];
  return { ...e, weight: +(e.weight * k).toFixed(3), ...(d ? { minDepth: d } : {}) };
});
export const wikidot = (n: number) => `https://backrooms-wiki.wikidot.com/level-${n}`;
/** Everything a soldier's kit bag holds that is not a gun. Merge into footlockers and crates. */
export const RATIONS: [string, number, number?, number?, number?][] = [['food.mre', 11, 0, 1, 2], ['food.canned_beans', 7, 0, 1, 2], ['water.clean_bottle', 7], ['medical.bandage', 6, 0, 1, 2], ['component.cloth', 6, 0, 1, 2], ['power.battery', 5], ['ammo.pistol', 4, 0, 4, 10], ['ammo.shells', 3, 0, 2, 6], ['ammo.carbine', 3, 1, 6, 14], ['ammo.rifle', 2, 2, 3, 8]];
