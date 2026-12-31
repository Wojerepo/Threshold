/**
 * Small authoring DSL for room modules and loot tables.
 *
 * Coordinates are metres from the room centre: +x east, +z south. `rot` is in quarter turns and 0 faces south (+z).
 * Repeating helpers (`along`, `row`, `grid`, `scatter`) quietly skip any slot that would block a doorway or overlap
 * something solid, so place landmarks first and fill around them afterwards.
 */
import type { LightPlacement, LootContainerKind, LootEntry, PropKind, PropPlacement, RoomFeatures, RoomModuleDef, Wall } from '@threshold/shared';
import { propDef, Rng, rotY } from '@threshold/shared';

type Extra = Partial<Omit<PropPlacement, 'kind' | 'x' | 'z' | 'rot'>>;
type LightExtra = Partial<Omit<LightPlacement, 'x' | 'z'>>;
interface Box { x: number; z: number; hx: number; hz: number }

/** Depth in front of each doorway that must stay free of solid things. */
export const DOOR_CLEAR = 1.3;
/** Rotation that makes a prop standing against a wall face into the room. */
const FACE_IN: Record<Wall, number> = { n: 0, w: 1, s: 2, e: 3 };
/** Mounting height for things that hang rather than stand. */
const HANG: Partial<Record<PropKind, number>> = {
  whiteboard: 0.9, corkboard: 1.1, painting: 1.3, exit_sign: 2.25, electrical_panel: 0.8, vent: 0.25, porthole: 1.2,
  graffiti: 0.8, meg_banner: 1.5, medkit_wall: 1.2, anomaly_clock: 1.6, neon_sign: 2.4, valve: 0.9, departures_board: 2.1, chalkboard: 0.9, op_light: 1.75, mirror_ball: 2.4, basketball_hoop: 2.1,
};
const r2 = (n: number) => Math.round(n * 100) / 100;
const footprint = (kind: PropKind, rot: number) => {
  const d = propDef(kind);
  return rot % 2 ? { hx: d.d / 2, hz: d.w / 2 } : { hx: d.w / 2, hz: d.d / 2 };
};
const hit = (a: Box, b: Box, gap = 0) => Math.abs(a.x - b.x) < a.hx + b.hx + gap - 1e-6 && Math.abs(a.z - b.z) < a.hz + b.hz + gap - 1e-6;

export class RoomBuilder {
  readonly props: PropPlacement[] = [];
  readonly lights: LightPlacement[] = [];
  readonly walls: NonNullable<RoomModuleDef['walls']> = [];
  private readonly solids: Box[] = [];
  private readonly doorZones: Box[];
  private readonly rng: Rng;
  constructor(id: string, readonly w: number, readonly d: number, readonly h: number, doors: RoomModuleDef['doors']) {
    this.rng = new Rng(id);
    const c = DOOR_CLEAR / 2;
    this.doorZones = doors.map(({ wall, at }) => wall === 'n' ? { x: at, z: -d / 2 + c, hx: 0.75, hz: c }
      : wall === 's' ? { x: at, z: d / 2 - c, hx: 0.75, hz: c }
        : wall === 'e' ? { x: w / 2 - c, z: at, hx: c, hz: 0.75 } : { x: -w / 2 + c, z: at, hx: c, hz: 0.75 });
  }

