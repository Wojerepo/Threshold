/** Entity state machines: idle/patrol -> alerted -> hunting -> lost, with per-behaviour rules layered on top. */
import { clamp, dist, forward, wrapAngle, yawTo, type EntityDef, type RoomInst } from '@threshold/shared';
import { ENTITIES } from '@threshold/content';
import type { Entity, Player, Run } from './state.ts';
import type { World } from './world.ts';
import { worn } from './gear.ts';
import { anyDoor, field, fieldDist, freeSpot, inWater, offAxis, sees, travel, keepClear, nearestFree } from './nav.ts';

/** Seconds after the threshold opens before anything in there notices you. Dread needs a run-up. */
const QUIET = 45;
/** What it wears when there is nobody of yours to copy. */
const STRANGERS = [['mask_surplus', 'coveralls', 'boots_work'], ['mask_half', 'hazmat_light', 'gloves_nitrile', 'boots_rubber'], ['mask_improvised', 'parka', 'beanie', 'boots_winter'], ['mask_fullface', 'jacket_field', 'hardhat', 'boots_work']];
let eid = 0;
export function spawn(w: World, run: Run, defId: string, room: string, at?: { x: number; z: number }): Entity | null {
  const def = ENTITIES.get(defId), r = run.rooms.get(room) ?? (room === 'hub' ? w.hub : undefined);
  if (!def || !r) return null;
  let p = at;
  if (!p && def.behavior === 'clump' && r.features.vents?.length) p = w.rng.pick(r.features.vents);
  if (!p && def.behavior === 'window') p = { x: w.rng.range(-r.w / 3, r.w / 3), z: -r.d / 2 + 0.35 };
  p ??= freeSpot(r, () => w.rng.next());
  const e: Entity = {
    id: `e${++eid}`, def, room, x: p.x, z: p.z, yaw: w.rng.range(-3, 3), state: 'idle', hp: def.hp, heat: 0, phase: w.rng.range(0, 100),
    target: null, known: null, goal: null, timer: w.rng.range(1, 6), cd: 0, stun: 0, age: 0, seenBy: 0, mem: {},
  };
  if (def.behavior === 'skin_stealer') {
    const dress = (q: Player) => ({ wear: worn(q), look: q.g.look }), faces = [...w.players.values()].map(q => ({ name: q.name, hue: q.hue, ...dress(q) }));
    e.disguise = faces.length > 1 ? { ...w.rng.pick(faces) } : { name: w.rng.pick(['Mara', 'Ellis', 'Joon', 'Petra', 'Sam', 'Ines']), hue: w.rng.int(0, 359), wear: w.rng.pick(STRANGERS).map(m => `item.gear.${m}`), look: { body: w.rng.chance(0.5) ? 'a' : 'b', skin: w.rng.next(), height: 0.5 } };
  }
  settle(r, e); run.entities.push(e);
  return e;
}
/** Things that are part of the wall, the water or nothing much, and may be where bodies cannot. */
const SPECTRAL = new Set<string>(['duller', 'window', 'false_puddle', 'the_thing', 'observer']);
/** Nothing with a body stands inside a wall. `r` overrides its size, for something lying full length. */
function settle(room: RoomInst, e: Entity, r?: number) { if (!SPECTRAL.has(e.def.behavior)) keepClear(room, e, r ?? Math.min(e.def.radius, 0.6), Math.min(r ?? e.def.radius, (e.mem.squeeze ?? 0) > 0 ? 0.28 : 0.42)); }
/** Notice when something is trying to get somewhere and is not, and let it think again. */
function unstick(w: World, room: RoomInst, e: Entity, dt: number) {
  const M = e.mem; if ((M.squeeze ?? 0) > 0) M.squeeze! -= dt; const going = !!e.goal || e.state === 'hunting' || e.state === 'alerted'; if (!going || e.def.behavior === 'clump') { M.still = 0; return; }
  if (M.ax === undefined || Math.abs(e.x - M.ax) + Math.abs(e.z - M.az!) > 0.35) { M.ax = e.x; M.az = e.z; M.still = 0; return; }
  if ((M.still = (M.still ?? 0) + dt) < 3) return; M.still = 0; M.squeeze = 4; e.goal = null; const near = w.run && [...w.players.values()].some(p => p.m.room === e.room && dist(p.m.x, p.m.z, e.x, e.z) < 2.2); if (!near) Object.assign(e, nearestFree(room, e.x + w.rng.range(-0.8, 0.8), e.z + w.rng.range(-0.8, 0.8)));
}
export function hearNoise(w: World, room: string, x: number, z: number, radius: number, by: string | null) {
  const run = w.run;
  if (!run || radius < 1 || room === 'hub') return;
  const f = field(run.rooms, room, x, z, radius * 1.6);
  for (const e of run.entities) {
    const ear = e.def.senses.sound ?? 0;
    if (!ear || e.stun > 0 || e.state === 'dead') continue;
    const d = fieldDist(f, e.room, e.x, e.z);
    if (d > radius * clamp(ear / 15, 0.4, 1.8) * w.save.difficulty.aggression) continue;
    e.known = { room, x, z };
    if (e.state === 'idle' || e.state === 'lost') { setState(w, e, 'alerted'); e.timer = 6; }
    if (e.state === 'hunting' && by && !e.target) e.target = by;
  }
}
function setState(w: World, e: Entity, s: Entity['state']) {
  if (e.state === s) return;
  const was = e.state;
  e.state = s;
  if (s === 'hunting' && was !== 'stunned') {
    const k = { growl: 'e_growl', chitter: 'e_chitter', wind: 'e_wind', laugh: 'e_laugh', mimic: 'e_mimic', flutter: 'e_flutter', wet: 'e_wet', boom: 'e_boom', click: 'e_click', silence: null } as const;
    const key = k[e.def.voice];
    if (key) w.sound(key, e.room, e.x, e.z, 1);
  }
}
export function stun(w: World, e: Entity, seconds: number, from?: { x: number; z: number }) {
  if (e.def.hp >= 9000 && seconds < 90) seconds *= 0.5;
  e.stun = Math.max(e.stun, seconds); e.state = 'stunned'; e.target = null; e.known = null; delete e.disguise;
  if (from) { const y = yawTo(from.x, from.z, e.x, e.z), f = forward(y); e.x += f.x * 1.2; e.z += f.z * 1.2; const room = w.run?.rooms.get(e.room) ?? (e.room === 'hub' ? w.hub : undefined); if (room) settle(room, e); }
  w.sound('e_screech', e.room, e.x, e.z, 0.8);
}
export function damageEntity(w: World, run: Run, e: Entity, dmg: number, by: Player | null) {
  if (e.state === 'dead') return;
  const before = e.hp; e.hp -= dmg; e.heat = 1; const struck = dmg >= 2, tough = e.def.hp >= 9000; if (struck) w.sound('hit', e.room, e.x, e.z, 1); // standing in fire is not a string of blows
  if (e.disguise) { delete e.disguise; w.toastNear(e, 'It was never them.', 'eerie'); }
  if (by) { e.target = by.id; e.known = { room: by.m.room, x: by.m.x, z: by.m.z }; if (e.state !== 'stunned') setState(w, e, 'hunting'); }
  if (e.def.behavior === 'faceling') e.mem.hostile = 1;
  if (struck) w.blow(by, e, tough ? 'stop' : e.hp <= 0 ? 'kill' : 'hit', e.x, e.z, Math.min(1, Math.max(0.25, dmg / 40)));
  if (struck && !tough && e.hp > 0) { // it feels it: knocked off its stride and back a step, and it shows when it is nearly done
    e.cd = Math.max(e.cd, 0.45); const from = by && by.m.room === e.room ? by.m : null, at = run.rooms.get(e.room); if (from && at && e.def.hp < 400) { const d = Math.hypot(e.x - from.x, e.z - from.z) || 1, k = Math.min(0.5, 0.12 + dmg / 90); e.x += ((e.x - from.x) / d) * k; e.z += ((e.z - from.z) / d) * k; settle(at, e); }
    if (by && before > e.def.hp * 0.35 && e.hp <= e.def.hp * 0.35) w.emit(by, { e: 'caption', text: '[it staggers, badly hurt]' });
  }
  if (e.hp <= 0 && e.def.hp < 9000) {
    e.state = 'dead'; e.timer = 300; const at = run.rooms.get(e.room); if (at) settle(at, e, 0.85); /* long enough to photograph */
    for (const d of e.def.drops ?? []) if (w.rng.chance(d.chance)) w.dropNew(run, d.id, w.rng.int(d.min ?? 1, d.max ?? 1), e.room, e.x, e.z);
    w.sound('e_screech', e.room, e.x, e.z, 1);
  } else if (w.rng.chance(0.25) && e.def.hp < 150) { e.stun = 0.6; e.state = 'stunned'; }
}

