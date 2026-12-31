/** Procedural mesh builder. Everything the game draws is built from these primitives into one interleaved-ish vertex layout. */
import * as THREE from 'three';
import { TILE, T } from './textures.ts';
import { MAT0, STUFF_OF } from './pbr.ts';

/** Raw arrays for one draw call. */
export class Buf {
  n = 0; tris = 0; private cap = 0;
  pos = new Float32Array(0); nor = new Float32Array(0); uv = new Float32Array(0); col = new Uint8Array(0); mat = new Uint8Array(0); idx = new Uint32Array(0);
  /** Room for one more vertex. Doubling typed arrays costs a fraction of what pushing onto six plain ones does. */
  grow() {
    if (this.n < this.cap) return; const c = (this.cap = Math.max(256, this.cap * 2)), up = <A extends Float32Array | Uint8Array>(a: A, k: number): A => { const o = new (a.constructor as new (n: number) => A)(c * k); o.set(a); return o; };
    this.pos = up(this.pos, 3); this.nor = up(this.nor, 3); this.uv = up(this.uv, 2); this.col = up(this.col, 4); this.mat = up(this.mat, 4);
  }
  index(a: number, b: number, c: number) {
    if (this.tris * 3 + 3 > this.idx.length) { const o = new Uint32Array(Math.max(768, this.idx.length * 2)); o.set(this.idx); this.idx = o; }
    const i = this.tris++ * 3; this.idx[i] = a; this.idx[i + 1] = b; this.idx[i + 2] = c;
  }
  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.n, nor = new Int8Array(n * 4);
    for (let i = 0, j = 0, k = 0; i < n; i++, j += 4, k += 3) { nor[j] = Math.round(this.nor[k]! * 127); nor[j + 1] = Math.round(this.nor[k + 1]! * 127); nor[j + 2] = Math.round(this.nor[k + 2]! * 127); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3));
    g.setAttribute('aNor', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col.slice(0, n * 4), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(this.mat.slice(0, n * 4), 4, false));
    const t = this.tris * 3; g.setIndex(n > 65535 ? new THREE.BufferAttribute(this.idx.slice(0, t), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx.subarray(0, t)), 1));
    g.computeBoundingSphere();
    return g;
  }
}
type V3 = [number, number, number];
export interface PaintOpts { gloss?: number; em?: number; grime?: number; cut?: boolean; uv?: number }

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** How a piece that is drawn on its own moves. The piece turns or slides about the origin it was drawn at. */
export type Motion =
  | { how: 'spin'; axis: 'x' | 'y' | 'z'; rate: number }
  /** clock hands: turns a minute; `beat` jumps once a second and quivers */ | { how: 'hand'; rate: number; at: number; beat?: boolean }
  /** hangs and swings: length in metres sets how slowly, `amp` keeps it going by itself, `near` is how close something must pass to set it off */ | { how: 'hang'; length: number; amp?: number; near?: number; /** how hard a passer-by pushes it */ gain?: number; /** only about x, like a flap or a pendulum seen from the front (z) */ only?: 'x' | 'z'; /** the lamp it carries, by place in the list */ light?: number }
  /** tilts to and fro about the floor when brushed */ | { how: 'rock'; near: number }
  | { how: 'bob'; amp: number } | { how: 'hum'; amp: number }
  /** runs along z and comes round again every `pitch` metres */ | { how: 'belt'; pitch: number; speed: number; /** 0..1 of the way along */ phase?: number }
  /** a lid, a leaf or a drawer. Drawn shut. */ | { how: 'open'; ry?: number; rx?: number; dz?: number; heavy?: number; /** opened and shut again by name; otherwise it opens once and stays */ id?: string; /** a loose lid, shoved aside */ slam?: boolean; /** it was already open */ was?: boolean }
  /** boards off a door */ | { how: 'fall'; seed: number }
  /** shakes when someone works at it */ | { how: 'rattle'; id: string };
