/**
 * Loader for everything under ./art/. Nothing here blocks a frame: callers ask for an asset, get null while it is on its way,
 * and are told through `onArt` when something new can be drawn. A missing file simply leaves the procedural stand-in up.
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export interface MatEntry { metres: number; col: string; nrm: string; orm: string; tint?: boolean }
export interface WearEntry { file: string; slot: string; hides?: string[]; /** boots worn outside the trousers */ over?: boolean }
export interface ClipInfo { loop?: boolean; speed?: number }
export interface CharManifest { wear: Record<string, WearEntry>; regions?: string[]; clips?: Record<string, ClipInfo> }
export interface DecalEntry { col: string; nrm?: string; orm?: string; metres?: number; w?: number; h?: number; where?: string; surface?: string; tags?: string[] }
type Listeners = Set<(kind: string) => void>;

const BASE = './art/';
export const manifests: {
  materials: Record<string, MatEntry> | null; decals: Record<string, DecalEntry> | null; props: Record<string, string[]> | null; items: Record<string, string> | null;
  characters: CharManifest | null; creatures: Record<string, unknown> | null; hdri: string[] | null; ready: boolean;
} = { materials: null, decals: null, props: null, items: null, characters: null, creatures: null, hdri: null, ready: false };
const listeners: Listeners = new Set();
export const onArt = (f: (kind: string) => void) => { listeners.add(f); return () => listeners.delete(f); };
const tell = (k: string) => { for (const f of listeners) f(k); };
const abs = (p: string) => BASE + p.replace(/^\.?\//, '');

async function json<T>(p: string): Promise<T | null> { try { const r = await fetch(abs(p)); if (!r.ok || !/json|text|octet/.test(r.headers.get('content-type') ?? 'json')) return null; const t = await r.text(); return t.trim().startsWith('<') ? null : (JSON.parse(t) as T); } catch { return null; } }
let started: Promise<void> | null = null;
export function loadManifests(): Promise<void> {
  return (started ??= (async () => {
    const [m, d, p, i, c, cr, h] = await Promise.all([json<Record<string, MatEntry>>('materials/materials.json'), json<Record<string, DecalEntry>>('materials/decals/decals.json'), json<Record<string, string[]>>('props/props.json'), json<Record<string, string | string[] | { file: string }>>('items/items.json'), json<CharManifest>('characters/characters.json'), json<Record<string, unknown>>('creatures/creatures.json'), json<string[] | Record<string, unknown>>('hdri/hdri.json')]);
    manifests.materials = m; manifests.decals = d; manifests.props = p; manifests.characters = c; manifests.creatures = cr;
    manifests.items = i && Object.fromEntries(Object.entries(i).map(([k, v]) => [k, typeof v === 'string' ? v : Array.isArray(v) ? v[0]! : v.file]));
    manifests.hdri = h ? (Array.isArray(h) ? h : Object.keys(h)) : null; manifests.ready = true; tell('manifests');
  })());
}

// ---------------------------------------------------------------- work queue: few parallel requests, most recently wanted first
interface Job { run: () => Promise<void>; prio: number; key?: string }
const queue: Job[] = []; let active = 0;
const pump = () => { while (active < 5 && queue.length) { queue.sort((a, b) => b.prio - a.prio); const j = queue.shift()!; active++; void j.run().catch(() => undefined).finally(() => { active--; pump(); }); } };
export const enqueue = (run: () => Promise<void>, prio = 0, key?: string) => { queue.push({ run, prio, key }); queueMicrotask(pump); };
export const loading = () => queue.length + active;

// ---------------------------------------------------------------- images
export async function image(path: string, size?: number): Promise<ImageBitmap | null> {
  try {
    const r = await fetch(abs(path)); if (!r.ok) return null; const b = await r.blob();
    return await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'medium' as const } : {}) });
  } catch { return null; }
}

// ---------------------------------------------------------------- decals
const decals = new Map<string, THREE.MeshStandardMaterial | null>();
/** Material for a wall/floor mark once its picture has arrived. */
export function decal(name: string): THREE.MeshStandardMaterial | null {
  const c = decals.get(name); if (c !== undefined) return c; decals.set(name, null); const e = manifests.decals?.[name]; if (!e) return null;
  enqueue(async () => { const dir = 'materials/', im = await image(dir + e.col, 512); if (!im) return; const t = new THREE.Texture(im as unknown as HTMLImageElement); t.flipY = false; t.needsUpdate = true; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0, transparent: true }); decals.set(name, m); }, 0); return null;
}

