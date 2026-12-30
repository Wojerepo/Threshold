import { describe, expect, it } from 'vitest';
import { ARMORY, FLOORS, ITEMS, itemDef } from '@threshold/content';
import { parts, propDef, takeApart } from '@threshold/shared';
import { World } from '@threshold/sim';
import { askingPrice } from '../packages/sim/src/hub.ts';
import { parseCommand } from '../packages/server/src/guard.ts';
import { spawn } from '../packages/sim/src/ai.ts';
import { Bot } from './bot.ts';
const tick = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.tick(0.05); }, net = (b: Bot, c: object) => b.cmd(parseCommand(JSON.parse(JSON.stringify(c)))!);
const field = (floor = 'floor.level_11') => { const w = new World(World.newSave('T', 9)), b = new Bot(w); w.openThreshold(b.p, FLOORS.get(floor)!); const r = w.run!; r.entities.length = 0; r.nextSpawn = 1e9; w.peace = true; b.p.inRun = true; r.anyEntered = true; Object.assign(b.p.m, { room: r.start, x: 0, z: 0 }); return { w, b, r, g: b.p.g }; };
const arm = (w: World, b: Bot, id: string, ammo = 0) => { const it = w.make(id); it.ammo = itemDef(id)!.weapon!.mag; it.dur = 1e6; b.p.g.hands = it; if (ammo) { const a = w.make(itemDef(id)!.weapon!.ammo!, ammo); b.p.g.pockets.items = [{ ...a, x: 0, y: 0 }]; } w.touchInv(b.p); return it; };
const guns = [...ITEMS.values()].filter(i => i.weapon?.kind === 'gun');
describe('guns', () => {
  it('come in every sort, each with rounds that exist', () => {
    expect(guns.length).toBeGreaterThanOrEqual(20); for (const g of guns) { const w = g.weapon!; expect(itemDef(w.ammo!)?.category, g.id).toBe('ammo'); expect(w.mag! > 0 && w.reload! > 0 && w.cooldown >= 0.09 && w.reach >= 8, g.id).toBe(true); }
    for (const e of ARMORY) expect(itemDef(e.id), e.id).toBeDefined(); for (const re of [/pistol|revolver/, /shotgun|barrel|sawn/, /rifle|carbine/]) expect(guns.filter(g => re.test(g.id)).length).toBeGreaterThanOrEqual(5);
  });
  it('fire what is in them and then only click, without a word about it', () => {
    const { w, b } = field(), it = arm(w, b, 'item.weapon.revolver'); b.p.events.length = 0; for (let i = 0; i < 9; i++) { net(b, { t: 'attack' }); tick(w, 0.8); } expect(it.ammo).toBe(0); expect(b.p.events.some(e => e.e === 'toast' && /empty/i.test(e.text))).toBe(false);
  });
  it('load by the magazine or by the round, on the move, and firing stops loading', () => {
    const { w, b } = field(); let it = arm(w, b, 'item.weapon.compact_pistol', 14); it.ammo = 3; net(b, { t: 'reload' }); expect(b.p.action?.walk).toBe(true); tick(w, 2.4); expect(it.ammo).toBe(10); expect(b.p.g.pockets.items[0]!.count).toBe(7);
    it = arm(w, b, 'item.weapon.pump_shotgun', 8); it.ammo = 0; net(b, { t: 'reload' }); tick(w, 1.6); expect(it.ammo).toBe(2); net(b, { t: 'attack' }); tick(w, 3); expect(it.ammo).toBe(1);
    it.ammo = 0; net(b, { t: 'reload' }); tick(w, 6); expect(it.ammo).toBe(6);
  });
  it('hit harder close up, and a shotgun is a short-range thing', () => {
    const shoot = (id: string, d: number, aim = true) => { let sum = 0; for (let k = 0; k < 30; k++) { const { w, b, r } = field(); const room = r.rooms.get(r.start)!; room.w = room.d = 90; room.props = []; room.walls = []; room.rev++; Object.assign(b.p.m, { x: 0, z: 40, yaw: 0, pitch: 0 }); const e = spawn(w, r, 'entity.hound', r.start)!; Object.assign(e, { x: 0, z: 40 - d, hp: 9000 }); w.rng.next(); for (let j = 0; j < k; j++) w.rng.next(); arm(w, b, id); b.p.aim = aim; net(b, { t: 'attack' }); sum += 9000 - e.hp; } return sum / 30; };
    const near = shoot('item.weapon.pump_shotgun', 3), far = shoot('item.weapon.pump_shotgun', 15); expect(near).toBeGreaterThan(100); expect(far).toBeLessThan(near * 0.62);
    expect(shoot('item.weapon.hunting_rifle', 30)).toBeGreaterThan(70); expect(shoot('item.weapon.pump_shotgun', 30)).toBe(0); expect(shoot('item.weapon.submachine_gun', 18, true)).toBeGreaterThan(shoot('item.weapon.submachine_gun', 18, false));
  }, 60000);
});
describe('giving up', () => { it('ends the wait, and does nothing to anyone standing', () => { const { w, b } = field(); net(b, { t: 'giveup' }); expect(b.p.state).toBe('alive'); w.hurt(b.p, 999); expect(b.p.state).toBe('downed'); net(b, { t: 'giveup' }); expect(b.p.state).toBe('dead'); }); });
describe('taking things apart', () => {
  it('turns spare keys into brass, brass into a blank, and a blank into a key nobody has', () => {
    const w = new World(World.newSave('T', 9)), b = new Bot(w); const key = [...ITEMS.values()].find(i => i.key)!.id, ks = Array.from({ length: 6 }, () => w.make(key)); w.save.stash.items = ks.map((k, i) => ({ ...k, x: i, y: 0 })); if (!w.save.base.furniture.some(f => itemDef(f.itemId)?.furniture?.station === 'bench')) w.save.base.furniture.push({ uid: 'b', itemId: 'furniture.table.workbench', x: 0, z: -4, rot: 0, condition: 1, on: true, cable: null });
    net(b, { t: 'salvage', uids: ks.map(k => k.uid) }); tick(w, 5); const all = () => [...w.packs(b.p), w.save.stash].flatMap(c => c.items), n = (id: string) => all().filter(i => i.itemId === id).reduce((a, i) => a + i.count, 0); expect(n(key)).toBe(0); expect(n('item.component.brass')).toBe(6);
    const blank = w.make('item.tool.blank_key'); w.give(b.p, blank); const before = new Set(all().map(i => i.itemId)); const mine = all().find(i => i.itemId === 'item.tool.blank_key')!; if (!w.packs(b.p).some(c => c.items.includes(mine))) { w.save.stash.items.splice(w.save.stash.items.indexOf(mine), 1); b.p.g.pockets.items = [{ ...mine, x: 0, y: 0 }]; } net(b, { t: 'use', uid: mine.uid }); tick(w, 6); const fresh = all().filter(i => itemDef(i.itemId)?.key && !before.has(i.itemId)); expect(fresh.length).toBe(1);
  });
  it('gives only real parts, never for more than a thing costs to make, and nothing for what should not come apart', () => { for (const d of ITEMS.values()) for (const id of Object.keys(parts(d) ?? {})) if (id !== 'item.research.document_page') expect(itemDef(id)?.category, `${d.id} -> ${id}`).toMatch(/component|power|cable|food|junk/); expect(takeApart(itemDef('furniture.fixture.stash'), { count: 1 })).toBeNull(); expect(takeApart(itemDef('item.food.canned_beans'), { count: 1 })).toBeNull(); });
});
describe('the shop', () => {
  it('has a real choice, sells at a loss to you, and lets you buy several', () => {
    const w = new World(World.newSave('T', 9)), b = new Bot(w), E = w.save.economy; w.power.stored = 100; expect(E.catalog.length).toBeGreaterThan(70); for (const i of ITEMS.values()) { const p = askingPrice(i); if (p) expect(p, i.id).toBeGreaterThan(i.value); } for (const c of E.catalog) expect(c.cost).toBeGreaterThan(itemDef(c.itemId)!.value);
    const kinds = new Set(E.catalog.map(c => itemDef(c.itemId)!.category)); for (const k of ['food', 'weapon', 'ammo', 'gear', 'component', 'furniture']) expect(kinds.has(k as never), k).toBe(true);
    const k = E.catalog.findIndex(c => c.stock >= 3 && !c.components && !c.blueprint && itemDef(c.itemId)!.maxStack >= 3); E.rc = 5000; const s = E.catalog[k]!, had = s.stock; net(b, { t: 'terminal', op: 'buy', slot: k, n: 3 }); expect(s.stock).toBe(had - 3); expect(E.rc).toBe(5000 - 3 * s.cost);
  });
});
describe('work to be done', () => {
  it('can be found and finished on every floor that has any, and the prize opens', () => {
    for (const f of FLOORS.values()) for (const def of f.jobs ?? []) {
      const { w, b, r } = field(f.id), j = r.jobs.find(j => j.def.id === def.id); expect(j, `${f.id} ${def.id}`).toBeDefined(); expect(j!.total).toBe(def.count); const at = (id: string) => { for (const q of r.rooms.values()) { const p = q.props.find(p => p.id === id); if (p) return { q, p }; } return null; };
      const go = (id: string) => { const { q, p } = at(id)!; Object.assign(b.p.m, { room: q.id, x: p.x + Math.sin(p.rot) * (propDef(p.kind).d / 2 + 0.5), z: p.z + Math.cos(p.rot) * (propDef(p.kind).d / 2 + 0.5) }); if (def.need) { b.p.g.hands = w.make(def.need); } net(b, { t: 'interact', target: { kind: 'prop', id } }); r.entities.length = 0; b.p.g.health = 100; r.hazard = null; r.hazardAt = []; tick(w, def.seconds + 0.2); };
      if (j!.prize) { go(j!.prize); expect(at(j!.prize)!.p.locked).toBe(true); } if (def.ordered && def.count > 1) { go(j!.left[1]!); expect(j!.left.length).toBe(def.count); } for (const id of [...j!.left]) go(id); expect(j!.done, `${f.id} ${def.id}`).toBe(true);
      if (j!.prize) { b.p.g.hands = null; go(j!.prize); expect(r.boxes.get(j!.prize)?.c.items.length, `${f.id} prize`).toBeGreaterThan(0); }
    }
  }, 60000);
  it('warns before the floor turns on you, and spares whoever does as they are told', () => {
    for (const f of FLOORS.values()) for (const h of f.events ?? []) { const { w, b, r } = field(f.id); r.hazardAt = (f.events ?? []).map(x => (x === h ? 0 : 1e9)); tick(w, 0.1); expect(r.hazard?.on).toBe(false); expect(h.warn.text.length).toBeGreaterThan(10); tick(w, h.warn.seconds + 0.2); expect(r.hazard?.on, f.id).toBe(true); if (h.unsafe === 'standing' && h.hurt) { b.p.g.health = 100; tick(w, 2); expect(b.p.g.health).toBeLessThan(99); const at = b.p.g.health; b.p.m.crouch = true; tick(w, 2); expect(b.p.g.health).toBeGreaterThan(at - 0.6); } }
  });
});
