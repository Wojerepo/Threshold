import { describe, expect, it } from 'vitest';
import { itemDef } from '@threshold/content';
import { findSpot, sizeOf } from '@threshold/shared';
import type { Container } from '@threshold/shared';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';
const set = () => {
  const w = new World(World.newSave('T', 9)), b = new Bot(w); w.power.stored = 100; w.selected = 'floor.level_4'; b.cmd({ t: 'open' }); w.run!.entities.length = 0; w.run!.nextSpawn = 1e9;
  b.p.inRun = true; Object.assign(b.p.m, { room: w.run!.start, x: 0, z: 0 }); const g = b.p.g; g.hands = null; g.hotbar = Array(6).fill(null); for (const c of w.packs(b.p)) c.items = []; w.run!.ground.length = 0; w.touchInv(b.p); return { w, b, g };
};
const put = (w: World, c: Container, id: string) => { const it = w.make(id), at = findSpot(c, itemDef, id); if (!at) return null; c.items.push(Object.assign(it, at)); return it; };
const fill = (w: World, c: Container) => { while (put(w, c, 'item.junk.wallet') || put(w, c, 'item.component.tape')) { /* until it is full */ } };
describe('what is in your hands', () => {
  it('keeps its place in the bag, and goes back to it when you switch', () => {
    const { w, b, g } = set(), torch = put(w, g.backpack!, 'item.tool.flashlight')!, cam = put(w, g.backpack!, 'item.tech.camera') ?? put(w, g.backpack!, 'item.tech.radio')!; g.hotbar[0] = torch.uid; g.hotbar[1] = cam.uid; const at = { x: torch.x, y: torch.y }, bt = { x: cam.x, y: cam.y };
    for (const c of w.packs(b.p)) fill(w, c); b.cmd({ t: 'slot', slot: 0, hold: true }); expect(g.hands?.uid).toBe(torch.uid); expect(g.backpack!.held).toMatchObject({ uid: torch.uid, ...at });
    for (const c of w.packs(b.p)) expect(findSpot(c, itemDef, 'item.junk.wallet'), 'nothing else can take the place').toBeNull();
    for (let i = 0; i < 9; i++) { b.cmd({ t: 'slot', slot: (i + 1) % 2, hold: true }); expect(g.hands?.uid).toBe(i % 2 ? torch.uid : cam.uid); expect(w.run!.ground.length).toBe(0); }
    b.cmd({ t: 'unequip' }); expect(g.hands).toBeNull(); expect(torch).toMatchObject(at); expect(cam).toMatchObject(bt); expect(w.packs(b.p).some(c => c.held)).toBe(false);
  });
  it('stays in hand, with a word about why, when there really is nowhere for it', () => {
    const { w, b, g } = set(), axe = w.make('item.weapon.fire_axe'); g.hands = axe; for (const c of w.packs(b.p)) fill(w, c); w.touchInv(b.p); b.p.events.length = 0; const light = w.packs(b.p).flatMap(c => c.items)[0]!; g.hotbar[0] = light.uid;
    b.cmd({ t: 'slot', slot: 0, hold: true }); expect(g.hands?.uid).toBe(axe.uid); b.cmd({ t: 'unequip' }); expect(g.hands?.uid).toBe(axe.uid); expect(w.run!.ground.length).toBe(0); expect(b.p.events.some(e => e.e === 'toast' && /No room/.test(e.text))).toBe(true);
    b.cmd({ t: 'drop', uid: axe.uid }); expect(g.hands).toBeNull(); expect(w.run!.ground.length).toBe(1);
  });
  it('never loses, doubles or overlaps anything, whatever you do', () => {
    const { w, b, g } = set(); let s = 7; const R = (n: number) => (s = (s * 48271) % 2147483647) % n; const ids = ['item.tool.flashlight', 'item.weapon.fire_axe', 'item.weapon.kitchen_knife', 'item.tech.radio', 'item.food.canned_beans', 'item.junk.wallet', 'item.cable.short'].filter(itemDef);
    for (let i = 0; i < 16; i++) { const it = w.make(ids[i % ids.length]!); if (it.itemId.includes('beans')) it.dur = 1; w.give(b.p, it); } const all = () => [...w.packs(b.p).flatMap(c => c.items), ...(g.hands ? [g.hands] : []), ...w.run!.ground.map(q => q.item)].map(i => i.uid).sort(), first = all().join(), refs = ['pockets', 'rig', 'backpack', 'secure'] as const;
    for (let n = 0; n < 12000; n++) {
      const have = w.packs(b.p).flatMap(c => c.items), it = have[R(have.length || 1)], to = refs[R(4)]!; const k = R(9); b.p.action = null;
      if (k < 3) b.cmd({ t: 'slot', slot: R(6), hold: true }); else if (k === 3 && it) b.cmd({ t: 'equip', uid: it.uid }); else if (k === 4) b.cmd({ t: 'unequip' }); else if (k === 5) b.cmd({ t: 'sort', ref: to }); else if (k === 6 && it) b.cmd({ t: 'move', from: w.findCarried(b.p, it.uid)!.ref, uid: it.uid, to, x: R(5), y: R(5), rot: R(2) as 0 | 1 }); else if (k === 7 && g.hands) b.cmd({ t: 'move', from: 'hands', uid: g.hands.uid, to, x: R(5), y: R(5) }); else if (it) b.cmd({ t: 'move', from: w.findCarried(b.p, it.uid)!.ref, uid: it.uid, to });
      b.p.action = null; if (n % 40 === 0) { b.p.events.length = 0; expect(all().join()).toBe(first); for (const c of w.packs(b.p)) { const used = new Set<number>(); for (const q of [...c.items, ...(c.held ? [c.held] : [])]) { const z = sizeOf(itemDef(q.itemId), q.rot); for (let x = q.x; x < q.x + z.w; x++) for (let y = q.y; y < q.y + z.h; y++) { expect(used.has(y * 50 + x)).toBe(false); used.add(y * 50 + x); } } } }
    }
  });
});
