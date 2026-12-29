import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { furnitureTop, perches, topAt } from '@threshold/shared';
import { ITEMS, itemDef } from '@threshold/content';
import { Bot } from './bot.ts';
const D = (id: string) => itemDef(id)?.furniture;
const at = () => { const w = new World(World.newSave('T', 4)), b = new Bot(w); w.save.base.furniture.length = 0; w.save.base.furniture.push({ uid: 't', itemId: 'furniture.table.folding', x: 2, z: -5, rot: 0, condition: 1, on: true, cable: null }); Object.assign(b.p.m, { x: 2, z: -3.8, yaw: 0 }); return { w, b, F: w.save.base.furniture, up: (id: string) => { const f = w.save.base.furniture.find(q => q.itemId === id)!; return furnitureTop(w.save.base.furniture, D, D(id), f.x, f.z, f.uid); } }; };
const put = (b: Bot, itemId: string, x: number, z: number) => { b.p.carrying = { itemId, condition: 1 }; b.cmd({ t: 'putdown', x, z, rot: 0 }); };
describe('things on top of things', () => {
  it('a lamp and a radio stand on a table, side by side but not in one spot', () => {
    const { b, F, up } = at(); put(b, 'furniture.lamp.desk', 1.6, -5); expect(F.at(-1)).toMatchObject({ itemId: 'furniture.lamp.desk', x: 1.6, z: -5 }); expect(up('furniture.lamp.desk')).toBe(0.75);
    put(b, 'furniture.radio.tabletop', 1.62, -5); const r = F.at(-1)!; expect(r.itemId).toBe('furniture.radio.tabletop'); expect(Math.hypot(r.x - 1.6, r.z + 5)).toBeGreaterThan(0.2);
  });
  it('a couch does not go on a table, and big things are still kept apart', () => { const { b, F } = at(); expect(perches(D('furniture.couch.threeseat')!)).toBe(false); put(b, 'furniture.couch.threeseat', 2, -5); const c = F.find(f => /couch/.test(f.itemId)); if (c) expect(Math.abs(c.z + 5) + Math.abs(c.x - 2)).toBeGreaterThan(0.8); });
  it('taking the table away drops what stood on it to the floor, and the save never notices', () => {
    const { w, b, F, up } = at(); put(b, 'furniture.lamp.desk', 2, -5); const back = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(back.save.base.furniture.length).toBe(2); expect(F.at(-1)).not.toHaveProperty('y'); F.splice(0, 1); expect(up('furniture.lamp.desk')).toBe(0);
  });
  it('an item dropped while facing a table lands on it', () => {
    const { w, b } = at(); Object.assign(b.p.m, { z: -4.2, yaw: 0 }); const g = () => (w as unknown as { groundOf(r: string): { x: number; z: number }[] }).groundOf('hub'), t = [{ kind: 'table', x: 2, z: -5, rot: 0 }];
    for (const id of ['item.junk.mug', 'item.food.canned_beans']) { w.give(b.p, w.make(id)); const it = [b.p.g.pockets, b.p.g.rig, b.p.g.backpack].flatMap(c => c?.items ?? []).find(i => i.itemId === id)!; b.cmd({ t: 'drop', uid: it.uid }); const q = g().at(-1)!; expect(topAt(t, q.x, q.z)).toBe(0.75); }
    const [p, q] = g(); expect(Math.hypot(p!.x - q!.x, p!.z - q!.z)).toBeGreaterThan(0.19); b.p.m.yaw = Math.PI; w.give(b.p, w.make('item.junk.mug')); const m = [b.p.g.pockets, b.p.g.rig, b.p.g.backpack].flatMap(c => c?.items ?? []).find(i => i.itemId === 'item.junk.mug')!; b.cmd({ t: 'drop', uid: m.uid }); const l = g().at(-1)!; expect(topAt(t, l.x, l.z)).toBe(0);
  });
  it('knows what is small', () => { const s = [...ITEMS.values()].filter(i => i.furniture && perches(i.furniture)).map(i => i.id); expect(s).toContain('furniture.plant.potted'); expect(s).toContain('furniture.tv.crt'); expect(s).not.toContain('furniture.chair.wooden'); console.log(s.join(' ')); });
});
