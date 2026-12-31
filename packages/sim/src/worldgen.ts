import {
  Rng, doorPassable, propDef, rotY,
  type DoorInst, type FloorDef, type PropInst, type RoomInst, type RoomModuleDef, type Wall,
} from '@threshold/shared';

export type Rooms = Map<string, RoomInst>;
export interface Level { floor: FloorDef; seed: number; rooms: Rooms; start: string }

export function instantiate(floor: { id: string; quirks?: string[] }, m: RoomModuleDef, id: string, depth: number, rng: Rng): RoomInst {
  const dark = !!m.features?.dark || !!floor.quirks?.includes('lights_out');
  const props: PropInst[] = [];
  m.props.forEach((p, i) => {
    if (p.chance !== undefined && !rng.chance(p.chance)) return;
    const d = propDef(p.kind);
    const haul = p.noHaul ? undefined : p.haul ?? (d as { haul?: string }).haul;
    props.push({
      id: `${id}.p${i}`, kind: p.kind, x: p.x, y: p.y ?? 0, z: p.z, rot: ((p.rot ?? 0) * Math.PI) / 2,
      ...(haul ? { haul, condition: Math.round(rng.range(0.3, 0.95) * 100) / 100 } : {}),
      ...(d.loot ? { loot: d.loot, locked: ['locker', 'cabinet', 'crate', 'meg'].includes(d.loot) && rng.chance(d.loot === 'meg' ? 0.5 : 0.14) } : {}),
      ...(p.subject ? { subject: p.subject } : {}),
    });
  });
  return {
    id, rev: 1, moduleId: m.id, floorId: floor.id, name: m.name, depth, w: m.w, d: m.d, h: m.h,
    doors: m.doors.map((d, i) => ({ i, wall: d.wall, at: d.at, to: null, kind: 'false' as const })),
    walls: structuredClone(m.walls ?? []), props,
    lights: m.lights.map(l => ({ ...l, ...(dark || rng.chance(0.08) ? { broken: true } : {}) })),
    features: { ...structuredClone(m.features ?? {}), ...(dark ? { dark: true } : {}) },
    ...(m.subject ? { subject: m.subject } : {}), seed: rng.int(1, 1e9), role: m.role ?? 'normal',
  };
}

/** Rooms that can be reached walking forward from `from`. */
export function reachable(rooms: Rooms, from: string): Map<string, number> {
  const seen = new Map([[from, 0]]), q = [from];
  for (let i = 0; i < q.length; i++) for (const d of rooms.get(q[i]!)!.doors)
    if (doorPassable(d) && rooms.has(d.to!.room) && !seen.has(d.to!.room)) { seen.set(d.to!.room, seen.get(q[i]!)! + 1); q.push(d.to!.room); }
  return seen;
}
/** Steps back to `target` from every room that has a way back, plus the door to take. */
export function wayBack(rooms: Rooms, target: string): Map<string, { steps: number; door: number }> {
  const rev = new Map<string, { room: string; door: number }[]>();
  for (const r of rooms.values()) for (const d of r.doors) if (doorPassable(d)) {
    const l = rev.get(d.to!.room) ?? []; l.push({ room: r.id, door: d.i }); rev.set(d.to!.room, l);
  }
  const out = new Map([[target, { steps: 0, door: -1 }]]), q = [target];
  for (let i = 0; i < q.length; i++) for (const e of rev.get(q[i]!) ?? []) if (!out.has(e.room) && rooms.has(e.room)) {
    out.set(e.room, { steps: out.get(q[i]!)!.steps + 1, door: e.door }); q.push(e.room);
  }
  return out;
}
/** The promise the generator makes: every room can be entered, and every room has a way home. */
export const solvable = (rooms: Rooms, start: string) => reachable(rooms, start).size === rooms.size && wayBack(rooms, start).size === rooms.size;

