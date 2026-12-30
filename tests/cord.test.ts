import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';

const SHORT = 'item.cable.short', LONG = 'item.cable.extension';
const run = (w: World, s: number) => { for (let i = 0; i < s / 0.05; i++) w.tick(0.05); };
const base = () => {
  const w = new World(World.newSave('T', 7)), b = new Bot(w), gen = w.save.base.furniture.find(f => f.uid === 'f-gen')!, lamp = w.save.base.furniture.find(f => f.uid === 'f-lamp')!;
  const own = (id: string) => [b.p.g.hands, ...w.packs(b.p).flatMap(c => c.items)].reduce((a, i) => a + (i?.itemId === id ? i.count : 0), 0), stash = (id: string) => w.save.stash.items.reduce((a, i) => a + (i.itemId === id ? i.count : 0), 0);
  return { w, b, gen, lamp, own, stash, out: (id: string) => w.save.base.outlets.find(o => o.id === id)! };
};
const near = (b: Bot, o: { x: number; z: number }) => Object.assign(b.p.m, { room: 'hub', x: o.x * 0.75, z: o.z - 0.4 });
const machine = (id: string) => ({ kind: 'furniture' as const, id }), outlet = (id: string) => ({ kind: 'outlet' as const, id });

describe('wiring by hand', () => {
  it('puts the cord you pull out into your hand, and takes it from there when you plug it in', () => {
    const { w, b, gen, own, stash, out } = base(), had = stash(SHORT); near(b, gen); b.cmd({ t: 'cord', target: machine('f-gen') });
    expect(gen.cable).toBeNull(); expect(b.p.g.hands?.itemId).toBe(SHORT); expect(own(SHORT)).toBe(1); expect(w.snapshot('bot').self.cord).toMatchObject({ uid: 'f-gen', cable: SHORT, length: 4 });
    near(b, out('outlet-0')); b.cmd({ t: 'interact', target: outlet('outlet-0') }); expect(b.p.cord).toBeNull(); expect(gen.cable).toMatchObject({ outlet: 'outlet-0', length: 4 }); expect(own(SHORT)).toBe(0); expect(stash(SHORT)).toBe(had);
  });
  it('connects nothing without a cord on you, whatever is in the stash', () => {
    const { w, b, gen, own, stash } = base(); gen.cable = null; expect(stash(SHORT)).toBeGreaterThan(0); near(b, gen);
    b.cmd({ t: 'cord', target: machine('f-gen') }); expect(b.p.cord).toBeNull(); b.cmd({ t: 'cord', target: outlet('outlet-0') }); expect(b.p.cord).toBeNull();
    b.cmd({ t: 'plug', uid: 'f-gen', outlet: 'outlet-0', cable: SHORT }); expect(gen.cable).toBeNull();
    w.give(b.p, w.make(SHORT)); b.cmd({ t: 'plug', uid: 'f-gen', outlet: 'outlet-0', cable: SHORT }); expect(gen.cable).toMatchObject({ outlet: 'outlet-0' }); expect(own(SHORT)).toBe(0);
  });
  it('can start at the outlet and finish at the machine', () => {
    const { w, b, gen, out } = base(); gen.cable = null; w.give(b.p, w.make(SHORT)); near(b, out('outlet-0')); b.cmd({ t: 'interact', target: outlet('outlet-0') }); expect(b.p.cord?.uid).toBe('outlet-0');
    near(b, gen); b.cmd({ t: 'interact', target: machine('f-gen') }); expect(gen.cable).toMatchObject({ outlet: 'outlet-0' }); expect(b.p.cord).toBeNull();
  });
  it('changes cords by wheel and by hotbar, and lays whichever is in the hand', () => {
    const { w, b, gen } = base(); gen.cable = null; w.give(b.p, w.make(SHORT)); w.give(b.p, w.make(LONG)); near(b, gen); b.cmd({ t: 'cord', target: machine('f-gen') }); expect(b.p.cord!.cable).toBe(SHORT);
    b.cmd({ t: 'cord', target: null, next: 1 }); expect(b.p.g.hands?.itemId).toBe(LONG); expect(b.p.cord).toMatchObject({ cable: LONG, length: 10 }); b.cmd({ t: 'cord', target: null, next: -1 }); expect(b.p.cord!.cable).toBe(SHORT);
    const slot = b.p.g.hotbar.findIndex(u => u && w.packs(b.p).some(c => c.items.some(i => i.uid === u && i.itemId === LONG))); expect(slot).toBeGreaterThanOrEqual(0); b.cmd({ t: 'slot', slot }); run(w, 0.1); expect(b.p.cord!.cable).toBe(LONG);
    b.cmd({ t: 'cord', target: machine('f-gen') }); expect(b.p.cord).toBeNull(); expect(b.p.g.hands?.itemId).toBe(LONG);
  });
  it('is left lying where you let go: past its length, or when you take up something else', () => {
    const { w, b, gen, own, out } = base(), c = new Bot(w, 'two', 'Two'); near(b, gen); near(c, gen); w.give(c.p, w.make(SHORT)); b.cmd({ t: 'cord', target: machine('f-gen') }); c.cmd({ t: 'cord', target: machine('f-gen') }); expect(c.p.cord).toBeNull();
    const far = out('outlet-1'); Object.assign(b.p.m, { x: far.x - 0.6, z: far.z }); run(w, 0.1); expect(b.p.cord).toBeNull(); expect(own(SHORT)).toBe(0);
    const l = w.save.base.leads![0]!; expect(l).toMatchObject({ kind: 'plug', from: 'f-gen', itemId: SHORT }); expect(Math.hypot(l.x - gen.x, l.z - gen.z)).toBeLessThanOrEqual(4);
    near(b, l); Object.assign(b.p.m, { x: l.x + 0.3, z: l.z }); b.cmd({ t: 'interact', target: outlet(l.id) }); expect(w.save.base.leads).toHaveLength(0); expect(b.p.cord?.uid).toBe('f-gen'); expect(own(SHORT)).toBe(1);
  });
  it('an extension lies on the floor and other things plug into its end, all the way back to the wall', () => {
    const { w, b, lamp, own, out } = base(); lamp.cable = null; w.give(b.p, w.make(LONG, 1)); w.give(b.p, w.make(SHORT)); w.power.stored = 90; const o = out('outlet-1');
    const long = b.p.g.pockets.items.concat(b.p.g.rig?.items ?? [], b.p.g.backpack?.items ?? []).find(i => i.itemId === LONG)!; b.cmd({ t: 'equip', uid: long.uid }); Object.assign(b.p.m, { room: 'hub', x: o.x - 0.6, z: o.z, yaw: 0 }); b.cmd({ t: 'interact', target: outlet('outlet-1') }); expect(b.p.cord).toMatchObject({ uid: 'outlet-1', cable: LONG });
    Object.assign(b.p.m, { x: lamp.x - 1.4, z: lamp.z - 0.6 }); b.cmd({ t: 'cord', target: null }); const l = w.save.base.leads![0]!; expect(l).toMatchObject({ kind: 'lead', from: 'outlet-1' }); expect(own(LONG)).toBe(0);
    const s = b.p.g.pockets.items.concat(b.p.g.rig?.items ?? [], b.p.g.backpack?.items ?? []).find(i => i.itemId === SHORT)!; b.cmd({ t: 'equip', uid: s.uid }); Object.assign(b.p.m, { x: l.x + 0.3, z: l.z }); b.cmd({ t: 'interact', target: outlet(l.id) }); expect(b.p.cord?.uid).toBe(l.id); Object.assign(b.p.m, { x: lamp.x - 0.6, z: lamp.z }); b.cmd({ t: 'interact', target: machine('f-lamp') });
    expect(lamp.cable).toMatchObject({ outlet: l.id }); run(w, 0.2); expect(w.powered.get('f-lamp')?.powered).toBe(true); expect(w.snapshot('bot').base?.outlets.some(q => q.id === l.id) ?? true).toBe(true);
    b.p.station = 'breakers'; b.cmd({ t: 'power', id: 'outlet-1', on: false }); expect(w.powered.get('f-lamp')?.powered).toBe(false); b.cmd({ t: 'power', id: 'outlet-1', on: true }); expect(w.powered.get('f-lamp')?.powered).toBe(true);
    Object.assign(b.p.m, { x: l.x + 0.3, z: l.z }); b.cmd({ t: 'cord', target: outlet(l.id) }); expect(w.save.base.leads).toHaveLength(1); // not while the lamp is in it
    b.cmd({ t: 'furniture', uid: 'f-lamp', op: 'unplug' }); b.cmd({ t: 'cord', target: outlet(l.id) }); expect(w.save.base.leads).toHaveLength(0); expect(b.p.cord?.uid).toBe('outlet-1'); expect(own(LONG)).toBe(1);
  });
  it('survives saving, and a cord with nothing at its far end comes home', () => {
    const { w } = base(); w.save.base.leads = [{ id: 'lead-a', x: 0, z: -4, kind: 'lead', from: 'outlet-0', itemId: LONG, length: 10 }, { id: 'lead-b', x: 1, z: -4, kind: 'lead', from: 'nowhere', itemId: LONG, length: 10 }, { id: 'lead-c', x: 2, z: -4, kind: 'single', from: 'lead-b', itemId: SHORT, length: 4 }];
    const n = w.save.stash.items.filter(i => i.itemId === LONG).length, v = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(v.save.base.leads!.map(l => l.id)).toEqual(['lead-a']); expect(v.save.stash.items.filter(i => i.itemId === LONG).length).toBe(n + 1);
  });
  it('never makes or loses a cord, whatever order things are clicked in', () => {
    const { w, b, gen, lamp, own, stash, out } = base(); w.give(b.p, w.make(SHORT)); w.give(b.p, w.make(LONG));
    const total = () => [SHORT, LONG].map(id => own(id) + stash(id) + w.save.base.furniture.filter(f => f.cable?.itemId === id).length + (w.save.base.leads ?? []).filter(l => l.itemId === id).length + w.groundOf('hub').filter(g => g.item.itemId === id).length), had = total(), spots = [gen, lamp, out('outlet-0'), out('outlet-1')];
    for (let i = 0; i < 2000; i++) { const s = w.rng.pick([...spots, ...(w.save.base.leads ?? [])]); near(b, s); if ('from' in s) Object.assign(b.p.m, { x: s.x, z: s.z }); const t = 'uid' in s ? machine(s.uid) : outlet(s.id), k = w.rng.int(0, 7); b.cmd(k === 6 ? { t: 'cord', target: null } : k === 7 ? { t: 'unequip' } : k < 2 ? { t: 'cord', target: t } : k < 3 ? { t: 'interact', target: t } : k < 4 ? { t: 'cord', target: null, next: 1 } : k < 5 ? { t: 'plug', uid: 'f-gen', outlet: 'outlet-0', cable: w.rng.pick([SHORT, LONG]) } : { t: 'furniture', uid: 'f-lamp', op: 'unplug' }); if (i % 7 === 0) run(w, 0.05); }
    expect(total()).toEqual(had);
  });
  it('splices a burnt cord for wiring', () => {
    const { b, gen, stash } = base(); near(b, gen); gen.cable!.damaged = true; const n = stash('item.component.wiring'); b.cmd({ t: 'cord', target: machine('f-gen') }); expect(gen.cable!.damaged).toBe(false); expect(stash('item.component.wiring')).toBe(n - 1);
  });
});
