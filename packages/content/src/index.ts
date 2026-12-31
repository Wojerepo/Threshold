/** Content registry. Systems read the maps; `registerPack` adds mods without touching the base game. */
import type { ArchiveDef, ContentPack, EntityDef, FloorDef, ItemDef, LootContainerKind, LootEntry, MilestoneDef, RecipeDef } from '@threshold/shared';
import { buildArchive, PROP_HAULS, PROP_SUBJECTS, resourceArchive, roomArchive } from './archive.ts';
import { BASE_ENTITIES } from './entities.ts';
import { SET_ENTITIES } from './sets/index.ts';
import { FLOORS as RAW_FLOORS } from './floors/index.ts';
import { FURNITURE as BASE_FURNITURE } from './furniture.ts';
import { FLOOR_EVENTS, FLOOR_JOBS } from './jobs.ts';
import { ARMOUR } from './armour.ts';
import { ARMS, ARMORY } from './arms.ts';
import { armsRooms, KIT } from './caches.ts';
import { FURNITURE_MORE, placeFinds } from './furniture_more.ts';
import { GEAR as BASE_GEAR } from './gear.ts';
import { GEAR_MORE } from './gear_more.ts';
import { MORE_ITEMS, MORE_RECIPES } from './items_more.ts';
import { STRUCTURES } from './structures.ts';
import { BASE_ITEMS, LOOT_HINTS } from './items.ts';
import { BASE_MILESTONES } from './milestones.ts';
import { BASE_RECIPES } from './recipes.ts';

const GEAR: ItemDef[] = [...BASE_GEAR, ...GEAR_MORE], FURNITURE: ItemDef[] = [...BASE_FURNITURE, ...FURNITURE_MORE];
export { ARMORY, ARMOUR, FURNITURE, GEAR, STRUCTURES, LOOT_HINTS, PROP_HAULS, PROP_SUBJECTS, resourceArchive, roomArchive };
export { RUNES, RUNE_PATHS, RUNE_NAMES, routeOf } from './route.ts';
export const CONTENT_VERSION = '0.2.0';

/** Share of a table's authored weight that hinted items may add in total, so floors keep their character. */
const HINT_SHARE = 0.4;

/**
 * Finish the authored floors: items no floor placed by hand join the tables their hint names on their source floors,
 * and props get their default archive subject and furniture item where props.ts has none. Returns copies.
 */
export function finishFloors(floors: FloorDef[], items: ItemDef[]): FloorDef[] {
  const authored = new Set<string>();
  for (const f of floors) for (const [k, t] of Object.entries(f.loot)) if (k !== 'armory') for (const e of t ?? []) authored.add(e.id); // an armory lists every gun there is; that says nothing about where else one turns up
  return floors.map(f => {
    const add: Partial<Record<LootContainerKind, LootEntry[]>> = {};
    for (const it of items) {
      const hint = LOOT_HINTS[it.id];
      if (!hint || authored.has(it.id) || !it.sourceFloors.includes(f.id)) continue;
      const usable = hint.in.filter(k => f.loot[k]?.length);
      // nothing suitable on this floor: use its best-stocked table so the item still exists here
      const kinds = usable.length ? usable : (Object.keys(f.loot) as LootContainerKind[]).filter(k => f.loot[k]?.length).slice(0, 1);
      for (const k of kinds) (add[k] ??= []).push({ id: it.id, weight: hint.weight, ...(hint.max ? { min: 1, max: hint.max } : {}), ...(hint.minDepth ? { minDepth: hint.minDepth } : {}) });
    }
    const loot = { ...f.loot };
    for (const [k, extra] of Object.entries(add) as [LootContainerKind, LootEntry[]][]) {
      const base = f.loot[k]!, total = base.reduce((a, e) => a + e.weight, 0), mean = total / base.length;
      const want = extra.reduce((a, e) => a + e.weight * mean, 0), scale = mean * Math.min(1, (total * HINT_SHARE) / want);
      loot[k] = [...base, ...extra.map(e => ({ ...e, weight: +(e.weight * scale).toFixed(4) }))];
    }
    loot.armory ??= ARMORY; loot.kit ??= KIT;
    const modules = [...f.modules, ...armsRooms(f)].map(m => ({
      ...m,
      props: m.props.map(p => {
        const subject = p.subject ?? PROP_SUBJECTS[p.kind], haul = p.haul ?? (p.noHaul ? undefined : PROP_HAULS[p.kind]);
        return subject === p.subject && haul === p.haul ? p : { ...p, ...(subject ? { subject } : {}), ...(haul ? { haul } : {}) };
      }),
    }));
    placeFinds(f.id, modules);
    // anomalous furniture hides among its ordinary twins, once per source floor, in the deepest room that has one
    for (const it of items) if (it.furniture?.anomalous && it.sourceFloors.includes(f.id)) {
      const spots = modules.filter(m => m.role !== 'threshold').flatMap(m => m.props.flatMap((p, i) => p.kind === it.furniture!.prop && !p.haul && !p.noHaul ? [{ m, i }] : []));
      const s = spots.sort((a, b) => (b.m.minDepth ?? 0) - (a.m.minDepth ?? 0))[0];
      if (s) s.m.props[s.i] = { ...s.m.props[s.i]!, haul: it.id };
    }
    const jobs = f.jobs ?? FLOOR_JOBS[f.number], events = f.events ?? FLOOR_EVENTS[f.number];
    return { ...f, loot, modules, ...(jobs ? { jobs } : {}), ...(events ? { events } : {}) };
  });
}

