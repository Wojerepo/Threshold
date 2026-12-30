import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYS, EMOTES, type Command } from '@threshold/shared';
import { World } from '@threshold/sim';
import { parseCommand } from '../packages/server/src/guard.ts';
import { emotePose } from '../packages/client/src/render/emotes.ts';
import { freeReach } from '../packages/client/src/render/outside.ts';
import { Bot } from './bot.ts';

const wire = (c: unknown) => parseCommand(JSON.parse(JSON.stringify(c)));
const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); };
const set = () => { const w = new World(World.newSave('T', 9)), a = new Bot(w), b = new Bot(w, 'two', 'Two'); const emote = (id: string | null) => { const c = wire({ t: 'emote', id }); expect(c).not.toBeNull(); a.cmd(c!); }; return { w, a, b, emote, seen: () => w.snapshot('two').players.find(p => p.id === a.p.id)?.emote }; };
const step = (b: Bot, o: object) => { b.cmd({ t: 'input', i: [{ seq: ++b.seq, dt: 0.05, mx: 0, mz: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, room: b.p.m.room, ...o }] } as Command); b.w.tick(0.05); };

describe('emotes', () => {
  it('reach everyone else, and only real ones get past the door', () => {
    const { emote, seen, w, a } = set(); for (const e of EMOTES) { emote(e.id); expect(seen()).toMatchObject({ id: e.id, at: w.time, yaw: a.p.m.yaw }); expect(w.snapshot(a.p.id).self.emote?.id).toBe(e.id); }
    emote(null); expect(seen()).toBeUndefined(); for (const id of ['nope', '', 7, undefined, {}, '__proto__', 'x'.repeat(200)]) expect(wire({ t: 'emote', id })).toBeNull();
  });
  it('end by themselves when they are gestures, and go on when they are dances', () => {
    const { emote, seen, w } = set(); for (const e of EMOTES) { emote(e.id); run(w, 1); expect(seen()?.id, e.id).toBe(e.id); run(w, 8); expect(seen()?.id, e.id).toBe(e.dur ? undefined : e.id); }
  });
  it('stop when you walk, unless only the arms are busy; nothing survives a jump', () => {
    const { emote, seen, a } = set(); a.seq = a.p.ack; for (const e of EMOTES) { emote(e.id); step(a, {}); expect(seen()?.id).toBe(e.id); step(a, { mz: 1 }); expect(seen()?.id, e.id).toBe(e.walk ? e.id : undefined); }
    emote('wave'); step(a, { jump: true }); expect(seen()).toBeUndefined(); for (let i = 0; i < 30; i++) step(a, {}); emote('sidestep'); step(a, { yaw: 2 }); expect(seen()).toMatchObject({ id: 'sidestep' }); // looking around is fine
  });
  it('stop when hurt, down, hiding, busy, hauling or acting', () => {
    const { emote, seen, a, w } = set(); emote('bounce'); w.hurt(a.p, 5); expect(seen()).toBeUndefined(); emote('bounce'); a.cmd({ t: 'attack' }); expect(seen()).toBeUndefined();
    emote('bounce'); w.act(a.p, 'Eating', 2, () => {}); run(w, 0.1); expect(seen()).toBeUndefined(); emote('wave'); expect(seen()).toBeUndefined(); w.endAction(a.p);
    a.p.hiding = 'x'; emote('sit'); expect(a.p.emote).toBeNull(); a.p.hiding = null;
    a.p.carrying = { itemId: 'furniture.couch.threeseat', condition: 1 }; emote('robot'); expect(a.p.emote).toBeNull(); a.p.carrying = null; emote('robot'); w.hurt(a.p, 500); expect(a.p.state).toBe('downed'); expect(a.p.emote).toBeNull(); emote('robot'); expect(a.p.emote).toBeNull();
  });
  it('clapping and laughing are heard, the rest are not', () => {
    const { emote, a, w } = set(); w.power.stored = 100; w.selected = 'floor.level_4'; a.cmd({ t: 'open' }); Object.assign(a.p.m, { room: w.run!.start, x: 0, z: 0 }); a.p.inRun = true; const heard: number[] = [], was = w.noise.bind(w); w.noise = (p, r) => { heard.push(r); was(p, r); };
    for (const e of EMOTES) { heard.length = 0; w.run!.entities.length = 0; w.run!.nextSpawn = 1e9; emote(e.id); run(w, 1.8); expect(heard.length > 0, e.id).toBe(e.id === 'clap' || e.id === 'laugh'); expect(Math.max(0, ...heard)).toBeLessThan(8); emote(null); }
  });
  it('have a pose for every moment, and a key nobody else uses', () => {
    for (const e of EMOTES) for (let t = 0; t < 9; t += 0.07) { const p = emotePose(e.id, t, { pitch: 0.2, busy: t > 4 }); expect(!!p.r || !!p.l, e.id).toBe(true); expect(JSON.stringify(p), `${e.id} ${t}`).not.toMatch(/null/); for (const a of [p.r, p.l]) if (a) expect(Math.hypot(...a.f), `${e.id} ${t}`).toBeGreaterThan(0.2); }
    expect(Object.entries(DEFAULT_KEYS).filter(([, c]) => c === DEFAULT_KEYS['emotes'])).toHaveLength(1);
  });
  it('never put the camera through a wall, a ceiling or a cupboard', () => {
    const room = { w: 6, d: 4, h: 2.6, features: {} } as never, box = { x: 0, z: 1.2, hw: 0.5, hd: 0.2, rot: 0, h: 2, y: 0 }, a = { x: 0, y: 1.1, z: 0 }; let near = 9;
    for (let i = 0; i < 400; i++) { const y = Math.sin(i * 0.7) * 0.7, n = Math.hypot(1, y), d = { x: Math.sin(i) / n, y: y / n, z: Math.cos(i) / n }, k = freeReach(room, [box], a, d, 3), p = { x: a.x + d.x * k, y: a.y + d.y * k, z: a.z + d.z * k }; near = Math.min(near, k); expect(Math.abs(p.x) < 2.86 && Math.abs(p.z) < 1.86 && p.y > 0.1 && p.y < 2.46, `${i}`).toBe(true); expect(Math.abs(p.x) < 0.6 && Math.abs(p.z - 1.2) < 0.3 && p.y < 2).toBe(false); }
    expect(near).toBeGreaterThan(0.5); expect(freeReach(room, [], a, { x: 1, y: 0, z: 0 }, 2)).toBeGreaterThan(1.8);
  });
});
