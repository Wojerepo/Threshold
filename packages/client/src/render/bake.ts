/**
 * Off-thread lighting for one room: a flat soft-shadow atlas for every fixture, corner occlusion, and a small volume of probes holding
 * bounced light. `bakeCore` must stay self-contained: its source text is what runs inside the worker.
 */
export interface BakeBox { x: number; z: number; hw: number; hd: number; rot: number; y0: number; y1: number; k: number; wall: boolean }
export interface BakeLight { x: number; y: number; z: number; r: number; g: number; b: number; range: number; on: boolean; panel: boolean }
export interface BakeIn { id: number; W: number; D: number; h: number; outdoor: boolean; boxes: BakeBox[]; segs: BakeBox[]; lights: BakeLight[]; floor: number[]; wall: number[]; ceil: number[]; rays: number }
export interface BakeOut { id: number; px: Uint8Array; gw: number; gh: number; rows: number; vol: [Uint16Array, Uint16Array, Uint16Array]; n: [number, number, number]; ms: number }

export function bakeCore(I: BakeIn): BakeOut {
  const t0 = performance.now(), { W, D, h, boxes, segs, lights } = I, cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
  const B = boxes.map(b => ({ ...b, c: Math.cos(b.rot), s: Math.sin(b.rot) })), dist = (b: { x: number; z: number; hw: number; hd: number; rot: number }, x: number, z: number) => { const c = Math.cos(b.rot), n = Math.sin(b.rot), dx = x - b.x, dz = z - b.z, p = Math.max(0, Math.abs(dx * c - dz * n) - b.hw), q = Math.max(0, Math.abs(dx * n + dz * c) - b.hd); return Math.sqrt(p * p + q * q); };
  // ---- flat atlas
  const gw = cl(Math.ceil(W / 0.2), 12, I.outdoor ? 176 : 96), gh = cl(Math.ceil(D / 0.2), 12, I.outdoor ? 176 : 96), nl = Math.min(lights.length, 14), rows = nl + 1, px = new Uint8Array(gw * gh * rows * 2).fill(255), cx = W / gw, cz = D / gh;
  type P = { x: number; z: number };
  const hull = (p: P[]) => { p.sort((a, b) => a.x - b.x || a.z - b.z); const cr = (o: P, a: P, b: P) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x), o: P[] = []; for (const q of p) { while (o.length > 1 && cr(o[o.length - 2]!, o[o.length - 1]!, q) <= 0) o.pop(); o.push(q); } const t = o.length + 1; for (let i = p.length - 2; i >= 0; i--) { const q = p[i]!; while (o.length >= t && cr(o[o.length - 2]!, o[o.length - 1]!, q) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  const raster = (row: number, ch: number, poly: P[], k: number, soft: number) => {
    if (poly.length < 3) return; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of poly) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const i0 = Math.max(0, Math.floor((x0 - soft + W / 2) / cx)), i1 = Math.min(gw - 1, Math.ceil((x1 + soft + W / 2) / cx)), j0 = Math.max(0, Math.floor((z0 - soft + D / 2) / cz)), j1 = Math.min(gh - 1, Math.ceil((z1 + soft + D / 2) / cz));
    const e = poly.map((a, i) => { const b = poly[(i + 1) % poly.length]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l, (a.x * dz - a.z * dx) / l] as const; });
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * cx - W / 2, z = (j + 0.5) * cz - D / 2; let m = 1e9; for (let u = 0; u < e.length; u++) { const q = e[u]!, v = q[0] * x + q[1] * z + q[2]; if (v < m) { m = v; if (m < -soft) break; } } const c = cl(m / (soft * 1.6) + 0.5, 0, 1); if (c > 0) { const q = ((row * gh + j) * gw + i) * 2 + ch; px[q] = px[q]! * (1 - c * k); } }
  };
  for (let l = 0; l < nl; l++) { const L = lights[l]!; if (!L.on) continue; for (const b of boxes) { const od = dist(b, L.x, L.z); if (od > L.range * 0.75 || (od < 0.05 && L.y < b.y1)) continue; const c = Math.cos(b.rot), s = Math.sin(b.rot);
    for (let ch = 0; ch < 2; ch++) { const p = ch ? 1.3 : 0; if (b.y1 <= p + 0.05 || L.y <= p + 0.1) continue; const pts: P[] = []; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const lx = u * b.hw, lz = v * b.hd, X = b.x + lx * c + lz * s, Z = b.z - lx * s + lz * c; for (const y of [Math.max(b.y0, p), b.y1]) { const t = y >= L.y - 0.08 ? 40 : (L.y - p) / (L.y - y); pts.push({ x: L.x + (X - L.x) * t, z: L.z + (Z - L.z) * t }); } } raster(l + 1, ch, hull(pts), b.k, L.panel ? 0.24 : 0.12); }
  } }
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = (i + 0.5) * cx - W / 2, z = (j + 0.5) * cz - D / 2; let a = 1, b = 1;
    for (const s of segs) { const q = dist(s, x, z); if (q < 1.2) { const v = 1 - 0.36 * Math.exp(-q * 4.2); a *= v; b *= v; } }
    for (const o of boxes) { if (Math.abs(o.x - x) > o.hw + o.hd + 0.8 || Math.abs(o.z - z) > o.hw + o.hd + 0.8) continue; const q = dist(o, x, z); if (q < 0.8) { a *= 1 - (o.wall ? 0.36 : 0.55) * Math.exp(-q * (o.wall ? 4.2 : 7)); if (o.y1 > h - 0.3) b *= 1 - 0.36 * Math.exp(-q * 4.2); } }
    const q = (j * gw + i) * 2; px[q] = a * 255; px[q + 1] = b * 255;
  }
  // ---- probe volume: gather radiance along rays, twice, so light bounces off floors onto ceilings and round corners
  const nx = cl(Math.ceil(W / 0.85) + 1, 3, 30), ny = cl(Math.ceil(h / 0.9) + 1, 3, 6), nz = cl(Math.ceil(D / 0.85) + 1, 3, 30), np = nx * ny * nz, R = I.rays, X = W / 2, Z = D / 2;
  const tr = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): [number, number] => { let t = max, hit = -1; for (let i = 0; i < B.length; i++) { const b = B[i]!, px_ = ox - b.x, pz = oz - b.z, lx = px_ * b.c - pz * b.s, lz = px_ * b.s + pz * b.c, ex = dx * b.c - dz * b.s, ez = dx * b.s + dz * b.c; let a = 0, z = t; const ix = 1 / (ex || 1e-9), iz = 1 / (ez || 1e-9), iy = 1 / (dy || 1e-9); let u = (-b.hw - lx) * ix, v = (b.hw - lx) * ix; if (u > v) { const q = u; u = v; v = q; } if (u > a) a = u; if (v < z) z = v; u = (-b.hd - lz) * iz; v = (b.hd - lz) * iz; if (u > v) { const q = u; u = v; v = q; } if (u > a) a = u; if (v < z) z = v; u = (b.y0 - oy) * iy; v = (b.y1 - oy) * iy; if (u > v) { const q = u; u = v; v = q; } if (u > a) a = u; if (v < z) z = v; if (a <= z && a < t) { t = a; hit = i; } } return [t, hit]; };
  const vol = [0, 1, 2].map(() => new Float32Array(np * 4)), prev = [0, 1, 2].map(() => new Float32Array(np * 4)), bad = new Uint8Array(np), hp = new Float32Array(np * R * 6), hr = new Float32Array(np * R * 3), ha = new Float32Array(np * R * 3), dirs = new Float32Array(R * 3), on = lights.filter(l => l.on);
  for (let i = 0; i < R; i++) { const y = 1 - (2 * (i + 0.5)) / R, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs[i * 3] = Math.cos(a) * r; dirs[i * 3 + 1] = y; dirs[i * 3 + 2] = Math.sin(a) * r; }
  const sample = (c: number, x: number, y: number, z: number, n0: number, n1: number, n2: number) => { const fx = cl((x / W + 0.5) * (nx - 1), 0, nx - 1.001), fy = cl((y / h) * (ny - 1), 0, ny - 1.001), fz = cl((z / D + 0.5) * (nz - 1), 0, nz - 1.001), i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, v = fy - j, w = fz - k, P_ = prev[c]!; let s = 0; for (let q = 0; q < 8; q++) { const a = q & 1, b = (q >> 1) & 1, e = q >> 2, o = (((k + e) * ny + j + b) * nx + i + a) * 4; s += (a ? u : 1 - u) * (b ? v : 1 - v) * (e ? w : 1 - w) * (P_[o]! + P_[o + 1]! * n0 + P_[o + 2]! * n1 + P_[o + 3]! * n2); } return Math.max(0, s); };
  let p = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, p++) {
    const ox = cl((i / (nx - 1) - 0.5) * W, -X + 0.12, X - 0.12), oy = cl((j / (ny - 1)) * h, 0.12, h - 0.12), oz = cl((k / (nz - 1) - 0.5) * D, -Z + 0.12, Z - 0.12); for (const b of B) { const dx = ox - b.x, dz = oz - b.z; if (oy < b.y1 && oy > b.y0 && Math.abs(dx * b.c - dz * b.s) < b.hw && Math.abs(dx * b.s + dz * b.c) < b.hd) { bad[p] = 1; break; } } if (bad[p]) continue;
    for (let q = 0; q < R; q++) {
      const dx = dirs[q * 3]!, dy = dirs[q * 3 + 1]!, dz = dirs[q * 3 + 2]!, tx = ((dx > 0 ? X : -X) - ox) / (dx || 1e-9), ty = ((dy > 0 ? h : 0) - oy) / (dy || 1e-9), tz = ((dz > 0 ? Z : -Z) - oz) / (dz || 1e-9), lim = Math.min(tx, ty, tz), [t, hit] = tr(ox, oy, oz, dx, dy, dz, lim), o = (p * R + q) * 6, m = (p * R + q) * 3; let n0 = 0, n1 = 0, n2 = 0, al = I.wall;
      if (hit >= 0) { const b = B[hit]!, X_ = ox + dx * t - b.x, Z_ = oz + dz * t - b.z, lx = X_ * b.c - Z_ * b.s, lz = X_ * b.s + Z_ * b.c, Y_ = oy + dy * t; if (Y_ > b.y1 - 0.01) n1 = 1; else if (b.hw - Math.abs(lx) < b.hd - Math.abs(lz)) { const s = Math.sign(lx); n0 = s * b.c; n2 = -s * b.s; } else { const s = Math.sign(lz); n0 = s * b.s; n2 = s * b.c; } al = b.wall ? I.wall : [0.2, 0.18, 0.15]; }
      else if (lim === ty) { n1 = dy > 0 ? -1 : 1; if (dy > 0 && I.outdoor) { ha[m] = -1; continue; } al = dy > 0 ? I.ceil : I.floor; } else if (lim === tx) n0 = -Math.sign(dx); else n2 = -Math.sign(dz);
      const hx = ox + dx * t + n0 * 0.02, hy = oy + dy * t + n1 * 0.02, hz = oz + dz * t + n2 * 0.02; hp[o] = hx; hp[o + 1] = hy; hp[o + 2] = hz; hp[o + 3] = n0; hp[o + 4] = n1; hp[o + 5] = n2; ha[m] = al[0]!; ha[m + 1] = al[1]!; ha[m + 2] = al[2]!;
      let r = 0, g = 0, b_ = 0; for (const L of on) { const lx = L.x - hx, ly = L.y - hy, lz = L.z - hz, d2 = lx * lx + ly * ly + lz * lz, x = d2 / (L.range * L.range); if (x >= 1) continue; const d = Math.sqrt(d2), nd = (lx * n0 + ly * n1 + lz * n2) / d; if (nd <= 0) continue; const w = (1 - x * x) * (1 - x * x) * (5.5 / (1 + d2)) * nd * (L.panel ? Math.max(ly / d, 0) * 1.45 + 0.03 : 1); if (w < 0.012) continue; if (tr(hx, hy, hz, lx / d, ly / d, lz / d, d - 0.12)[1] >= 0) continue; r += L.r * w; g += L.g * w; b_ += L.b * w; }
      hr[m] = r; hr[m + 1] = g; hr[m + 2] = b_;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let q = 0; q < 3; q++) prev[q]!.set(vol[q]!);
    for (p = 0; p < np; p++) { if (bad[p]) continue; for (let c = 0; c < 3; c++) { let a = 0, u = 0, v = 0, w = 0; for (let q = 0; q < R; q++) { const m = (p * R + q) * 3; if (ha[m]! < 0) continue; const o = (p * R + q) * 6; let L = hr[m + c]!; if (pass) L += sample(c, hp[o]!, hp[o + 1]!, hp[o + 2]!, hp[o + 3]!, hp[o + 4]!, hp[o + 5]!); L *= ha[m + c]!; a += L; u += L * dirs[q * 3]!; v += L * dirs[q * 3 + 1]!; w += L * dirs[q * 3 + 2]!; } const V = vol[c]!; V[p * 4] = a / R; V[p * 4 + 1] = (2 * u) / R; V[p * 4 + 2] = (2 * v) / R; V[p * 4 + 3] = (2 * w) / R; } }
    for (p = 0; p < np; p++) if (bad[p]) { const i = p % nx, j = ((p / nx) | 0) % ny, k = (p / (nx * ny)) | 0; let n = 0; const acc = new Float32Array(12); for (let e = -2; e <= 2; e++) for (let f = -1; f <= 1; f++) for (let g = -2; g <= 2; g++) { const a = i + e, b = j + f, d = k + g; if (a < 0 || b < 0 || d < 0 || a >= nx || b >= ny || d >= nz) continue; const s = (d * ny + b) * nx + a; if (bad[s]) continue; n++; for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) acc[c * 4 + q]! += vol[c]![s * 4 + q]!; } if (n) for (let c = 0; c < 3; c++) for (let q = 0; q < 4; q++) vol[c]![p * 4 + q] = acc[c * 4 + q]! / n; }
  }
  const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer), half = (v: number) => { f32[0] = v; const x = i32[0]!, s = (x >> 16) & 0x8000; let e = ((x >> 23) & 255) - 112; const m = (x >> 13) & 1023; if (e <= 0) return s; if (e > 30) e = 30; return s | (e << 10) | m; };
  return { id: I.id, px, gw, gh, rows, vol: vol.map(v => Uint16Array.from(v, half)) as BakeOut['vol'], n: [nx, ny, nz], ms: performance.now() - t0 };
}

