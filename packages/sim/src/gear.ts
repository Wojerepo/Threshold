/** Worn gear: what it protects from, what it costs you, and the filter that everybody forgets about. */
import { STARTER_WEAR, WEAR_SLOTS, clamp, dist, wearStats, type Container, type ItemStack, type RoomInst, type WearDef, type WearSlot } from '@threshold/shared';
import { itemDef } from '@threshold/content';
import type { Player, Run } from './state.ts';
import type { World } from './world.ts';

export const wearDef = (it: ItemStack | null | undefined): WearDef | undefined => (it ? itemDef(it.itemId)?.wear : undefined);
export const stats = (p: Player) => wearStats(p.g.wear, itemDef);
export const worn = (p: Player): string[] => WEAR_SLOTS.flatMap(s => (p.g.wear[s] ? [p.g.wear[s]!.itemId] : [])).concat([p.g.rigItem, p.g.packItem].filter((x): x is string => !!x));
export const filterLeft = (p: Player) => { const h = p.g.wear.head, f = wearDef(h)?.filter; return f ? clamp((h!.dur ?? f) / f) : 1; };
export function badAir(run: Run | null, r: RoomInst, p: Player): number {
  if (!run) return 0;
  let a = r.features.steam ? 0.45 : 0;
  if (r.features.webs?.length) a = Math.max(a, 0.35);            // spores and dust in the nests
  if (r.role === 'deep' && !run.floor.quirks.includes('safe')) a = Math.max(a, 0.5);
  for (const q of run.patches) if (q.kind === 'gas' && q.room === r.id && dist(q.x, q.z, p.m.x, p.m.z) < q.r + 0.5) a = 1;
  return a;
}
/** Filters age slowly in clean air and quickly in bad air; once spent, the mask is only a hat for your face. */
export function breathe(w: World, p: Player, bad: number, gas: number, dt: number) {
  const h = p.g.wear.head, d = wearDef(h);
  if (h && d?.filter) {
    h.dur ??= d.filter; const was = h.dur, home = !w.run || !p.inRun; if (home && was < d.filter * 0.5) { h.dur = Math.min(d.filter * 0.5, was + (d.filter * 0.5 * dt) / 90); if (Math.floor(was) !== Math.floor(h.dur)) w.touchInv(p); return; } // clean air at home brings a filter half way back
    h.dur = Math.max(0, was - dt * (bad > 0 ? 0.6 + bad * 0.6 : w.run && p.inRun ? 0.06 : 0));
    if (was > 0 && h.dur === 0) { w.toast(p, 'Your filter is spent. You can taste the air.', 'bad'); w.touchInv(p); }
    else if (was > d.filter * 0.15 && h.dur <= d.filter * 0.15) w.toast(p, 'It is getting hard to draw breath through this filter.', 'warn');
  }
  if (bad > 0) { const leak = Math.max(0, bad - gas * 1.05); if (leak > 0.02) { w.hurt(p, leak * 5 * dt, 'the air', true); if (w.rng.chance(dt * leak)) w.emit(p, { e: 'caption', text: '[you cough]' }); } }
}
export function lamp(p: Player): ItemStack | undefined { return WEAR_SLOTS.map(s => p.g.wear[s]).find((i): i is ItemStack => !!wearDef(i)?.light); }
const slotFor = (p: Player, s: string): WearSlot => { const G = p.g.wear; return (s === 'accessory' ? (!G.accessory1 ? 'accessory1' : !G.accessory2 ? 'accessory2' : 'accessory1') : s) as WearSlot; };
/** Nothing is on there yet. */
export const free = (p: Player, s: string) => !p.g.wear[slotFor(p, s)];
function refuses(w: World, p: Player, it: ItemStack): boolean {
  const G = p.g.wear, d = wearDef(it)!;
  if (d.slot === 'accessory' && [G.accessory1, G.accessory2].some(a => a?.itemId === it.itemId)) { w.toast(p, 'You already have one of those on.', 'warn'); return true; }
  if (slotFor(p, d.slot) === 'headwear' && wearDef(G.body)?.blocks?.includes('headwear')) { w.toast(p, 'Nothing fits over that suit.', 'warn'); return true; }
  return false;
}
/** Swap it on at once, out of whatever it was lying in. */
export function wearNow(w: World, p: Player, f: { c: Container; it: ItemStack }): boolean {
  const d = wearDef(f.it); if (!d || !f.c.items.includes(f.it) || refuses(w, p, f.it)) return false; const G = p.g.wear, slot = slotFor(p, d.slot), old = G[slot]; w.remove(f.c, f.it); G[slot] = f.it;
  if (old) w.give(p, old);
  if (d.blocks?.includes('headwear') && G.headwear) { const h = G.headwear; G.headwear = null; w.give(p, h); }
  w.emit(p, { e: 'sound', key: 'pickup', vol: 0.7 }); w.touchInv(p); w.touchBase(); return true;
}
export function put(w: World, p: Player, uid: string): boolean {
  const f = w.findAny(p, uid), d = wearDef(f?.it); if (!f || !d) return false; if (refuses(w, p, f.it)) return true;
  w.act(p, d.slot === 'body' ? 'Changing' : 'Putting it on', d.slot === 'body' ? 3.5 : 1.2, () => { wearNow(w, p, f); });
  return true;
}
export function takeOff(w: World, p: Player, slot: WearSlot | 'rig' | 'backpack') {
  if (slot === 'rig' || slot === 'backpack') {
    const c = p.g[slot], id = slot === 'rig' ? p.g.rigItem : p.g.packItem; if (!c || !id) return;
    if (c.items.length) { w.toast(p, 'Empty it first.', 'warn'); return; }
    p.g[slot] = null; if (slot === 'rig') p.g.rigItem = null; else p.g.packItem = null; w.give(p, w.make(id)); return;
  }
  if (slot === 'head') { w.toast(p, 'You are not taking your mask off. Swap it for another.', 'warn'); return; }
  if (!WEAR_SLOTS.includes(slot)) return;
  const it = p.g.wear[slot]; if (!it) return; p.g.wear[slot] = null; w.give(p, it);
}
/** What the base hands you when you come back with nothing. */
export function issue(w: World, p: Player, spare = true) {
  const kit: Partial<Record<WearSlot, string>> = spare ? { head: 'item.gear.mask_dust', body: 'item.gear.jacket_field', feet: 'item.gear.sneakers' } : (STARTER_WEAR as Record<WearSlot, string>);
  for (const s of WEAR_SLOTS) if (!p.g.wear[s] && kit[s]) p.g.wear[s] = w.make(kit[s]!);
}
export function strip(p: Player): ItemStack[] { const out: ItemStack[] = []; for (const s of WEAR_SLOTS) { const it = p.g.wear[s]; if (it) { out.push(it); p.g.wear[s] = null; } } return out; }
