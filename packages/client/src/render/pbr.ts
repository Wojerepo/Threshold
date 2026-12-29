/**
 * Scanned surface library. All tiling materials live in two layered textures (colour+occlusion, normal+roughness+metal) so one draw can mix any
 * of them. Slots are filled on demand and recycled; until a set has arrived its role falls back to a procedural layer.
 */
import * as THREE from 'three';
import { FINISHES, hashString } from '@threshold/shared';
import { image, manifests, enqueue, type MatEntry } from './art.ts';
import { T, TILE } from './textures.ts';

export const MAT0 = 64, MAX_MATS = 128;
/** Room finishes come in up to three states of repair (0 kept, 1 used, 2 failing) that the shader blends across a surface. */
const SHELL: [string, number, boolean, number, number][] = [ // use tag, procedural fallback, irregular, rough, metal
  ['wall.wallpaper', T.wallpaper, false, 0.85, 0], ['wall.concrete', T.concrete, true, 0.85, 0], ['wall.metal', T.corrugated, false, 0.55, 0.5], ['wall.panel', T.panel, true, 0.7, 0], ['wall.tile', T.tile, false, 0.2, 0], ['wall.rock', T.rock, true, 0.85, 0], ['wall.brick', T.brick, false, 0.9, 0], ['wall.hotel', T.damask, false, 0.8, 0], ['wall.siding', T.siding, false, 0.75, 0], ['wall.wood', T.panel, false, 0.55, 0], ['wall.plaster', T.plaster, true, 0.85, 0],
  ['floor.carpet', T.carpet, true, 0.97, 0], ['floor.concrete', T.concrete, true, 0.7, 0], ['floor.tile', T.tile, false, 0.25, 0], ['floor.wood', T.planks, false, 0.6, 0], ['floor.rock', T.rock, true, 0.9, 0], ['floor.asphalt', T.asphalt, true, 0.9, 0], ['floor.hotelcarpet', T.hotelcarpet, false, 0.95, 0], ['floor.grate', T.grate, false, 0.5, 0.7], ['floor.snow', T.snow, true, 0.8, 0],
  ['ceil.droptile', T.droptile, false, 0.95, 0], ['ceil.concrete', T.concrete, true, 0.9, 0], ['ceil.metal', T.corrugated, false, 0.55, 0.5], ['ceil.plaster', T.plaster, true, 0.9, 0], ['ceil.rock', T.rock, true, 0.9, 0], ['ceil.tile', T.tile, false, 0.2, 0],
];
/** Generic stuff that fittings and furniture are made of: [fallback layer, name patterns, irregular, tint weight, rough, metal] */
const STUFF: Record<string, [number, RegExp[], boolean, number, number, number]> = {
  metal: [T.paintmetal, [/^metal_painted$/, /metal_painted/, /painted.*metal/, /metal(?!.*(corrug|plate))/], true, 0.92, 0.5, 0.15], steel: [T.paintmetal, [/steel|galvan/, /metal_(bare|scratch|brush)/, /^metal_painted$/], true, 0.85, 0.4, 0.8], rust: [T.rust, [/^rust/, /metal_painted_rust/, /rust/], true, 0.35, 0.85, 0.3],
  wood: [T.wood, [/^wood_(plain|furn|veneer|painted)/, /wood(?!.*(floor|coffer))/, /floor_wood|wood/], false, 0.5, 0.5, 0], timber: [T.planks, [/timber|plank|plywood|board(?!.*concrete)/, /wood_floor|wood/], false, 0.45, 0.85, 0], fabric: [T.fabric, [/fabric|canvas|cloth|tarp|linen/, /carpet$/], true, 0.95, 0.95, 0], plastic: [T.flat, [/plastic|vinyl/, /plaster_painted$/], true, 0.97, 0.45, 0],
  cardboard: [T.cardboard, [/cardboard/], false, 0.6, 0.9, 0], concrete: [T.concrete, [/^concrete_wall$/, /concrete/], true, 0.4, 0.85, 0], dirt: [T.fur, [/dirt|soil|mud|gravel/], true, 0.4, 0.95, 0], trim: [T.wood, [/^wood_(painted|trim)/, /plaster_painted$/, /wood/], true, 0.8, 0.45, 0], rubber: [T.flat, [/rubber/, /asphalt/], true, 0.97, 0.8, 0],
};
interface Role { key: string; fb: number; tag?: string; wear: number; want?: RegExp[]; free: boolean; tint: number; rough: number; metal: number }
const ROLES: Role[] = [...SHELL.flatMap(([tag, fb, free, rough, metal]) => [0, 1, 2].map((wear): Role => ({ key: `${tag}.${wear}`, tag, fb, wear, free, tint: 0.22, rough, metal }))), ...Object.entries(STUFF).map(([key, [fb, want, free, tint, rough, metal]]): Role => ({ key, fb, wear: 0, want, free, tint, rough, metal })), ...FINISHES.map((f): Role => ({ key: f.id, fb: f.surface === 'floor' ? T.planks : T.plaster, wear: 0, want: [new RegExp(`^${f.mat}$`)], free: false, tint: f.tint === 0xffffff ? 0 : 0.9, rough: 0.7, metal: 0 }))];
const INDEX = new Map(ROLES.map((r, i) => [r.key, i]));
export const mid = (key: string) => { const i = INDEX.get(key); if (i === undefined) throw new Error(`material role ${key}`); return MAT0 + i; };
/** Procedural layers that have a scanned counterpart when used on fittings and furniture. */
export const STUFF_OF: Record<number, number> = { [T.paintmetal]: mid('metal'), [T.rust]: mid('rust'), [T.wood]: mid('wood'), [T.planks]: mid('timber'), [T.fabric]: mid('fabric'), [T.flat]: mid('plastic'), [T.cardboard]: mid('cardboard'), [T.concrete]: mid('concrete'), [T.plaster]: mid('ceil.plaster.0'), [T.tile]: mid('wall.tile.0'), [T.rock]: mid('wall.rock.0'), [T.snow]: mid('floor.snow.0'), [T.siding]: mid('wall.siding.0'), [T.corrugated]: mid('wall.metal.0'), [T.carpet]: mid('floor.carpet.0'), [T.grate]: mid('floor.grate.0') };

