/** The anchor base: power, cables, furniture, the terminal, crafting and the Archive. All functions act on a World. */
import type { Fixture } from '@threshold/shared';
import { takeApart } from '@threshold/shared';
import type { ItemDef } from '@threshold/shared';
import { FIXTURES, fixtureOf, isFixture } from '@threshold/shared';
import {
  BASE_CAPACITY, crowded, furnitureTop, HUB_H, finishComfort, finishDef, raiseCost, DIG_COST, DIG_TIME, cellKey, cellRect, coreRect, digRefusal, hubFits, hubMid, hubPlan, nearestWall, HUB_TIERS, WEAR_SLOTS, furnitureObbs, snapPlacement, OUTLET_PLUGS, plugsIn, rootOf, runTo, topAt, REROLL_COST, RESOLVE_COST, SCHEMA_VERSION, SPOIL, appraise, clamp, countOf, defaultDifficulty, dist, furnitureObb, furnitureSolid, insert, propDef, pushOut, setSpoilMult, takeCount, unlockCost, voltage,
  type BaseView, type Command, type FurnitureSave, type ItemStack, type OutletSave, type PlayerSave, type PropInst, type RoomInst, type SaveGame, type Target,
} from '@threshold/shared';
import { ARCHIVE, CONTENT_VERSION, ENTITIES, FLOORS, ITEMS, MILESTONES, RECIPES, itemDef } from '@threshold/content';
import type { Player } from './state.ts';
import type { World } from './world.ts';
import { spawn } from './ai.ts';

const fdef = (f: { itemId: string }) => itemDef(f.itemId)?.furniture;
const FIXED_DRAW = 1.2;                   // terminal, console and the one bare bulb

export function newSave(name: string, seed: number): SaveGame {
  const now = new Date().toISOString();
  let n = 0; const mk = (itemId: string, count = 1): ItemStack => { const d = itemDef(itemId); return { uid: `s${n++}`, itemId, count, x: 0, y: 0, rot: 0, ...(d?.spoilageRate ? { spoil: { used: 0, at: 0, mult: SPOIL.shelf } } : {}), ...(d?.weapon ? { dur: d.weapon.durability } : d?.device ? { dur: d.device.charge } : {}) }; };
  const stash = { ...HUB_TIERS[0]!.stash, items: [] as ItemStack[] };
  for (const [id, c] of [['item.food.canned_beans', 3], ['item.food.crackers', 2], ['item.water.clean_bottle', 4], ['item.water.almond', 1], ['item.medical.bandage', 2], ['item.power.fuel_can', 1], ['item.tool.film', 1], ['item.tool.beacon', 1], ['item.tool.glowstick', 10], ['item.tool.chalk', 10], ['item.tool.rope', 1], ['item.tool.extender', 2], ['item.cable.short', 1], ['item.component.scrap', 6], ['item.component.cloth', 3], ['item.component.wiring', 2]] as const)
    if (ITEMS.has(id)) for (let left: number = c; left > 0; left -= itemDef(id)!.maxStack) insert(stash, itemDef, mk(id, Math.min(left, itemDef(id)!.maxStack)), 0, () => `s${n++}`);
  return {
    schemaVersion: SCHEMA_VERSION, id: `base-${seed.toString(36)}-${Date.now().toString(36)}`, name, createdAt: now, updatedAt: now, contentVersion: CONTENT_VERSION, worldTime: 0, difficulty: defaultDifficulty(), seed,
    base: {
      tier: 0, power: 70, dug: [], finish: {}, lift: 0,
      outlets: [{ id: 'outlet-0', x: -4.4, z: -5.6, kind: 'wall' }, { id: 'outlet-1', x: 4.4, z: -4.9, kind: 'wall' }],
      furniture: [
        { uid: 'f-gen', itemId: 'furniture.generator.portable', x: -3.6, z: -3.3, rot: Math.PI, condition: 0.7, on: true, fuel: 12, cable: { itemId: 'item.cable.short', outlet: 'outlet-0', length: 4, damaged: false } },
        { uid: 'f-lamp', itemId: 'furniture.lamp.floor', x: 3.8, z: -3.9, rot: 0, condition: 0.6, on: true, cable: { itemId: 'item.cable.short', outlet: 'outlet-1', length: 4, damaged: false } },
        { uid: 'f-table', itemId: 'furniture.table.folding', x: 0.4, z: -3.2, rot: Math.PI, condition: 0.8, on: true, cable: null },
      ],
    },
    stash, containers: {}, players: {},
    economy: { rc: 25, catalog: [], refreshAt: 0, submitted: {} },
    research: { rp: 0, archive: {}, blueprints: [], unlocked: ['floor.level_4'], milestones: [] },
    floors: {}, caches: [], stats: {}, legacy: { items: [], furniture: [], other: {} },
  };
}
export function newPlayer(w: World, name: string): PlayerSave {
  const pk = itemDef('item.pack.backpack_school')?.pack, rg = itemDef('item.pack.rig_basic')?.pack;
  const g: PlayerSave = {
    name, health: 100, food: 85, water: 85, sanity: 90, sick: 0, pockets: { w: 5, h: 1, items: [], oneByOne: true }, rig: rg ? { w: rg.w, h: rg.h, items: [] } : null, rigItem: rg ? 'item.pack.rig_basic' : null,
    backpack: pk ? { w: pk.w, h: pk.h, items: [] } : null, packItem: pk ? 'item.pack.backpack_school' : null, secure: { w: 2, h: 2, items: [], secure: true }, hands: null, hotbar: Array(6).fill(null),
    wear: Object.fromEntries(WEAR_SLOTS.map(s => [s, null])) as PlayerSave['wear'], look: { body: w.players.size % 2 ? 'b' : 'a', skin: w.rng.range(0.15, 0.85), height: w.rng.range(0.3, 0.7) },
  };
  let i = 0; for (const id of ['item.tool.flashlight', 'item.tool.camera', 'item.weapon.box_cutter', 'item.medical.bandage']) {
    if (!ITEMS.has(id)) continue; const it = w.make(id), uid = it.uid;
    for (const c of [g.pockets, g.rig, g.backpack]) if (c && insert(c, itemDef, it, w.time, () => w.uid())) { g.hotbar[i++] = uid; break; }
  }
  return g;
}
export function buildHub(save: SaveGame): RoomInst {
  const T = HUB_TIERS[clamp(save.base.tier, 0, HUB_TIERS.length - 1)]!, c = coreRect(save.base.tier), P = hubPlan(save.base), n = c.z0;
  const fx = (kind: PropInst['kind'], x: number, z: number, rot: number): PropInst => ({ id: `hub.${kind}`, kind, x, y: 0, z, rot, ...(isFixture(kind) ? save.base.fixtures?.[kind] : undefined) });
  return {
    id: 'hub', rev: 1, moduleId: 'hub', floorId: 'hub', name: T.name, depth: 0, w: P.w, d: P.d, h: HUB_H[clamp(save.base.lift ?? 0, 0, HUB_H.length - 1)]!, doors: [{ i: 0, wall: 'n', at: 0, to: null, kind: 'threshold' }], walls: P.walls,
    props: [
      fx('fix_selector', 2.4, n + 0.45, 0), fx('fix_terminal', c.x0 + 0.45, n + 1.6, Math.PI / 2), fx('fix_stash', -2.7, n + 0.45, 0),
      fx('fix_archive', c.x1 - 0.4, n + 2, -Math.PI / 2), { ...fx('fix_breakers', -1.4, n + 0.09, 0), y: 1.05 },
    ],
    lights: [{ x: 0, z: hubMid(save.base.tier), y: HUB_H[clamp(save.base.lift ?? 0, 0, HUB_H.length - 1)]! - 0.3, kind: 'bulb', color: 0xffd6a0, intensity: 1.05 + 0.12 * (save.base.lift ?? 0), range: 10 + (save.base.lift ?? 0), flicker: 0.12 }], features: {}, seed: save.seed, role: 'hub',
  };
}
/** Take on the current outline without disturbing an open threshold. */
export function reshapeHub(w: World) {
  const S = w.save, n = buildHub(S); Object.assign(w.hub, { w: n.w, d: n.d, h: n.h, walls: n.walls, lights: n.lights }); refit(w);
  for (const o of S.base.outlets) if (o.kind === 'wall') { const q = nearestWall(S.base, o.x, o.z); if (q.dist > 0.06) { o.x = Math.round(q.x * 100) / 100; o.z = Math.round(q.z * 100) / 100; } } // sockets stay on a wall
  tidyLeads(w); for (const f of S.base.furniture) { const o = f.cable && ends(w).find(o => o.id === f.cable!.outlet); if (o && dist(o.x, o.z, f.x, f.z) > f.cable!.length) unplug(w, f); }
  refresh(w); tickPower(w, 0); w.touchBase();
}
/** Put the stash, terminal and archive where they belong, minus any that somebody is carrying. If whoever had one is gone, it is simply back where it was. */
export function refit(w: World) { w.away = lifted(w); w.hub.props = buildHub(w.save).props.filter(p => !w.away.includes(p.kind)); w.hub.rev++; }
export const lifted = (w: World) => [...w.players.values()].map(p => fixtureOf(p.carrying?.itemId) ?? '').filter(Boolean).sort().join();
export function refresh(w: World) { w.hubObbs = w.save.base.furniture.flatMap(f => { const d = fdef(f); return d && furnitureSolid(d) ? furnitureObbs(f, d) : []; }); }
export const containerTitle = (w: World, k: string) => (k === 'stash' ? 'Stash' : itemDef(w.save.base.furniture.find(f => f.uid === k)?.itemId ?? '')?.name ?? 'Storage');

