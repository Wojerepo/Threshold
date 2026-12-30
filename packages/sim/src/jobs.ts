/** Work to be done on a level, and the things a level does to you on its own clock. Both are plain data on the floor. */
import { cachedColliders, clamp, doorPos, propDef, pushOut } from '@threshold/shared';
import type { HazardDef, JobDef, PropInst, RoomInst } from '@threshold/shared';
import { itemDef } from '@threshold/content';
import { hearNoise, spawn } from './ai.ts';
import { freeSpot } from './nav.ts';
import type { Player, Run } from './state.ts';
import type { World } from './world.ts';

export interface JobState { def: JobDef; left: string[]; total: number; done: boolean; known: boolean; prize: string | null }
export interface HazardState { def: HazardDef; on: boolean; until: number; told: Set<string> }

/** Against a wall, clear of doors and furniture; anywhere standable if there is no such place. */
function wallSpot(w: World, r: RoomInst, kind: PropInst['kind']) {
  const d = propDef(kind), rnd = () => w.rng.next(), cols = cachedColliders(r);
  if (!r.features.outdoor) for (let t = 0; t < 40; t++) {
    const side = Math.floor(rnd() * 4), ns = side < 2, len = ns ? r.w : r.d; if (len < d.w + 1.2) continue; const at = (rnd() - 0.5) * (len - d.w - 0.8), off = (ns ? r.d : r.w) / 2 - d.d / 2 - 0.06;
    const x = ns ? at : side === 2 ? -off : off, z = ns ? (side ? off : -off) : at, rot = side === 0 ? 0 : side === 1 ? Math.PI : side === 2 ? Math.PI / 2 : -Math.PI / 2;
    if (r.doors.some(q => { const p = doorPos(r, q); return Math.hypot(p.x - x, p.z - z) < 1.3 + d.w / 2; })) continue;
    const f = { x: Math.sin(rot), z: Math.cos(rot) }, s = { x: Math.cos(rot), z: -Math.sin(rot) }, clear = [-0.5, 0, 0.5].every(k => [0, d.d / 2 + 0.5].every(o => { const px = x + s.x * d.w * k + f.x * o, pz = z + s.z * d.w * k + f.z * o; return !cols.some(c => pushOut(px, pz, 0.12, c)); }));
    if (clear) return { x, z, rot };
  }
  const q = freeSpot(r, rnd); return { ...q, rot: Math.floor(rnd() * 4) * Math.PI / 2 };
}
const put = (w: World, r: RoomInst, id: string, kind: PropInst['kind'], more: Partial<PropInst>) => { r.props.push({ id, kind, y: 0, ...wallSpot(w, r, kind), ...more }); r.rev++; };

export function setup(w: World, run: Run) {
  run.jobs = []; run.hazard = null; run.hazardAt = (run.floor.events ?? []).map(h => h.first ?? w.rng.range(h.every[0], h.every[1]));
  for (const def of run.floor.jobs ?? []) {
    const all = [...run.rooms.values()].filter(r => r.id !== run.start && r.depth >= (def.minDepth ?? 1) && (r.features.water?.depth ?? 0) < 0.6), rooms: RoomInst[] = [];
    while (rooms.length < def.count && all.length) { const near = all.filter(r => r.depth <= (def.minDepth ?? 1) + 3), r = w.rng.pick(near.length ? near : all); all.splice(all.indexOf(r), 1); rooms.push(r); } if (!rooms.length) continue;
    const j: JobState = { def, left: [], total: rooms.length, done: false, known: false, prize: null };
    rooms.forEach((r, i) => { const id = `${r.id}.j-${def.id}-${i}`; j.left.push(id); put(w, r, id, def.prop, { job: def.id, step: i + 1 }); });
    if (def.prize) { const r = all.length ? w.rng.pick([...all].sort((a, b) => b.depth - a.depth).slice(0, 4)) : rooms.at(-1)!; j.prize = `${r.id}.j-${def.id}-prize`; put(w, r, j.prize, def.prize.prop, { job: def.id, locked: true, loot: 'armory' }); }
    run.jobs.push(j);
  }
}
const find = (run: Run, id: string) => { for (const r of run.rooms.values()) { const p = r.props.find(p => p.id === id); if (p) return { r, p }; } return null; };
export const prizeOf = (run: Run, id: string) => run.jobs.find(j => j.prize === id)?.def.prize;

