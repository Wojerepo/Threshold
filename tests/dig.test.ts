import { describe, expect, it } from 'vitest';
import { DIG_MAX, HUB_D, cachedColliders, cellRect, coreRect, digRefusal, digTarget, hubFits, hubOpen, hubPlan, nearestWall, pushOut, stepMovement } from '@threshold/shared';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';

const fresh = () => new World(World.newSave('Test', 7)), run = (w: World, s: number) => { for (let i = 0; i < s / 0.05; i++) w.tick(0.05); };
const scrap = (w: World, n: number) => { const it = w.make('item.component.scrap', n); w.save.stash.items.push(it); };
const digAt = (w: World, b: Bot, i: number, j: number) => { const c = cellRect(i, j); Object.assign(b.p.m, { room: 'hub', x: Math.max(-3.9, Math.min(3.9, (c.x0 + c.x1) / 2)), z: Math.max(-9.5, Math.min(coreRect(w.save.base.tier).z1 - 0.5, (c.z0 + c.z1) / 2)) }); b.cmd({ t: 'dig', i, j }); run(w, 9.5); };

describe('digging', () => {
  it('opens one section for scrap, and only next to open floor', () => {
    const w = fresh(), b = new Bot(w); w.save.stash.items = []; scrap(w, 5);
    expect(digRefusal(w.save.base, 5, 4)).toMatch(/stand/); expect(digRefusal(w.save.base, 3, 0)).toMatch(/frame/); expect(digRefusal(w.save.base, 40, 4)).toMatch(/Solid/); expect(digRefusal(w.save.base, 0, 1)).toMatch(/frame/);
    b.cmd({ t: 'dig', i: 5, j: 4 }); run(w, 10); expect(w.save.base.dug).toEqual([]);
    digAt(w, b, 3, 4); expect(w.save.base.dug).toEqual(['3,4']); expect(w.save.stash.items.reduce((a, i) => a + (i.itemId === 'item.component.scrap' ? i.count : 0), 0)).toBeLessThanOrEqual(4);
    expect(digRefusal(w.save.base, 3, 4)).toMatch(/Already/); expect(digRefusal(w.save.base, 4, 4)).toBeNull(); expect(w.hub.w).toBe(12);
  });
  it('makes a corridor you can walk down, with rock on both sides', () => {
    const w = fresh(), b = new Bot(w); w.save.base.dug = ['3,4', '4,4', '5,4']; w.save.base.furniture = []; w.hub.walls = hubPlan(w.save.base).walls; w.hub.w = hubPlan(w.save.base).w; w.hub.rev++; w.hubObbs = [];
    const m = b.p.m, c = cellRect(5, 4); Object.assign(m, { room: 'hub', x: 3.5, z: (c.z0 + c.z1) / 2, yaw: -Math.PI / 2, vx: 0, vz: 0 });
    const walk = (yaw: number, s: number) => { for (let i = 0; i < s * 20; i++) stepMovement(m, { seq: i, dt: 0.05, room: 'hub', mx: 0, mz: 1, yaw, pitch: 0, crouch: false, sprint: false } as never, w.env(b.p)); };
    walk(-Math.PI / 2, 6); expect(m.x).toBeGreaterThan(8); expect(m.x).toBeLessThan(9); walk(0, 2); expect(m.z).toBeGreaterThan(c.z0); walk(Math.PI, 2); expect(m.z).toBeLessThan(c.z1);
  });
  it('never leaves a gap: random digs are always fully walled in', () => {
    let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 60; n++) {
      const s = { tier: n % 4, dug: [] as string[] }; for (let k = 0; k < 400 && s.dug.length < DIG_MAX[s.tier]!; k++) { const i = Math.floor(rnd() * 18) - 9, j = Math.floor(rnd() * 14); if (!digRefusal(s, i, j)) s.dug.push(`${i},${j}`); }
      expect(s.dug.length).toBeGreaterThan(4); const P = hubPlan(s), cols = cachedColliders({ walls: P.walls, props: [], h: 3, rev: 0 } as never);
      // every spot of open floor within reach of rock is stopped by a wall before the rock
      for (let x = -P.w / 2 + 0.05; x < P.w / 2; x += 0.23) for (let z = -HUB_D / 2 + 0.05; z < HUB_D / 2; z += 0.23) if (!hubOpen(s, x, z) && [[0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]].some(([a, b]) => hubOpen(s, x + a!, z + b!))) expect(cols.some(c => pushOut(x, z, 0.05, c)), `${n} ${x} ${z}`).toBe(true);
      // and no wall stands on the floor itself
      for (const c of cols) expect(hubFits(s, c.x, c.z, 0.01, 0.01)).toBe(false);
      const q = nearestWall(s, 0, coreRect(s.tier).z1 - 0.3); expect(hubOpen(s, q.x, q.z)).toBe(true);
    }
  });
  it('picks the section you are facing', () => { const s = { tier: 0, dug: [] }; expect(digTarget(s, 3.5, -4.2, -Math.PI / 2)).toEqual([3, 4]); expect(digTarget(s, 0, -9.5, 0)).toBeNull(); expect(digTarget(s, 0, -6, -Math.PI / 2)).toBeNull(); });
  it('keeps furniture, cables and digs through a save and through reinforcing', () => {
    const w = fresh(), b = new Bot(w); w.save.base.dug = ['3,4', '4,4', '4,5']; const before = structuredClone(w.save.base.furniture); for (const [id, n] of [['scrap', 12], ['wiring', 4], ['cloth', 4]] as const) w.save.stash.items.push(w.make(`item.component.${id}`, n));
    const again = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(again.save.base.dug).toEqual(w.save.base.dug); expect(again.hub.walls).toEqual(hubPlan(w.save.base).walls);
    b.cmd({ t: 'reinforce' }); run(w, 0.2); expect(w.save.base.tier).toBe(1); expect(w.save.base.dug).toEqual(['4,4', '4,5']); for (const f of before) { const n = w.save.base.furniture.find(q => q.uid === f.uid)!; expect([n.x, n.z]).toEqual([f.x, f.z]); expect(n.cable?.outlet).toBe(f.cable?.outlet); }
    for (const o of w.save.base.outlets) expect(nearestWall(w.save.base, o.x, o.z).dist).toBeLessThan(0.07);
  });
  it('does not drop an open threshold', () => { const w = fresh(), b = new Bot(w); scrap(w, 9); w.power.stored = 100; b.cmd({ t: 'select', floorId: 'floor.level_4' }); b.cmd({ t: 'open' }); expect(w.run).not.toBeNull(); const to = structuredClone(w.hub.doors[0]!.to); digAt(w, b, 3, 4); expect(w.save.base.dug).toEqual(['3,4']); expect(w.hub.doors[0]!.to).toEqual(to); });
});
describe('finishes', () => {
  const rich = (w: World) => { w.save.stash.h = 60; for (const c of ['scrap', 'wood', 'fasteners', 'cloth', 'tape', 'glass']) for (let i = 0; i < 4; i++) w.save.stash.items.push(w.make(`item.component.${c}`, 10)); };
  it('papers one part of the base for its price, strips it back, and survives a save', () => {
    const w = fresh(), b = new Bot(w); rich(w); const cloth = () => w.save.stash.items.reduce((a, i) => a + (i.itemId === 'item.component.cloth' ? i.count : 0), 0), n = cloth();
    b.cmd({ t: 'finish', zone: 'dug', surface: 'wall', id: 'finish.wall.fern' }); run(w, 6); expect(w.save.base.finish).toEqual({}); b.cmd({ t: 'finish', zone: 'core', surface: 'floor', id: 'finish.wall.fern' }); run(w, 6); expect(w.save.base.finish).toEqual({});
    b.cmd({ t: 'finish', zone: 'core', surface: 'wall', id: 'finish.wall.fern' }); run(w, 6); expect(w.save.base.finish.core).toEqual({ wall: 'finish.wall.fern' }); expect(cloth()).toBe(n - 4);
    const again = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(again.save.base.finish).toEqual(w.save.base.finish);
    b.cmd({ t: 'finish', zone: 'core', surface: 'wall', id: null }); expect(w.save.base.finish.core).toEqual({});
  });
  it('raises the ceiling three times and no more', () => { const w = fresh(), b = new Bot(w); rich(w); for (let i = 0; i < 5; i++) { b.cmd({ t: 'raise' }); run(w, 9); } expect(w.save.base.lift).toBe(3); expect(w.hub.h).toBe(3.8); expect(World.load(w.toSave()).hub.h).toBe(3.8); });
});