// ------------------------------------------------------------------ power
/** Everything a plug can go into or come out of: fixed outlets, then the free ends of cords. */
const ends = (w: World): OutletSave[] => (w.save.base.leads?.length ? [...w.save.base.outlets, ...w.save.base.leads] : w.save.base.outlets);
/** The socket a machine is on, if the cord behind it leads back to the building. */
const feed = (w: World, f: FurnitureSave) => { const all = ends(w), o = f.cable && all.find(o => o.id === f.cable!.outlet), root = o && rootOf(all, o.id); return o && root ? { o, root, run: dist(f.x, f.z, o.x, o.z) + runTo(all, o.id) } : undefined; };
const cutOff = (w: World, f: FurnitureSave) => { const b = w.save.base.breakers ?? []; return b.includes('main') || (b.length > 0 && b.includes(feed(w, f)?.root.id ?? '')); };
const isLamp = (d: ReturnType<typeof fdef>) => !!d?.light && !!d.draw && !d.station && !d.storage;
const COMFORT = new Set(['tv', 'radio', 'vending', 'hydroponics']);
/** Reach of a wall switch or a motion sensor. */
export const REACH = 7;
/** Switched on, but held back by a motion sensor or the load shedder. */
function resting(w: World, f: FurnitureSave): boolean {
  const d = fdef(f); if (w.power.shed && COMFORT.has(d?.station ?? '')) return true; if (!isLamp(d)) return false;
  const near = w.save.base.furniture.filter(s => s.on && fdef(s)?.station === 'sensor' && dist(s.x, s.z, f.x, f.z) <= REACH); return near.length > 0 && !near.some(s => (w.sensed.get(s.uid) ?? -1e9) > w.time - 6);
}
const working = (w: World, f: FurnitureSave) => { const d = fdef(f); if (!d?.draw) return { powered: true, volt: 1 }; const c = f.cable, o = c && feed(w, f); if (!f.on || !c || c.damaged || !o || w.power.state === 'blackout' || cutOff(w, f) || resting(w, f)) return { powered: false, volt: 0 };
  const sag = w.power.state === 'brownout' ? 0.55 + 0.45 * clamp(w.power.stored / w.power.capacity) : 1, volt = voltage(o.run) * sag * (0.6 + 0.4 * f.condition); return { powered: volt > 0.3, volt }; };
export function tickPower(w: World, dt: number) {
  const B = w.save.base, P = w.power, min = dt / 60, before = P.state, was = [P.held, P.shed].join(), main = !(B.breakers ?? []).includes('main');
  let cap = BASE_CAPACITY, free = 0, draw = main ? FIXED_DRAW : 0.2, able = 0;
  if (P.stored === 0 && w.powered.size === 0) P.stored = B.power;
  for (const s of B.furniture) if (fdef(s)?.station === 'sensor' && [...w.players.values()].some(p => p.state !== 'dead' && p.m.room === 'hub' && dist(p.m.x, p.m.z, s.x, s.z) <= REACH)) w.sensed.set(s.uid, w.time);
  const gens: { f: FurnitureSave; out: number; burn: number }[] = [];
  for (const f of B.furniture) {
    const d = fdef(f); if (!d) continue;
    const o = f.cable && !f.cable.damaged && !cutOff(w, f) ? feed(w, f) : undefined;
    if (d.capacity) cap += d.capacity * (0.5 + 0.5 * f.condition) * (o ? 1 : 0);
    if (d.generation && f.on && o) { const v = voltage(o.run); if (!d.fuelPerMin) free += d.generation * v; else if ((f.fuel ?? 0) > 0) { const out = d.generation * (0.5 + 0.5 * f.condition) * v; gens.push({ f, out, burn: d.fuelPerMin }); able += out; } }
    if (d.draw && f.on && o && !resting(w, f)) draw += d.draw;
  }
  // the relay rests the engines on a full bank and pulls the cord again when it runs low
  if (!B.furniture.some(f => f.on && fdef(f)?.station === 'starter')) P.held = false; else if (P.stored >= cap * 0.97) P.held = true; else if (P.stored <= cap * 0.35) P.held = false;
  if (!B.furniture.some(f => f.on && fdef(f)?.station === 'shedder')) P.shed = false; else if (P.stored <= cap * 0.25) P.shed = true; else if (P.stored >= cap * 0.5) P.shed = false;
  // nobody needs more than the base is using once the bank is full: the engines idle down, but never below a quarter
  const load = !able || P.held ? 0 : P.stored < cap * 0.985 ? 1 : clamp((draw - free) / able, 0.1, 1), gen = free + able * load; P.burn = 0;
  for (const g of gens) { if (!load) break; P.burn += g.burn * load; g.f.fuel = Math.max(0, g.f.fuel! - g.burn * load * min); if (g.f.fuel === 0) { w.all({ e: 'toast', text: 'The generator coughs and stops. No fuel.', tone: 'bad' }); w.touchBase(); } }
  P.capacity = cap; P.generation = gen; P.draw = draw; P.stored = clamp(P.stored + (gen - draw) * min, 0, cap);
  P.state = P.stored <= 0 && draw > gen ? 'blackout' : !main ? 'ok' : draw > gen + 0.01 && !P.held ? 'brownout' : 'ok';
  if (P.state !== before && dt > 0) {
    if (P.state === 'blackout') { w.all({ e: 'sound', key: 'power_down' }); w.all({ e: 'toast', text: 'Blackout. The fridge goes quiet.', tone: 'bad' }); w.breachAt = w.time + w.rng.range(50, 160); }
    else if (before === 'blackout') { w.all({ e: 'sound', key: 'power_up' }); w.all({ e: 'toast', text: 'Power is back.', tone: 'good' }); }
  }
  let changed = P.state !== before || was !== [P.held, P.shed].join(); if (changed && dt > 0 && gens.length && was.split(',')[0] !== String(P.held)) w.sound('generator', 'hub', gens[0]!.f.x, gens[0]!.f.z);
  for (const f of B.furniture) {
    const s = working(w, f), old = w.powered.get(f.uid);
    if (!old || old.powered !== s.powered || Math.abs(old.volt - s.volt) > 0.04) changed = true; w.powered.set(f.uid, s);
    const d = fdef(f); if (!d?.station || !min) continue;
    // slow trickles
    const every = { watercooler: 6, vending: 9, hydroponics: 11 }[d.station as string], max = { watercooler: 3, vending: 2, hydroponics: 3 }[d.station as string];
    if (every && s.powered) { const was = Math.floor(f.stock ?? 0); f.stock = Math.min(max!, (f.stock ?? 0) + (min / every) * s.volt); if (Math.floor(f.stock) !== was) changed = true; }
  }
  // freshness follows the state of the storage it sits in
  for (const [k, c] of Object.entries(w.save.containers)) { const m = storageRate(w, k); for (const it of c.items) setSpoilMult(it, m, w.time); }
  { const m = storageRate(w, 'stash'); for (const it of w.save.stash.items) setSpoilMult(it, m, w.time); }
  // a dark base is not a safe base
  if (P.state === 'blackout' && w.breachAt && w.time > w.breachAt) {
    const shored = B.furniture.filter(f => ['wall', 'door', 'pillar'].includes(fdef(f)?.structure ?? '')).length; // walls and props buy time
    w.breachAt = w.time + w.rng.range(120, 260) * (1 + Math.min(1.5, shored * 0.08));
    if ([...w.players.values()].some(p => p.m.room === 'hub') && w.save.difficulty.aggression > 0) {
      const holder = { rooms: new Map([['hub', w.hub]]), entities: w.breach } as never, e = spawn(w, holder, w.rng.pick(['entity.duller', 'entity.clump']), 'hub', { x: coreRect(B.tier).x1 - 0.6, z: coreRect(B.tier).z1 - 0.6 });
      if (e) { e.hub = true; e.ttl = 40; w.all({ e: 'toast', text: 'Something came in with the dark.', tone: 'eerie' }); w.sound('e_steps', 'hub', e.x, e.z); }
      const cabled = B.furniture.filter(f => f.cable && !f.cable.damaged); if (cabled.length && w.rng.chance(0.7)) { w.rng.pick(cabled).cable!.damaged = true; changed = true; }
    }
  } else if (min && P.state === 'brownout' && w.rng.chance(min * 0.03)) { const c = B.furniture.filter(f => f.cable && !f.cable.damaged && f.uid !== 'f-gen'); if (c.length) { w.rng.pick(c).cable!.damaged = true; changed = true; w.all({ e: 'toast', text: 'A cable shorts out somewhere behind the furniture.', tone: 'warn' }); } }
  if (w.time > w.save.economy.refreshAt && min) rollCatalog(w);
  if (changed) w.touchBase(); else if (min && Math.floor(w.time) % 10 === 0) w.baseRev++;
  if (min) w.dirty = true;
}
export function storageRate(w: World, key: string): number {
  const D = w.save.difficulty.spoilage; if (key === 'stash') return SPOIL.shelf * D;
  const f = w.save.base.furniture.find(f => f.uid === key), kind = f && fdef(f)?.storage?.kind;
  if (!f || !kind || kind === 'general' || kind === 'shelf') return SPOIL.shelf * D;
  const s = working(w, f); if (!s.powered || f.condition < 0.15) return SPOIL.broken * D;
  const best = kind === 'freezer' ? SPOIL.freezer : SPOIL.fridge; // a starved compressor drifts back toward room temperature
  return (best + (SPOIL.shelf - best) * clamp((1 - s.volt) * 1.4)) * D;
}
export function comfort(w: World): number { let s = 0; const seen = new Set<string>(); for (const f of w.save.base.furniture) { const d = fdef(f); if (!d?.sanity || seen.has(f.itemId)) continue; if (d.draw && !w.powered.get(f.uid)?.powered) continue; seen.add(f.itemId); s += d.sanity; } s += finishComfort(w.save.base.finish, w.save.base.lift); return Math.min(0.6, s / 60); }

