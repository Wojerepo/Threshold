/** All surface textures, generated at start-up into one 2D array texture. rgb = tint-neutral colour (gamma ~2), a = height, or coverage on cut-out layers. */
import * as THREE from 'three';

export const T = {
  flat: 0, wallpaper: 1, panel: 2, concrete: 3, corrugated: 4, tile: 5, rock: 6, brick: 7, damask: 8, siding: 9,
  carpet: 10, planks: 11, asphalt: 12, hotelcarpet: 13, grate: 14, snow: 15, droptile: 16, plaster: 17, fabric: 18, wood: 19,
  paintmetal: 20, rust: 21, cardboard: 22, paper: 23, signs: 24, screen: 25, flesh: 26, foliage: 27, web: 28, decal: 29, books: 30, rug: 31, rags: 32, fur: 33, grime: 34,
} as const;
export const LAYERS = 35;
/** Metres covered by one repeat of each layer (cards use uv 0..1 directly and ignore this). */
export const TILE: Record<number, number> = {
  0: 1, 1: 1.2, 2: 2.4, 3: 3, 4: 1.2, 5: 1.2, 6: 3, 7: 1.6, 8: 1.4, 9: 1.6, 10: 1.6, 11: 2, 12: 2.4, 13: 2.4, 14: 0.8, 15: 3.5, 16: 1.2, 17: 3, 18: 0.5, 19: 1.4,
  20: 1.6, 21: 1.6, 22: 0.9, 23: 1, 24: 1, 25: 1, 26: 0.9, 27: 1.2, 28: 1, 29: 1, 30: 1, 31: 1, 32: 1, 33: 0.5, 34: 1,
};
/** Cells of the 4x4 sign atlas. */
export const S = { exit: 0, meg: 1, neon: 2, vend: 3, clock: 4, paint1: 5, paint2: 6, paint3: 7, notice: 8, keypad: 9, hazard: 10, idcard: 11, term: 12, map: 13, label: 14, bus: 15 } as const;
/** Cells of the cut-out decal atlas. */
export const D = { arrow: 0, text1: 1, text2: 2, eye: 3, hand: 4, leaf: 5, papers: 6, stain: 7, tally: 8, drip: 9, fern: 10, crack: 11, chain: 12, flame: 13, confetti: 14, ring: 15 } as const;

const N = 512, M = N - 1;
type Field = Float32Array;
function rand(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Tileable fractal value noise, normalised to 0..1. */
function fbm(freq: number, oct: number, seed: number, gain = 0.5): Field {
  const out = new Float32Array(N * N); let amp = 1, f = freq;
  for (let o = 0; o < oct && f <= N; o++, amp *= gain, f *= 2) {
    const rnd = rand(seed + o * 101), lat = new Float32Array(f * f); for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    const xi = new Int32Array(N), xj = new Int32Array(N), xt = new Float32Array(N);
    for (let x = 0; x < N; x++) { const p = (x / N) * f, i = Math.floor(p), t = p - i; xi[x] = i; xj[x] = (i + 1) % f; xt[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < N; y++) {
      const r0 = xi[y]! * f, r1 = xj[y]! * f, ty = xt[y]!;
      for (let x = 0; x < N; x++) {
        const a = lat[r0 + xi[x]!]!, b = lat[r0 + xj[x]!]!, c = lat[r1 + xi[x]!]!, d = lat[r1 + xj[x]!]!, tx = xt[x]!;
        out[y * N + x]! += amp * (a + (b - a) * tx + (c - a + (a - b - c + d) * tx) * ty);
      }
    }
  }
  let lo = 1e9, hi = -1e9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i]! - lo) / (hi - lo);
  return out;
}
const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Distance to a repeating grid line. */
const line = (v: number, p: number) => { const m = mod(v, p); return Math.min(m, p - m); };

type Px = (x: number, y: number, i: number, o: Float32Array) => void;

