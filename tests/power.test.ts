import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { loadSave } from '@threshold/shared';

const base = () => {
  const w = new World(World.newSave('P', 3)); w.join('a', 'key-key-key', 'A', true); const p = w.players.get('a')!, B = w.save.base, gen = B.furniture.find(f => f.uid === 'f-gen')!, lamp = B.furniture.find(f => f.uid === 'f-lamp')!; let n = 0;
  const add = (itemId: string, x: number, z: number, outlet?: string) => { const f = { uid: `t${n++}`, itemId, x, z, rot: 0, condition: 1, on: true, cable: outlet ? { itemId: 'item.cable.short', outlet, length: 4, damaged: false } : null } as (typeof B.furniture)[number]; B.furniture.push(f); w.touchBase(); return f; };
  const run = (secs: number) => { for (let t = 0; t < secs; t += 0.25) w.tick(0.25); }, flip = (id: string, on: boolean) => { p.station = 'breakers'; w.command('a', { t: 'power', id, on }); };
  return { w, p, B, gen, lamp, add, run, flip, on: (uid: string) => w.powered.get(uid)?.powered };
};
describe('base power', () => {
  it('idles the generator on a full bank, so a tank outlasts a run', () => {
    const { w, gen, run } = base(); gen.fuel = 20; w.power.stored = 20; run(60); expect(w.power.burn).toBeCloseTo(0.35, 1); expect(20 - gen.fuel!).toBeCloseTo(0.35, 1);
    run(900); expect(w.power.stored).toBeGreaterThan(97); const at = gen.fuel!; run(600); expect(at - gen.fuel!).toBeLessThan(3); expect(gen.fuel).toBeGreaterThan(5); expect(w.power.state).toBe('ok');
  });
  it('cuts a circuit at its breaker, and everything at the main', () => {
    const { w, run, flip, on, lamp } = base(); run(2); expect(on('f-lamp')).toBe(true); const all = w.power.draw; flip('outlet-1', false); expect(on('f-lamp')).toBe(false); expect(w.power.draw).toBeCloseTo(all - 1); flip('outlet-1', true); expect(on('f-lamp')).toBe(true);
    flip('main', false); expect(w.power.draw).toBeLessThan(0.3); expect(w.power.generation).toBe(0); expect(on('f-lamp')).toBe(false); flip('main', true); flip('f-lamp', false); expect(lamp.on).toBe(false); flip('nonsense', false); expect(w.save.base.breakers).toEqual([]);
  });
  it('only works from the box itself, and is remembered by the save', () => {
    const { w, p, flip } = base(); p.station = null; w.command('a', { t: 'power', id: 'main', on: false }); expect(w.save.base.breakers ?? []).toEqual([]); flip('outlet-1', false);
    const again = World.load(JSON.parse(JSON.stringify(w.toSave()))); expect(again.save.base.breakers).toEqual(['outlet-1']); const old = JSON.parse(JSON.stringify(w.toSave())); delete old.base.breakers; expect(() => World.load(old)).not.toThrow(); void loadSave;
  });
  it('a switch flips every lamp in reach, a sensor only lights them for somebody', () => {
    const { w, p, add, run, on, lamp } = base(), s = add('furniture.switch.wall', 3, -5); Object.assign(p.m, { room: 'hub', x: 3, z: -4 }); w.command('a', { t: 'interact', target: { kind: 'furniture', id: s.uid } }); expect(lamp.on).toBe(false); w.command('a', { t: 'interact', target: { kind: 'furniture', id: s.uid } }); expect(lamp.on).toBe(true);
    add('furniture.sensor.motion', 3.5, -4.5); run(2); expect(on('f-lamp')).toBe(true); const lit = w.power.draw; w.power.stored = 100; w.command('a', { t: 'open' }); p.m.room = w.run!.start; run(10); expect(on('f-lamp')).toBe(false); expect(w.power.draw).toBeLessThan(lit); p.m.room = 'hub'; run(2); expect(on('f-lamp')).toBe(true);
  });
  it('the relay rests a generator between full and a third', () => {
    const { w, gen, add, run } = base(); add('furniture.relay.starter', 0, -5); gen.fuel = 20; w.power.stored = 99; run(3); expect(w.power.held).toBe(true); const f = gen.fuel; run(600); expect(gen.fuel).toBe(f); expect(w.power.state).toBe('ok'); w.power.stored = 30; run(2); expect(w.power.held).toBe(false); expect(w.power.generation).toBeGreaterThan(5);
  });
  it('the shedder drops comforts and keeps the cold', () => {
    const { w, gen, add, run, on } = base(); add('furniture.relay.shedder', 0, -5); const tv = add('furniture.tv.crt', 3, -3, 'outlet-1'), fridge = add('furniture.fridge.basic', 4, -3, 'outlet-1'); gen.on = false; w.power.stored = 60; run(2); expect(on(tv.uid)).toBe(true); w.power.stored = 20; run(3); expect(on(tv.uid)).toBe(false); expect(on(fridge.uid)).toBe(true); w.power.stored = 70; run(3); expect(on(tv.uid)).toBe(true);
  });
  it('pedalling makes a little power and costs you', () => { const { w, p, gen, add, run } = base(), g = add('furniture.generator.pedal', 1, -2); gen.on = false; w.power.stored = 10; Object.assign(p.m, { x: 1, z: -1 }); w.command('a', { t: 'interact', target: { kind: 'furniture', id: g.uid } }); run(9.6); expect(w.power.stored).toBeGreaterThan(17); expect(p.stamina).toBeLessThan(80); });
});
