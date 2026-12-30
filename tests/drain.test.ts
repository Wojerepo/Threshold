import { expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';

it('a full stomach outlasts the longest trip, even at a run through a hot level', () => {
  const w = new World(World.newSave('T', 9)), b = new Bot(w); w.power.stored = 100; w.selected = 'floor.level_4'; b.cmd({ t: 'open' }); const r = [...w.run!.rooms.values()].find(r => r.depth > 1)!, start = { food: 0, water: 0, sanity: 0 };
  w.run!.entities.length = 0; w.run!.nextSpawn = w.run!.nextShift = 1e9; b.p.inRun = true; Object.assign(b.p.m, { room: r.id, x: 0, z: 0 }); Object.assign(b.p.g, { food: 100, water: 100, sanity: 100 }); Object.assign(start, { food: 100, water: 100, sanity: 100 });
  for (let i = 0; i < 20 * 120; i++) { b.p.m.x = b.p.m.z = 0; w.run!.entities.length = 0; w.tick(0.05); } const lost = (k: 'food' | 'water' | 'sanity') => (start[k] - b.p.g[k]) / 2; // a minute, standing still
  expect(lost('food')).toBeGreaterThan(0.5); expect(lost('food')).toBeLessThan(1.6); expect(lost('water')).toBeGreaterThan(0.8); expect(lost('water')).toBeLessThan(2.2); expect(30 * lost('water') * 1.6).toBeLessThan(100); expect(lost('sanity')).toBeLessThan(3);
});
