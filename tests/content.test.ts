import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ContentPack } from '../packages/shared/src/index.ts';
import { ARCHIVE, ENTITIES, FLOORS, itemDef, ITEMS, MILESTONES, PACK, RECIPES, registerPack } from '../packages/content/src/index.ts';
import { validate } from '../tools/content-validate/validate.ts';

const ids = readFileSync(new URL('../docs/CONTENT_IDS.md', import.meta.url), 'utf8');
const listed = (re: RegExp) => [...new Set([...ids.matchAll(re)].map(m => m[1]!))];
const broken = (f: (p: ContentPack) => void) => { const p = structuredClone(PACK); f(p); return validate(p).join('\n'); };

describe('content pack', () => {
  it('validates cleanly', () => { expect(validate(PACK)).toEqual([]); });
  it('contains every canonical id', () => {
    for (const id of listed(/`((?:item|furniture)\.[a-z0-9_]+\.[a-z0-9_]+)`/g)) expect(ITEMS.has(id), id).toBe(true);
    for (const id of listed(/`(entity\.[a-z0-9_]+)`/g)) expect(ENTITIES.has(id), id).toBe(true);
    for (const n of [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 16, 17, 20, 31, 33, 34, 36, 37, 40, 46, 52, 80, 128]) expect(ITEMS.has(`item.key.level_${n}`), `key ${n}`).toBe(true);
    for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 16, 17, 20, 31, 33, 34, 36, 37, 40, 46, 52, 80, 128]) expect(FLOORS.has(`floor.level_${n}`), `floor ${n}`).toBe(true);
    for (const e of ENTITIES.values()) expect(ARCHIVE.has(e.doc.archive), e.id).toBe(true);
  });
  it('is big enough', () => {
    expect([...ITEMS.values()].filter(i => !i.furniture).length).toBeGreaterThanOrEqual(110);
    expect(RECIPES.size).toBeGreaterThanOrEqual(30);
    expect([...ITEMS.values()].filter(i => i.requisition).length).toBeGreaterThanOrEqual(35);
  });
  it('keeps the best things out of the terminal and off the bench', () => {
    for (const id of ['item.ammo.kalthoff', 'item.ammo.pistol', 'item.tech.greek_fire', 'item.tech.relay', 'item.weapon.pistol', 'item.weapon.kalthoff']) expect(itemDef(id)!.requisition, id).toBeUndefined();
    for (const r of RECIPES.values()) expect(['item.ammo.pistol', 'item.ammo.kalthoff']).not.toContain(r.output.id);
  });
});

describe('validator', () => {
  it('catches broken content', () => {
    expect(broken(p => { p.items.push(p.items[0]!); })).toMatch(/duplicate item/);
    expect(broken(p => { p.recipes[0]!.inputs['item.nope.nothing'] = 1; })).toMatch(/unknown item item\.nope\.nothing/);
    expect(broken(p => { p.items.find(i => i.requisition)!.requisition!.rcCost = 0; })).toMatch(/sells for/);
    expect(broken(p => { p.entities[0]!.doc.archive = 'archive.entity.nobody'; })).toMatch(/missing entry/);
    expect(broken(p => { p.floors = p.floors.filter(f => f.id !== 'floor.level_7'); })).toMatch(/canon floor floor\.level_7 is missing/);
  });
  it('catches rooms nobody can walk through', () => {
    const room = (p: ContentPack) => p.floors.find(f => f.status === 'active')!.modules[0]!;
    expect(broken(p => { room(p).doors = room(p).doors.slice(0, 1); })).toMatch(/needs 2 to 4/);
    expect(broken(p => { const m = room(p); m.props.push({ kind: 'crate', x: m.w, z: 0 }); })).toMatch(/sticks out/);
    expect(broken(p => { const m = room(p), d = m.doors[0]!; const v = d.wall === 'n' || d.wall === 's'; m.props.push({ kind: 'crate', x: v ? d.at : (d.wall === 'e' ? 1 : -1) * (m.w / 2 - 0.5), z: v ? (d.wall === 's' ? 1 : -1) * (m.d / 2 - 0.5) : d.at }); })).toMatch(/blocks door 0/);
  });
});

describe('registerPack', () => {
  const junk = { ...itemDef('item.junk.mug')!, id: 'item.modtest.gadget', name: 'Test Gadget' };
  it('rejects duplicates without registering anything', () => {
    const n = ITEMS.size;
    expect(() => registerPack({ items: [junk, { ...junk, id: 'item.junk.mug' }] })).toThrow(/redefines/);
    expect(() => registerPack({ items: [junk, junk] })).toThrow(/Duplicate/);
    expect(() => registerPack({ items: [junk], milestones: [MILESTONES[0]!] })).toThrow(/redefines/);
    expect(ITEMS.size).toBe(n);
  });
  it('adds new content', () => { registerPack({ items: [junk] }); expect(itemDef(junk.id)?.name).toBe('Test Gadget'); });
});
