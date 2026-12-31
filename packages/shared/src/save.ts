/**
 * Save system. Rules that must never be broken:
 *  - saves refer to content by stable string id only;
 *  - ids this build does not know are moved to `legacy` with where they came from, never deleted, and restored if the id returns;
 *  - every shape change bumps SCHEMA_VERSION and adds a migration + a fixture in /saves;
 *  - a save written by a NEWER build is refused, never "repaired".
 */
import { insert, type Container, type ItemStack } from './grid.ts';
import type { Fixture } from './rules.ts';
import { WEAR_SLOTS, type ItemDef, type WearSlot } from './content-types.ts';

import type { Finish, Zone } from './finishes.ts';
export const SCHEMA_VERSION = 5;

export interface Difficulty { sealTimer: number; aggression: number; spoilage: number; drain: number; routing?: number /* no longer used: the signal always holds still */ } // multipliers, 1 = default
export const defaultDifficulty = (): Difficulty => ({ sealTimer: 1, aggression: 1, spoilage: 1, drain: 1 });
export interface CableSave { itemId: string; outlet: string; length: number; damaged: boolean }
export interface FurnitureSave { uid: string; itemId: string; x: number; z: number; rot: number; condition: number; on: boolean; fuel?: number; cable?: CableSave | null; stock?: number }
export interface OutletSave {
  id: string; x: number; z: number;
  /** wall and strip are fixed. The rest are free ends of cords lying about: three sockets, one socket, or a machine's plug that is in nothing */
  kind: 'wall' | 'strip' | 'lead' | 'single' | 'plug';
  /** free ends only: what the other end is in (an outlet, another cord's end, or for a plug the machine), which cord, and how high it lies */
  from?: string; itemId?: string; length?: number; y?: number;
}
export interface ArchiveSave { level: 0 | 1 | 2; at: number; shots: number; resolved?: boolean }
export interface CatalogSlot { itemId: string; cost: number; stock: number; /** the usual price, when this is a bargain */ was?: number; blueprint?: string; components?: Record<string, number> }
export interface PlayerSave {
  name: string; health: number; food: number; water: number; sanity: number; sick: number;
  pockets: Container; rig: Container | null; rigItem: string | null; backpack: Container | null; packItem: string | null; secure: Container;
  hands: ItemStack | null; hotbar: (string | null)[];
  /** worn gear; `head` always holds a respirator */
  wear: Record<WearSlot, ItemStack | null>;
  /** body variation 0..1 per axis and skin tone, chosen in the wardrobe */
  look: Look;
}
export interface Look { body: 'a' | 'b'; skin: number; height: number }
export const STARTER_WEAR: Record<WearSlot, string | null> = { head: 'item.gear.mask_half', headwear: null, body: 'item.gear.jacket_field', hands: 'item.gear.gloves_work', feet: 'item.gear.boots_work', accessory1: null, accessory2: null };
export interface CacheSave { id: string; floorId: string; seed: number; room: string; depth: number; x: number; z: number; owner: string; items: ItemStack[]; at: number }
export interface LegacyBucket { items: (ItemStack & { from: string })[]; furniture: FurnitureSave[]; other: Record<string, unknown> }
export interface SaveGame {
  schemaVersion: number; id: string; name: string; createdAt: string; updatedAt: string; contentVersion: string;
  worldTime: number;                   // seconds the base has been running; spoilage is relative to this
  difficulty: Difficulty; seed: number;
  base: { tier: number; power: number; /** breakers that are switched off: outlet ids, or 'main' */ breakers?: string[]; /** somebody left the breaker box door open */ boxOpen?: boolean; /** free ends of cords, where people put them down */ leads?: OutletSave[]; /** things left on the floor of the base */ ground?: { x: number; z: number; item: ItemStack }[]; furniture: FurnitureSave[]; outlets: OutletSave[]; /** where the stash, terminal and archive were moved to */ fixtures?: Partial<Record<Fixture, { x: number; z: number; rot: number }>>; /** sections dug out of the ground around the core, as 'column,row' */ dug: string[]; /** papered, painted and laid surfaces, by part of the base */ finish: Partial<Record<Zone, Finish>>; /** times the ceiling was raised */ lift: number };
  stash: Container; containers: Record<string, Container>;
  players: Record<string, PlayerSave>;
  economy: { rc: number; catalog: CatalogSlot[]; refreshAt: number; submitted: Record<string, number> };
  research: { rp: number; archive: Record<string, ArchiveSave>; blueprints: string[]; unlocked: string[]; milestones: string[]; /** where the threshold has been lately, newest last */ recent?: string[] };
  floors: Record<string, { seed: number; visits: number }>;
  caches: CacheSave[];
  stats: Record<string, number>;
  legacy: LegacyBucket;
}