  /** Place one prop exactly here. */
  put(kind: PropKind, x: number, z: number, rot = 0, extra: Extra = {}): this {
    const q = ((rot % 4) + 4) % 4, y = extra.y ?? HANG[kind];
    const p: PropPlacement = { kind, x: r2(x), z: r2(z) };
    if (q) p.rot = q;
    Object.assign(p, extra);
    if (y) p.y = y;
    this.props.push(p);
    if (propDef(kind).solid && (y ?? 0) < 1.6) this.solids.push({ x, z, ...footprint(kind, q) });
    return this;
  }
  /** Stand (or hang) a prop with its back against a wall. */
  wall(wall: Wall, kind: PropKind, at: number | number[], extra: Extra = {}): this {
    for (const a of Array.isArray(at) ? at : [at]) { const s = this.wallSlot(wall, kind, a); this.put(kind, s.x, s.z, FACE_IN[wall], extra); }
    return this;
  }
  /** Repeat a prop along a wall between two offsets. */
  along(wall: Wall, kind: PropKind, from: number, to: number, step: number, extra: Extra = {}): this {
    for (let a = from; a <= to + 1e-6; a += step) { const s = this.wallSlot(wall, kind, a); this.tryPut(kind, s.x, s.z, FACE_IN[wall], extra); }
    return this;
  }
  row(kind: PropKind, x: number, z: number, dx: number, dz: number, n: number, rot = 0, extra: Extra = {}): this {
    for (let i = 0; i < n; i++) this.tryPut(kind, x + dx * i, z + dz * i, rot, extra);
    return this;
  }
  grid(kind: PropKind, xs: number[], zs: number[], rot = 0, extra: Extra = {}): this {
    for (const x of xs) for (const z of zs) this.tryPut(kind, x, z, rot, extra);
    return this;
  }
  /** Seeded scatter. Solid props keep a walkable gap from each other. */
  scatter(kind: PropKind, n: number, extra: Extra = {}, gap = 0.95): this {
    const solid = propDef(kind).solid, g = solid ? gap : 0;
    for (let i = 0, tries = 0; i < n && tries < 400; tries++) {
      const rot = this.rng.int(0, 3), f = footprint(kind, rot);
      const x = r2(this.rng.range(-this.w / 2 + f.hx + 0.1, this.w / 2 - f.hx - 0.1)), z = r2(this.rng.range(-this.d / 2 + f.hz + 0.1, this.d / 2 - f.hz - 0.1));
      if (this.free({ x, z, ...f }, g, solid)) { this.put(kind, x, z, rot, extra); i++; }
    }
    return this;
  }
  /** Vertical stack of the same prop. */
  stack(kind: PropKind, x: number, z: number, n: number, rot = 0, extra: Extra = {}): this {
    const h = propDef(kind).h;
    for (let i = 0; i < n; i++) this.put(kind, x, z, rot, i ? { ...extra, y: r2((extra.y ?? 0) + h * i) } : extra);
    return this;
  }
  /** Goods standing on a pallet. */
  palletOf(kind: PropKind, x: number, z: number, n = 1): this { return this.put('pallet', x, z).stack(kind, x, z, n, 0, { y: 0.15 }); }
  /** Interior partition, 0.2 m thick. */
  part(x1: number, z1: number, x2: number, z2: number, h?: number): this {
    this.walls.push(h === undefined ? { x1, z1, x2, z2 } : { x1, z1, x2, z2, h });
    this.solids.push({ x: (x1 + x2) / 2, z: (z1 + z2) / 2, hx: Math.abs(x2 - x1) / 2 + 0.1, hz: Math.abs(z2 - z1) / 2 + 0.1 });
    return this;
  }