interface Seen { p: Player; d: number; path: number; vis: { x: number; z: number; d: number } | null; looking: boolean }
export function tickEntities(w: World, run: Run, dt: number) {
  const alive = [...w.players.values()].filter(p => p.state === 'alive' && p.online && !p.unseen && run.rooms.has(p.m.room));
  for (const e of [...run.entities]) {
    e.age += dt; e.cd -= dt; e.timer -= dt;
    if (e.ttl !== undefined && (e.ttl -= dt) <= 0) { run.entities.splice(run.entities.indexOf(e), 1); continue; }
    if (e.state === 'dead') { if (e.timer <= 0) run.entities.splice(run.entities.indexOf(e), 1); continue; }
    if (e.stun > 0) { e.stun -= dt; if (e.stun <= 0) { e.state = 'lost'; e.timer = 4; } continue; }
    if (e.hub) { tickBreach(w, e, dt); continue; }
    const r = run.rooms.get(e.room);
    if (!r) { run.entities.splice(run.entities.indexOf(e), 1); continue; }
    const seen: Seen[] = [];
    if (run.t > QUIET || e.hyper || e.mem.hostile) for (const p of alive) {
      const path = p.field ? fieldDist(p.field, e.room, e.x, e.z) : Infinity;
      if (path > 45) continue;
      const vis = path < 40 ? sees(run.rooms, e.room, e.x, e.z, p.m.room, p.m.x, p.m.z) : null;
      const back = vis ? sees(run.rooms, p.m.room, p.m.x, p.m.z, e.room, e.x, e.z) : null;
      seen.push({ p, d: vis?.d ?? path, path, vis: p.hiding ? null : vis, looking: !!back && offAxis(p.m.yaw, p.m.x, p.m.z, back.x, back.z) < 0.35 });
    }
    seen.sort((a, b) => a.d - b.d);
    e.seenBy = seen.some(s => s.looking) ? e.seenBy + dt : 0;
    // fire, salt and gas push things around
    let flee: { x: number; z: number } | null = null;
    for (const p of run.patches) if (p.room === e.room && dist(p.x, p.z, e.x, e.z) < p.r + 1.5) {
      if (p.kind === 'fire') { damageEntity(w, run, e, 14 * dt, null); flee = p; }
      if (p.kind === 'gas') { damageEntity(w, run, e, 9 * dt, null); flee = p; }
      if (p.kind === 'salt' && e.def.repelledBy.includes('firesalt')) flee = p;
    }
    if (flee && e.def.hp < 9000) { const y = yawTo(flee.x, flee.z, e.x, e.z), f = forward(y); step(run, e, e.x + f.x * 3, e.z + f.z * 3, e.def.speed.hunt, dt); settle(r, e); continue; }
    (BEHAVIOR[e.def.behavior] ?? stalker)(w, run, e, seen, dt);
    const here = run.rooms.get(e.room); if (here) { unstick(w, here, e, dt); settle(here, e); }
    e.heat += ((e.state === 'hunting' ? 1 : e.state === 'alerted' ? 0.5 : 0.15) - e.heat) * Math.min(1, dt * 2);
  }
}
const step = (run: Run, e: Entity, x: number, z: number, sp: number, dt: number, ghost = false) => travel(run.rooms, e, e.room, x, z, sp, dt, { ghost });
const speedOf = (w: World, e: Entity, hunt: boolean) => (hunt ? e.def.speed.hunt : e.def.speed.patrol) * (e.hyper ? 1.35 : 1) * (hunt ? 0.85 + 0.15 * w.save.difficulty.aggression : 1);

