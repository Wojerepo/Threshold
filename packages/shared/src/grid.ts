import type { ItemDef } from './content-types.ts';

/** Lazy freshness: `used` is minutes of 1.0x-equivalent ageing accumulated up to world time `at`; it keeps ageing at `mult`. */
export interface Spoil { used: number; at: number; mult: number }
export interface Shot { subject: string; q: number; kind: 'photo' | 'video' | 'scan'; at: number }
export interface ItemStack {
  uid: string; itemId: string; count: number;
  x: number; y: number; rot: 0 | 1;
  dur?: number;                        // uses left (weapons/tools) or charge seconds / film (devices)
  ammo?: number;                       // rounds in magazine
  spoil?: Spoil;
  condition?: number;                  // furniture 0..1
  shots?: Shot[];                      // undeveloped footage held by a recording device
  on?: boolean;                        // device switched on
}
export interface Container { w: number; h: number; items: ItemStack[]; oneByOne?: boolean; secure?: boolean; /** the squares kept for the thing its owner is holding, so it can always go back */ held?: Held }
export interface Held { uid: string; itemId: string; x: number; y: number; rot: 0 | 1 }
export type DefLookup = (id: string) => ItemDef | undefined;

export const sizeOf = (def: ItemDef | undefined, rot: 0 | 1) => {
  const g = def?.gridSize ?? { w: 1, h: 1 };
  return rot ? { w: g.h, h: g.w } : { w: g.w, h: g.h };
};
export function canPlace(c: Container, defs: DefLookup, itemId: string, x: number, y: number, rot: 0 | 1, ignoreUid?: string): boolean {
  const def = defs(itemId);
  if (def?.carryItem) return false;
  if (rot && def && !def.rotatable) return false;
  const s = sizeOf(def, rot);
  if (c.oneByOne && (s.w > 1 || s.h > 1)) return false;
  if (x < 0 || y < 0 || x + s.w > c.w || y + s.h > c.h || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  for (const it of c.held ? [...c.items, c.held] : c.items) {
    if (it.uid === ignoreUid) continue;
    const o = sizeOf(defs(it.itemId), it.rot);
    if (x < it.x + o.w && x + s.w > it.x && y < it.y + o.h && y + s.h > it.y) return false;
  }
  return true;
}
export function findSpot(c: Container, defs: DefLookup, itemId: string, ignoreUid?: string): { x: number; y: number; rot: 0 | 1 } | null {
  for (const rot of [0, 1] as const)
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (canPlace(c, defs, itemId, x, y, rot, ignoreUid)) return { x, y, rot };
  return null;
}
const stackKey = (s: ItemStack) => !s.shots?.length && s.dur === undefined && s.ammo === undefined && s.condition === undefined;
export function canStack(a: ItemStack, b: ItemStack, def: ItemDef | undefined): boolean {
  return !!def?.stackable && a.itemId === b.itemId && a.uid !== b.uid && stackKey(a) && stackKey(b) && a.count < def.maxStack;
}
/** Merge freshness as a weighted mean so stacking can never launder old food. */
export function mergeSpoil(into: ItemStack, from: ItemStack, n: number, now: number) {
  if (!into.spoil || !from.spoil) return;
  const u = (s: Spoil) => s.used + ((now - s.at) / 60) * s.mult;
  into.spoil = { used: (u(into.spoil) * into.count + u(from.spoil) * n) / (into.count + n), at: now, mult: into.spoil.mult };
}
/** Insert as much of the stack as fits. Mutates `s.count`; returns true when everything was stored. */
export function insert(c: Container, defs: DefLookup, s: ItemStack, now: number, newUid: () => string): boolean {
  const def = defs(s.itemId);
  if (def?.stackable) for (const it of c.items) if (canStack(it, s, def)) {
    const n = Math.min(s.count, def.maxStack - it.count);
    mergeSpoil(it, s, n, now); it.count += n; s.count -= n;
    if (s.count <= 0) return true;
  }
  const max = def?.stackable ? def.maxStack : 1;
  while (s.count > 0) {
    const spot = findSpot(c, defs, s.itemId, c.held?.uid === s.uid ? s.uid : undefined);
    if (!spot) return false;
    if (s.count <= max) { Object.assign(s, spot); c.items.push(s); return true; }
    c.items.push({ ...structuredClone(s), uid: newUid(), count: max, ...spot }); s.count -= max;
  }
  return true;
}
export function takeCount(c: Container, itemId: string, n: number): number {
  let left = n;
  for (const it of [...c.items]) if (it.itemId === itemId && left > 0) {
    const k = Math.min(left, it.count); it.count -= k; left -= k;
    if (it.count <= 0) c.items.splice(c.items.indexOf(it), 1);
  }
  return n - left;
}
export const countOf = (c: Container, itemId: string) => c.items.reduce((a, i) => a + (i.itemId === itemId ? i.count : 0), 0);
export const weightOf = (c: Container, defs: DefLookup) => c.items.reduce((a, i) => a + (defs(i.itemId)?.weight ?? 1) * i.count, 0);

/** Freshness 0..1 (1 = fresh, 0 = spoiled). Non-perishables return 1. */
export function freshness(s: ItemStack, def: ItemDef | undefined, now: number): number {
  if (!def || !def.spoilageRate || !s.spoil) return 1;
  const used = s.spoil.used + ((now - s.spoil.at) / 60) * s.spoil.mult;
  return Math.max(0, 1 - used * def.spoilageRate);
}
export function setSpoilMult(s: ItemStack, mult: number, now: number) {
  if (!s.spoil || s.spoil.mult === mult) return;
  s.spoil = { used: s.spoil.used + ((now - s.spoil.at) / 60) * s.spoil.mult, at: now, mult };
}
export const SPOIL = { carried: 1, shelf: 0.75, fridge: 0.25, freezer: 0.1, broken: 1.5 } as const;
