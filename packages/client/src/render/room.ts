/** Turns a RoomInst into GPU resources: merged geometry, light list, shadow atlas and bounce light. */
import * as THREE from 'three';
import { topAt,
  DOOR_H, DOOR_W, Rng, doorPos, propDef, clamp, coreRect, DIG, nearestWall, hubOpen, cellRect, zoneOfFinish, type FinishDef, type Rect, type Shape, type Surface, type Zone, doorPassable, hashString, lerp, propObb, rotY, type BaseView, type DoorInst, type FloorDef, type FloorPalette, type ItemDef, type Obb, type RoomInst, type Wall, furnitureTop } from '@threshold/shared';
import * as Content from '@threshold/content';
import { Geo, type Motion } from './geo.ts';
import { Parts } from './movers.ts';
import { halves } from './split.ts';
import { POOL_SURFACE, basin, poolDrop, surfaceY } from './pool.ts';
import { D, S, T, TILE } from './textures.ts';
import type { Materials } from './materials.ts';
import { decal, glb, manifests, type Glb } from './art.ts';
import { MAT0, STUFF_OF, mid } from './pbr.ts';
import { bakeRoom, cancelBake, type BakeBox } from './bake.ts';
import { PROP_GLOW, buildProp, doorLeaf, propY, type PropCtx } from './props.ts';
import { SHINE_X } from './places_x.ts';

const C = Content as unknown as { FLOORS?: Map<string, FloorDef>; ITEMS?: Map<string, ItemDef> };
export const itemDef = (id: string): ItemDef | undefined => C.ITEMS?.get?.(id);
export const floorOf = (id: string): FloorDef | undefined => C.FLOORS?.get?.(id);
export const FALLBACK: FloorPalette = {
  wall: 0xc8b560, wall2: 0xa8964c, floor: 0x9a8a55, ceiling: 0xd8d0b0, trim: 0x8a7a4a, accent: 0xd8b050, light: 0xfff2c4, fog: 0x6a6038, fogDensity: 0.03, ambient: 0.45,
  grade: { tint: 0xfff6dc, sat: 0.95, contrast: 1.05 }, wallTex: 'wallpaper', floorTex: 'carpet', ceilTex: 'droptile',
};
/** Height at which hung furniture hangs. */
export { hangY } from './shared.ts'; import { hangY } from './shared.ts';
export const HUB: FloorPalette = {
  wall: 0x8c8678, wall2: 0x5f6a58, floor: 0x7d776b, ceiling: 0x7c776c, trim: 0x4f4a3f, accent: 0xe0a050, light: 0xffcf90, fog: 0x2a1f14, fogDensity: 0.014, ambient: 0.45,
  grade: { tint: 0xfff0dc, sat: 0.98, contrast: 1.05 }, wallTex: 'concrete', floorTex: 'concrete', ceilTex: 'concrete',
};
/** Test harness hook: palettes for floors that are not in the content pack. */
export const debugPalettes = new Map<string, FloorPalette>();
export function paletteOf(floorId: string): FloorPalette {
  const dbg = debugPalettes.get(floorId); if (dbg) return dbg;
  const p = C.FLOORS?.get?.(floorId)?.palette;
  if (floorId === 'hub') return p ? { ...HUB, ...p } : HUB;
  return p ? { ...FALLBACK, ...p, grade: { ...FALLBACK.grade, ...p.grade } } : FALLBACK;
}
const lighten = (h: number, t: number) => [16, 8, 0].reduce((o, s) => o | (Math.round(lerp((h >> s) & 255, 215, t)) << s), 0);
/** Outdoor floors have houses on them: same colours, but papered walls, boards underfoot and a real ceiling. */
function indoors(p: FloorPalette): FloorPalette {
  if (p.ceilTex !== 'sky') return p; const street = p.wallTex === 'siding' || p.wallTex === 'brick'; if (p.wallTex === 'field' && p.sky?.far === 'dunes') return { ...p, wallTex: 'brick', ceilTex: 'plaster', wall: 0xc2a878, wall2: 0x9a8056, ceiling: 0xb59b6c, floorTex: 'rock', floor: 0xa88f62, trim: 0x8a7248, ambient: 0.3, fog: 0x4a3a24, fogDensity: 0.02 };
  if (p.wallTex === 'field' && p.sky?.far === 'pillars') return { ...p, wallTex: 'wallpaper', ceilTex: 'droptile', wall: 0xb8a868, wall2: 0x9a8a50, ceiling: 0xc8c2a8, floorTex: 'carpet', floor: 0x8a7a50, fog: 0x5a5234, fogDensity: 0.02, ambient: 0.35, light: 0xfff0c4 };
  if (p.wallTex === 'field') return { ...p, wallTex: 'panel', ceilTex: 'plaster', wall: 0x7a5a3a, wall2: 0x5a4028, ceiling: 0x5d4128, floorTex: 'wood', floor: 0x8a6a44, fogDensity: p.fogDensity * 0.5 };
  return { ...p, ceilTex: 'plaster', ceiling: lighten(p.wall, 0.4), wallTex: p.wallTex === 'siding' ? 'wallpaper' : p.wallTex === 'void' || p.wallTex === 'rock' ? 'brick' : p.wallTex, wall: lighten(p.wall, 0.25), wall2: lighten(p.wall2, 0.15), floorTex: p.floorTex === 'asphalt' ? (street ? 'wood' : 'carpet') : p.floorTex === 'snow' || p.floorTex === 'rock' ? 'concrete' : p.floorTex, floor: lighten(p.floor, 0.25), trim: lighten(p.trim, 0.1), fogDensity: p.fogDensity * 0.4 };
}
/** sRGB hex -> the renderer's gamma-2 linear space. */
export const lin = (hex: number): [number, number, number] => { const c = (s: number) => { const v = ((hex >> s) & 255) / 255; return v * v; }; return [c(16), c(8), c(0)]; };
/** Lamp colours are softened: a hex tint read literally would drive saturated light and crush neighbouring hues. */
export const lampLin = (hex: number): [number, number, number] => { const c = lin(hex), m = Math.max(...c, 0.01); return c.map(v => lerp(v, m, 0.38)) as [number, number, number]; };
const tex = (k: string) => mid(`${k}.0`);
const WT: Record<FloorPalette['wallTex'], number> = { wallpaper: tex('wall.wallpaper'), concrete: tex('wall.concrete'), metal: tex('wall.metal'), panel: tex('wall.panel'), tile: tex('wall.tile'), rock: tex('wall.rock'), brick: tex('wall.brick'), hotel: tex('wall.hotel'), siding: tex('wall.siding'), void: tex('wall.concrete'), field: tex('wall.panel') };
const FT: Record<FloorPalette['floorTex'], number> = { carpet: tex('floor.carpet'), concrete: tex('floor.concrete'), tile: tex('floor.tile'), wood: tex('floor.wood'), rock: tex('floor.rock'), asphalt: tex('floor.asphalt'), hotelcarpet: tex('floor.hotelcarpet'), grate: tex('floor.grate'), snow: tex('floor.snow'), water: tex('floor.rock') };
const CT: Record<FloorPalette['ceilTex'], number> = { droptile: tex('ceil.droptile'), concrete: tex('ceil.concrete'), metal: tex('ceil.metal'), plaster: tex('ceil.plaster'), rock: tex('ceil.rock'), sky: tex('ceil.plaster'), tile: tex('ceil.tile') };
/** [dampness, decay, dust] by finish: how hard a place has been neglected. */
const NEGLECT: Partial<Record<FloorPalette['wallTex'], [number, number, number]>> = { wallpaper: [0.3, 0.45, 0.35], concrete: [0.45, 0.45, 0.6], metal: [0.5, 0.5, 0.4], panel: [0.1, 0.3, 0.25], tile: [0.5, 0.35, 0.1], rock: [0.7, 0.5, 0.2], brick: [0.45, 0.5, 0.6], hotel: [0.12, 0.35, 0.45], siding: [0.3, 0.5, 0.3] };

export interface RLight { /** its own shade is part of the lamp, not something that blocks it */ shade?: boolean; x: number; y: number; z: number; r: number; g: number; b: number; range: number; flicker: number; broken: boolean; lv: number; phase: number; halo: number; static?: boolean; ex: number; ez: number; kind: number }
export const LV_THRESH = 15, LV_STEADY = 16, MAX_IDX = 14;
/** Local frame of a wall: X along (mirrored on s/w), +Z into the room. */
export const wallYaw: Record<Wall, number> = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 };
export const wallSign: Record<Wall, number> = { n: 1, e: 1, s: -1, w: -1 };
export const wallHalf = (r: { w: number; d: number }, w: Wall) => (w === 'n' || w === 's' ? r.d / 2 : r.w / 2);
const wallLen = (r: { w: number; d: number }, w: Wall) => (w === 'n' || w === 's' ? r.w : r.d);
export const isSealed = (d: DoorInst) => d.kind === 'threshold' && !d.to;

export interface RoomBuild {
  id: string; rev: number; sig: string; inst: RoomInst; pal: FloorPalette; outdoor: boolean; hub: boolean; h: number;
  opaque: THREE.Scene; trans: THREE.Scene; geos: THREE.BufferGeometry[]; water: THREE.Mesh | null; sky: boolean;
  lights: RLight[]; atlas: THREE.DataTexture; bounce: THREE.DataTexture; rows: number; gh: number;
  /** average light the room gives off, for spill through doors and the depth-limit fill */
  glow: [number, number, number]; steam: { x: number; y: number; z: number; s: number }[];
  thresholds: { i: number; x: number; z: number; yaw: number; live: boolean }[];
  sparks: { x: number; y: number; z: number }[]; fires: { x: number; y: number; z: number }[];
  marks: { name: string; m: THREE.Matrix4[] }[]; used: number; wear: THREE.Vector4; vol: THREE.Data3DTexture[] | null; volN: [number, number, number]; bakeId: number; surfaces: number[]; kinds: Set<string>; insts: THREE.InstancedMesh[]; panels: { x: number; z: number; turn: boolean }[]; dead?: boolean;
  parts: Parts; /** what was already open and which doors were shut when this was built */ was: Was;
}

export interface Was { looted: Set<string>; /** opened in front of us */ fresh: Set<string>; shut: Map<number, string>; /** doors forced from the far side: their leaves hang in this room */ swung: Set<number>; /** and from this side: their boards lie here */ boards: Set<number> }
/** Things that move as a whole. */
const WHOLE: Record<string, Motion> = { float_ring: { how: 'bob', amp: 0.018 }, buoy: { how: 'bob', amp: 0.05 }, rocking_horse: { how: 'rock', near: 0.8 }, home_rocker: { how: 'rock', near: 0.75 }, balloons: { how: 'hang', length: 9, amp: 0.012, near: 0.7, gain: 0.5 } };
/** Machines you can feel through the floor while they run. */
const HUMS = /^(generator|generator_large|air_scrubber|purifier_unit|water_tank|machine_block)$/;
/** Furniture installed in the base, normalised for drawing. */
export interface HubItem { uid: string; kind: string; x: number; z: number; rot: number; powered: boolean; on: boolean; condition: number; level?: number; def: ItemDef | undefined; cable: { x: number; z: number; damaged: boolean; id: string; y: number; /** metres from the socket to the edge of the table it lies on */ edge: number } | null; seed: number; /** height of whatever it stands on */ up: number }
export function hubItems(base: BaseView | null): HubItem[] {
  if (!base) return [];
  return base.furniture.map(f => {
    const def = itemDef(f.itemId), o = f.cable ? base.outlets.find(q => q.id === f.cable!.outlet) : undefined;
    return { uid: f.uid, kind: furnitureProp(f.itemId), x: f.x, z: f.z, rot: f.rot, powered: !!f.powered, on: f.on, condition: f.condition ?? 1, ...(def?.furniture?.fuelCap ? { level: Math.ceil(((f.fuel ?? 0) / def.furniture.fuelCap) * 10) / 10 } : {}), def, cable: o ? { x: o.x, z: o.z, damaged: !!f.cable!.damaged, id: f.cable!.itemId, y: o.kind === 'wall' ? 0.28 : (o.y ?? 0) + 0.02, edge: o.y ? overEdge(base, o.x, o.z, o.y, (f.x - o.x) / (Math.hypot(f.x - o.x, f.z - o.z) || 1), (f.z - o.z) / (Math.hypot(f.x - o.x, f.z - o.z) || 1)) : 0 } : null, seed: hashString(f.uid), up: furnitureTop(base.furniture, id => itemDef(id)?.furniture, def?.furniture, f.x, f.z, f.uid) };
  });
}
const GUESS: [RegExp, string][] = [[/desk/, 'desk'], [/chair\.office/, 'office_chair'], [/armchair/, 'armchair'], [/chair/, 'chair'], [/cabinet/, 'filing_cabinet'], [/cooler/, 'water_cooler'], [/vending/, 'vending_machine'], [/plant/, 'plant'], [/shelf/, 'shelf'], [/locker/, 'locker'], [/generator/, 'generator'], [/workbench/, 'workbench'], [/table/, 'table'], [/bed/, 'bed'], [/mattress/, 'mattress'], [/couch/, 'couch'], [/lamp\.desk/, 'desk_lamp'], [/lamp/, 'floor_lamp'], [/rug/, 'rug'], [/tv/, 'tv'], [/fridge/, 'fridge'], [/freezer/, 'freezer'], [/stove/, 'stove'], [/hydroponics/, 'hydroponics'], [/radio/, 'radio_set'], [/battery/, 'battery_bank'], [/purifier/, 'purifier_unit'], [/compost/, 'compost_bin']];
export function furnitureProp(itemId: string): string {
  const d = itemDef(itemId)?.furniture?.prop; if (d) return d;
  return GUESS.find(([r]) => r.test(itemId))?.[1] ?? 'crate';
}
export function hubSig(base: BaseView | null): string {
  if (!base) return '';
  return base.furniture.map(f => `${f.uid}:${f.itemId}:${f.x.toFixed(2)},${f.z.toFixed(2)},${f.rot.toFixed(2)}:${+f.powered}${+f.on}${f.cable ? f.cable.outlet + +f.cable.damaged : ''}${f.condition < 0.35 ? 'w' : ''}${f.fuel === undefined ? '' : Math.ceil((f.fuel / (itemDef(f.itemId)?.furniture?.fuelCap ?? 20)) * 10)}`).join('|') + '#' + base.outlets.map(o => `${o.id}${o.x.toFixed(2)},${o.z.toFixed(2)}${o.from ?? ''}`).join('|') + base.tier;
}

