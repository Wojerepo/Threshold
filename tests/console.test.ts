import { describe, expect, it } from 'vitest';
import { CONSOLE } from '@threshold/shared';
import { World } from '@threshold/sim';
import { parseCommand } from '../packages/server/src/guard.ts';
import { Bot } from './bot.ts';
const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
const set = () => {
  const w = new World(World.newSave('T', 9)), a = new Bot(w), b = new Bot(w, 'two', 'Mara Two'); a.p.isHost = true; b.p.isHost = false;
  const type = (t: string, q = a) => { q.p.events.length = 0; q.cmd(parseCommand(JSON.parse(JSON.stringify({ t: 'console', text: t })))!); const e = q.p.events.find(e => e.e === 'console'); return e?.e === 'console' ? { text: e.lines.join('\n'), bad: !!e.bad } : { text: '', bad: true }; };
  return { w, a, b, type };
};
describe('the host console', () => {
  it('listens to the host and nobody else', () => { const { b, type } = set(); b.p.g.health = 10; expect(type('heal', b)).toMatchObject({ bad: true }); expect(b.p.g.health).toBe(10); expect(type('heal mara')).toMatchObject({ bad: false }); expect(b.p.g.health).toBe(100); });
  it('knows every command it lists, and says so when it does not know one', () => { const { type } = set(); for (const c of CONSOLE) expect(type(c.name).text, c.name).not.toContain('There is no command'); expect(type('frobnicate').bad).toBe(true); expect(type('help').text).toContain('give'); });
  it('gives things by part of a name', () => {
    const { w, a, b, type } = set(), n = (p: typeof a.p, id: string) => [...w.packs(p).flatMap(c => c.items), ...w.save.stash.items, ...w.groundOf('hub').map(g => g.item)].filter(i => i.itemId === id).reduce((s, i) => s + i.count, 0);
    const had = n(a.p, 'item.water.almond'); expect(type('give almond water 5').bad).toBe(false); expect(n(a.p, 'item.water.almond')).toBe(had + 5);
    expect(type('give fire axe to Mara').text).toContain('Mara Two'); expect(type('give no such thing')).toMatchObject({ bad: true });
  });
  it('opens anywhere, moves people, and gets everybody home alive', () => {
    const { w, a, b, type } = set(); expect(type('open 11').text).toContain('Level 11'); expect(w.run?.floor.id).toBe('floor.level_11'); Object.assign(a.p.m, { room: w.run!.start, x: 0, z: 0 }); run(w, 0.3);
    expect(type('bring mara').bad).toBe(false); expect(b.p.m.room).toBe(w.run!.start); expect(b.p.inRun).toBe(true); expect(type('open 4').bad).toBe(true);
    const before = w.run!.entities.length; expect(type('spawn hound 3').bad).toBe(false); expect(w.run!.entities.length).toBe(before + 3); type('clear'); expect(w.run!.entities.length).toBe(0);
    expect(type('timer 5').bad).toBe(false); expect(w.run!.total - w.run!.t).toBeCloseTo(300, 0); type('lights off'); run(w, 0.2); type('lights on');
    type('god mara'); w.hurt(b.p, 500); expect(b.p.state).toBe('alive'); expect(b.p.g.health).toBe(100); type('god mara'); w.hurt(b.p, 500); expect(b.p.state).toBe('downed'); type('heal mara'); expect(b.p.state).toBe('alive');
    expect(type('close').bad).toBe(false); expect(w.run).toBeNull(); expect([a.p.state, b.p.state, a.p.m.room, b.p.m.room]).toEqual(['alive', 'alive', 'hub', 'hub']);
    expect(type('unlock all').bad).toBe(false); expect(type('open random').bad).toBe(false);
  });
  it('gets somebody out of a hiding place that will not let go', () => { const { b, type } = set(); b.p.hiding = 'locker'; type('home mara'); expect(b.p.hiding).toBeNull(); });
});
