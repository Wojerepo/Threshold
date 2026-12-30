/**
 * Motion strips: a dressed person driven exactly as the game drives one, photographed at even steps and laid out side by side.
 * window.strip({ ... }) returns a contact sheet; window.skate({ ... }) says how far the feet slide while they carry weight.
 */
import * as THREE from 'three';
import { propDef, type Look } from '@threshold/shared';
import { Person, bodyFile, wearModels, type PoseIn } from '../people.ts';
import { glb, loadManifests, loading } from '../art.ts';
import { itemMesh } from '../items.ts';
import { furnitureProp } from '../room.ts';
import type { Materials } from '../materials.ts';

const canvas = document.querySelector('canvas')!, gl = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 40);
scene.background = new THREE.Color(0x6c7278); scene.add(new THREE.HemisphereLight(0xffffff, 0x554a40, 2.2)); const sun = new THREE.DirectionalLight(0xfff2dd, 2.4); scene.add(sun, sun.target); const grid = new THREE.GridHelper(40, 80, 0x333333, 0x555555); scene.add(grid);
const plain = (src: THREE.MeshStandardMaterial, o: { skin?: { uTint: { value: THREE.Color } } } = {}) => { const m = new THREE.MeshLambertMaterial({ map: src.map, color: src.color.clone() }); if (src.map) src.map.colorSpace = THREE.SRGBColorSpace; if (o.skin) m.color.multiply(o.skin.uTint.value); if (src.transparent) { m.transparent = true; m.opacity = src.opacity; } return m; };
const mats = { textured: plain, drop: () => {}, solid: new THREE.MeshLambertMaterial({ vertexColors: true }), cut: new THREE.MeshLambertMaterial({ color: 0x888888 }) } as unknown as Materials;
const wear = ['item.gear.mask_half', 'item.gear.jacket_field', 'item.gear.gloves_work', 'item.gear.boots_work'], look: Look = { body: 'a', skin: 0.4, height: 0.5 } as Look;
/** `at(t)` style options may be functions given as source text: evaluated once with (t) in scope. */
interface Opt { n?: number; dur?: number; from?: number; settle?: number; views?: number[]; cw?: number; ch?: number; y?: number; dist?: number; body?: 'a' | 'b'; wear?: string[]; item?: string | null; box?: string; v?: string; s?: string; yaw?: string; up?: string; pose?: string; hz?: number; mate?: boolean; ghost?: boolean; x?: number; z?: number }
const fn = (src: string | undefined, d: unknown) => (src === undefined ? () => d : new Function('t', `return (${src})`)) as (t: number) => any;
const base = (t: number, dt: number): PoseIn => ({ t, dt, vf: 0, vs: 0, yaw: 0, crouch: false, state: 'alive', pitch: 0, act: null, swing: -9, camera: false, id: false, light: false, hiding: false, talking: 0 });
class Actor {
  p: Person; x = 0; z = 0; private vf; private vs; private yaw; private up; private pose;
  constructor(public o: Opt) { const lk = { ...look, body: o.body ?? 'a' } as Look; this.p = new Person(glb(bodyFile(lk))!, glb('characters/anims.glb')!, mats); this.p.phase = 0; this.x = o.x ?? 0; this.z = o.z ?? 0; this.p.dress(lk, wearModels(o.wear ?? wear)); scene.add(this.p.root); this.vf = fn(o.v, 0); this.vs = fn(o.s, 0); this.yaw = fn(o.yaw, 0); this.up = fn(o.up, 0); this.pose = fn(o.pose, {}); }
  private haul(id: string) { const d = propDef(furnitureProp(id)), end = !!this.o.mate && d.w > d.d; return { w: end ? d.d : d.w, d: end ? d.w : d.d, h: d.h, turn: end, mate: !!this.o.mate, z: this.o.mate ? 0.4 : 0.35 }; }
  step(t: number, dt: number) { const o = this.o, y = this.yaw(t), f = this.vf(t), s = this.vs(t); this.x += (-Math.sin(y) * f - Math.cos(y) * s) * dt; this.z += (-Math.cos(y) * f + Math.sin(y) * s) * dt; const extra = this.pose(t), it = extra.item === undefined ? o.item ?? null : extra.item; this.p.grip(extra.using ?? it, o.ghost ? null : o.box ?? null, id => itemMesh(id, mats)); this.p.root.position.set(this.x, this.up(t), this.z); this.p.root.rotation.y = y; this.p.pose({ ...base(t, dt), vf: f, vs: s, yaw: y, item: it, haul: o.box ? this.haul(o.box) : null, up: this.up(t), ...extra }); }
}
const W = window as unknown as Record<string, unknown>;
const ready = async (o: Opt) => { await loadManifests(); for (let i = 0; i < 200; i++) { const a = Person.ready({ ...look, body: o.body ?? 'a' } as Look, wearModels(o.wear ?? wear)); for (const id of [o.item, o.box, (fn(o.pose, {})(0) as { item?: string }).item, (fn(o.pose, {})(0) as { using?: string }).using]) if (id) itemMesh(id, mats); if (a && !loading()) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('art did not load'); };
W.strip = async (o: Opt, mate?: Opt) => {
  await ready(o); if (mate) await ready(mate); const n = o.n ?? 8, dur = o.dur ?? 2, views = o.views ?? [0, 90], cw = o.cw ?? 150, ch = o.ch ?? 250, hz = o.hz ?? 60, dt = 1 / hz, from = o.from ?? 0; gl.setPixelRatio(1); gl.setSize(cw * n, ch * views.length); gl.setScissorTest(true); const a = new Actor(o), b = mate ? new Actor(mate) : null;
  let t = from - (o.settle ?? 1.2), k = 0; const T0 = 100; a.p.root.updateMatrixWorld(); for (; k < n; t += dt) { a.step(T0 + t, dt); b?.step(T0 + t, dt); while (k < n && t + dt / 2 >= from + (dur * k) / (o.n === 1 ? 1 : n)) { views.forEach((v, i) => { const r = (v * Math.PI) / 180, d = o.dist ?? 5, y = o.y ?? 0.95, cx = a.x, cz = a.z; cam.aspect = cw / ch; cam.updateProjectionMatrix(); cam.position.set(cx - Math.sin(r) * d, y + 0.35, cz - Math.cos(r) * d); cam.lookAt(cx, y, cz); sun.position.set(cx - 2 - Math.sin(r) * 3, 4, cz - Math.cos(r) * 3); sun.target.position.set(cx, 1, cz); const X = k * cw, Y = (views.length - 1 - i) * ch; gl.setViewport(X, Y, cw - 1, ch - 1); gl.setScissor(X, Y, cw - 1, ch - 1); gl.render(scene, cam); }); k++; } }
  const url = canvas.toDataURL('image/jpeg', 0.88); a.p.dispose(); b?.p.dispose(); return url;
};
/** Metres each planted foot slides per second, on average, and at worst. A foot counts as planted when its sole is near its lowest. */
W.skate = async (o: Opt) => {
  await ready(o); const a = new Actor(o), dt = 1 / 60, v = new THREE.Vector3(), rows: { y: number; x: number; z: number }[][] = [[], []]; for (let t = -1.5; t < (o.dur ?? 3); t += dt) { a.step(100 + t, dt); if (t < 0) continue; a.p.root.updateMatrixWorld(true); ['foot_l', 'foot_r'].forEach((f, i) => { a.p.bone(f)!.getWorldPosition(v); rows[i]!.push({ x: v.x, y: v.y, z: v.z }); }); }
  const out = rows.map(r => { const lo = Math.min(...r.map(q => q.y)), hi = Math.max(...r.map(q => q.y)), lim = lo + Math.min(0.03, (hi - lo) * 0.25), s: number[] = []; for (let i = 1; i < r.length; i++) if (r[i]!.y < lim && r[i - 1]!.y < lim) s.push(Math.hypot(r[i]!.x - r[i - 1]!.x, r[i]!.z - r[i - 1]!.z) / dt); s.sort((p, q) => p - q); return { lo: +lo.toFixed(3), hi: +hi.toFixed(3), planted: +(s.length / r.length).toFixed(2), mean: +(s.reduce((p, q) => p + q, 0) / Math.max(1, s.length)).toFixed(2), p90: +(s[Math.floor(s.length * 0.9)] ?? 0).toFixed(2) }; }); a.p.dispose(); return out;
};
/** Where a bone goes over time, for finding out what a clip does. */
W.trace = async (o: Opt, bones: string[]) => { await ready(o); const a = new Actor(o), dt = 1 / 60, v = new THREE.Vector3(), out: string[] = []; for (let t = -1.5, i = 0; t < (o.dur ?? 1); t += dt, i++) { a.step(100 + t, dt); if (t < 0 || i % 6) continue; a.p.root.updateMatrixWorld(true); out.push(bones.map(b => { a.p.bone(b)!.getWorldPosition(v).sub(a.p.root.position); return `${b} ${v.x.toFixed(3)} ${v.y.toFixed(3)} ${v.z.toFixed(3)}`; }).join(' | ')); } a.p.dispose(); return out; };
W.ready = true;