/** Someone put their hands on a part of a job. True if it was one. */
export function work(w: World, p: Player, r: RoomInst, pr: PropInst): boolean {
  const run = w.run, j = pr.job && run?.jobs.find(j => j.def.id === pr.job); if (!run || !j) return false; const d = j.def;
  if (pr.id === j.prize) { if (j.done) return false; know(w, j); w.toast(p, `Locked, and not by a key. ${d.hint}`, 'info'); w.emit(p, { e: 'sound', key: 'reject' }); return true; }
  if (!j.left.includes(pr.id)) { w.toast(p, 'Already done.', 'info'); return true; } know(w, j);
  const has = () => (d.need ? [...w.packs(p).flatMap(c => c.items.map(i => ({ c, i })))].find(q => q.i.itemId === d.need) : null);
  if (d.need && !has() && p.g.hands?.itemId !== d.need) { w.toast(p, `It needs ${itemDef(d.need)?.name.toLowerCase() ?? 'something'}.`, 'warn'); return true; }
  w.act(p, d.verb, d.seconds, () => {
    if (!j.left.includes(pr.id) || w.run !== run) return;
    if (d.ordered && pr.step !== j.total - j.left.length + 1) {
      j.left = []; for (const q of run.rooms.values()) for (const o of q.props) if (o.job === d.id && o.id !== j.prize) { j.left.push(o.id); if (o.on) { delete o.on; q.rev++; } } j.left.sort((a, b) => find(run, a)!.p.step! - find(run, b)!.p.step!);
      w.sound('clank', r.id, pr.x, pr.z, 1); w.noise(p, 26); w.toast(p, 'Wrong one. Somewhere, the others let go.', 'bad'); return;
    }
    if (d.need) { const q = has(); if (p.g.hands?.itemId === d.need) w.useUp(p, p.g.hands); else if (q) w.useUp(p, q.i); else return; }
    j.left.splice(j.left.indexOf(pr.id), 1); pr.on = true; r.rev++; w.sound(d.sound ?? 'click', r.id, pr.x, pr.z, 1); if (d.noise) w.noise(p, d.noise);
    if (j.left.length) { for (const q of w.players.values()) if (q.inRun) w.toast(q, `${d.title}: ${j.total - j.left.length} of ${j.total}.`, 'good'); return; } finish(w, run, j, p);
  }); return true;
}
function know(w: World, j: JobState) { if (j.known) return; j.known = true; for (const q of w.players.values()) if (q.inRun) w.toast(q, j.def.hint, 'info'); }
function finish(w: World, run: Run, j: JobState, p: Player) {
  const d = j.def, crew = [...w.players.values()].filter(q => q.inRun && q.state !== 'dead'); j.done = true; w.save.stats.jobs = (w.save.stats.jobs ?? 0) + 1; for (const q of crew) w.toast(q, d.done, 'good');
  if (j.prize) { const f = find(run, j.prize); if (f) { delete f.p.locked; f.r.rev++; w.sound('unlock', f.r.id, f.p.x, f.p.z, 1); } }
  for (const k of d.then ?? []) switch (k) {
    case 'lights': run.blackoutUntil = 0; run.nextBlackout = Infinity; for (const r of run.rooms.values()) { let hit = false; if (r.features.dark && r.lights.length) { delete r.features.dark; hit = true; } for (const l of r.lights) if (l.broken) { delete l.broken; hit = true; } if (hit) r.rev++; } w.sound('power_up', p.m.room, p.m.x, p.m.z, 1); break;
    case 'dark': run.blackoutUntil = run.t + 90; for (const q of crew) w.emit(q, { e: 'sound', key: 'blackout' }); break;
    case 'calm': run.entities.length = 0; run.nextSpawn = run.t + 240; run.hazard = null; run.hazardAt = run.hazardAt.map(t => Math.max(t, run.t + 240)); break;
    case 'alarm': { w.sound('noise', p.m.room, p.m.x, p.m.z, 1); const kinds = run.floor.spawns.map(s => s.entity), near = [...(p.field?.map ?? [])].filter(([id, e]) => id !== 'hub' && e.steps >= 1 && e.steps <= 2).map(([id]) => id); if (kinds.length && !w.peace && w.save.difficulty.aggression > 0) for (let i = 0; i < 3; i++) { const e = spawn(w, run, w.rng.pick(kinds), near.length ? w.rng.pick(near) : p.m.room); if (e) { e.target = p.id; e.known = { room: p.m.room, x: p.m.x, z: p.m.z }; } } hearNoise(w, p.m.room, p.m.x, p.m.z, 60, p.id); break; }
    case 'hold': run.total += 300; if (run.phase === 'sealing') run.phase = 'open'; for (const q of crew) w.toast(q, 'The way home steadies. You have a little longer.', 'good'); break;
  }
  if (d.rp) { w.save.research.rp += d.rp; w.touchBase(); }
}