export interface Part { m: Motion; at: THREE.Matrix4; geo?: Geo; /** a ready-made model instead */ own?: { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; em: number; /** from the model's own axes to the pivot's */ pre: THREE.Matrix4 }; key?: string }
export class Geo {
  /** Set by the room builder: pieces that move are kept apart instead of being drawn into the room. Null draws everything where it stands. */
  parts: Part[] | null = null;
  /** this prop was opened a moment ago, in front of us */ fresh = false; /** this one opens and shuts while the room stands */ live: string | null = null;
  /** Draw a moving piece. Pieces with the same `key` share one mesh, so they must come out the same every time. */
  part(m: Motion, draw: () => void, key?: string): this {
    if (!this.parts) { draw(); return this; } const at = this.matrix(), had = key ? this.parts.find(p => p.key === key) : undefined; if (had) { this.parts.push({ m, at, geo: had.geo!, key: key! }); return this; }
    const s = this.solid, c = this.cut, M = this.m, g = new Geo(); this.solid = g.solid; this.cut = g.cut; this.m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; const was = this.parts; this.parts = null; draw(); this.parts = was; this.solid = s; this.cut = c; this.m = M; this.parts.push({ m, at, geo: g, ...(key ? { key } : {}) }); return this;
  }
  /** A lid or leaf hinged at x, y, z, or a drawer that slides: stands open once searched. `ry` and `rx` are how far, `shut` how it hangs before. */
  lid(x: number, y: number, z: number, o: { ry?: number; rx?: number; dz?: number; heavy?: number }, open: boolean | undefined, draw: () => void, shut = 0): this {
    this.push(x, y, z); if (this.parts && ((open && this.fresh) || this.live)) this.part({ how: 'open', ...o, ...(this.live ? { id: this.live } : {}) }, draw); else { this.push(0, 0, open ? o.dz ?? 0 : 0, open ? o.ry ?? 0 : o.ry ? shut : 0, open ? o.rx ?? 0 : o.rx ? shut : 0); draw(); this.pop(); } return this.pop();
  }
  solid = new Buf(); cut = new Buf();
  /** 3x4 row-major current matrix */
  private m: number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  private stack: number[][] = [];
  layer = 0; r = 1; g = 1; b = 1; em = 0; gloss = 0; grime = 0; useCut = false; uvs = 1;
  /** light index (static rooms, 1-based) or bone index (characters) */
  bone = 0;