interface Slot { name: string; at: number; ready: boolean }
export class PbrLibrary {
  /** Two texels per role: [slot or -1-layer, metres, irregular, tint weight], [average brightness, roughness and metalness of the stand-in, available]. */
  private data = new Float32Array(MAX_MATS * 8); tab = new THREE.DataTexture(this.data, MAX_MATS, 2, THREE.RGBAFormat, THREE.FloatType);
  a: THREE.DataArrayTexture; b: THREE.DataArrayTexture;
  size = 0; private slots: Slot[] = []; private roleName = new Map<number, string>(); private want = new Set<string>(); private fbo: [WebGLFramebuffer, WebGLFramebuffer] | null = null; private tex: WebGLTexture[] = []; private levels = 1; private floor = ''; private pack: THREE.ShaderMaterial; private sc = new THREE.Scene(); private cam = new THREE.Camera(); private rt: THREE.WebGLRenderTarget | null = null; private pending: { name: string; imgs: (ImageBitmap | null)[] }[] = [];
  constructor(private gl: THREE.WebGLRenderer) {
    this.a = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); this.b = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
    ROLES.forEach((_, i) => this.fallback(i));
    this.pack = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { c: { value: null }, n: { value: null }, o: { value: null }, k: { value: 0 }, h: { value: new THREE.Vector3(1, 1, 1) } }, vertexShader: 'out vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'precision highp float; in vec2 v; out vec4 q; uniform sampler2D c,n,o; uniform float k; uniform vec3 h; vec3 lin(vec3 s){ return mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)); } void main(){ vec3 r=h.z>.5?texture(o,v).rgb:vec3(1.,.8,0.); if(k<.5) q=vec4(sqrt(lin(texture(c,v).rgb)),r.r); else { vec3 m=h.y>.5?texture(n,v).rgb:vec3(.5,.5,1.); q=vec4(m.xy,r.g,r.b); } }' });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const t = new THREE.Mesh(g, this.pack); t.frustumCulled = false; this.sc.add(t);
  }
  /** (Re)allocate for a quality level. */
  configure(size: number, layers: number, aniso: number) {
    if (this.size === size && this.slots.length === layers) return; const gl = this.gl.getContext() as WebGL2RenderingContext; for (const t of this.tex) gl.deleteTexture(t); this.size = size; this.levels = Math.log2(size) + 1; this.slots = Array.from({ length: layers }, () => ({ name: '', at: 0, ready: false }));
    const ext = gl.getExtension('EXT_texture_filter_anisotropic'); this.tex = [0, 1].map(() => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, this.levels, gl.RGBA8, size, size, layers); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT); if (ext) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, aniso); return t; });
    // hand the raw textures to three: version stays 0, so it only ever binds them
    this.a = new THREE.DataArrayTexture(null, size, size, layers); this.b = new THREE.DataArrayTexture(null, size, size, layers); [this.a, this.b].forEach((t, i) => { const p = this.gl.properties.get(t) as Record<string, unknown>; p.__webglTexture = this.tex[i]; p.__webglInit = true; });
    this.fbo ??= [gl.createFramebuffer()!, gl.createFramebuffer()!]; this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false }); this.gl.resetState(); this.want.clear(); for (const i of this.roleName.keys()) this.fallback(i); this.roleName.clear();
  }
  bytes() { return this.slots.length * this.size * this.size * 8 * 1.34; }
  private set(i: number, a: number[], b: number[]) { this.data.set(a, i * 4); this.data.set(b, (MAX_MATS + i) * 4); this.tab.needsUpdate = true; }
  private fallback(i: number) { const r = ROLES[i]!; this.set(i, [-1 - r.fb, TILE[r.fb] ?? 1, 0, 1], [0.8, r.rough, r.metal, r.wear ? 0 : 1]); }
  resolve(i: number): string | null {
    const m = manifests.materials as Record<string, MatEntry & { use?: string[]; wear?: number }> | null; if (!m) return null; const r = ROLES[i]!, keys = Object.keys(m).filter(k => m[k]!.col);
    if (r.tag) { const h = keys.filter(k => m[k]!.use?.includes(r.tag!) && (m[k]!.wear ?? 0) === r.wear); if (!h.length && !r.wear) h.push(...keys.filter(k => m[k]!.use?.includes(r.tag!))); return h.length ? h[hashString(this.floor + (h.length > 1 ? r.tag : '')) % h.length]! : null; }
    for (const w of r.want!) { const h = keys.filter(k => w.test(k)); if (h.length) return h.sort((a, b) => a.length - b.length)[0]!; } return null;
  }
  /** Which floor's flavour of each role should be resident. Called every frame; cheap when nothing changed. */
  setFloor(id: string) { if (id === this.floor) return; this.floor = id; for (const [i, n] of [...this.roleName]) { const w = this.resolve(i); if (w !== n) { this.roleName.delete(i); this.fallback(i); } } }
  /** Ask for the scan behind a vertex material id. */
  use(layer: number, prio = 1) {
    const i = layer - MAT0; if (i < 0 || !manifests.materials) return; let name = this.roleName.get(i); if (!name) { name = this.resolve(i) ?? undefined; if (!name) return; this.roleName.set(i, name); }
    const s = this.slots.findIndex(q => q.name === name); if (s >= 0) { this.slots[s]!.at = performance.now(); if (this.slots[s]!.ready && this.data[i * 4] !== s) this.assign(i, s, name); return; }
    if (this.want.has(name)) return; this.want.add(name); const e = manifests.materials[name]!, n = name;
    enqueue(async () => { const imgs = await Promise.all([image(`materials/${e.col}`), image(`materials/${e.nrm}`), image(`materials/${e.orm}`)]); if (imgs[0]) this.pending.push({ name: n, imgs }); }, prio);
  }
  private assign(i: number, s: number, name: string) { const e = manifests.materials![name]! as MatEntry & { avg?: string }, r = ROLES[i]!, c = parseInt((e.avg ?? '#808080').slice(1), 16), l = (v: number) => (v / 255) ** 2, avg = l((c >> 16) & 255) * 0.3 + l((c >> 8) & 255) * 0.59 + l(c & 255) * 0.11; this.set(i, [s, e.metres || 2, r.free ? 1 : 0, r.want ? r.tint : e.tint ? 0.75 : r.tint], [Math.max(avg, 0.02), r.rough * 0.9, 0, 1]); }
  /** Upload at most one finished set per frame. Returns true when it touched GL state. */
  tick(): boolean {
    const j = this.pending.shift(); if (!j || !this.rt || !this.fbo) return false; let s = this.slots.findIndex(q => !q.name); if (s < 0) { let o = Infinity; this.slots.forEach((q, i) => { if (q.at < o) { o = q.at; s = i; } }); const old = this.slots[s]!.name; this.want.delete(old); for (const [i, n] of [...this.roleName]) if (n === old) { this.roleName.delete(i); this.fallback(i); } }
    const gl = this.gl.getContext() as WebGL2RenderingContext, tx = j.imgs.map(m => { if (!m) return null; const t = new THREE.Texture(m as unknown as HTMLImageElement); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }), u = this.pack.uniforms; u.c!.value = tx[0]; u.n!.value = tx[1]; u.o!.value = tx[2]; (u.h!.value as THREE.Vector3).set(1, tx[1] ? 1 : 0, tx[2] ? 1 : 0);
    for (let k = 0; k < 2; k++) {
      this.gl.resetState(); /* the raw blits below move the framebuffer behind three's back; without this the second pass lands nowhere and colour ends up as relief */ u.k!.value = k; this.gl.setRenderTarget(this.rt); this.gl.render(this.sc, this.cam); const src = (this.gl.properties.get(this.rt) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer, [rf, df] = this.fbo; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, df); gl.disable(gl.SCISSOR_TEST);
      for (let l = 0, z = this.size; l < this.levels; l++, z >>= 1) { gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex[k]!, l, s); const from = l ? z * 2 : z; gl.blitFramebuffer(0, 0, from, from, 0, 0, z, z, gl.COLOR_BUFFER_BIT, l ? gl.LINEAR : gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex[k]!, l, s); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.gl.resetState(); this.gl.setRenderTarget(null); for (const t of tx) t?.dispose(); for (const m of j.imgs) m?.close();
    this.slots[s] = { name: j.name, at: performance.now(), ready: true }; for (const [i, n] of this.roleName) if (n === j.name) this.assign(i, s, n); return true;
  }
  has(key: string) { const i = INDEX.get(key)!; return this.data[(MAX_MATS + i) * 4 + 3]! > 0; }
  busy() { return this.pending.length > 0; }
}
