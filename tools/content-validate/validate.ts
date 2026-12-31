/** Static checks over a whole content pack. Returns human-readable problems; an empty array means the pack is shippable. */
import type { ContentPack, FloorDef, RoomModuleDef } from '../../packages/shared/src/index.ts';
import { DOOR_W, PLAYER_R, PROPS, parts, propDef } from '../../packages/shared/src/index.ts';

export const CANON_FLOORS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16, 17, 20, 31, 33, 34, 36, 37, 40, 46, 52, 80, 128].map(n => `floor.level_${n}`);
export const REQUIRED_ANOMALIES = ['asymmetric_door', 'rearrangement', 'threshold', 'phenomenon_15', 'dead_light', 'looping_hall', 'stairs_nowhere', 'static_tear', 'wrong_clock', 'orb'].map(s => `archive.anomaly.${s}`);
/** Documented by the simulation itself rather than by filming a prop or a room. */
const SYSTEM_ANOMALIES = new Set(['asymmetric_door', 'rearrangement', 'threshold', 'phenomenon_15', 'looping_hall', 'dead_light'].map(s => `archive.anomaly.${s}`));

const ID = {
  item: /^(item|furniture)(\.[a-z0-9_]+){2,}$/, recipe: /^recipe(\.[a-z0-9_]+)+$/, floor: /^floor(\.[a-z0-9_]+)+$/, module: /^room(\.[a-z0-9_]+){2,}$/,
  entity: /^entity(\.[a-z0-9_]+)+$/, archive: /^archive\.(entity|room|anomaly|resource)(\.[a-z0-9_]+)+$/, milestone: /^milestone(\.[a-z0-9_]+)+$/,
};
const DOOR_DEPTH = 0.8; // metres in front of a doorway that no solid prop may intrude on
interface Rect { x0: number; x1: number; z0: number; z1: number }
const overlap = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-3 && a.x1 > b.x0 + 1e-3 && a.z0 < b.z1 - 1e-3 && a.z1 > b.z0 + 1e-3;

function propRect(p: { kind: string; x: number; z: number; rot?: number }): Rect {
  const d = propDef(p.kind), q = ((p.rot ?? 0) * Math.PI) / 2, c = Math.abs(Math.cos(q)), s = Math.abs(Math.sin(q));
  const hx = (d.w * c + d.d * s) / 2, hz = (d.w * s + d.d * c) / 2;
  return { x0: p.x - hx, x1: p.x + hx, z0: p.z - hz, z1: p.z + hz };
}

/** Can someone walk from every door to every other door, with every solid prop present? */
function doorsConnected(m: RoomModuleDef, solids: Rect[]): boolean {
  const s = 0.2, r = PLAYER_R - 0.02, nx = Math.ceil(m.w / s), nz = Math.ceil(m.d / s);
  const free = new Uint8Array(nx * nz).fill(1);
  for (const b of solids) {
    const i0 = Math.max(0, Math.floor((b.x0 - r + m.w / 2) / s)), i1 = Math.min(nx - 1, Math.floor((b.x1 + r + m.w / 2) / s));
    const j0 = Math.max(0, Math.floor((b.z0 - r + m.d / 2) / s)), j1 = Math.min(nz - 1, Math.floor((b.z1 + r + m.d / 2) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * s - m.w / 2, z = (j + 0.5) * s - m.d / 2;
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) free[j * nx + i] = 0;
    }
  }
  const cells = m.doors.map(d => {
    const x = d.wall === 'e' ? m.w / 2 - 0.4 : d.wall === 'w' ? -m.w / 2 + 0.4 : d.at, z = d.wall === 's' ? m.d / 2 - 0.4 : d.wall === 'n' ? -m.d / 2 + 0.4 : d.at;
    return Math.min(nz - 1, Math.max(0, Math.floor((z + m.d / 2) / s))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((x + m.w / 2) / s)));
  });
  if (cells.some(c => !free[c])) return false;
  const seen = new Uint8Array(free.length), q = [cells[0]!]; seen[cells[0]!] = 1;
  while (q.length) {
    const c = q.pop()!, i = c % nx, j = (c - i) / nx;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]] as const) {
      const n = b * nx + a;
      if (a >= 0 && b >= 0 && a < nx && b < nz && free[n] && !seen[n]) { seen[n] = 1; q.push(n); }
    }
  }
  return cells.every(c => seen[c]);
}