// ------------------------------------------------------------------ hazards
function exposed(w: World, run: Run, p: Player, u: HazardDef['unsafe']): boolean {
  const r = run.rooms.get(p.m.room); if (!r) return false;
  switch (u) {
    case 'moving': return p.moving > 0; case 'still': return p.moving === 0; case 'standing': return !p.m.crouch && !p.hiding; case 'light': return !p.hiding && (p.light || w.roomLit(r)); case 'dark': return !p.light && !w.roomLit(r);
    case 'outdoor': return !!r.features.outdoor && !p.hiding; case 'indoor': return !r.features.outdoor; case 'alone': return !w.near({ room: p.m.room, x: p.m.x, z: p.m.z }, 9).some(q => q !== p && q.state === 'alive') && !p.hiding && w.players.size > 1;
    case 'unhidden': return !p.hiding; default: return false;
  }
}
export function tick(w: World, run: Run, dt: number) {
  const defs = run.floor.events; if (!defs?.length || run.phase === 'sealed') { run.hazard = null; return; }
  const crew = [...w.players.values()].filter(p => p.inRun && p.state === 'alive' && run.rooms.has(p.m.room)); let h = run.hazard;
  if (!h) {
    if (!crew.length) return; const i = run.hazardAt.findIndex(t => run.t >= t); if (i < 0) return; const def = defs[i]!; run.hazardAt[i] = Infinity;
    run.hazard = h = { def, on: false, until: run.t + def.warn.seconds, told: new Set() }; for (const p of crew) { w.toast(p, def.warn.text, 'eerie'); if (def.warn.sound) w.emit(p, { e: 'sound', key: def.warn.sound }); } return;
  }
  if (run.t >= h.until) {
    if (!h.on) { h.on = true; h.until = run.t + w.rng.range(h.def.lasts[0], h.def.lasts[1]); if (h.def.sound) for (const p of crew) w.emit(p, { e: 'sound', key: h.def.sound }); }
    else { const i = defs.indexOf(h.def); run.hazardAt[i] = run.t + w.rng.range(h.def.every[0], h.def.every[1]); if (h.def.end) for (const p of crew) w.toast(p, h.def.end, 'info'); run.hazard = null; return; }
  }
  if (!h.on) return; const d = h.def; if (!d.unsafe) return;
  for (const p of crew) if (!p.god && exposed(w, run, p, d.unsafe)) {
    if (!h.told.has(p.id)) { h.told.add(p.id); if (d.caught) w.toast(p, d.caught, 'bad'); }
    if (d.hurt) w.hurt(p, d.hurt * dt, d.name, true); if (d.sanity) p.g.sanity = clamp(p.g.sanity - d.sanity * dt, 0, 100); if (d.hunt && w.rng.chance(dt * 1.2)) hearNoise(w, p.m.room, p.m.x, p.m.z, 45, p.id);
  }
}

