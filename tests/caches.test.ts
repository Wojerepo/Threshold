import { describe, expect, it } from 'vitest';
import { ARCHIVE, FLOORS, itemDef } from '@threshold/content';
import { ARMS_ROOMS, KIT } from '../packages/content/src/caches.ts';
import { armsChance, generate, solvable } from '@threshold/sim';

const live = [...FLOORS.values()].filter(f => f.status === 'active');
describe('what soldiers leave behind', () => {
  it('turns up on every floor that has no soldiers of its own, now and then', () => {
    let seen = 0, runs = 0;
    for (const f of live) {
      const own = f.modules.filter(m => m.role === 'arms'); if (!own.length) { expect(f.modules.some(m => m.props.some(p => p.kind === 'arms_locker')), f.id).toBe(true); continue; }
      expect(own.length).toBe(2); expect(armsChance(f)).toBeLessThan(0.25);
      for (let s = 1; s <= 12; s++) { const l = generate(f, s * 7919), n = [...l.rooms.values()].filter(r => r.role === 'arms').length; expect(n).toBeLessThan(2); expect(solvable(l.rooms, l.start)).toBe(true); seen += n; runs++; }
    }
    expect(seen / runs).toBeGreaterThan(0.05); expect(seen / runs).toBeLessThan(0.25);
  }, 240000);
  it('holds guns, armour, clothes, food and something to mend with, all of them real', () => {
    for (const e of KIT) expect(itemDef(e.id), e.id).toBeTruthy();
    for (const c of ['gear', 'food', 'medical', 'tool', 'ammo', 'water']) expect(KIT.some(e => e.id.startsWith(`item.${c}.`)), c).toBe(true);
    for (const slug of Object.keys(ARMS_ROOMS)) { expect(ARCHIVE.get(`archive.room.${slug}`)?.full.length, slug).toBeGreaterThan(40); }
    for (const f of live) { expect(f.loot.armory?.length, f.id).toBeGreaterThan(5); expect(f.loot.kit?.length, f.id).toBeGreaterThan(5); }
  });
  it('and guns still turn up in drawers, lockers and cars like anything else', () => {
    const plain = new Set(live.flatMap(f => Object.entries(f.loot).filter(([k]) => k !== 'armory' && k !== 'kit').flatMap(([, t]) => t!.map(e => e.id))));
    for (const g of ['pistol', 'compact_pistol', 'snub_revolver', 'pocket_pistol', 'revolver', 'single_shotgun', 'double_barrel', 'pump_shotgun', 'rimfire_rifle', 'hunting_rifle']) expect(plain.has(`item.weapon.${g}`), g).toBe(true);
  });
});