type Json = Record<string, any>;
/** migrations[n] upgrades a save from schema n to n+1. Each is pure and idempotent. */
export const migrations: Record<number, (s: Json) => Json> = {
  // v1 (first vertical slice): one flat stash list with a freshness percentage, abstract power number, no cables.
  1: s => {
    if (s.schemaVersion !== 1) return s;
    const now = s.worldTime ?? 0;
    const conv = (i: Json): Json => {
      const { freshness, itemId, count, grid, ...rest } = i;
      const o: Json = { ...rest, uid: i.uid ?? `m1-${itemId}-${grid?.x ?? 0}-${grid?.y ?? 0}`, itemId, count, x: grid?.x ?? 0, y: grid?.y ?? 0, rot: grid?.rot ? 1 : 0 };
      if (freshness !== undefined) o.legacyFreshness = freshness; // resolved to ageing minutes at load, when the item definition is known
      return o;
    };
    return {
      ...s, schemaVersion: 2, worldTime: now,
      stash: { w: s.stash?.w ?? 10, h: s.stash?.h ?? 8, items: (s.stash?.items ?? []).map(conv) },
      containers: Object.fromEntries(Object.entries(s.containers ?? {}).map(([k, c]: [string, any]) => [k, { ...c, items: c.items.map(conv) }])),
      base: {
        ...s.base,
        outlets: s.base?.outlets ?? [{ id: 'outlet-0', x: -2.9, z: 1.2, kind: 'wall' }],
        furniture: (s.base?.furniture ?? []).map((f: Json) => ({ condition: 1, on: true, cable: null, ...f })),
      },
    };
  },
  // v2 -> v3: archive becomes levels with variants, per-player gear, death caches carry their level seed.
  2: s => {
    if (s.schemaVersion !== 2) return s;
    const docs = s.research?.documented ?? [];
    const { documented: _d, ...research } = s.research ?? {};
    return {
      ...s, schemaVersion: 3,
      research: {
        rp: 0, blueprints: [], unlocked: [], milestones: [], ...research,
        archive: { ...Object.fromEntries(docs.map((id: string) => [id, { level: 2, at: 0, shots: 1 }])), ...(research.archive ?? {}) },
      },
      floors: s.floors ?? {},
      caches: (s.caches ?? []).map((c: Json) => ({ seed: 0, room: '', x: 0, z: 0, at: 0, ...c })),
      stats: s.stats ?? {},
      difficulty: { ...defaultDifficulty(), ...(s.difficulty ?? {}) },
    };
  },
  // v3 -> v4: worn gear. Everyone already in a base is issued the starter set; nobody walks in there without a respirator.
  3: s => {
    if (s.schemaVersion !== 3) return s;
    return {
      ...s, schemaVersion: 4,
      players: Object.fromEntries(Object.entries(s.players ?? {}).map(([k, p]: [string, any], n) => [k, {
        ...p, look: p.look ?? { body: n % 2 ? 'b' : 'a', skin: 0.4, height: 0.5 },
        wear: p.wear ?? Object.fromEntries(Object.entries(STARTER_WEAR).map(([slot, id]) => [slot, id ? { uid: `m4-${k}-${slot}`, itemId: id, count: 1, x: 0, y: 0, rot: 0 } : null])),
      }])),
    };
  },
  // v4 -> v5: the base can be dug outward. Its room now has a fixed depth measured from the threshold wall, so everything standing in it
  // moves by one constant and keeps its place relative to that wall and to everything else. The room depths are written out: they are history.
  4: s => {
    if (s.schemaVersion !== 4) return s;
    const depth = [8, 10, 12, 15][Math.max(0, Math.min(3, s.base?.tier ?? 0))]!, dz = (depth - 21) / 2, move = (o: Json): Json => (Number.isFinite(o?.z) ? { ...o, z: Math.round((o.z + dz) * 1000) / 1000 } : o);
    return { ...s, schemaVersion: 5, base: { ...s.base, dug: s.base?.dug ?? [], finish: s.base?.finish ?? {}, lift: s.base?.lift ?? 0, furniture: (s.base?.furniture ?? []).map(move), outlets: (s.base?.outlets ?? []).map(move) }, ...(s.legacy ? { legacy: { ...s.legacy, furniture: (s.legacy.furniture ?? []).map(move) } } : {}) };
  },
};

