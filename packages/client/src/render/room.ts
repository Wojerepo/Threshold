/** Turns a RoomInst into GPU resources: merged geometry, light list, shadow atlas and bounce light. */
import * as THREE from 'three';
import {
  DOOR_H, DOOR_W, Rng, clamp, doorPassable, hashString, lerp, propObb, rotY, type BaseView, type DoorInst, type FloorDef, type FloorPalette, type ItemDef, type Obb, type RoomInst, type Wall,
} from '@threshold/shared';
import * as Content from '@threshold/content';
import { Geo } from './geo.ts';
import { POOL_SURFACE, basin, poolDrop, surfaceY } from './pool.ts';
import { D, S, T, TILE } from './textures.ts';
import type { Materials } from './materials.ts';
import { PROP_GLOW, buildProp, doorLeaf, propY, type PropCtx } from './props.ts';

const C = Content as unknown as { FLOORS?: Map<string, FloorDef>; ITEMS?: Map<string, ItemDef> };
export const itemDef = (id: string): ItemDef | undefined => C.ITEMS?.get?.(id);
export const FALLBACK: FloorPalette = {
  wall: 0xc8b560, wall2: 0xa8964c, floor: 0x9a8a55, ceiling: 0xd8d0b0, trim: 0x8a7a4a, accent: 0xd8b050, light: 0xfff2c4, fog: 0x6a6038, fogDensity: 0.03, ambient: 0.45,
  grade: { tint: 0xfff6dc, sat: 0.95, contrast: 1.05 }, wallTex: 'wallpaper', floorTex: 'carpet', ceilTex: 'droptile',
};
export const HUB: FloorPalette = {
  wall: 0xa88a5e, wall2: 0x7f6a4a, floor: 0x8a6a48, ceiling: 0x7a6a54, trim: 0x5a4028, accent: 0xe0a050, light: 0xffcf90, fog: 0x2a1c10, fogDensity: 0.012, ambient: 0.6,
  grade: { tint: 0xffeed6, sat: 1.06, contrast: 1.04 }, wallTex: 'panel', floorTex: 'wood', ceilTex: 'plaster',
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
  if (p.ceilTex !== 'sky') return p; const street = p.wallTex === 'siding' || p.wallTex === 'brick';
  return { ...p, ceilTex: 'plaster', ceiling: lighten(p.wall, 0.4), wallTex: p.wallTex === 'siding' ? 'wallpaper' : p.wallTex === 'void' || p.wallTex === 'rock' ? 'brick' : p.wallTex, wall: lighten(p.wall, 0.25), wall2: lighten(p.wall2, 0.15), floorTex: p.floorTex === 'asphalt' ? (street ? 'wood' : 'carpet') : p.floorTex === 'snow' || p.floorTex === 'rock' ? 'concrete' : p.floorTex, floor: lighten(p.floor, 0.25), trim: lighten(p.trim, 0.1), fogDensity: p.fogDensity * 0.4 };
}
/** sRGB hex -> the renderer's gamma-2 linear space. */
export const lin = (hex: number): [number, number, number] => { const c = (s: number) => { const v = ((hex >> s) & 255) / 255; return v * v; }; return [c(16), c(8), c(0)]; };
/** Lamp colours are softened: a hex tint read literally would drive saturated light and crush neighbouring hues. */
export const lampLin = (hex: number): [number, number, number] => { const c = lin(hex), m = Math.max(...c, 0.01); return c.map(v => lerp(v, m, 0.38)) as [number, number, number]; };
const WT: Record<FloorPalette['wallTex'], number> = { wallpaper: T.wallpaper, concrete: T.concrete, metal: T.corrugated, panel: T.panel, tile: T.tile, rock: T.rock, brick: T.brick, hotel: T.damask, siding: T.siding, void: T.flat };
const FT: Record<FloorPalette['floorTex'], number> = { carpet: T.carpet, concrete: T.concrete, tile: T.tile, wood: T.planks, rock: T.rock, asphalt: T.asphalt, hotelcarpet: T.hotelcarpet, grate: T.grate, snow: T.snow, water: T.rock };
const CT: Record<FloorPalette['ceilTex'], number> = { droptile: T.droptile, concrete: T.concrete, metal: T.corrugated, plaster: T.plaster, rock: T.rock, sky: T.flat, tile: T.tile };
const FGLOSS: Partial<Record<FloorPalette['floorTex'], number>> = { tile: 0.62, concrete: 0.3, wood: 0.4, water: 0.8, grate: 0.4, rock: 0.22, asphalt: 0.2, snow: 0.1 };

export interface RLight { x: number; y: number; z: number; r: number; g: number; b: number; range: number; flicker: number; broken: boolean; lv: number; phase: number; halo: number; static?: boolean }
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
  used: number;
}

/** Furniture installed in the base, normalised for drawing. */
export interface HubItem { uid: string; kind: string; x: number; z: number; rot: number; powered: boolean; on: boolean; condition: number; def: ItemDef | undefined; cable: { x: number; z: number; damaged: boolean } | null; seed: number }
export function hubItems(base: BaseView | null): HubItem[] {
  if (!base) return [];
  return base.furniture.map(f => {
    const def = itemDef(f.itemId), o = f.cable ? base.outlets.find(q => q.id === f.cable!.outlet) : undefined;
    return { uid: f.uid, kind: furnitureProp(f.itemId), x: f.x, z: f.z, rot: f.rot, powered: !!f.powered, on: f.on, condition: f.condition ?? 1, def, cable: o ? { x: o.x, z: o.z, damaged: !!f.cable!.damaged } : null, seed: hashString(f.uid) };
  });
}
const GUESS: [RegExp, string][] = [[/desk/, 'desk'], [/chair\.office/, 'office_chair'], [/armchair/, 'armchair'], [/chair/, 'chair'], [/cabinet/, 'filing_cabinet'], [/cooler/, 'water_cooler'], [/vending/, 'vending_machine'], [/plant/, 'plant'], [/shelf/, 'shelf'], [/locker/, 'locker'], [/generator/, 'generator'], [/workbench/, 'workbench'], [/table/, 'table'], [/bed/, 'bed'], [/mattress/, 'mattress'], [/couch/, 'couch'], [/lamp\.desk/, 'desk_lamp'], [/lamp/, 'floor_lamp'], [/rug/, 'rug'], [/tv/, 'tv'], [/fridge/, 'fridge'], [/freezer/, 'freezer'], [/stove/, 'stove'], [/hydroponics/, 'hydroponics'], [/radio/, 'radio_set'], [/battery/, 'battery_bank'], [/purifier/, 'purifier_unit'], [/compost/, 'compost_bin']];
export function furnitureProp(itemId: string): string {
  const d = itemDef(itemId)?.furniture?.prop; if (d) return d;
  return GUESS.find(([r]) => r.test(itemId))?.[1] ?? 'crate';
}
export function hubSig(base: BaseView | null): string {
  if (!base) return '';
  return base.furniture.map(f => `${f.uid}:${f.itemId}:${f.x.toFixed(2)},${f.z.toFixed(2)},${f.rot.toFixed(2)}:${+f.powered}${+f.on}${f.cable ? f.cable.outlet + +f.cable.damaged : ''}${f.condition < 0.35 ? 'w' : ''}`).join('|') + '#' + base.outlets.map(o => `${o.id}${o.x.toFixed(1)},${o.z.toFixed(1)}`).join('|') + base.tier;
}

