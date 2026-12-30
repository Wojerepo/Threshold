import { expect, it } from 'vitest';
import { World } from '@threshold/sim';
import type { Snapshot } from '@threshold/shared';
import { Bot } from './bot.ts';
import { ClientState } from '../packages/client/src/game/state.ts';

it('two people on one load walk at one pace, set by the slower', () => {
  const w = new World(World.newSave('T', 9)), a = new Bot(w), b = new Bot(w, 'two', 'Two'); a.p.carrying = { itemId: 'furniture.fridge.basic', condition: 1 }; const alone = w.speed(a.p); a.p.helper = b.p.id; b.p.helping = a.p.id;
  expect(w.speed(a.p)).toBe(w.speed(b.p)); expect(w.speed(a.p)).toBeGreaterThan(alone * 1.5); b.p.stamina = 2; expect(w.speed(a.p)).toBe(w.speed(b.p));
});
it('plays other people back evenly when snapshots arrive unevenly', () => {
  const w = new World(World.newSave('T', 9)), a = new Bot(w), b = new Bot(w, 'two', 'Two'); Object.assign(a.p.m, { room: 'hub', x: 0, z: -5 }); const c = new ClientState(), queue: { at: number; s: Snapshot }[] = []; let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const step: number[] = []; let last: number | null = null, sent = 0;
  for (let ms = 0; ms < 4000; ms += 10) {
    if (ms % 50 === 0) { w.tick(0.05); Object.assign(b.p.m, { room: 'hub', x: -3 + (w.time - 0) * 1.4, z: -5 }); } if (ms >= sent) { sent += 66; queue.push({ at: ms + 40 + rnd() * 45, s: structuredClone(w.snapshot(a.p.id)) }); }
    while (queue[0] && queue[0].at <= ms) c.apply(queue.shift()!.s, ms); if (ms % 20 === 0 && c.view) { c.frame({ mx: 0, mz: 0, dyaw: 0, dpitch: 0, sprint: false, crouch: false }, 0.02, ms); const p = c.view.players.find(q => q.id === b.p.id); if (p) { if (last !== null && ms > 1200) step.push((p.x - last) / 0.02); last = p.x; } }
  }
  const mean = step.reduce((s, v) => s + v, 0) / step.length; expect(mean).toBeGreaterThan(1.2); expect(mean).toBeLessThan(1.6); expect(Math.min(...step)).toBeGreaterThan(0.6); expect(Math.max(...step)).toBeLessThan(2.4);
});