function checkModule(f: FloorDef, m: RoomModuleDef, err: (s: string) => void) {
  const at = `${m.id}:`;
  if (m.doors.length < 2 || m.doors.length > 4) err(`${at} has ${m.doors.length} doors, needs 2 to 4`);
  if (m.w < 2 || m.d < 2 || m.h < 2) err(`${at} is too small (${m.w}x${m.d}x${m.h})`);
  const doorZones: Rect[] = m.doors.map((d, i) => {
    const len = d.wall === 'n' || d.wall === 's' ? m.w : m.d, h = DOOR_W / 2;
    if (Math.abs(d.at) + h > len / 2 + 1e-6) err(`${at} door ${i} (${d.wall} at ${d.at}) does not fit its ${len} m wall`);
    m.doors.forEach((o, j) => { if (j < i && o.wall === d.wall && Math.abs(o.at - d.at) < DOOR_W + 0.1) err(`${at} doors ${j} and ${i} overlap`); });
    switch (d.wall) {
      case 'n': return { x0: d.at - h, x1: d.at + h, z0: -m.d / 2, z1: -m.d / 2 + DOOR_DEPTH };
      case 's': return { x0: d.at - h, x1: d.at + h, z0: m.d / 2 - DOOR_DEPTH, z1: m.d / 2 };
      case 'e': return { x0: m.w / 2 - DOOR_DEPTH, x1: m.w / 2, z0: d.at - h, z1: d.at + h };
      case 'w': return { x0: -m.w / 2, x1: -m.w / 2 + DOOR_DEPTH, z0: d.at - h, z1: d.at + h };
    }
  });
  const solids: Rect[] = [];
  for (const p of m.props) {
    if (!(p.kind in PROPS)) { err(`${at} unknown prop ${p.kind}`); continue; }
    const r = propRect(p), tol = 0.08;
    if (r.x0 < -m.w / 2 - tol || r.x1 > m.w / 2 + tol || r.z0 < -m.d / 2 - tol || r.z1 > m.d / 2 + tol) err(`${at} ${p.kind} at (${p.x}, ${p.z}) sticks out of the ${m.w}x${m.d} room`);
    if (p.chance !== undefined && (p.chance < 0 || p.chance > 1)) err(`${at} ${p.kind} chance ${p.chance} is not 0..1`);
    if (!propDef(p.kind).solid || (p.y ?? 0) >= 1.6) continue;
    solids.push(r);
    doorZones.forEach((z, i) => { if (overlap(r, z)) err(`${at} ${p.kind} at (${p.x}, ${p.z}) blocks door ${i} (${m.doors[i]!.wall})`); });
  }
  for (const w of m.walls ?? []) {
    if ([w.x1, w.x2].some(x => Math.abs(x) > m.w / 2 + 0.01) || [w.z1, w.z2].some(z => Math.abs(z) > m.d / 2 + 0.01)) err(`${at} partition leaves the room`);
    if (w.x1 !== w.x2 && w.z1 !== w.z2) err(`${at} partition is not axis-aligned`);
    const r = { x0: Math.min(w.x1, w.x2) - 0.1, x1: Math.max(w.x1, w.x2) + 0.1, z0: Math.min(w.z1, w.z2) - 0.1, z1: Math.max(w.z1, w.z2) + 0.1 };
    solids.push(r);
    doorZones.forEach((z, i) => { if (overlap(r, z)) err(`${at} partition blocks door ${i}`); });
  }
  for (const l of m.lights) if (Math.abs(l.x) > m.w / 2 || Math.abs(l.z) > m.d / 2) err(`${at} light at (${l.x}, ${l.z}) is outside the room`);
  if (m.doors.length && !doorsConnected(m, solids)) err(`${at} not every door can be reached on foot`);
  if (m.minDepth !== undefined && m.maxDepth !== undefined && m.minDepth > m.maxDepth) err(`${at} minDepth > maxDepth`);
  if (!m.id.startsWith(f.id.replace(/^floor\./, 'room.') + '.')) err(`${at} id does not belong to ${f.id}`);
}