const noise3 = (x: number, y: number, z: number, s: number) => {
  const h = (a: number, b: number, c: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const l = (k: number) => lerp(lerp(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), lerp(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v);
  return lerp(l(0), l(1), w);
};

export function buildRoom(inst: RoomInst, mats: Materials, base: BaseView | null, sig: string, old?: RoomBuild, /** a door here was just forced from this side */ forced = false): RoomBuild {
  const inst3 = new Map<string, { glb: Glb; m: THREE.Matrix4[]; em: number[] }>(), kinds = new Set<string>();
  /** Draw with a real model when one has been made and has arrived; otherwise the stand-in is built into the room mesh. */
  const prop = (kind: string, c: PropCtx, seed: number, lit: boolean) => { kinds.add(kind); const files = manifests.props?.[kind]; if (files?.length) { const f = `props/${files[seed % files.length]!}`, q = glb(f, 2); if (q) { const at = g.matrix(), move = (ps: Glb['parts'], m: Motion, o: readonly [number, number, number], key: string) => ps.forEach((p, i) => g.parts!.push({ m, at: at.clone().multiply(new THREE.Matrix4().makeTranslation(...o)), own: { geo: p.geo, mat: p.mat, em: lit ? 1 : 0, pre: new THREE.Matrix4().makeTranslation(-o[0], -o[1], -o[2]).multiply(p.matrix) }, key: `${key}|${i}|${lit}` })), w = whole(kind, c.powered); if (w) { move(q.parts, w, [0, 0, 0], f); return; }
    const h = c.looted || g.live ? halves(f, q) : null; if (h) move(h.lid, { how: 'open', ...h.open, ...(g.live ? { id: g.live } : g.fresh ? {} : { was: true }) }, h.at, `${f}|lid${g.live ?? ''}`); const u = h ? `${f}|rest` : f, e = inst3.get(u) ?? { glb: h?.rest ?? q, m: [], em: [] }; inst3.set(u, e); e.m.push(g.matrix()); e.em.push(lit ? 1 : 0); return; } } const w = whole(kind, c.powered); if (w) g.part(w, () => buildProp(g, kind, c)); else buildProp(g, kind, c); };
  const whole = (kind: string, on?: boolean): Motion | undefined => WHOLE[kind] ?? (on && HUMS.test(kind) ? { how: 'hum', amp: /generator/.test(kind) ? 0.0016 : 0.0005 } : undefined);
  const hub = inst.floorId === 'hub', f = inst.features, outdoor = !!f.outdoor, shape: Shape = { tier: base?.tier ?? 0, dug: base?.dug ?? [] }, core = coreRect(shape.tier), fin = (z: Zone, s: Surface) => (hub ? zoneOfFinish(base?.finish, z, s) : undefined);
  let pal = outdoor || hub ? paletteOf(inst.floorId) : indoors(paletteOf(inst.floorId));
  if (hub) { const t = (d: FinishDef | undefined, v: number) => (d ? (d.tint === 0xffffff ? parseInt((manifests.materials?.[d.mat] as { avg?: string } | undefined)?.avg?.slice(1) ?? 'b0a890', 16) : d.tint) : v); pal = { ...pal, wall: t(fin('core', 'wall'), pal.wall), floor: t(fin('core', 'floor'), pal.floor), ceiling: t(fin('core', 'ceiling'), pal.ceiling) }; } // light bounces off what is really there
  const rng = new Rng((inst.seed ?? 0) ^ hashString(inst.id)), g = new Geo(), W = inst.w, Dp = inst.d; g.parts = [];
  const o0 = old && old.inst.id === inst.id && old.inst.seed === inst.seed ? old.was : undefined, was: Was = { looted: new Set(inst.props.filter(p => p.looted).map(p => p.id)), fresh: new Set(o0?.fresh), shut: new Map(inst.doors.filter(d => d.kind === 'locked' || d.kind === 'barricade').map(d => [d.i, d.kind])), swung: new Set(o0?.swung), boards: new Set(o0?.boards) };
  if (o0) { for (const id of was.looted) if (!o0.looted.has(id)) was.fresh.add(id); for (const [i, k] of o0.shut) if (!was.shut.has(i)) { if (!forced) was.swung.add(i); else if (k === 'barricade') was.boards.add(i); } }
  /** Fields have no walls to look at: only doors standing in the crop. */
  const open = outdoor && pal.wallTex === 'field';
  const rocky = pal.wallTex === 'rock', h = outdoor ? (rocky ? clamp(inst.h, 3, 5.5) : pal.wallTex === 'void' || open ? 6 : clamp(inst.h, 2.7, 3.2)) : Math.max(inst.h, 2.35);
  const wl = WT[pal.wallTex] ?? WT.concrete, fl = FT[pal.floorTex] ?? FT.concrete, cl = CT[pal.ceilTex] ?? CT.plaster;
  const wallPaint = (alt = false) => g.finish(wl, pal.wallTex === 'void' ? 0x0c0c10 : alt ? pal.wall2 : pal.wall, pal.wallTex === 'tile' ? 0.35 : pal.wallTex === 'void' ? 0 : 0.8);
  const glows: [number, number, number] = [0, 0, 0], lights: RLight[] = [], steam: RoomBuild['steam'] = [], thresholds: RoomBuild['thresholds'] = [], sparks: RoomBuild['sparks'] = [], fires: RoomBuild['fires'] = [];
  const doorsOn = (w: Wall) => inst.doors.filter(d => d.wall === w).map(d => ({ d, X: d.at * wallSign[w] })).sort((a, b) => a.X - b.X);

  // ---- floor & ceiling
  const rockFloor = pal.floorTex === 'rock' || pal.floorTex === 'snow';
  g.finish(fl, pal.floorTex === 'water' ? 0x2a3236 : pal.floor, pal.floorTex === 'snow' ? 0.1 : 0.7);
  const pool = basin(inst), fk = uvs(fl), slab = (x0: number, z0: number, x1: number, z1: number, y = 0) => { if (x1 - x0 > 0.005 && z1 - z0 > 0.005) g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 * fk, -z1 * fk, x1 * fk, -z0 * fk]); };
  if (hub) { if (!fin('core', 'floor')) slab(core.x0, core.z0, core.x1, core.z1); if (!fin('dug', 'floor')) for (const k of shape.dug) { const [i, j] = k.split(',').map(Number), q = cellRect(i!, j!); slab(q.x0, q.z0, q.x1, q.z1); } }
  else if (!pool) slab(-W / 2, -Dp / 2, W / 2, Dp / 2);
  else {
    const { x0, x1, z0, z1, depth: D0 } = pool; slab(-W / 2, -Dp / 2, W / 2, z0); slab(-W / 2, z1, W / 2, Dp / 2); slab(-W / 2, z0, x0, z1); slab(x1, z0, W / 2, z1); slab(x0, z0, x1, z1, -D0);
    const tiled = pal.wallTex === 'tile', bl = tiled ? WT.tile : fl, k = uvs(bl); if (tiled) g.finish(WT.tile, pal.wall, 0.4);
    const side = (a: [number, number], b: [number, number]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.quad([a[0], -D0, a[1]], [b[0], -D0, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [0, -D0 * k, L * k, 0]); };
    side([x0, z0], [x1, z0]); side([x1, z1], [x0, z1]); side([x1, z0], [x1, z1]); side([x0, z1], [x0, z0]);
    if (!rockFloor) { g.paint(tiled ? T.tile : T.concrete, tiled ? pal.trim : 0x8a8a80, { gloss: 0.5 }); const c = 0.26, y = 0; if (z0 > -Dp / 2 + c) g.box((x0 + x1) / 2, y, z0 - c / 2, x1 - x0 + c * 2, 0.022, c, 0.006); if (z1 < Dp / 2 - c) g.box((x0 + x1) / 2, y, z1 + c / 2, x1 - x0 + c * 2, 0.022, c, 0.006); if (x0 > -W / 2 + c) g.box(x0 - c / 2, y, (z0 + z1) / 2, c, 0.022, z1 - z0, 0.006); if (x1 < W / 2 - c) g.box(x1 + c / 2, y, (z0 + z1) / 2, c, 0.022, z1 - z0, 0.006); }
  }
  if (open) { const F = 380, a = -W / 2, b = W / 2, c = -Dp / 2, e = Dp / 2; g.finish(fl, pal.floor, pal.floorTex === 'snow' ? 0.1 : 0.7); slab(-F, -F, F, c); slab(-F, e, F, F); slab(-F, c, a, e); slab(b, c, F, e); } // the ground does not stop where the map does
  if (!outdoor) {
    if (pal.ceilTex === 'rock') rockSheet(g, W, Dp, (x, z) => { const e = Math.min(W / 2 - Math.abs(x), Dp / 2 - Math.abs(z)); return h + 0.3 - 0.75 * noise3(x * 0.6, 3, z * 0.6, 7) * clamp(e * 0.6 + 0.25) - 0.18 * noise3(x * 1.9, 1, z * 1.9, 3); }, pal.ceiling);
    else { g.finish(cl, pal.ceiling, 0.7); if (hub) { for (const [q, z] of [[core, 'core'], ...shape.dug.map(k => { const [i, j] = k.split(',').map(Number); return [cellRect(i!, j!), 'dug']; })] as [Rect, Zone][]) if (!fin(z, 'ceiling')) g.quad([q.x0, h, q.z0], [q.x1, h, q.z0], [q.x1, h, q.z1], [q.x0, h, q.z1], [q.x0, q.z0, q.x1, q.z1]); } else g.quad([-W / 2, h, -Dp / 2], [W / 2, h, -Dp / 2], [W / 2, h, Dp / 2], [-W / 2, h, Dp / 2], uvm(cl, W, Dp)); if (pal.pristine) { /* nothing up there but tile */ } else if (!hub) ceilingWorks(g, pal, W, Dp, h, rng); else if (!fin('core', 'ceiling')) { g.push(0, 0, (core.z0 + core.z1) / 2); ceilingWorks(g, pal, core.x1 - core.x0, core.z1 - core.z0, h, rng); g.pop(); } }
  }
  // ---- outer walls
  for (const w of ['n', 'e', 's', 'w'] as const) {
    const L = wallLen(inst, w), ds = doorsOn(w); g.push(...wpos(inst, w), wallYaw[w]);
    if (rocky) rockWall(g, L, h, ds.map(q => q.X), pal, inst.seed + w.charCodeAt(0), outdoor);
    else {
      const seg = (a: number, b: number, y0: number, y1: number) => { if (open || b - a < 0.01 || y1 - y0 < 0.01) return; const k = uvs(wl); wallPaint(); g.quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], [(a + 50) * k, y0 * k, (b + 50) * k, y1 * k]); };
      let x = -L / 2; const spans: [number, number][] = [];
      for (const { X } of ds) { spans.push([x, X - DOOR_W / 2]); x = X + DOOR_W / 2; if (!hub) seg(X - DOOR_W / 2, X + DOOR_W / 2, DOOR_H, h); }
      spans.push([x, L / 2]);
      if (hub) {
        const flat = w === 'n' || w === 's', lim = (flat ? [core.x0, core.x1] : [core.z0, core.z1]).map(v => v * wallSign[w]).sort((p, q) => p - q) as [number, number], touch = w === 'n' || (flat ? core.z1 >= Dp / 2 - 0.01 : core.x1 >= W / 2 - 0.01), cut = spans.splice(0);
        for (const [a, b] of cut) { const qs = [a, ...lim.filter(v => v > a + 0.01 && v < b - 0.01), b]; for (let i = 0; i + 1 < qs.length; i++) { const p = qs[i]!, q = qs[i + 1]!, m = (p + q) / 2; hubWall(g, pal, p, q, 0, h, fin(touch && m > lim[0] && m < lim[1] ? 'core' : 'dug', 'wall'), rng); } }
        for (const { X } of ds) hubWall(g, pal, X - DOOR_W / 2, X + DOOR_W / 2, DOOR_H, h, fin('core', 'wall'), rng);
      }
      else for (const [a, b] of spans) seg(a, b, 0, h);
      if (!outdoor && !hub && (pal.wallTex === 'wallpaper' || pal.wallTex === 'panel' || pal.wallTex === 'hotel')) { const k = pal.wallTex === 'hotel' ? 0.12 : 0.05; g.paint(T.wood, pal.trim, { gloss: 0.3 }).box(0, h - k, k / 5, L, k, k * 0.6, 0.008); }
      if (!hub && !open) for (const [a, b] of spans) trim(g, pal, a, b, h, outdoor, hub, rng);
      if (!hub && !open && !pal.pristine) wallDecor(g, pal, spans, h, outdoor, rng);
    }
    for (const { d, X } of ds) { g.push(X, 0, 0); doorFrame(g, inst, d, pal, wl, wallPaint, hub, outdoor, rng, was); g.pop(); if (d.kind === 'threshold') { const p = rotY(X, 0, wallYaw[w]), o = wpos(inst, w); thresholds.push({ i: d.i, x: o[0] + p.x, z: o[2] + p.z, yaw: wallYaw[w], live: !!d.to }); } }
    g.pop();
  }
  // ---- partitions
  for (const p of inst.walls) {
    const len = Math.hypot(p.x2 - p.x1, p.z2 - p.z1), ph = Math.min(p.h ?? h, h); if (len < 0.05) continue;
    g.push((p.x1 + p.x2) / 2, 0, (p.z1 + p.z2) / 2, -Math.atan2(p.z2 - p.z1, p.x2 - p.x1)); wallPaint(rng.chance(0.25));
    if (hub) { const mx = (p.x1 + p.x2) / 2 - (p.z2 - p.z1) / len * 0.2, mz = (p.z1 + p.z2) / 2 + (p.x2 - p.x1) / len * 0.2; g.push(0, 0, 0.1); hubWall(g, pal, -len / 2, len / 2, 0, h, fin(mx > core.x0 && mx < core.x1 && mz > core.z0 && mz < core.z1 ? 'core' : 'dug', 'wall'), rng); g.pop(); g.paint(T.concrete, 0x6d685c, { gloss: 0.1 }).box(0, 0, -0.02, len, h, 0.16, 0); }
    else if (rocky) { const n = Math.max(2, Math.round(len / 0.9)); for (let i = 0; i <= n; i++) for (let y = 0.2; y < ph; y += 0.75) g.ball(-len / 2 + (i / n) * len, y, 0, 0.62, 0.56, 0.3 + rng.next() * 0.12, 9, 6, (a, b, c) => 1 + 0.11 * Math.sin(a * 3.7 + i * 2.1) * Math.cos(b * 3.1 + y * 4) + 0.06 * Math.sin(c * 5 + i + b * 6)); }
    else {
      if (pool) g.box(0, -pool.depth, 0, len + 0.2, pool.depth, 0.2, 0);
      g.box(0, 0, 0, len + 0.2, ph, 0.2, 0.004); if (ph < h - 0.05) { g.paint(T.wood, pal.trim, { gloss: 0.3 }).box(0, ph, 0, len + 0.24, 0.04, 0.24); }
      if (!outdoor || pal.wallTex !== 'void') { g.paint(pal.wallTex === 'tile' ? T.tile : T.wood, pal.trim, { gloss: 0.3 }).box(0, 0, 0, len + 0.226, pal.wallTex === 'hotel' ? 0.16 : 0.1, 0.226, 0.004); if (pal.wallTex === 'hotel') g.box(0, 0.95, 0, len + 0.23, 0.05, 0.23, 0.01); }
    }
    g.pop();
  }
  // ---- fixtures and lights
  const addLight = (l: Omit<RLight, 'lv' | 'phase' | 'r' | 'g' | 'b' | 'ex' | 'ez' | 'kind'> & Partial<Pick<RLight, 'ex' | 'ez' | 'kind'>> & { color: number; intensity: number }): number => {
    const c = lampLin(l.color), lv = lights.length < MAX_IDX ? lights.length + 1 : LV_STEADY;
    lights.push({ x: l.x, y: l.y, z: l.z, r: c[0] * l.intensity, g: c[1] * l.intensity, b: c[2] * l.intensity, range: l.range, flicker: l.flicker, broken: l.broken, halo: l.halo, lv, phase: rng.next() * 50, static: l.static, ex: l.ex ?? 0.06, ez: l.ez ?? 0, kind: l.kind ?? 1, ...(l.shade ? { shade: true } : {}) });
    return lv;
  };
  const panels: RoomBuild['panels'] = [];
  const sun = outdoor ? pal.sky?.sun : undefined; if (sun) { const D = 1500, d = sunDir(sun); addLight({ x: d[0] * D, y: d[1] * D, z: d[2] * D, color: sun.color, intensity: (sun.k * (1 + D * D)) / 5.5, range: 1e5, flicker: 0, broken: false, halo: 0, kind: 2 }); } // so far off that its rays are parallel
  for (const l0 of inst.lights) {
    const l = { ...l0 };
    const kind = l.kind ?? (outdoor ? 'street' : pal.pristine ? 'panel' : hub ? 'bulb' : pal.ceilTex === 'droptile' ? 'panel' : 'bulb'), col = l.color ?? (kind === 'sodium' ? 0xffa850 : kind === 'pool' ? 0x9fe8e4 : pal.light), dead = !!l.broken || !!f.dark;
    const DY = { panel: h - 0.06, bulb: h - 0.55, sodium: h - 0.4, chandelier: h - 0.95, street: 4.3, pool: 0.35, glow: 0.6 }[kind], DI = { panel: 1, bulb: 0.95, sodium: 1.15, chandelier: 1.4, street: 2.6, pool: 0.9, glow: 0.6 }[kind], DR = { panel: 9, bulb: 8, sodium: 11, chandelier: 11, street: 13, pool: 9, glow: 6 }[kind];
    const turn = (Math.round(l.x * 7 + l.z * 3) & 1) === 0; if (kind === 'panel' && pal.ceilTex === 'droptile') { const a = (v: number) => Math.round(v / 0.6) * 0.6, b = (v: number) => (Math.floor(v / 0.6) + 0.5) * 0.6; l.x = turn ? a(l.x) : b(l.x); l.z = turn ? b(l.z) : a(l.z); } // sits in the ceiling grid
    if (kind === 'panel') panels.push({ x: l.x, z: l.z, turn });
    const y = kind === 'pool' && pool && poolDrop(inst, l.x, l.z, true) > 0 ? -Math.min(0.55, pool.depth * 0.5) : clamp(l.y ?? DY, 0.15, outdoor ? 9 : h - 0.05), lv = addLight({ x: l.x, z: l.z, y: kind === 'panel' ? y - 0.12 : y, color: col, intensity: DI * (l.intensity ?? 1) * clamp((Math.max(y, 0.1) / 2.7) ** 1.2, 1, 2.2), range: Math.max(l.range ?? DR, 3) * 1.15, flicker: l.flicker ?? 0, broken: dead, ex: kind === 'panel' ? (turn ? 0.57 : 0.27) : kind === 'sodium' ? 0.12 : kind === 'chandelier' ? 0.4 : 0.05, ez: kind === 'panel' ? (turn ? 0.27 : 0.57) : 0, kind: kind === 'panel' ? 0 : 1, halo: { panel: 0, bulb: 0.9, sodium: 1.2, chandelier: 1.1, street: 2.6, pool: 0.8, glow: 1.3 }[kind] });
    g.bone = 0; const on = (em = 1, c = col) => { g.paint(T.flat, dead ? 0x77756a : c, { em: dead ? 0 : em, grime: 0, gloss: 0.4 }); g.bone = dead ? 0 : lv; };
    const swung = (draw: () => void) => { if (outdoor || h - y < 0.2) draw(); else g.push(0, h, 0).part({ how: 'hang', length: Math.max(0.25, h - y), near: 0.9, gain: kind === 'chandelier' ? 0.05 : 0.16, light: lights.length - 1 }, () => { g.push(0, -h, 0); draw(); g.pop(); }).pop(); };
    g.push(l.x, 0, l.z);
    if (kind === 'panel') { g.push(0, h, 0, turn ? 0 : Math.PI / 2); g.paint(T.paintmetal, 0xd8d6c8, { gloss: 0.4 }).box(0, -0.035, 0.29, 1.2, 0.04, 0.035).box(0, -0.035, -0.29, 1.2, 0.04, 0.035).box(0.585, -0.035, 0, 0.035, 0.04, 0.56).box(-0.585, -0.035, 0, 0.035, 0.04, 0.56); on(0.95); g.box(0, -0.018, 0, 1.14, 0.02, 0.55, 0); g.bone = 0; g.paint(T.paintmetal, 0xc8c6b8).box(0, -0.028, 0, 1.14, 0.012, 0.015, 0); if (l.broken) { g.push(0.2, -0.02, 0, 0, 0, -0.5); g.paint(T.flat, 0xb8b6a8, { gloss: 0.7 }).cyl(0, -0.5, 0.12, 0.016, 0.016, 0.5, 6).pop(); } g.pop(); }
    else if (kind === 'bulb' || kind === 'sodium' || kind === 'chandelier') swung(() => { if (kind !== 'chandelier') { if (!outdoor || kind === 'bulb') g.paint(T.flat, 0x1c1a18, { gloss: 0.2 }).tube([[0, Math.max(y + 0.12, h), 0], [0, y + 0.1, 0]], 0.008, 4); if (kind === 'sodium') { g.paint(T.paintmetal, 0x55584f, { gloss: 0.5 }).lathe(0, y - 0.05, 0, [[0.24, 0], [0.2, 0.1], [0.07, 0.2], [0.05, 0.26], [0, 0.26]], 16); on(1); g.ball(0, y, 0, 0.09, 0.07, 0.09, 10, 6); } else { g.paint(T.flat, 0x2a2622).cyl(0, y + 0.05, 0, 0.022, 0.02, 0.07, 8); on(1); g.ball(0, y, 0, 0.045, 0.06, 0.045, 10, 7); } }
    else { g.paint(T.paintmetal, 0xa98c48, { gloss: 0.95 }).cyl(0, y, 0, 0.012, 0.012, Math.max(0.1, h - y), 6).lathe(0, y - 0.12, 0, [[0, 0], [0.05, 0.03], [0.09, 0.1], [0.04, 0.2], [0.02, 0.3], [0, 0.3]], 12); for (let i = 0; i < 8; i++) { const a = i * 0.785, c = Math.cos(a), s = Math.sin(a); g.bone = 0; g.paint(T.paintmetal, 0xa98c48, { gloss: 0.95 }).tube([[c * 0.05, y, s * 0.05], [c * 0.28, y - 0.1, s * 0.28], [c * 0.46, y + 0.03, s * 0.46]], 0.011, 5); g.paint(T.flat, 0xe8e0c8).cyl(c * 0.46, y + 0.03, s * 0.46, 0.014, 0.014, 0.08, 6); on(1); g.ball(c * 0.46, y + 0.14, s * 0.46, 0.02, 0.035, 0.02, 7, 5); g.bone = 0; g.paint(T.flat, 0xdfe6e8, { gloss: 1 }).ball(c * 0.3, y - 0.17, s * 0.3, 0.018, 0.035, 0.018, 5, 4); } } });
    else if (kind === 'street' && open && y > 5) { /* daylight, from nowhere in particular */ }
    else if (kind === 'street') { const near = inst.props.some(p => p.kind === 'street_lamp' && Math.hypot(p.x - l.x, p.z - l.z) < 1.6); if (!near) { g.push(0, y - 4.3, 0); buildProp(g, 'street_lamp', { r: rng, accent: 0, wall: 0, roomH: h, powered: !dead }); g.pop(); } }
    else if (kind === 'pool') { g.push(0, y, 0); on(0.9); g.ball(0, 0, 0, 0.13, 0.13, 0.05, 12, 8); g.pop(); }
    else { on(0.55); g.ball(0, y, 0, 0.07, 0.07, 0.07, 10, 7); }
    g.bone = 0; g.pop();
  }
  // ---- props
  for (const p of inst.props) {
    const r = new Rng(hashString(p.id) ^ (inst.seed ?? 0)), py = propY(p.kind, p.y), y = pool && poolDrop(inst, p.x, p.z, true) > 0 ? (/float_ring|buoy/.test(p.kind) ? POOL_SURFACE - 0.06 : /tile_(block|plinth)/.test(p.kind) ? py : py - pool.depth) : py, c: PropCtx = { r, accent: pal.accent, wall: rocky || pal.floorTex === 'rock' ? pal.wall : 0x8f8a80, roomH: h - y, looted: p.looted, locked: p.locked, on: p.on, condition: p.condition, dark: !!f.dark };
    if (p.kind === 'pillar' || open) c.wall = pal.wall;
    const lampy = p.kind === 'floor_lamp' || p.kind === 'desk_lamp'; if (lampy) { c.lit = r.chance(f.dark ? 0 : 0.6); if (c.lit) addLight({ x: p.x, y: y + (p.kind === 'floor_lamp' ? 1.45 : 0.34), z: p.z, color: 0xffca86, intensity: p.kind === 'floor_lamp' ? 0.7 : 0.4, range: 5.5, flicker: 0, broken: false, halo: 0.55 }); }
    const gl = (p.on ? (PROP_GLOW as Record<string, [number, number, number, number] | undefined>)[`${p.kind}:on`] : undefined) ?? PROP_GLOW[p.kind]; if (gl) { const q = rotY(0, p.kind === 'street_lamp' ? 0.8 : 0.3, p.rot); addLight({ x: p.x + q.x, y: y + gl[0], z: p.z + q.z, color: gl[1], intensity: gl[2] * 1.3 * (gl[0] > 3 ? 1.9 : 1), range: gl[3], flicker: p.kind === 'campfire' ? 0.3 : 0, broken: false, halo: 0.8 }); }
    if (p.kind === 'campfire') fires.push({ x: p.x, y, z: p.z });
    g.push(p.x, y, p.z, p.rot); g.fresh = was.fresh.has(p.id); g.live = p.kind === 'fix_breakers' ? 'breakers' : null; prop(p.kind, c, hashString(p.id), c.lit ?? !f.dark); g.fresh = false; g.live = null; g.pop();
  }
  // ---- features
  for (const v of f.vents ?? []) { g.push(v.x, outdoor ? 0.02 : h - 0.02, v.z, 0, outdoor ? -Math.PI / 2 : Math.PI / 2, 0, 1.1); g.push(0, -0.3, 0); buildProp(g, 'vent', { r: rng, accent: 0, wall: 0, roomH: h }); g.pop(); g.pop(); }
  for (const w of f.webs ?? []) { g.paint(T.web, 0x9aa0a0, { cut: true, gloss: 0.1 }); for (let i = 0; i < 5; i++) { g.push(w.x + rng.range(-w.r, w.r) * 0.5, rng.range(0, Math.max(0.1, h - 2)), w.z + rng.range(-w.r, w.r) * 0.5, rng.next() * 6.3, rng.range(-0.35, 0.35)); const s = rng.range(1.2, 2.3); g.card(0, 0, 0, s, s); g.pop(); } }
  if (f.steam) for (let i = 0; i < 7; i++) steam.push({ x: rng.range(-W / 2 + 0.7, W / 2 - 0.7), y: rng.range(0.2, 1.4), z: rng.range(-Dp / 2 + 0.7, Dp / 2 - 0.7), s: rng.range(1.5, 2.8) });
  if (rockFloor || rocky) edgeRubble(g, inst, pal, rng);
  // ---- hub furniture
  if (hub) hubDecor(g, inst, h, rng, shape, fin('core', 'floor'), fin('core', 'ceiling'), fin('core', 'wall')); if (hub) hubSurfaces(g, shape, h, fin);
  const items = hub ? hubItems(base) : [];
  for (const it of items) {
    const r = new Rng(it.seed), live = it.powered && it.on, fd = it.def?.furniture;
    const iy = hangY(it.kind, h) || it.up; g.push(it.x, iy, it.z, it.rot); const tall = fd?.structure && fd.structure !== 'floor' && h > 2.95 ? h / 2.9 : 1; if (tall > 1) g.stretch(tall); g.live = fd?.storage ? it.uid : null; prop(it.kind, { r, accent: pal.accent, wall: pal.wall, roomH: h - iy, powered: live, condition: it.condition, anomalous: fd?.anomalous ?? /anomalous/.test(it.def?.id ?? '') }, it.seed, live); g.live = null; g.pop();
    const L = fd?.light ?? (/lamp/.test(it.kind) ? { color: 0xffc27a, intensity: 1, range: 6.5 } : it.kind === 'tv' ? { color: 0x9ab8e0, intensity: 0.45, range: 4 } : it.kind === 'hydroponics' ? { color: 0xff9ae0, intensity: 0.45, range: 3.5 } : it.kind === 'fridge' ? { color: 0xbfe4ff, intensity: 0.12, range: 2.2 } : null);
    if (live && L) { const y = it.kind in SHINE_X ? it.up + SHINE_X[it.kind]! : it.kind === 'floor_lamp' ? 1.5 : it.kind === 'desk_lamp' ? it.up + 0.4 : it.kind === 'hydroponics' ? 1.05 : it.kind === 'tv' ? it.up + 0.45 : /ceiling_lamp|wall_lamp|string/.test(it.kind) ? iy + 0.05 : it.kind === 'wood_stove' ? 0.5 : 1.3, q = rotY(0, it.kind === 'tv' ? 0.6 : it.kind === 'home_pinball' || it.kind === 'home_heater' || it.kind === 'home_fish_tank' ? 0.35 : it.kind === 'fridge' || it.kind === 'wood_stove' ? 0.55 : it.kind === 'wall_lamp' ? 0.12 : 0, it.rot); addLight({ x: it.x + q.x, y, z: it.z + q.z, color: L.color, intensity: clamp(L.intensity, 0.1, 1.6), range: L.range, flicker: it.kind === 'tv' ? 0.35 : 0, broken: false, shade: it.kind in SHINE_X || /lamp|tv|stove|hydro/.test(it.kind), halo: it.kind in SHINE_X ? (/lamp/.test(it.kind) ? 0.22 : 0) : /lamp/.test(it.kind) ? 0.8 : 0 }); }
    if (it.cable) { cable(g, it, r); if (it.cable.damaged) { const t = 0.5; sparks.push({ x: lerp(it.x, it.cable.x, t), y: 0.05, z: lerp(it.z, it.cable.z, t) }); } }
  }
  if (hub) for (const o of base?.outlets ?? []) outlet(g, inst, o, base!);

  // ---- water
  const opaque = new THREE.Scene(), trans = new THREE.Scene(); opaque.matrixWorldAutoUpdate = true;
  const geos: THREE.BufferGeometry[] = [], insts: THREE.InstancedMesh[] = []; let water: THREE.Mesh | null = null;
  if (f.water && f.water.depth > 0.01) {
    const r = pool ? { x: (pool.x0 + pool.x1) / 2, z: (pool.z0 + pool.z1) / 2, w: pool.x1 - pool.x0, d: pool.z1 - pool.z0 } : f.water.rect ?? { x: 0, z: 0, w: W, d: Dp };
    const wg = new THREE.PlaneGeometry(r.w, r.d); wg.rotateX(-Math.PI / 2); geos.push(wg); water = new THREE.Mesh(wg, mats.water); water.position.set(r.x, surfaceY(inst)!, r.z); water.renderOrder = 1; water.updateMatrixWorld(); trans.add(water);
  }
  for (const [buf, m] of [[g.solid, mats.solid], [g.cut, mats.cut]] as const) if (buf.n) { const q = buf.toGeometry(); geos.push(q); const me = new THREE.Mesh(q, m); me.matrixAutoUpdate = false; me.frustumCulled = false; opaque.add(me); }

  if (open && f.cover) for (const m of grow(inst, f.cover, pal, mats)) { opaque.add(m); insts.push(m); }
  let n = 0; for (const l of lights) if (!l.broken && l.kind !== 2) { glows[0] += l.r; glows[1] += l.g; glows[2] += l.b; n++; }
  const k = n ? 1.9 / Math.max(6, (W * Dp) / 7) : 0; glows[0] *= k; glows[1] *= k; glows[2] *= k; if (sun) { const c = lampLin(sun.color); for (const i of [0, 1, 2] as const) glows[i] += c[i] * sun.k * 0.5; }
  for (const { glb: q, m, em } of inst3.values()) for (const p of q.parts) { const geo = new THREE.InstancedBufferGeometry(); geo.index = p.geo.index; for (const k of ['position', 'normal', 'uv']) if (p.geo.attributes[k]) geo.setAttribute(k, p.geo.attributes[k]!); const par = new Float32Array(m.length * 4); m.forEach((_, i) => par.set([0, 0, 0, em[i]!], i * 4)); geo.setAttribute('iPar', new THREE.InstancedBufferAttribute(par, 4)); const me = new THREE.InstancedMesh(geo, mats.textured(p.mat), m.length); m.forEach((x, i) => me.setMatrixAt(i, x.clone().multiply(p.matrix))); me.computeBoundingSphere(); me.matrixAutoUpdate = false; opaque.add(me); insts.push(me); }
  const one = (d: Uint8Array | Uint16Array, f: THREE.PixelFormat, t: THREE.TextureDataType) => { const x = new THREE.DataTexture(d as unknown as Uint8Array<ArrayBuffer>, 1, 1, f, t); x.needsUpdate = true; return x; }, hf = THREE.DataUtils.toHalfFloat, ng = pal.pristine ? [-0.3, -0.3, -0.2] as [number, number, number] : NEGLECT[pal.wallTex] ?? [0.3, 0.4, 0.4], sd = new Rng((inst.seed ?? 0) + 91), vary = (v: number, a: number) => clamp(v + sd.range(-a, a));
  const b: RoomBuild = { id: inst.id, rev: inst.rev, sig, inst, pal, outdoor, hub, h, opaque, trans, geos, water, sky: outdoor, lights, atlas: one(new Uint8Array([225, 225]), THREE.RGFormat, THREE.UnsignedByteType), bounce: one(new Uint16Array([hf(glows[0] * 0.5), hf(glows[1] * 0.5), hf(glows[2] * 0.5), hf(1)]), THREE.RGBAFormat, THREE.HalfFloatType), rows: 1, gh: 1, glow: glows, steam, thresholds, sparks, fires, marks: scatter(inst, pal, h, outdoor, hub, (x, y, z) => { if (!hub) return true; const s: Surface = y < 0.1 ? 'floor' : y > h - 0.1 ? 'ceiling' : 'wall', k = s === 'wall' ? 0.3 : 0, ix = x - Math.sign(x) * k, iz = z - Math.sign(z) * k; return !fin(ix > core.x0 && ix < core.x1 && iz > core.z0 && iz < core.z1 ? 'core' : 'dug', s); }), used: 0, was, parts: new Parts(g.parts, mats, opaque, lights),
    wear: new THREE.Vector4(clamp(vary(ng[0], 0.2) + (f.water && !pal.pristine ? 0.25 : 0) + (f.steam ? 0.2 : 0)), vary(ng[2], 0.12) * (pal.ceilTex === 'droptile' ? -1 : 1), vary(ng[1], 0.22), sd.next() * 5), vol: null, volN: [1, 1, 1], bakeId: 0, kinds, insts, surfaces: [...new Set(g.solid.mat.filter((v, i) => i % 4 === 0 && v >= MAT0))], panels };
  if (o0) b.parts.resume(old!.parts);
  if (old && old.vol && old.inst.rev === inst.rev && old.sig === sig && old.inst.seed === inst.seed && old.inst.moduleId === inst.moduleId && old.inst.floorId === inst.floorId) { b.atlas.dispose(); b.atlas = old.atlas; b.rows = old.rows; b.gh = old.gh; b.vol = old.vol; b.volN = old.volN; old.vol = null; old.atlas = new THREE.DataTexture(new Uint8Array(4), 1, 1); return b; }
  const bk = bakeRoom(bakeInput(inst, lights, items, h, pal, outdoor)); b.bakeId = bk.id;
  void bk.then(o => { if (b.dead) return; b.atlas.dispose(); const a = new THREE.DataTexture(o.px as Uint8Array<ArrayBuffer>, o.gw, o.gh * o.rows, THREE.RGFormat, THREE.UnsignedByteType); a.minFilter = a.magFilter = THREE.LinearFilter; a.needsUpdate = true; b.atlas = a; b.rows = o.rows; b.gh = o.gh; b.volN = o.n; b.vol = o.vol.map(v => { const t = new THREE.Data3DTexture(v as Uint16Array<ArrayBuffer>, ...o.n); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }); });
  return b;
}
export const sunDir = (s: { az: number; el: number }): [number, number, number] => { const a = (s.az * Math.PI) / 180, e = (s.el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
// ------------------------------------------------------------------------------------------------ growth
const TUFTS = new Map<string, THREE.BufferGeometry[]>();
/** Two-metre squares of blades, shared by every room and drawn many at a time. */
function tufts(kind: NonNullable<RoomInst['features']['cover']>): THREE.BufferGeometry[] {
  let t = TUFTS.get(kind); if (t) return t; const r = new Rng(hashString(kind));
  const [n, tall, wide, cols] = { grass: [34, 0.62, 0.022, [0x6f8a4a, 0x7f9552, 0x5d7a42, 0x98a062]], steppe: [8, 0.26, 0.011, [0x9a8c60, 0x857950, 0xa3966c]], dune: [2, 0.42, 0.012, [0x8f8a52, 0xa39a62]] }[kind] as [number, number, number, number[]];
  t = [0, 1, 2].map(() => { const g = new Geo(); for (let i = 0; i < n; i++) { const x = r.range(-1.05, 1.05), z = r.range(-1.05, 1.05); g.paint(T.flat, r.pick(cols), { gloss: 0.05, grime: 0.15 }); for (let k = 0; k < 4; k++) { const a = r.next() * 6.28, h = tall * r.range(0.6, 1.1), l = h * r.range(0.15, 0.5), dx = Math.cos(a), dz = Math.sin(a), ox = x + dx * 0.05, oz = z + dz * 0.05, px = -dz * wide, pz = dx * wide, mx = ox + dx * l * 0.35, mz = oz + dz * l * 0.35, tx = ox + dx * l, tz = oz + dz * l; g.quad([ox - px * 0.35, -0.03, oz - pz * 0.35], [ox + px * 0.35, -0.03, oz + pz * 0.35], [mx + px * 0.8, h * 0.6, mz + pz * 0.8], [mx - px * 0.8, h * 0.6, mz - pz * 0.8], [0, 0, 0.1, 0.5], true); g.quad([mx - px * 0.8, h * 0.6, mz - pz * 0.8], [mx + px * 0.8, h * 0.6, mz + pz * 0.8], [tx + px * 0.1, h, tz + pz * 0.1], [tx - px * 0.1, h, tz - pz * 0.1], [0, 0.5, 0.1, 1], true); } } const q = (g.cut.n ? g.cut : g.solid).toGeometry(); q.userData.shared = true; return q; });
  TUFTS.set(kind, t); return t;
}
function grow(inst: RoomInst, kind: NonNullable<RoomInst['features']['cover']>, pal: FloorPalette, mats: Materials): THREE.InstancedMesh[] {
  const r = new Rng((inst.seed ?? 0) ^ 0x6a55), geos = tufts(kind), out: THREE.InstancedMesh[] = [], P = 2, M = 24, C = 16, no: { x: number; z: number; hw: number; hd: number; rot: number }[] = [], w = inst.features.water?.rect; void pal;
  for (const p of inst.props) { const d = propObb(p), low = /road|rug|papers|path/.test(p.kind); if ((low || propDef(p.kind).solid) && (p.y ?? 0) < 1) no.push({ x: d.x, z: d.z, hw: d.hw + (low ? 0.7 : 0.15), hd: d.hd + (low ? 0.7 : 0.15), rot: d.rot }); }
  if (w) no.push({ x: w.x, z: w.z, hw: w.w / 2 + 0.9, hd: w.d / 2 + 0.9, rot: 0 });
  const cells = new Map<string, THREE.Matrix4[]>(), m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion();
  for (let x = -inst.w / 2 - M; x < inst.w / 2 + M; x += P) for (let z = -inst.d / 2 - M; z < inst.d / 2 + M; z += P) {
    const X = x + 1 + r.range(-0.4, 0.4), Z = z + 1 + r.range(-0.4, 0.4), s = r.range(0.75, 1.25), v = r.int(0, geos.length - 1), a = r.next() * 6.28; if (kind !== 'grass' && r.chance(0.35)) continue;
    if (no.some(b => { const c = Math.cos(b.rot), n = Math.sin(b.rot), dx = X - b.x, dz = Z - b.z; return Math.abs(dx * c - dz * n) < b.hw + 0.35 && Math.abs(dx * n + dz * c) < b.hd + 0.35; })) continue;
    if (inst.doors.some(d => { const o = doorPos(inst, d); return Math.hypot(o.x - X, o.z - Z) < 1.3; })) continue;
    const k = `${Math.floor(X / C)},${Math.floor(Z / C)},${v}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(m.compose(new THREE.Vector3(X, 0, Z), q.setFromEuler(e.set(0, a, 0)), new THREE.Vector3(s, s * r.range(0.8, 1.2), s)).clone());
  }
  for (const [k, l] of cells) { const me = new THREE.InstancedMesh(geos[Number(k.split(',')[2])]!, mats.cut, l.length); l.forEach((x, i) => me.setMatrixAt(i, x)); me.computeBoundingSphere(); me.matrixAutoUpdate = false; out.push(me); }
  return out;
}
const PLANE = new THREE.PlaneGeometry(1, 1);
/** Add marks whose pictures have loaded since the room was built. */
export function settle(b: RoomBuild, mats: Materials) {
  for (let i = b.marks.length - 1; i >= 0; i--) { const k = b.marks[i]!, d = decal(k.name); if (!d) continue; b.marks.splice(i, 1); const geo = new THREE.InstancedBufferGeometry(); geo.index = PLANE.index; for (const a of ['position', 'normal', 'uv']) geo.setAttribute(a, PLANE.attributes[a]!); geo.setAttribute('iPar', new THREE.InstancedBufferAttribute(new Float32Array(k.m.length * 4), 4)); const me = new THREE.InstancedMesh(geo, mats.textured(d, { decal: true }), k.m.length); k.m.forEach((m, j) => me.setMatrixAt(j, m)); me.frustumCulled = false; me.matrixAutoUpdate = false; b.opaque.add(me); b.insts.push(me); return; }
}
/** Marks of use, placed by the room's own seed so everyone sees the same ones. */
function scatter(inst: RoomInst, pal: FloorPalette, h: number, outdoor: boolean, hub: boolean, bare: (x: number, y: number, z: number) => boolean): RoomBuild['marks'] {
  const D_ = manifests.decals; if (!D_ || pal.pristine || pal.wallTex === 'rock' || pal.wallTex === 'void') return []; const r = new Rng((inst.seed ?? 0) ^ 0x5eed), out = new Map<string, THREE.Matrix4[]>(), names = Object.keys(D_), put = (n: string, m: THREE.Matrix4) => { const a = out.get(n); if (a) a.push(m); else out.set(n, [m]); };
  const of = (tag: string, no: RegExp) => names.filter(n => (D_[n]!.tags ?? []).includes(tag) && !no.test(n)), metal = pal.wallTex === 'metal', wallN = of('wall', metal ? /crack|dirt_corner|notice|poster/ : /rust|tape|stencil|dirt_corner/), dirt = names.filter(n => n === 'dirt_corner');
  const at = (n: string, pos: THREE.Vector3, e: THREE.Euler, s = 1) => { if (!bare(pos.x, pos.y, pos.z)) return; const d = D_[n]!; put(n, new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(e), new THREE.Vector3((d.w ?? 1) * s, (d.h ?? 1) * s, 1))); };
  for (const w of ['n', 'e', 's', 'w'] as const) { const L = wallLen(inst, w), o = wpos(inst, w), ds = inst.doors.filter(d => d.wall === w).map(d => d.at * wallSign[w]), free = (x: number, hw: number) => Math.abs(x) < L / 2 - hw - 0.05 && ds.every(d => Math.abs(d - x) > DOOR_W / 2 + hw + 0.16);
    const lay = (n: string, x: number, y: number, s = 1, roll = 0) => { const p = rotY(x, 0.006, wallYaw[w]); at(n, new THREE.Vector3(o[0] + p.x, y, o[2] + p.z), new THREE.Euler(0, wallYaw[w], roll, 'YXZ'), s); };
    for (let i = 0; i < L / (hub ? 2.2 : 1.9); i++) { const n = r.pick(wallN), d = D_[n]!, s = r.range(0.75, 1.2), x = r.range(-L / 2, L / 2), hh = (d.h ?? 1) * s; if (!free(x, ((d.w ?? 1) * s) / 2)) continue; if (/notice|poster|warning/.test(n)) { if (r.chance(0.4)) lay(n, x, r.range(1.35, 1.6), 1, r.range(-0.05, 0.05)); } else if (/run|stain|mould/.test(n)) lay(n, x, h - hh / 2 - 0.04, s); else if (/graffiti|arrow|hand/.test(n)) { if (r.chance(0.18)) lay(n, x, r.range(1.1, 1.6), 1, r.range(-0.06, 0.06)); } else if (/scuff/.test(n)) lay(n, x, r.range(0.3, 0.8), s, r.range(-0.3, 0.3)); else lay(n, x, clamp(r.range(0.4, h - 0.6), hh / 2 + 0.12, h - hh / 2 - 0.05), s); }
    if (dirt.length && !outdoor) for (let x = -L / 2 + 0.9; x < L / 2 - 0.8; x += r.range(1.7, 3.2)) if (free(x, 0.8) && r.chance(0.7)) lay('dirt_corner', x, 0.1 + 0.32, 1);
  }
  const fl = of('floor', /tape/); if (fl.length && !/snow|rock|water/.test(pal.floorTex) && !/carpet/.test(pal.floorTex)) for (let i = 0; i < (inst.w * inst.d) / 22; i++) at(r.pick(fl), new THREE.Vector3(r.range(-inst.w / 2 + 0.7, inst.w / 2 - 0.7), 0.004 + i * 0.0004, r.range(-inst.d / 2 + 0.7, inst.d / 2 - 0.7)), new THREE.Euler(-Math.PI / 2, 0, r.next() * 6.3), r.range(0.8, 1.4));
  const cl = of('ceiling', /crack/); if (cl.length && !outdoor && pal.ceilTex !== 'rock' && pal.ceilTex !== 'droptile') for (let i = 0; i < (inst.w * inst.d) / 30; i++) at(r.pick(cl), new THREE.Vector3(r.range(-inst.w / 2 + 0.7, inst.w / 2 - 0.7), h - 0.005, r.range(-inst.d / 2 + 0.7, inst.d / 2 - 0.7)), new THREE.Euler(Math.PI / 2, 0, r.next() * 6.3), r.range(0.9, 1.6));
  return [...out].map(([name, m]) => ({ name, m }));
}
export function disposeRoom(b: RoomBuild) { b.dead = true; b.parts.dispose(); cancelBake(b.bakeId); for (const m of b.insts) { if (!m.geometry.userData.shared) m.geometry.dispose(); m.dispose(); } for (const v of b.vol ?? []) v.dispose(); for (const g of b.geos) g.dispose(); b.atlas.dispose(); b.bounce.dispose(); b.opaque.clear(); b.trans.clear(); }

const wpos = (r: { w: number; d: number }, w: Wall): [number, number, number] => (w === 'n' ? [0, 0, -r.d / 2] : w === 's' ? [0, 0, r.d / 2] : w === 'e' ? [r.w / 2, 0, 0] : [-r.w / 2, 0, 0]);
const uvs = (l: number) => (l >= MAT0 || STUFF_OF[l] !== undefined ? 1 : 1 / (TILE[l] ?? 1));
const uvm = (l: number, w: number, d: number): [number, number, number, number] => { const k = uvs(l); return [-w / 2 * k, -d / 2 * k, w / 2 * k, d / 2 * k]; };

function trim(g: Geo, pal: FloorPalette, a: number, b: number, h: number, outdoor: boolean, hub: boolean, r: Rng) {
  const L = b - a, x = (a + b) / 2; if (L < 0.05) return; const t = pal.wallTex;
  if (outdoor) { if (t !== 'void') g.paint(t === 'siding' ? T.wood : T.concrete, pal.trim, { gloss: 0.1 }).box(x, h, 0, L, 0.1, 0.24).box(x, 0, 0.02, L, 0.16, 0.06); return; }
  if (t === 'tile') { g.paint(T.tile, pal.trim, { gloss: 0.7 }).box(x, 0, 0.01, L, 0.15, 0.04, 0.004); return; }
  g.paint(t === 'concrete' || t === 'metal' || t === 'brick' ? T.paintmetal : T.wood, pal.trim, { gloss: 0.3 }).box(x, 0, 0.012, L, t === 'hotel' ? 0.17 : 0.1, 0.026, 0.006);
  if (t === 'hotel') { g.box(x, 0.93, 0.016, L, 0.06, 0.036, 0.01); g.paint(T.wood, pal.wall2, { gloss: 0.35 }).box(x, 0.17, 0.004, L, 0.76, 0.012, 0); const n = Math.max(1, Math.round(L / 0.8)); g.paint(T.wood, pal.trim, { gloss: 0.4 }); for (let i = 0; i <= n; i++) g.box(a + 0.03 + (i / n) * (L - 0.06), 0.17, 0.01, 0.06, 0.76, 0.02, 0.004); }
  if ((t === 'concrete' || t === 'metal') && L > 2 && r.chance(0.7)) { const y = h - r.range(0.25, 0.5); g.paint(T.rust, 0xa89c90, { gloss: 0.35 }).push(a, y, 0.12, 0, 0, -Math.PI / 2).cyl(0, 0, 0, 0.055, 0.055, L, 9, false).cyl(-0.14, 0, -0.03, 0.03, 0.03, L, 7, false).pop(); g.paint(T.paintmetal, 0x55554f); for (let q = a + 0.5; q < b; q += 1.4) g.box(q, y - 0.08, 0.08, 0.03, 0.26, 0.16, 0.003); }
  if (t === 'concrete' && L > 1.5) { g.paint(T.concrete, pal.wall2, { gloss: 0.12, grime: 0.9 }); g.quad([a, 0.1, 0.003], [b, 0.1, 0.003], [b, 1.15, 0.003], [a, 1.15, 0.003], [a / 3, 0, b / 3, 0.35]); }
}
function wallDecor(g: Geo, pal: FloorPalette, spans: [number, number][], h: number, outdoor: boolean, r: Rng) {
  for (const [a, b] of spans) {
    if (b - a < 1.2) continue; const n = Math.floor((b - a) / 3.2 + r.next());
    for (let i = 0; i < n; i++) {
      const x = r.range(a + 0.4, b - 0.4), t = r.next();
      if (t < 0.12 && /concrete|brick/.test(pal.wallTex)) { g.paint(T.decal, pal.wall2, { cut: true, gloss: 0.1 }); g.card(x, r.range(0.4, 1.4), 0.004, 0.8, 0.8, g.cell(D.crack)); }
      else if (t < 0.62 && !outdoor) { g.paint(T.flat, 0xd8d2ba, { gloss: 0.4 }).box(x, 0.32, 0.006, 0.08, 0.12, 0.01, 0.003); g.paint(T.flat, 0x2a2620).box(x, 0.4, 0.0115, 0.02, 0.012, 0.002, 0).box(x, 0.355, 0.0115, 0.02, 0.012, 0.002, 0); }
      else if (t < 0.7 && !outdoor && pal.wallTex !== 'tile') { g.paint(T.signs, 0xe8e0cc); g.push(x, 1.35, 0.005, 0, 0, r.range(-0.06, 0.06)).card(0, 0, 0, 0.3, 0.4, g.cell(S.notice)).pop(); }
      else if (t < 0.78 && !outdoor && (pal.wallTex === 'wallpaper' || pal.wallTex === 'hotel')) { g.paint(T.plaster, 0xb8ac92, { grime: 0.8 }); const w = r.range(0.2, 0.45), y = r.range(0.8, h - 1); g.quad([x - w / 2, y, 0.003], [x + w * 0.35, y + 0.08, 0.003], [x + w / 2, y + r.range(0.5, 0.9), 0.003], [x - w * 0.3, y + r.range(0.6, 0.95), 0.003], [0, 0, 0.12, 0.3]); g.paint(T.wallpaper, pal.wall, { gloss: 0.05 }); g.quad([x - w / 2, y, 0.004], [x + w * 0.35, y + 0.08, 0.004], [x + w * 0.4, y - 0.16, 0.11], [x - w * 0.4, y - 0.2, 0.1], [0, 0, 0.3, 0.15], true); }
    }
  }
}
/** One stretch of base wall: patched together from what was lying about, or papered over and finished with skirting and a cornice. */
function hubWall(g: Geo, pal: FloorPalette, a: number, b: number, y0: number, y1: number, f: FinishDef | undefined, r: Rng) {
  const L = b - a, x = (a + b) / 2; if (L < 0.02) return; if (!f) { patchWall(g, a, b, y0, y1, r); if (!y0) trim(g, pal, a, b, y1, false, true, r); return; }
  g.paint(mid(f.id), f.tint, { grime: 0.04, gloss: 0 }).quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], [a + 50, y0, b + 50, y1]);
  const W = { grime: 0.04, gloss: 0.3 }, P = mid('finish.ceiling.plaster'); if (!y0) g.paint(P, f.trim, W).box(x, 0, 0.012, L, 0.14, 0.024, 0.006).box(x, 0, 0.02, L, 0.03, 0.04, 0.006); g.paint(P, f.trim, W).box(x, y1 - 0.07, 0.022, L, 0.07, 0.044, 0.012);
}
/** Finished floors and ceilings, laid over the bare ones part by part. */
function hubSurfaces(g: Geo, s: Shape, h: number, fin: (z: Zone, s: Surface) => FinishDef | undefined) {
  const c = coreRect(s.tier), cells = s.dug.map(k => k.split(',').map(Number) as [number, number]).map(([i, j]) => cellRect(i, j)), lay = (q: Rect, f: FinishDef, y: number, up: boolean) => { g.paint(mid(f.id), f.tint, { grime: 0.05, gloss: up ? 0.35 : 0 }); if (up) g.quad([q.x0, y, q.z1], [q.x1, y, q.z1], [q.x1, y, q.z0], [q.x0, y, q.z0], [q.x0, -q.z1, q.x1, -q.z0]); else g.quad([q.x0, y, q.z0], [q.x1, y, q.z0], [q.x1, y, q.z1], [q.x0, y, q.z1], [q.x0, q.z0, q.x1, q.z1]); };
  for (const [z, list] of [['dug', cells], ['core', [c]]] as const) { const f = fin(z, 'floor'), t = fin(z, 'ceiling'); for (const q of list) { if (f) lay(q, f, 0, true); if (t) lay(q, t, h, false); } }
  if (!fin('dug', 'ceiling')) { g.paint(T.planks, 0x7a6040, { gloss: 0.1 }); for (const q of cells) g.box((q.x0 + q.x1) / 2, h - 0.14, (q.z0 + q.z1) / 2, DIG, 0.14, 0.16, 0.012); } // timbers hold up the raw ground
}
function patchWall(g: Geo, a: number, b: number, y0: number, y1: number, r: Rng) {
  let x = a; const kinds: [number, number, number][] = [[T.concrete, 0x8d877a, 0.1], [T.concrete, 0x7d786c, 0.1], [T.corrugated, 0x8a8273, 0.35], [T.planks, 0x8a6a45, 0.1], [T.paintmetal, 0x5f6a58, 0.35], [T.planks, 0x76603f, 0.1], [T.paintmetal, 0x6a5a48, 0.3], [T.wood, 0x8f7448, 0.1]];
  while (x < b - 0.01) {
    let w = r.range(0.8, 1.7); if (b - (x + w) < 0.5) w = b - x; const split = y0 === 0 && r.chance(0.55) ? r.range(0.9, 1.7) : y1;
    for (const [p, q] of [[y0, split], [split, y1]] as const) if (q - p > 0.02) { const k = r.pick(kinds), u = uvs(k[0]); g.paint(k[0], k[1], { gloss: k[2], grime: 0.6 }); g.quad([x, p, 0], [x + w, p, 0], [x + w, q, 0], [x, q, 0], [(x + 40) * u, p * u, (x + w + 40) * u, q * u]); }
    g.paint(T.wood, 0x5f4630, { gloss: 0.15 }); if (split < y1) g.box(x + w / 2, split - 0.03, 0.008, w, 0.06, 0.025, 0.004);
    x += w; if (x < b - 0.05) g.box(x, y0, 0.01, 0.07, y1 - y0, 0.03, 0.004);
  }
}
function rockSheet(g: Geo, W: number, Dp: number, f: (x: number, z: number) => number, col: number) {
  const nx = Math.min(40, Math.max(4, Math.round(W / 0.7))), nz = Math.min(40, Math.max(4, Math.round(Dp / 0.7))), id: number[] = []; g.paint(T.rock, col, { gloss: 0.15, grime: 0.5 });
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -W / 2 + (i / nx) * W, z = -Dp / 2 + (j / nz) * Dp, e = 0.15, dx = (f(x + e, z) - f(x - e, z)) / (2 * e), dz = (f(x, z + e) - f(x, z - e)) / (2 * e); id.push(g.v(x, f(x, z), z, dx, -1, dz, x / 3, z / 3)); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.quadIdx(id[a]!, id[a + 1]!, id[a + nx + 2]!, id[a + nx + 1]!); }
}
function rockWall(g: Geo, L: number, h: number, doors: number[], pal: FloorPalette, seed: number, outdoor: boolean) {
  const top = outdoor ? h : h + 0.35, disp = (x: number, y: number) => {
    let k = 1; for (const d of doors) { const dx = Math.max(0, Math.abs(x - d) - DOOR_W / 2 - 0.06), dy = Math.max(0, y - DOOR_H - 0.04); k = Math.min(k, clamp(Math.hypot(dx, dy) * 1.4)); }
    return (0.02 + 0.42 * noise3(x * 0.7, y * 0.7, 0, seed) + 0.14 * noise3(x * 2.1, y * 2.1, 5, seed) + (outdoor ? 0.35 * clamp(1.2 - y) : 0.15 * clamp(0.8 - y))) * k;
  };
  const xs = new Set<number>(), ys = new Set<number>([0, DOOR_H, top]); const nx = Math.max(3, Math.round(L / 0.55)); for (let i = 0; i <= nx; i++) xs.add(-L / 2 + (i / nx) * L);
  for (const d of doors) for (const q of [-1, 1]) { for (const x of [...xs]) if (Math.abs(x - d - q * DOOR_W / 2) < 0.2 && Math.abs(Math.abs(x) - L / 2) > 0.01) xs.delete(x); xs.add(d + q * DOOR_W / 2); xs.add(d + q * (DOOR_W / 2 + 0.28)); }
  for (let y = 0.45; y < top - 0.2; y += 0.5) if (Math.abs(y - DOOR_H) > 0.18) ys.add(y);
  const X = [...xs].filter(x => Math.abs(x) <= L / 2 + 1e-6).sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), id: number[][] = [];
  for (const y of Y) id.push(X.map(x => { const e = 0.12, dx = (disp(x + e, y) - disp(x - e, y)) / (2 * e), dy = (disp(x, y + e) - disp(x, y - e)) / (2 * e), snow = false; g.paint(snow ? T.snow : T.rock, snow ? 0xdfe6ee : pal.wall, { gloss: 0.15, grime: snow ? 0.05 : 0.5 }); return g.v(x, outdoor && y === top ? y + noise3(x * 0.8, 9, 0, seed) * 1.1 : y, disp(x, y), -dx, -dy, 1, x / 3, y / 3); }));
  for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const mx = (X[i]! + X[i + 1]!) / 2, my = (Y[j]! + Y[j + 1]!) / 2; if (doors.some(d => Math.abs(mx - d) < DOOR_W / 2) && my < DOOR_H) continue; g.quadIdx(id[j]![i]!, id[j]![i + 1]!, id[j + 1]![i + 1]!, id[j + 1]![i]!); }
}
function edgeRubble(g: Geo, inst: RoomInst, pal: FloorPalette, r: Rng) {
  const n = Math.min(26, Math.round((inst.w + inst.d) * 0.8)), snow = pal.floorTex === 'snow';
  for (let i = 0; i < n; i++) {
    const side = r.pick(['n', 's', 'e', 'w'] as const), L = wallLen(inst, side), X = r.range(-L / 2, L / 2); if (inst.doors.some(d => d.wall === side && Math.abs(d.at * wallSign[side] - X) < 1.4)) continue;
    const p = rotY(X, 0.1, wallYaw[side]), o = wpos(inst, side), s = r.range(0.12, 0.4), sn = snow && r.chance(0.75); g.paint(sn ? T.snow : T.rock, sn ? pal.floor : pal.wall, { gloss: 0.12, grime: sn ? 0 : 0.4 });
    const a = r.next() * 9; g.ball(o[0] + p.x, 0, o[2] + p.z, s * (sn ? 2.2 : 1.2), s * (sn ? 0.7 : 1), s * (sn ? 1.4 : 1.1), 9, 6, (x, y, z) => 0.8 + 0.25 * Math.sin(x * 4 + a) * Math.cos(z * 3.6 + a * 2) + 0.1 * Math.sin(y * 7 + a));
  }
}

function doorFrame(g: Geo, inst: RoomInst, d: DoorInst, pal: FloorPalette, wl: number, wallPaint: (alt?: boolean) => Geo, hub: boolean, outdoor: boolean, r: Rng, was: Was) {
  const w = DOOR_W / 2, H = DOOR_H, t = pal.wallTex, th = d.kind === 'threshold', wood = t === 'wallpaper' || t === 'panel' || t === 'hotel' || t === 'siding' || hub;
  if (th) {
    const live = !!d.to; g.paint(T.paintmetal, 0x4a4d4c, { gloss: 0.5, grime: 0.6 }); for (const s of [-1, 1]) g.box(s * (w + 0.12), 0, 0.09, 0.24, H + 0.26, 0.2, 0.02).box(s * (w + 0.12), 0, 0.12, 0.34, 0.14, 0.3, 0.02).box(s * (w + 0.12), 1.05, 0.12, 0.29, 0.12, 0.26, 0.02); g.box(0, H, 0.09, DOOR_W + 0.02, 0.26, 0.2, 0.02);
    g.paint(T.rust, 0x9a8a78, { gloss: 0.4 }); for (const s of [-1, 1]) { g.tube([[s * (w + 0.3), 0.02, 0.16], [s * (w + 0.29), 0.7, 0.1], [s * (w + 0.27), 1.6, 0.1], [s * (w + 0.2), H + 0.3, 0.08], [s * 0.3, H + 0.36, 0.08]], 0.028, 6); g.paint(T.flat, 0x7a2a1c, { gloss: 0.3 }); g.tube([[s * (w + 0.33), 0.02, 0.2], [s * (w + 0.34), 0.9, 0.12], [s * (w + 0.25), 1.4, 0.2], [s * (w + 0.3), H, 0.1]], 0.014, 5); g.paint(T.rust, 0x9a8a78, { gloss: 0.4 }); }
    g.paint(T.signs, 0xffffff); for (const s of [-1, 1]) g.card(s * (w + 0.12), 0.2, 0.192, 0.16, 0.5, g.cell(S.hazard)); g.paint(T.paintmetal, 0x3a3d3c).box(0.35, H + 0.1, 0.2, 0.5, 0.24, 0.12);
    g.paint(T.flat, live ? 0xa8ffe4 : 0x2c3433, { em: live ? 0.85 : 0, grime: 0, gloss: 0.8 }); g.bone = live ? LV_THRESH : 0;
    for (const s of [-1, 1]) g.box(s * (w + 0.012), 0.03, 0.1, 0.022, H - 0.03, 0.05, 0.004).box(s * (w + 0.12), 0.75, 0.195, 0.05, 0.26, 0.02, 0.006).box(s * (w + 0.12), 1.24, 0.195, 0.05, 0.75, 0.02, 0.006); g.box(0, H + 0.002, 0.1, DOOR_W, 0.022, 0.05, 0.004); for (let i = 0; i < 4; i++) g.box(0.2 + i * 0.1, H + 0.18, 0.264, 0.05, 0.05, 0.008, 0); g.bone = 0; return;
  }
  // casing: sits on the wall face so its depth reads as wall thickness from both sides
  const cw = t === 'hotel' ? 0.13 : 0.1, cd = 0.075; if (t === 'rock') { g.paint(T.wood, 0x6a5034, { gloss: 0.02 }); for (const s of [-1, 1]) g.box(s * (w + 0.07), 0, 0.09, 0.15, H + 0.04, 0.18, 0.02); g.push(0, H + 0.1, 0.09, 0, 0, 0.012).cbox(DOOR_W + 0.55, 0.17, 0.2, 0.025).pop(); }
  else { g.paint(wood ? T.wood : t === 'tile' ? T.tile : T.paintmetal, pal.trim, { gloss: 0.35 }); for (const s of [-1, 1]) g.box(s * (w + cw / 2), 0, cd / 2, cw, H + cw, cd, 0.012); g.box(0, H, cd / 2, DOOR_W, cw, cd, 0.012); if (t === 'hotel') g.box(0, H + cw, cd / 2 + 0.01, DOOR_W + 0.34, 0.06, cd + 0.04, 0.015); }
  if (outdoor && t === 'siding') { g.box(-w - 0.1, 0, 0.02, 0.16, H + 0.4, 0.16, 0.02).box(w + 0.1, 0, 0.02, 0.16, H + 0.4, 0.16, 0.02); }
  const dc = t === 'hotel' ? 0x5a3420 : t === 'metal' || t === 'concrete' || t === 'tile' ? 0x6a7672 : outdoor ? 0x6d5a40 : new Rng(hashString(inst.id) + d.i).pick([0x8a6a44, 0x7a5a3c]), steel = t === 'metal' || t === 'concrete' || t === 'tile', id = `${inst.id}:${d.i}`;
  const board = (i: number, draw: (f: () => void) => void) => { const q = new Rng(hashString(id) + i * 7), col = q.pick([0x9a7a4e, 0x8a6a40, 0xa88a5c]); g.push(q.range(-0.06, 0.06), 0.28 + i * 0.36, 0.095 + (i & 1) * 0.02, 0, 0, q.range(-0.17, 0.17)); draw(() => { g.paint(T.wood, col, { gloss: 0.03, grime: 0.7 }).cbox(DOOR_W + 0.42, 0.17, 0.03, 0.005); g.paint(T.flat, 0x3a3632, { gloss: 0.6 }); for (const s of [-1, 1]) g.cyl(s * 0.8, 0.02, 0.013, 0.01, 0.01, 0.008, 5); }); g.pop(); };
  if (doorPassable(d)) { // what is left of a door that was shut until we came
    if (was.swung.has(d.i)) for (const s of [-1, 1]) g.push(s * (w - 0.01), 0.008, 0.08, s > 0 ? Math.PI : 0).part({ how: 'open', ry: s * 2.05, heavy: 1.2 }, () => doorLeaf(g, w - 0.02, H - 0.012, dc, steel ? 'steel' : 'panel')).pop();
    if (was.boards.has(d.i)) for (let i = 0; i < 6; i++) board(i, f => g.part({ how: 'fall', seed: new Rng(i * 31 + d.i).next() }, f)); return;
  }
  // closed openings are shallow recesses; there is nothing behind them
  const rz = -0.09; r.next();
  wallPaint(true); g.quad([-w, 0, 0], [-w, 0, rz], [-w, H, rz], [-w, H, 0], [0, 0, 0.05, 1]).quad([w, 0, rz], [w, 0, 0], [w, H, 0], [w, H, rz], [0, 0, 0.05, 1]).quad([-w, H, rz], [w, H, rz], [w, H, 0], [-w, H, 0], [0, 0, 1, 0.05]); g.paint(T.concrete, 0x6a665c).quad([-w, 0.001, 0], [w, 0.001, 0], [w, 0.001, rz], [-w, 0.001, rz], [0, 0, 0.5, 0.05]);
  const leaves = (z: number) => { g.push(0, 0, z).part({ how: 'rattle', id }, () => { for (const s of [-1, 1]) { g.push(s * w, 0.008, 0, s > 0 ? Math.PI : 0); doorLeaf(g, w - 0.004, H - 0.012, dc, steel ? 'steel' : 'panel'); g.pop(); } }).pop(); };
  if (d.kind === 'locked') { leaves(-0.05); g.paint(T.paintmetal, 0x8a8a80, { gloss: 0.8 }).box(0, 1.02, -0.012, 0.3, 0.05, 0.02).box(-0.11, 0.99, 0, 0.05, 0.11, 0.03); g.paint(T.paintmetal, 0xb59a48, { gloss: 0.9 }).box(0.0, 0.9, 0.012, 0.09, 0.09, 0.035, 0.01); g.paint(T.paintmetal, 0xb8b8b2, { gloss: 0.95 }).tube([[-0.03, 0.98, 0.012], [-0.03, 1.04, 0.012], [0.03, 1.04, 0.012], [0.03, 0.98, 0.012]], 0.008, 6); }
  else if (d.kind === 'barricade') { leaves(-0.06); for (let i = 0; i < 6; i++) board(i, f => g.part({ how: 'rattle', id }, f)); }
  else { wallPaint(); const k = uvs(wl); g.quad([-w, 0, rz], [w, 0, rz], [w, H, rz], [-w, H, rz], [0, 0, DOOR_W * k, H * k]); }
}

function hubDecor(g: Geo, inst0: RoomInst, h: number, r: Rng, shape: Shape, floor: FinishDef | undefined, ceil: FinishDef | undefined, wall: FinishDef | undefined) {
  const core = coreRect(shape.tier), midZ = (core.z0 + core.z1) / 2;
  // the lived-in part: carpets, maps and string lights belong to the core; what is dug later starts bare
  const inst = { ...inst0, w: core.x1 - core.x0, d: core.z1 - core.z0 }, W = inst.w, Dp = inst.d; g.push(0, 0, (core.z0 + core.z1) / 2);
  if (!floor) for (let i = 0; i < 5; i++) { const k = r.pick([[T.carpet, 0x7a5a48], [T.hotelcarpet, 0x8a4a40], [T.carpet, 0x6a6a4a], [T.planks, 0x9a7a50], [T.tile, 0xb0a890]] as [number, number][]); g.paint(k[0], k[1], { gloss: 0.05 }); const w = r.range(1.2, 2.4), d = r.range(1, 2); g.push(r.range(-W / 2 + 1.3, W / 2 - 1.3), 0.003 + i * 0.002, r.range(-Dp / 2 + 1.2, Dp / 2 - 1.2), r.range(-0.12, 0.12)); const u = uvs(k[0]); g.flat(0, 0, 0, w, d, [0, 0, w * u, d * u]); g.pop(); }
  if (ceil) g.paint(mid('finish.ceiling.plaster'), wall?.trim ?? 0x6a4a30, { gloss: 0.3, grime: 0.05 }); else g.paint(T.wood, 0x5a4028, { gloss: 0.1 }); for (let z = -Dp / 2 + 0.8; z < Dp / 2; z += ceil ? 2.6 : 1.7) g.box(0, h - 0.13, z, W, 0.13, 0.12, 0.01);
  if (!ceil) g.paint(T.rust, 0xa08868, { gloss: 0.4 }).push(-W / 2 + 0.25, h - 0.3, -Dp / 2, 0, Math.PI / 2).cyl(0, 0, 0, 0.06, 0.06, Dp, 9, false).cyl(0.16, 0, 0, 0.035, 0.035, Dp, 7, false).pop();
  // string lights sagging between beams
  for (const s of [-1, 1]) { const pts: [number, number, number][] = [], n = Math.max(6, Math.round(Dp * 2)); for (let i = 0; i <= n; i++) { const t = i / n; pts.push([s * (W / 2 - 0.35) - s * Math.abs(Math.sin(t * 9)) * 0.12, h - 0.2 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.24, -Dp / 2 + t * Dp]); } g.paint(T.flat, 0x2a221a).tube(pts, 0.006, 4); g.bone = LV_STEADY; g.paint(T.flat, 0xffc070, { em: 0.85, grime: 0 }); pts.forEach((p, i) => { if (i % 2) g.ball(p[0], p[1] - 0.04, p[2], 0.022, 0.03, 0.022, 7, 5); }); g.bone = 0; }
  for (const w of ['n', 'e', 's', 'w'] as const) { // pinned maps, photos, a shelf of odds and ends
    const L = wallLen(inst, w); g.push(...wpos(inst, w), wallYaw[w]);
    for (let i = 0; i < 3; i++) { const X = r.range(-L / 2 + 0.6, L / 2 - 0.6); if (inst.doors.some(d => d.wall === w && Math.abs(d.at * wallSign[w] - X) < 1.5)) continue; const o = wpos(inst, w); if ([-0.5, 0, 0.5].some(e => { const q = rotY(X + e, -0.3, wallYaw[w]); return hubOpen(shape, o[0] + q.x, o[2] + q.z + midZ); })) continue; /* that wall has been dug away */ g.push(X, r.range(1.35, 1.6), 0.03, 0, 0, r.range(-0.05, 0.05)); g.paint(T.signs, 0xf0e4cc); g.card(0, 0, 0, 0.42, 0.42, g.cell(r.pick([S.map, S.map, S.notice, S.paint1, S.paint3, S.meg]))); g.pop(); if (i === 0) { g.paint(T.wood, 0x7a5a38).box(X, 2.0, 0.12, 0.9, 0.03, 0.2); for (let q = 0; q < 4; q++) { g.paint(T.flat, r.pick([0xb5442f, 0x5a7a6a, 0xd0a43a, 0x8a8a80]), { gloss: 0.5 }).cyl(X - 0.33 + q * 0.2, 2.03, 0.12, 0.05, 0.05, r.range(0.09, 0.2), 9); } } }
    g.pop();
  }
  g.pop();
}
/** Each kind of cord has its own colour, in the hand and on the floor: short ones cream, extensions orange. */
export const cordColor = (id: string) => (/extension/.test(id) ? 0xc4622a : 0xd8cfb0);
function cable(g: Geo, it: HubItem, r: Rng) {
  const o = it.cable!, q = rotY(0, -0.2, it.rot), ax = it.x + q.x, az = it.z + q.z, L = Math.hypot(o.x - ax, o.z - az), n = Math.max(10, Math.round(L * 9)), nx = -(o.z - az) / (L || 1), nz = (o.x - ax) / (L || 1), p = r.next() * 6, pts: [number, number, number][] = [[ax, it.up + (it.up ? 0.05 : 0.32), az], [ax, it.up ? it.up * 0.5 : 0.12, az]]; if (it.up) pts.push([ax, 0.04, az]);
  for (let i = 1; i < n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * (0.16 * Math.sin(t * 7 + p) + 0.1 * Math.sin(t * 15 + p * 2)); pts.push([lerp(ax, o.x, t) + nx * s, 0.014, lerp(az, o.z, t) + nz * s]); }
  if (o.edge) { const ux = (ax - o.x) / (L || 1), uz = (az - o.z) / (L || 1); while (pts.length > 3 && Math.hypot(pts.at(-1)![0] - o.x, pts.at(-1)![2] - o.z) < o.edge + 0.05) pts.pop(); pts.push([o.x + ux * o.edge, 0.05, o.z + uz * o.edge], [o.x + ux * o.edge, o.y * 0.6, o.z + uz * o.edge], [o.x + ux * (o.edge - 0.03), o.y, o.z + uz * (o.edge - 0.03)]); } else pts.push([o.x, 0.05, o.z]); pts.push([o.x, Math.max(0.03, o.y), o.z]); g.paint(T.flat, o.damaged ? 0x3a2a20 : cordColor(o.id), { gloss: 0.35 }).tube(pts, 0.011, 6);
  if (o.damaged) { const m = pts[Math.floor(pts.length / 2)]!; g.paint(T.flat, 0xc87a4a, { gloss: 0.9 }); for (let i = 0; i < 4; i++) g.tube([[m[0], 0.02, m[2]], [m[0] + r.range(-0.06, 0.06), 0.05, m[2] + r.range(-0.06, 0.06)]], 0.003, 3); }
}
/** How far from a point on a table to just past its edge, heading (ux, uz). 0 on the floor. */
function overEdge(base: BaseView, x: number, z: number, y: number, ux: number, uz: number): number {
  if (y < 0.1) return 0; const tops = base.furniture.map(f => ({ kind: furnitureProp(f.itemId), x: f.x, z: f.z, rot: f.rot })); let d = 0.05; while (d < 3 && topAt(tops, x + ux * d, z + uz * d, 0) > y - 0.05) d += 0.04; return d + 0.03;
}
/** A cord lying where somebody put it down: out of its socket, along the floor, up and over an edge if the end is on a table. */
function freeEnd(g: Geo, o: BaseView['outlets'][number], base: BaseView) {
  const s = base.outlets.find(q => q.id === o.from), f = s ? undefined : base.furniture.find(q => q.uid === o.from), a = s ?? f; if (!a) return; const y0 = s ? (s.kind === 'wall' ? 0.3 : (s.y ?? 0) + 0.03) : 0.32, y1 = o.y ?? 0, L = Math.hypot(o.x - a.x, o.z - a.z) || 0.01, ux = (o.x - a.x) / L, uz = (o.z - a.z) / L, r = new Rng(hashString(o.id)), p = r.next() * 6, n = Math.max(8, Math.round(L * 8)), slack = Math.min(0.22, Math.max(0, (o.length ?? L) - L) * 0.08);
  const e0 = s?.y ? overEdge(base, a.x, a.z, s.y, ux, uz) : 0, e1 = overEdge(base, o.x, o.z, y1, -ux, -uz), edge = Math.max(0.07, e1);
  const pts: [number, number, number][] = [[a.x, y0, a.z]]; if (e0) pts.push([a.x + ux * (e0 - 0.03), y0, a.z + uz * (e0 - 0.03)], [a.x + ux * e0, y0 * 0.5, a.z + uz * e0]); else if (y0 > 0.05) pts.push([a.x + ux * 0.06, y0 * 0.45, a.z + uz * 0.06]);
  for (let i = 1; i < n; i++) { const t = i / n, d = Math.max(e0, Math.min(t * L, L - edge)); if (d >= L - edge && i < n - 1 && t * L > L - edge + 0.12) continue; const w = Math.sin(t * Math.PI) * slack * (Math.sin(t * 8 + p) + 0.6 * Math.sin(t * 17 + p * 2)) * Math.min(1, (L - edge - d) * 4 + 0.02); pts.push([a.x + ux * d - uz * w, 0.014, a.z + uz * d + ux * w]); }
  if (e1) pts.push([o.x - ux * edge, y1 * 0.5, o.z - uz * edge], [o.x - ux * (edge - 0.03), y1 + 0.012, o.z - uz * (edge - 0.03)]); pts.push([o.x - ux * 0.05, y1 + 0.022, o.z - uz * 0.05]);
  g.paint(T.flat, cordColor(o.itemId ?? ''), { gloss: 0.35 }).tube(pts, 0.011, 6); g.push(o.x, y1, o.z, Math.atan2(ux, uz));
  if (o.kind === 'plug') { g.paint(T.flat, 0x1e1c1a, { gloss: 0.4 }).box(0, 0.004, 0, 0.045, 0.032, 0.06, 0.006); g.paint(T.paintmetal, 0xc0a050, { gloss: 0.9 }).box(-0.01, 0.014, 0.04, 0.004, 0.012, 0.022, 0).box(0.01, 0.014, 0.04, 0.004, 0.012, 0.022, 0); }
  else { const k = o.kind === 'lead' ? 3 : 1, len = 0.05 + k * 0.045; g.paint(T.flat, cordColor(o.itemId ?? ''), { gloss: 0.4 }).box(0, 0, 0, 0.075, 0.045, len, 0.01); g.paint(T.flat, 0x16130f); for (let i = 0; i < k; i++) { const z = (i - (k - 1) / 2) * 0.045; g.box(-0.012, 0.045, z, 0.006, 0.002, 0.018, 0).box(0.012, 0.045, z, 0.006, 0.002, 0.018, 0); } }
  g.pop();
}
function outlet(g: Geo, inst: RoomInst, o: BaseView['outlets'][number], base: BaseView) {
  if (o.from) { freeEnd(g, o, base); return; }
  if (o.kind === 'strip') { g.push(o.x, 0, o.z); g.paint(T.flat, 0xd8d2bd, { gloss: 0.4 }).box(0, 0, 0, 0.36, 0.045, 0.08, 0.01); g.paint(T.flat, 0x2a2620); for (let i = 0; i < 4; i++) g.box(-0.12 + i * 0.075, 0.045, 0, 0.03, 0.002, 0.03, 0); g.paint(T.flat, 0xff5030, { em: 0.8, grime: 0 }).box(0.155, 0.045, 0, 0.02, 0.008, 0.03, 0); g.pop(); return; }
  const q = nearestWall(base, o.x, o.z); g.push(q.x - q.nx * 0.1, 0, q.z - q.nz * 0.1, Math.atan2(q.nx, q.nz)); g.paint(T.paintmetal, 0x8a8a80, { gloss: 0.5 }).box(0, 0.24, 0.035, 0.13, 0.19, 0.05, 0.01); g.paint(T.flat, 0xe0dac4, { gloss: 0.4 }).box(0, 0.255, 0.064, 0.1, 0.16, 0.008, 0.003); g.paint(T.flat, 0x1e1a16); for (const y of [0.29, 0.365]) g.box(-0.018, y, 0.069, 0.008, 0.028, 0.002, 0).box(0.018, y, 0.069, 0.008, 0.028, 0.002, 0); g.paint(T.flat, 0x777a76, { gloss: 0.55 }).cyl(0, 0.43, 0.03, 0.016, 0.016, inst.h - 0.43, 8, false); for (const y of [0.8, 1.6]) g.box(0, y, 0.025, 0.07, 0.03, 0.03, 0.004); g.pop();
}

// ------------------------------------------------------------------------------------------------ baking
function bakeInput(inst: RoomInst, lights: RLight[], items: HubItem[], h: number, pal: FloorPalette, outdoor: boolean) {
  const boxes: BakeBox[] = inst.walls.map(w => ({ x: (w.x1 + w.x2) / 2, z: (w.z1 + w.z2) / 2, hw: Math.hypot(w.x2 - w.x1, w.z2 - w.z1) / 2 + 0.08, hd: 0.09, rot: -Math.atan2(w.z2 - w.z1, w.x2 - w.x1), y0: 0, y1: Math.min(w.h ?? h, h), k: 1, wall: true }));
  const SKIP = /street_lamp|floor_lamp|desk_lamp|curtain|web|crystal|mushroom|snow_drift|campfire|traffic|rug|papers|drain|graffiti|ceiling_lamp|wall_lamp|string_lights|build_floor|mesh|berm|dune/;
  for (const p of [...inst.props, ...items.map(i => ({ kind: i.kind, x: i.x, y: 0, z: i.z, rot: i.rot }))]) { const o = propObb(p), y = propY(p.kind, p.y); if (SKIP.test(p.kind) || o.h < 0.22 || y > 0.4) continue; boxes.push({ x: o.x, z: o.z, hw: o.hw * 0.95, hd: o.hd * 0.95, rot: o.rot, y0: y, y1: y + o.h, k: /table|desk$|bench|chair|scaffold|slide|fence|tree|bus|pallet|door|window/.test(p.kind) ? 0.62 : 0.9, wall: false }); }
  const segs: BakeBox[] = []; if (!(outdoor && pal.wallTex === 'field')) for (const w of ['n', 'e', 's', 'w'] as const) { const L = wallLen(inst, w), o = wpos(inst, w); let x = -L / 2; const ds = inst.doors.filter(d => d.wall === w && doorPassable(d)).map(d => d.at * wallSign[w]).sort((a, b) => a - b); for (const X of [...ds.map(q => [q - DOOR_W / 2, q + DOOR_W / 2]), [L / 2, L / 2]]) { const a = x, b = X[0]!; x = X[1]!; if (b - a < 0.02) continue; const p = rotY((a + b) / 2, 0, wallYaw[w]); segs.push({ x: o[0] + p.x, z: o[2] + p.z, hw: (b - a) / 2, hd: 0.001, rot: wallYaw[w], y0: 0, y1: h, k: 1, wall: true }); } }
  const soft = (c: number) => lin(c).map(v => clamp(v * 0.9, 0.04, 0.7));
  return { W: inst.w, D: inst.d, h, outdoor, boxes, segs, lights: lights.map(l => ({ x: l.x, y: l.y, z: l.z, r: l.r, g: l.g, b: l.b, range: l.range, on: !l.broken, panel: l.kind === 0 })), floor: soft(pal.floor), wall: soft(pal.wall), ceil: soft(pal.ceiling), rays: inst.w * inst.d > 420 ? 32 : 48 };
}
/** What hangs from a ceiling: tile grid, conduit runs, sprinklers, diffusers, beams. */
function ceilingWorks(g: Geo, pal: FloorPalette, W: number, D: number, h: number, r: Rng) {
  if (pal.ceilTex === 'droptile') {
    g.paint(T.paintmetal, 0xc9c5b6, { gloss: 0.35, grime: 0.5 }); for (let x = Math.ceil(-W / 2 / 0.6) * 0.6; x < W / 2; x += 0.6) g.box(x, h - 0.007, 0, 0.024, 0.014, D, 0.002); for (let z = Math.ceil(-D / 2 / 0.6) * 0.6; z < D / 2; z += 0.6) g.box(0, h - 0.0065, z, W, 0.013, 0.024, 0.002);
    g.box(-W / 2 + 0.012, h - 0.02, 0, 0.024, 0.02, D, 0.002).box(W / 2 - 0.012, h - 0.02, 0, 0.024, 0.02, D, 0.002).box(0, h - 0.02, -D / 2 + 0.012, W, 0.02, 0.024, 0.002).box(0, h - 0.02, D / 2 - 0.012, W, 0.02, 0.024, 0.002);
    const n = Math.round((W * D) / 34); for (let i = 0; i < n; i++) { const x = (Math.floor(r.range(-W / 2 + 0.6, W / 2 - 0.6) / 0.6) + 0.5) * 0.6, z = (Math.floor(r.range(-D / 2 + 0.6, D / 2 - 0.6) / 0.6) + 0.5) * 0.6; if (i % 3 === 0) { g.paint(T.paintmetal, 0xb8b4a4, { gloss: 0.4 }).box(x, h - 0.03, z, 0.56, 0.03, 0.56, 0.006); g.paint(T.flat, 0x1a1916, { gloss: 0.1 }); for (let k = 0; k < 9; k++) g.box(x, h - 0.0325, z - 0.22 + k * 0.055, 0.48, 0.004, 0.03, 0); } else if (i % 3 === 1) { g.paint(T.paintmetal, 0xb7a064, { gloss: 0.8 }).cyl(x, h - 0.05, z, 0.012, 0.03, 0.05, 8).cyl(x, h - 0.056, z, 0.022, 0.022, 0.004, 10); } else g.paint(T.flat, 0xddd8c6, { gloss: 0.4 }).lathe(x, h - 0.045, z, [[0, 0], [0.045, 0.004], [0.062, 0.02], [0.065, 0.045]], 14); }
  } else if (pal.ceilTex === 'concrete' || pal.ceilTex === 'metal') {
    g.paint(T.paintmetal, 0x6f706a, { gloss: 0.4, grime: 0.6 }); const along = W > D, L = along ? W : D, S_ = along ? D : W; g.push(0, h, 0, along ? 0 : Math.PI / 2);
    for (let x = -L / 2 + 1.5; x < L / 2; x += 3) { if (pal.ceilTex === 'concrete') g.finish(CT.concrete, pal.ceiling, 0.6).box(x, -0.24, 0, 0.26, 0.24, S_, 0.012); else g.paint(T.paintmetal, 0x5a5b56, { gloss: 0.35 }).box(x, -0.16, 0, 0.012, 0.15, S_, 0.002).box(x, -0.17, 0, 0.11, 0.012, S_, 0.002).box(x, -0.012, 0, 0.11, 0.012, S_, 0.002); }
    const z = S_ * r.range(-0.3, 0.3); g.paint(T.paintmetal, 0x9a9c96, { gloss: 0.5 }).push(-L / 2, -0.33, z, 0, 0, -Math.PI / 2).cyl(0, 0, 0, 0.02, 0.02, L, 7, false).cyl(0, 0, 0.06, 0.02, 0.02, L, 7, false).cyl(0, 0, 0.11, 0.014, 0.014, L, 6, false).pop(); for (let x = -L / 2 + 0.7; x < L / 2; x += 1.5) g.box(x, -0.36, z + 0.05, 0.03, 0.012, 0.24, 0.002).box(x, -0.36, z - 0.06, 0.008, 0.36, 0.008, 0).box(x, -0.36, z + 0.16, 0.008, 0.36, 0.008, 0); g.pop();
  } else if (pal.ceilTex === 'plaster' && pal.wallTex === 'hotel') { g.paint(T.wood, pal.trim, { gloss: 0.4 }); for (const s of [-1, 1]) g.box(s * (W / 2 - 0.07), h - 0.05, 0, 0.14, 0.05, D, 0.02).box(0, h - 0.05, s * (D / 2 - 0.07), W, 0.05, 0.14, 0.02); g.paint(T.plaster, 0xcfc2a4, { gloss: 0.1 }); const n = Math.max(1, Math.round(W / 5)); for (let i = 0; i < n; i++) g.lathe(-W / 2 + ((i + 0.5) * W) / n, h - 0.045, 0, [[0, 0.005], [0.12, 0], [0.16, 0.02], [0.3, 0.015], [0.38, 0.03], [0.44, 0.045]], 24); }
}
