/**
 * Scanned surface library. All tiling materials live in two layered textures (colour+occlusion, normal+roughness+metal) so one draw can mix any
 * of them. Slots are filled on demand and recycled; until a set has arrived its role falls back to a procedural layer.
 */
import * as THREE from 'three';
import { image, manifests, enqueue } from './art.ts';
import { T, TILE } from './textures.ts';

export const MAT0 = 64, MAX_MATS = 64;
/** Surface roles used by the room builder. [fallback layer, scan names in order of preference, irregular surface?, tint weight, roughness of the fallback, metalness of the fallback] */
interface Role { fb: number; want: RegExp[]; free: boolean; tint: number; rough: number; metal: number }
const R = (fb: number, want: RegExp[], free: boolean, tint = 0.35, rough = 0.85, metal = 0): Role => ({ fb, want, free, tint, rough, metal });
export const ROLES = {
  wallpaper: R(T.wallpaper, [/^wallpaper_(yellow|office|l0|level0)/, /wallpaper(?!.*(hotel|damask|floral))/], false, 0.3), wallpaper_worn: R(T.plaster, [/wallpaper.*(peel|worn|torn|damag|stain|old)/, /decrepit/, /plaster.*(damag|peel|old|worn|crack)/, /plaster/], true, 0.2),
  hotelwall: R(T.damask, [/wallpaper.*(hotel|damask|floral|red)/, /(hotel|damask).*wall/, /damask|jacquard/, /hotel_wall/], false, 0.45), panel: R(T.panel, [/(office|wall).*panel/, /panel/, /wainscot/], false, 0.55),
  concrete: R(T.concrete, [/concrete.*wall/, /wall.*concrete/, /^concrete$/, /concrete(?!.*(floor|paint|block))/, /concrete/], true, 0.25), concrete_floor: R(T.concrete, [/concrete.*floor/, /floor.*concrete/, /concrete/], true, 0.25, 0.7), concrete_dirty: R(T.concrete, [/concrete.*(dirt|damag|crack|stain|wet|worn|old|rough)/, /concrete/], true, 0.2), concrete_painted: R(T.concrete, [/concrete.*paint|paint.*(concrete|plaster|wall)/, /peel.*paint/, /concrete/], true, 0.75, 0.6),
  corrugated: R(T.corrugated, [/corrug/, /ribbed.*metal/, /sheet.*metal/], false, 0.3, 0.55, 0.6), metal: R(T.paintmetal, [/metal.*(paint|green|panel|plate|wall)/, /paint.*metal/, /steel.*(plate|paint)/, /metal|steel/], true, 0.6, 0.5, 0.3), steel: R(T.paintmetal, [/steel(?!.*paint)/, /metal.*(bare|brush|scratch|galv)/, /galvan/, /metal/], true, 0.3, 0.42, 1), rust: R(T.rust, [/rust(?!.*corrug)/, /rust/], true, 0.2, 0.85, 0.4),
  tile: R(T.tile, [/(pool|white|wall|ceramic).*tile/, /tile.*(pool|white|wall)/, /^tiles?/, /tile(?!.*(ceil|carpet))/], false, 0.35, 0.18), tile_floor: R(T.tile, [/(pool|bath).*floor/, /floor.*tile|tile.*floor/, /(pool|white|ceramic).*tile/, /tile(?!.*(ceil|carpet))/], false, 0.35, 0.22), rock: R(T.rock, [/(cave|cliff).*rock|rock.*(cave|wall|cliff)/, /rock|cave|stone(?!.*(tile|brick))/], true, 0.3), rock_floor: R(T.rock, [/(cave|rock).*(floor|ground)/, /ground|dirt|mud|gravel/, /rock/], true, 0.25),
  brick: R(T.brick, [/brick(?!.*(white|paint|floor))/, /brick/], false, 0.3), siding: R(T.siding, [/siding|clapboard|cladding/, /weather.*(board|plank)/], false, 0.6), plaster: R(T.plaster, [/plaster(?!.*(peel|damag|broken))/, /stucco|plaster|drywall/], true, 0.4), plaster_worn: R(T.plaster, [/plaster.*(peel|damag|broken|crack|worn|stain|damp|old)/, /plaster/], true, 0.3),
  carpet: R(T.carpet, [/carpet.*(office|yellow|beige|damp|dirty|l0|loop)/, /(office|dirty).*carpet/, /carpet(?!.*(hotel|pattern|red))/, /carpet/], true, 0.45, 0.97), hotelcarpet: R(T.hotelcarpet, [/carpet.*(hotel|pattern|red|ornate)/, /hotel.*carpet/], false, 0.4, 0.95), planks: R(T.planks, [/(wood|plank).*floor|floor.*(wood|plank)|parquet/, /plank/, /wood/], false, 0.25, 0.6), asphalt: R(T.asphalt, [/asphalt/, /road|tarmac/], true, 0.2, 0.9), snow: R(T.snow, [/snow/, /ice|frost/], true, 0.2, 0.8), grate: R(T.grate, [/grat(e|ing)/, /tread|diamond|checker.*(metal|plate)/, /mesh/], false, 0.3, 0.5, 0.8),
  droptile: R(T.droptile, [/(drop|ceiling|acoustic|mineral).*(tile|panel)?/, /ceiling/], false, 0.3, 0.95), wood: R(T.wood, [/wood.*(paint|trim|white)/, /paint.*wood/, /veneer|wood(?!.*(floor|plank|dark))/, /wood/], false, 0.75, 0.55), wood_dark: R(T.wood, [/(dark|walnut|mahog|varnish).*(wood|panel|veneer)?/, /wood.*(dark|old|varnish)/, /wood/], false, 0.5, 0.42), timber: R(T.planks, [/timber|rough.*(wood|plank)|raw.*wood|lumber/, /plank/, /wood/], false, 0.2, 0.85), plywood: R(T.wood, [/plywood|osb|oriented/, /plank|wood/], false, 0.2, 0.8),
  tarp: R(T.fabric, [/tarp|canvas|burlap|hessian/, /fabric|denim|cloth|linen/], true, 0.8, 0.8), fabric: R(T.fabric, [/fabric|cloth|linen|canvas|denim|cotton/], true, 0.85, 0.95), rubber: R(T.flat, [/rubber/, /leather|plastic/], true, 0.8, 0.8), dirt: R(T.asphalt, [/dirt|mud|soil|ground|debris/, /gravel|sand/], true, 0.2, 0.97),
} satisfies Record<string, Role>;
export type RoleName = keyof typeof ROLES;
const NAMES = Object.keys(ROLES) as RoleName[];
export const mid = (r: RoleName) => MAT0 + NAMES.indexOf(r);
export const isPbr = (layer: number) => layer >= MAT0;
/** Exact scan name per role when the library names something the patterns would miss, and per-floor overrides `level:role`. */
export const OVERRIDE: Record<string, string> = {};

