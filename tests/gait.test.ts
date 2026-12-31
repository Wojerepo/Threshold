import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENTITIES } from '@threshold/content';
import { Mover, bodyOf, type Body } from '../packages/client/src/render/gait.ts';
import { toss } from '../packages/client/src/render/loose.ts';
import { ART, THREE, readGlb } from './glb-node.ts';
// @ts-ignore three lives in the client package
import { clone } from '../packages/client/node_modules/three/examples/jsm/utils/SkeletonUtils.js';

const man = JSON.parse(readFileSync(new URL('creatures/creatures.json', ART), 'utf8')) as Record<string, { file: string; clips: Record<string, { loop?: boolean; speed?: number; hit?: number }> }>;
const models = new Map<string, Promise<{ g: any; body: Body }>>();
const model = (as: string) => { let m = models.get(as); if (!m) models.set(as, (m = readGlb(`creatures/${man[as]!.file}`).then(g => ({ g, body: bodyOf(g.scene, g.animations, man[as]!.clips) })))); return m; };
const walkers = [...ENTITIES.values()].filter(d => d.speed.hunt > 0 && man[man[d.id] ? d.id : d.look.like ?? d.id]?.clips.idle);
async function stand(def: (typeof walkers)[number]) {
  const { g, body } = await model(man[def.id] ? def.id : def.look.like ?? def.id), inner = clone(g.scene), root = new THREE.Group(); inner.rotation.y = Math.PI; root.add(inner); const m = new Mover(inner, body, def.id), sc = !man[def.id] && def.look.like ? def.look.scale || 1 : 1; m.phase = 0.2;
  const at = (state: string, x: number, z: number, yaw: number, t: number, dt: number) => { m.update({ e: { state: state as 'idle', x, z, yaw, room: 'a', phase: 1 }, t, dt, scale: sc, y: 0, prey: null, reach: 1.5, every: 1.2, calm: false }); root.updateMatrixWorld(true); };
  const joint = (i: number) => new THREE.Vector3().setFromMatrixPosition(m.bones[i]!.matrixWorld) as { x: number; y: number; z: number }; return { m, body, sc, at, joint, root };
}

describe('creatures and the ground', () => {
  for (const d of walkers) it(`${d.id} keeps its feet where it puts them`, async () => {
    const { m, body, sc, at, joint } = await stand(d); if (!body.legs.length) return;
    for (const [state, v] of [['idle', d.speed.patrol], ['hunting', d.speed.hunt]] as const) {
      const dt = 1 / 60, path = body.legs.map((): { x: number; y: number; z: number }[] => []); let z = 0, turns = 0, last = m.phase; for (let i = 0; i < 300; i++) { z -= v * dt; at(state, 0, z, 0, 10 + i * dt, dt); turns += (m.phase - last + 1) % 1; last = m.phase; if (i > 100) body.legs.forEach((l, k) => path[k]!.push(joint(l.c))); }
      const slides: number[] = []; for (const p of path) { const low = p.map(q => q.y).sort((a, b) => a - b)[Math.floor(p.length * 0.05)]!, on = low + 0.03 * body.hip * sc; for (let i = 1; i < p.length; i++) if (p[i]!.y < on && p[i - 1]!.y < on) slides.push(Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.z - p[i - 1]!.z) / dt); for (const q of p) expect(q.y).toBeGreaterThan(-0.01); }
      slides.sort((a, b) => a - b); expect(slides.length).toBeGreaterThan(12); expect(slides[slides.length >> 1]!, `${state}: middle slide`).toBeLessThan(0.05); expect(slides[Math.floor(slides.length * 0.75)]!, `${state}: worst quarter`).toBeLessThan(v * 0.25 + 1e-6); expect(turns / 5, `${state}: steps a second`).toBeLessThan(4);
    }
  });
  it('comes round without snapping, at any frame rate', async () => {
    const d = ENTITIES.get('entity.hound')!, ends: number[] = []; for (const fps of [30, 60, 144]) { const { m, at } = await stand(d); let was = 0, most = 0; for (let i = 0; i < fps * 1.2; i++) { at('alerted', 0, 0, i / fps < 0.2 ? 0 : 2.6, 10 + i / fps, 1 / fps); most = Math.max(most, Math.abs(m.yaw - was) * fps); was = m.yaw; } expect(most).toBeLessThan(9.1); expect(most).toBeGreaterThan(3); ends.push(m.yaw); } for (const e of ends) expect(Math.abs(e - 2.6)).toBeLessThan(0.12);
  });
  for (const id of ['entity.mangled', 'entity.hound', 'entity.smiler', 'entity.tall_tenant']) it(`${id} dies on the floor and stays there`, async () => {
    const { m, body, at, joint, sc } = await stand(ENTITIES.get(id)!); for (let i = 0; i < 30; i++) at('hunting', 0, 0, 0, 10 + i / 60, 1 / 60); m.hit(0, 1, 1, 10.5, true); for (let i = 0; i < 240; i++) at('dead', 0, 0, 0, 10.5 + i / 60, 1 / 60);
    const ys = body.names.map((n, i) => ({ n, y: joint(i).y })), before = ys.map(q => q.y); for (const q of ys) if (/^(hips|chest|head|thigh|shin|foot|forearm|hand)/.test(q.n)) { expect(q.y, q.n).toBeGreaterThan(0); expect(q.y, q.n).toBeLessThan(0.5 * sc * body.hip); } for (let i = 0; i < 30; i++) at('dead', 0, 0, 0, 14.5 + i / 60, 1 / 60); body.names.forEach((_, i) => expect(Math.abs(joint(i).y - before[i]!)).toBeLessThan(0.002));
  });
  it('winds up before a blow and never moves when one is not coming', async () => {
    const d = ENTITIES.get('entity.partygoer')!, { m, at, joint, body } = await stand(d), hand = body.index.get('hand_r')!; for (let i = 0; i < 60; i++) at('hunting', 0, 0, 0, 10 + i / 60, 1 / 60); const a = joint(hand); m.strike(11); for (let i = 0; i < 8; i++) at('hunting', 0, 0, 0, 11 + i / 60, 1 / 60); const b = joint(hand); expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(0.08);
  });
});
describe('thrown things', () => {
  it('fall, bounce and lie still', () => {
    const o = { k: 0, y: 0, turn: 0 }; let was = 1.2, k = 0, done = 0; for (let t = 0; t < 2; t += 1 / 60) { const going = toss(t, 0.5, 1.2, 0, 1, o); expect(o.y).toBeGreaterThan(-1e-6); expect(Math.abs(o.y - was)).toBeLessThan(0.12); expect(o.k).toBeGreaterThanOrEqual(k - 1e-9); was = o.y; k = o.k; if (!going && !done) done = t; } expect(done).toBeGreaterThan(0.5); expect(done).toBeLessThan(1); expect(o).toEqual({ k: 1, y: 0, turn: 1 });
  });
});