function patrol(w: World, run: Run, e: Entity, dt: number, stay = false) {
  if (!e.goal || e.timer <= 0) {
    const r = run.rooms.get(e.room)!;
    let room = r;
    if (!stay && w.rng.chance(0.4)) { const d = r.doors.filter(d => anyDoor(r, d) && d.to!.room !== run.start); if (d.length) room = run.rooms.get(w.rng.pick(d).to!.room) ?? r; }
    e.goal = { room: room.id, ...freeSpot(room, () => w.rng.next()) }; e.timer = w.rng.range(5, 14);
  }
  const left = travel(run.rooms, e, e.goal.room, e.goal.x, e.goal.z, speedOf(w, e, false), dt);
  if (left === Infinity) e.goal = null;
}
function attack(w: World, run: Run, e: Entity, p: Player, mult = 1) {
  if (e.cd > 0 || (p.m.y ?? 0) > Math.max(1.6, e.def.height + 0.2)) return; // out of its reach, overhead or up on something
  e.cd = e.def.attackCooldown; w.hurt(p, e.def.damage * mult, e.def.name);
  w.sound('hit', e.room, e.x, e.z, 1);
}
/** Chase the target; lose it, search the last known place, give up. */
function chase(w: World, run: Run, e: Entity, seen: Seen[], dt: number, o: { speed?: number; ghost?: boolean } = {}) {
  let s = seen.find(q => q.p.id === e.target);
  if (!s?.vis && seen[0]?.vis) { s = seen[0]; e.target = s.p.id; }
  if (e.hyper && seen[0]) { s ??= seen[0]; e.known = { room: s.p.m.room, x: s.p.m.x, z: s.p.m.z }; e.timer = 5; e.state = 'hunting'; }
  if (s?.vis) { e.known = { room: s.p.m.room, x: s.p.m.x, z: s.p.m.z }; e.timer = e.def.searchSeconds; setState(w, e, 'hunting'); }
  if (!e.known) { e.state = 'idle'; return; }
  if (s && s.vis && s.d < e.def.attackRange + 0.3) { e.yaw = yawTo(e.x, e.z, s.vis.x, s.vis.z); attack(w, run, e, s.p); return; }
  if (e.state === 'hunting' && !s?.vis && e.timer < e.def.searchSeconds - 2.5) setState(w, e, 'lost');
  const left = travel(run.rooms, e, e.known.room, e.known.x, e.known.z, o.speed ?? speedOf(w, e, e.state === 'hunting' || e.state === 'lost'), dt, { ghost: !!o.ghost });
  if ((left < 0.7 && e.room === e.known.room) || left === Infinity) {
    if (e.timer <= 0) { e.known = null; e.target = null; e.state = 'idle'; }
    else if (!s?.vis) { const r = run.rooms.get(e.room)!; e.known = { room: e.room, ...freeSpot(r, () => w.rng.next()) }; }
  }
}
const range = (e: Entity, k: 'sight' | 'sound' | 'light' | 'signal' | 'smell') => (e.def.senses[k] ?? 0);
const lightPull = (e: Entity, seen: Seen[]) => seen.find(s => s.p.light && s.path < range(e, 'light'));
const inFront = (e: Entity, s: Seen) => !!s.vis && offAxis(e.yaw, e.x, e.z, s.vis.x, s.vis.z) < 1.2;
const spot = (e: Entity, seen: Seen[]) => seen.find(s => s.vis && s.d < range(e, 'sight') * (s.p.m.crouch ? 0.55 : 1) && (inFront(e, s) || s.d < 2));
function hunter(w: World, run: Run, e: Entity, seen: Seen[], dt: number) {
  const s = spot(e, seen), l = e.def.lightReaction === 'attract' ? lightPull(e, seen) : undefined;
  if (s) { e.target = s.p.id; setState(w, e, 'hunting'); }
  else if (l && !e.known) { e.known = { room: l.p.m.room, x: l.p.m.x, z: l.p.m.z }; setState(w, e, 'alerted'); e.timer = 6; }
  const cake = run.patches.find(p => (p.kind === 'cake' && e.def.repelledBy.includes('cake')) || (p.kind === 'noise' && range(e, 'sound') > 6 && (!s || s.d > 5)));
  if (cake && run.rooms.has(cake.room)) { travel(run.rooms, e, cake.room, cake.x, cake.z, speedOf(w, e, true), dt); e.state = 'alerted'; e.known = null; e.target = null; return; }
  if (e.state === 'idle' && !e.hyper) patrol(w, run, e, dt); else chase(w, run, e, seen, dt);
}
const stalker = (w: World, run: Run, e: Entity, seen: Seen[], dt: number) => {
  // freezes while watched; closes in when you look away or your light dies
  const n = seen[0];
  if (e.hyper) return chase(w, run, e, seen, dt);
  if (!n || n.path > 30) { e.state = 'idle'; return patrol(w, run, e, dt); }
  if (n.looking && n.d < 16) { setState(w, e, 'alerted'); if (n.d > 3.5) return; }
  e.target = n.p.id; e.known = { room: n.p.m.room, x: n.p.m.x, z: n.p.m.z };
  const strike = !n.p.light || n.d < 2.5 || e.age > 150;
  if (strike) { setState(w, e, 'hunting'); chase(w, run, e, seen, dt); } else if (n.path > 7) travel(run.rooms, e, n.p.m.room, n.p.m.x, n.p.m.z, e.def.speed.patrol, dt);
};
const litByPlayer = (seen: Seen[], d = 11) => seen.some(s => s.p.light && s.vis && s.vis.d < d && s.looking);

