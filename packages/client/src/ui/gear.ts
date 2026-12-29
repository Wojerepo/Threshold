/** What worn gear adds up to. Mirrors the host's sums so the equip screen can show a change before it is made. */
import type { ItemStack, WearDef, WearSlot } from '@threshold/shared';
import { WEAR_SLOTS, WEIGHT_CAP, WEIGHT_COMFORT, clamp } from '@threshold/shared';
import { h } from './dom.ts';
import { defs } from './lib.ts';

export type Worn = Partial<Record<WearSlot, ItemStack | null>>;
export type StatKey = 'armor' | 'gas' | 'sealed' | 'cold' | 'heat' | 'noise' | 'speed' | 'thirst' | 'air';
export const STATS: { k: StatKey; label: string; what: string; mult?: boolean; low?: boolean }[] = [
  { k: 'armor', label: 'Armour', what: 'Takes this much off every hit. Never more than half.' },
  { k: 'gas', label: 'Gas', what: 'Gas, spores and steam. The respirator only counts while its filter lasts.' },
  { k: 'sealed', label: 'Sealed', what: 'Keeps bad water, acid and sickness off your skin.' },
  { k: 'cold', label: 'Cold', what: 'Warmth on cold and flooded levels.' },
  { k: 'heat', label: 'Heat', what: 'Protection from fire and hot levels.' },
  { k: 'noise', label: 'Noise', what: 'How far your steps carry. Lower is better.', mult: true, low: true },
  { k: 'speed', label: 'Speed', what: 'What the gear alone does to your pace, before weight.', mult: true },
  { k: 'thirst', label: 'Thirst', what: 'How fast you get thirsty on a level. Lower is better.', mult: true, low: true },
];
export function wearStats(w: Worn): Record<StatKey, number> {
  const s: Record<StatKey, number> = { armor: 0, gas: 1, sealed: 1, cold: 1, heat: 1, noise: 1, speed: 1, thirst: 1, air: 0 };
  for (const slot of WEAR_SLOTS) {
    const it = w[slot], d = it ? defs(it.itemId)?.wear : undefined; if (!d) continue;
    const live = slot !== 'head' || !d.filter || (it!.dur ?? d.filter) > 0;
    s.armor += d.armor ?? 0; s.air += d.air ?? 0; s.noise *= d.noise ?? 1; s.speed *= d.speed ?? 1; s.thirst *= d.thirst ?? 1;
    s.gas *= 1 - (live ? d.gas ?? 0 : 0); s.sealed *= 1 - (d.sealed ?? 0); s.cold *= 1 - (d.cold ?? 0); s.heat *= 1 - (d.heat ?? 0);
  }
  return { ...s, armor: Math.min(0.5, s.armor), gas: 1 - s.gas, sealed: 1 - s.sealed, cold: 1 - s.cold, heat: 1 - s.heat };
}
/** Fraction of pace lost to weight alone. */
export const loadPenalty = (kg: number) => kg > WEIGHT_CAP ? 0.9 : 0.4 * Math.pow(clamp((kg - WEIGHT_COMFORT) / (WEIGHT_CAP - WEIGHT_COMFORT)), 1.3);
/** The slot an item would go into, following the host's rule for accessories. */
export const slotFor = (d: WearDef, w: Worn): WearSlot => d.slot === 'accessory' ? (!w.accessory1 ? 'accessory1' : !w.accessory2 ? 'accessory2' : 'accessory1') : d.slot;
export function wornWith(w: Worn, it: ItemStack): Worn {
  const d = defs(it.itemId)?.wear; if (!d) return w;
  return { ...w, [slotFor(d, w)]: it, ...(d.blocks?.includes('headwear') ? { headwear: null } : {}) };
}
const pct = (n: number) => `${Math.round(n * 100)}%`;
/** "+12%" with a colour and an arrow; nothing when the change is too small to matter. */
export function delta(from: number, to: number, low = false): HTMLElement | null {
  const d = Math.round((to - from) * 100); if (!d) return null;
  return h('b', { class: `delta t-${(d > 0) !== low ? 'good' : 'bad'}` }, `${d > 0 ? '\u25b2 +' : '\u25bc \u2212'}${Math.abs(d)}%`);
}
/** Rows for one item, each compared with what is worn now. */
export function gearRows(it: ItemStack | { itemId: string }, w: Worn): [string, (string | HTMLElement | null)[]][] {
  const d = defs(it.itemId)?.wear; if (!d) return [];
  const now = wearStats(w), then = wearStats(wornWith(w, it as ItemStack)), out: [string, (string | HTMLElement | null)[]][] = [], worn = Object.values(w).some(x => x?.itemId === it.itemId);
  for (const s of STATS) { const own = d[s.k as keyof WearDef] as number | undefined, diff = worn ? null : delta(now[s.k], then[s.k], s.low); if (own !== undefined || diff) out.push([s.label, [own !== undefined ? pct(own) : 'none', ' ', diff]]); }
  if (d.air) out.push(['Own air', [`${d.air} s under water`]]);
  if (d.light) out.push(['Lamp', ['Built in']]);
  if (d.sanity && d.sanity !== 1) out.push(['Feel', [d.sanity < 1 ? 'Reassuring to wear' : 'Hard to feel at ease in']]);
  if (d.blocks?.length) out.push(['Fit', ['Nothing goes over the hood']]);
  return out;
}
