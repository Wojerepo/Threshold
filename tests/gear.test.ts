import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEAR_SLOTS } from '@threshold/shared';
import { GEAR, STRUCTURES, itemDef } from '@threshold/content';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';
const fresh = (s = 5) => new World(World.newSave('T', s)), run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
const put = (w: World, b: Bot, id: string) => { const it = w.make(id); w.save.stash.items.unshift(it); b.cmd({ t: 'equip', uid: it.uid }); run(w, 4); return it; };
const open = (w: World, b: Bot, floor: string) => { w.save.research.unlocked.push(floor); w.power.stored = 100; w.selected = floor; b.cmd({ t: 'open' }); const r = [...w.run!.rooms.values()].find(r => r.depth > 1)!; w.run!.entities.length = 0; w.run!.nextSpawn = w.run!.nextShift = 1e9; r.props.length = 0; r.features = {}; r.role = 'normal'; Object.assign(b.p.m, { room: r.id, x: 0, z: 0 }); b.p.inRun = true; return r; };
describe('worn gear', () => {
  it('nobody is ever without a respirator', () => {
    const w = fresh(), b = new Bot(w); expect(b.p.g.wear.head?.itemId).toBe('item.gear.mask_half'); b.cmd({ t: 'takeoff', slot: 'head' }); expect(b.p.g.wear.head).not.toBeNull();
    for (const g of GEAR.filter(g => g.wear?.slot === 'head')) { put(w, b, g.id); expect(b.p.g.wear.head!.itemId).toBe(g.id); } expect(w.save.stash.items.concat(w.packs(b.p).flatMap(c => c.items)).some(i => i.itemId === 'item.gear.mask_half')).toBe(true);
    open(w, b, 'floor.level_4'); b.p.downCause = 'x'; w.die(b.p); expect(b.p.g.wear.head?.itemId).toBe('item.gear.mask_dust'); expect(w.snapshot('bot').self.wear.some(i => itemDef(i)?.wear?.slot === 'head')).toBe(true);
    expect(w.save.caches[0]!.items.some(i => itemDef(i.itemId)?.wear?.slot === 'head')).toBe(true);
  });
  it('has several of each kind, each with its own model', () => { const n = (s: string) => GEAR.filter(g => g.wear?.slot === s).length; expect(n('head')).toBeGreaterThanOrEqual(12); expect(n('body')).toBeGreaterThanOrEqual(17); expect(n('hands')).toBeGreaterThanOrEqual(8); expect(n('feet')).toBeGreaterThanOrEqual(8); expect(n('accessory')).toBeGreaterThanOrEqual(13); expect(new Set(GEAR.flatMap(g => g.wear?.model ?? [])).size).toBe(GEAR.filter(g => g.wear).length); });
  it('filters run down in bad air, then the air gets you; a new filter fixes it', () => {
    const w = fresh(), b = new Bot(w), r = open(w, b, 'floor.level_4'); r.features = { steam: true }; const h = b.p.g.wear.head!; h.dur = 4; run(w, 1); const hp = b.p.g.health; expect(hp).toBe(100); run(w, 6); expect(h.dur).toBe(0); expect(b.p.g.health).toBeLessThan(hp);
    const f = w.make('item.gear.filter'); w.give(b.p, f); b.cmd({ t: 'use', uid: w.packs(b.p).flatMap(c => c.items).find(i => i.itemId === 'item.gear.filter')!.uid }); run(w, 3.2); expect(h.dur).toBeGreaterThan(600);
  });
  it('armour softens hits, sealed suits slow you and block hats, rebreathers buy air', () => {
    const w = fresh(), b = new Bot(w); w.hurt(b.p, 50, 't'); const bare = 100 - b.p.g.health; b.p.g.health = 100; const s0 = w.speed(b.p); put(w, b, 'item.gear.hardhat'); put(w, b, 'item.gear.hazmat_sealed'); expect(b.p.g.wear.headwear).toBeNull(); w.hurt(b.p, 50, 't'); expect(100 - b.p.g.health).toBeLessThan(bare); expect(w.speed(b.p)).toBeLessThan(s0 * 0.9); put(w, b, 'item.gear.hardhat'); expect(b.p.g.wear.headwear).toBeNull();
  });
  it('schema 3 players are issued gear on load', () => { const w = World.load(JSON.parse(readFileSync(new URL('../saves/v3-played.json', import.meta.url), 'utf8'))); for (const p of Object.values(w.save.players)) { expect(p.wear.head).toBeTruthy(); expect(Object.keys(p.wear).sort()).toEqual([...WEAR_SLOTS].sort()); } });
});
describe('building', () => {
  const stock = (w: World) => { w.save.stash.items.length = 0; w.save.stash.h = 60; for (const c of ['scrap', 'wood', 'fasteners', 'cloth', 'wiring', 'glass', 'tape', 'electronics', 'motor', 'filter']) for (let i = 0; i < 4; i++) w.give([...w.players.values()][0]!, w.make(`item.component.${c}`, 10), { stashFirst: true }); };
  it('puts up walls and doors on the grid; you can walk through the door, not the wall', () => {
    const w = fresh(), b = new Bot(w); stock(w); Object.assign(b.p.m, { x: 0, z: -4.9 }); b.cmd({ t: 'build', itemId: 'furniture.wall.plank', x: -1.02, z: -6.47, rot: 0.1 }); run(w, 2.5); b.cmd({ t: 'build', itemId: 'furniture.wall.door', x: 1, z: -6.5, rot: 0 }); run(w, 2.5);
    const s = w.save.base.furniture.filter(f => itemDef(f.itemId)?.furniture?.structure); expect(s.map(f => [f.x, f.z, f.rot])).toEqual([[-1, -6.5, 0], [1, -6.5, 0]]);
    const go = (x: number) => { Object.assign(b.p.m, { x, z: -5.5, vx: 0, vz: 0 }); for (let i = 0; i < 40; i++) { b.cmd({ t: 'input', i: [{ seq: ++b.seq, dt: 0.05, mx: 0, mz: 1, yaw: 0, pitch: 0, sprint: false, crouch: false }] }); w.tick(0.05); } return b.p.m.z; }; expect(go(-1)).toBeGreaterThan(-6.5); expect(go(1)).toBeLessThan(-6.8);
    const n = s.length; b.cmd({ t: 'build', itemId: 'furniture.wall.plank', x: -1, z: -6.5, rot: 0 }); run(w, 2.5); expect(w.save.base.furniture.filter(f => itemDef(f.itemId)?.furniture?.structure).length).toBe(n);
  });
  it('charges materials, respects base size, and upgrades keep what was stored', () => {
    const w = fresh(), b = new Bot(w); w.save.stash.items.length = 0; b.cmd({ t: 'build', itemId: 'furniture.crate.foot', x: 1, z: 1, rot: 0 }); run(w, 3); const n = w.save.base.furniture.length; expect(n).toBe(3); stock(w); Object.assign(b.p.m, { x: 0, z: 0 }); b.cmd({ t: 'build', itemId: 'furniture.shower.stall', x: 1, z: 0, rot: 0 }); run(w, 3); expect(w.save.base.furniture.length).toBe(n);
    b.cmd({ t: 'furniture', uid: 'f-table', op: 'upgrade' }); expect(w.save.base.furniture.find(f => f.uid === 'f-table')!.itemId).toBe('furniture.table.workbench'); w.save.containers['f-table']!.items.push(w.make('item.tool.repair_kit')); w.save.base.tier = 1; w.save.research.blueprints.push('item.blueprint.joinery'); b.cmd({ t: 'furniture', uid: 'f-table', op: 'upgrade' }); expect(w.save.containers['f-table']!.items.length).toBe(1);
  });
  it('every piece can be afforded and has a place in the menu', () => { for (const s of STRUCTURES) { expect(s.furniture!.build!.tier).toBeLessThan(4); for (const id of Object.keys(s.furniture!.build!.cost)) expect(itemDef(id), `${s.id} ${id}`).toBeTruthy(); } });
});