  // ---- lights ----
  light(x: number, z: number, extra: LightExtra = {}): this { this.lights.push({ x: r2(x), z: r2(z), ...extra }); return this; }
  /** Evenly spaced ceiling lights. One in `bad` flickers when given. */
  lit(nx: number, nz: number, extra: LightExtra = {}, bad = 0): this {
    let i = 0;
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++, i++) {
      const flick = bad && i % bad === bad - 1 ? { flicker: 0.6 } : {};
      this.light(((a + 0.5) / nx - 0.5) * this.w, ((b + 0.5) / nz - 0.5) * this.d, { ...extra, ...flick });
    }
    return this;
  }

  // ---- furniture groups ----
  /** Desk with its chair on the side the desk faces. */
  desk(x: number, z: number, rot = 0, extra: Extra = {}, screen = true): this {
    this.put('desk', x, z, rot, extra);
    if (screen) this.local('monitor', x, z, rot, 0.1, -0.1, 0, { y: 0.75 }); else this.local('papers', x, z, rot, 0.2, 0, 0, { y: 0.75 });
    return this.local('office_chair', x, z, rot, 0, 0.8, 2);
  }
  /** Desk against a wall. */
  deskAt(wall: Wall, at: number, screen = true): this { const s = this.wallSlot(wall, 'desk', at); return this.desk(s.x, s.z, FACE_IN[wall], {}, screen); }
  /** Two cubicles back to back, 2 m wide and 3.6 m deep including chair space. */
  pod(x: number, z: number, screen = true): this {
    for (const [dz, r] of [[0.5, 0], [-0.5, 2]] as const) {
      this.desk(x, z + dz, r, {}, screen);
      this.local('cubicle_wall', x, z + dz, r, -0.95, 0.45, 1);
    }
    return this.put('cubicle_wall', x, z, 0);
  }
  /** Bed with its headboard on the wall, nightstand and lamp beside it. */
  bed(wall: Wall, at: number, side: 1 | -1 = 1, lamp = true): this {
    this.wall(wall, 'bed', at);
    const n = at + side * 1.05;
    this.wall(wall, 'nightstand', n);
    if (lamp) this.wall(wall, 'desk_lamp', n, { y: 0.55 });
    return this;
  }
  /** Table with chairs on both long sides. */
  dining(x: number, z: number, rot = 0, kind: 'table' | 'round_table' | 'party_table' = 'table', chairs = 4): this {
    this.put(kind, x, z, rot);
    const off = propDef(kind).d / 2 + 0.2, dx = chairs > 2 ? 0.35 : 0;
    for (let i = 0; i < chairs; i++) { const s = i % 2 ? 1 : -1, l = i < 2 ? -dx : dx; this.local('chair', x, z, rot, l, s * off, s > 0 ? 2 : 0); }
    return this;
  }
  /** Couch facing a coffee rug and a television, all along local +z. */
  lounge(x: number, z: number, rot = 0, tv = true): this {
    this.put('couch', x, z, rot).local('rug', x, z, rot, 0, 1.4, 0);
    if (tv) this.local('tv', x, z, rot, 0, 2.6, 2);
    return this;
  }
  /** Continuous pipe along a wall, near the ceiling unless told otherwise. */
  pipes(wall: Wall, y = this.h - 0.6): this {
    const len = wall === 'n' || wall === 's' ? this.w : this.d;
    const n = Math.floor(len / 3);
    for (let i = 0; i < n; i++) this.wall(wall, 'pipe_run', (i - (n - 1) / 2) * 3, { y: r2(y) });
    return this;
  }
  /** Somebody slept here. */
  camp(x: number, z: number, rot = 0, fire = true): this {
    this.put('sleeping_bag', x, z, rot).local('backpack_abandoned', x, z, rot, 0.8, -0.6, 0);
    return fire ? this.local('campfire', x, z, rot, 0, 1.9, 0) : this;
  }

  private local(kind: PropKind, x: number, z: number, rot: number, lx: number, lz: number, lr: number, extra: Extra = {}): this {
    const o = rotY(lx, lz, rot * Math.PI / 2);
    return this.put(kind, x + o.x, z + o.z, rot + lr, extra);
  }
  private wallSlot(wall: Wall, kind: PropKind, at: number) {
    const off = propDef(kind).d / 2 + 0.03;
    return wall === 'n' ? { x: at, z: -this.d / 2 + off } : wall === 's' ? { x: at, z: this.d / 2 - off }
      : wall === 'e' ? { x: this.w / 2 - off, z: at } : { x: -this.w / 2 + off, z: at };
  }
  private free(b: Box, gap: number, solid: boolean) {
    return !(solid && this.doorZones.some(z => hit(b, z))) && !this.solids.some(s => hit(b, s, gap));
  }
  private tryPut(kind: PropKind, x: number, z: number, rot: number, extra: Extra) {
    const solid = propDef(kind).solid, f = footprint(kind, rot), y = extra.y ?? HANG[kind] ?? 0;
    const inside = Math.abs(x) + f.hx <= this.w / 2 + 1e-6 && Math.abs(z) + f.hz <= this.d / 2 + 1e-6;
    // hung props only care about full-height doorways, never about furniture beneath them
    const ok = y >= 1.6 ? true : y > 0 ? !this.doorZones.some(d => hit({ x, z, ...f }, d)) : this.free({ x, z, ...f }, 0, solid);
    if (inside && ok) this.put(kind, x, z, rot, extra);
  }
}

interface RoomOpts extends Pick<RoomModuleDef, 'role' | 'minDepth' | 'maxDepth' | 'weight' | 'features'> {
  /** true = documented by the archive entry `archive.room.level_<n>.<slug>` */
  doc?: boolean;
}
/** `'n0 e-2.5'` becomes a door in the middle of the north wall and one 2.5 m north of centre on the east wall. */
const parseDoors = (spec: string): RoomModuleDef['doors'] => spec.split(' ').map(s => ({ wall: s[0] as Wall, at: Number(s.slice(1)) }));