let worker: Worker | null | undefined; const waiting = new Map<number, (o: BakeOut) => void>(); let next = 1; export const bakeStats = { n: 0, ms: 0, worst: 0, threaded: false };
const done = (o: BakeOut) => { const f = waiting.get(o.id); waiting.delete(o.id); bakeStats.n++; bakeStats.ms += o.ms; bakeStats.worst = Math.max(bakeStats.worst, o.ms); f?.(o); };
function start(): Worker | null {
  if (worker !== undefined) return worker;
  try { const url = URL.createObjectURL(new Blob([`const f=${bakeCore.toString()};onmessage=e=>{const o=f(e.data);postMessage(o,[o.px.buffer,...o.vol.map(v=>v.buffer)]);};`], { type: 'text/javascript' })); worker = new Worker(url); worker.onmessage = e => { bakeStats.threaded = true; done(e.data as BakeOut); }; worker.onerror = () => { worker = null; for (const [id, i] of inputs) { inputs.delete(id); setTimeout(() => done(bakeCore({ ...i, rays: 20 })), 0); } }; } catch { worker = null; }
  return worker;
}
const inputs = new Map<number, BakeIn>();
export function bakeRoom(i: Omit<BakeIn, 'id'>): Promise<BakeOut> & { id: number } {
  const id = next++, inp: BakeIn = { ...i, id }, pr = new Promise<BakeOut>(r => waiting.set(id, o => { inputs.delete(id); r(o); })) as Promise<BakeOut> & { id: number }; pr.id = id; inputs.set(id, inp); const w = start();
  if (w) w.postMessage(inp); else setTimeout(() => { if (waiting.has(id)) done(bakeCore({ ...inp, rays: 20 })); }, 0); return pr;
}
export const cancelBake = (id: number) => { waiting.delete(id); inputs.delete(id); };
