/** Finding the way home: what the door's signal reaches, the things players leave behind them, and the rope. */
import { DOOR_W, dist, doorPassable, doorPos, yawTo, type ItemStack, type Snapshot } from '@threshold/shared';
import { solvable, wayBack } from './worldgen.ts';
import type { Patch, Player, Run } from './state.ts';
import type { World } from './world.ts';

/** Rooms the door itself, an extender and an anchor beacon each cover. */
export const REACH = { door: 3, extender: 4, beacon: 6 } as const;
export const ROPE_M = 60;
const MAX_MARKS = 140;

/** Distance in rooms to the nearest transmitter that is itself in touch with the door. Rooms out of reach are missing. */
export function coverage(run: Run): Map<string, number> {
  if (run.cover) return run.cover;
  const out = new Map<string, number>(), spread = (room: string, reach: number) => { for (const [id, e] of wayBack(run.rooms, room)) if (e.steps <= reach && e.steps < (out.get(id) ?? 99)) out.set(id, e.steps); };
  spread(run.start, REACH.door); const waiting = run.patches.filter(p => p.kind === 'extender' || p.kind === 'beacon'); for (const p of waiting) p.on = false;
  for (let again = true; again;) { again = false; for (const p of waiting) if (!p.on && out.has(p.room)) { p.on = true; again = true; spread(p.room, REACH[p.kind as 'extender']); } }
  return (run.cover = out);
}
const put = (w: World, run: Run, p: Player, kind: Patch['kind'], x: Partial<Patch> = {}): Patch => { const q: Patch = { id: w.uid(), kind, room: p.m.room, x: p.m.x, z: p.m.z, r: 1, until: Infinity, owner: p.id, ...x }; run.patches.push(q); return q; };

/** Place or start using a trail item. Returns how much of it was used up, or null when nothing happened. */
export function lay(w: World, p: Player, it: ItemStack, what: string): number | null {
  const run = w.run; if (!run || !run.rooms.has(p.m.room)) { w.toast(p, 'Save it for the other side of the door.', 'warn'); return null; }
  const ahead = { x: p.m.x - Math.sin(p.m.yaw) * 0.45, z: p.m.z - Math.cos(p.m.yaw) * 0.45 };
  if (what === 'glow' || what === 'chalk') {
    const mine = run.patches.filter(q => q.kind === 'glow' || q.kind === 'arrow'); if (mine.length >= MAX_MARKS) run.patches.splice(run.patches.indexOf(mine[0]!), 1);
    if (what === 'glow') { put(w, run, p, 'glow', { ...ahead, hue: p.hue, yaw: w.rng.range(0, 6.28) }); w.sound('glass', p.m.room, p.m.x, p.m.z, 0.25); } else { put(w, run, p, 'arrow', { ...ahead, yaw: p.m.yaw, hue: p.hue }); w.sound('page', p.m.room, p.m.x, p.m.z, 0.5); }
    return 1;
  }
  if (what === 'extender') {
    if (run.patches.some(q => (q.kind === 'extender' || q.kind === 'beacon') && q.room === p.m.room)) { w.toast(p, 'This room already has one.', 'warn'); return null; }
    const q = put(w, run, p, 'extender', ahead); run.cover = null; coverage(run); w.sound('beacon', p.m.room, p.m.x, p.m.z); w.toast(p, q.on ? 'Linked. The signal carries on from here.' : 'No signal reaches this room. It will wait for one.', q.on ? 'good' : 'warn'); return 1;
  }
  if (what === 'rope') {
    if (p.rope) { tie(w, p, it); return 0; }
    it.dur ??= ROPE_M; const chain = w.uid(); put(w, run, p, 'rope', { chain, seq: 0, pts: [p.m.x, p.m.z], hue: p.hue }); p.rope = { chain, seq: 0, uid: it.uid, x: p.m.x, z: p.m.z }; w.toast(p, `The rope pays out behind you. ${Math.round(it.dur)} metres.`, 'info'); return 0;
  }
  return null;
}
export function tie(w: World, p: Player, it?: ItemStack) { if (!p.rope) return; p.rope = null; w.toast(p, it?.dur && it.dur > 1 ? `Tied off. ${Math.round(it.dur)} metres left on the coil.` : 'Tied off.', 'info'); }