/** Runs are long and layouts hold still, so there has to be somewhere to get to. */
export const SPRAWL = 1.6;
/** How often soldiers have been here first. Rare everywhere, rarer where nothing wants to hurt you. */
export const armsChance = (f: Pick<FloorDef, 'armsCache' | 'danger'>) => f.armsCache ?? 0.08 + f.danger * 0.025;
export function generate(floor: FloorDef, seed: number, prefix = ''): Level {
  const rng = new Rng(seed);
  const rooms: Rooms = new Map();
  const parent = new Map<string, { room: string; door: number; entry: number }>();
  const target = Math.round(rng.int(floor.rooms.min, floor.rooms.max) * SPRAWL);
  const startMod = floor.modules.find(m => m.role === 'threshold') ?? floor.modules[0]!;
  const start = `${prefix}r0`;
  rooms.set(start, instantiate(floor, startMod, start, 0, rng));
  const used = new Map<string, number>();
  const special: RoomModuleDef[] = [];
  const role = (r: string) => floor.modules.filter(m => m.role === r);
  if (rng.chance(floor.megCache) && role('cache').length) special.push(rng.pick(role('cache')));
  if (rng.chance(floor.outpost) && role('outpost').length) special.push(rng.pick(role('outpost')));
  for (const m of role('anomaly')) if (rng.chance(0.7)) special.push(m);
  // its own dice: a level without one is laid out exactly as it always was
  const dice = new Rng(seed ^ 0x5a1d), stores = role('arms'); if (stores.length && dice.chance(armsChance(floor))) special.push(dice.pick(stores));

  type Slot = { room: string; door: number };
  const open: Slot[] = rooms.get(start)!.doors.slice(1).map(d => ({ room: start, door: d.i }));
  let n = 1;
  while (rooms.size < target && open.length) {
    // bias toward the frontier so levels have real depth, not a blob around the door
    const idx = rng.chance(0.72) ? open.length - 1 : rng.int(0, open.length - 1);
    const slot = open.splice(idx, 1)[0]!;
    const from = rooms.get(slot.room)!, depth = from.depth + 1;
    const late = rooms.size > target * 0.4;
    let mod: RoomModuleDef | undefined;
    const si = late ? special.findIndex(m => depth >= (m.minDepth ?? 3)) : -1;
    if (si >= 0) mod = special.splice(si, 1)[0];
    mod ??= rng.weighted(floor.modules.filter(m => {
      if (m.role && !['normal', 'deep'].includes(m.role)) return false;
      if (depth < (m.minDepth ?? (m.role === 'deep' ? 5 : 0)) || depth > (m.maxDepth ?? 99)) return false;
      return m.id !== from.moduleId || floor.modules.length < 4;
    }), m => (m.weight ?? 1) / (1 + (used.get(m.id) ?? 0) * 0.7) * (open.length < 2 && m.doors.length < 3 ? 0.15 : 1));
    mod ??= rng.pick(floor.modules.filter(m => m.role !== 'threshold'));
    used.set(mod.id, (used.get(mod.id) ?? 0) + 1);
    const id = `${prefix}r${n++}`, room = instantiate(floor, mod, id, depth, rng);
    rooms.set(id, room);
    const entry = rng.int(0, room.doors.length - 1);
    parent.set(id, { room: from.id, door: slot.door, entry });
    Object.assign(from.doors[slot.door]!, { to: { room: id, door: entry }, kind: 'open' });
    // every doorway is the same doorway from both sides
    Object.assign(room.doors[entry]!, { to: { room: from.id, door: slot.door }, kind: 'open' });
    for (const d of rng.shuffle([...room.doors])) if (d.i !== entry) open.push({ room: id, door: d.i });
  }
  // Leftover doors: two-way shortcuts and loops, and doors that open onto a wall.
  const all = [...rooms.values()];
  const loose = rng.shuffle(all.flatMap(r => r.doors.filter(d => !d.to && !(r.id === start && d.i === 0)).map(d => ({ r, d }))));
  while (loose.length) {
    const a = loose.pop()!;
    const roll = rng.next();
    if (roll < 0.6 && loose.length) {
      const b = loose.pop()!;
      const kind: DoorInst['kind'] = rng.chance(0.18) ? 'locked' : rng.chance(0.15) ? 'barricade' : 'open';
      Object.assign(a.d, { to: { room: b.r.id, door: b.d.i }, kind });
      Object.assign(b.d, { to: { room: a.r.id, door: a.d.i }, kind });
    } else a.d.kind = 'false';
  }
  // Repair: a room with no way home gets its entrance back. Its parent chain ends at the start, so this always terminates.
  for (;;) {
    const back = wayBack(rooms, start);
    const bad = all.filter(r => !back.has(r.id)).sort((a, b) => a.depth - b.depth)[0];
    if (!bad) break;
    const p = parent.get(bad.id)!;
    Object.assign(bad.doors[p.entry]!, { to: { room: p.room, door: p.door }, kind: 'open' });
  }
  const depths = reachable(rooms, start);
  for (const r of all) r.depth = depths.get(r.id) ?? r.depth;
  return { floor, seed, rooms, start };
}

