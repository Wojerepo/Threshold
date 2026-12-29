import { describe, expect, it } from 'vitest';
import { World } from '@threshold/sim';
import { ENTITIES, FLOORS } from '@threshold/content';
import { propDef, pushOut, roomColliders, type RoomInst } from '@threshold/shared';
import { damageEntity, spawn, stun, tickEntities } from '../packages/sim/src/ai.ts';

/** A long bare room with one creature in it, straight ahead. */
const scene = (def: string, d: number, o: { light?: boolean; room?: Partial<RoomInst> } = {}) => {
  const w = new World(World.newSave('C', 4)); w.join('a', 'key-key-key', 'A', true); const p = w.players.get('a')!; w.save.difficulty.aggression = 0; w.power.stored = 100; w.selected = 'floor.level_4'; w.command('a', { t: 'open' }); const run = w.run!, r = [...run.rooms.values()][1]!;
  Object.assign(r, { w: 30, d: 60, props: [], walls: [], doors: [], rev: r.rev + 1, lights: [{ x: 0, z: 0 }], features: {}, ...o.room }); run.entities.length = 0; p.inRun = true; Object.assign(p.m, { room: r.id, x: 0, z: 20, yaw: 0, pitch: 0 }); p.light = o.light ?? true;
  const cam = w.make('item.tool.camera'); p.g.hands = cam; const e = spawn(w, run, def, r.id, { x: 0, z: 20 - d })!; w.command('a', { t: 'camera', raised: true }); const frame = () => { p.fieldAt = -9; e.x = 0; e.z = 20 - d; e.stun = 9; w.tick(0.05); return p.frame; }; return { w, p, run, r, e, cam, frame };
};
describe('the camera', () => {
  it('documents fully from most of a room away', () => { for (const [def, d] of [['entity.clump', 9], ['entity.hound', 12], ['entity.faceling', 14]] as const) { const f = scene(def, d).frame()!; expect(f, def).toBeTruthy(); expect(f.q, `${def} at ${d} m`).toBeGreaterThanOrEqual(ENTITIES.get(def)!.doc.minQuality); } });
  it('still wants something from you: far, off to the side, and what is wrong', () => {
    const far = scene('entity.hound', 25).frame()!; expect(far.q).toBeLessThan(0.45); expect(far.why).toBe('far'); const s = scene('entity.hound', 6); s.p.m.yaw = 0.42; const off = s.frame()!; expect(off.why).toBe('off'); expect(off.q).toBeLessThan(0.7);
    const z = scene('entity.hound', 25); z.w.command('a', { t: 'zoom', v: 3 }); expect(z.frame()!.q).toBeGreaterThan(far.q * 2); z.w.command('a', { t: 'camera', raised: false }); z.w.command('a', { t: 'camera', raised: true }); expect(z.p.zoom).toBe(1);
  });
  it('takes remains as a partial record, however good the picture', () => {
    const s = scene('entity.hound', 4); damageEntity(s.w, s.run, s.e, 9999, null); expect(s.e.state).toBe('dead'); s.p.fieldAt = -9; s.e.x = 0; s.e.z = 16; s.w.tick(0.05); expect(s.p.frame).toMatchObject({ dead: true }); expect(s.p.frame!.q).toBeGreaterThan(0.3); expect(s.p.frame!.q).toBeLessThan(ENTITIES.get('entity.hound')!.doc.minQuality);
    s.p.cooldown = 0; s.w.command('a', { t: 'capture', on: true }); expect(s.cam.shots).toHaveLength(1); s.w.endRun('x'); Object.assign(s.p.m, { room: 'hub', x: 0, z: 0 }); s.p.state = 'alive'; s.p.g.hands = s.cam; s.p.station = 'archive'; s.w.command('a', { t: 'develop' }); for (let i = 0; i < 120; i++) s.w.tick(0.05); expect(s.w.save.research.archive['archive.entity.hound']?.level).toBe(1);
  });
});
describe('nothing ends up in the walls', () => {
  const FREE = new Set(['duller', 'window', 'false_puddle', 'the_thing', 'observer', 'deathmoth_male', 'deathmoth_female', 'mortisdoptera']);
  const inside = (r: RoomInst, x: number, z: number, m = 0.1) => Math.abs(x) > r.w / 2 - m || Math.abs(z) > r.d / 2 - m || roomColliders(r).some(c => pushOut(x, z, 0.05, c));
  it('for any creature a level can spawn, before, during and after being knocked about', () => {
    const bad: string[] = []; let n = 0;
    for (const f of FLOORS.values()) {
      const w = new World(World.newSave('W', f.number + 1)); w.join('a', 'key-key-key', 'A', true); const p = w.players.get('a')!; w.save.research.unlocked.push(f.id); w.power.stored = 100; w.selected = f.id; w.command('a', { t: 'open' }); const run = w.run!; run.entities.length = 0; p.inRun = true; p.m.room = run.start;
      for (const id of new Set(f.spawns.map(s => s.entity))) { const def = ENTITIES.get(id)!; if (FREE.has(def.behavior)) continue; for (const r of [...run.rooms.values()].slice(1, 9)) { const e = spawn(w, run, id, r.id, r.features.vents?.length && def.behavior === 'clump' ? r.features.vents[0] : undefined)!; n++; if (inside(r, e.x, e.z)) bad.push(`${r.moduleId} ${id} at birth`); } }
      for (let i = 0; i < 200; i++) { if (i % 50 === 25) for (const e of run.entities) stun(w, e, 0.3, { x: w.rng.range(-9, 9), z: w.rng.range(-9, 9) }); tickEntities(w, run, 0.1); for (const e of run.entities) if (e.state !== 'dead' && !FREE.has(e.def.behavior)) { const r = run.rooms.get(e.room)!; if (!r.doors.some(d => Math.hypot((d.wall === 'n' || d.wall === 's' ? d.at : d.wall === 'e' ? r.w / 2 : -r.w / 2) - e.x, (d.wall === 'n' ? -r.d / 2 : d.wall === 's' ? r.d / 2 : d.at) - e.z) < 1.6) && inside(r, e.x, e.z, 0.05)) bad.push(`${r.moduleId} ${e.def.id} in ${roomColliders(r).filter(c => pushOut(e.x, e.z, 0.05, c)).length ? 'furniture' : 'wall'}`); } }
    }
    expect(n).toBeGreaterThan(300); expect([...new Set(bad)]).toEqual([]);
  }, 60_000);
  it('including what they drop', () => { const w = new World(World.newSave('D', 2)); w.join('a', 'key-key-key', 'A', true); w.power.stored = 100; w.command('a', { t: 'open' }); const r = [...w.run!.rooms.values()][1]!; w.dropNew(w.run!, 'item.component.cloth', 1, r.id, r.w / 2 + 1, -r.d / 2 - 1); const g = w.run!.ground.at(-1)!; expect(Math.abs(g.x)).toBeLessThanOrEqual(r.w / 2 - 0.1); expect(Math.abs(g.z)).toBeLessThanOrEqual(r.d / 2 - 0.1); void propDef; });
});
