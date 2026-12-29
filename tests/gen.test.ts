import { describe, expect, it } from 'vitest';
import { Rng, cachedColliders, doorPos, pushOut } from '@threshold/shared';
import { FLOORS } from '@threshold/content';
import { generate, reshape, rewire, solvable, reachable } from '@threshold/sim';
const floors = [...FLOORS.values()].filter(f => f.status === 'active');
describe('level generation', () => {
  it('has the canon floors', () => expect(floors.length).toBeGreaterThanOrEqual(10));
  it.each(floors.map(f => [f.id, f] as const))('%s: 60 seeds always leave a way home', (_id, f) => {
    let oneway = 0, edges = 0, depth = 0;
    for (let s = 1; s <= 60; s++) {
      const l = generate(f, s); expect(solvable(l.rooms, l.start), `seed ${s}`).toBe(true); expect(l.rooms.size).toBeGreaterThanOrEqual(Math.min(f.rooms.min, 12)); expect(l.rooms.get(l.start)!.doors[0]!.to).toBeNull();
      depth += Math.max(...reachable(l.rooms, l.start).values());
      for (const r of l.rooms.values()) for (const d of r.doors) if (d.to && d.kind === 'open') { edges++; const b = l.rooms.get(d.to.room)!.doors[d.to.door]!; if (b.to?.room !== r.id || b.to.door !== d.i) oneway++; }
    }
    expect(edges).toBeGreaterThan(100); expect(oneway).toBe(0); // a doorway is the same doorway from both sides
    expect(depth / 60).toBeGreaterThan(5);
  });
  it('is deterministic', () => { const a = generate(floors[0]!, 77), b = generate(floors[0]!, 77); expect([...a.rooms.values()]).toEqual([...b.rooms.values()]); });
  it('rearranging never strands anyone and never blocks a door', () => {
    for (const f of floors) { const l = generate(f, 9), rng = new Rng(4), free = [...l.rooms.keys()].filter(k => k !== l.start);
      for (let i = 0; i < 120; i++) { rewire(l.rooms, l.start, free, rng); reshape(l.rooms.get(rng.pick(free))!, rng.chance(0.5), rng.int(0, 3)); }
      expect(solvable(l.rooms, l.start)).toBe(true);
      for (const r of l.rooms.values()) for (const d of r.doors) { const p = doorPos(r, d), lim = d.wall === 'n' || d.wall === 's' ? r.w / 2 : r.d / 2; expect(Math.abs(d.at) + 0.75).toBeLessThanOrEqual(lim + 0.001); expect(cachedColliders(r).some(c => pushOut(p.x * 0.999, p.z * 0.999, 0.25, c)), `${r.moduleId} door ${d.i}`).toBe(false); } }
  });
});