interface Slot { name: string; at: number; ready: boolean }
export class PbrLibrary {
  /** x slot (or -1-layer), y metres, z irregular, w tint */
  table = Array.from({ length: MAX_MATS }, () => new THREE.Vector4(-1, 1, 0, 1));
  /** fallback roughness, metalness */
  a: THREE.DataArrayTexture; b: THREE.DataArrayTexture; aux = Array.from({ length: MAX_MATS }, () => new THREE.Vector4(0.85, 0, 1, 0));
  size = 0; private slots: Slot[] = []; private roleName = new Map<number, string>(); private want = new Set<string>(); private fbo: [WebGLFramebuffer, WebGLFramebuffer] | null = null; private tex: WebGLTexture[] = []; private levels = 1; private floor = ''; private pack: THREE.ShaderMaterial; private sc = new THREE.Scene(); private cam = new THREE.Camera(); private rt: THREE.WebGLRenderTarget | null = null; private pending: { name: string; imgs: (ImageBitmap | null)[] }[] = [];
  constructor(private gl: THREE.WebGLRenderer) {
    this.a = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); this.b = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
    NAMES.forEach((n, i) => { const r = ROLES[n]; this.table[i]!.set(-1 - r.fb, TILE[r.fb] ?? 1, 0, 1); this.aux[i]!.set(r.rough, r.metal, 1, 0); });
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
  private fallback(i: number) { const r = ROLES[NAMES[i]!]; this.table[i]!.set(-1 - r.fb, TILE[r.fb] ?? 1, 0, 1); this.aux[i]!.set(r.rough, r.metal, 1, 0); }
  resolve(role: RoleName): string | null {
    const m = manifests.materials; if (!m) return null; const o = OVERRIDE[`${this.floor}:${role}`] ?? OVERRIDE[role]; if (o && m[o]) return o; const keys = Object.keys(m).filter(k => m[k]!.col);
    for (const w of ROLES[role].want) { const h = keys.filter(k => w.test(k)); if (h.length) return h.sort((a, b) => a.length - b.length)[0]!; } return null;
  }
  /** Which floor's flavour of each role should be resident. Called every frame; cheap when nothing changed. */
  setFloor(id: string) { if (id === this.floor) return; this.floor = id; for (const [i, n] of [...this.roleName]) { const w = this.resolve(NAMES[i]!); if (w !== n) { this.roleName.delete(i); this.fallback(i); } } }
  /** Ask for the scan behind a vertex material id. */
  use(layer: number, prio = 1) {
    const i = layer - MAT0; if (i < 0 || !manifests.materials) return; let name = this.roleName.get(i); if (!name) { name = this.resolve(NAMES[i]!) ?? undefined; if (!name) return; this.roleName.set(i, name); }
    const s = this.slots.findIndex(q => q.name === name); if (s >= 0) { this.slots[s]!.at = performance.now(); if (this.slots[s]!.ready && this.table[i]!.x !== s) this.assign(i, s, name); return; }
    if (this.want.has(name)) return; this.want.add(name); const e = manifests.materials[name]!, n = name;
    enqueue(async () => { const imgs = await Promise.all([image(`materials/${e.col}`), image(`materials/${e.nrm}`), image(`materials/${e.orm}`)]); if (imgs[0]) this.pending.push({ name: n, imgs }); }, prio);
  }
  private assign(i: number, s: number, name: string) { const e = manifests.materials![name]!, r = ROLES[NAMES[i]!]; this.table[i]!.set(s, e.metres || 2, r.free ? 1 : 0, e.tint ? 1 : r.tint); this.aux[i]!.set(0, 0, 1, e.tint ? 1 : 0); }
  /** Upload at most one finished set per frame. Returns true when it touched GL state. */
  tick(): boolean {
    const j = this.pending.shift(); if (!j || !this.rt || !this.fbo) return false; let s = this.slots.findIndex(q => !q.name); if (s < 0) { let o = Infinity; this.slots.forEach((q, i) => { if (q.at < o) { o = q.at; s = i; } }); const old = this.slots[s]!.name; this.want.delete(old); for (const [i, n] of [...this.roleName]) if (n === old) { this.roleName.delete(i); this.fallback(i); } }
    const gl = this.gl.getContext() as WebGL2RenderingContext, tx = j.imgs.map(m => { if (!m) return null; const t = new THREE.Texture(m as unknown as HTMLImageElement); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }), u = this.pack.uniforms; u.c!.value = tx[0]; u.n!.value = tx[1]; u.o!.value = tx[2]; (u.h!.value as THREE.Vector3).set(1, tx[1] ? 1 : 0, tx[2] ? 1 : 0);
    for (let k = 0; k < 2; k++) {
      u.k!.value = k; this.gl.setRenderTarget(this.rt); this.gl.render(this.sc, this.cam); const src = (this.gl.properties.get(this.rt) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer, [rf, df] = this.fbo; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, df); gl.disable(gl.SCISSOR_TEST);
      for (let l = 0, z = this.size; l < this.levels; l++, z >>= 1) { gl.framebufferTextureLayer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex[k]!, l, s); const from = l ? z * 2 : z; gl.blitFramebuffer(0, 0, from, from, 0, 0, z, z, gl.COLOR_BUFFER_BIT, l ? gl.LINEAR : gl.NEAREST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf); gl.framebufferTextureLayer(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, this.tex[k]!, l, s); }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.gl.resetState(); this.gl.setRenderTarget(null); for (const t of tx) t?.dispose(); for (const m of j.imgs) m?.close();
    this.slots[s] = { name: j.name, at: performance.now(), ready: true }; for (const [i, n] of this.roleName) if (n === j.name) this.assign(i, s, n); return true;
  }
  loaded(role: RoleName) { return this.table[NAMES.indexOf(role)]!.x >= 0; }
  busy() { return this.pending.length > 0; }
}