const segment = (run: Run, chain: string, seq: number) => run.patches.find(q => q.kind === 'rope' && q.chain === chain && q.seq === seq);
/** Pay out rope while its carrier walks. */
export function payOut(w: World, p: Player) {
  const R = p.rope, run = w.run; if (!R) return; const it = w.findAny(p, R.uid)?.it ?? (p.g.hands?.uid === R.uid ? p.g.hands : null);
  if (!run || !it || p.state !== 'alive' || !run.rooms.has(p.m.room)) { p.rope = null; return; }
  const d = dist(R.x, R.z, p.m.x, p.m.z); if (d < 0.8) return; const s = segment(run, R.chain, R.seq); if (!s || s.room !== p.m.room) { p.rope = null; return; }
  s.pts!.push(round(p.m.x), round(p.m.z)); R.x = p.m.x; R.z = p.m.z; it.dur = Math.max(0, (it.dur ?? 0) - d);
  if (!it.dur) { p.rope = null; w.useUp(p, it); w.toast(p, 'That is the end of the rope.', 'warn'); }
}
const round = (v: number) => Math.round(v * 100) / 100;
/** The rope goes through the doorway too, and holds the two sides together: a door with a rope through it leads back where it came from. */
export function throughDoor(w: World, p: Player, from: string, to: string) {
  const R = p.rope, run = w.run; if (!R || !run) return; const a = run.rooms.get(from), b = run.rooms.get(to); if (!a || !b) { p.rope = null; return; }
  const doors = a.doors.filter(d => doorPassable(d) && d.to!.room === to), last = segment(run, R.chain, R.seq); if (!doors.length || !last) { p.rope = null; return; }
  const out = doors.sort((q, r) => { const u = doorPos(a, q), v = doorPos(a, r); return dist(u.x, u.z, R.x, R.z) - dist(v.x, v.z, R.x, R.z); })[0]!, o = doorPos(a, out), inn = b.doors[out.to!.door]!, n = doorPos(b, inn);
  last.pts!.push(round(o.x), round(o.z)); R.seq++; run.patches.push({ id: w.uid(), kind: 'rope', room: to, x: n.x, z: n.z, r: 1, until: Infinity, owner: p.id, chain: R.chain, seq: R.seq, pts: [round(n.x), round(n.z)], hue: p.hue }); R.x = n.x; R.z = n.z;
  if (inn.kind !== 'threshold' && (inn.to?.room !== from || inn.to.door !== out.i)) { const was = { to: inn.to, kind: inn.kind }; Object.assign(inn, { to: { room: from, door: out.i }, kind: 'open' }); if (solvable(run.rooms, run.start)) { b.rev++; run.cover = null; } else Object.assign(inn, was); }
}
void DOOR_W;

type Signal = NonNullable<Snapshot['self']['signal']>;
/** What the compass shows: the way to the door while the signal lasts, or along a rope within arm's reach. */
export function compass(w: World, p: Player, run: Run): Signal {
  const m = p.m, here = run.rooms.get(m.room)!; if (run.phase === 'sealed') return { yaw: 0, strength: 0, jitter: 1 };
  const far = coverage(run).get(m.room), back = wayBack(run.rooms, run.start).get(m.room), g = p.g, noise = p.prox * 0.5 + (g.sanity < 40 ? (40 - g.sanity) / 50 : 0) + (run.phase === 'sealing' ? 0.15 : 0);
  if (far !== undefined && back) { const door = back.door < 0 ? here.doors[0]! : here.doors[back.door]!, at = doorPos(here, door), strength = Math.max(0.25, 1 - far * 0.17); return { yaw: yawTo(m.x, m.z, at.x, at.z), strength, jitter: Math.min(1, (1 - strength) * 0.4 + noise) }; }
  const rope = alongRope(run, m.room, m.x, m.z); if (rope !== null) return { yaw: rope, strength: 0.6, jitter: Math.min(0.5, noise * 0.5), rope: true };
  return { yaw: 0, strength: 0, jitter: 1 };
}
/** Direction home along the nearest rope in the room, or null when none is within reach. */
export function alongRope(run: Run, room: string, x: number, z: number): number | null {
  let best: { d: number; yaw: number } | null = null;
  for (const s of run.patches) { if (s.kind !== 'rope' || s.room !== room) continue; const q = s.pts!; for (let i = 0; i + 1 < q.length; i += 2) { const d = dist(x, z, q[i]!, q[i + 1]!); if (d > 2.5 || (best && d >= best.d)) continue; const j = Math.max(0, i - 2), k = i === 0 ? i : j; best = { d, yaw: yawTo(x, z, q[k]!, q[k + 1]!) }; } }
  return best ? best.yaw : null;
}