/** Everything a crew can ever hold, found by following loot, drops, haulable props, requisition, crafting, cooking and salvage. */
export function obtainable(pack: ContentPack): Set<string> {
  const active = pack.floors.filter(f => f.status === 'active'), got = new Set<string>();
  const entities = new Map(pack.entities.map(e => [e.id, e]));
  for (const f of active) {
    for (const t of Object.values(f.loot)) for (const e of t ?? []) got.add(e.id);
    for (const s of f.spawns) for (const d of entities.get(s.entity)?.drops ?? []) got.add(d.id);
    for (const m of f.modules) for (const p of m.props) { const h = p.noHaul ? undefined : p.haul ?? propDef(p.kind).haul; if (h) got.add(h); }
  }
  for (let size = -1; size !== got.size;) {
    size = got.size;
    for (const it of pack.items) {
      const q = it.requisition;
      if (q && (!q.blueprint || got.has(q.blueprint)) && Object.keys(q.components ?? {}).every(c => got.has(c))) got.add(it.id);
      if (!got.has(it.id)) continue;
      if (it.cooked) got.add(it.cooked);
      if (it.spoilageRate > 0) got.add('item.food.spoiled_mush');
      if (it.use?.returns) got.add(it.use.returns);
      for (const s of Object.keys(parts(it) ?? {})) got.add(s);
    }
    for (const r of pack.recipes) if ((!r.blueprint || got.has(r.blueprint)) && Object.keys(r.inputs).every(i => got.has(i))) got.add(r.output.id);
  }
  return got;
}