  paint(layer: number, hex: number, o: PaintOpts = {}): this {
    this.layer = layer; this.r = ((hex >> 16) & 255) / 255; this.g = ((hex >> 8) & 255) / 255; this.b = (hex & 255) / 255;
    this.gloss = o.gloss ?? 0.15; this.em = o.em ?? 0; this.grime = o.grime ?? 0.35; this.useCut = o.cut ?? false; this.uvs = o.uv ?? 1;
    if (layer < MAT0 && !this.em && !this.useCut) { const m = STUFF_OF[layer]; if (m !== undefined) this.layer = m; } // real surfaces for everything that is not a picture, a lamp or a cut-out
    if (this.layer >= MAT0) this.gloss = Math.min(this.gloss, 1) * 0.45;
    return this;
  }
  /** A room finish: blends its states of repair and takes damp. */
  finish(id: number, hex: number, grime = 0.7): this { this.paint(id, hex, { grime }); this.gloss = 1; return this; }
  /** T * Ry * Rx * Rz * S */
  push(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1): this {
    this.stack.push(this.m);
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
    const l = [
      (cy * cz + sy * sx * sz) * s, (-cy * sz + sy * sx * cz) * s, sy * cx * s, x,
      cx * sz * s, cx * cz * s, -sx * s, y,
      (-sy * cz + cy * sx * sz) * s, (sy * sz + cy * sx * cz) * s, cy * cx * s, z,
    ];
    const a = this.m, o = new Array<number>(12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++)
      o[r * 4 + c] = a[r * 4]! * l[c]! + a[r * 4 + 1]! * l[4 + c]! + a[r * 4 + 2]! * l[8 + c]! + (c === 3 ? a[r * 4 + 3]! : 0);
    this.m = o;
    return this;
  }
  /** Non-uniform scale applied on top of the current matrix; pair with pop(). */
  scale(x: number, y: number, z: number): this {
    this.stack.push(this.m);
    const a = this.m;
    this.m = [a[0]! * x, a[1]! * y, a[2]! * z, a[3]!, a[4]! * x, a[5]! * y, a[6]! * z, a[7]!, a[8]! * x, a[9]! * y, a[10]! * z, a[11]!];
    return this;
  }
  /** The current transform, for placing a separate model here. */
  matrix(): THREE.Matrix4 { const m = this.m; return new THREE.Matrix4().set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!, m[9]!, m[10]!, m[11]!, 0, 0, 0, 1); }
  /** Scale what follows in height only. Call right after push. */
  stretch(k: number): this { this.m = this.m.map((v, i) => (i % 4 === 1 ? v * k : v)); return this; }
  pop(): this { this.m = this.stack.pop() ?? this.m; return this; }

  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, shade = 1): number {
    const b = this.useCut ? this.cut : this.solid, m = this.m, s = 255 * shade; b.grow(); const i = b.n++, p = i * 3, q = i * 4;
    b.pos[p] = m[0]! * x + m[1]! * y + m[2]! * z + m[3]!; b.pos[p + 1] = m[4]! * x + m[5]! * y + m[6]! * z + m[7]!; b.pos[p + 2] = m[8]! * x + m[9]! * y + m[10]! * z + m[11]!;
    const a = m[0]! * nx + m[1]! * ny + m[2]! * nz, c = m[4]! * nx + m[5]! * ny + m[6]! * nz, d = m[8]! * nx + m[9]! * ny + m[10]! * nz, l = Math.sqrt(a * a + c * c + d * d) || 1;
    b.nor[p] = a / l; b.nor[p + 1] = c / l; b.nor[p + 2] = d / l; b.uv[i * 2] = u; b.uv[i * 2 + 1] = w;
    b.col[q] = Math.min(255, this.r * s); b.col[q + 1] = Math.min(255, this.g * s); b.col[q + 2] = Math.min(255, this.b * s); b.col[q + 3] = Math.min(255, this.em * 255);
    b.mat[q] = this.layer; b.mat[q + 1] = this.bone; b.mat[q + 2] = Math.min(255, this.gloss * 255); b.mat[q + 3] = Math.min(255, this.grime * 255);
    return i;
  }
  /** Adds a triangle wound to agree with its vertex normals. */
  tri(a: number, b: number, c: number) {
    const B = this.useCut ? this.cut : this.solid, p = B.pos, n = B.nor, A = a * 3, J = b * 3, K = c * 3, ax = p[A]!, ay = p[A + 1]!, az = p[A + 2]!;
    const ux = p[J]! - ax, uy = p[J + 1]! - ay, uz = p[J + 2]! - az, vx = p[K]! - ax, vy = p[K + 1]! - ay, vz = p[K + 2]! - az;
    const d = (uy * vz - uz * vy) * (n[A]! + n[J]! + n[K]!) + (uz * vx - ux * vz) * (n[A + 1]! + n[J + 1]! + n[K + 1]!) + (ux * vy - uy * vx) * (n[A + 2]! + n[J + 2]! + n[K + 2]!);
    if (d >= 0) B.index(a, b, c); else B.index(a, c, b);
  }
  quadIdx(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  private k() { return this.uvs / (TILE[this.layer] ?? 1); }

  /** Box standing on y, centred on x/z, with rounded-shaded chamfered edges. UVs are in metres. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c = 0.012): this {
    const hx = w / 2, hy = h / 2, hz = d / 2, k = this.k();
    c = Math.min(c, hx * 0.45, hy * 0.45, hz * 0.45);
    const cy = y + hy, id: number[] = [];
    const ou = this.uvs === 1 ? (x * 0.37 + z * 0.71) : 0;
    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
      const X = sx * (hx - c), Y = sy * (hy - c), Z = sz * (hz - c);
      id.push(this.v(x + sx * hx, cy + Y, z + Z, sx, 0, 0, (Z * -sx + ou) * k, (Y + hy) * k));
      id.push(this.v(x + X, cy + sy * hy, z + Z, 0, sy, 0, (X + ou) * k, -Z * k));
      id.push(this.v(x + X, cy + Y, z + sz * hz, 0, 0, sz, (X * sz + ou) * k, (Y + hy) * k));
    }
    const V = (i: number, a: number) => id[i * 3 + a]!;
    for (const s of [0, 1]) {
      this.quadIdx(V(s, 0), V(s + 2, 0), V(s + 6, 0), V(s + 4, 0));
      this.quadIdx(V(s * 2, 1), V(s * 2 + 1, 1), V(s * 2 + 5, 1), V(s * 2 + 4, 1));
      this.quadIdx(V(s * 4, 2), V(s * 4 + 1, 2), V(s * 4 + 3, 2), V(s * 4 + 2, 2));
    }
    if (c > 0) {
      for (const a of [0, 1]) for (const b of [0, 1]) {
        const p = a * 2 + b * 4, q = a + b * 4, r = a + b * 2;
        this.quadIdx(V(p, 1), V(p + 1, 1), V(p + 1, 2), V(p, 2));
        this.quadIdx(V(q, 0), V(q + 2, 0), V(q + 2, 2), V(q, 2));
        this.quadIdx(V(r, 0), V(r + 4, 0), V(r + 4, 1), V(r, 1));
      }
      for (let i = 0; i < 8; i++) this.tri(V(i, 0), V(i, 1), V(i, 2));
    }
    return this;
  }
  /** Box centred on all axes (for rotated parts). */
  cbox(w: number, h: number, d: number, c = 0.012) { return this.box(0, -h / 2, 0, w, h, d, c); }

  /** Vertical (tapered) cylinder from y up. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 12, caps = true): this {
    const k = this.k(), ny = (r0 - r1) / (h || 1), r = Math.max(r0, r1);
    let pa = -1, pb = -1;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = (i / seg) * r * 6.283 * k;
      const q = this.v(x + c * r0, y, z + s * r0, c, ny, s, u, 0), t = this.v(x + c * r1, y + h, z + s * r1, c, ny, s, u, h * k);
      if (i) this.quadIdx(pa, q, t, pb);
      pa = q; pb = t;
    }
    if (caps) { if (r1 > 0.001) this.disc(x, y + h, z, r1, 1, seg); if (r0 > 0.001) this.disc(x, y, z, r0, -1, seg); }
    return this;
  }
  disc(x: number, y: number, z: number, r: number, up: 1 | -1 = 1, seg = 12): this {
    const k = this.k(), c0 = this.v(x, y, z, 0, up, 0, 0.5, 0.5);
    let p = -1;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2, q = this.v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, up, 0, 0.5 + Math.cos(a) * r * k, 0.5 + Math.sin(a) * r * k);
      if (i) this.tri(c0, p, q); p = q;
    }
    return this;
  }
  /** Ellipsoid centred at x,y,z. `f` displaces radially: f(nx,ny,nz) -> radius multiplier. */
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, su = 12, sv = 8, f?: (x: number, y: number, z: number) => number): this {
    const k = this.k(), rows: number[][] = [];
    const P = (th: number, ph: number): V3 => {
      const n: V3 = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)], m = f ? f(...n) : 1;
      return [n[0] * rx * m, n[1] * ry * m, n[2] * rz * m];
    };
    for (let j = 0; j <= sv; j++) {
      const row: number[] = [], ph = (j / sv) * Math.PI;
      for (let i = 0; i <= su; i++) {
        const th = (i / su) * Math.PI * 2, p = P(th, ph);
        let n: V3 = norm([p[0] / (rx * rx), p[1] / (ry * ry), p[2] / (rz * rz)]);
        if (f && j > 0 && j < sv) {
          const e = 0.05, a = P(th + e, ph), b = P(th - e, ph), c = P(th, ph + e), d = P(th, ph - e);
          const g = norm(cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]));
          const s = Math.sign(g[0] * p[0] + g[1] * p[1] + g[2] * p[2]) || 1; n = [g[0] * s, g[1] * s, g[2] * s];
        }
        row.push(this.v(x + p[0], y + p[1], z + p[2], n[0], n[1], n[2], (i / su) * rx * 6.283 * k, (j / sv) * ry * 3.14 * k));
      }
      rows.push(row);
    }
    for (let j = 0; j < sv; j++) for (let i = 0; i < su; i++) {
      const a = rows[j]![i]!, b = rows[j]![i + 1]!, c = rows[j + 1]![i + 1]!, d = rows[j + 1]![i]!;
      if (j > 0) this.tri(a, b, c); if (j < sv - 1) this.tri(a, c, d);
    }
    return this;
  }
  /** Limb / cable: swept circle through points with per-point radius. */
  tube(pts: V3[], r: number | number[], seg = 6): this {
    const k = this.k(), rad = (i: number) => (typeof r === 'number' ? r : r[Math.min(i, r.length - 1)]!);
    let prev: number[] = [], len = 0, up: V3 = [0.13, 0.98, 0.17];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!, a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      if (Math.abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.95) up = [0.98, 0.1, 0.17];
      const s = norm(cross(t, up)), q = cross(s, t), ring: number[] = []; up = q;
      if (i) len += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
      for (let j = 0; j <= seg; j++) {
        const an = (j / seg) * Math.PI * 2, c = Math.cos(an), d = Math.sin(an), R = rad(i);
        const n: V3 = [s[0] * c + q[0] * d, s[1] * c + q[1] * d, s[2] * c + q[2] * d];
        ring.push(this.v(p[0] + n[0] * R, p[1] + n[1] * R, p[2] + n[2] * R, n[0], n[1], n[2], (j / seg) * rad(0) * 6.283 * k, len * k));
      }
      if (i) for (let j = 0; j < seg; j++) this.quadIdx(prev[j]!, prev[j + 1]!, ring[j + 1]!, ring[j]!);
      prev = ring;
    }
    return this;
  }
  /** Tapered limb with rounded ends. */
  limb(a: V3, b: V3, ra: number, rb: number, seg = 7): this {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, n: V3 = [d[0] / l, d[1] / l, d[2] / l];
    const at = (t: number): V3 => [a[0] + n[0] * t, a[1] + n[1] * t, a[2] + n[2] * t];
    return this.tube([at(-ra * 0.9), at(-ra * 0.55), at(0), at(l * 0.35), at(l), at(l + rb * 0.55), at(l + rb * 0.9)],
      [ra * 0.15, ra * 0.8, ra, ra * 0.72 + rb * 0.4, rb, rb * 0.8, rb * 0.15], seg);
  }
  /** Free quad; corners counter-clockwise from bottom-left as seen from the front. uv rect defaults to the whole layer. */
  quad(a: V3, b: V3, c: V3, d: V3, uv: [number, number, number, number] = [0, 0, 1, 1], two = false): this {
    const n = norm(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]));
    const put = (s: number) => {
      const N: V3 = [n[0] * s, n[1] * s, n[2] * s];
      this.quadIdx(this.v(...a, ...N, uv[0], uv[1]), this.v(...b, ...N, uv[2], uv[1]), this.v(...c, ...N, uv[2], uv[3]), this.v(...d, ...N, uv[0], uv[3]));
    };
    put(1); if (two) put(-1);
    return this;
  }
  /** Upright card centred on x, standing on y, facing +Z. */
  card(x: number, y: number, z: number, w: number, h: number, uv?: [number, number, number, number], two = false) {
    return this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], uv, two);
  }
  /** Flat card on the floor facing up. */
  flat(x: number, y: number, z: number, w: number, d: number, uv?: [number, number, number, number]) {
    return this.quad([x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2], uv);
  }
  /** Solid of revolution: profile [radius, y][]. */
  lathe(x: number, y: number, z: number, prof: [number, number][], seg = 12): this {
    const k = this.k(), n = prof.length - 1, N = prof.slice(1).map((b, i) => { const a = prof[i]!, l = Math.hypot(b[1] - a[1], b[0] - a[0]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] as const; });
    const mixN = (i: number, j: number) => { const a = N[i]!, b = N[j]; return b && a[0] * b[0] + a[1] * b[1] > 0.45 ? [a[0] + b[0], a[1] + b[1]] as const : a; }; // smooth across shallow bends, crisp across sharp ones
    for (let i = 0; i < n; i++) {
      const flat = Math.abs(prof[i + 1]![1] - prof[i]![1]) < 0.2 * Math.abs(prof[i + 1]![0] - prof[i]![0]); // lids and bases lie flat on their material
      const rows = [[prof[i]!, mixN(i, i - 1)], [prof[i + 1]!, mixN(i, i + 1)]] as const, id: number[][] = [];
      for (const [[r, h], m] of rows) id.push(Array.from({ length: seg + 1 }, (_, j) => { const an = (j / seg) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an); return this.v(x + c * r, y + h, z + s * r, c * m[0], m[1], s * m[0], ...(flat ? [c * r * k, s * r * k] as const : [(j / seg) * 2 * k, h * k] as const)); }));
      for (let j = 0; j < seg; j++) this.quadIdx(id[0]![j]!, id[0]![j + 1]!, id[1]![j + 1]!, id[1]![j]!);
    }
    return this;
  }
  cell(i: number, sub: [number, number, number, number] = [0, 0, 1, 1]): [number, number, number, number] {
    const cx = (i % 4) / 4, cy = 1 - (Math.floor(i / 4) + 1) / 4, e = 0.004;
    return [cx + sub[0] / 4 + e, cy + sub[1] / 4 + e, cx + sub[2] / 4 - e, cy + sub[3] / 4 - e];
  }
}
export { T };