// ------------------------------------------------------------------ furniture
export function install(w: World, p: Player, x: number, z: number, rot: number): boolean {
  const c = p.carrying!, d = itemDef(c.itemId)?.furniture; if (!d) return true;
  const fix = fixtureOf(c.itemId); if (fix) return place(w, p, fix, x, z, rot);
  const f: FurnitureSave = { uid: w.uid(), itemId: c.itemId, x, z, rot, condition: c.condition, on: true, cable: null, ...(c.fuel !== undefined ? { fuel: c.fuel } : d.fuelCap ? { fuel: 0 } : {}), ...(c.stock ? { stock: c.stock } : {}) };
  if (!settle(w, f)) { w.toast(p, 'It will not fit there.', 'warn'); return false; }
  w.save.base.furniture.push(f); if (d.storage) w.save.containers[f.uid] = c.contents ?? { w: d.storage.w, h: d.storage.h, items: [] };
  refresh(w); tickPower(w, 0); w.touchBase(); w.sound('drop', 'hub', f.x, f.z); w.save.stats.hauled = (w.save.stats.hauled ?? 0) + 1;
  if (d.draw || d.generation || d.capacity) w.toast(p, 'Installed. Now run a cord from it to an outlet.', 'info'); else w.toast(p, 'Installed.', 'good');
  return true;
}
/** Set down one of the base's own fixtures. */
function place(w: World, p: Player, k: Fixture, x: number, z: number, rot: number): boolean {
  const f: FurnitureSave = { uid: k, itemId: FIXTURES[k], x, z, rot, condition: 1, on: true, cable: null }; if (!settle(w, f)) { w.toast(p, 'It will not fit there.', 'warn'); return false; }
  (w.save.base.fixtures ??= {})[k] = { x: f.x, z: f.z, rot: f.rot }; if (fixtureOf(p.carrying?.itemId) === k) p.carrying = null; refit(w); w.touchBase(); w.sound('drop', 'hub', f.x, f.z); return true;
}
function carryOff(w: World, p: Player, k: Fixture) { w.haul(p, FIXTURES[k], 1, () => { if (!w.hub.props.some(q => q.kind === k)) return false; for (const q of w.players.values()) if (k === 'fix_stash' && q.open === 'c:stash') w.closeBox(q); return true; }); }
const itemF = (id: string) => itemDef(id)?.furniture;
/** Find the nearest legal placement around the requested one. */
function settle(w: World, f: FurnitureSave): boolean {
  const d = fdef(f)!, r = w.hub; Object.assign(f, snapPlacement(d, f.x, f.z, f.rot)); const ok = (x: number, z: number) => {
    const o = furnitureObb({ x, z, rot: f.rot }, d), c = Math.abs(Math.cos(f.rot)), s = Math.abs(Math.sin(f.rot)), ex = o.hw * c + o.hd * s, ez = o.hw * s + o.hd * c;
    if (!hubFits(w.save.base, x, z, ex, ez)) return false;
    const up = furnitureTop(w.save.base.furniture, itemF, d, x, z, f.uid); if (up) return !crowded(w.save.base.furniture, itemF, d, x, z, f.uid);
    if (!furnitureSolid(d)) return !(d.structure === 'floor' && w.save.base.furniture.some(q => q.uid !== f.uid && fdef(q)?.structure === 'floor' && Math.abs(q.x - x) < 1.9 && Math.abs(q.z - z) < 1.9));
    if (Math.abs(x) < 0.95 + ex && z - ez < -r.d / 2 + 1.4) return false; // keep the threshold clear
    const box = (a: { x: number; z: number; hw: number; hd: number; rot: number }) => { const c = Math.abs(Math.cos(a.rot)), s = Math.abs(Math.sin(a.rot)); return { x: a.x, z: a.z, ex: a.hw * c + a.hd * s, ez: a.hw * s + a.hd * c }; };
    const others = [...w.save.base.furniture.filter(q => q.uid !== f.uid && fdef(q) && furnitureSolid(fdef(q)!) && !furnitureTop(w.save.base.furniture, itemF, fdef(q), q.x, q.z, q.uid) && !(d.structure && fdef(q)!.structure && !(q.x === x && q.z === z && Math.abs(Math.sin(q.rot - f.rot)) < 0.1))).flatMap(q => furnitureObbs(q, fdef(q)!).map(box)), ...r.props.filter(q => q.kind !== f.uid).map(q => box({ x: q.x, z: q.z, hw: propDef(q.kind).w / 2, hd: propDef(q.kind).d / 2 + 0.25, rot: q.rot }))];
    return !others.some(b => Math.abs(b.x - x) < b.ex + ex - 0.03 && Math.abs(b.z - z) < b.ez + ez - 0.03);
  };
  if (d.structure) return ok(f.x, f.z); // structure goes exactly where you put it or not at all
  for (let R = 0; R <= 2.4; R += 0.2) for (let a = 0; a < (R ? 16 : 1); a++) { const x = f.x + Math.cos((a * Math.PI) / 8) * R, z = f.z + Math.sin((a * Math.PI) / 8) * R; if (ok(x, z)) { f.x = Math.round(x * 100) / 100; f.z = Math.round(z * 100) / 100; return true; } }
  return false;
}
export function addOutlet(w: World, p: Player): boolean {
  if (p.m.room !== 'hub') { w.toast(p, 'Outlets go in at the base.', 'warn'); return false; }
  const o: OutletSave = { id: `outlet-${w.uid()}`, x: Math.round(p.m.x * 10) / 10, z: Math.round(p.m.z * 10) / 10, kind: 'strip' }; w.save.base.outlets.push(o); w.touchBase(); w.sound('plug', 'hub', o.x, o.z); w.toast(p, 'Outlet strip installed.', 'good'); return true;
}
export function fixture(w: World, p: Player, kind: string, alt = false) {
  if (alt && isFixture(kind)) { carryOff(w, p, kind); return; }
  if (kind === 'fix_breakers' && (alt || !w.save.base.boxOpen)) { doorOf(w, p, !alt); return; } // first the door, then what is behind it
  const s = { fix_selector: 'selector', fix_terminal: 'terminal', fix_archive: 'archive', fix_stash: 'stash', fix_breakers: 'breakers' }[kind]; if (!s) return;
  if (s === 'terminal' && (w.power.state === 'blackout' || w.save.base.breakers?.includes('main'))) { w.toast(p, 'The terminal is dead.', 'warn'); return; }
  p.station = s; if (s === 'stash') { p.open = 'c:stash'; w.touchInv(p); } w.emit(p, { e: 'sound', key: s === 'terminal' ? 'terminal' : s === 'archive' ? 'page' : 'click' });
}
/** Swing the breaker box open or shut. Shutting it takes everybody's hands out of it. */
function doorOf(w: World, p: Player, open: boolean) {
  if (!!w.save.base.boxOpen === open) return; w.save.base.boxOpen = open; w.sound(open ? 'open_container' : 'clank', 'hub', p.m.x, p.m.z, 0.5);
  if (!open) for (const q of w.players.values()) if (q.station === 'breakers') q.station = null; w.touchBase();
}
/** Flip something at the breaker box. */
export function breaker(w: World, p: Player, id: string, on: boolean) {
  if (p.station !== 'breakers' || p.m.room !== 'hub') return; if (id === 'door') { doorOf(w, p, on); return; } const B = w.save.base, f = B.furniture.find(f => f.uid === id);
  if (f) { if (!wired(fdef(f))) return; f.on = on; } else if (id === 'main' || B.outlets.some(o => o.id === id)) { const s = new Set(B.breakers ?? []); if (on) s.delete(id); else s.add(id); B.breakers = [...s].filter(x => x === 'main' || B.outlets.some(o => o.id === x)); } else return;
  w.sound(id === 'main' ? (on ? 'power_up' : 'power_down') : 'click', 'hub', p.m.x, p.m.z); tickPower(w, 0); w.touchBase();
}
const at = (p: Player, x: number, z: number, m = 2.9) => dist(p.m.x, p.m.z, x, z) < m;
const wired = (d: ReturnType<typeof fdef>) => !!(d?.draw || d?.generation || d?.capacity);
const used = (w: World, o: OutletSave) => plugsIn(w.save.base.furniture, ends(w), o.id);
const free = (w: World, o: OutletSave) => used(w, o) < OUTLET_PLUGS[o.kind];
/** A cord whose other end is no longer in anything goes back to the stash, and lets go of whatever was plugged into it. */
export function tidyLeads(w: World) {
  const B = w.save.base; if (!B.leads?.length) return;
  for (let gone = true; gone;) { gone = false; for (const l of B.leads) if (!endOf(w, l.from ?? '')) { B.leads.splice(B.leads.indexOf(l), 1); for (const f of B.furniture) if (f.cable?.outlet === l.id) unplug(w, f); if (l.itemId && ITEMS.has(l.itemId)) insert(w.save.stash, itemDef, w.make(l.itemId), w.time, () => w.uid()); gone = true; break; } }
}
/** Put the free end down here. The cord stays in whatever its first end is in. */
function lay(w: World, p: Player) {
  const c = p.cord!, e = endOf(w, c.uid), it = [p.g.hands, ...w.packs(p).flatMap(q => q.items)].find(i => i?.itemId === c.cable); p.cord = null; if (!e || !it) return; const B = w.save.base, machine = 'uid' in e;
  let x = p.m.x - Math.sin(p.m.yaw) * 0.6, z = p.m.z - Math.cos(p.m.yaw) * 0.6; if (!hubFits(B, x, z, 0.12, 0.12)) { x = p.m.x; z = p.m.z; } const d = dist(x, z, e.x, e.z), max = c.length * 0.98; if (d > max) { x = e.x + ((x - e.x) * max) / d; z = e.z + ((z - e.z) * max) / d; }
  const tops = B.furniture.flatMap(f => { const q = fdef(f); return q ? [{ kind: q.prop, x: f.x, z: f.z, rot: f.rot }] : []; }), y = topAt(tops, x, z);
  (B.leads ??= []).push({ id: `lead-${w.uid()}`, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, ...(y ? { y } : {}), kind: machine ? 'plug' : /extension/.test(c.cable) ? 'lead' : 'single', from: c.uid, itemId: c.cable, length: c.length });
  w.useUp(p, it); w.touchBase(); w.sound('plug', 'hub', x, z); w.toast(p, machine ? 'You put the plug down. It is not in anything yet.' : 'You put the end down. Other cords can plug into it.');
}
/** Pick a free end up again, still attached at the far side. */
function lift(w: World, p: Player, l: OutletSave) {
  const n = used(w, l); if (n) return w.toast(p, `Unplug what is in it first: ${[...w.save.base.furniture.filter(f => f.cable?.outlet === l.id).map(f => nameOf(f.itemId)), ...ends(w).filter(o => o.from === l.id).map(o => nameOf(o.itemId ?? ''))].join(', ').toLowerCase()}.`, 'warn');
  if ([...w.players.values()].some(q => q.cord?.uid === l.id)) return w.toast(p, 'Someone is plugging into that.', 'warn');
  const B = w.save.base; B.leads!.splice(B.leads!.indexOf(l), 1); takeBack(w, p, l.itemId!); w.touchBase(); w.sound('plug', 'hub', l.x, l.z); const c = inHand(p); if (c && l.from) p.cord = { uid: l.from, cable: c.id, length: c.length };
}
interface Lead { id: string; uid: string; length: number; count: number }
/** The cords someone has on them, shortest first. The stash does not count: to use a cord you have to be holding one. */
const leads = (w: World, p: Player): Lead[] => { const m = new Map<string, Lead>(); for (const it of [p.g.hands, ...w.packs(p).flatMap(c => c.items)]) { const c = it && itemDef(it.itemId)?.cable; if (!it || !c) continue; const l = m.get(it.itemId); if (l) l.count += it.count; else m.set(it.itemId, { id: it.itemId, uid: it.uid, length: c.length, count: it.count }); } return [...m.values()].sort((a, b) => a.length - b.length); };
const inHand = (p: Player) => { const h = p.g.hands, c = h && itemDef(h.itemId)?.cable; return h && c ? { id: h.itemId, length: c.length } : null; };
const hold = (w: World, p: Player, l: Lead) => { if (p.g.hands?.itemId !== l.id) w.equip(p, l.uid, true); return p.g.hands?.itemId === l.id; };
const nameOf = (id: string) => itemDef(id)?.name ?? 'thing';
/** Where the fixed end of a held cord is: a machine or an outlet. */
const endOf = (w: World, id: string) => w.save.base.furniture.find(f => f.uid === id) ?? ends(w).find(o => o.id === id);
/** A cord comes back to whoever pulled it out, into the hand if they are wiring. */
function takeBack(w: World, p: Player, itemId: string) {
  const h = p.g.hands; if (h?.itemId === itemId && h.count < (itemDef(itemId)?.maxStack ?? 1)) { h.count++; w.touchInv(p); return; }
  if (h?.itemId === itemId) { w.give(p, w.make(itemId)); return; }
  if (h) w.unequip(p, true); p.g.hands = w.make(itemId); w.touchInv(p);
}
/** Wiring by hand. The cord is the one in your hand: click one end in, walk, click the other end in. Either end can go first. */
export function cord(w: World, p: Player, t: Target | null, next = 0, grab = true) {
  if (p.m.room !== 'hub' || p.state !== 'alive' || p.carrying) return; const B = w.save.base, say = (s: string, tone: 'info' | 'good' | 'warn' = 'info') => w.toast(p, s, tone), snd = (x: number, z: number) => w.sound('plug', 'hub', x, z);
  if (next) {
    const l = leads(w, p); if (!l.length) return say('You are not carrying a cord.', 'warn'); if (l.length < 2) return say(`${nameOf(l[0]!.id)} is the only kind of cord on you.`);
    const e = p.cord && endOf(w, p.cord.uid), far = e ? dist(e.x, e.z, p.m.x, p.m.z) : 0, at0 = l.findIndex(c => c.id === inHand(p)?.id);
    for (let i = 1; i <= l.length; i++) { const c = l[(((at0 < 0 ? (next > 0 ? -1 : 0) : at0) + next * i) % l.length + l.length) % l.length]!; if (c.id === inHand(p)?.id || c.length + 0.9 < far) continue; if (hold(w, p, c) && p.cord) p.cord = { uid: p.cord.uid, cable: c.id, length: c.length }; return; }
    return say('Your other cords are too short to reach from here.', 'warn');
  }
  if (!t && p.cord) { const o = ends(w).filter(o => free(w, o)).sort((a, b) => dist(a.x, a.z, p.m.x, p.m.z) - dist(b.x, b.z, p.m.x, p.m.z))[0]; if (o && o.id !== p.cord.uid && B.furniture.some(f => f.uid === p.cord!.uid) && dist(o.x, o.z, p.m.x, p.m.z) < 0.9) t = { kind: 'outlet', id: o.id }; } // close enough counts
  const f = t?.kind === 'furniture' ? B.furniture.find(f => f.uid === t!.id) : undefined, o = t?.kind === 'outlet' ? ends(w).find(o => o.id === t!.id) : undefined;
  const off = () => { p.cord = null; snd(p.m.x, p.m.z); say('You take the cord back off.'); }; if (p.cord && t?.id === p.cord.uid) return off();
  if (f ? !at(p, f.x, f.z, 3.6) : o ? !at(p, o.x, o.z) : !p.cord) return;
  if (p.cord) {
    if (!f && !o) return lay(w, p); if (o?.kind === 'plug') return say('That is the plug of something else. It needs a socket too.', 'warn');
    const from = B.furniture.find(q => q.uid === p.cord!.uid); if (o && !from) return say('This cord is already plugged in. Its other end goes in a machine, or put it down and plug things into it.', 'warn'); if (f && from) return say('That end is already in a machine. The other end goes in an outlet.', 'warn');
    if (f && !wired(fdef(f))) return say('That does not use power.', 'warn');
    const m = f ?? from, q = o ?? ends(w).find(q => q.id === p.cord!.uid); if (!m || !q) { p.cord = null; return; } return join(w, p, m, q, p.cord.cable, say);
  }
  if (f && !wired(fdef(f))) return say('That does not use power.');
  if (o?.from && (o.kind === 'plug' || grab)) return lift(w, p, o);
  const loose = f && B.leads?.find(l => l.from === f.uid); if (loose) return lift(w, p, loose);
  if (f?.cable?.damaged) { if (!spend(w, p, { 'item.component.wiring': 1 })) return say('The cord is burnt through. Splicing it takes 1 wiring.', 'warn'); f.cable.damaged = false; tickPower(w, 0); w.touchBase(); snd(f.x, f.z); return say('Spliced.', 'good'); }
  const end = (f?.uid ?? o?.id)!, spot = (f ?? o)!; if ([...w.players.values()].some(q => q !== p && q.cord?.uid === end && f)) return say('Someone is already wiring that.', 'warn');
  if (f?.cable) { const id = f.cable.itemId; f.cable = null; takeBack(w, p, id); tickPower(w, 0); w.touchBase(); const c = inHand(p); if (c) p.cord = { uid: f.uid, cable: c.id, length: c.length }; snd(f.x, f.z); return say(`Unplugged. The loose end of the ${nameOf(id).toLowerCase()} is in your hand.`); }
  if (o && !free(w, o)) return say('Every socket here is taken.', 'warn');
  // with a cord in hand that is the one; otherwise the shortest you carry that will do
  const all = leads(w, p); if (!all.length) { const s = w.save.stash.items.find(i => itemDef(i.itemId)?.cable); return say(`You need a cord on you for that. ${s ? 'There is one in the stash.' : 'The terminal sells them, and the workbench makes them.'}`, 'warn'); }
  if (!inHand(p)) { const gap = Math.min(...(f ? ends(w).filter(q => free(w, q)) : B.furniture.filter(q => !q.cable && wired(fdef(q)))).map(q => dist(q.x, q.z, spot.x, spot.z))); if (!hold(w, p, all.find(c => c.length >= gap) ?? all.at(-1)!)) return; }
  const c = inHand(p)!; p.cord = { uid: end, cable: c.id, length: c.length }; snd(spot.x, spot.z);
}
/** Both ends in. The cord leaves the hand for good, until somebody pulls it out. */
function join(w: World, p: Player, f: FurnitureSave, o: OutletSave, cable: string, say: (s: string, tone?: 'info' | 'good' | 'warn') => void) {
  const h = p.g.hands, len = itemDef(cable)?.cable?.length ?? 0, gap = dist(f.x, f.z, o.x, o.z); if (h?.itemId !== cable) { p.cord = null; return; }
  if (f.cable) return say('That already has a cord. Unplug it first.', 'warn'); if (used(w, o) >= OUTLET_PLUGS[o.kind]) return say('Every socket here is taken.', 'warn');
  if (gap > len) return say(`It is ${gap.toFixed(1)} metres between them and this cord is ${len}.${leads(w, p).some(l => l.length >= gap) ? ' Scroll to a longer one.' : ' You need a longer one.'}`, 'warn');
  w.useUp(p, h); f.cable = { itemId: cable, outlet: o.id, length: len, damaged: false }; f.on = true; p.cord = null; tickPower(w, 0); w.touchBase(); w.sound('plug', 'hub', o.x, o.z);
  const d = fdef(f), live = w.powered.get(f.uid), n = itemDef(f.itemId)?.name ?? 'It'; say(d?.generation ? `${n} plugged in. It feeds the base now.` : live?.powered ? (live.volt < 0.7 ? `${n} is running, but the long cord is costing it.` : `${n} is running.`) : `${n} plugged in. No power yet.`, live?.powered || d?.generation ? 'good' : 'warn'); if (d?.draw && !live?.powered && w.power.state === 'ok' && voltage(feed(w, f)?.run ?? 0) <= 0.4) say('There is too much cord between it and the wall. Barely anything arrives.', 'warn');
}
/** Whatever cord is in the hand is the one being laid. Take up something else, or walk past its length, and its end is left lying there. */
export function tickCord(w: World, p: Player) {
  const e = endOf(w, p.cord!.uid), c = inHand(p); if (!e || p.m.room !== 'hub' || p.state !== 'alive') { p.cord = null; return; } if (!c || p.carrying) return lay(w, p);
  if (c.id !== p.cord!.cable) p.cord = { uid: p.cord!.uid, cable: c.id, length: c.length };
  if (dist(p.m.x, p.m.z, e.x, e.z) > c.length + 0.9) { w.toast(p, `The ${nameOf(c.id).toLowerCase()} is only ${c.length} metres.`, 'warn'); lay(w, p); }
}
export function interact(w: World, p: Player, t: Target, alt: boolean) {
  if ((p.cord && !alt) || t.kind === 'outlet') { cord(w, p, t, 0, !inHand(p)); return; }
  if (t.kind !== 'furniture') return;
  const f = w.save.base.furniture.find(f => f.uid === t.id), d = f && fdef(f); if (!f || !d || !at(p, f.x, f.z, 3.6)) return;
  if (alt) { pickup(w, p, f); return; }
  if (inHand(p) && wired(d) && !f.cable) { cord(w, p, t); return; }
  const live = w.powered.get(f.uid)?.powered ?? true, G = p.g;
  if (d.fuelCap) { const can = findBy(w, p, i => (itemDef(i)?.fuel ?? 0) > 0); if (can && (f.fuel ?? 0) < d.fuelCap - 1) { w.act(p, 'Refuelling', 2.5, () => { f.fuel = Math.min(d.fuelCap!, (f.fuel ?? 0) + (itemDef(can.it.itemId)?.fuel ?? 10)); w.consume(can.c, can.it); w.touchInv(p); w.touchBase(); w.sound('generator', 'hub', f.x, f.z); }); } else { f.on = !f.on; w.touchBase(); w.sound('click', 'hub', f.x, f.z); w.toast(p, f.on ? `Running. Fuel ${Math.round(f.fuel ?? 0)}/${d.fuelCap}.` : 'Shut off.'); } return; }
  if (d.storage) { p.open = `c:${f.uid}`; p.station = d.station === 'research' ? null : p.station; w.save.containers[f.uid] ??= { w: d.storage.w, h: d.storage.h, items: [] }; w.touchInv(p); w.sound('open_container', 'hub', f.x, f.z, 0.5); return; }
  const need = () => { if (!live) { w.toast(p, 'No power.', 'warn'); return false; } return true; };
  const vend = (ids: string[]) => { if ((f.stock ?? 0) < 1) { w.toast(p, live ? 'Nothing yet.' : 'No power.', 'info'); return; } f.stock! -= 1; w.give(p, w.make(w.rng.pick(ids.filter(i => ITEMS.has(i))))); w.sound('pickup', 'hub', f.x, f.z); };
  switch (d.station) {
    case 'bench': p.station = 'bench'; return;
    case 'stove': if (need()) p.station = 'stove'; return;
    case 'bed': w.act(p, 'Resting', 12, () => { G.sanity = Math.min(100, G.sanity + 30 * (0.5 + 0.5 * f.condition)); G.health = Math.min(100, G.health + 12); p.stamina = 100; G.food = Math.max(0, G.food - 2); w.toast(p, 'You sleep. You do not remember of what.', 'good'); }); return;
    case 'watercooler': vend(['item.water.clean_bottle']); return;
    case 'vending': vend(['item.food.chips', 'item.food.candy_bar', 'item.food.crackers', 'item.food.granola_bar']); return;
    case 'hydroponics': vend(['item.food.greens', 'item.food.greens', 'item.food.apple', 'item.food.mushroom']); return;
    case 'purifier': { if (!need()) return; const q = find(w, p, 'item.water.dirty_bottle'); if (!q) { w.toast(p, 'No dirty water to run through it.', 'info'); return; } w.act(p, 'Filtering', 4, () => { const n = q.it.count; w.consume(q.c, q.it, n); w.give(p, w.make('item.water.clean_bottle', n), { stashFirst: true }); }); return; }
    case 'compost': return;
    case 'shower': if (need()) w.act(p, 'Showering', 9, () => { G.sick = 0; G.sanity = Math.min(100, G.sanity + 18); w.toast(p, 'Clean, or close to it.', 'good'); }); return;
    case 'map': w.toast(p, 'You move one pin and feel better.', 'info'); G.sanity = Math.min(100, G.sanity + 2); return;
    case 'switch': { const l = w.save.base.furniture.filter(q => isLamp(fdef(q)) && dist(q.x, q.z, f.x, f.z) <= REACH), on = !l.some(q => q.on); for (const q of l) q.on = on; w.sound('click', 'hub', f.x, f.z); tickPower(w, 0); w.touchBase(); if (!l.length) w.toast(p, 'No lamps within reach of this switch.', 'info'); return; }
    case 'sensor': case 'starter': case 'shedder': f.on = !f.on; w.sound('click', 'hub', f.x, f.z); tickPower(w, 0); w.touchBase(); w.toast(p, `${itemDef(f.itemId)!.name} ${f.on ? 'on' : 'off'}.`); return;
    case 'crank': if (p.stamina < 25) { w.toast(p, 'Your legs are done. Catch your breath.', 'warn'); return; } w.act(p, 'Pedalling', 9, () => { w.power.stored = Math.min(w.power.capacity, w.power.stored + 9); p.stamina = Math.max(0, p.stamina - 45); G.food = Math.max(0, G.food - 1.5); G.water = Math.max(0, G.water - 2); w.sound('generator', 'hub', f.x, f.z, 0.4); w.touchBase(); }); return;
    default: if (d.draw || d.light) { f.on = !f.on; w.touchBase(); w.sound('click', 'hub', f.x, f.z); tickPower(w, 0); }
      else if (d.station === 'seat') w.act(p, 'Sitting for a minute', 5, () => { G.sanity = Math.min(100, G.sanity + 6); p.stamina = 100; });
  }
}
const findBy = (w: World, p: Player, ok: (id: string) => boolean) => [...w.packs(p), w.save.stash].flatMap(c => c.items.map(it => ({ c, it }))).find(q => ok(q.it.itemId));
const find = (w: World, p: Player, id: string) => [...w.packs(p), w.save.stash, ...Object.values(w.save.containers)].flatMap(c => c.items.map(it => ({ c, it }))).find(q => q.it.itemId === id);
function pickup(w: World, p: Player, f: FurnitureSave) {
  if (w.save.containers[f.uid]?.items.length) { w.toast(p, 'Empty it first.', 'warn'); return; }
  w.haul(p, f.itemId, f.condition, () => { const i = w.save.base.furniture.indexOf(f); if (i < 0) return false; unplug(w, f, p); w.save.base.furniture.splice(i, 1); delete w.save.containers[f.uid]; refresh(w); w.touchBase(); for (const q of w.players.values()) if (q.open === `c:${f.uid}`) w.closeBox(q); return true; }, { ...(f.fuel !== undefined ? { fuel: f.fuel } : {}), ...(f.stock ? { stock: f.stock } : {}) });
}
function unplug(w: World, f: FurnitureSave, p?: Player) {
  const back = (id: string) => { if (!ITEMS.has(id)) return; if (p) { w.give(p, w.make(id)); w.toast(p, `You have the ${nameOf(id).toLowerCase()} back.`); } else insert(w.save.stash, itemDef, w.make(id), w.time, () => w.uid()); };
  const B = w.save.base, l = B.leads?.find(l => l.from === f.uid); if (l) { B.leads!.splice(B.leads!.indexOf(l), 1); back(l.itemId ?? ''); } // its plug was lying loose
  if (!f.cable) return; if (!f.cable.damaged) back(f.cable.itemId); f.cable = null;
}

