import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import type { GameEvent } from '@threshold/shared';
import { Bot } from './bot.ts';
import { spawn } from '../packages/sim/src/ai.ts';

const field = (weapon: string) => {
  const w = new World(World.newSave('T', 9)), b = new Bot(w); w.power.stored = 100; w.selected = 'floor.level_4'; b.cmd({ t: 'open' }); const run = w.run!, r = [...run.rooms.values()].find(r => r.depth > 1)!; Object.assign(r, { w: 20, d: 20, props: [], walls: [], doors: [], rev: r.rev + 1 }); run.nextSpawn = run.nextShift = 1e9; run.entities.length = 0;
  b.p.inRun = true; Object.assign(b.p.m, { room: r.id, x: 0, z: 0, yaw: 0 }); const it = w.make(weapon); b.p.g.hands = it; const events: GameEvent[] = [];
  const swing = () => { b.p.cooldown = 0; b.p.stamina = 100; b.p.events.length = 0; b.cmd({ t: 'attack' }); events.length = 0; events.push(...b.p.events); return events.filter((e): e is Extract<GameEvent, { e: 'blow' }> => e.e === 'blow'); }; return { w, b, run, r, it, swing };
};
describe('hitting things', () => {
  it('costs the weapon nothing when it meets only air, or a wall', () => { const { b, it: axe, swing } = field('item.weapon.fire_axe'), had = axe.dur; for (let i = 0; i < 5; i++) expect(swing()).toHaveLength(0); expect(axe.dur).toBe(had); Object.assign(b.p.m, { z: -9.4 }); expect(swing()[0]).toMatchObject({ kind: 'wall', mine: true }); expect(axe.dur).toBe(had); });
  it('tells you when a blow lands, knocks the thing back, wears the weapon, and says when it dies', () => {
    const { w, run, r, it: axe, swing } = field('item.weapon.fire_axe'), e = spawn(w, run, 'entity.hound', r.id, { x: 0, z: -1.4 })!, had = axe.dur!, z = e.z, hp = e.hp; const first = swing(); expect(first[0]).toMatchObject({ kind: 'hit', id: e.id, mine: true }); expect(e.hp).toBeLessThan(hp); expect(axe.dur).toBe(had - 1); expect(e.z).toBeLessThan(z); expect(e.cd).toBeGreaterThanOrEqual(0.45);
    let last = first; for (let i = 0; i < 20 && e.state !== 'dead'; i++) { Object.assign(e, { x: 0, z: -1.4 }); last = swing(); } expect(e.state).toBe('dead'); expect(last[0]!.kind).toBe('kill');
  });
  it('admits it when nothing can hurt the thing', () => { const { w, run, r, swing } = field('item.weapon.fire_axe'), e = spawn(w, run, 'entity.observer', r.id, { x: 0, z: -1.4 })!; if (e.def.hp >= 9000) expect(swing()[0]).toMatchObject({ kind: 'stop' }); else expect(swing()[0]!.kind).toBe('hit'); });
});
describe('sorting', () => {
  it('keeps the hotbar pointing at things when stacks are merged', () => { const w = new World(World.newSave('T', 3)), b = new Bot(w), g = b.p.g; g.pockets.items.length = 0; for (const x of [0, 2]) g.pockets.items.push({ ...w.make('item.medical.bandage'), x }); const second = g.pockets.items[1]!.uid; g.hotbar = [null, second, null, null, null, null]; w.touchInv(b.p); b.cmd({ t: 'sort', ref: 'pockets' }); expect(g.pockets.items).toHaveLength(1); expect(g.hotbar[1]).toBe(g.pockets.items[0]!.uid); });
  it('leaves an open cache and the items in it the same objects', () => { const w = new World(World.newSave('T', 3)), list = w.save.stash.items, one = list[0]!; expect(w.sort(w.save.stash)).toBe(true); expect(w.save.stash.items).toBe(list); expect(list).toContain(one); });
  it('saves what lies on the floor of the base', () => { const w = new World(World.newSave('T', 3)), b = new Bot(w); Object.assign(b.p.m, { room: 'hub', x: 0, z: -5 }); const it = w.make('item.weapon.fire_axe'); b.p.g.hands = it; b.cmd({ t: 'drop', uid: it.uid }); const v = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(v.groundOf('hub').map(g => g.item.uid)).toContain(it.uid); });
});