const noise3 = (x: number, y: number, z: number, s: number) => {
  const h = (a: number, b: number, c: number) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2147483647) + Math.imul(s, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const l = (k: number) => lerp(lerp(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), lerp(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v);
  return lerp(l(0), l(1), w);
};

export function buildRoom(inst: RoomInst, mats: Materials, base: BaseView | null, sig: string): RoomBuild {
  const hub = inst.floorId === 'hub', f = inst.features, outdoor = !!f.outdoor, pal = outdoor || hub ? paletteOf(inst.floorId) : indoors(paletteOf(inst.floorId));
  const rng = new Rng((inst.seed ?? 0) ^ hashString(inst.id)), g = new Geo(), W = inst.w, Dp = inst.d;
  const rocky = pal.wallTex === 'rock', h = outdoor ? (rocky ? clamp(inst.h, 3, 5.5) : pal.wallTex === 'void' ? 6 : clamp(inst.h, 2.7, 3.2)) : Math.max(inst.h, 2.35);
  const wl = WT[pal.wallTex] ?? T.plaster, fl = FT[pal.floorTex] ?? T.concrete, cl = CT[pal.ceilTex] ?? T.plaster, wGloss = pal.wallTex === 'tile' ? 0.75 : pal.wallTex === 'metal' ? 0.4 : pal.wallTex === 'rock' ? 0.15 : 0.08;
  const wallPaint = (alt = false) => g.paint(wl, pal.wallTex === 'void' ? 0x0c0c10 : alt ? pal.wall2 : pal.wall, { gloss: wGloss, grime: pal.wallTex === 'tile' ? 0.35 : pal.wallTex === 'void' ? 0 : 0.8 });
  const glows: [number, number, number] = [0, 0, 0], lights: RLight[] = [], steam: RoomBuild['steam'] = [], thresholds: RoomBuild['thresholds'] = [], sparks: RoomBuild['sparks'] = [], fires: RoomBuild['fires'] = [];
  const doorsOn = (w: Wall) => inst.doors.filter(d => d.wall === w).map(d => ({ d, X: d.at * wallSign[w] })).sort((a, b) => a.X - b.X);

  // ---- floor & ceiling
  const rockFloor = pal.floorTex === 'rock' || pal.floorTex === 'snow';
  g.paint(fl, pal.floorTex === 'water' ? 0x2a3236 : pal.floor, { gloss: FGLOSS[pal.floorTex] ?? 0.05, grime: pal.floorTex === 'snow' ? 0.1 : 0.6 });
  const pool = basin(inst), fk = uvs(fl), slab = (x0: number, z0: number, x1: number, z1: number, y = 0) => { if (x1 - x0 > 0.005 && z1 - z0 > 0.005) g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 * fk, -z1 * fk, x1 * fk, -z0 * fk]); };
  if (!pool) slab(-W / 2, -Dp / 2, W / 2, Dp / 2);
  else {
    const { x0, x1, z0, z1, depth: D0 } = pool; slab(-W / 2, -Dp / 2, W / 2, z0); slab(-W / 2, z1, W / 2, Dp / 2); slab(-W / 2, z0, x0, z1); slab(x1, z0, W / 2, z1); slab(x0, z0, x1, z1, -D0);
    const tiled = pal.wallTex === 'tile', bl = tiled ? T.tile : fl, k = uvs(bl); if (tiled) g.paint(T.tile, pal.wall, { gloss: 0.6, grime: 0.4 });
    const side = (a: [number, number], b: [number, number]) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); g.quad([a[0], -D0, a[1]], [b[0], -D0, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]], [0, -D0 * k, L * k, 0]); };
    side([x0, z0], [x1, z0]); side([x1, z1], [x0, z1]); side([x1, z0], [x1, z1]); side([x0, z1], [x0, z0]);
    if (!rockFloor) { g.paint(tiled ? T.tile : T.concrete, tiled ? pal.trim : 0x8a8a80, { gloss: 0.5 }); const c = 0.26, y = 0; if (z0 > -Dp / 2 + c) g.box((x0 + x1) / 2, y, z0 - c / 2, x1 - x0 + c * 2, 0.022, c, 0.006); if (z1 < Dp / 2 - c) g.box((x0 + x1) / 2, y, z1 + c / 2, x1 - x0 + c * 2, 0.022, c, 0.006); if (x0 > -W / 2 + c) g.box(x0 - c / 2, y, (z0 + z1) / 2, c, 0.022, z1 - z0, 0.006); if (x1 < W / 2 - c) g.box(x1 + c / 2, y, (z0 + z1) / 2, c, 0.022, z1 - z0, 0.006); }
  }
  if (!outdoor) {
    if (pal.ceilTex === 'rock') rockSheet(g, W, Dp, (x, z) => { const e = Math.min(W / 2 - Math.abs(x), Dp / 2 - Math.abs(z)); return h + 0.3 - 0.75 * noise3(x * 0.6, 3, z * 0.6, 7) * clamp(e * 0.6 + 0.25) - 0.18 * noise3(x * 1.9, 1, z * 1.9, 3); }, pal.ceiling);
    else { g.paint(cl, pal.ceiling, { gloss: pal.ceilTex === 'tile' ? 0.6 : 0.03, grime: 0.7 }); g.quad([-W / 2, h, -Dp / 2], [W / 2, h, -Dp / 2], [W / 2, h, Dp / 2], [-W / 2, h, Dp / 2], uvm(cl, W, Dp)); }
  }
  // ---- outer walls
  for (const w of ['n', 'e', 's', 'w'] as const) {
    const L = wallLen(inst, w), ds = doorsOn(w); g.push(...wpos(inst, w), wallYaw[w]);
    if (rocky) rockWall(g, L, h, ds.map(q => q.X), pal, inst.seed + w.charCodeAt(0), outdoor);
    else {
      const seg = (a: number, b: number, y0: number, y1: number) => { if (b - a < 0.01 || y1 - y0 < 0.01) return; const k = uvs(wl); wallPaint(); g.quad([a, y0, 0], [b, y0, 0], [b, y1, 0], [a, y1, 0], [(a + 50) * k, y0 * k, (b + 50) * k, y1 * k]); };
      let x = -L / 2; const spans: [number, number][] = [];
      for (const { X } of ds) { spans.push([x, X - DOOR_W / 2]); x = X + DOOR_W / 2; if (!hub) seg(X - DOOR_W / 2, X + DOOR_W / 2, DOOR_H, h); }
      spans.push([x, L / 2]);
      if (hub) { for (const [a, b] of spans) patchWall(g, a, b, 0, h, rng); for (const { X } of ds) patchWall(g, X - DOOR_W / 2, X + DOOR_W / 2, DOOR_H, h, rng); }
      else for (const [a, b] of spans) seg(a, b, 0, h);
      if (!outdoor && !hub && (pal.wallTex === 'wallpaper' || pal.wallTex === 'panel' || pal.wallTex === 'hotel')) { const k = pal.wallTex === 'hotel' ? 0.12 : 0.05; g.paint(T.wood, pal.trim, { gloss: 0.3 }).box(0, h - k, k / 5, L, k, k * 0.6, 0.008); }
      for (const [a, b] of spans) trim(g, pal, a, b, h, outdoor, hub, rng);
      if (!hub) wallDecor(g, pal, spans, h, outdoor, rng);
    }
    for (const { d, X } of ds) { g.push(X, 0, 0); doorFrame(g, inst, d, pal, wl, wallPaint, hub, outdoor, rng); g.pop(); if (d.kind === 'threshold') { const p = rotY(X, 0, wallYaw[w]), o = wpos(inst, w); thresholds.push({ i: d.i, x: o[0] + p.x, z: o[2] + p.z, yaw: wallYaw[w], live: !!d.to }); } }
    g.pop();
  }
  // ---- partitions
  for (const p of inst.walls) {
    const len = Math.hypot(p.x2 - p.x1, p.z2 - p.z1), ph = Math.min(p.h ?? h, h); if (len < 0.05) continue;
    g.push((p.x1 + p.x2) / 2, 0, (p.z1 + p.z2) / 2, -Math.atan2(p.z2 - p.z1, p.x2 - p.x1)); wallPaint(rng.chance(0.25));
    if (rocky) { const n = Math.max(2, Math.round(len / 0.9)); for (let i = 0; i <= n; i++) for (let y = 0.2; y < ph; y += 0.75) g.ball(-len / 2 + (i / n) * len, y, 0, 0.62, 0.56, 0.3 + rng.next() * 0.12, 9, 6, (a, b, c) => 1 + 0.11 * Math.sin(a * 3.7 + i * 2.1) * Math.cos(b * 3.1 + y * 4) + 0.06 * Math.sin(c * 5 + i + b * 6)); }
    else {
      if (pool) g.box(0, -pool.depth, 0, len + 0.2, pool.depth, 0.2, 0);
      g.box(0, 0, 0, len + 0.2, ph, 0.2, 0.004); if (ph < h - 0.05) { g.paint(T.wood, pal.trim, { gloss: 0.3 }).box(0, ph, 0, len + 0.24, 0.04, 0.24); }
      if (!outdoor || pal.wallTex !== 'void') { g.paint(pal.wallTex === 'tile' ? T.tile : T.wood, pal.trim, { gloss: 0.3 }).box(0, 0, 0, len + 0.226, pal.wallTex === 'hotel' ? 0.16 : 0.1, 0.226, 0.004); if (pal.wallTex === 'hotel') g.box(0, 0.95, 0, len + 0.23, 0.05, 0.23, 0.01); }
    }
    g.pop();
  }
  // ---- fixtures and lights
  const addLight = (l: Omit<RLight, 'lv' | 'phase' | 'r' | 'g' | 'b'> & { color: number; intensity: number }): number => {
    const c = lampLin(l.color), lv = lights.length < MAX_IDX ? lights.length + 1 : LV_STEADY;
    lights.push({ x: l.x, y: l.y, z: l.z, r: c[0] * l.intensity, g: c[1] * l.intensity, b: c[2] * l.intensity, range: l.range, flicker: l.flicker, broken: l.broken, halo: l.halo, lv, phase: rng.next() * 50, static: l.static });
    return lv;
  };
  for (const l of inst.lights) {
    const kind = l.kind ?? (outdoor ? 'street' : hub ? 'bulb' : pal.ceilTex === 'droptile' ? 'panel' : 'bulb'), col = l.color ?? (kind === 'sodium' ? 0xffa850 : kind === 'pool' ? 0x9fe8e4 : pal.light), dead = !!l.broken || !!f.dark;
    const DY = { panel: h - 0.06, bulb: h - 0.55, sodium: h - 0.4, chandelier: h - 0.95, street: 4.3, pool: 0.35, glow: 0.6 }[kind], DI = { panel: 1, bulb: 0.95, sodium: 1.15, chandelier: 1.4, street: 2.6, pool: 0.9, glow: 0.6 }[kind], DR = { panel: 9, bulb: 8, sodium: 11, chandelier: 11, street: 13, pool: 9, glow: 6 }[kind];
    const y = kind === 'pool' && pool && poolDrop(inst, l.x, l.z, true) > 0 ? -Math.min(0.55, pool.depth * 0.5) : clamp(l.y ?? DY, 0.15, outdoor ? 9 : h - 0.05), lv = addLight({ x: l.x, z: l.z, y: kind === 'panel' ? y - 0.12 : y, color: col, intensity: DI * (l.intensity ?? 1) * clamp((Math.max(y, 0.1) / 2.7) ** 1.2, 1, 2.2), range: Math.max(l.range ?? DR, 3) * 1.15, flicker: l.flicker ?? 0, broken: dead, halo: { panel: 0, bulb: 0.9, sodium: 1.2, chandelier: 1.1, street: 2.6, pool: 0.8, glow: 1.3 }[kind] });
    g.bone = 0; const on = (em = 1, c = col) => { g.paint(T.flat, dead ? 0x77756a : c, { em: dead ? 0 : em, grime: 0, gloss: 0.4 }); g.bone = dead ? 0 : lv; };
    g.push(l.x, 0, l.z);
    if (kind === 'panel') { const turn = (Math.round(l.x * 7 + l.z * 3) & 1) === 0; g.push(0, h, 0, turn ? 0 : Math.PI / 2); g.paint(T.paintmetal, 0xd8d6c8, { gloss: 0.4 }).box(0, -0.035, 0.29, 1.2, 0.04, 0.035).box(0, -0.035, -0.29, 1.2, 0.04, 0.035).box(0.585, -0.035, 0, 0.035, 0.04, 0.56).box(-0.585, -0.035, 0, 0.035, 0.04, 0.56); on(0.95); g.box(0, -0.018, 0, 1.14, 0.02, 0.55, 0); g.bone = 0; g.paint(T.paintmetal, 0xc8c6b8).box(0, -0.028, 0, 1.14, 0.012, 0.015, 0); if (l.broken) { g.push(0.2, -0.02, 0, 0, 0, -0.5); g.paint(T.flat, 0xb8b6a8, { gloss: 0.7 }).cyl(0, -0.5, 0.12, 0.016, 0.016, 0.5, 6).pop(); } g.pop(); }
    else if (kind === 'bulb' || kind === 'sodium') { if (!outdoor || kind === 'bulb') g.paint(T.flat, 0x1c1a18, { gloss: 0.2 }).tube([[0, Math.max(y + 0.12, h), 0], [0, y + 0.1, 0]], 0.008, 4); if (kind === 'sodium') { g.paint(T.paintmetal, 0x55584f, { gloss: 0.5 }).lathe(0, y - 0.05, 0, [[0.24, 0], [0.2, 0.1], [0.07, 0.2], [0.05, 0.26], [0, 0.26]], 16); on(1); g.ball(0, y, 0, 0.09, 0.07, 0.09, 10, 6); } else { g.paint(T.flat, 0x2a2622).cyl(0, y + 0.05, 0, 0.022, 0.02, 0.07, 8); on(1); g.ball(0, y, 0, 0.045, 0.06, 0.045, 10, 7); } }
    else if (kind === 'chandelier') { g.paint(T.paintmetal, 0xa98c48, { gloss: 0.95 }).cyl(0, y, 0, 0.012, 0.012, Math.max(0.1, h - y), 6).lathe(0, y - 0.12, 0, [[0, 0], [0.05, 0.03], [0.09, 0.1], [0.04, 0.2], [0.02, 0.3], [0, 0.3]], 12); for (let i = 0; i < 8; i++) { const a = i * 0.785, c = Math.cos(a), s = Math.sin(a); g.bone = 0; g.paint(T.paintmetal, 0xa98c48, { gloss: 0.95 }).tube([[c * 0.05, y, s * 0.05], [c * 0.28, y - 0.1, s * 0.28], [c * 0.46, y + 0.03, s * 0.46]], 0.011, 5); g.paint(T.flat, 0xe8e0c8).cyl(c * 0.46, y + 0.03, s * 0.46, 0.014, 0.014, 0.08, 6); on(1); g.ball(c * 0.46, y + 0.14, s * 0.46, 0.02, 0.035, 0.02, 7, 5); g.bone = 0; g.paint(T.flat, 0xdfe6e8, { gloss: 1 }).ball(c * 0.3, y - 0.17, s * 0.3, 0.018, 0.035, 0.018, 5, 4); } }
    else if (kind === 'street') { const near = inst.props.some(p => p.kind === 'street_lamp' && Math.hypot(p.x - l.x, p.z - l.z) < 1.6); if (!near) { g.push(0, y - 4.3, 0); buildProp(g, 'street_lamp', { r: rng, accent: 0, wall: 0, roomH: h, powered: !dead }); g.pop(); } }
    else if (kind === 'pool') { g.push(0, y, 0); on(0.9); g.ball(0, 0, 0, 0.13, 0.13, 0.05, 12, 8); g.pop(); }
    else { on(0.55); g.ball(0, y, 0, 0.07, 0.07, 0.07, 10, 7); }
    g.bone = 0; g.pop();
  }
  // ---- props
  for (const p of inst.props) {
    const r = new Rng(hashString(p.id) ^ (inst.seed ?? 0)), py = propY(p.kind, p.y), y = pool && poolDrop(inst, p.x, p.z, true) > 0 ? (/float_ring|buoy/.test(p.kind) ? POOL_SURFACE - 0.06 : py - pool.depth) : py, c: PropCtx = { r, accent: pal.accent, wall: rocky || pal.floorTex === 'rock' ? pal.wall : 0x8f8a80, roomH: h - y, looted: p.looted, locked: p.locked, condition: p.condition };
    if (p.kind === 'pillar') c.wall = pal.wall;
    const lampy = p.kind === 'floor_lamp' || p.kind === 'desk_lamp'; if (lampy) { c.lit = r.chance(f.dark ? 0 : 0.6); if (c.lit) addLight({ x: p.x, y: y + (p.kind === 'floor_lamp' ? 1.45 : 0.34), z: p.z, color: 0xffca86, intensity: p.kind === 'floor_lamp' ? 0.7 : 0.4, range: 5.5, flicker: 0, broken: false, halo: 0.55 }); }
    const gl = PROP_GLOW[p.kind]; if (gl) { const q = rotY(0, p.kind === 'street_lamp' ? 0.8 : 0.3, p.rot); addLight({ x: p.x + q.x, y: y + gl[0], z: p.z + q.z, color: gl[1], intensity: gl[2] * 1.3 * (gl[0] > 3 ? 1.9 : 1), range: gl[3], flicker: p.kind === 'campfire' ? 0.3 : 0, broken: false, halo: 0.8 }); }
    if (p.kind === 'campfire') fires.push({ x: p.x, y, z: p.z });
    g.push(p.x, y, p.z, p.rot); buildProp(g, p.kind, c); g.pop();
  }
  // ---- features
  for (const v of f.vents ?? []) { g.push(v.x, outdoor ? 0.02 : h - 0.02, v.z, 0, outdoor ? -Math.PI / 2 : Math.PI / 2, 0, 1.1); g.push(0, -0.3, 0); buildProp(g, 'vent', { r: rng, accent: 0, wall: 0, roomH: h }); g.pop(); g.pop(); }
  for (const w of f.webs ?? []) { g.paint(T.web, 0x9aa0a0, { cut: true, gloss: 0.1 }); for (let i = 0; i < 5; i++) { g.push(w.x + rng.range(-w.r, w.r) * 0.5, rng.range(0, Math.max(0.1, h - 2)), w.z + rng.range(-w.r, w.r) * 0.5, rng.next() * 6.3, rng.range(-0.35, 0.35)); const s = rng.range(1.2, 2.3); g.card(0, 0, 0, s, s); g.pop(); } }
  if (f.steam) for (let i = 0; i < 7; i++) steam.push({ x: rng.range(-W / 2 + 0.7, W / 2 - 0.7), y: rng.range(0.2, 1.4), z: rng.range(-Dp / 2 + 0.7, Dp / 2 - 0.7), s: rng.range(1.5, 2.8) });
  if (rockFloor || rocky) edgeRubble(g, inst, pal, rng);
  // ---- hub furniture
  if (hub) hubDecor(g, inst, h, rng);
  const items = hub ? hubItems(base) : [];
  for (const it of items) {
    const r = new Rng(it.seed), live = it.powered && it.on, fd = it.def?.furniture;
    g.push(it.x, 0, it.z, it.rot); buildProp(g, it.kind, { r, accent: pal.accent, wall: pal.wall, roomH: h, powered: live, condition: it.condition, anomalous: fd?.anomalous ?? /anomalous/.test(it.def?.id ?? '') }); g.pop();
    const L = fd?.light ?? (/lamp/.test(it.kind) ? { color: 0xffc27a, intensity: 1, range: 6.5 } : it.kind === 'tv' ? { color: 0x9ab8e0, intensity: 0.45, range: 4 } : it.kind === 'hydroponics' ? { color: 0xff9ae0, intensity: 0.45, range: 3.5 } : it.kind === 'fridge' ? { color: 0xbfe4ff, intensity: 0.12, range: 2.2 } : null);
    if (live && L) { const y = it.kind === 'floor_lamp' ? 1.5 : it.kind === 'desk_lamp' ? 0.4 : it.kind === 'hydroponics' ? 1.05 : it.kind === 'tv' ? 0.45 : 1.3, q = rotY(0, it.kind === 'tv' ? 0.6 : it.kind === 'fridge' ? 0.55 : 0, it.rot); addLight({ x: it.x + q.x, y, z: it.z + q.z, color: L.color, intensity: clamp(L.intensity, 0.1, 1.6), range: L.range, flicker: it.kind === 'tv' ? 0.35 : 0, broken: false, halo: /lamp/.test(it.kind) ? 0.8 : 0 }); }
    if (it.cable) { cable(g, it, r); if (it.cable.damaged) { const t = 0.5; sparks.push({ x: lerp(it.x, it.cable.x, t), y: 0.05, z: lerp(it.z, it.cable.z, t) }); } }
  }
  if (hub) for (const o of base?.outlets ?? []) outlet(g, inst, o);

  // ---- water
  const opaque = new THREE.Scene(), trans = new THREE.Scene(); opaque.matrixWorldAutoUpdate = true;
  const geos: THREE.BufferGeometry[] = []; let water: THREE.Mesh | null = null;
  if (f.water && f.water.depth > 0.01) {
    const r = pool ? { x: (pool.x0 + pool.x1) / 2, z: (pool.z0 + pool.z1) / 2, w: pool.x1 - pool.x0, d: pool.z1 - pool.z0 } : f.water.rect ?? { x: 0, z: 0, w: W, d: Dp };
    const wg = new THREE.PlaneGeometry(r.w, r.d); wg.rotateX(-Math.PI / 2); geos.push(wg); water = new THREE.Mesh(wg, mats.water); water.position.set(r.x, surfaceY(inst)!, r.z); water.renderOrder = 1; water.updateMatrixWorld(); trans.add(water);
  }
  for (const [buf, m] of [[g.solid, mats.solid], [g.cut, mats.cut]] as const) if (buf.n) { const q = buf.toGeometry(); geos.push(q); const me = new THREE.Mesh(q, m); me.matrixAutoUpdate = false; me.frustumCulled = false; opaque.add(me); }

  const { atlas, bounce, rows, gh } = bake(inst, lights, items, h, pal, outdoor);
  let n = 0; for (const l of lights) if (!l.broken) { glows[0] += l.r; glows[1] += l.g; glows[2] += l.b; n++; }
  const k = n ? 1.9 / Math.max(6, (W * Dp) / 7) : 0; glows[0] *= k; glows[1] *= k; glows[2] *= k;
  return { id: inst.id, rev: inst.rev, sig, inst, pal, outdoor, hub, h, opaque, trans, geos, water, sky: outdoor, lights, atlas, bounce, rows, gh, glow: glows, steam, thresholds, sparks, fires, used: 0 };
}
export function disposeRoom(b: RoomBuild) { for (const g of b.geos) g.dispose(); b.atlas.dispose(); b.bounce.dispose(); b.opaque.clear(); b.trans.clear(); }

