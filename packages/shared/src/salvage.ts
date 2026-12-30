/** What a thing comes apart into at a workbench. */
import type { ItemDef } from './content-types.ts';
import type { ItemStack } from './grid.ts';

const C = 'item.component.', SCRAP = `${C}scrap`, WIRE = `${C}wiring`, CLOTH = `${C}cloth`, ELEC = `${C}electronics`, BOLT = `${C}fasteners`, WOOD = `${C}wood`, GLASS = `${C}glass`;
/** Keys go back to the metal they were cut from. */
export const BRASS = `${C}brass`;
const lots = (kg: number, per: number, max = 6) => Math.max(1, Math.min(max, Math.round(kg / per)));
/** One of them, whole and in good order. Null means there is nothing in it worth having. */
export function parts(d: ItemDef | undefined): Record<string, number> | null {
  if (d?.key) return { [BRASS]: 1 }; if (!d || d.unique || d.rarity === 'anomalous') return null; if (d.salvage) return d.salvage; if (d.blueprint) return null;
  const k = d.weight, s = d.id;
  switch (d.category) {
    case 'weapon': return d.weapon?.kind === 'thrown' ? null : d.weapon?.kind === 'gun' ? { [SCRAP]: lots(k, 0.9), [BOLT]: 2 } : /spear|pole|hook|bat$|hatchet/.test(s) ? { [WOOD]: 1, ...(k > 1.2 ? { [SCRAP]: 1 } : {}) } : { [SCRAP]: lots(k, 0.9, 5) };
    case 'tech': return { [ELEC]: 1, [WIRE]: 1, ...(k > 0.8 ? { [SCRAP]: 1 } : {}) };
    case 'tool': return d.device ? { [ELEC]: 1, [SCRAP]: 1 } : k >= 0.4 ? { [SCRAP]: lots(k, 1, 4) } : null;
    case 'gear': case 'pack': return { [CLOTH]: lots(k, 0.7, 5) };
    case 'cable': return { [WIRE]: lots(k, 0.5, 4) };
    case 'power': return d.fuel ? null : { [SCRAP]: 1, ...(k > 1 ? { [WIRE]: 1 } : {}) };
    case 'junk': return /bottle|jar|vase|mirror/.test(s) ? { [GLASS]: 1 } : k >= 0.2 ? { [SCRAP]: lots(k, 1, 4) } : null;
    case 'furniture': return d.furniture ? { [SCRAP]: lots(k, 12, 5) } : null;
    default: return null;
  }
}
/** A stack: worn things give less, but never nothing. */
export function takeApart(d: ItemDef | undefined, s: Pick<ItemStack, 'count' | 'dur'>): Record<string, number> | null {
  const p = parts(d); if (!p || !d) return null; const full = d.weapon?.durability ?? d.device?.charge ?? 0, k = s.dur !== undefined && full > 0 ? 0.5 + 0.5 * Math.min(1, s.dur / full) : 1;
  return Object.fromEntries(Object.entries(p).map(([id, n]) => [id, Math.max(1, Math.round(n * s.count * k))]));
}