export function validate(pack: ContentPack): string[] {
  const out: string[] = [], err = (s: string) => { out.push(s); };
  const uniq = (xs: { id: string }[], what: string, re: RegExp) => {
    const s = new Set<string>();
    for (const { id } of xs) { if (s.has(id)) err(`duplicate ${what} id ${id}`); s.add(id); if (!re.test(id)) err(`${what} id "${id}" is malformed`); }
    return s;
  };
  uniq(pack.items, 'item', ID.item); uniq(pack.recipes, 'recipe', ID.recipe); uniq(pack.floors, 'floor', ID.floor); uniq(pack.entities, 'entity', ID.entity);
  uniq(pack.archive, 'archive', ID.archive); uniq(pack.milestones, 'milestone', ID.milestone); uniq(pack.floors.flatMap(f => f.modules), 'module', ID.module);
  const items = new Map(pack.items.map(i => [i.id, i])), recipes = new Map(pack.recipes.map(r => [r.id, r])), floors = new Map(pack.floors.map(f => [f.id, f]));
  const entities = new Map(pack.entities.map(e => [e.id, e])), archive = new Map(pack.archive.map(a => [a.id, a])), modules = new Set(pack.floors.flatMap(f => f.modules.map(m => m.id)));
  // canon floors that are absent are reported once below, not once per mention
  const knownFloor = (id: string) => floors.has(id) || CANON_FLOORS.includes(id);
  const needItem = (id: string, who: string) => { if (!items.has(id)) err(`${who} refers to unknown item ${id}`); };
  const bpOf = (id: string, who: string) => { needItem(id, who); if (items.has(id) && !items.get(id)!.blueprint) err(`${who} uses ${id} as a blueprint, but it is not one`); };

  for (const i of pack.items) {
    const { w, h } = i.gridSize;
    if (![w, h].every(n => Number.isInteger(n) && n >= 1 && n <= 8)) err(`${i.id} has a bad grid size ${w}x${h}`);
    if (!(i.weight >= 0) || !(i.value >= 0) || !(i.spoilageRate >= 0)) err(`${i.id} has a negative or missing number`);
    if (i.maxStack < 1 || i.stackable !== i.maxStack > 1) err(`${i.id} stackable/maxStack disagree`);
    if (i.stackable && (i.device || i.pack || (i.weapon && i.weapon.kind !== 'thrown'))) err(`${i.id} keeps per-item state and must not stack`);
    if (!i.description.trim() || !i.name.trim()) err(`${i.id} needs a name and description`);
    if ((i.category === 'furniture') !== !!i.furniture) err(`${i.id} category and furniture data disagree`);
    if (i.furniture && !i.carryItem) err(`${i.id} is furniture and must be a carry item`);
    if (i.unique && i.value > 0) err(`${i.id} is unique but has a sale value`);
    for (const f of i.sourceFloors) if (!knownFloor(f)) err(`${i.id} lists unknown source floor ${f}`);
    if (i.cooked) needItem(i.cooked, i.id);
    if (i.use?.returns) needItem(i.use.returns, i.id);
    for (const s of Object.keys(i.salvage ?? {})) needItem(s, `${i.id} salvage`);
    if (i.weapon?.ammo) { needItem(i.weapon.ammo, i.id); if (items.get(i.weapon.ammo)?.category !== 'ammo') err(`${i.id} ammo is not ammo`); }
    if (i.weapon?.kind === 'gun' && (!i.weapon.ammo || !i.weapon.mag || !i.weapon.reload)) err(`${i.id} is a gun without ammo, mag or reload`);
    for (const e of Object.keys(i.weapon?.bonus ?? {})) if (!entities.has(e)) err(`${i.id} has a bonus against unknown ${e}`);
    if (i.key && !knownFloor(i.key.floorId)) err(`${i.id} opens unknown floor ${i.key.floorId}`);
    for (const r of i.blueprint?.recipes ?? []) {
      if (!recipes.has(r)) err(`${i.id} teaches unknown recipe ${r}`);
      else if (recipes.get(r)!.blueprint !== i.id) err(`${i.id} teaches ${r}, but that recipe names ${recipes.get(r)!.blueprint}`);
    }
    if (i.furniture) {
      const F = i.furniture, d = propDef(F.prop);
      if (F.footprint.w !== d.w || F.footprint.d !== d.d || F.footprint.h !== d.h) err(`${i.id} footprint does not match prop ${F.prop}`);
      if (F.fuelPerMin && !F.fuelCap) err(`${i.id} burns fuel but has no tank`);
    }
    const q = i.requisition;
    if (q) {
      if (!(q.rcCost > i.value)) err(`${i.id} costs ${q.rcCost} RC but sells for ${i.value}`);
      const salvage = Object.entries(i.salvage ?? {}).reduce((a, [s, n]) => a + (items.get(s)?.value ?? 0) * n, 0);
      if (salvage >= q.rcCost) err(`${i.id} salvages into ${salvage} RC of parts for ${q.rcCost} RC`);
      if (q.rarityWeight < 1 || q.rarityWeight > 100 || q.stock < 1) err(`${i.id} has a bad requisition weight or stock`);
      if (i.key || i.blueprint || i.unique || i.category === 'ammo' || i.rarity === 'epic' || i.rarity === 'anomalous') err(`${i.id} must not be sold by the terminal`);
      if (q.blueprint) bpOf(q.blueprint, `${i.id} requisition`);
      for (const c of Object.keys(q.components ?? {})) needItem(c, `${i.id} requisition`);
    }
  }
  for (const r of pack.recipes) {
    for (const [i, n] of Object.entries(r.inputs)) { needItem(i, r.id); if (!(n >= 1)) err(`${r.id} needs ${n} of ${i}`); }
    needItem(r.output.id, r.id);
    { const o = items.get(r.output.id); if (o?.category === 'ammo' && o.rarity !== 'common') err(`${r.id} crafts firearm ammunition`); }
    if (r.blueprint) { bpOf(r.blueprint, r.id); if (!items.get(r.blueprint)?.blueprint?.recipes.includes(r.id)) err(`${r.id} needs ${r.blueprint}, which does not teach it`); }
    for (const d of r.requiresDocs ?? []) if (!archive.has(d)) err(`${r.id} needs unknown document ${d}`);
    // buying every input at the terminal must never be cheaper than selling the result
    const costs = Object.entries(r.inputs).map(([i, n]) => (items.get(i)?.requisition?.rcCost ?? Infinity) * n), cost = costs.reduce((a, c) => a + c, 0);
    const sale = (items.get(r.output.id)?.value ?? 0) * r.output.count;
    if (sale >= cost) err(`${r.id} turns ${cost} RC of purchases into ${sale} RC`);
  }
  for (const e of pack.entities) {
    for (const d of e.drops ?? []) { needItem(d.id, e.id); if (!(d.chance > 0 && d.chance <= 1)) err(`${e.id} drop chance ${d.chance}`); }
    if (archive.get(e.doc.archive)?.category !== 'entity') err(`${e.id} documents missing entry ${e.doc.archive}`);
    for (const f of e.habitat) if (!knownFloor(f)) err(`${e.id} lists unknown habitat ${f}`);
    if (e.speed.hunt < e.speed.patrol || e.hp <= 0) err(`${e.id} has nonsensical stats`);
  }
  for (const f of pack.floors) {
    for (const j of f.jobs ?? []) { if (!Object.hasOwn(PROPS, j.prop) || (j.prize && !Object.hasOwn(PROPS, j.prize.prop))) err(`${f.id} job ${j.id} uses an unknown prop`); if (j.need) needItem(j.need, `${f.id} job ${j.id}`); for (const e of j.prize?.loot ?? []) needItem(e.id, `${f.id} job ${j.id}`); if (j.count < 1 || j.count > 8) err(`${f.id} job ${j.id} has an odd count`); }
    for (const h of f.events ?? []) if (h.every[0] < 60 || h.warn.seconds < 4) err(`${f.id} event ${h.id} gives people no chance`);
    const n = f.modules.filter(m => m.role !== 'arms').length;
    if (f.status === 'active') {
      if (n < 10 || n > 20) err(`${f.id} has ${n} modules, needs 10 to 20`);
      if (!Object.values(f.loot).some(t => t?.length)) err(`${f.id} has no loot`);
      if (f.runSeconds < 900 || f.runSeconds > 1500) err(`${f.id} runSeconds ${f.runSeconds} is outside 900..1500`);
    }
    if (n || f.status === 'active') {
      const th = f.modules.filter(m => m.role === 'threshold');
      if (th.length !== 1) err(`${f.id} has ${th.length} threshold modules, needs exactly 1`);
      else if (th[0]!.id !== `${f.id.replace(/^floor\./, 'room.')}.threshold`) err(`${f.id} threshold module is called ${th[0]!.id}`);
    }
    if (f.rooms.min > f.rooms.max) err(`${f.id} rooms.min > rooms.max`);
    for (const m of f.modules) {
      checkModule(f, m, err);
      for (const s of [m.subject, ...m.props.map(p => p.subject)]) if (s) { if (!archive.has(s)) err(`${m.id} documents missing entry ${s}`); }
      for (const p of m.props) {
        const h = p.haul ?? (PROPS as Record<string, { haul?: string }>)[p.kind]?.haul;
        if (h) { needItem(h, m.id); if (items.has(h) && !items.get(h)!.furniture) err(`${m.id} prop ${p.kind} hauls ${h}, which is not furniture`); }
      }
    }
    for (const [k, t] of Object.entries(f.loot)) for (const e of t ?? []) {
      needItem(e.id, `${f.id} ${k} loot`);
      if (!(e.weight > 0) || (e.min ?? 1) > (e.max ?? e.min ?? 1)) err(`${f.id} ${k} loot entry ${e.id} has a bad weight or count`);
      if (items.get(e.id)?.carryItem) err(`${f.id} ${k} loot contains furniture ${e.id}`);
    }
    for (const s of f.spawns) if (!entities.has(s.entity)) err(`${f.id} spawns unknown ${s.entity}`);
    if (f.unlock.key) { needItem(f.unlock.key, `${f.id} unlock`); if (items.get(f.unlock.key)?.key?.floorId !== f.id) err(`${f.id} is unlocked by ${f.unlock.key}, which opens something else`); }
  }
  for (const [kind, p] of Object.entries(PROPS) as [string, { haul?: string }][]) if (p.haul) needItem(p.haul, `prop ${kind}`);
  for (const a of pack.archive) {
    const ok = a.category === 'entity' ? entities.has(a.subject) : a.category === 'resource' ? items.has(a.subject) : a.category === 'room' ? modules.has(a.subject) : a.subject.startsWith('phenomenon.');
    if (!ok) err(`${a.id} describes unknown subject ${a.subject}`);
    if (!a.id.startsWith(`archive.${a.category}.`)) err(`${a.id} is filed under ${a.category}`);
    if (!a.partial.trim() || !a.full.trim() || a.rp <= 0) err(`${a.id} is missing text or RP`);
  }
  for (const m of pack.milestones) {
    if (m.reward) { needItem(m.reward, m.id); if (items.get(m.reward)?.carryItem) err(`${m.id} rewards furniture, which cannot be delivered to the stash`); }
    const have = pack.archive.filter(a => m.category === 'any' || a.category === m.category).length;
    if (m.count > have) err(`${m.id} needs ${m.count} ${m.category} entries, only ${have} exist`);
  }
  for (const id of CANON_FLOORS) if (!floors.has(id)) err(`canon floor ${id} is missing`);
  for (const id of REQUIRED_ANOMALIES) if (!archive.has(id)) err(`required ${id} is missing`);

  // obtainability
  const active = pack.floors.filter(f => f.status === 'active');
  if (active.length) {
    const looted = new Set(active.flatMap(f => Object.values(f.loot).flatMap(t => (t ?? []).map(e => e.id)))), got = obtainable(pack);
    for (const i of pack.items) {
      if ((i.key || i.blueprint) && !looted.has(i.id)) err(`${i.id} is in no loot table on an active floor`);
      else if (!i.furniture && !got.has(i.id)) err(`${i.id} cannot be obtained`);
    }
    for (const r of pack.recipes) for (const i of Object.keys(r.inputs)) if (!got.has(i)) err(`${r.id} needs ${i}, which cannot be obtained`);
    // progression: starting from keyless floors, every active floor's key must turn up somewhere already open
    const open = new Set(active.filter(f => !f.unlock.key).map(f => f.id));
    if (!open.size) err('no active floor is open from the start');
    for (let n = -1; n !== open.size;) {
      n = open.size;
      const reach = new Set(active.filter(f => open.has(f.id)).flatMap(f => Object.values(f.loot).flatMap(t => (t ?? []).map(e => e.id))));
      for (const f of active) if (f.unlock.key && reach.has(f.unlock.key)) open.add(f.id);
    }
    for (const f of active) if (!open.has(f.id)) err(`${f.id} can never be unlocked: its key only drops behind its own door`);
  }
  return out;
}