const wpos = (r: { w: number; d: number }, w: Wall): [number, number, number] => (w === 'n' ? [0, 0, -r.d / 2] : w === 's' ? [0, 0, r.d / 2] : w === 'e' ? [r.w / 2, 0, 0] : [-r.w / 2, 0, 0]);
const uvs = (l: number) => 1 / (TILE[l] ?? 1);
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
function patchWall(g: Geo, a: number, b: number, y0: number, y1: number, r: Rng) {
  let x = a; const kinds: [number, number, number][] = [[T.panel, 0xa07a4e, 0.25], [T.wallpaper, 0xc2a868, 0.06], [T.corrugated, 0x9a8f7c, 0.35], [T.siding, 0xb5a78c, 0.06], [T.planks, 0x9a7448, 0.15], [T.damask, 0x8a5a44, 0.1], [T.concrete, 0x9a9284, 0.1], [T.planks, 0x7f8a72, 0.1]];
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

function doorFrame(g: Geo, inst: RoomInst, d: DoorInst, pal: FloorPalette, wl: number, wallPaint: (alt?: boolean) => Geo, hub: boolean, outdoor: boolean, r: Rng) {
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
  if (doorPassable(d)) return;
  // closed openings are shallow recesses; there is nothing behind them
  const rz = -0.09, dc = t === 'hotel' ? 0x5a3420 : t === 'metal' || t === 'concrete' || t === 'tile' ? 0x6a7672 : outdoor ? 0x6d5a40 : r.pick([0x8a6a44, 0x7a5a3c]), steel = t === 'metal' || t === 'concrete' || t === 'tile';
  wallPaint(true); g.quad([-w, 0, 0], [-w, 0, rz], [-w, H, rz], [-w, H, 0], [0, 0, 0.05, 1]).quad([w, 0, rz], [w, 0, 0], [w, H, 0], [w, H, rz], [0, 0, 0.05, 1]).quad([-w, H, rz], [w, H, rz], [w, H, 0], [-w, H, 0], [0, 0, 1, 0.05]); g.paint(T.concrete, 0x6a665c).quad([-w, 0.001, 0], [w, 0.001, 0], [w, 0.001, rz], [-w, 0.001, rz], [0, 0, 0.5, 0.05]);
  const leaves = (z: number) => { for (const s of [-1, 1]) { g.push(s * w, 0.008, z, s > 0 ? Math.PI : 0); doorLeaf(g, w - 0.004, H - 0.012, dc, steel ? 'steel' : 'panel'); g.pop(); } };
  if (d.kind === 'locked') { leaves(-0.05); g.paint(T.paintmetal, 0x8a8a80, { gloss: 0.8 }).box(0, 1.02, -0.012, 0.3, 0.05, 0.02).box(-0.11, 0.99, 0, 0.05, 0.11, 0.03); g.paint(T.paintmetal, 0xb59a48, { gloss: 0.9 }).box(0.0, 0.9, 0.012, 0.09, 0.09, 0.035, 0.01); g.paint(T.paintmetal, 0xb8b8b2, { gloss: 0.95 }).tube([[-0.03, 0.98, 0.012], [-0.03, 1.04, 0.012], [0.03, 1.04, 0.012], [0.03, 0.98, 0.012]], 0.008, 6); }
  else if (d.kind === 'barricade') { leaves(-0.06); for (let i = 0; i < 6; i++) { g.paint(T.wood, r.pick([0x9a7a4e, 0x8a6a40, 0xa88a5c]), { gloss: 0.03, grime: 0.7 }); g.push(r.range(-0.06, 0.06), 0.28 + i * 0.36, 0.095 + (i & 1) * 0.02, 0, 0, r.range(-0.17, 0.17)).cbox(DOOR_W + 0.42, 0.17, 0.03, 0.005); g.paint(T.flat, 0x3a3632, { gloss: 0.6 }); for (const s of [-1, 1]) g.cyl(s * 0.8, 0.02, 0.013, 0.01, 0.01, 0.008, 5); g.pop(); } }
  else { wallPaint(); const k = uvs(wl); g.quad([-w, 0, rz], [w, 0, rz], [w, H, rz], [-w, H, rz], [0, 0, DOOR_W * k, H * k]); }
}

function hubDecor(g: Geo, inst: RoomInst, h: number, r: Rng) {
  const W = inst.w, Dp = inst.d;
  for (let i = 0; i < 5; i++) { const k = r.pick([[T.carpet, 0x7a5a48], [T.hotelcarpet, 0x8a4a40], [T.carpet, 0x6a6a4a], [T.planks, 0x9a7a50], [T.tile, 0xb0a890]] as [number, number][]); g.paint(k[0], k[1], { gloss: 0.05 }); const w = r.range(1.2, 2.4), d = r.range(1, 2); g.push(r.range(-W / 2 + 1.3, W / 2 - 1.3), 0.003 + i * 0.002, r.range(-Dp / 2 + 1.2, Dp / 2 - 1.2), r.range(-0.12, 0.12)); const u = uvs(k[0]); g.flat(0, 0, 0, w, d, [0, 0, w * u, d * u]); g.pop(); }
  g.paint(T.wood, 0x5a4028, { gloss: 0.1 }); for (let z = -Dp / 2 + 0.8; z < Dp / 2; z += 1.7) g.box(0, h - 0.13, z, W, 0.13, 0.12, 0.01);
  g.paint(T.rust, 0xa08868, { gloss: 0.4 }).push(-W / 2 + 0.25, h - 0.3, -Dp / 2, 0, Math.PI / 2).cyl(0, 0, 0, 0.06, 0.06, Dp, 9, false).cyl(0.16, 0, 0, 0.035, 0.035, Dp, 7, false).pop();
  // string lights sagging between beams
  for (const s of [-1, 1]) { const pts: [number, number, number][] = [], n = Math.max(6, Math.round(Dp * 2)); for (let i = 0; i <= n; i++) { const t = i / n; pts.push([s * (W / 2 - 0.35) - s * Math.abs(Math.sin(t * 9)) * 0.12, h - 0.2 - Math.abs(Math.sin(t * Math.PI * 3)) * 0.24, -Dp / 2 + t * Dp]); } g.paint(T.flat, 0x2a221a).tube(pts, 0.006, 4); g.bone = LV_STEADY; g.paint(T.flat, 0xffc070, { em: 0.85, grime: 0 }); pts.forEach((p, i) => { if (i % 2) g.ball(p[0], p[1] - 0.04, p[2], 0.022, 0.03, 0.022, 7, 5); }); g.bone = 0; }
  for (const w of ['n', 'e', 's', 'w'] as const) { // pinned maps, photos, a shelf of odds and ends
    const L = wallLen(inst, w); g.push(...wpos(inst, w), wallYaw[w]);
    for (let i = 0; i < 3; i++) { const X = r.range(-L / 2 + 0.6, L / 2 - 0.6); if (inst.doors.some(d => d.wall === w && Math.abs(d.at * wallSign[w] - X) < 1.5)) continue; g.push(X, r.range(1.35, 1.6), 0.03, 0, 0, r.range(-0.05, 0.05)); g.paint(T.signs, 0xf0e4cc); g.card(0, 0, 0, 0.42, 0.42, g.cell(r.pick([S.map, S.map, S.notice, S.paint1, S.paint3, S.meg]))); g.pop(); if (i === 0) { g.paint(T.wood, 0x7a5a38).box(X, 2.0, 0.12, 0.9, 0.03, 0.2); for (let q = 0; q < 4; q++) { g.paint(T.flat, r.pick([0xb5442f, 0x5a7a6a, 0xd0a43a, 0x8a8a80]), { gloss: 0.5 }).cyl(X - 0.33 + q * 0.2, 2.03, 0.12, 0.05, 0.05, r.range(0.09, 0.2), 9); } } }
    g.pop();
  }
}
function cable(g: Geo, it: HubItem, r: Rng) {
  const o = it.cable!, q = rotY(0, -0.2, it.rot), ax = it.x + q.x, az = it.z + q.z, L = Math.hypot(o.x - ax, o.z - az), n = Math.max(4, Math.round(L * 3)), nx = -(o.z - az) / (L || 1), nz = (o.x - ax) / (L || 1), p = r.next() * 6, pts: [number, number, number][] = [[ax, 0.32, az], [ax, 0.12, az]];
  for (let i = 1; i < n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * (0.16 * Math.sin(t * 7 + p) + 0.1 * Math.sin(t * 15 + p * 2)); pts.push([lerp(ax, o.x, t) + nx * s, 0.014, lerp(az, o.z, t) + nz * s]); }
  pts.push([o.x, 0.05, o.z], [o.x, 0.28, o.z]); g.paint(T.flat, o.damaged ? 0x3a2a20 : r.pick([0xc4622a, 0x2a2a2a, 0xd8cfb0]), { gloss: 0.35 }).tube(pts, 0.011, 6);
  if (o.damaged) { const m = pts[Math.floor(pts.length / 2)]!; g.paint(T.flat, 0xc87a4a, { gloss: 0.9 }); for (let i = 0; i < 4; i++) g.tube([[m[0], 0.02, m[2]], [m[0] + r.range(-0.06, 0.06), 0.05, m[2] + r.range(-0.06, 0.06)]], 0.003, 3); }
}
function outlet(g: Geo, inst: RoomInst, o: { x: number; z: number; kind: string }) {
  if (o.kind === 'strip') { g.push(o.x, 0, o.z); g.paint(T.flat, 0xd8d2bd, { gloss: 0.4 }).box(0, 0, 0, 0.36, 0.045, 0.08, 0.01); g.paint(T.flat, 0x2a2620); for (let i = 0; i < 4; i++) g.box(-0.12 + i * 0.075, 0.045, 0, 0.03, 0.002, 0.03, 0); g.paint(T.flat, 0xff5030, { em: 0.8, grime: 0 }).box(0.155, 0.045, 0, 0.02, 0.008, 0.03, 0); g.pop(); return; }
  const dx = inst.w / 2 - Math.abs(o.x), dz = inst.d / 2 - Math.abs(o.z), w: Wall = dx < dz ? (o.x > 0 ? 'e' : 'w') : o.z > 0 ? 's' : 'n', on = Math.min(dx, dz) < 0.6;
  g.push(on && (w === 'e' || w === 'w') ? Math.sign(o.x) * inst.w / 2 : o.x, 0, on && (w === 'n' || w === 's') ? Math.sign(o.z) * inst.d / 2 : o.z, wallYaw[w]); g.paint(T.paintmetal, 0x8a8a80, { gloss: 0.5 }).box(0, 0.24, 0.035, 0.13, 0.19, 0.05, 0.01); g.paint(T.flat, 0xe0dac4, { gloss: 0.4 }).box(0, 0.255, 0.064, 0.1, 0.16, 0.008, 0.003); g.paint(T.flat, 0x1e1a16); for (const y of [0.29, 0.365]) g.box(-0.018, y, 0.069, 0.008, 0.028, 0.002, 0).box(0.018, y, 0.069, 0.008, 0.028, 0.002, 0); g.paint(T.rust, 0x9a9080).cyl(0, 0.43, 0.03, 0.013, 0.013, inst.h - 0.43, 6, false); g.pop();
}

// ------------------------------------------------------------------------------------------------ baking
type P2 = { x: number; z: number };
function hull(p: P2[]): P2[] {
  p.sort((a, b) => a.x - b.x || a.z - b.z); const cr = (o: P2, a: P2, b: P2) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x), h: P2[] = [];
  for (const q of p) { while (h.length > 1 && cr(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop(); h.push(q); }
  const t = h.length + 1; for (let i = p.length - 2; i >= 0; i--) { const q = p[i]!; while (h.length >= t && cr(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop(); h.push(q); }
  h.pop(); return h;
}
const corners = (o: Obb): P2[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const r = rotY(a! * o.hw, b! * o.hd, o.rot); return { x: o.x + r.x, z: o.z + r.z }; });
const obbDist = (o: Obb, x: number, z: number) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.rot), n = Math.sin(o.rot), a = Math.max(0, Math.abs(dx * c - dz * n) - o.hw), b = Math.max(0, Math.abs(dx * n + dz * c) - o.hd); return Math.sqrt(a * a + b * b); };

function bake(inst: RoomInst, lights: RLight[], items: HubItem[], h: number, pal: FloorPalette, outdoor: boolean) {
  const W = inst.w, Dp = inst.d, gw = clamp(Math.ceil(W / 0.2), 12, 96), gh = clamp(Math.ceil(Dp / 0.2), 12, 96), nl = Math.min(lights.length, MAX_IDX), rows = nl + 1, px = new Uint8Array(gw * gh * rows * 2).fill(255);
  const occ: { o: Obb; k: number; wall: boolean }[] = [];
  for (const w of inst.walls) { const len = Math.hypot(w.x2 - w.x1, w.z2 - w.z1); occ.push({ o: { x: (w.x1 + w.x2) / 2, z: (w.z1 + w.z2) / 2, hw: len / 2 + 0.08, hd: 0.09, rot: -Math.atan2(w.z2 - w.z1, w.x2 - w.x1), h: w.h ?? h + 1, y: 0 }, k: 1, wall: true }); }
  const SKIP = /street_lamp|floor_lamp|desk_lamp|curtain|web|crystal|mushroom|snow_drift|campfire|traffic|rug|papers|drain|graffiti/;
  for (const p of [...inst.props, ...items.map(i => ({ kind: i.kind, x: i.x, y: 0, z: i.z, rot: i.rot }))]) { const o = propObb(p); o.y = propY(p.kind, p.y); if (SKIP.test(p.kind) || o.h < 0.22 || o.y > 0.4) continue; occ.push({ o, k: /table|desk$|bench|chair|scaffold|slide|fence|tree|bus|pallet/.test(p.kind) ? 0.62 : 0.9, wall: false }); }
  const cx = W / gw, cz = Dp / gh;
  const raster = (row: number, ch: 0 | 1, poly: P2[], k: number) => {
    const ox0 = -W / 2, oz0 = -Dp / 2; if (poly.length < 3) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const i0 = Math.max(0, Math.floor((x0 + W / 2) / cx - 1)), i1 = Math.min(gw - 1, Math.ceil((x1 + W / 2) / cx)), j0 = Math.max(0, Math.floor((z0 + Dp / 2) / cz - 1)), j1 = Math.min(gh - 1, Math.ceil((z1 + Dp / 2) / cz));
    const e = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l, (a.x * dz - a.z * dx) / l] as const; });
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * cx + ox0, z = (j + 0.5) * cz + oz0; let m = 1e9; for (let u = 0; u < e.length; u++) { const q = e[u]!, v = q[0] * x + q[1] * z + q[2]; if (v < m) { m = v; if (m < -0.2) break; } } const c = clamp(m / 0.26 + 0.55); if (c > 0) { const q = ((row * gh + j) * gw + i) * 2 + ch; px[q] = px[q]! * (1 - c * k); } }
  };
  for (let l = 0; l < nl; l++) { const L = lights[l]!; if (L.broken) continue; for (const { o, k } of occ) {
    const od = obbDist(o, L.x, L.z); if (od > L.range * 0.75 || (od < 0.05 && L.y < o.y + o.h)) continue; // out of reach, or the lamp is part of this object
    for (const ch of [0, 1] as const) { const p = ch ? 1.3 : 0, top = o.y + o.h; if (top <= p + 0.05 || L.y <= p + 0.1) continue; const pts: P2[] = []; for (const c of corners(o)) for (const y of [Math.max(o.y, p), top]) { const t = y >= L.y - 0.08 ? 40 : (L.y - p) / (L.y - y); pts.push({ x: L.x + (c.x - L.x) * t, z: L.z + (c.z - L.z) * t }); } raster(l + 1, ch, hull(pts), k); }
  } }
  // row 0: contact/corner occlusion for floor (r) and ceiling (g)
  const segs: Obb[] = []; for (const w of ['n', 'e', 's', 'w'] as const) { const L = wallLen(inst, w), o = wpos(inst, w); let x = -L / 2; const ds = inst.doors.filter(d => d.wall === w && doorPassable(d)).map(d => d.at * wallSign[w]).sort((a, b) => a - b); for (const X of [...ds.map(q => [q - DOOR_W / 2, q + DOOR_W / 2]), [L / 2, L / 2]]) { const a = x, b = X[0]!; x = X[1]!; if (b - a < 0.02) continue; const p = rotY((a + b) / 2, 0, wallYaw[w]); segs.push({ x: o[0] + p.x, z: o[2] + p.z, hw: (b - a) / 2, hd: 0.001, rot: wallYaw[w], h, y: 0 }); } }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = (i + 0.5) * cx - W / 2, z = (j + 0.5) * cz - Dp / 2; let a = 1, b = 1;
    for (const s of segs) { const q = obbDist(s, x, z); if (q < 1.4) { const v = 1 - 0.42 * Math.exp(-q * 3.6); a *= v; b *= v; } }
    for (const { o, wall } of occ) { if (Math.abs(o.x - x) > o.hw + o.hd + 0.9 || Math.abs(o.z - z) > o.hw + o.hd + 0.9) continue; const q = obbDist(o, x, z); if (q < 0.9) { a *= 1 - (wall ? 0.42 : 0.6) * Math.exp(-q * (wall ? 3.6 : 6)); if (o.y + o.h > h - 0.3) b *= 1 - 0.42 * Math.exp(-q * 3.6); } }
    const q = (j * gw + i) * 2; px[q] = a * 255; px[q + 1] = b * 255;
  }
  const atlas = new THREE.DataTexture(px, gw, gh * rows, THREE.RGFormat, THREE.UnsignedByteType); atlas.minFilter = atlas.magFilter = THREE.LinearFilter; atlas.needsUpdate = true;
  // bounce light: wide, soft, partly blocked by full-height partitions
  const bw = clamp(Math.ceil(W / 1), 4, 32), bh = clamp(Math.ceil(Dp / 1), 4, 32), hf = new Uint16Array(bw * bh * 4), wc = lin(pal.wall), fc = lin(pal.floor), tint = [0, 1, 2].map(i => 0.35 + 0.65 * (wc[i]! + fc[i]!) * 0.5 / Math.max(0.05, (Math.max(...wc) + Math.max(...fc)) / 2));
  for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) {
    const x = ((i + 0.5) / bw - 0.5) * W, z = ((j + 0.5) / bh - 0.5) * Dp, s = [0, 0, 0];
    lights.forEach((L, l) => { if (L.broken) return; const d = Math.hypot(L.x - x, L.z - z), r = L.range * 1.25; if (d > r) return; const w = (1 - (d / r) ** 2) ** 2; let v = 1; if (l < nl) { const gi = clamp(Math.floor((x / W + 0.5) * gw), 0, gw - 1), gj = clamp(Math.floor((z / Dp + 0.5) * gh), 0, gh - 1); v = 0.35 + 0.65 * px[(((l + 1) * gh + gj) * gw + gi) * 2 + 1]! / 255; } const k = (w * v * (outdoor ? 0.5 : 1.35)) / (1 + d * d * 0.09) * 0.3; s[0]! += L.r * k; s[1]! += L.g * k; s[2]! += L.b * k; });
    for (let c = 0; c < 3; c++) hf[(j * bw + i) * 4 + c] = THREE.DataUtils.toHalfFloat(s[c]! * tint[c]!); hf[(j * bw + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const bounce = new THREE.DataTexture(hf, bw, bh, THREE.RGBAFormat, THREE.HalfFloatType); bounce.minFilter = bounce.magFilter = THREE.LinearFilter; bounce.needsUpdate = true;
  return { atlas, bounce, rows, gh };
}