// ------------------------------------------------------------------ stock helpers
const pools = (w: World, p: Player) => [w.save.stash, ...Object.values(w.save.containers), ...w.packs(p)];
export const have = (w: World, p: Player, id: string) => pools(w, p).reduce((a, c) => a + countOf(c, id), 0);
export function spend(w: World, p: Player, cost: Record<string, number>): boolean {
  if (Object.entries(cost).some(([id, n]) => have(w, p, id) < n)) return false;
  for (const [id, n] of Object.entries(cost)) { let left = n; for (const c of pools(w, p)) left -= takeCount(c, id, left); }
  w.touchInv(p); w.touchBase(); return true;
}
/** Never for sale: found, earned or made, or not at all. */
const UNSOLD = /kalthoff|relay|greek_fire|blank_key|component\.brass|marksman|fixture\./, PRICE = { common: 3.5, uncommon: 4, rare: 4.5, epic: 5, anomalous: 0 } as const, OFTEN = { common: 0.95, uncommon: 0.75, rare: 0.42, epic: 0.16, anomalous: 0 } as const;
const SOLD = new Set(['food', 'water', 'medical', 'power', 'tool', 'weapon', 'ammo', 'pack', 'gear', 'cable', 'tech', 'component', 'junk', 'furniture']);
/** What the terminal asks for one of these, if it deals in them at all. */
export const askingPrice = (i: ItemDef): number => i.requisition?.rcCost ?? (i.unique || i.rarity === 'anomalous' || i.key || i.blueprint || i.furniture?.build || !SOLD.has(i.category) || i.value <= 0 || UNSOLD.test(i.id) ? 0 : Math.max(3, Math.round(i.value * PRICE[i.rarity])));
/** A full catalogue: most ordinary things most of the time, good things now and then, and a few bargains. */
export function rollCatalog(w: World) {
  const E = w.save.economy; E.catalog = [];
  for (const i of ITEMS.values()) {
    const q = i.requisition, cost = askingPrice(i); if (!cost || !w.rng.chance(q ? Math.min(0.95, 0.3 + q.rarityWeight / 50) : OFTEN[i.rarity])) continue;
    const many = i.category === 'ammo' ? i.maxStack : i.stackable ? 6 : i.rarity === 'common' ? 3 : 1; E.catalog.push({ itemId: i.id, cost, stock: w.rng.int(Math.max(1, Math.ceil(many / 3)), Math.max(many, q?.stock ?? 1)), ...(q?.blueprint ? { blueprint: q.blueprint } : {}), ...(q?.components ? { components: q.components } : {}) });
  }
  for (let n = w.rng.int(5, 8); n > 0 && E.catalog.length; n--) { const s = w.rng.pick(E.catalog); if (s.was || s.cost < 8) continue; const c = Math.max(itemDef(s.itemId)!.value + 1, Math.round(s.cost * w.rng.range(0.55, 0.75))); if (c < s.cost) { s.was = s.cost; s.cost = c; } } w.catRev++;
  for (const k of Object.keys(E.submitted)) { E.submitted[k] = Math.floor(E.submitted[k]! / 2); if (!E.submitted[k]) delete E.submitted[k]; }
  E.refreshAt = w.time + 1200; w.touchBase();
}
// ------------------------------------------------------------------ research
export function document(w: World, id: string, level: 1 | 2, p?: Player): number {
  const R = w.save.research, a = ARCHIVE.get(id); if (!a) return 0;
  const cur = (R.archive[id] ??= { level: 0, at: w.time, shots: 0 }); cur.shots++;
  let rp = 0;
  if (level > cur.level) { rp = level === 2 ? a.rp - (cur.level === 1 ? Math.round(a.rp * 0.3) : 0) : Math.round(a.rp * 0.3); cur.level = level; cur.at = w.time; const ev = { e: 'doc' as const, archiveId: id, level, rp, title: a.title }; if (a.category === 'resource' && p) w.emit(p, ev); else w.all(ev); }
  else rp = Math.floor(a.rp * 0.12 * Math.pow(0.5, cur.shots - 2)); // repeats dry up fast
  R.rp += rp;
  for (const m of MILESTONES) if (!R.milestones.includes(m.id)) {
    const n = Object.entries(R.archive).filter(([k, v]) => v.level === 2 && (m.category === 'any' || ARCHIVE.get(k)?.category === m.category)).length;
    if (n >= m.count) { R.milestones.push(m.id); R.rp += m.rp; if (m.reward && ITEMS.has(m.reward) && !itemDef(m.reward)!.carryItem) insert(w.save.stash, itemDef, w.make(m.reward), w.time, () => w.uid()); w.all({ e: 'milestone', text: `${m.text} +${m.rp} RP` }); }
  }
  w.touchBase(); return rp;
}
const recorders = (w: World, p: Player) => [p.g.hands, ...pools(w, p).flatMap(c => c.items)].filter((i): i is ItemStack => !!i?.shots?.length);
function develop(w: World, p: Player) {
  const devs = recorders(w, p); if (!devs.length) { w.toast(p, 'No footage to go through.', 'info'); return; }
  w.act(p, 'Developing footage', w.save.base.furniture.some(f => fdef(f)?.station === 'research' && fdef(f)?.draw && w.powered.get(f.uid)?.powered) ? 1 : 3, () => {
    let rp = 0, n = 0; for (const d of devs) { for (const s of d.shots ?? []) { const a = ARCHIVE.get(s.subject), e = [...DOC.get(s.subject) ?? []][0]; if (!a) continue; const min = a.category === 'entity' ? e?.minQuality ?? 0.45 : a.category === 'resource' ? 0 : 0.45; const full = s.q >= min && !(e?.needsVideo && s.kind !== 'video'); if (!full && s.q < 0.12) continue; rp += document(w, s.subject, full ? 2 : 1, p); n++; } delete d.shots; }
    w.toast(p, n ? `${n} usable ${n === 1 ? 'record' : 'records'}. +${rp} RP.` : 'All of it is blur.', n ? 'good' : 'warn'); w.touchInv(p); w.touchBase();
  });
}
const DOC = new Map<string, Set<{ needsVideo: boolean; minQuality: number }>>(); for (const e of ENTITIES.values()) (DOC.get(e.doc.archive) ?? DOC.set(e.doc.archive, new Set()).get(e.doc.archive)!).add(e.doc);