/** Things worth a look that do not block a build. */
export function warnings(pack: ContentPack): string[] {
  const out: string[] = [], active = pack.floors.filter(f => f.status === 'active');
  if (!active.length) return out;
  const got = obtainable(pack), filmed = new Set(active.flatMap(f => f.modules.flatMap(m => [m.subject, ...m.props.map(p => p.subject)])));
  const spawned = new Set(active.flatMap(f => f.spawns.map(s => s.entity)));
  for (const i of pack.items) if (i.furniture && !i.furniture.build && !got.has(i.id)) out.push(`${i.id} is not placed, sold or craftable on any active floor`);
  for (const a of pack.archive) if (a.category === 'anomaly' && !SYSTEM_ANOMALIES.has(a.id) && !filmed.has(a.id)) out.push(`${a.id} is attached to nothing on an active floor`);
  for (const e of pack.entities) if (!spawned.has(e.id)) out.push(`${e.id} never spawns on an active floor`);
  for (const f of active) for (const s of f.spawns) {
    const e = pack.entities.find(x => x.id === s.entity);
    if (e && !e.habitat.includes(f.id)) out.push(`${f.id} spawns ${e.id}, whose habitat does not list it`);
  }
  for (const f of active) {
    if (!f.spawns.length && !f.quirks.includes('safe')) out.push(`${f.id} has no entity spawns`);
    const r = f.modules.filter(m => m.subject?.startsWith('archive.room.')).length;
    if (r < 3) out.push(`${f.id} has only ${r} documentable rooms`);
  }
  return out;
}
