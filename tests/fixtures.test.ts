import { describe, expect, it } from 'vitest';
import { propDef } from '@threshold/shared';
import { World } from '@threshold/sim';
import { parseCommand } from '../packages/server/src/guard.ts';
import { Bot } from './bot.ts';
const tick = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
const at = (w: World, k: string) => w.hub.props.find(p => p.kind === k);
const net = (b: Bot, c: object) => b.cmd(parseCommand(JSON.parse(JSON.stringify(c)))!);
describe('moving the stash and the terminal', () => {
  it('can be carried across the room, keeps what is in it, and is there after loading', () => {
    const w = new World(World.newSave('T', 9)), b = new Bot(w), was = { ...at(w, 'fix_stash')! }, n = w.save.stash.items.length; expect(n).toBeGreaterThan(0);
    Object.assign(b.p.m, { x: was.x, z: was.z + 1 }); net(b, { t: 'interact', target: { kind: 'prop', id: was.id }, alt: true }); tick(w, 4); expect(b.p.carrying?.itemId).toBe('furniture.fixture.stash'); expect(at(w, 'fix_stash')).toBeUndefined();
    net(b, { t: 'putdown', x: 1.5, z: -4.4, rot: Math.PI }); tick(w, 0.1); expect(b.p.carrying).toBeNull(); const now = at(w, 'fix_stash')!; expect(Math.hypot(now.x - 1.5, now.z + 4.4)).toBeLessThan(1); expect(w.save.stash.items.length).toBe(n);
    Object.assign(b.p.m, { x: now.x, z: now.z - 1 }); net(b, { t: 'interact', target: { kind: 'prop', id: now.id } }); expect(b.p.open).toBe('c:stash');
    const again = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(at(again, 'fix_stash')).toMatchObject({ x: now.x, z: now.z });
  });
  it('moves on the plan too, and will not go inside something else', () => {
    const w = new World(World.newSave('T', 9)), b = new Bot(w); net(b, { t: 'nudge', uid: 'fix_terminal', x: 3.4, z: -5, rot: -Math.PI / 2 }); const t = at(w, 'fix_terminal')!; expect(Math.hypot(t.x - 3.4, t.z + 5)).toBeLessThan(1);
    const s = at(w, 'fix_stash')!; net(b, { t: 'nudge', uid: 'fix_terminal', x: s.x, z: s.z, rot: 0 }); const q = at(w, 'fix_terminal')!; expect(Math.abs(q.x - s.x) > (propDef('fix_stash').w + propDef('fix_terminal').w) / 2 - 0.1 || Math.abs(q.z - s.z) > 0.6).toBe(true);
  });
  it('is still there if whoever had it leaves', () => {
    const w = new World(World.newSave('T', 9)), a = new Bot(w), b = new Bot(w, 'two', 'Two'), was = { ...at(w, 'fix_stash')! }; void a; Object.assign(b.p.m, { x: was.x, z: was.z + 1 }); net(b, { t: 'interact', target: { kind: 'prop', id: was.id }, alt: true }); tick(w, 4); expect(at(w, 'fix_stash')).toBeUndefined();
    w.leave('two'); tick(w, 0.1); expect(at(w, 'fix_stash')).toBeDefined();
  });
});