const turn: Record<Wall, Wall> = { n: 'w', w: 's', s: 'e', e: 'n' }; // +90 degrees about Y
export type Remap = (x: number, z: number, rot: number) => { x: number; z: number; rot: number };
/** Rebuild a room in place as a mirrored and/or quarter-turned copy of itself. Walkability is preserved by construction. */
export function reshape(room: RoomInst, mirror: boolean, quarter: number): Remap {
  const map: Remap = (x, z, rot) => {
    if (mirror) { x = -x; rot = -rot; }
    const r = rotY(x, z, (quarter * Math.PI) / 2);
    return { x: r.x, z: r.z, rot: rot + (quarter * Math.PI) / 2 };
  };
  const vec = (x: number, z: number) => map(x, z, 0);
  for (const d of room.doors) {
    const p = d.wall === 'n' || d.wall === 's' ? { x: d.at, z: 0 } : { x: 0, z: d.at };
    let w = d.wall;
    if (mirror && (w === 'e' || w === 'w')) w = w === 'e' ? 'w' : 'e';
    for (let i = 0; i < quarter; i++) w = turn[w];
    const q = vec(p.x, p.z);
    d.wall = w; d.at = w === 'n' || w === 's' ? q.x : q.z;
  }
  for (const p of room.props) Object.assign(p, map(p.x, p.z, p.rot));
  for (const l of room.lights) { const q = vec(l.x, l.z); l.x = q.x; l.z = q.z; }
  for (const w of room.walls) { const a = vec(w.x1, w.z1), b = vec(w.x2, w.z2); w.x1 = a.x; w.z1 = a.z; w.x2 = b.x; w.z2 = b.z; }
  const f = room.features;
  if (f.water?.rect) { const r = f.water.rect, q = vec(r.x, r.z); f.water.rect = { x: q.x, z: q.z, w: quarter % 2 ? r.d : r.w, d: quarter % 2 ? r.w : r.d }; }
  if (f.water?.current) { const q = vec(f.water.current.x, f.water.current.z); f.water.current = { x: q.x, z: q.z }; }
  for (const l of [f.vents, f.webs]) for (const v of l ?? []) { const q = vec(v.x, v.z); v.x = q.x; v.z = q.z; }
  if (quarter % 2) [room.w, room.d] = [room.d, room.w];
  room.rev++;
  return map;
}
/** Swap where two doors lead, unless that would strand anyone. Only rooms in `free` may be touched. */
export function rewire(rooms: Rooms, start: string, free: string[], rng: Rng): string[] {
  const doors = free.flatMap(id => rooms.get(id)!.doors.filter(d => d.kind === 'open' && d.to && d.to.room !== start).map(d => ({ id, d })));
  for (let t = 0; t < 8 && doors.length > 1; t++) {
    const a = rng.pick(doors), b = rng.pick(doors);
    if (a.d === b.d) continue;
    [a.d.to, b.d.to] = [b.d.to, a.d.to];
    if (solvable(rooms, start)) { rooms.get(a.id)!.rev++; if (b.id !== a.id) rooms.get(b.id)!.rev++; return [a.id, b.id]; }
    [a.d.to, b.d.to] = [b.d.to, a.d.to];
  }
  return [];
}
/** True when walking through this door and straight back would not return you. */
export function isAsymmetric(rooms: Rooms, r: RoomInst, d: DoorInst) {
  if (!doorPassable(d)) return false;
  const back = rooms.get(d.to!.room)?.doors[d.to!.door];
  return !back?.to || back.to.room !== r.id || back.to.door !== d.i;
}
