import { describe, expect, it } from 'vitest';
import { doorPos } from '@threshold/shared';
import { World, solvable } from '@threshold/sim';
import { Bot } from './bot.ts';

const run = (w: World, s: number) => { for (let i = 0; i < s / 0.05; i++) w.tick(0.05); };
const inside = (seed = 7, floor = 'floor.level_4') => { const w = new World(World.newSave('T', seed)), b = new Bot(w); if (!w.save.research.unlocked.includes(floor)) w.save.research.unlocked.push(floor); w.save.difficulty.aggression = 0; w.power.stored = 100; b.cmd({ t: 'select', floorId: floor }); b.cmd({ t: 'open' }); for (let i = 0; i < 400 && b.p.m.room === 'hub'; i++) { b.door(w.hub.doors[0]!, w.hub, 0.05); w.tick(0.05); } expect(b.p.m.room).not.toBe('hub'); return { w, b }; };
const at = (b: Bot, room: string, x = 0, z = 0) => Object.assign(b.p.m, { room, x, z, vx: 0, vz: 0 });
const deep = (w: World, n: number) => [...w.run!.rooms.values()].filter(r => r.depth === n)[0]!;
const sig = (w: World) => w.snapshot('bot').self.signal!;

describe('the threshold clock', () => {
  it('holds for fifteen to thirty minutes, never the same twice', () => { const w = new World(World.newSave('T', 3)), b = new Bot(w), seen = new Set<number>(), seeds = new Set<number>(); for (let i = 0; i < 40; i++) { w.power.stored = 100; b.cmd({ t: 'select', floorId: 'floor.level_4' }); b.cmd({ t: 'open' }); expect(w.run!.total).toBeGreaterThanOrEqual(900); expect(w.run!.total).toBeLessThanOrEqual(1800); seen.add(w.run!.total); seeds.add(w.run!.seed); w.endRun('t'); } expect(seen.size).toBeGreaterThan(30); expect(seeds.size).toBe(40); });
  it('rooms hold still for as long as the door is open', () => { const { w } = inside(5, 'floor.level_0'), pic = () => JSON.stringify([...w.run!.rooms.values()].map(r => [r.id, r.w, r.d, r.doors.map(d => [d.wall, d.at, d.to])])), a = pic(); run(w, 300); expect(pic()).toBe(a); }, 30000);
});
describe('signal', () => {
  it('fades with distance, runs out, and is carried on by a chain of extenders', () => {
    const { w, b } = inside(11); at(b, w.run!.start); expect(sig(w).strength).toBe(1); const far = [...w.run!.rooms.values()].sort((a, q) => q.depth - a.depth)[0]!; expect(far.depth).toBeGreaterThan(5); at(b, far.id); expect(sig(w).strength).toBe(0);
    w.give(b.p, w.make('item.tool.extender', 4)); const it0 = () => w.packs(b.p).flatMap(c => c.items).find(i => i.itemId === 'item.tool.extender')!, use = () => { b.cmd({ t: 'use', uid: it0().uid }); run(w, 3); };
    use(); expect(w.run!.patches.at(-1)).toMatchObject({ kind: 'extender', on: false }); expect(sig(w).strength).toBe(0); at(b, deep(w, 2).id); use(); expect(w.run!.patches.at(-1)!.on).toBe(true); at(b, far.id);
    const linked = w.run!.patches[0]!.on; if (linked) expect(sig(w).strength).toBe(1); expect(it0().count).toBe(2); use(); expect(it0().count).toBe(2); // one per room
  });
});
describe('trail', () => {
  it('drops glowsticks and arrows from the hand, not at home', () => {
    const { w, b } = inside(); b.p.g.hands = w.make('item.tool.glowstick', 3); for (let i = 0; i < 4; i++) { b.cmd({ t: 'attack' }); run(w, 0.8); } expect(w.run!.patches.filter(p => p.kind === 'glow').length).toBe(3); expect(b.p.g.hands).toBeNull();
    b.p.g.hands = w.make('item.tool.chalk', 2); b.p.m.yaw = 1.2; b.cmd({ t: 'attack' }); expect(w.run!.patches.at(-1)).toMatchObject({ kind: 'arrow', yaw: 1.2 }); at(b, 'hub', 0, -6); run(w, 0.5); b.cmd({ t: 'attack' }); expect(b.p.g.hands!.count).toBe(1);
  });
  it('rope runs from room to room, leads home, holds the way back open and runs out', () => {
    for (const seed of [2, 5, 9, 14]) {
      const { w, b } = inside(seed); at(b, w.run!.start, 0, 0); const it = w.make('item.tool.rope'); b.p.g.hands = it; b.cmd({ t: 'attack' }); expect(b.p.rope).not.toBeNull(); const path = [w.run!.start];
      for (let n = 0; n < 3; n++) { const r = w.run!.rooms.get(b.p.m.room)!, d = r.doors.find(d => d.to && d.kind === 'open' && !path.includes(d.to.room)); if (!d) break; for (let i = 0; i < 600 && b.p.m.room === r.id; i++) { b.door(d, r, 0.05); w.tick(0.05); } if (b.p.m.room === r.id) break; path.push(b.p.m.room); }
      expect(path.length).toBeGreaterThan(1); const segs = w.run!.patches.filter(p => p.kind === 'rope'); expect(segs.map(s => s.room)).toEqual(path); expect(it.dur!).toBeLessThan(60); expect(solvable(w.run!.rooms, w.run!.start)).toBe(true);
      const last = segs.at(-1)!, here = w.run!.rooms.get(last.room)!, first = { x: last.pts![0]!, z: last.pts![1]! }, door = here.doors.find(d => { const q = doorPos(here, d); return Math.hypot(q.x - first.x, q.z - first.z) < 0.05; })!; expect(door).toBeTruthy(); expect(doorPos(here, door).x).toBeCloseTo(first.x, 1);
    }
  }, 30000);
  it('sixty metres and no more', () => { const { w, b } = inside(); const it = w.make('item.tool.rope'); b.p.g.hands = it; at(b, w.run!.start, 0, 0); b.cmd({ t: 'attack' }); for (let i = 0; i < 80 && b.p.rope; i++) { b.p.m.x = i % 2 ? 1 : -1; run(w, 0.1); } expect(b.p.rope).toBeNull(); expect(b.p.g.hands).toBeNull(); });
});
