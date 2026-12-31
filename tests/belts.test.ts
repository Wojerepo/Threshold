import { describe, expect, it } from 'vitest';
import { stepMovement, type RoomInst } from '@threshold/shared';
import { World } from '@threshold/sim';
import { Bot } from './bot.ts';
const room = (rot: number): RoomInst => ({ id: 'a', rev: 1, moduleId: 'm', floorId: 'f', name: '', depth: 0, w: 12, d: 12, h: 4, doors: [], walls: [], lights: [], features: {}, seed: 1, role: 'normal', props: [{ id: 'b', kind: 'conv_belt', x: 0, y: 0, z: 0, rot }] });
const stand = (rot: number, belts: number, y = 0.5) => { const r = room(rot), s: any = { room: 'a', x: 0, z: 0, y, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, crouch: false, sprinting: false }; for (let i = 0; i < 20; i++) stepMovement(s, { seq: i, dt: 0.05, mx: 0, mz: 0, yaw: 0, pitch: 0, sprint: false, crouch: false } as never, { rooms: new Map([['a', r]]), speed: 1, canSprint: true, canJump: true, belts }); return s; };
describe('belts', () => {
  it('carry whoever stands on them, the way they point', () => { const a = stand(0, 1), b = stand(Math.PI / 2, 1); expect(a.z).toBeLessThan(-0.45); expect(Math.abs(a.x)).toBeLessThan(0.01); expect(Math.abs(b.x)).toBeGreaterThan(0.45); });
  it('go backwards when the line does, and nowhere when it stops', () => { expect(stand(0, -2).z).toBeGreaterThan(0.9); expect(stand(0, 0).z).toBeCloseTo(0, 5); });
});
describe('the breaker box', () => {
  it('has a door: open it, use it, shut it', () => {
    const w = new World(World.newSave('T', 5)), b = new Bot(w), box = w.hub.props.find(p => p.kind === 'fix_breakers')!; Object.assign(b.p.m, { x: box.x, z: box.z + 1 }); const go = (alt = false) => b.cmd({ t: 'interact', target: { kind: 'prop', id: box.id }, ...(alt ? { alt } : {}) } as never);
    go(); expect(w.save.base.boxOpen).toBe(true); expect(b.p.station).toBeNull(); go(); expect(b.p.station).toBe('breakers');
    b.cmd({ t: 'power', id: 'main', on: false }); expect(w.save.base.breakers).toContain('main'); b.cmd({ t: 'power', id: 'door', on: false }); expect(w.save.base.boxOpen).toBe(false); expect(b.p.station).toBeNull();
    b.cmd({ t: 'power', id: 'main', on: true }); expect(w.save.base.breakers).toContain('main'); // not through a shut door
    go(); go(true); expect(w.save.base.boxOpen).toBe(false); expect(World.load(JSON.parse(JSON.stringify(w.toSave())))).toBeTruthy();
  });
});
