import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';

const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
const out = () => {
  const w = new World(World.newSave('T', 9)), b = new Bot(w), c = new Bot(w, 'two', 'Two'); w.power.stored = 100; w.selected = 'floor.level_4'; b.cmd({ t: 'open' }); const r = [...w.run!.rooms.values()].find(r => r.depth > 1)!;
  w.run!.entities.length = 0; w.run!.nextSpawn = w.run!.nextShift = 1e9; r.props.length = 0; for (const q of [b, c]) { q.p.inRun = true; Object.assign(q.p.m, { room: r.id, x: 0, z: 0 }); } return { w, b, c, r };
};
const lay = (w: World, room: string, id: string) => { const it = w.make(id); w.groundOf(room).push({ id: `g${it.uid}`, room, x: 0.5, z: 0, item: it }); return { it, t: { kind: 'ground' as const, id: `g${it.uid}` } }; };

describe('hiding', () => {
  it('tells the others who is in what, and lets go when the hiding place goes', () => {
    const { w, b, r } = out(); r.props.push({ id: 'bunny', kind: 'dust_bunny', x: 0, z: -1.6, y: 0, rot: 0 }); r.rev++; b.cmd({ t: 'interact', target: { kind: 'prop', id: 'bunny' } }); run(w, 1.2); expect(b.p.hiding).toBe('bunny');
    expect(w.snapshot('two').players.find(p => p.id === b.p.id)).toMatchObject({ hiding: true, spot: 'bunny' }); r.props.length = 0; run(w, 0.1); expect(b.p.hiding).toBeNull(); expect(w.snapshot('two').players[0]!.spot).toBeUndefined();
  });
});
describe('wearing what you find', () => {
  it('goes on straight from a cache', () => {
    const { w, b, r } = out(), pack = w.make('item.pack.backpack_school'), boots = w.make('item.gear.boots_work'), box = { id: 'x', room: r.id, x: 0, z: 0, title: 'cache', c: { w: 10, h: 12, items: [pack, { ...boots, x: 4 }] }, user: null, userUntil: 0 }; w.run!.boxes.set('x', box as never);
    b.p.open = 'loot:x'; b.p.g.packItem = null; b.p.g.backpack = null; b.cmd({ t: 'equip', uid: pack.uid }); run(w, 0.1); expect(b.p.g.packItem).toBe('item.pack.backpack_school'); b.cmd({ t: 'equip', uid: boots.uid }); run(w, 1.5); expect(b.p.g.wear.feet?.itemId).toBe('item.gear.boots_work'); expect(box.c.items).toHaveLength(0);
  });
  it('goes on straight from the floor, by choice or because there is nowhere to put it', () => {
    const { w, b, r } = out(); b.p.g.packItem = b.p.g.rigItem = null; b.p.g.backpack = b.p.g.rig = null; b.p.g.wear.hands = null; b.p.g.hands = null;
    const pack = lay(w, r.id, 'item.pack.backpack_school'); b.cmd({ t: 'interact', target: pack.t }); run(w, 0.5); expect(b.p.g.packItem).toBe('item.pack.backpack_school');
    const boots = lay(w, r.id, 'item.gear.boots_work'); b.cmd({ t: 'interact', target: boots.t, alt: true }); run(w, 1.5); expect(b.p.g.wear.feet?.uid).toBe(boots.it.uid); expect(w.groundOf(r.id).some(g => g.item.uid === boots.it.uid)).toBe(false);
    b.p.g.packItem = null; b.p.g.backpack = null; const axe = lay(w, r.id, 'item.weapon.fire_axe'); b.cmd({ t: 'interact', target: axe.t }); run(w, 0.5); expect(b.p.g.hands).toMatchObject({ uid: axe.it.uid });
  });
});
it('the secure container takes anything that fits', () => { const w = new World(World.newSave('T', 9)), b = new Bot(w), can = w.make('item.power.fuel_can'); w.save.stash.items.unshift(can); b.cmd({ t: 'move', from: 'c:stash', uid: can.uid, to: 'secure', x: 0, y: 0, rot: 0 }); expect(b.p.g.secure.items.map(i => i.itemId)).toEqual(['item.power.fuel_can']); });
