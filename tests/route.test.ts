import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { FLOORS, routeOf } from '@threshold/content';
import * as Route from '../packages/sim/src/route.ts';
import { Bot } from './bot.ts';

const at = (seed = 5) => { const w = new World(World.newSave('R', seed)), b = new Bot(w); w.power.stored = 100; b.p.station = 'selector'; return { w, b }; };
const know = (w: World, ...ids: string[]) => { for (const i of ids) if (!w.save.research.unlocked.includes(i)) w.save.research.unlocked.push(i); };
/** Work the wheels and the cord the way a player does, one click at a time. */
const dial = (w: World, b: Bot, id: string, jack = routeOf(FLOORS.get(id)!).rune) => {
  const want = String(routeOf(FLOORS.get(id)!).freq + w.route.drift).padStart(4, '0');
  for (let i = 0; i < 4; i++) for (let n = 0; n < 10 && w.route.digits[i] !== +want[i]!; n++) b.cmd({ t: 'route', op: 'digit', i, v: 1 });
  b.cmd({ t: 'route', op: 'jack', i: 0, v: jack }); b.cmd({ t: 'route', op: 'carrier', i: 0, v: 1 });
};
/** One hand: every `react` seconds it moves to the worst fader and sets it where the signal was, a little off. */
const hold = (w: World, b: Bot, react: number, slop: number, max = 180) => {
  let next = 0; const t0 = w.time; while (w.time - t0 < max && !w.selected) {
    if (w.time >= next) { next = w.time + react; const v = Route.view(w), g = v.ghost; if (g) { const i = [0, 1, 2].sort((x, y) => Math.abs(g[y]! - v.fade[y]!) - Math.abs(g[x]! - v.fade[x]!))[0]!; b.cmd({ t: 'route', op: 'fade', i, v: g[i]! + (w.rng.next() - 0.5) * 2 * slop }); } }
    w.power.stored = 100; w.tick(0.05);
  } return w.selected ? w.time - t0 : null;
};

describe('the threshold console', () => {
  it('goes somewhere random unless it is aimed, starting close to home', () => {
    const { w, b } = at(); b.cmd({ t: 'open' }); expect(w.run!.floor.id).toBe('floor.level_4'); w.endRun('x');
    const seen = new Map<string, number>(); let same = 0, last = ''; know(w, 'floor.level_0', 'floor.level_1');
    for (let i = 0; i < 150; i++) { w.power.stored = 50; b.cmd({ t: 'open' }); const id = w.run!.floor.id; expect(w.power.stored).toBe(50 - Route.BLIND_COST); expect(w.run!.blind).toBe(true); seen.set(id, (seen.get(id) ?? 0) + 1); if (id === last) same++; last = id; w.endRun('x'); }
    expect(seen.size).toBeGreaterThanOrEqual(30); expect(same).toBe(0); // most of these are not in the route book yet, and still turn up
    expect([...seen.keys()].every(id => FLOORS.get(id)!.unlock.docs <= Route.REACH)).toBe(true); expect(seen.has('floor.level_11')).toBe(false); expect(Math.max(...seen.values())).toBeLessThan(9);
  });
  it('can be aimed by hand, and the caught route slips if nobody throws the lever', () => {
    const { w, b } = at(); know(w, 'floor.level_1'); dial(w, b, 'floor.level_1'); expect(hold(w, b, 0.7, 0.02)).not.toBeNull(); expect(w.selected).toBe('floor.level_1');
    b.cmd({ t: 'open' }); expect(w.run!.floor.id).toBe('floor.level_1'); expect(w.run!.blind).toBe(false); expect(w.selected).toBeNull(); w.endRun('x');
    w.power.stored = 100; dial(w, b, 'floor.level_1'); hold(w, b, 0.7, 0.02); expect(w.selected).toBe('floor.level_1'); for (let i = 0; i < 20 * (Route.HELD_FOR + 1); i++) w.tick(0.05); expect(w.selected).toBeNull();
  });
  it('answers nothing for a wrong jack, a wrong wheel or a level that is not in the book', () => {
    const { w, b } = at(); dial(w, b, 'floor.level_4', 0); expect(Route.view(w).crossed).toBe(true); expect(hold(w, b, 0.3, 0, 20)).toBeNull();
    dial(w, b, 'floor.level_4'); expect(Route.view(w).ghost).not.toBeNull(); b.cmd({ t: 'route', op: 'digit', i: 3, v: 1 }); expect(Route.view(w).ghost).toBeNull();
    dial(w, b, 'floor.level_9'); expect(Route.view(w).ghost).toBeNull();
  });
  it('drifts every time, needs somebody standing at it, and switches itself off', () => {
    const { w, b } = at(), seen = new Set<number>(); for (let i = 0; i < 12; i++) { w.power.stored = 100; b.cmd({ t: 'open' }); w.endRun('x'); seen.add(w.route.drift); } expect(seen.size).toBeGreaterThan(8);
    w.power.stored = 100; const d = [...w.route.digits]; b.p.station = null; b.cmd({ t: 'route', op: 'digit', i: 0, v: 1 }); expect(w.route.digits).toEqual(d);
    b.p.station = 'selector'; b.cmd({ t: 'route', op: 'carrier', i: 0, v: 1 }); expect(w.route.on).toBe(true); b.p.station = null; for (let i = 0; i < 400; i++) w.tick(0.05); expect(w.route.on).toBe(false);
  });
  it('holds still: set each slider once, take your hands off, and the relay catches, on every level', () => {
    for (const f of FLOORS.values()) { if (f.status !== 'active') continue; const { w, b } = at(f.number + 1); know(w, f.id); dial(w, b, f.id); const g = Route.view(w).ghost!; expect(g, f.id).not.toBeNull(); for (let i = 0; i < 100; i++) w.tick(0.05); expect(Route.view(w).ghost).toEqual(g); w.power.stored = 100;
      for (const i of [0, 1, 2]) { expect(g[i]).toBeGreaterThan(0.1); expect(g[i]).toBeLessThan(0.9); b.cmd({ t: 'route', op: 'fade', i, v: g[i]! + 0.03 }); for (let k = 0; k < 40; k++) w.tick(0.05); } for (let k = 0; k < 80 && !w.selected; k++) w.tick(0.05); expect(w.selected, f.id).toBe(f.id); }
  });
  it('asks for a closer match further down', () => { const fs = [...FLOORS.values()].sort((a, b) => a.danger - b.danger); expect(Route.slack(fs.at(-1)!)).toBeLessThan(Route.slack(fs[0]!)); expect(Route.slack(fs.at(-1)!)).toBeGreaterThan(0.045); });
});