// ---------------------------------------------------------------- glb
export interface Part { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; matrix: THREE.Matrix4; name: string }
export interface Glb { gltf: GLTF; parts: Part[]; box: THREE.Box3; tris: number }
/** Largest texture edge to keep, by quality. */
export const art = { cap: 1024 };
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
// Pictures inside a model are decoded straight from its bytes. The stock path goes through fetch(blob:), which strict page policies refuse.
interface ParserLike { json: { images?: { bufferView?: number; mimeType?: string; name?: string }[] }; sourceCache: Record<number, Promise<THREE.Texture>>; loadImageSource: (i: number, l: unknown) => Promise<THREE.Texture | null>; getDependency: (k: string, i: number) => Promise<ArrayBuffer> }
loader.register(parser => {
  const p = parser as unknown as ParserLike, stock = p.loadImageSource.bind(p), seen = new Map<number, Promise<THREE.Texture>>();
  p.loadImageSource = (i, l) => {
    const def = p.json.images?.[i]; if (def?.bufferView === undefined || typeof createImageBitmap === 'undefined') return stock(i, l);
    const had = seen.get(i); if (had) return had.then(t => t.clone());
    const t = p.getDependency('bufferView', def.bufferView).then(async b => { const x = new THREE.Texture((await createImageBitmap(new Blob([b], { type: def.mimeType ?? 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })) as unknown as HTMLImageElement); x.userData.mimeType = def.mimeType; x.needsUpdate = true; return x; });
    seen.set(i, t); return t;
  };
  return { name: 'threshold_direct_images' };
});
const glbs = new Map<string, { v: Glb | null; state: 0 | 1 | 2; at: number }>(); // 0 loading 1 ready 2 failed
/** Synchronous peek; starts the download the first time it is asked for. */
export function glb(path: string, prio = 0): Glb | null {
  const c = glbs.get(path); if (c) { c.at = performance.now(); if (prio && !c.v && !c.state) { const j = queue.find(q => q.key === path); if (j && j.prio < prio) j.prio = prio; } return c.v; }
  const e = { v: null as Glb | null, state: 0 as 0 | 1 | 2, at: performance.now() }; glbs.set(path, e);
  enqueue(async () => {
    try {
      const gltf = await loader.loadAsync(abs(path)).catch(async e => { if (/404/.test(String(e))) throw e; await new Promise(r => setTimeout(r, 1200)); return loader.loadAsync(abs(path)); }); gltf.scene.traverse(o => { if ((o as THREE.Bone).isBone) o.name = o.name.replace(/_\d+$/, ''); }); /* mesh and joint may share a name; the loader renumbers one of them */ await shrink(gltf.scene); gltf.scene.updateMatrixWorld(true); const parts: Part[] = []; let tris = 0; const box = new THREE.Box3();
      gltf.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return; const mat = (Array.isArray(m.material) ? m.material[0]! : m.material) as THREE.MeshStandardMaterial; parts.push({ geo: m.geometry, mat, matrix: m.matrixWorld.clone(), name: m.name }); tris += (m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3; });
      box.setFromObject(gltf.scene); e.v = { gltf, parts, box, tris }; e.state = 1; tell(path);
    } catch (err) { e.state = 2; if (!/404|Failed to fetch|Unexpected token/.test(String(err))) console.warn('art:', path, err); }
  }, prio, path);
  return null;
}
async function shrink(root: THREE.Object3D) {
  const ts = new Set<THREE.Texture>(); root.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && !Array.isArray(m)) for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap, m.emissiveMap]) if (t) ts.add(t); });
  const done = new Map<unknown, ImageBitmap>(); for (const t of ts) { const im = t.image as ImageBitmap; if (!im?.width || im.width <= art.cap) continue; let b = done.get(im); if (!b) { b = await createImageBitmap(im, { resizeWidth: art.cap, resizeHeight: Math.max(1, Math.round((im.height * art.cap) / im.width)), resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); done.set(im, b); } t.image = b; }
}
export const glbFailed = (path: string) => glbs.get(path)?.state === 2;
/** Free the GPU side of models nobody has asked for in a while. */
export function trimGlbs(maxAgeMs: number, keep: (path: string) => boolean) {
  const now = performance.now(); let n = 0;
  for (const [k, e] of glbs) if (e.state === 1 && now - e.at > maxAgeMs && !keep(k)) { for (const p of e.v!.parts) { p.geo.dispose(); for (const t of [p.mat.map, p.mat.normalMap, p.mat.roughnessMap, p.mat.aoMap, p.mat.emissiveMap]) t?.dispose(); p.mat.dispose(); } glbs.delete(k); n++; }
  return n;
}
export const stats = () => { let g = 0, t = 0; for (const e of glbs.values()) if (e.v) { g++; t += e.v.tris; } return { glbs: g, tris: t, queue: loading() }; };
