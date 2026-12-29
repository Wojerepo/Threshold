import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION, SaveError, freshness, loadSave, migrate, migrations } from '@threshold/shared';
import { ITEMS, itemDef } from '@threshold/content';
import { World } from '@threshold/sim';

const dir = new URL('../saves/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.json')), read = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
/** Every item and piece of furniture in a raw save of any schema, as id -> count. */
function census(s: any) {
  const n: Record<string, number> = {}, add = (l: any[] = []) => l.forEach(i => { n[i.itemId] = (n[i.itemId] ?? 0) + (i.count ?? 1); });
  add(s.stash?.items); Object.values(s.containers ?? {}).forEach((c: any) => add(c.items)); add(s.base?.furniture); add(s.legacy?.items); add(s.legacy?.furniture);
  Object.values(s.players ?? {}).forEach((p: any) => { for (const k of ['pockets', 'rig', 'backpack', 'secure']) add(p[k]?.items); if (p.hands) add([p.hands]); }); (s.caches ?? []).forEach((c: any) => add(c.items)); return n;
}
describe('save fixtures', () => {
  it('covers every schema version ever shipped', () => { const v = new Set(files.map(f => read(f).schemaVersion)); for (let i = 1; i <= SCHEMA_VERSION; i++) expect(v.has(i), `no fixture for schema ${i}`).toBe(true); });
  it.each(files)('%s loads with the base intact', f => {
    const raw = read(f), before = structuredClone(raw), w = World.load(raw), out = w.toSave();
    expect(raw).toEqual(before); expect(out.schemaVersion).toBe(SCHEMA_VERSION); expect(census(out)).toEqual(census(raw));
    expect(out.base.tier).toBe(raw.base.tier); expect(out.research.rp).toBe(raw.research.rp); expect(out.economy.rc).toBe(raw.economy.rc); expect(out.research.blueprints).toEqual(raw.research.blueprints);
    for (const q of raw.base.furniture) { const n = [...out.base.furniture, ...out.legacy.furniture].find(o => o.uid === q.uid)!; const depth = raw.schemaVersion < 5 ? [8, 10, 12, 15][raw.base.tier]! : 21; expect([n.x, n.itemId, n.rot]).toEqual([q.x, q.itemId, q.rot]); expect(n.z + 10.5).toBeCloseTo(q.z + depth / 2, 6); } // same distance from the threshold wall
    for (const d of raw.research.documented ?? []) expect(out.research.archive[d]?.level).toBe(2);
    const again = World.load(JSON.parse(JSON.stringify(out))).toSave(); expect(census(again)).toEqual(census(out));
  });
});
describe('migrations', () => {
  it('are idempotent and pure', () => { for (const f of files) { const a = migrate(read(f)); expect(migrate(a)).toEqual(a); } for (const [v, m] of Object.entries(migrations)) { const s = files.map(read).find(s => s.schemaVersion === Number(v)), once = m(structuredClone(s)); expect(m(structuredClone(once))).toEqual(once); } });
  it('refuses saves from a newer build instead of mangling them', () => { expect(() => migrate({ schemaVersion: SCHEMA_VERSION + 1 })).toThrow(SaveError); expect(() => migrate({})).toThrow(SaveError); expect(() => migrate(null)).toThrow(SaveError); });
  it('keeps v1 freshness', () => { const w = World.load(read('v1-first-slice.json')), b = w.save.stash.items.find(i => i.itemId === 'item.food.bread')!; expect(freshness(b, itemDef(b.itemId), w.time)).toBeCloseTo(0.5, 2); });
});
describe('content changes between versions', () => {
  it('quarantines removed ids and restores them when they return', () => {
    const w = World.load(read('v1-first-slice.json')); expect(w.save.legacy.items.map(i => i.itemId)).toContain('item.removed.old_ration'); expect(w.save.legacy.furniture.map(i => i.itemId)).toContain('furniture.removed.lava_lamp');
    const future = new Map(ITEMS); future.set('item.removed.old_ration', { ...ITEMS.get('item.food.canned_beans')!, id: 'item.removed.old_ration' });
    const back = loadSave(w.toSave(), future, World.newSave('x', 1)); expect(back.stash.items.find(i => i.itemId === 'item.removed.old_ration')?.count).toBe(2); expect(back.legacy.items.some(i => i.itemId === 'item.removed.old_ration')).toBe(false);
  });
  it('survives new content being added and removed again', () => {
    const w = new World(World.newSave('Base', 5)); const extra = new Map(ITEMS); extra.set('item.future.thing', { ...ITEMS.get('item.component.scrap')!, id: 'item.future.thing' });
    const s = w.toSave(); s.stash.items.push({ uid: 'fut', itemId: 'item.future.thing', count: 4, x: 9, y: 7, rot: 0 });
    const newer = loadSave(s, extra, World.newSave('x', 1)); expect(newer.stash.items.some(i => i.uid === 'fut')).toBe(true);
    const older = loadSave(newer, ITEMS, World.newSave('x', 1)); expect(older.legacy.items[0]).toMatchObject({ itemId: 'item.future.thing', count: 4, from: 'c:stash' });
    expect(loadSave(older, extra, World.newSave('x', 1)).stash.items.find(i => i.itemId === 'item.future.thing')?.count).toBe(4);
  });
});