/** Returns the `room(...)` function for one floor. */
export const roomsFor = (floor: number) =>
  (slug: string, name: string, [w, d, h]: [number, number, number], doorSpec: string, build: (b: RoomBuilder) => unknown, opts: RoomOpts = {}): RoomModuleDef => {
    const id = `room.level_${floor}.${slug}`, doors = parseDoors(doorSpec), b = new RoomBuilder(id, w, d, h, doors), { doc, ...rest } = opts;
    build(b);
    return {
      id, name, w, d, h, doors, ...(b.walls.length ? { walls: b.walls } : {}), props: b.props, lights: b.lights, ...rest,
      ...(doc ? { subject: `archive.room.level_${floor}.${slug}` } : {}),
    };
  };
/** Marks a prop as the evidence for an anomaly entry. */
export const anomaly = (slug: string): Extra => ({ subject: `archive.anomaly.${slug}` });

// ---- loot ----
/** [id without the `item.` prefix, weight, minDepth?, min?, max?] */
export type Loot = [id: string, weight: number, minDepth?: number, min?: number, max?: number];
/** Merge loot rows into a table. Later rows replace earlier ones with the same id; weight 0 removes it. */
export const loot = (...lists: Loot[][]): LootEntry[] => {
  const out = new Map<string, LootEntry>();
  for (const [slug, weight, minDepth, min, max] of lists.flat()) {
    const id = `item.${slug}`;
    if (weight <= 0) { out.delete(id); continue; }
    out.set(id, { id, weight, ...(min ? { min, max: max ?? min } : {}), ...(minDepth ? { minDepth } : {}) });
  }
  return [...out.values()];
};
/** What you would expect to find in each container anywhere. Floors extend these with their own finds. */
export const BASE = {
  desk: [['junk.paperclips', 14], ['junk.mug', 9], ['research.document_page', 10], ['power.battery', 8], ['weapon.box_cutter', 6], ['weapon.letter_opener', 5], ['weapon.stapler', 5],
    ['food.granola_bar', 6], ['food.candy_bar', 5], ['junk.keycard', 3], ['tool.film', 2], ['tool.flashlight', 2], ['medical.sedatives', 1, 2]],
  cabinet: [['research.document_page', 18, 0, 1, 2], ['junk.old_newspaper', 10], ['junk.paperclips', 10], ['tool.film', 4], ['junk.vhs_tape', 4], ['junk.trophy', 2], ['component.glass', 3]],
  locker: [['component.cloth', 9, 0, 1, 2], ['power.battery', 6], ['medical.bandage', 6], ['food.chips', 4], ['junk.wallet', 4], ['tool.flashlight', 4], ['pack.rig_basic', 3], ['pack.backpack_school', 3], ['tool.crowbar', 2], ['tech.radio', 2, 2]],
  crate: [['component.scrap', 11, 0, 1, 3], ['food.canned_beans', 9], ['food.crackers', 7], ['water.clean_bottle', 6], ['component.cloth', 6, 0, 1, 2], ['component.wiring', 5, 0, 1, 2], ['component.glass', 4], ['cable.short', 2], ['power.fuel_can', 1, 3]],
  vending: [['food.chips', 14], ['food.candy_bar', 14], ['food.soda', 12], ['water.clean_bottle', 9], ['food.granola_bar', 7]],
  fridge: [['food.spoiled_mush', 10], ['food.sandwich', 7], ['food.apple', 7], ['food.cheese', 6], ['food.eggs', 5], ['food.raw_meat', 5], ['food.soda', 6], ['water.dirty_bottle', 4]],
  toolbox: [['component.scrap', 12, 0, 1, 2], ['component.wiring', 9, 0, 1, 2], ['weapon.pipe_wrench', 8], ['power.battery', 7], ['ammo.nails', 6, 0, 4, 10], ['tool.crowbar', 5], ['tool.repair_kit', 5], ['cable.short', 4], ['weapon.nail_gun', 2, 3], ['weapon.welding_torch', 1, 4]],
  medkit: [['medical.bandage', 15, 0, 1, 2], ['medical.first_aid', 6], ['medical.antibiotics', 4], ['medical.sedatives', 5], ['water.purification_tabs', 4]],
  suitcase: [['component.cloth', 11, 0, 1, 2], ['junk.wallet', 6], ['junk.toy', 4], ['food.candy_bar', 5], ['medical.bandage', 4], ['junk.old_newspaper', 5], ['tool.film', 3], ['tool.camera', 1, 2], ['junk.gold_watch', 1, 2], ['pack.backpack_hiker', 0.6, 4]],
  barrel: [['junk.empty_bottle', 9], ['component.scrap', 9, 0, 1, 2], ['water.dirty_bottle', 8], ['power.fuel_can', 4, 1], ['weapon.chain', 2]],
  corpse: [['junk.wallet', 10], ['research.document_page', 8], ['medical.bandage', 5], ['power.battery', 5], ['tool.flashlight', 4], ['water.almond', 3], ['junk.gold_watch', 2], ['pack.rig_basic', 2], ['tool.video_camera', 1, 3]],
  nest: [['component.cloth', 8], ['component.jelly', 7], ['research.entity_sample', 7], ['junk.wallet', 4]],
  car: [['power.fuel_can', 6], ['junk.old_newspaper', 7], ['food.chips', 5], ['junk.wallet', 5], ['tool.crowbar', 4], ['power.battery', 5], ['component.scrap', 7], ['tool.repair_kit', 2]],
  meg: [['water.almond', 10, 0, 1, 2], ['food.mre', 9], ['medical.first_aid', 7], ['power.battery', 8, 0, 1, 2], ['tool.film', 5], ['tech.radio', 5], ['research.document_page', 5], ['tech.fire_salt', 4], ['tool.beacon', 3], ['tech.spray', 3], ['pack.rig_meg', 1, 3], ['tool.scanner', 1, 3], ['tool.portable_stove', 2, 2], ['pack.backpack_meg', 0.5, 5]],
  dresser: [['component.cloth', 14, 0, 1, 2], ['junk.wallet', 6], ['junk.old_newspaper', 4], ['medical.sedatives', 3], ['junk.gold_watch', 2], ['power.battery', 3], ['junk.toy', 3]],
  kitchen: [['junk.cutlery', 12], ['weapon.kitchen_knife', 6], ['weapon.frying_pan', 5], ['food.canned_soup', 6], ['food.instant_noodles', 6], ['food.rice', 5], ['food.canned_beans', 5], ['junk.mug', 7], ['weapon.cleaver', 2, 2]],
  poolbin: [['component.cloth', 10], ['junk.toy', 7], ['weapon.chlorine', 4], ['water.purification_tabs', 5], ['weapon.pool_hook', 3], ['junk.empty_bottle', 6]],
  mailbox: [['junk.old_newspaper', 14], ['research.document_page', 7], ['junk.keycard', 2], ['junk.toy', 2]],
  armory: [['ammo.pistol', 9, 0, 4, 12], ['ammo.rimfire', 7, 0, 8, 24], ['ammo.shells', 6, 0, 3, 8], ['ammo.revolver', 6, 0, 4, 10], ['weapon.pocket_pistol', 2], ['weapon.compact_pistol', 1.5], ['weapon.single_shotgun', 1.5], ['weapon.trench_knife', 2], ['weapon.riot_baton', 2], ['medical.bandage', 4, 0, 1, 2]],
  kit: [['food.mre', 9], ['water.canteen', 7], ['gear.boots_combat', 4], ['gear.helmet_steel', 4], ['gear.jacket_field', 4], ['gear.mask_surplus', 4], ['medical.field_dressing', 6], ['tool.gun_oil', 4], ['power.battery', 5], ['junk.dog_tags', 4]],
  floor: [['junk.paperclips', 9], ['junk.empty_bottle', 9], ['junk.old_newspaper', 8], ['food.spoiled_mush', 4], ['component.scrap', 5]],
} satisfies Record<LootContainerKind, Loot[]>;
export const wiki = (n: number) => `https://backrooms.fandom.com/wiki/Level_${n}`;
/** Everyday tables plus a floor's own finds, for the containers that floor really has. */
export const stock = (kinds: LootContainerKind[], extra: Partial<Record<LootContainerKind, Loot[]>> = {}): Partial<Record<LootContainerKind, LootEntry[]>> =>
  Object.fromEntries([...new Set([...kinds, ...Object.keys(extra), 'floor', 'corpse', 'meg'] as LootContainerKind[])].map(k => [k, loot(BASE[k] as Loot[], extra[k] ?? [])]));
