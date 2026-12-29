import { expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';
it('six players survive a session of consecutive expeditions within the tick budget', () => {
  const w = new World(World.newSave('Soak', 99)), bots = Array.from({ length: 6 }, (_, i) => new Bot(w, `b${i}`, `P${i}`)), floors = ['floor.level_4', 'floor.level_11', 'floor.level_9', 'floor.level_5']; w.save.research.unlocked.push(...floors);
  let worst = 0, spent = 0, ticks = 0, bytes = 0, snaps = 0, max = 0;
  for (const f of floors) {
    w.power.stored = 100; bots[0]!.cmd({ t: 'select', floorId: f }); bots[0]!.cmd({ t: 'open' }); const run = w.run!; expect(run, f).toBeTruthy(); const out = new Set<string>();
    for (let i = 0; i < 20 * 900 && w.run === run; i++) {
      for (const b of bots) { if (b.p.m.room === 'hub' && run.extracted.has(b.p.name)) out.add(b.id); if (!out.has(b.id)) b.step(0.05, 200); }
      const t = performance.now(); w.tick(0.05); const d = performance.now() - t; spent += d; ticks++; worst = Math.max(worst, d);
      if (i % 2 === 0) for (const b of bots) { const s = w.snapshot(b.id); if (i % 60 === 0) { const n = JSON.stringify(s).length; bytes += n; snaps++; max = Math.max(max, n); } }
    }
    if (w.run) w.endRun('soak'); for (let i = 0; i < 300; i++) w.tick(0.05);
    const s = w.toSave(); expect(JSON.stringify(World.load(JSON.parse(JSON.stringify(s))).toSave().stash)).toBe(JSON.stringify(s.stash));
  }
  console.log(`avg tick ${(spent / ticks).toFixed(2)} ms, worst ${worst.toFixed(1)} ms, avg snapshot ${(bytes / snaps / 1024).toFixed(1)} kB, max ${(max / 1024).toFixed(0)} kB`);
  expect(spent / ticks).toBeLessThan(10); for (const b of bots) expect(['alive', 'downed', 'dead']).toContain(b.p.state);
});