// ------------------------------------------------------------------ commands
export function command(w: World, p: Player, c: Command) {
  const S = w.save, R = S.research, f = 'uid' in c && typeof c.uid === 'string' ? S.base.furniture.find(f => f.uid === c.uid) : undefined, bad = (t: string) => { w.toast(p, t, 'warn'); w.emit(p, { e: 'sound', key: 'reject' }); };
  switch (c.t) {
    case 'furniture': {
      if (c.op === 'pickup' && isFixture(c.uid)) { carryOff(w, p, c.uid); return; }
      if (!f) return; const d = fdef(f); if (!d) return;
      if (c.op === 'pickup') pickup(w, p, f);
      if (c.op === 'toggle') { f.on = !f.on; tickPower(w, 0); w.touchBase(); w.sound('click', 'hub', f.x, f.z); }
      if (c.op === 'unplug') { unplug(w, f, p); tickPower(w, 0); w.touchBase(); }
      if (c.op === 'repair') { if (f.cable?.damaged) { if (!spend(w, p, { 'item.component.wiring': 1 })) return bad('Needs 1 wiring for the cable.'); f.cable.damaged = false; w.sound('plug', 'hub', f.x, f.z); } else if (f.condition < 0.99) { if (!spend(w, p, { 'item.component.scrap': 2, ...(d.draw ? { 'item.component.wiring': 1 } : {}) })) return bad(`Needs 2 scrap${d.draw ? ' and 1 wiring' : ''}.`); f.condition = Math.min(1, f.condition + 0.35); w.sound('craft', 'hub', f.x, f.z); } tickPower(w, 0); w.touchBase(); }
      if (c.op === 'upgrade') {
        const next = d.upgrade ? itemDef(d.upgrade) : undefined, bd = next?.furniture?.build; if (!next || !bd) return; if (S.base.tier < bd.tier) return bad(`Needs a bigger base: ${HUB_TIERS[bd.tier]!.name}.`); if (bd.blueprint && !R.blueprints.includes(bd.blueprint)) return bad('You need the blueprint.');
        const was = { itemId: f.itemId, x: f.x, z: f.z }; f.itemId = next.id; if (!settle(w, f)) { Object.assign(f, was); return bad('The new one needs more room. Move it first.'); } if (!spend(w, p, bd.cost)) { Object.assign(f, was); return bad('Missing materials.'); }
        f.condition = 1; const st = next.furniture!.storage, old = S.containers[f.uid]; if (st) S.containers[f.uid] = { w: Math.max(st.w, old?.w ?? 0), h: Math.max(st.h, old?.h ?? 0), items: old?.items ?? [] }; if (next.furniture!.fuelCap) f.fuel ??= 0;
        refresh(w); tickPower(w, 0); w.touchBase(); w.sound('craft', 'hub', f.x, f.z);
      }
      if (c.op === 'scrap') { if (S.containers[f.uid]?.items.length) return bad('Empty it first.'); unplug(w, f, p); S.base.furniture.splice(S.base.furniture.indexOf(f), 1); delete S.containers[f.uid]; for (const [id, n] of Object.entries(itemDef(f.itemId)?.salvage ?? { 'item.component.scrap': 2 })) if (ITEMS.has(id)) w.give(p, w.make(id, Math.max(1, Math.round(n * (0.5 + f.condition / 2)))), { stashFirst: true }); refresh(w); tickPower(w, 0); w.touchBase(); w.sound('break', 'hub', f.x, f.z); }
      return;
    }
    case 'nudge': {
      if (isFixture(c.uid)) { if ([c.x, c.z, c.rot].every(Number.isFinite) && !lifted(w).includes(c.uid)) place(w, p, c.uid, c.x, c.z, c.rot); return; }
      if (!f || ![c.x, c.z, c.rot].every(Number.isFinite)) return; const old = { x: f.x, z: f.z, rot: f.rot }; Object.assign(f, { x: c.x, z: c.z, rot: c.rot }); if (!settle(w, f)) { Object.assign(f, old); return bad('It will not fit there.'); }
      if (f.cable) { const o = ends(w).find(o => o.id === f.cable!.outlet); if (o && dist(f.x, f.z, o.x, o.z) > f.cable.length) { unplug(w, f, p); w.toast(p, 'Its cord was too short for that and came out.', 'warn'); } } refresh(w); tickPower(w, 0); w.touchBase(); return;
    }
    case 'cord': cord(w, p, c.target, Math.sign(Number(c.next) || 0)); return;
    case 'plug': {
      const o = ends(w).find(o => o.id === c.outlet && o.kind !== 'plug'), len = itemDef(c.cable)?.cable?.length; if (!f || !o || !len) return;
      if (used(w, o) - +(f.cable?.outlet === o.id) >= OUTLET_PLUGS[o.kind]) return bad('That outlet is full.');
      if (dist(f.x, f.z, o.x, o.z) > len) return bad('That cord will not reach.');
      if (f.cable?.itemId === c.cable && !f.cable.damaged) f.cable.outlet = o.id; // its own cord, moved to another socket
      else { const h = p.g.hands?.itemId === c.cable ? p.g.hands : w.packs(p).flatMap(q => q.items).find(i => i.itemId === c.cable); if (!h) return bad('You need that cord on you.'); w.useUp(p, h); unplug(w, f, p); f.cable = { itemId: c.cable, outlet: o.id, length: len, damaged: false }; f.on = true; }
      tickPower(w, 0); w.touchBase(); w.sound('plug', 'hub', f.x, f.z); return;
    }
    case 'terminal': {
      const E = S.economy; if (w.power.state === 'blackout') return bad('The terminal is dead.');
      if (c.op === 'refresh') { if (E.rc < REROLL_COST) return bad('Not enough credit.'); E.rc -= REROLL_COST; rollCatalog(w); w.sound('terminal', 'hub', p.m.x, p.m.z); }
      if (c.op === 'submit') { let rc = 0, refused = 0; for (const u of (c.uids ?? []).slice(0, 80)) { const q = w.findAny(p, String(u)); if (!q) continue; const d = itemDef(q.it.itemId), v = appraise(d, q.it.count, E.submitted[q.it.itemId] ?? 0); if (!d || d.unique || (!v && !d.value)) { refused++; continue; } const wear = q.it.dur !== undefined && (d.weapon || d.device) ? 0.4 + 0.6 * clamp(q.it.dur / (d.weapon?.durability ?? d.device!.charge)) : 1; rc += Math.floor(v * wear); E.submitted[q.it.itemId] = (E.submitted[q.it.itemId] ?? 0) + q.it.count; w.remove(q.c, q.it); }
        E.rc += rc; w.touchInv(p); w.touchBase(); w.emit(p, { e: 'sound', key: rc ? 'coin' : 'reject' }); w.toast(p, `${rc ? `+${rc} RC.` : ''}${refused ? ` ${refused} refused. The screen flickers at ${refused > 1 ? 'them' : 'it'}.` : ''}`.trim() || 'Worth nothing.', rc ? 'good' : 'warn'); }
      if (c.op === 'buy') { const s = E.catalog[c.slot]; if (!s || s.stock <= 0) return bad('Out of stock.'); if (s.blueprint && !R.blueprints.includes(s.blueprint)) return bad('The terminal wants a blueprint for that.'); if (E.rc < s.cost) return bad('Not enough credit.'); if (s.components && !spend(w, p, s.components)) return bad('Missing components.'); E.rc -= s.cost; s.stock--; w.catRev++; w.power.stored = Math.max(0, w.power.stored - 1); w.give(p, w.make(s.itemId), { stashFirst: true }); for (let more = Math.min(98, Math.floor(Number(c.n) || 1) - 1); more > 0 && s.stock > 0 && E.rc >= s.cost && (!s.components || spend(w, p, s.components)); more--) { E.rc -= s.cost; s.stock--; w.give(p, w.make(s.itemId), { stashFirst: true }); } w.touchBase(); w.sound('terminal', 'hub', p.m.x, p.m.z); }
      return;
    }
    case 'salvage': {
      if (!S.base.furniture.some(q => fdef(q)?.station === 'bench') || p.m.room !== 'hub') return bad('You need a workbench or a table.');
      const things = [...new Set(c.uids)].slice(0, 80).map(u => w.findAny(p, String(u))).filter(q => q && takeApart(itemDef(q.it.itemId), q.it)); if (!things.length) return bad('Nothing there comes apart.');
      const n = things.reduce((a, q) => a + q!.it.count, 0); w.act(p, 'Taking apart', Math.min(12, 1 + n * 0.35), () => {
        const out = new Map<string, number>(); for (const q of things) { const now = w.findAny(p, q!.it.uid); if (!now) continue; for (const [id, k] of Object.entries(takeApart(itemDef(now.it.itemId), now.it) ?? {})) out.set(id, (out.get(id) ?? 0) + k); w.remove(now.c, now.it); }
        for (const [id, k] of out) if (ITEMS.has(id)) for (let left = k; left > 0; left -= itemDef(id)!.maxStack) w.give(p, w.make(id, Math.min(left, itemDef(id)!.maxStack)), { stashFirst: true });
        S.stats.salvaged = (S.stats.salvaged ?? 0) + n; w.touchInv(p); w.touchBase(); w.sound('break', 'hub', p.m.x, p.m.z, 0.5); if (out.size) w.toast(p, [...out].map(([id, k]) => `${k} ${nameOf(id).toLowerCase()}`).join(', '), 'good');
      }); return;
    }
    case 'craft': {
      const r = RECIPES.get(c.recipe); if (!r) return;
      if (r.blueprint && !R.blueprints.includes(r.blueprint)) return bad('You need the blueprint.'); const miss = (r.requiresDocs ?? []).find(d => (R.archive[d]?.level ?? 0) < 2); if (miss) return bad(`Document this first: ${ARCHIVE.get(miss)?.title ?? miss}.`);
      if (r.station !== 'hand') { const st = S.base.furniture.find(q => fdef(q)?.station === r.station && (!fdef(q)?.draw || w.powered.get(q.uid)?.powered)); if (!st) return bad(r.station === 'stove' ? 'You need a working stove.' : 'You need a workbench or a table.'); }
      if (Object.entries(r.inputs).some(([id, n]) => have(w, p, id) < n)) return bad('Missing materials.');
      if (r.power && w.power.stored < r.power) return bad('Not enough power.');
      w.act(p, r.station === 'stove' ? `Cooking ${r.name.toLowerCase()}` : `Making ${r.name.toLowerCase()}`, Math.min(r.time, 12) * (r.station === 'bench' && S.base.furniture.some(q => q.itemId === 'furniture.bench.heavy') ? 0.66 : 1), () => { if (!spend(w, p, r.inputs)) return; if (r.power) w.power.stored = Math.max(0, w.power.stored - r.power); const out = itemDef(r.output.id); if (!out) return; if (out.carryItem) { if (p.carrying) return; p.carrying = { itemId: out.id, condition: 1 }; w.toast(p, 'Built. Put it somewhere.', 'good'); } else w.give(p, w.make(out.id, r.output.count), { stashFirst: r.station !== 'hand' }); w.sound('craft', 'hub', p.m.x, p.m.z); }); return;
    }
    case 'build': {
      const d = itemDef(c.itemId), bd = d?.furniture?.build; if (!d || !bd || ![c.x, c.z, c.rot].every(Number.isFinite)) return;
      if (S.base.tier < bd.tier) return bad(`Needs a bigger base: ${HUB_TIERS[bd.tier]!.name}.`); if (bd.blueprint && !R.blueprints.includes(bd.blueprint)) return bad('You need the blueprint.');
      if (dist(p.m.x, p.m.z, c.x, c.z) > 5) return bad('Too far away.'); if (Object.entries(bd.cost).some(([id, n]) => have(w, p, id) < n)) return bad('Missing materials.');
      const q: FurnitureSave = { uid: w.uid(), itemId: d.id, x: c.x, z: c.z, rot: c.rot, condition: 1, on: true, cable: null, ...(d.furniture!.fuelCap ? { fuel: 0 } : {}) };
      if (!settle(w, q) || [...w.players.values()].some(o => o.m.room === 'hub' && furnitureSolid(d.furniture!) && furnitureObbs(q, d.furniture!).some(b => pushOut(o.m.x, o.m.z, 0.28, b)))) return bad('It will not fit there.');
      w.act(p, 'Building', bd.time ?? 2.2, () => { if (!settle(w, q) || !spend(w, p, bd.cost)) return; S.base.furniture.push(q); const st = d.furniture!.storage; if (st) S.containers[q.uid] = { w: st.w, h: st.h, items: [] }; S.stats.built = (S.stats.built ?? 0) + 1; refresh(w); tickPower(w, 0); w.touchBase(); w.sound('craft', 'hub', q.x, q.z); });
      return;
    }
    case 'reinforce': { const T = HUB_TIERS[S.base.tier + 1]; if (!T) return; if (w.run) return bad('Not while the threshold is open.'); if (!spend(w, p, T.cost)) return bad('Missing materials.'); S.base.tier++; Object.assign(S.stash, { w: T.stash.w, h: T.stash.h });
      { const c = coreRect(S.base.tier); S.base.dug = S.base.dug.filter(k => { const [i, j] = k.split(',').map(Number), q = cellRect(i!, j!); return !(q.x0 >= c.x0 && q.x1 <= c.x1 && q.z0 >= c.z0 && q.z1 <= c.z1); }); S.base.outlets.push({ id: `outlet-t${S.base.tier}`, x: 1.6, z: c.z1 - 0.1, kind: 'wall' }); }
      reshapeHub(w); for (const q of S.base.furniture) settle(w, q); refresh(w); w.touchBase(); w.all({ e: 'toast', text: `The room is bigger than it was. ${T.name}.`, tone: 'good' }); w.sound('craft', 'hub', 0, hubMid(S.base.tier)); return; }
    case 'finish': {
      const d = c.id === null ? null : finishDef(c.id); if (d === undefined || (d && d.surface !== c.surface) || !['core', 'dug'].includes(c.zone) || !['wall', 'ceiling', 'floor'].includes(c.surface)) return;
      if (c.zone === 'dug' && !S.base.dug.length) return bad('Dig something out first.'); if ((S.base.finish[c.zone]?.[c.surface] ?? null) === c.id) return;
      const go = () => { if (d && !spend(w, p, d.cost)) return; const z = { ...S.base.finish[c.zone] }; if (d) z[c.surface] = d.id; else delete z[c.surface]; S.base.finish = { ...S.base.finish, [c.zone]: z }; reshapeHub(w); w.sound('craft', 'hub', p.m.x, p.m.z); };
      if (!d) { go(); return; } if (Object.entries(d.cost).some(([id, n]) => have(w, p, id) < n)) return bad('Missing materials.'); w.act(p, /paper|damask/i.test(d.name) ? 'Building: hanging paper' : 'Building: finishing', 5, go); return;
    }
    case 'raise': {
      if (S.base.lift >= HUB_H.length - 1) return bad('Any higher and it stops being a ceiling.'); const cost = raiseCost(S.base.lift); if (Object.entries(cost).some(([id, n]) => have(w, p, id) < n)) return bad('Missing materials.');
      w.act(p, 'Building: raising the ceiling', 8, () => { if (S.base.lift >= HUB_H.length - 1 || !spend(w, p, cost)) return; S.base.lift++; reshapeHub(w); w.all({ e: 'toast', text: 'More air in here now.', tone: 'good' }); w.sound('craft', 'hub', p.m.x, p.m.z); }); return;
    }
    case 'dig': {
      const no = digRefusal(S.base, c.i, c.j); if (no) return bad(no); const q = cellRect(c.i, c.j), k = cellKey(c.i, c.j), mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2;
      if (dist(p.m.x, p.m.z, mx, mz) > 3.6) return bad('Too far away.'); if (Object.entries(DIG_COST).some(([id, n]) => have(w, p, id) < n)) return bad('Shoring it up takes 2 scrap.');
      const tool = /pipe_wrench|fire_axe|ice_axe|hammer|cleaver/.test(p.g.hands?.itemId ?? '');
      w.act(p, 'Digging', DIG_TIME * (tool ? 0.5 : 1), () => {
        if (digRefusal(S.base, c.i, c.j) || !spend(w, p, DIG_COST)) return; S.base.dug.push(k); S.stats.dug = (S.stats.dug ?? 0) + 1; p.g.food = Math.max(0, p.g.food - 1); p.g.water = Math.max(0, p.g.water - 1.5); reshapeHub(w); w.sound('craft', 'hub', mx, mz);
        const r = w.rng.next(); if (r < 0.3) { w.give(p, w.make(w.rng.pick(['item.component.scrap', 'item.component.scrap', 'item.component.wiring', 'item.component.cloth'])), {}); w.toast(p, 'Something useful in the rubble.', 'good'); } else if (r < 0.36) w.toast(p, w.rng.pick(['Behind the concrete there is wallpaper. Yellow. You shore it up quickly.', 'For a moment you can hear someone digging toward you.', 'There is a light switch in the rock. It is warm.']), 'eerie');
      }); return;
    }
    case 'develop': develop(w, p); return;
    case 'unlock': { const fl = FLOORS.get(c.floorId); if (!fl || fl.status !== 'active' || R.unlocked.includes(fl.id)) return; const docs = Object.values(R.archive).filter(a => a.level === 2).length; if (docs < fl.unlock.docs) return bad(`The Archive needs ${fl.unlock.docs} subjects documented in full. It has ${docs}.`); if (fl.unlock.key && have(w, p, fl.unlock.key) < 1) return bad('You do not have the key.'); if (R.rp < unlockCost(fl)) return bad(`Needs ${unlockCost(fl)} RP.`); if (fl.unlock.key) spend(w, p, { [fl.unlock.key]: 1 }); R.rp -= unlockCost(fl); R.unlocked.push(fl.id); w.touchBase(); w.all({ e: 'toast', text: `New channel: ${fl.name}, ${fl.subtitle}.`, tone: 'good' }); w.all({ e: 'sound', key: 'unlock' }); return; }
    case 'resolve': { const a = ARCHIVE.get(c.archiveId), s = R.archive[c.archiveId]; if (!a?.variants?.length || !s || s.resolved || s.level < 2) return; if (R.rp < RESOLVE_COST) return bad(`Needs ${RESOLVE_COST} RP.`); R.rp -= RESOLVE_COST; s.resolved = true; w.touchBase(); w.emit(p, { e: 'sound', key: 'page' }); return; }
  }
}
export function view(w: World): BaseView {
  const S = w.save, T = HUB_TIERS[S.base.tier + 1];
  return structuredClone({
    rev: w.baseRev, tier: S.base.tier, dug: S.base.dug, finish: S.base.finish, lift: S.base.lift, name: S.name, furniture: S.base.furniture.map(f => ({ ...f, ...(w.powered.get(f.uid) ?? { powered: false, volt: 0 }) })), outlets: ends(w), containers: { stash: S.stash, ...S.containers }, power: w.power, breakers: w.save.base.breakers ?? [], boxOpen: !!w.save.base.boxOpen,
    rc: S.economy.rc, catalog: S.economy.catalog, refreshIn: Math.max(0, S.economy.refreshAt - w.time), rp: S.research.rp, archive: S.research.archive, blueprints: S.research.blueprints, unlocked: S.research.unlocked, milestones: S.research.milestones,
    undeveloped: [...w.players.values()].reduce((a, p) => a + [p.g.hands, ...w.packs(p).flatMap(c => c.items)].reduce((b, i) => b + (i?.shots?.length ?? 0), 0), 0) + S.stash.items.reduce((a, i) => a + (i.shots?.length ?? 0), 0),
    selected: w.selected, caches: S.caches.map(c => ({ floorId: c.floorId, owner: c.owner, count: c.items.length })), legacy: S.legacy, difficulty: S.difficulty, stats: S.stats, submitted: S.economy.submitted, reinforce: T ? { cost: T.cost, label: T.name } : null,
  });
}
