/** A player that only uses the public command interface. Used for regression, balance and soak tests. */
import { dist, doorPassable, propDef, doorPos, freshness, wrapAngle, yawTo, type Command, type DoorInst, type RoomInst } from '@threshold/shared';
import { itemDef } from '@threshold/content';
import { World, nav, wayBack } from '@threshold/sim';
export interface BotStats { rooms: number; searched: number; value: number; deaths: number; extracted: boolean; seconds: number; minSanity: number; endFood: number; endWater: number; weight: number; reason: string }
export class Bot {
  seq = 0; w: World; id: string; visited = new Set<string>(); done = new Set<string>(); stuck = 0; lastX = 0; lastZ = 0; goal: { door?: DoorInst; x: number; z: number } | null = null; blockedDoors = new Map<string, number>(); sprint = false; want = ''; wanted = 0;
  constructor(w: World, id = 'bot', name = 'Bot') { this.w = w; this.id = id; const r = w.join(id, `key-${id}`, name, w.players.size === 0); if (!r.ok) throw new Error(r.reason); }
  get p() { return this.w.players.get(this.id)!; }
  cmd(c: Command) { this.w.command(this.id, c); }
  walk(x: number, z: number, dt: number) {
    const p = this.p, r = this.w.roomOf(p.m.room)!; const wp = nav.stepToward(r, p.m.x, p.m.z, x, z), yaw = yawTo(p.m.x, p.m.z, wp.x, wp.z) + (this.stuck > 1.5 ? Math.sin(this.w.time * 3) * 1.4 : 0);
    this.cmd({ t: 'input', i: [{ seq: ++this.seq, dt, mx: 0, mz: Math.abs(wrapAngle(yaw - p.m.yaw)) < 2.4 || true ? 1 : 0, yaw, pitch: 0, sprint: this.sprint && p.stamina > 25, crouch: false, room: p.m.room }] });
    if (dist(p.m.x, p.m.z, this.lastX, this.lastZ) < 0.02) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2); this.lastX = p.m.x; this.lastZ = p.m.z;
  }
  idle(dt: number, yaw = this.p.m.yaw) { this.cmd({ t: 'input', i: [{ seq: ++this.seq, dt, mx: 0, mz: 0, yaw, pitch: 0, sprint: false, crouch: false, room: this.p.m.room }] }); }
  door(d: DoorInst, r: RoomInst, dt: number) { const p = this.p, at = doorPos(r, d), n = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d.wall] as [number, number]; const near = dist(p.m.x, p.m.z, at.x, at.z) < 1.1, k = near ? 1 : -0.55; if (near) { const yaw = yawTo(p.m.x, p.m.z, at.x + n[0] * k, at.z + n[1] * k); this.cmd({ t: 'input', i: [{ seq: ++this.seq, dt, mx: 0, mz: 1, yaw, pitch: 0, sprint: false, crouch: false, room: p.m.room }] }); } else this.walk(at.x + n[0] * k, at.z + n[1] * k, dt); }
  needs() {
    const p = this.p; if (p.action) return; const all = this.w.packs(p).flatMap(c => c.items);
    const use = (k: 'food' | 'water' | 'health') => { const it = all.filter(i => (itemDef(i.itemId)?.use?.[k] ?? 0) > 4 && freshness(i, itemDef(i.itemId), this.w.time) > 0).sort((a, b) => (itemDef(a.itemId)!.use!.sick ?? 0) - (itemDef(b.itemId)!.use!.sick ?? 0))[0]; if (it) this.cmd({ t: 'use', uid: it.uid }); return !!it; };
    if (p.g.water < 45 && use('water')) return; if (p.g.food < 45 && use('food')) return; if (p.g.health < 50) use('health');
  }
  /** Something in plain sight that cannot be got at from here is left behind after a while. */
  tired(id: string, dt: number) { if (this.want !== id) { this.want = id; this.wanted = 0; } return (this.wanted += dt) > 14; }
  /** One decision step on an expedition. `turnBack` = seconds after which to head home. */
  step(dt: number, turnBack: number) {
    const w = this.w, p = this.p, run = w.run; if (!run || p.state !== 'alive') { this.idle(dt); return; }
    if (p.m.room === 'hub') { this.door(w.hub.doors[0]!, w.hub, dt); return; }
    const r = run.rooms.get(p.m.room)!; this.visited.add(r.id); if (!p.light && !w.roomLit(r)) this.cmd({ t: 'light', on: true }); else if (p.light && w.roomLit(r)) this.cmd({ t: 'light', on: false });
    if (!p.g.hands) { const k = w.packs(p).flatMap(c => c.items).find(i => itemDef(i.itemId)?.weapon?.kind === 'melee'); if (k) this.cmd({ t: 'equip', uid: k.uid }); }
    const foe = run.entities.find(e => e.room === r.id && !['dead'].includes(e.state) && e.def.hp < 900 && dist(e.x, e.z, p.m.x, p.m.z) < 2.6 && (e.state === 'hunting' || e.state === 'stunned'));
    if (foe) { this.cmd({ t: 'attack' }); this.idle(dt, yawTo(p.m.x, p.m.z, foe.x, foe.z)); return; }
    this.needs(); if (p.action) { this.idle(dt); return; }
    const home = run.t > turnBack || w.weight(p) > 24 || p.g.health < 35; this.sprint = home || p.prox > 0.4;
    if (home) { const b = wayBack(run.rooms, run.start).get(r.id); this.door(r.doors[!b || b.door < 0 ? 0 : b.door]!, r, dt); return; }
    if (p.open) { const box = run.boxes.get(p.open.slice(5)); for (const it of [...(box?.c.items ?? [])]) { this.cmd({ t: 'move', from: p.open, uid: it.uid, to: 'backpack' }); if (box!.c.items.includes(it)) this.cmd({ t: 'move', from: p.open, uid: it.uid, to: 'rig' }); } this.cmd({ t: 'cancel' }); }
    const g = run.ground.find(g => g.room === r.id && !this.done.has(g.id)); if (g) { if (dist(p.m.x, p.m.z, g.x, g.z) < 1.6 || this.stuck > 3 || this.tired(g.id, dt)) { this.done.add(g.id); this.stuck = 0; this.cmd({ t: 'interact', target: { kind: 'ground', id: g.id } }); } else this.walk(g.x, g.z, dt); return; }
    const pr = r.props.find(q => q.loot && !q.looted && !q.locked && !this.done.has(q.id)); if (pr) { if (dist(p.m.x, p.m.z, pr.x, pr.z) < 1.4 + Math.max(propDef(pr.kind).w, propDef(pr.kind).d) / 2 || this.stuck > 3 || this.tired(pr.id, dt)) { this.done.add(pr.id); this.stuck = 0; this.cmd({ t: 'interact', target: { kind: 'prop', id: pr.id } }); } else this.walk(pr.x, pr.z, dt); return; }
    const ds = r.doors.filter(d => doorPassable(d) && d.kind !== 'threshold').sort((a, b) => (+this.visited.has(a.to!.room) * 9 + (this.blockedDoors.get(`${r.id}:${a.i}`) ?? 0)) - (+this.visited.has(b.to!.room) * 9 + (this.blockedDoors.get(`${r.id}:${b.i}`) ?? 0)));
    const d = this.goal?.door && r.doors.includes(this.goal.door) && doorPassable(this.goal.door) ? this.goal.door : ds[0]; if (!d) { this.idle(dt); return; }
    if (this.goal?.door !== d) { this.goal = { door: d, x: 0, z: 0 }; const k = `${r.id}:${d.i}`; this.blockedDoors.set(k, (this.blockedDoors.get(k) ?? 0) + 1); } if (this.stuck > 6) { this.goal = null; this.stuck = 0; return; }
    this.door(d, r, dt);
  }
}
export function playRun(w: World, bot: Bot, floorId: string, turnFrac = 0.55, dt = 0.05): BotStats {
  if (!w.save.research.unlocked.includes(floorId)) w.save.research.unlocked.push(floorId); w.power.stored = 100; const p = bot.p; let minSanity = 100, reason = '', ex = false, left = 0;
  const before = w.save.stats.deaths ?? 0; w.selected = floorId; bot.cmd({ t: 'open' }); if (!w.run) throw new Error(`could not open ${floorId}`);
  const run = w.run; bot.visited.clear(); bot.done.clear(); bot.goal = null; let snaps = 0, wt = 0;
  while (w.run && run.t < run.total + 60) {
    if (!ex) bot.step(dt, run.total * turnFrac); w.tick(dt); minSanity = Math.min(minSanity, p.g.sanity); if (p.inRun) wt = w.weight(p);
    if (++snaps % 10 === 0) for (const e of w.snapshot(bot.id).events) if (e.e === 'runEnd') reason = e.summary.reason;
    if (p.m.room === 'hub' && run.extracted.size && run.t > 40) { ex = true; if ((left += dt) > 1) bot.cmd({ t: 'seal' }); }
  }
  for (const e of w.snapshot(bot.id).events) if (e.e === 'runEnd') reason = e.summary.reason;
  const value = w.packs(p).flatMap(c => c.items).reduce((a, i) => a + (itemDef(i.itemId)?.value ?? 0) * i.count, 0);
  return { rooms: bot.visited.size, searched: bot.done.size, value, deaths: (w.save.stats.deaths ?? 0) - before, extracted: ex, seconds: Math.round(run.t), minSanity: Math.round(minSanity), endFood: Math.round(p.g.food), endWater: Math.round(p.g.water), weight: Math.round(wt * 10) / 10, reason };
}