export function buildTextures(aniso: number): THREE.DataArrayTexture {
  const data = new Uint8Array(N * N * 4 * LAYERS);
  const A = fbm(4, 7, 11), B = fbm(16, 5, 23), C = fbm(64, 3, 37, 0.7), W = fbm(256, 1, 51), G = fbm(3, 6, 77);
  const at = (f: Field, x: number, y: number) => f[(y & M) * N + (x & M)]!;
  /** field sampled with one axis stretched 2^s times, smoothly */
  const strY = (f: Field, x: number, y: number, s: number) => { const k = 1 << s, q = Math.floor(y / k), t = (y - q * k) / k, u = t * t * (3 - 2 * t); return at(f, x, q) * (1 - u) + at(f, x, q + 1) * u; };
  const layer = (l: number, fn: Px) => {
    const o = new Float32Array(4); let p = l * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      fn(x, y, y * N + x, o);
      data[p++] = sat(o[0]!) * 255; data[p++] = sat(o[1]!) * 255; data[p++] = sat(o[2]!) * 255; data[p++] = sat(o[3]!) * 255;
    }
  };
  const set = (o: Float32Array, v: number, h: number, r = 1, g = 1, b = 1) => { o[0] = v * r; o[1] = v * g; o[2] = v * b; o[3] = h; };

  layer(T.flat, (_x, _y, i, o) => set(o, 0.95 + C[i]! * 0.05, 0.5 + C[i]! * 0.04));
  // Wallpaper: faint vertical stripes with a small dated chevron-and-dot repeat, damp and yellowed.
  layer(T.wallpaper, (x, y, i, o) => {
    const sx = mod(x, 128), stripe = ss(0, 3, sx) * ss(64, 61, sx);
    const cx = mod(x, 64) - 32, cy = mod(y, 64) - 32;
    const chev = Math.abs(cy + Math.abs(cx) * 0.7 - 6), dot = Math.hypot(cx, cy + 18);
    const m = Math.max(ss(3.2, 1.6, chev) * ss(24, 20, Math.abs(cx)), ss(4, 2.5, dot));
    const stain = A[i]! * 0.35, edge = 0, seam = ss(1.5, 0, line(x, 512));
    const v = 0.9 + stripe * 0.05 - m * 0.13 - stain * 0.12 - edge * 0.07 - seam * 0.14 + (C[i]! - 0.5) * 0.06;
    set(o, v, 0.5 + stripe * 0.05 + m * 0.1 - seam * 0.2 + C[i]! * 0.12, 1, 1 - stain * 0.05 - edge * 0.05, 1 - stain * 0.17 - edge * 0.16);
  });
  layer(T.panel, (x, y, i, o) => { // timber-look office panelling
    const px = mod(x, 128), g = ss(3.5, 0, Math.min(px, 128 - px)), k = at(A, x * 4 + Math.floor(x / 128) * 97, y >> 1);
    const ring = 0.5 + 0.5 * Math.sin((k * 9 + x * 0.05) * 6.28);
    set(o, 0.8 + ring * 0.09 + k * 0.1 - g * 0.5 + (C[i]! - 0.5) * 0.05, 0.6 - g * 0.6 + ring * 0.04);
  });
  layer(T.concrete, (x, y, i, o) => {
    const jx = Math.min(line(x, 512), line(y, 256)), j = ss(2.5, 0.5, jx), hole = ss(6, 4, Math.hypot(mod(x, 256) - 128, mod(y, 256) - 60));
    const crack = ss(0.012, 0.002, Math.abs(A[i]! - 0.5)) * ss(0.45, 0.65, at(G, x + 90, y)), pit = ss(0.8, 0.95, C[i]!);
    set(o, 0.7 + A[i]! * 0.22 + (B[i]! - 0.5) * 0.12 + (W[i]! - 0.5) * 0.05 - j * 0.22 - hole * 0.25 - crack * 0.25 - pit * 0.06, 0.55 + B[i]! * 0.12 - j * 0.25 - hole * 0.4 - crack * 0.35 - pit * 0.2, 1, 0.99, 0.96);
  });
  layer(T.corrugated, (x, y, i, o) => {
    const wv = 0.5 + 0.5 * Math.cos((x / 64) * 6.283), rust = ss(0.52, 0.72, A[i]! + (B[i]! - 0.5) * 0.25 + ss(200, 0, y) * 0.12), streak = ss(0.55, 0.9, strY(C, x, y, 5)) * 0.18;
    const seam = ss(2, 0.5, line(y, 512)), v = 0.62 + wv * 0.28 - streak - seam * 0.25 + (W[i]! - 0.5) * 0.04;
    o[0] = v * (1 - rust) + rust * (0.52 + B[i]! * 0.25); o[1] = v * (1 - rust) + rust * (0.32 + B[i]! * 0.16); o[2] = v * (1 - rust) + rust * (0.2 + B[i]! * 0.08);
    o[3] = 0.2 + wv * 0.6 + rust * C[i]! * 0.15;
  });
  layer(T.tile, (x, y, i, o) => { // 15 cm glazed tile
    const g = ss(3.2, 1.4, Math.min(line(x, 64), line(y, 64))), id = at(W, Math.floor(x / 64) * 37 + 5, Math.floor(y / 64) * 53 + 9), sh = (mod(x, 64) + mod(y, 64)) / 128;
    set(o, 0.9 + id * 0.08 - g * (0.24 + A[i]! * 0.2) + (sh - 0.5) * 0.02 - ss(0.6, 0.9, A[i]!) * 0.05, 0.75 - g * 0.55 + C[i]! * 0.02, 1, 1 - g * 0.01, 1 - g * 0.04);
  });
  layer(T.rock, (x, y, i, o) => {
    const r = Math.abs(A[i]! - 0.5) * 2, st = 0.5 + 0.5 * Math.sin((y / 512) * 6.283 * 9 + A[i]! * 12), k = ss(0.05, 0, r);
    set(o, 0.55 + B[i]! * 0.3 + st * 0.08 + C[i]! * 0.1 - k * 0.09, 0.2 + B[i]! * 0.5 + st * 0.12 - k * 0.1 + C[i]! * 0.12, 1, 0.98, 0.95);
  });
  layer(T.brick, (x, y, i, o) => {
    const row = Math.floor(y / 32), ox = x + (row & 1) * 32, g = ss(3.2, 1.4, Math.min(line(ox, 64), line(y, 32))), id = at(W, (Math.floor(ox / 64) & 7) * 31, row * 17);
    set(o, (0.68 + id * 0.24 + (B[i]! - 0.5) * 0.16) * (1 - g) + g * 0.62, 0.7 - g * 0.5 + C[i]! * 0.15, 1, 1 - (1 - g) * 0.03, 1 - (1 - g) * 0.05);
  });
  layer(T.damask, (x, y, i, o) => { // mirrored medallions
    const cell = (px: number, py: number) => {
      const u = Math.abs(mod(px, 256) - 128) / 128, v = (mod(py, 256) - 128) / 128, r = Math.hypot(u, v * 0.8), a = Math.atan2(u, v);
      const pet = 0.52 + 0.17 * Math.cos(a * 6) + 0.08 * Math.cos(a * 11), leaf = Math.abs(u - 0.36 - 0.22 * Math.sin(v * 5)) - 0.05 * (1 - Math.abs(v));
      return Math.max(ss(0.03, -0.01, Math.abs(r - pet) - 0.035), ss(0.2, 0.17, r) * ss(0.09, 0.12, r), ss(0.03, 0, leaf) * ss(1, 0.8, Math.abs(v)), ss(0.32, 0.3, r) * ss(0.26, 0.28, r));
    };
    const m = Math.min(1, cell(x, y) + cell(x + 128, y + 128) * 0.55), st = A[i]! * 0.4;
    set(o, 0.78 + m * 0.17 - st * 0.12 + (C[i]! - 0.5) * 0.05, 0.45 + m * 0.2 + C[i]! * 0.08, 1, 1 - st * 0.03, 1 - m * 0.08 - st * 0.08);
  });
  layer(T.siding, (x, y, i, o) => {
    const p = mod(y, 64) / 64, lap = ss(0.1, 0, p), e = ss(2, 0.5, line(x + Math.floor(y / 64) * 176, 512)), dirt = ss(0.5, 0.85, A[i]!);
    set(o, 0.9 - lap * 0.38 + p * 0.05 - e * 0.15 - dirt * 0.13 + (at(C, x >> 3, y) - 0.5) * 0.06, 0.2 + (1 - p) * 0.6, 1, 1 - dirt * 0.01, 1 - dirt * 0.05);
  });
  layer(T.carpet, (x, y, i, o) => {
    const loop = 0.5 + 0.5 * Math.sin(x * 0.785) * Math.sin(y * 0.785), w = A[i]! * 0.4;
    set(o, 0.66 + W[i]! * 0.2 + loop * 0.07 + (B[i]! - 0.5) * 0.12 - w * 0.17, 0.3 + W[i]! * 0.45 + loop * 0.1, 1, 1 - w * 0.03, 1 - w * 0.1);
  });
  layer(T.planks, (x, y, i, o) => {
    const c = Math.floor(x / 64), oy = y + c * 197, g = Math.max(ss(2.2, 0.8, line(x, 64)), ss(1.8, 0.5, line(oy, 512))), id = at(W, c * 41, 7), k = at(A, x * 3 + c * 111, oy >> 2), gr = 0.5 + 0.5 * Math.sin(k * 60 + x * 0.12);
    set(o, 0.66 + id * 0.17 + gr * 0.08 + (B[i]! - 0.5) * 0.08 - g * 0.45, 0.6 - g * 0.55 + gr * 0.08, 1, 0.97, 0.92);
  });
  layer(T.asphalt, (x, y, i, o) => {
    const cr = ss(0.014, 0.003, Math.abs(at(A, x, y + 200) - 0.48));
    set(o, 0.5 + W[i]! * 0.28 + (A[i]! - 0.5) * 0.22 + ss(0.85, 0.95, C[i]!) * 0.2 - cr * 0.28, 0.4 + W[i]! * 0.4 - cr * 0.4);
  });
  layer(T.hotelcarpet, (x, y, i, o) => { // interlocking ogees; pattern areas are pushed toward gold, field stays the tint
    const u = mod(x, 256) / 128 - 1, v = mod(y, 256) / 128 - 1, r = Math.hypot(u, v), r2 = Math.hypot(Math.abs(u) - 1, Math.abs(v) - 1), a = Math.atan2(v, u);
    const p = Math.max(ss(0.04, 0.01, Math.abs(r - 0.68 - 0.06 * Math.cos(a * 8)) - 0.05), ss(0.04, 0.01, Math.abs(r2 - 0.42) - 0.05), ss(0.03, 0, Math.abs(r - 0.28 - 0.1 * Math.cos(a * 4)) - 0.03), ss(0.13, 0.1, r));
    const w = 0.7 + W[i]! * 0.2 + (B[i]! - 0.5) * 0.1 - A[i]! * 0.06;
    o[0] = w * (0.8 + p * 0.2); o[1] = w * (0.74 + p * 0.24); o[2] = w * (0.74 + p * 0.02); o[3] = 0.3 + W[i]! * 0.4 + p * 0.1;
  });
  layer(T.grate, (x, y, i, o) => {
    const b = Math.max(ss(9, 7, line(x, 64)), ss(5, 3, line(y, 128))), d = ss(0.5, 0.8, A[i]!);
    set(o, 0.16 + b * 0.66 - d * b * 0.2, 0.05 + b * 0.8, 1, 1 - d * 0.1 * b, 1 - d * 0.22 * b);
  });
  layer(T.snow, (x, y, i, o) => set(o, 0.86 + A[i]! * 0.1 + (W[i]! - 0.5) * 0.05, 0.3 + A[i]! * 0.45 + C[i]! * 0.12, 0.98, 0.99, 1));
  layer(T.droptile, (x, y, i, o) => { // 60 cm tiles in a T-bar grid
    const g = ss(7, 5.5, Math.min(line(x, 256), line(y, 256))), pin = ss(0.72, 0.8, C[i]!) * (1 - g), st = A[i]! * 0.2, e = 0;
    const id = at(W, Math.floor(x / 256) * 91 + 13, Math.floor(y / 256) * 71 + 3) * 0.06;
    set(o, 0.84 + id - pin * 0.2 + g * 0.1 - st * 0.12 - e * 0.13, 0.5 - pin * 0.3 + g * 0.35, 1, 1 - st * 0.07 - e * 0.05, 1 - st * 0.2 - e * 0.14);
  });
  layer(T.plaster, (x, y, i, o) => {
    const c = ss(0.01, 0.002, Math.abs(A[i]! - 0.46)) * ss(0.5, 0.6, at(G, x, y + 60));
    set(o, 0.84 + (B[i]! - 0.5) * 0.12 + (A[i]! - 0.5) * 0.12 - c * 0.15, 0.45 + B[i]! * 0.3 + C[i]! * 0.12 - c * 0.3, 1, 0.99, 0.96);
  });
  layer(T.fabric, (x, y, i, o) => { const w = Math.sin(x * 0.785) * Math.sin(y * 0.785 + (x & 8 ? 3.14 : 0)); set(o, 0.8 + w * 0.09 + (B[i]! - 0.5) * 0.14 + (W[i]! - 0.5) * 0.08, 0.5 + w * 0.3); });
  layer(T.wood, (x, y, i, o) => { const k = at(A, x >> 1, y * 3), g = 0.5 + 0.5 * Math.sin(k * 45 + y * 0.03); set(o, 0.7 + g * 0.12 + k * 0.12 + (at(C, x >> 3, y) - 0.5) * 0.1, 0.5 + g * 0.08, 1, 0.98, 0.95); });
  layer(T.paintmetal, (x, y, i, o) => {
    const chip = ss(0.86, 0.9, B[i]! * 0.6 + A[i]! * 0.5), scr = ss(0.86, 0.97, at(C, x >> 4, y)) * 0.07;
    o[0] = (0.86 - scr) * (1 - chip) + chip * 0.42; o[1] = (0.86 - scr) * (1 - chip) + chip * 0.3; o[2] = (0.86 - scr) * (1 - chip) + chip * 0.22; o[3] = 0.6 - chip * 0.35 + W[i]! * 0.03;
  });
  layer(T.rust, (x, y, i, o) => { const k = A[i]! * 0.6 + B[i]! * 0.4; o[0] = 0.5 + k * 0.4; o[1] = 0.36 + k * 0.32; o[2] = 0.26 + k * 0.26; o[3] = 0.3 + C[i]! * 0.5; });
  layer(T.cardboard, (x, y, i, o) => { const t = ss(34, 31, Math.abs(y - 256)), f = 0.5 + 0.5 * Math.sin(x * 0.4); set(o, 0.8 + f * 0.025 + (B[i]! - 0.5) * 0.1 + t * 0.1, 0.5 + t * 0.15 + f * 0.05, 1, 1 - t * 0.02, 1 - t * 0.1); });
  layer(T.screen, (x, y, i, o) => set(o, 0.5 + W[i]! * 0.5, 0.5));
  layer(T.flesh, (x, y, i, o) => { const v = ss(0.05, 0.0, Math.abs(A[i]! - 0.5)); set(o, 0.6 + B[i]! * 0.28 - v * 0.24, 0.35 + B[i]! * 0.5 + v * 0.2, 1, 0.93 - v * 0.1, 0.9 - v * 0.06); });
  layer(T.foliage, (x, y, i, o) => { const l = B[i]! * 0.5 + C[i]! * 0.6; set(o, 0.25 + l * 0.62, l, 0.92, 1, 0.8); });
  layer(T.fur, (x, y, i, o) => { const s = at(C, x, (y + Math.floor(at(B, x, y) * 60)) >> 4); set(o, 0.5 + s * 0.45, s); });
  layer(T.rags, (x, y, i, o) => { // frayed cloth strip, coverage falls apart toward v=0
    const v = y / N, u = x / N, fr = at(C, x, y >> 4) * 0.55 + A[i]! * 0.6, cov = ss(0.03, 0.09, Math.min(u, 1 - u) + (fr - 0.55) * 0.12) * (fr < 0.35 + v * 1.5 ? 1 : 0);
    set(o, 0.45 + B[i]! * 0.4 + 0.1 * Math.sin(x * 0.7), cov);
  });
  layer(T.web, (x, y, _i, o) => {
    const u = x / 256 - 1, v = y / 256 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), sp = 14, k = mod(a / 6.2832 * sp, 1), sag = 0.05 * Math.sin(k * Math.PI);
    const ray = ss(0.012, 0.004, Math.abs(k - (k > 0.5 ? 1 : 0)) * r * 0.45), ring = ss(0.013, 0.005, Math.abs(mod(r + sag, 0.095) - 0.0475)) * ss(0.98, 0.9, r + at(A, x, y) * 0.35 - 0.1);
    set(o, 0.95, Math.max(ray, ring) * 0.95);
  });
  layer(T.grime, (x, y, i, o) => { o[0] = G[i]!; o[1] = at(A, x + 77, y + 31); o[2] = strY(B, x, y, 3) * 0.7 + A[i]! * 0.3; o[3] = B[i]!; });

  // canvas-drawn layers
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = N;
  const cx = canvas.getContext('2d', { willReadFrequently: true })!;
  const paint = (l: number, cover: boolean, draw: (c: CanvasRenderingContext2D) => void) => {
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, N, N); cx.save(); draw(cx); cx.restore();
    const im = cx.getImageData(0, 0, N, N).data; let p = l * N * N * 4;
    for (let y = N - 1; y >= 0; y--) for (let x = 0; x < N; x++) { const q = (y * N + x) * 4; data[p++] = im[q]!; data[p++] = im[q + 1]!; data[p++] = im[q + 2]!; data[p++] = cover ? im[q + 3]! : 128; }
  };
  const inCell = (c: CanvasRenderingContext2D, i: number, bg: string | null, f: (c: CanvasRenderingContext2D) => void) => {
    c.save(); c.translate((i % 4) * 128, Math.floor(i / 4) * 128); c.beginPath(); c.rect(0, 0, 128, 128); c.clip(); if (bg) { c.fillStyle = bg; c.fillRect(0, 0, 128, 128); } f(c); c.restore();
  };
  const rnd = rand(4242);
  const text = (c: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, col: string, al: CanvasTextAlign = 'center') => { c.font = font; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); };

  paint(T.paper, false, c => {
    c.fillStyle = '#e4dfce'; c.fillRect(0, 0, N, N);
    for (let k = 0; k < 14; k++) {
      c.save(); c.translate(rnd() * 460 + 26, rnd() * 460 + 26); c.rotate((rnd() - 0.5) * 1.1); c.fillStyle = ['#efeadb', '#e2d9bd', '#f3f0e6', '#d8d9cf', '#ead9a0'][k % 5]!; c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 6; c.fillRect(-60, -80, 120, 160); c.shadowBlur = 0;
      c.fillStyle = 'rgba(40,40,50,.55)'; c.fillRect(-48, -68, 60, 7); for (let j = 0; j < 14; j++) c.fillRect(-48, -52 + j * 9, 60 + rnd() * 36, 2.4);
      c.restore();
    }
  });
  paint(T.books, false, c => {
    c.fillStyle = '#1c1712'; c.fillRect(0, 0, N, N); let x = 0;
    const pal = ['#7a2f28', '#2f4a4f', '#75643a', '#3b3a58', '#8a7a5c', '#4a5a3a', '#5d2c3f', '#94866f', '#2b3440'];
    while (x < N) { const w = 14 + rnd() * 26, h = 380 + rnd() * 110; c.fillStyle = pal[Math.floor(rnd() * 9)]!; c.fillRect(x, N - h, w - 2, h); c.fillStyle = 'rgba(230,210,150,.5)'; c.fillRect(x + 2, N - h + 40, w - 6, 5); c.fillRect(x + 2, N - 70, w - 6, 5); c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + w - 5, N - h, 3, h); x += w; }
  });
  paint(T.rug, false, c => {
    const b = (i: number, col: string) => { c.fillStyle = col; c.fillRect(i, i, N - 2 * i, N - 2 * i); };
    b(0, '#cdb98c'); b(14, '#6d2d28'); b(52, '#cbaa6a'); b(62, '#2e3d4c'); b(84, '#8a3a30');
    for (let k = 0; k < 16; k++) for (const [x, y] of [[k * 32 + 16, 33], [k * 32 + 16, 479], [33, k * 32 + 16], [479, k * 32 + 16]] as const) { c.save(); c.translate(x, y); c.rotate(0.785); c.fillStyle = k & 1 ? '#d8b56f' : '#33505a'; c.fillRect(-8, -8, 16, 16); c.restore(); }
    for (let r = 0; r < 6; r++) { c.save(); c.translate(256, 256); c.rotate(0.785); const s = 190 - r * 32; c.fillStyle = ['#cfae6e', '#2e3d4c', '#a8553f', '#d9c592', '#6d2d28', '#d8b56f'][r]!; c.fillRect(-s / 2, -s / 2, s, s); c.restore(); }
    for (const [x, y] of [[140, 140], [372, 140], [140, 372], [372, 372]] as const) { c.fillStyle = '#cfae6e'; c.beginPath(); c.arc(x, y, 24, 0, 7); c.fill(); c.fillStyle = '#2e3d4c'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill(); }
    for (let k = 0; k < 9000; k++) { c.fillStyle = k & 1 ? 'rgba(0,0,0,.10)' : 'rgba(255,240,210,.07)'; c.fillRect(rnd() * N, rnd() * N, 2, 5); }
  });
  paint(T.signs, false, c => {
    inCell(c, S.exit, '#0d3b24', c => { text(c, 'EXIT', 58, 66, '900 44px Arial, sans-serif', '#dfffe9'); c.fillStyle = '#dfffe9'; c.beginPath(); c.moveTo(108, 52); c.lineTo(122, 66); c.lineTo(108, 80); c.fill(); });
    inCell(c, S.meg, '#243a52', c => { c.strokeStyle = '#d6c27a'; c.lineWidth = 5; c.strokeRect(8, 8, 112, 112); c.beginPath(); c.moveTo(64, 20); c.lineTo(88, 62); c.lineTo(40, 62); c.closePath(); c.stroke(); c.beginPath(); c.arc(64, 48, 6, 0, 7); c.stroke(); text(c, 'M.E.G.', 64, 80, '900 25px Arial, sans-serif', '#efe6c6'); text(c, 'FIELD OUTPOST', 64, 103, '700 11px Arial, sans-serif', '#c9d2da'); });
    inCell(c, S.neon, '#10060d', c => { c.shadowColor = '#ff4f7d'; c.shadowBlur = 14; text(c, 'open', 64, 46, 'italic 700 44px Georgia, serif', '#ffb8c9'); c.shadowColor = '#5fe0ff'; text(c, 'all night', 64, 92, 'italic 700 24px Georgia, serif', '#c9f7ff'); });
    inCell(c, S.vend, '#8c1f22', c => { c.fillStyle = '#e9dfc4'; c.beginPath(); c.ellipse(64, 60, 52, 30, -0.25, 0, 7); c.fill(); text(c, 'FIZZ', 64, 60, 'italic 900 32px Georgia, serif', '#8c1f22'); text(c, 'ICE COLD', 64, 110, '700 14px Arial, sans-serif', '#e9dfc4'); });
    inCell(c, S.clock, '#e8e3d2', c => { c.translate(64, 64); c.strokeStyle = '#222'; for (let k = 0; k < 13; k++) { c.save(); c.rotate((k / 13) * 6.283); c.lineWidth = 4; c.beginPath(); c.moveTo(0, -56); c.lineTo(0, -46); c.stroke(); c.restore(); } });
    inCell(c, S.paint1, '#6f7a6a', c => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#a9a58c'); g.addColorStop(0.55, '#d1b98a'); g.addColorStop(0.56, '#4d5a3d'); g.addColorStop(1, '#29301f'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); c.fillStyle = '#3b2f28'; c.fillRect(74, 48, 22, 24); c.fillStyle = '#1a1512'; c.fillRect(82, 58, 6, 14); });
    inCell(c, S.paint2, '#3a2b25', c => { c.fillStyle = '#8f7a5a'; c.beginPath(); c.ellipse(64, 52, 21, 27, 0, 0, 7); c.fill(); c.fillStyle = '#1b1614'; c.beginPath(); c.ellipse(64, 122, 44, 42, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(40,28,20,.85)'; c.beginPath(); c.ellipse(64, 54, 14, 16, 0, 0, 7); c.fill(); });
    inCell(c, S.paint3, '#26323d', c => { for (let k = 0; k < 6; k++) { c.fillStyle = ['#35505e', '#46707a', '#6b9190', '#2b4450', '#1b2c36', '#101b22'][k]!; c.beginPath(); c.moveTo(0, 44 + k * 14); for (let x = 0; x <= 128; x += 8) c.lineTo(x, 44 + k * 14 + Math.sin(x * 0.07 + k * 1.7) * 7); c.lineTo(128, 128); c.lineTo(0, 128); c.fill(); } c.fillStyle = '#e4dcbc'; c.beginPath(); c.arc(92, 24, 9, 0, 7); c.fill(); });
    inCell(c, S.notice, '#d9d2b8', c => { c.fillStyle = '#a23b2a'; c.fillRect(8, 8, 112, 26); text(c, 'NOTICE', 64, 22, '900 19px Arial, sans-serif', '#f4efdc'); c.fillStyle = '#4a463c'; for (let k = 0; k < 8; k++) c.fillRect(12, 44 + k * 9, 60 + rnd() * 42, 3); });
    inCell(c, S.keypad, '#2b2d2e', c => { c.fillStyle = '#9ad08a'; c.fillRect(20, 10, 88, 22); for (let k = 0; k < 12; k++) { c.fillStyle = '#b9b7ac'; c.fillRect(22 + (k % 3) * 30, 42 + Math.floor(k / 3) * 20, 22, 14); } });
    inCell(c, S.hazard, '#c9a227', c => { c.fillStyle = '#1c1b18'; for (let k = -3; k < 6; k++) { c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 16, 0); c.lineTo(k * 32 + 16 - 64, 128); c.lineTo(k * 32 - 64, 128); c.fill(); } });
    inCell(c, S.idcard, '#e6e4d8', c => { c.fillStyle = '#2c5a7a'; c.fillRect(0, 0, 128, 24); c.fillStyle = '#8a8478'; c.fillRect(12, 36, 42, 56); c.fillStyle = '#5a544a'; c.beginPath(); c.arc(33, 56, 11, 0, 7); c.fill(); c.fillRect(17, 72, 32, 20); c.fillStyle = '#44423c'; for (let k = 0; k < 5; k++) c.fillRect(64, 40 + k * 11, 52 - k * 6, 4); c.fillRect(12, 104, 100, 10); });
    inCell(c, S.term, '#04140a', c => { c.font = '700 9px monospace'; c.fillStyle = '#8dffb0'; c.textAlign = 'left'; ['REQUISITION v3', '> LINK ....... OK', '> CREDIT ... OPEN', '> SUBMIT ITEMS', '', '01 ########..', '02 ###.......', '03 #####.....', '_'].forEach((s, k) => c.fillText(s, 8, 14 + k * 13)); });
    inCell(c, S.map, '#cbbf9c', c => { c.strokeStyle = '#5a4a34'; c.lineWidth = 2; for (let k = 0; k < 12; k++) { const x = 8 + Math.floor(rnd() * 5) * 20, y = 8 + Math.floor(rnd() * 5) * 20; c.strokeRect(x, y, 20 + Math.floor(rnd() * 2) * 14, 18 + Math.floor(rnd() * 2) * 12); } c.strokeStyle = '#b3261e'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 112); c.lineTo(44, 70); c.lineTo(80, 82); c.lineTo(108, 22); c.stroke(); c.beginPath(); c.arc(108, 22, 8, 0, 7); c.stroke(); });
    inCell(c, S.label, '#d8cfb4', c => { c.fillStyle = '#7a3b2c'; c.fillRect(0, 34, 128, 52); text(c, 'BEANS', 64, 60, '900 30px Arial, sans-serif', '#efe5c8'); c.fillStyle = '#55503f'; c.fillRect(14, 98, 100, 4); c.fillRect(14, 108, 70, 4); });
    inCell(c, S.bus, '#24424a', c => { text(c, 'BUS', 64, 40, '900 40px Arial, sans-serif', '#e9e4d0'); text(c, 'ROUTE 000', 64, 76, '700 17px Arial, sans-serif', '#e9c45a'); text(c, 'NEXT: --:--', 64, 102, '700 14px monospace', '#c8d0ce'); });
  });
  paint(T.decal, true, c => {
    const spray = (col: string, w: number, pts: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(pts[0]!, pts[1]!); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k]!, pts[k + 1]!); c.stroke(); };
    const W1 = '#e8e4da';
    inCell(c, D.arrow, null, () => { spray(W1, 10, [16, 66, 104, 60]); spray(W1, 10, [78, 34, 106, 60, 82, 90]); spray(W1, 3, [40, 70, 41, 100]); spray(W1, 3, [78, 66, 79, 88]); });
    inCell(c, D.text1, null, c => { text(c, 'NOT THE', 64, 38, '700 25px "Comic Sans MS", cursive', W1); text(c, 'WAY OUT', 64, 74, '700 26px "Comic Sans MS", cursive', W1); spray(W1, 5, [16, 98, 110, 94]); });
    inCell(c, D.text2, null, c => { text(c, 'it only', 60, 34, '700 28px "Comic Sans MS", cursive', W1); text(c, 'copies', 68, 66, '700 28px "Comic Sans MS", cursive', W1); text(c, 'the voice', 64, 98, '700 24px "Comic Sans MS", cursive', W1); });
    inCell(c, D.eye, null, c => { c.strokeStyle = W1; c.lineWidth = 7; c.beginPath(); c.ellipse(64, 60, 48, 26, 0, 0, 7); c.stroke(); c.fillStyle = W1; c.beginPath(); c.arc(64, 60, 13, 0, 7); c.fill(); spray(W1, 3, [50, 86, 51, 118]); spray(W1, 3, [82, 84, 82, 106]); });
    inCell(c, D.hand, null, c => { c.fillStyle = W1; c.beginPath(); c.ellipse(64, 84, 24, 26, 0, 0, 7); c.fill(); for (const [x, y, r] of [[36, 56, -0.4], [50, 36, -0.12], [66, 30, 0.02], [82, 38, 0.18], [100, 74, 0.9]] as const) { c.save(); c.translate(x, y); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 6.5, 23, 0, 0, 7); c.fill(); c.restore(); } });
    inCell(c, D.leaf, null, c => { for (let k = 0; k < 7; k++) { c.save(); c.translate(64, 122); c.rotate((k - 3) * 0.36); c.fillStyle = k & 1 ? '#d9e6c4' : '#b3c69c'; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-15, -56, 0, -112); c.quadraticCurveTo(15, -56, 0, 0); c.fill(); c.strokeStyle = 'rgba(40,60,30,.5)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -108); c.stroke(); c.restore(); } });
    inCell(c, D.papers, null, c => { for (let k = 0; k < 7; k++) { c.save(); c.translate(28 + rnd() * 72, 28 + rnd() * 72); c.rotate(rnd() * 6.3); c.fillStyle = ['#eeeadd', '#e0d7bd', '#f5f2ea'][k % 3]!; c.fillRect(-16, -22, 32, 44); c.fillStyle = 'rgba(50,50,60,.55)'; for (let j = 0; j < 7; j++) c.fillRect(-12, -16 + j * 5, 14 + rnd() * 9, 1.6); c.restore(); } });
    inCell(c, D.stain, null, c => { c.fillStyle = '#fff'; for (let k = 0; k < 26; k++) { const a = rnd() * 6.3, r = rnd() * 34; c.beginPath(); c.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 6 + rnd() * 16, 5 + rnd() * 14, a, 0, 7); c.fill(); } for (let k = 0; k < 24; k++) { const a = rnd() * 6.3, r = 40 + rnd() * 20; c.beginPath(); c.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1 + rnd() * 3, 0, 7); c.fill(); } });
    inCell(c, D.tally, null, () => { for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) { const x = 14 + q * 56, y = 16 + r * 36; for (let k = 0; k < 4; k++) spray(W1, 3.5, [x + k * 10, y, x + k * 10 + rnd() * 3, y + 24]); if (r * 2 + q < 5) spray(W1, 3.5, [x - 5, y + 20, x + 38, y + 4]); } });
    inCell(c, D.drip, null, () => { for (let k = 0; k < 11; k++) { const x = 8 + k * 11, l = 24 + rnd() * 96; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x - 6, 0); c.lineTo(x + 6, 0); c.lineTo(x + 1.4, l); c.lineTo(x - 1.4, l); c.fill(); } });
    inCell(c, D.fern, null, c => { c.strokeStyle = '#cfe0b8'; for (let k = 0; k < 26; k++) { c.lineWidth = 3.4; const y = 122 - k * 4.4, l = 50 * Math.sin((k + 3) / 30 * 3.1); c.beginPath(); c.moveTo(64, y); c.quadraticCurveTo(64 - l * 0.6, y - 12, 64 - l, y - 5); c.moveTo(64, y); c.quadraticCurveTo(64 + l * 0.6, y - 12, 64 + l, y - 5); c.stroke(); } });
    inCell(c, D.crack, null, () => { for (let k = 0; k < 7; k++) { let x = 64, y = 64; const p = [x, y], a = rnd() * 6.3; for (let j = 0; j < 7; j++) { x += Math.cos(a) * 9 + (rnd() - 0.5) * 11; y += Math.sin(a) * 9 + (rnd() - 0.5) * 11; p.push(x, y); } spray('#ffffff', 1.3, p); } });
    inCell(c, D.chain, null, c => { c.strokeStyle = '#d8d8d8'; c.lineWidth = 3.2; for (let k = -8; k < 18; k++) { c.beginPath(); c.moveTo(k * 16, 0); c.lineTo(k * 16 + 128, 128); c.moveTo(k * 16, 0); c.lineTo(k * 16 - 128, 128); c.stroke(); } });
    inCell(c, D.confetti, null, c => { for (let k = 0; k < 90; k++) { c.save(); c.translate(rnd() * 128, rnd() * 128); c.rotate(rnd() * 6); c.fillStyle = ['#d8574a', '#e8c04a', '#4a9ad8', '#6ac06a', '#c86ac0'][k % 5]!; c.fillRect(-3, -1.6, 6, 3.2); c.restore(); } });
    inCell(c, D.ring, null, c => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.stroke(); });
  });

  const tex = new THREE.DataArrayTexture(data, N, N, LAYERS);
  tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = aniso; tex.needsUpdate = true;
  return tex;
}