export class SaveError extends Error {}

/** Run every migration in sequence. Never mutates the input, so the caller still holds the original as a backup. */
export function migrate(raw: unknown): Json {
  if (!raw || typeof raw !== 'object') throw new SaveError('Save is not an object');
  let s = structuredClone(raw) as Json;
  if (!Number.isInteger(s.schemaVersion) || s.schemaVersion < 1) throw new SaveError('Save has no schemaVersion');
  if (s.schemaVersion > SCHEMA_VERSION) throw new SaveError(`This save was written by a newer version of THRESHOLD (schema ${s.schemaVersion}, this build reads ${SCHEMA_VERSION}). Update the game to open it.`);
  while (s.schemaVersion < SCHEMA_VERSION) {
    const v = s.schemaVersion as number, m = migrations[v];
    if (!m) throw new SaveError(`No migration from schema ${v}`);
    s = m(s);
    if (s.schemaVersion !== v + 1) throw new SaveError(`Migration ${v} did not advance the schema`);
  }
  return s;
}

const emptyLegacy = (): LegacyBucket => ({ items: [], furniture: [], other: {} });
/** Migrate, fill defaults, quarantine unknown ids and restore quarantined ids this build knows again. */
export function loadSave(raw: unknown, items: Map<string, ItemDef>, blank: SaveGame): SaveGame {
  const m = migrate(raw);
  const s = { ...blank, ...m, base: { ...blank.base, ...m.base }, economy: { ...blank.economy, ...m.economy }, research: { ...blank.research, ...m.research } } as SaveGame;
  s.legacy = { ...emptyLegacy(), ...(m.legacy ?? {}) };
  const defs = (id: string) => items.get(id);
  let n = 0;
  const uid = () => `r${s.worldTime.toFixed(0)}-${n++}`;
  const fix = (it: ItemStack & { legacyFreshness?: number }) => {
    const def = items.get(it.itemId);
    if (it.legacyFreshness !== undefined && def) {
      if (def.spoilageRate) it.spoil = { used: (1 - it.legacyFreshness) / def.spoilageRate, at: s.worldTime, mult: 0.75 };
      delete it.legacyFreshness;
    }
    if (def?.spoilageRate && !it.spoil) it.spoil = { used: 0, at: s.worldTime, mult: 0.75 };
    return it;
  };
  const sweep = (c: Container | null | undefined, from: string) => {
    if (!c) return;
    c.items = c.items.filter(it => {
      if (items.has(it.itemId)) { fix(it); return true; }
      s.legacy.items.push({ ...it, from }); return false;
    });
  };
  sweep(s.stash, 'c:stash');
  for (const [k, c] of Object.entries(s.containers)) sweep(c, `c:${k}`);
  for (const [k, p] of Object.entries(s.players)) {
    for (const slot of ['pockets', 'rig', 'backpack', 'secure'] as const) sweep(p[slot], `p:${k}:${slot}`);
    for (const w of WEAR_SLOTS) { const it = p.wear[w]; if (it && !items.get(it.itemId)?.wear) { s.legacy.items.push({ ...it, from: `p:${k}:wear` }); p.wear[w] = null; } }
    p.wear.head ??= { uid: `h-${k}`, itemId: STARTER_WEAR.head!, count: 1, x: 0, y: 0, rot: 0 };
    if (p.hands && !items.has(p.hands.itemId)) { s.legacy.items.push({ ...p.hands, from: `p:${k}:hands` }); p.hands = null; }
  }
  for (const g of s.base.ground ?? []) if (items.has(g.item.itemId)) fix(g.item);
  for (const c of s.caches) for (const it of c.items) if (items.has(it.itemId)) fix(it); // unknown ids stay inside the cache untouched
  s.base.furniture = s.base.furniture.filter(f => { if (items.get(f.itemId)?.furniture) return true; s.legacy.furniture.push(f); return false; });
  // restore anything this build knows again
  s.legacy.furniture = s.legacy.furniture.filter(f => { if (!items.get(f.itemId)?.furniture) return true; s.base.furniture.push(f); return false; });
  s.legacy.items = s.legacy.items.filter(l => {
    if (!items.has(l.itemId)) return true;
    const { from: _f, ...it } = l;
    const st = fix(it as ItemStack);
    return !insert(s.stash, defs, st, s.worldTime, uid);
  });
  return s;
}
