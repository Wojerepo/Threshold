import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ARMORY, ARMOUR, ITEMS } from '@threshold/content';
import { ARMS_ID, gunParts, isGun } from '../packages/client/src/render/items_arms.ts';
import { BLOWS, TRACKS, holdOf, trackOf } from '../packages/client/src/render/holds.ts';
const pub = (p: string) => new URL(`../packages/client/public/art/${p}`, import.meta.url);
describe('armour', () => {
  it('has a model, a picture, a place to be found and a price in comfort', () => {
    const wear = (JSON.parse(readFileSync(pub('characters/characters.json'), 'utf8')) as { wear: Record<string, { file: string; slot: string }> }).wear;
    expect(ARMOUR.length).toBeGreaterThanOrEqual(10); expect(new Set(ARMOUR.map(a => a.wear!.slot))).toEqual(new Set(['body', 'headwear', 'hands', 'feet', 'accessory']));
    for (const a of ARMOUR) { const w = a.wear!, m = wear[w.model]; expect(m, a.id).toBeTruthy(); expect(m!.slot).toBe(w.slot); expect(existsSync(pub(m!.file))).toBe(true); expect(existsSync(pub(`icons/${a.id}.webp`))).toBe(true); expect(ARMORY.some(e => e.id === a.id)).toBe(true); expect(w.armor!).toBeGreaterThan(0.04); expect(a.weight).toBeGreaterThan(0.5); expect(Object.keys(a.salvage ?? {}).every(k => ITEMS.has(k))).toBe(true); }
  });
});
describe('what a hand closes on', () => {
  it('every gun and hand weapon with ammunition of its own is modelled here, in parts that can move', () => {
    for (const d of ITEMS.values()) if (d.weapon?.kind === 'gun' && !/nail_gun|kalthoff/.test(d.id)) { expect(ARMS_ID.test(d.id), d.id).toBe(true); expect(isGun(d.id)).toBe(true); const g = gunParts(d.id), a = d.weapon.action; expect(g.parts.has('trigger')).toBe(true); expect(g.parts.has(a === 'pump' ? 'pump' : a === 'bolt' ? 'bolt' : a === 'lever' ? 'lever' : a === 'break' ? 'barrel' : a === 'revolver' ? 'cyl' : 'slide'), `${d.id} ${a}`).toBe(true); if (!d.weapon.single && a !== 'break') expect(g.parts.has('mag'), d.id).toBe(true); }
  });
  it('every item has a hold and every blow and movement has its path', () => {
    const box = { min: { x: -0.03, y: 0, z: -0.03 }, max: { x: 0.03, y: 0.15, z: 0.03 } };
    for (const d of ITEMS.values()) { const h = holdOf(d.id, d.weapon ? 'melee' : 'small', box); expect(BLOWS[h.blow], d.id).toBeTruthy(); for (const n of [...h.rest, ...h.right.p, ...h.draw]) expect(Number.isFinite(n), d.id).toBe(true); const [y, z] = [h.right.y, h.right.z], c = Math.hypot(y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0]) / Math.hypot(...y) / Math.hypot(...z); expect(c, `${d.id}: the wrist cannot lie along the grip`).toBeGreaterThan(0.6); }
    for (const l of ['Drinking', 'Eating', 'Treating', 'Reading', 'Working', 'Building', 'Searching']) expect(TRACKS[trackOf(l, 'item.food.canned_beans')], l).toBeTruthy();
  });
});