/** A creature lives wherever a level puts it, so habitats never fall behind the levels. */
const entities = [...BASE_ENTITIES, ...SET_ENTITIES].map(e => ({ ...e, habitat: [...new Set([...e.habitat, ...RAW_FLOORS.filter(f => f.spawns.some(r => r.entity === e.id)).map(f => f.id)])] }));
const items = [...BASE_ITEMS, ...ARMS, ...MORE_ITEMS, ...ARMOUR, ...GEAR, ...FURNITURE, ...STRUCTURES];
const floors = finishFloors(RAW_FLOORS, items);
/** Everything currently loaded. `registerPack` appends to it in place. */
export const PACK: ContentPack = {
  version: CONTENT_VERSION, items, recipes: [...BASE_RECIPES, ...MORE_RECIPES], floors, entities: [...entities], archive: buildArchive(items, floors, entities), milestones: [...BASE_MILESTONES],
};

const index = <T extends { id: string }>(xs: T[], what: string): Map<string, T> => {
  const m = new Map<string, T>();
  for (const x of xs) { if (m.has(x.id)) throw new Error(`Duplicate ${what} id: ${x.id}`); m.set(x.id, x); }
  return m;
};
export const ITEMS: Map<string, ItemDef> = index(PACK.items, 'item');
export const RECIPES: Map<string, RecipeDef> = index(PACK.recipes, 'recipe');
export const FLOORS: Map<string, FloorDef> = index(PACK.floors, 'floor');
export const ENTITIES: Map<string, EntityDef> = index(PACK.entities, 'entity');
export const ARCHIVE: Map<string, ArchiveDef> = index(PACK.archive, 'archive');
export const MILESTONES: MilestoneDef[] = PACK.milestones;

export const itemDef = (id: string): ItemDef | undefined => ITEMS.get(id);

/**
 * Add a content pack (mod). Strictly additive: any id that already exists, or repeats inside the pack, throws and
 * nothing is registered. Room archive entries are generated for the pack's floors unless it brings its own.
 */
export function registerPack(p: Partial<ContentPack>): void {
  const archive = [...(p.archive ?? [])];
  const own = new Set(archive.map(a => a.id));
  for (const a of roomArchive(p.floors ?? [])) if (!own.has(a.id) && !ARCHIVE.has(a.id)) archive.push(a);
  const jobs: { map: { has(id: string): boolean }; add: { id: string }[]; what: string }[] = [
    { map: ITEMS, add: p.items ?? [], what: 'item' }, { map: RECIPES, add: p.recipes ?? [], what: 'recipe' }, { map: FLOORS, add: p.floors ?? [], what: 'floor' },
    { map: ENTITIES, add: p.entities ?? [], what: 'entity' }, { map: ARCHIVE, add: archive, what: 'archive' },
    { map: new Set(MILESTONES.map(m => m.id)), add: p.milestones ?? [], what: 'milestone' },
  ];
  for (const { map, add, what } of jobs) {
    index(add, what);
    for (const x of add) if (map.has(x.id)) throw new Error(`Content pack redefines existing ${what}: ${x.id}`);
  }
  const put = <T extends { id: string }>(xs: T[] | undefined, map: Map<string, T>, arr: T[]) => { for (const x of xs ?? []) { map.set(x.id, x); arr.push(x); } };
  put(p.items, ITEMS, PACK.items); put(p.recipes, RECIPES, PACK.recipes); put(p.floors, FLOORS, PACK.floors);
  put(p.entities, ENTITIES, PACK.entities); put(archive, ARCHIVE, PACK.archive);
  MILESTONES.push(...(p.milestones ?? []));
}