type Fn = (w: World, run: Run, e: Entity, seen: Seen[], dt: number) => void;
const BEHAVIOR: Record<EntityDef['behavior'], Fn> = {
  smiler(w, run, e, seen, dt) {
    const lit = litByPlayer(seen), room = run.rooms.get(e.room)!;
    if (lit && !e.hyper) {
      e.mem.lit = (e.mem.lit ?? 0) + dt; e.state = 'lost';
      const s = seen[0]!, y = s.vis ? yawTo(s.vis.x, s.vis.z, e.x, e.z) : e.yaw, f = forward(y);
      step(run, e, e.x + f.x * 4, e.z + f.z * 4, e.def.speed.hunt, dt);
      if (e.mem.lit > 5) { e.mem.lit = 0; e.known = null; e.target = null; const far = w.farRoom(run, true); if (far) { e.room = far; Object.assign(e, freeSpot(run.rooms.get(far)!, () => w.rng.next())); } }
      return;
    }
    e.mem.lit = Math.max(0, (e.mem.lit ?? 0) - dt * 0.5);
    if (w.roomLit(room) && (seen[0]?.path ?? 99) < 16 && (e.mem.smash = (e.mem.smash ?? 4) - dt) <= 0) {
      const l = room.lights.find(l => !l.broken);
      if (l) { l.broken = true; room.rev++; w.sound('light_break', e.room, l.x, l.z, 1); e.mem.smash = w.rng.range(1.2, 3); }
    }
    if (w.roomLit(room) && !e.hyper) { if (e.state === 'hunting') e.state = 'lost'; return; }
    hunter(w, run, e, seen, dt);
  },
  deathmoth_male(w, run, e, seen, dt) { const l = lightPull(e, seen); if (l && l.path > 2.5) travel(run.rooms, e, l.p.m.room, l.p.m.x, l.p.m.z, e.def.speed.patrol, dt, { ghost: true }); else patrol(w, run, e, dt); },
  deathmoth_female(w, run, e, seen, dt) {
    if (litByPlayer(seen, 7) && !e.hyper) { const s = seen[0]!, f = forward(yawTo(s.p.m.x, s.p.m.z, e.x, e.z)); step(run, e, e.x + f.x * 3, e.z + f.z * 3, e.def.speed.patrol, dt, true); return; }
    hunter(w, run, e, seen, dt);
  },
  mortisdoptera(w, run, e, seen, dt) {
    const l = lightPull(e, seen);
    if (l) { e.target = l.p.id; e.known = { room: l.p.m.room, x: l.p.m.x, z: l.p.m.z }; e.timer = e.def.searchSeconds; setState(w, e, 'hunting'); chase(w, run, e, seen.filter(s => s.p.light || e.hyper), dt, { ghost: true }); }
    else if (e.hyper) chase(w, run, e, seen, dt, { ghost: true });
    else if (e.state !== 'idle' && e.timer > 0) patrol(w, run, e, dt, true);
    else { e.state = 'idle'; e.target = e.known = null; patrol(w, run, e, dt); }
  },
  troglosidae(w, run, e, seen, dt) {
    const n = seen[0];
    if (e.state === 'idle' && !e.hyper) { const web = run.rooms.get(e.room)!.features.webs?.some(b => seen.some(s => s.p.m.room === e.room && dist(s.p.m.x, s.p.m.z, b.x, b.z) < b.r)); if (n && ((n.vis && n.d < range(e, 'sight')) || web)) { e.target = n.p.id; setState(w, e, 'hunting'); } return; }
    hunter(w, run, e, seen, dt);
  },
  clump(w, run, e, seen, dt) {
    // stays in its hole; the arm is long
    const n = seen[0];
    if (e.hyper) return chase(w, run, e, seen, dt);
    e.state = 'idle';
    if (!n || n.p.m.room !== e.room) return;
    if (n.d < 5) setState(w, e, 'alerted');
    if (n.d < e.def.attackRange && n.vis) { setState(w, e, 'hunting'); e.yaw = yawTo(e.x, e.z, n.p.m.x, n.p.m.z); attack(w, run, e, n.p); if (e.cd > e.def.attackCooldown - 0.1) { const d = Math.max(0.5, n.d - 1); n.p.m.x = e.x + ((n.p.m.x - e.x) / n.d) * d; n.p.m.z = e.z + ((n.p.m.z - e.z) / n.d) * d; } }
  },
  duller(w, run, e, seen, dt) {
    const n = seen.find(s => s.p.g.sanity < (e.def.senses.sanity ?? 45) + 10) ?? (e.hyper ? seen[0] : undefined);
    if (!n) { e.state = 'idle'; e.mem.fade = (e.mem.fade ?? 0) + dt; if (e.mem.fade > 12) e.ttl = 0.1; return patrol(w, run, e, dt); }
    e.mem.fade = 0; e.target = n.p.id; setState(w, e, 'hunting');
    e.known = { room: n.p.m.room, x: n.p.m.x, z: n.p.m.z }; e.timer = 5;
    chase(w, run, e, [n], dt, { ghost: true, speed: speedOf(w, e, true) * (litByPlayer([n], 14) ? 0.3 : 0.78) });
    if (n.d < 6) n.p.g.sanity = Math.max(0, n.p.g.sanity - 0.5 * dt);
  },
  hound(w, run, e, seen, dt) {
    const s = seen[0];
    // the stare-down: hold eye contact and it hesitates; it does not last for ever
    if (s?.looking && s.vis && s.d < 9 && e.state === 'hunting' && !e.hyper) {
      e.mem.stare = (e.mem.stare ?? 0) + dt;
      if (e.mem.stare < 7) { e.yaw = yawTo(e.x, e.z, s.vis.x, s.vis.z); if (s.d < e.def.attackRange * 0.7) attack(w, run, e, s.p); return; }
      if (e.mem.stare < 7.2) { e.known = null; e.target = null; e.state = 'lost'; e.timer = 8; e.goal = null; }
    } else e.mem.stare = Math.max(0, (e.mem.stare ?? 0) - dt * 0.4);
    if (e.state === 'lost' && e.timer > 0 && !e.known) return patrol(w, run, e, dt);
    if (e.state === 'lost' && !e.known) e.state = 'idle';
    hunter(w, run, e, seen, dt);
  },
  faceling(w, run, e, seen, dt) {
    if (e.mem.hostile || e.hyper) return hunter(w, run, e, seen, dt);
    const n = seen[0]; e.state = 'idle';
    if (n?.vis && n.d < 8) { e.yaw += wrapAngle(yawTo(e.x, e.z, n.vis.x, n.vis.z) - e.yaw) * dt * 2; if (n.d > 4 && w.rng.chance(dt * 0.4)) e.mem.follow = 4; if ((e.mem.follow = (e.mem.follow ?? 0) - dt) > 0) travel(run.rooms, e, n.p.m.room, n.p.m.x, n.p.m.z, e.def.speed.patrol, dt); }
    else patrol(w, run, e, dt);
  },
  faceling_hostile(w, run, e, seen, dt) {
    const s = seen.find(q => q.looking && q.d < 12);
    if (e.state === 'idle' && !e.hyper) { if (s && e.seenBy > 1.6) { e.target = s.p.id; setState(w, e, 'hunting'); } else return patrol(w, run, e, dt); }
    chase(w, run, e, seen, dt);
  },
  skin_stealer(w, run, e, seen, dt) {
    const n = seen[0];
    if (!e.disguise) return hunter(w, run, e, seen, dt);
    if (e.hyper) { delete e.disguise; return; }
    if (!n) return patrol(w, run, e, dt);
    e.state = 'idle'; e.known = { room: n.p.m.room, x: n.p.m.x, z: n.p.m.z };
    if ((e.mem.talk = (e.mem.talk ?? 6) - dt) <= 0 && n.path < 22) { e.mem.talk = w.rng.range(9, 20); w.sound('e_mimic', e.room, e.x, e.z, 0.8); for (const p of w.near(e, 20)) w.emit(p, { e: 'chat', from: e.id, name: e.disguise.name, text: w.rng.pick(MIMIC) }); }
    // asked for ID, it has none
    if (seen.some(s => s.vis && s.d < 9 && s.p.idShown > w.time) && (e.mem.exposed = (e.mem.exposed ?? 0) + dt) > 1.4) { delete e.disguise; w.toastNear(e, 'It has no ID to show you.', 'eerie'); e.target = n.p.id; setState(w, e, 'hunting'); e.stun = 1.2; return; }
    if (n.vis && n.d < 1.9) { delete e.disguise; setState(w, e, 'hunting'); e.target = n.p.id; attack(w, run, e, n.p); w.stealHotbar(n.p); return; }
    if (n.path > 3 || !n.looking) travel(run.rooms, e, n.p.m.room, n.p.m.x, n.p.m.z, e.def.speed.patrol, dt); else e.yaw = yawTo(e.x, e.z, n.p.m.x, n.p.m.z);
  },
  partygoer(w, run, e, seen, dt) {
    const was = e.state; hunter(w, run, e, seen, dt);
    if (e.state === 'hunting' && was !== 'hunting') for (const o of run.entities) if (o.def.behavior === 'partygoer' && o !== e && o.state !== 'dead') { o.known = e.known ?? { room: e.room, x: e.x, z: e.z }; o.target = e.target; o.timer = 10; o.state = 'hunting'; }
  },
  neighborhood_watch(w, run, e, seen, dt) {
    const s = seen.find(q => w.signalOf(q.p) && q.path < range(e, 'signal')) ?? (e.hyper ? seen[0] : undefined);
    if (s) { e.target = s.p.id; e.known = { room: s.p.m.room, x: s.p.m.x, z: s.p.m.z }; e.timer = e.def.searchSeconds; setState(w, e, 'hunting'); return chase(w, run, e, [s], dt); }
    // go dark and still, and it looks straight past you
    const moving = seen.find(q => q.vis && q.d < range(e, 'sight') && q.p.moving > 0 && !q.p.m.crouch);
    if (moving) { e.target = moving.p.id; e.known = { room: moving.p.m.room, x: moving.p.m.x, z: moving.p.m.z }; e.timer = 5; setState(w, e, 'alerted'); return chase(w, run, e, [moving], dt); }
    if (e.known && e.timer > 0) return void travel(run.rooms, e, e.known.room, e.known.x, e.known.z, e.def.speed.patrol, dt);
    e.known = null; e.target = null; e.state = 'idle'; patrol(w, run, e, dt, true);
  },
  the_thing(w, run, e, seen, dt) {
    const wet = seen.find(s => inWater(run.rooms, s.p.m.room, s.p.m.x, s.p.m.z, s.p.m.y) > 0.3) ?? (e.hyper ? seen[0] : undefined);
    if (!wet) { e.mem.hunt = Math.max(0, (e.mem.hunt ?? 0) - dt * 2); e.state = 'idle'; return; }
    e.mem.hunt = (e.mem.hunt ?? 0) + dt * (inWater(run.rooms, wet.p.m.room, wet.p.m.x, wet.p.m.z, wet.p.m.y) < 0.9 ? 0.35 : 1); e.target = wet.p.id; // wading is a risk, swimming is an invitation
    if (e.mem.hunt < 3.5 && !e.hyper) return;
    if (e.room !== wet.p.m.room) { const r = run.rooms.get(wet.p.m.room)!, a = w.rng.range(0, 6.28); e.room = r.id; e.x = clamp(wet.p.m.x + Math.cos(a) * 10, -r.w / 2, r.w / 2); e.z = clamp(wet.p.m.z + Math.sin(a) * 10, -r.d / 2, r.d / 2); e.state = 'alerted'; w.sound('e_boom', e.room, e.x, e.z, 1); w.emit(wet.p, { e: 'caption', text: '[a dim light under the water]' }); }
    // the lure: slow approach first, then the lunge
    if (e.mem.hunt < 8.5 && !e.hyper) { e.state = 'alerted'; step(run, e, wet.p.m.x, wet.p.m.z, e.def.speed.patrol, dt, true); return; }
    setState(w, e, 'hunting');
    if (wet.d < e.def.attackRange) { attack(w, run, e, wet.p); e.mem.hunt = 0; } else step(run, e, wet.p.m.x, wet.p.m.z, e.def.speed.hunt, dt, true);
  },
  mangled: hunter,
  observer(w, _run, e, seen) {
    const s = seen.find(q => q.vis); e.state = 'idle';
    if (!s?.vis) return;
    e.yaw = yawTo(e.x, e.z, s.vis.x, s.vis.z);
    if (s.looking) { e.state = 'alerted'; s.p.g.sanity = Math.max(0, s.p.g.sanity - 0.06); }
    if (s.d < 6) { e.ttl = 0.05; w.sound('e_wind', e.room, e.x, e.z, 0.7); }
  },
  window(w, run, e, seen) {
    const n = seen[0]; e.state = 'idle';
    if (n?.vis && n.d < 6 && n.looking) { e.state = 'alerted'; n.p.g.sanity = Math.max(0, n.p.g.sanity - 0.03); }
    if (n?.vis && n.d < e.def.attackRange) { e.state = 'hunting'; attack(w, run, e, n.p); }
  },
  false_puddle(w, run, e, seen) { const n = seen[0]; e.state = 'idle'; if (n && n.p.m.room === e.room && n.d < e.def.attackRange) { setState(w, e, 'hunting'); attack(w, run, e, n.p); n.p.stamina = 0; } },
  stalker,
};
const MIMIC = ['hey. over here', 'I found the way back', 'wait up', 'is that you', 'come look at this', 'where did you go', 'it is safe in here', 'turn your light off'];

/** Something got into the base while the lights were out. */
function tickBreach(w: World, e: Entity, dt: number) {
  const ps = [...w.players.values()].filter(p => p.state === 'alive' && !p.unseen && p.m.room === 'hub').sort((a, b) => dist(a.m.x, a.m.z, e.x, e.z) - dist(b.m.x, b.m.z, e.x, e.z));
  const p = ps[0], rooms = new Map([['hub', w.hub]]);
  if (w.power.state !== 'blackout') e.ttl = Math.min(e.ttl ?? 9, 3);
  if (!p) return;
  e.state = 'hunting'; const d = dist(p.m.x, p.m.z, e.x, e.z);
  travel(rooms, e, 'hub', p.m.x, p.m.z, e.def.speed.patrol, dt, { ghost: true });
  if (d < 1.4 && e.cd <= 0) { e.cd = 2.5; w.hurt(p, e.def.damage * 0.5, e.def.name); }
}
