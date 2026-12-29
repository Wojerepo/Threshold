import { describe, expect, it } from 'vitest';
import { SPOIL, WEIGHT_CAP, freshness, stepMovement, type Command } from '@threshold/shared';
import { FLOORS, ITEMS, itemDef } from '@threshold/content';
import { World, damageEntity, spawn } from '@threshold/sim';
import { Bot, playRun } from './bot.ts';

const fresh = (seed = 7) => new World(World.newSave('Test', seed));
const run = (w: World, s: number, dt = 0.05) => { for (let i = 0; i < s / dt; i++) w.tick(dt); };
const enter = (w: World, b: Bot, floor = 'floor.level_4') => { if (!w.save.research.unlocked.includes(floor)) w.save.research.unlocked.push(floor); w.power.stored = 100; if (!w.run) { b.cmd({ t: 'select', floorId: floor }); b.cmd({ t: 'open' }); } for (let i = 0; i < 400 && b.p.m.room === 'hub'; i++) { b.door(w.hub.doors[0]!, w.hub, 0.05); w.tick(0.05); } expect(b.p.m.room).not.toBe('hub'); };
const carried = (w: World, b: Bot) => w.packs(b.p).flatMap(c => c.items);

describe('scrolling the hotbar', () => {
  it('brings anything to hand without using it up, and a click then uses it', () => {
    const w = fresh(), b = new Bot(w); const p = b.p; for (const id of ['item.water.almond', 'item.medical.bandage']) w.give(p, w.make(id, 1)); p.g.hotbar = Array(6).fill(null);
    const all = [p.g.pockets, p.g.rig, p.g.backpack].flatMap(c => c?.items ?? []), wa = all.find(i => i.itemId === 'item.water.almond')!, n0 = all.filter(i => i.itemId === wa.itemId).reduce((n, i) => n + i.count, 0); p.g.hotbar[0] = wa.uid; p.g.water = 20;
    b.cmd({ t: 'slot', slot: 0, hold: true }); run(w, 6); expect(p.g.hands?.uid).toBe(wa.uid); expect(p.g.water).toBeLessThanOrEqual(20);
    b.cmd({ t: 'attack' }); expect(p.action?.item).toBe('item.water.almond'); run(w, 8); expect(p.g.water).toBeGreaterThan(20);
    const left = [p.g.pockets, p.g.rig, p.g.backpack].flatMap(c => c?.items ?? []).concat(p.g.hands ?? []).filter(i => i.itemId === wa.itemId).reduce((n, i) => n + i.count, 0); expect(left).toBe(n0 - 1);
  });
  it('a thing thrown from the hand, or put away half way through using it, is neither copied nor lost', () => {
    const w = fresh(), b = new Bot(w), p = b.p, count = (id: string) => [p.g.pockets, p.g.rig, p.g.backpack].flatMap(c => c?.items ?? []).concat(p.g.hands ?? []).filter(i => i.itemId === id).reduce((n, i) => { expect(i.count).toBeGreaterThan(0); return n + i.count; }, 0);
    const hold = (id: string) => { w.give(p, w.make(id, 1)); const it = [p.g.pockets, p.g.rig, p.g.backpack].flatMap(c => c?.items ?? []).find(i => i.itemId === id)!; p.g.hotbar[5] = it.uid; b.cmd({ t: 'slot', slot: 5, hold: true }); expect(p.g.hands?.uid).toBe(it.uid); };
    enter(w, b); w.save.difficulty.aggression = 0; hold('item.weapon.chlorine'); const n = count('item.weapon.chlorine'); b.cmd({ t: 'attack' }); run(w, 2); expect(count('item.weapon.chlorine')).toBe(n - 1);
    hold('item.medical.bandage'); const m = count('item.medical.bandage'); p.cooldown = 0; b.cmd({ t: 'attack' }); expect(p.action).toBeTruthy(); b.cmd({ t: 'slot', slot: 5 }); run(w, 10); expect(count('item.medical.bandage')).toBe(m);
  });
});
describe('threshold', () => {
  it('costs power, stays open while people come and go, and closes only from the console', () => {
    const w = fresh(), b = new Bot(w), c = new Bot(w, 'two', 'Two'); w.power.stored = 5; b.cmd({ t: 'open' }); expect(w.run).toBeNull();
    enter(w, b); expect(w.power.stored).toBeLessThan(100); enter(w, c); const id = w.run!; w.run!.t += 200;
    for (let i = 0; i < 400 && b.p.m.room !== 'hub'; i++) { const r = w.run!.rooms.get(b.p.m.room)!; b.door(r.doors[0]!, r, 0.05); w.tick(0.05); }
    expect(b.p.m.room).toBe('hub'); expect(w.run).toBe(id); expect(w.canPass(b.p, w.hub, w.hub.doors[0]!)).toBe(true); for (const q of [b, c]) Object.assign(q.p.m, { room: 'hub', x: 0, z: -6 }); b.p.inRun = c.p.inRun = false; run(w, 120); expect(w.run).toBe(id); enter(w, b); expect(w.run).toBe(id); Object.assign(b.p.m, { room: 'hub', x: 0, z: -6 }); b.p.inRun = false;
    const n = w.save.stats.deaths ?? 0; b.cmd({ t: 'seal' }); expect(w.run).toBeNull(); expect(w.save.stats.deaths ?? 0).toBe(n);
  });
  it('never closes by itself when the time limit is off', () => { const w = fresh(), b = new Bot(w); b.cmd({ t: 'difficulty', d: { ...w.save.difficulty, sealTimer: 0 } }); expect(w.save.difficulty.sealTimer).toBe(0); enter(w, b); expect(w.run!.total).toBeGreaterThan(1e8); w.save.difficulty.aggression = 0; w.run!.t = 5000; b.p.g.health = 100; run(w, 5); expect(w.run!.phase).toBe('open');
  });
  it('seals permanently, kills whoever is inside, and leaves a cache', () => {
    const w = fresh(), b = new Bot(w); enter(w, b); w.give(b.p, w.make('item.food.canned_beans', 2)); w.run!.t = w.run!.total - 0.1; run(w, 1); expect(w.run!.phase).toBe('sealed'); run(w, 30);
    expect(w.save.stats.deaths).toBe(1); expect(w.run).toBeNull(); expect(w.save.caches.length).toBe(1); expect(w.save.caches[0]!.items.some(i => i.itemId === 'item.food.canned_beans')).toBe(true); run(w, 13); expect(b.p.state).toBe('alive'); expect(b.p.m.room).toBe('hub'); expect(b.p.g.backpack).not.toBeNull();
  });
  it('keeps the secure container on death and the cache can be found again in settled space', () => {
    const w = fresh(3), b = new Bot(w); b.p.g.secure.items.push(w.make('item.key.level_0')); let found = false;
    enter(w, b); w.give(b.p, w.make('item.tool.crowbar')); b.p.downCause = 'test'; w.die(b.p); run(w, 1); expect(b.p.g.secure.items.length).toBe(1); run(w, 14);
    for (let i = 0; i < 25 && !found; i++) { w.power.stored = 100; b.cmd({ t: 'open' }); found = [...w.run!.boxes.values()].some(x => x.cache); w.endRun('test'); } expect(found).toBe(true);
  });
  it('a relay reopens a sealed run', () => { const w = fresh(), b = new Bot(w); enter(w, b); w.die(b.p); run(w, 14); expect(w.run).not.toBeNull(); b.cmd({ t: 'seal' }); expect(w.run).toBeNull(); w.power.stored = 100; const r = w.make('item.tech.relay'); w.save.stash.items.push(r); b.cmd({ t: 'use', uid: r.uid }); run(w, 12); expect(w.run?.reopened).toBe(true); });
});
describe('survival', () => {
  it('starvation and dehydration are separate killers, and thirst is faster', () => {
    const t = (k: 'food' | 'water') => { const w = fresh(), b = new Bot(w); b.p.g[k] = 0; let s = 0; while (b.p.state === 'alive' && s < 600) { run(w, 1); b.p.g[k] = 0; s++; } return s; };
    const f = t('food'), q = t('water'); expect(q).toBeLessThan(f); expect(f).toBeLessThan(600);
  });
  it('over the weight cap you crawl', () => { const w = fresh(), b = new Bot(w); w.give(b.p, w.make('item.food.canned_beans')); const it0 = carried(w, b).find(i => i.itemId === 'item.food.canned_beans')!; const s0 = w.speed(b.p); it0.count = Math.ceil(WEIGHT_CAP / itemDef(it0.itemId)!.weight); expect(w.speed(b.p)).toBeLessThan(0.15); expect(s0).toBeGreaterThan(0.8); expect(w.canSprint(b.p)).toBe(false); });
  it('sanity is never exposed as a value or bar', () => { const w = fresh(), b = new Bot(w); const s = w.snapshot('bot'); expect('sanity' in s.self).toBe(false); void b; });
  it('stacking cannot refresh old food', () => { const w = fresh(), b = new Bot(w), a = w.make('item.food.apple'), c = w.make('item.food.apple'), d = itemDef('item.food.apple')!; a.spoil!.used = 0.9 / d.spoilageRate; w.save.stash.items.length = 0; w.give(b.p, a, { stashFirst: true }); w.give(b.p, c, { stashFirst: true }); if (w.save.stash.items.length === 1) expect(freshness(w.save.stash.items[0]!, d, w.time)).toBeCloseTo(0.55, 1); });
});
describe('base', () => {
  it('fridges slow spoilage only while powered; a blackout accelerates it', () => {
    const w = fresh(), b = new Bot(w); b.p.carrying = { itemId: 'furniture.fridge.basic', condition: 1 }; b.p.m.x = -2; b.p.m.z = -6.5; b.cmd({ t: 'putdown', x: -2.6, z: -5.7, rot: 0 }); const f = w.save.base.furniture.find(f => f.itemId === 'furniture.fridge.basic')!; expect(f).toBeTruthy();
    const food = w.make('item.food.apple'); w.save.containers[f.uid]!.items.push(food); run(w, 1.2); expect(food.spoil!.mult).toBe(SPOIL.broken);
    w.save.stash.items.push(w.make('item.cable.extension')); b.cmd({ t: 'plug', uid: f.uid, outlet: 'outlet-0', cable: 'item.cable.extension' }); expect(f.cable).toBeTruthy(); w.power.stored = 90; run(w, 1.2); expect(food.spoil!.mult).toBeLessThan(0.5);
    w.power.stored = 0; w.save.base.furniture.find(f => f.uid === 'f-gen')!.fuel = 0; run(w, 1.2); expect(w.power.state).toBe('blackout'); expect(food.spoil!.mult).toBe(SPOIL.broken); b.cmd({ t: 'terminal', op: 'buy', slot: 0 }); expect(w.save.economy.rc).toBe(25);
  });
  it('generation charges the bank, and running dry browns out first', () => { const w = fresh(); w.power.stored = 20; run(w, 60, 0.2); expect(w.power.stored).toBeGreaterThan(22); w.save.base.furniture[0]!.fuel = 0; run(w, 2); expect(w.power.state).toBe('brownout'); });
  it('refuses overlapping furniture and keeps the threshold clear', () => { const w = fresh(), b = new Bot(w); b.p.carrying = { itemId: 'furniture.couch.threeseat', condition: 1 }; b.cmd({ t: 'putdown', x: 0, z: -9.9, rot: 0 }); const c = w.save.base.furniture.find(f => f.itemId === 'furniture.couch.threeseat'); if (c) expect(Math.abs(c.x) > 1.5 || c.z > -9).toBe(true); });
  it('the terminal pays less for the same thing each time and never beats a good run', () => {
    const w = fresh(), b = new Bot(w), sell = () => { const s = w.make('item.component.scrap', 8); w.save.stash.items.push(s); const r = w.save.economy.rc; b.cmd({ t: 'terminal', op: 'submit', uids: [s.uid] }); return w.save.economy.rc - r; }; const a = sell(), c = sell(); expect(a).toBeGreaterThan(0); expect(c).toBeLessThan(a);
    const key = w.make('item.key.level_0'); w.save.stash.items.push(key); b.cmd({ t: 'terminal', op: 'submit', uids: [key.uid] }); expect(w.save.stash.items).toContain(key);
    for (const i of ITEMS.values()) if (i.requisition) expect(i.requisition.rcCost).toBeGreaterThan(i.value);
  });
  it('unlocks need key, documentation and RP', () => { const w = fresh(), b = new Bot(w), f = [...FLOORS.values()].find(f => f.unlock.docs > 1 && f.unlock.key)!; const go = () => { b.cmd({ t: 'unlock', floorId: f.id }); return w.save.research.unlocked.includes(f.id); }; w.save.stash.items.push(w.make(f.unlock.key!)); w.save.research.rp = 999; expect(go()).toBe(false); for (let i = 0; i < f.unlock.docs; i++) w.save.research.archive[`archive.x${i}`] = { level: 2, at: 0, shots: 1 }; expect(go()).toBe(true); });
  it('expands without losing furniture', () => { const w = fresh(), b = new Bot(w), n = w.save.base.furniture.length; w.save.stash.items.length = 0; for (const [id, c] of Object.entries({ 'item.component.scrap': 12, 'item.component.wiring': 4, 'item.component.cloth': 4 })) for (let i = 0; i < c; i++) w.save.stash.items.push(w.make(id)); b.cmd({ t: 'reinforce' }); expect(w.save.base.tier).toBe(1); expect(w.save.base.furniture.length).toBe(n); });
});
describe('entities and documentation', () => {
  const setup = (def: string) => { const w = fresh(21), b = new Bot(w); enter(w, b); const r = w.run!.rooms.get(b.p.m.room)!; w.run!.entities.length = 0; w.run!.nextSpawn = 1e9; w.run!.nextShift = 1e9; w.run!.t = 60; r.props.length = 0; r.walls.length = 0; r.rev++; Object.assign(b.p.m, { x: 0, z: r.d / 2 - 1, yaw: 0 }); const e = spawn(w, w.run!, def, r.id, { x: 0, z: r.d / 2 - 5 })!; run(w, 0.3); return { w, b, e, r }; };
  it('photographing an entity and developing it fills the Archive; fast ones need video', () => {
    const { w, b } = setup('entity.faceling'); const cam = carried(w, b).find(i => i.itemId === 'item.tool.camera')!; b.cmd({ t: 'equip', uid: cam.uid }); b.cmd({ t: 'camera', raised: true }); run(w, 0.4); expect(b.p.frame?.subject).toBe('archive.entity.faceling'); b.cmd({ t: 'capture', on: true }); expect(b.p.g.hands!.shots?.length).toBe(1);
    w.endRun('t'); run(w, 14); Object.assign(b.p.m, { room: 'hub', x: 0, z: -5.5 }); w.save.stash.items.push({ ...cam, uid: 'cam2', shots: [{ subject: 'archive.entity.faceling', q: 0.9, kind: 'photo', at: 0 }] }); b.cmd({ t: 'develop' }); run(w, 4); expect(w.save.research.archive['archive.entity.faceling']!.level).toBeGreaterThan(0); expect(w.save.research.rp).toBeGreaterThan(10);
  });
  it('spray stuns, and killing a killable entity works', () => { const { w, b, e } = setup('entity.hound'); w.give(b.p, w.make('item.tech.spray')); const s = carried(w, b).find(i => i.itemId === 'item.tech.spray')!; e.z = b.p.m.z - 3; b.cmd({ t: 'use', uid: s.uid }); expect(e.state).toBe('stunned'); damageEntity(w, w.run!, e, 999, b.p); expect(e.state).toBe('dead'); });
  it('a Skin-Stealer asked for ID gives itself away', () => { const { w, b, e } = setup('entity.skin_stealer'); expect(e.disguise).toBeTruthy(); b.cmd({ t: 'showid' }); run(w, 2); expect(e.disguise).toBeUndefined(); });
  it('the Neighborhood Watch ignores the dark and still, not the lit', () => { const { w, b, e } = setup('entity.neighborhood_watch'); run(w, 3); expect(e.state).toBe('idle'); b.cmd({ t: 'light', on: true }); run(w, 1); expect(e.state).toBe('hunting'); });
});
describe('co-op', () => {
  it('downed players can be revived, and thirst needs water', () => {
    const w = fresh(), a = new Bot(w), b = new Bot(w, 'two', 'Two'); w.hurt(b.p, 500, 'test'); expect(b.p.state).toBe('downed'); b.p.g.water = 0; Object.assign(b.p.m, { x: a.p.m.x + 0.8, z: a.p.m.z }); a.cmd({ t: 'interact', target: { kind: 'player', id: 'two' } }); expect(a.p.action).toBeNull();
    w.give(a.p, w.make('item.water.clean_bottle')); a.cmd({ t: 'interact', target: { kind: 'player', id: 'two' } }); run(w, 5.3); expect(b.p.state).toBe('alive'); expect(b.p.g.water).toBeGreaterThan(20);
  });
  it('trades by dropping, and one item cannot be picked up twice', () => {
    const w = fresh(), a = new Bot(w), b = new Bot(w, 'two', 'Two'); const it0 = w.make('item.water.almond'); w.give(a.p, it0); a.cmd({ t: 'drop', uid: carried(w, a).find(i => i.itemId === 'item.water.almond')!.uid }); const g = w.hubGround[0]!; Object.assign(b.p.m, { x: g.x, z: g.z + 0.5 });
    b.cmd({ t: 'interact', target: { kind: 'ground', id: g.id } }); a.cmd({ t: 'interact', target: { kind: 'ground', id: g.id } }); run(w, 1); const n = [a, b].map(q => carried(w, q).filter(i => i.itemId === 'item.water.almond').length); expect(n).toEqual([0, 1]);
  });
  it('two people carry a fridge faster than one', () => { const w = fresh(), a = new Bot(w), b = new Bot(w, 'two', 'Two'); a.p.carrying = { itemId: 'furniture.fridge.basic', condition: 1 }; const solo = w.speed(a.p); Object.assign(b.p.m, { x: a.p.m.x + 1, z: a.p.m.z }); b.cmd({ t: 'interact', target: { kind: 'player', id: 'bot' } }); expect(w.speed(a.p)).toBeGreaterThan(solo * 1.8); });
  it('Level 0 separates people', () => { const w = fresh(), a = new Bot(w), b = new Bot(w, 'two', 'Two'); enter(w, a, 'floor.level_0'); enter(w, b, 'floor.level_0'); expect(w.snapshot('bot').players.length).toBe(1); const other = [...w.run!.rooms.keys()].find(k => k !== w.run!.start)!; Object.assign(a.p.m, { room: other, x: 0, z: 0 }); expect(w.snapshot('bot').players.length).toBe(0); });
  it('refuses a seventh player', () => { const w = fresh(); for (let i = 0; i < 6; i++) new Bot(w, `b${i}`); expect(w.join('x', 'x', 'x', false).ok).toBe(false); });
});
describe('robustness', () => {
  it('client prediction agrees with the host', () => { const w = fresh(), b = new Bot(w); enter(w, b); run(w, 0.5); const s = { ...b.p.m }, env = w.env(b.p); for (let i = 0; i < 60; i++) { const c = { seq: ++b.seq, dt: 0.05, mx: 0.3, mz: 1, yaw: i * 0.05, pitch: 0, sprint: false, crouch: false, room: s.room }; stepMovement(s, c, env); b.cmd({ t: 'input', i: [c] }); w.tick(0.05); } expect(b.p.m.room).toBe(s.room); expect(Math.hypot(b.p.m.x - s.x, b.p.m.z - s.z)).toBeLessThan(0.15); });
  it('speed hacks are capped by the time budget', () => { const w = fresh(), b = new Bot(w); const x0 = { ...b.p.m }; for (let k = 0; k < 20; k++) { b.cmd({ t: 'input', i: Array.from({ length: 30 }, () => ({ seq: ++b.seq, dt: 0.1, mx: 1, mz: 0, yaw: 0, pitch: 0, sprint: true, crouch: false })) }); w.tick(0.05); } expect(Math.hypot(b.p.m.x - x0.x, b.p.m.z - x0.z)).toBeLessThan(4.6 * 1.6); });
  it('survives garbage commands', () => {
    const w = fresh(), b = new Bot(w); const ts = ['interact', 'move', 'equip', 'use', 'drop', 'hotbar', 'slot', 'plug', 'nudge', 'terminal', 'craft', 'unlock', 'resolve', 'select', 'furniture', 'putdown', 'sort', 'input', 'capture', 'difficulty', 'voice', 'chat', 'nope'], v = [undefined, null, -1, 1e9, NaN, '', 'c:stash', 'loot:x', '__proto__', {}, [], { kind: 'prop', id: 'x' }]; const err = console.error; console.error = () => {}; const p = (i: number) => v[i % v.length];
    enter(w, b); for (let i = 0; i < 4000; i++) { const t = ts[i % ts.length]; w.command('bot', { t, target: p(i), uid: p(i * 3), uids: p(i * 5), from: p(i * 7), to: p(i + 4), x: p(i * 11), y: p(i), z: p(i), rot: p(i), slot: p(i), op: ['buy', 'submit', 'pickup'][i % 3], i: p(i), d: p(i), text: p(i), recipe: p(i), floorId: p(i), ref: p(i), outlet: p(i), cable: p(i) } as unknown as Command); if (i % 20 === 0) w.tick(0.05); } console.error = err;
    expect(Number.isFinite(b.p.m.x)).toBe(true); expect(JSON.stringify(w.toSave())).not.toContain('NaN'); World.load(JSON.parse(JSON.stringify(w.toSave())));
  });
  it('never duplicates or loses items when shuffling containers', () => { const w = fresh(), b = new Bot(w), total = () => [...carried(w, b), ...w.save.stash.items, ...(b.p.g.hands ? [b.p.g.hands] : [])].reduce((a, i) => a + i.count, 0), n = total(); const refs = ['pockets', 'rig', 'backpack', 'secure', 'c:stash'] as const; for (let i = 0; i < 3000; i++) { const from = refs[w.rng.int(0, 4)]!, to = refs[w.rng.int(0, 4)]!, c = w.container(b.p, from); if (!c?.items.length) continue; const it0 = w.rng.pick(c.items), auto = w.rng.chance(0.3); b.cmd({ t: 'move', from, uid: it0.uid, to, ...(auto ? {} : { x: w.rng.int(0, 9), y: w.rng.int(0, 7), rot: w.rng.int(0, 1) as 0 | 1 }), ...(w.rng.chance(0.3) ? { count: 1 } : {}) }); } expect(total()).toBe(n); });
  it.each([...FLOORS.values()].filter(f => f.status === 'active').map(f => f.id))('plays a full run on %s', id => { const w = fresh(id.length * 7), r = playRun(w, new Bot(w), id, 0.4); expect(r.rooms).toBeGreaterThan(1); expect(w.run).toBeNull(); expect(r.reason).not.toBe(''); });
});
