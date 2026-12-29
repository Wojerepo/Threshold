import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';

const run = (w: World, s: number) => { for (let i = 0; i < s / 0.05; i++) w.tick(0.05); };
const base = () => { const w = new World(World.newSave('T', 7)), b = new Bot(w); return { w, b, gen: w.save.base.furniture.find(f => f.uid === 'f-gen')!, stash: (id: string) => w.save.stash.items.reduce((a, i) => a + (i.itemId === id ? i.count : 0), 0) }; };
const near = (b: Bot, o: { x: number; z: number }) => Object.assign(b.p.m, { room: 'hub', x: o.x * 0.75, z: o.z - 0.4 });
describe('wiring by hand', () => {
  it('pulls a plug, carries it to another outlet and plugs it in, for the one cable it always was', () => {
    const { w, b, gen, stash } = base(), had = stash('item.cable.short'); near(b, gen); expect(gen.cable?.outlet).toBe('outlet-0');
    b.cmd({ t: 'cord', target: { kind: 'furniture', id: 'f-gen' } }); expect(gen.cable).toBeNull(); expect(b.p.cord).toMatchObject({ uid: 'f-gen', cable: 'item.cable.short', length: 4 }); expect(w.snapshot('bot').self.cord?.uid).toBe('f-gen');
    const o = w.save.base.outlets.find(o => o.id === 'outlet-0')!; near(b, o); b.cmd({ t: 'interact', target: { kind: 'outlet', id: 'outlet-0' } }); expect(b.p.cord).toBeNull(); expect(gen.cable).toMatchObject({ outlet: 'outlet-0', length: 4 }); expect(stash('item.cable.short')).toBe(had);
  });
  it('slips from the hand past its length, reaches no further than it is long, and one person holds a plug', () => {
    const { w, b, gen } = base(), c = new Bot(w, 'two', 'Two'); near(b, gen); near(c, gen); b.cmd({ t: 'cord', target: { kind: 'furniture', id: 'f-gen' } }); c.cmd({ t: 'cord', target: { kind: 'furniture', id: 'f-gen' } }); expect(c.p.cord).toBeNull();
    const far = w.save.base.outlets.find(o => o.id === 'outlet-1')!; Object.assign(b.p.m, { x: far.x - 0.6, z: far.z }); b.cmd({ t: 'cord', target: { kind: 'outlet', id: 'outlet-1' } }); expect(gen.cable).toBeNull(); run(w, 0.1); expect(b.p.cord).toBeNull();
  });
  it('splices a burnt cord for wiring and swaps to a longer cable', () => {
    const { w, b, gen, stash } = base(); near(b, gen); gen.cable!.damaged = true; const n = stash('item.component.wiring'); b.cmd({ t: 'cord', target: { kind: 'furniture', id: 'f-gen' } }); expect(gen.cable!.damaged).toBe(false); expect(stash('item.component.wiring')).toBe(n - 1);
    w.save.stash.items.push(w.make('item.cable.extension')); b.cmd({ t: 'cord', target: { kind: 'furniture', id: 'f-gen' } }); b.cmd({ t: 'cord', target: null, next: true }); expect(b.p.cord!.length).toBe(10); b.cmd({ t: 'cord', target: null }); expect(b.p.cord).toBeNull();
  });
});
