import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { stepMovement, type MoveEnv, type MoveState, type Obb, type RoomInst } from '@threshold/shared';

const room = (over: Partial<RoomInst> = {}) => ({ id: 'a', rev: 1, w: 20, d: 20, h: 4, doors: [], walls: [], props: [], lights: [], features: {}, ...over }) as unknown as RoomInst;
const box = (x: number, z: number, hw: number, hd: number, h: number): Obb => ({ x, z, hw, hd, rot: 0, h, y: 0 });
const go = (r: RoomInst, extra: Obb[], at: Partial<MoveState>, o: Partial<MoveEnv> = {}) => {
  const env: MoveEnv = { rooms: { get: () => r }, speed: 1, canSprint: true, canJump: true, extra: () => extra, ...o }, s: MoveState = { room: 'a', x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, crouch: false, sprinting: false, ...at }; let seq = 0, top = 0, landed = 0;
  const run = (secs: number, mz: number, jump = false, dt = 1 / 60, sprint = false) => { for (let t = 0; t < secs - 1e-6; t += dt) { const q = stepMovement(s, { seq: ++seq, dt, mx: 0, mz, yaw: 0, pitch: 0, sprint, crouch: false, jump: jump && t === 0 }, env); top = Math.max(top, s.y!); landed ||= q.landed; } return { s, top, landed }; };
  return { s, run };
};
describe('jumping', () => {
  it('goes up about ninety centimetres and comes down again', () => { const r = go(room(), [], {}).run(1, 0, true); expect(r.top).toBeGreaterThan(0.8); expect(r.top).toBeLessThan(1); expect(r.s.y).toBe(0); expect(r.landed).toBeGreaterThan(4); });
  it('is the same at any frame rate, near enough', () => { const a = go(room(), [], {}).run(0.4, 1, true, 1 / 144), b = go(room(), [], {}).run(0.4, 1, true, 1 / 20); expect(Math.abs(a.s.y! - b.s.y!)).toBeLessThan(0.12); });
  it('needs a run at it: walking into a table stops you, jumping puts you on top, walking off drops you', () => {
    const table = [box(0, -3, 1, 1, 0.75)], w = go(room(), table, {}); w.run(2, 1); expect(w.s.z).toBeGreaterThan(-1.8); expect(w.s.y).toBe(0);
    const j = go(room(), table, { z: -0.9 }); j.run(0.75, 1, true); expect(j.s.y).toBeCloseTo(0.75, 2); expect(j.s.z).toBeLessThan(-1.9); const off = j.run(2, 1); expect(off.s.y).toBe(0); expect(off.s.z).toBeLessThan(-4);
  });
  it('clears a low wall but not a tall one', () => { const over = go(room(), [box(0, -2, 5, 0.2, 0.8)], {}); over.run(0.2, 1, false, 1 / 60, true); over.run(1.2, 1, true, 1 / 60, true); expect(over.s.z).toBeLessThan(-2.5); const tall = go(room(), [box(0, -2, 5, 0.2, 1.9)], {}); for (let i = 0; i < 4; i++) tall.run(1, 1, true, 1 / 60, true); expect(tall.s.z).toBeGreaterThan(-1.6); });
  it('never lets anyone climb what they could hide behind', () => { const steps = [box(0, -2, 1, 1, 0.8), box(0, -4, 1, 1, 1.45), box(0, -6, 1, 1, 2)], c = go(room(), steps, {}); for (let i = 0; i < 8; i++) c.run(1, 0.5, true); expect(c.s.y).toBeLessThan(1.5 + 0.01); expect(c.s.z).toBeGreaterThan(-5); });
  it('stops at a low ceiling, and does nothing with full hands', () => { const low = go(room({ h: 2.2 }), [], {}).run(1, 0, true); expect(low.top).toBeLessThan(0.5); expect(low.s.y).toBe(0); expect(go(room(), [], {}, { canJump: false }).run(1, 0, true).top).toBe(0); });
  it('costs breath, makes noise, and is refused when carrying furniture', () => {
    const w = new World(World.newSave('x')); w.join('local', 'key-key-key', 'P', true); const p = w.players.get('local')!, hop = (n: number) => { w.command('local', { t: 'input', i: [{ seq: n, dt: 0.05, mx: 0, mz: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, jump: true }] }); w.tick(0.05); };
    hop(1); expect(p.m.y).toBeGreaterThan(0.1); expect(p.stamina).toBeLessThan(96); for (let i = 2; i < 40; i++) { w.command('local', { t: 'input', i: [{ seq: i, dt: 0.05, mx: 0, mz: 0, yaw: 0, pitch: 0, sprint: false, crouch: false }] }); w.tick(0.05); } expect(p.m.y).toBe(0);
    p.carrying = { itemId: 'furniture.lamp.desk', condition: 1 } as never; hop(41); expect(p.m.y).toBe(0);
  });
});
