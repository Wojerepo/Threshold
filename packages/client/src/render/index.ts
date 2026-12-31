/**
 * THRESHOLD renderer. Every room keeps its own coordinate space; seeing through a door means moving the camera into the
 * next room's space and drawing it inside a stencil mask of the opening. Nothing is ever placed in a shared world frame.
 */
import { who } from './places_k.ts';
import * as THREE from 'three';
import { OUTLET_PLUGS, plugsIn,
  BUILD_GRID, DIG, DOOR_H, DOOR_W, clamp, clearLine, emoteDef, wrapAngle, type EmoteView, defaultSettings, doorPassable, doorPos, hashString, lerp, portalTransform, propDef, rotY, waterDepthAt,
  type DoorInst, type GameEvent, type Obb, type RoomInst, type Settings, topAt } from '@threshold/shared';
import { standing } from './shared.ts';
import type { GameView, IRenderer } from '../contracts.ts';
import { T, buildTextures } from './textures.ts';
import { Geo } from './geo.ts';
import { Materials, MAX_D, MAX_L, U } from './materials.ts';
import { cordColor, settle, floorOf, hangY, LV_STEADY, LV_THRESH, buildRoom, disposeRoom, furnitureProp, hubSig, itemDef, lampLin, lin, paletteOf, wallYaw, type RoomBuild, sunDir } from './room.ts';
import { FLOORS } from '@threshold/content';
import { Figure, HAND_R, entityDef, hueColor, lookOf, newEntityFigure, newPlayerFigure, poseEntity, posePerson } from './chars.ts';
import { cacheModel, itemMesh, itemModel } from './items.ts';
import { ViewModel } from './viewmodel.ts';
import { Person, bodyFile, creatureEntry, creatureGlb, wearModels } from './people.ts';
import { Outside } from './outside.ts';
import { Beast, preyOf } from './beasts.ts';
import { Traffic, type Stir } from './movers.ts';
import { Iris, Loose, Wakes, type From } from './loose.ts';
import { Spring } from './gait.ts';
import { Post } from './post.ts';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { Shadows } from './shadows.ts';
import { PbrLibrary } from './pbr.ts';
import { art, glb, loadManifests, manifests, onArt, trimGlbs } from './art.ts';
import { poolDrop, surfaceY } from './pool.ts';
import { pick as pickRay } from './pick.ts';

const NEAR = 0.03, FAR = 600 /* open country runs to the horizon; indoors nothing is ever that far */, TEAL = lin(0xa8ffe4), AMBER = lin(0xffb060), RED = lin(0xff4a30);
type V3 = [number, number, number];
interface Rect { x0: number; y0: number; x1: number; y1: number }
interface Node { b: RoomBuild; cam: THREE.PerspectiveCamera; dyaw: number; level: number; ref: number; parent: Node | null; door: number; back: number; rect: Rect; pos: V3; fills: { i: number; mode: 0 | 1; dest?: RoomBuild }[] }
interface DLight { room: string; x: number; y: number; z: number; r: number; g: number; b: number; range: number }
interface Flash extends DLight { life: number; max: number; kind: 'muzzle' | 'burst' | 'smoke' | 'spark' }

/** A dressed person plus what is needed to measure how they really move. */
interface Walker { p: Person; x: number; z: number; room: string; vf: number; vs: number; /** which way a whole-body emote faces, and how much of that applies */ face: number; faceK: number; /** a load swings a little behind whoever has it */ sway?: { p: Spring; r: Spring; v: number; yaw: number } }
/** Instanced billboards for one room pass. */
class Sprites {
  geo = new THREE.InstancedBufferGeometry(); mesh: THREE.Mesh; pos: Float32Array; col: Float32Array; mis: Float32Array; n = 0; private items: { d: number; v: number[] }[] = [];
  constructor(mat: THREE.Material, private cap = 512) {
    this.pos = new Float32Array(cap * 4); this.col = new Float32Array(cap * 4); this.mis = new Float32Array(cap * 4);
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, a] of [['iPos', this.pos], ['iCol', this.col], ['iMisc', this.mis]] as const) { const t = new THREE.InstancedBufferAttribute(a, 4); t.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, t); }
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.matrixAutoUpdate = false;
  }
  begin() { this.items.length = 0; }
  /** type: 0 glow 1 smoke 2 flame 3 spark 4 floor ring 5 pillar 6 murk */
  add(type: number, x: number, y: number, z: number, w: number, h: number, c: readonly [number, number, number] | V3, a: number, rot = 0, seed = 0) { this.items.push({ d: 0, v: [x, y, z, type, c[0], c[1], c[2], a, w, h, rot, seed] }); }
  end(cam: V3) {
    for (const i of this.items) i.d = (i.v[0]! - cam[0]) ** 2 + (i.v[1]! - cam[1]) ** 2 + (i.v[2]! - cam[2]) ** 2; this.items.sort((a, b) => b.d - a.d); this.n = Math.min(this.cap, this.items.length);
    for (let i = 0; i < this.n; i++) { const v = this.items[i]!.v; for (let k = 0; k < 4; k++) { this.pos[i * 4 + k] = v[k]!; this.col[i * 4 + k] = v[4 + k]!; this.mis[i * 4 + k] = v[8 + k]!; } }
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const k of ['iPos', 'iCol', 'iMisc']) this.geo.getAttribute(k).needsUpdate = true;
  }
}
const n1 = (t: number) => { const h = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(t), f = t - i; return lerp(h(i), h(i + 1), f * f * (3 - 2 * f)); };

class Renderer implements IRenderer {
  private gl: THREE.WebGLRenderer; private mats: Materials; private post: Post; private set: Settings = defaultSettings(); private builds = new Map<string, RoomBuild>(); private vm: ViewModel; private lib: PbrLibrary; private shadows: Shadows; private artRev = 0; private itemRev = 0; private stale = new Set<string>(); private qual = 1; private torchM: THREE.Matrix4[] = [];
  private mask: THREE.Mesh; private maskScene = new THREE.Scene(); private clearScene = new THREE.Scene(); private fillGeo = new THREE.PlaneGeometry(DOOR_W, DOOR_H); private fillStatic: THREE.ShaderMaterial; private fillDark: THREE.ShaderMaterial; private shimmer: THREE.ShaderMaterial; private sealed: THREE.ShaderMaterial;
  private skyMesh: THREE.Mesh; private fillPool: THREE.Mesh[] = []; private sprites: Sprites[] = []; private cams: THREE.PerspectiveCamera[] = []; private people = new Map<string, Figure>(); private ents = new Map<string, Figure>(); private folk = new Map<string, Walker>(); private beasts = new Map<string, { c: Beast; def: string }>(); private grounds = new Map<string, { o: THREE.Object3D; key: string }>();
  private samples = 4; private maxL = 8; private depth = 2; private tick = 0; private time = 0; private walk = 0; private bobK = 0; private dip = 0; private downK = 0; private camK = 0; private fovNow = 75; private transit = 0; private hurt = 0; private stutter = 0; private power = 1; private hubPower = 1; private flashes: Flash[] = []; private frame = 0; private rebuilt = -1;
  private grade: { tint: V3; sat: number; contrast: number; ex: number } | null = null; private ghost: { itemId: string; x: number; z: number; rot: number; valid: boolean; y?: number } | null = null; private ghostObj: THREE.Object3D | null = null; private ghostId = ''; private eye = { x: 0, y: 1.6, z: 0 }; private pulse = 1; private pulsePhase = 0; private threshCol: V3 = TEAL; private swingAt = -9; private w = 0; private h = 0; private lost = false;
  constructor(readonly canvas: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, alpha: false, powerPreference: 'high-performance' });
    this.gl.autoClear = false; this.gl.info.autoReset = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; this.gl.toneMapping = THREE.NoToneMapping;
    this.mats = new Materials(); U.uTex.value = buildTextures(Math.min(8, this.gl.capabilities.getMaxAnisotropy())); this.post = new Post(this.gl); this.lib = new PbrLibrary(this.gl); this.shadows = new Shadows(this.gl, this.mats); this.vm = new ViewModel(this.mats);
    void loadManifests(); onArt(k => { if (/^(items|props|manifests)/.test(k)) this.itemRev++; if (k.startsWith('props/') || k === 'manifests') { this.artRev++; for (const b of this.builds.values()) for (const n of b.kinds) if (manifests.props?.[n]?.some(f => k === `props/${f}`)) this.stale.add(b.id); if (k === 'manifests') for (const b of this.builds.values()) for (const n of b.kinds) if (manifests.props?.[n]) this.stale.add(b.id); } });
    const box = new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.45); box.translate(0, DOOR_H / 2, -0.225); this.mask = new THREE.Mesh(box, this.mats.mask); this.mask.frustumCulled = false; this.maskScene.add(this.mask);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const cd = new THREE.Mesh(tri, this.mats.clearDepth); cd.frustumCulled = false; this.clearScene.add(cd);
    this.fillGeo.translate(0, DOOR_H / 2, 0); this.fillStatic = this.mats.fill(0); this.fillDark = this.mats.fill(1); this.shimmer = this.mats.fill(2, 0xa8ffe4); this.sealed = this.mats.fill(3, 0x6a8a84);
    this.skyMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.mats.sky); this.skyMesh.frustumCulled = false; this.skyMesh.renderOrder = 5;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; for (const b of this.builds.values()) disposeRoom(b); this.builds.clear(); this.w = 0; this.resize(); });
    this.resize();
  }
  applySettings(s: Settings) { this.set = s; this.w = 0; this.resize(); }
  resize() {
    const q = this.set.quality, cw = this.canvas.clientWidth || this.canvas.width || 1280, ch = this.canvas.clientHeight || this.canvas.height || 720, dpr = Math.min(globalThis.devicePixelRatio || 1, q === 'high' ? 1.5 : 1);
    art.cap = q === 'high' ? 1024 : 512; if (cw === this.w && ch === this.h) return; this.w = cw; this.h = ch; const sc = dpr * (q === 'low' ? 0.66 : q === 'medium' ? 0.85 : 1);
    this.samples = q === 'low' ? 0 : q === 'medium' ? 2 : 4; this.maxL = q === 'low' ? 5 : q === 'medium' ? 8 : MAX_L; this.qual = q === 'low' ? 0 : q === 'medium' ? 1 : 2; this.lib.configure(q === 'high' ? 1024 : 512, q === 'high' ? 22 : 24, q === 'high' ? 8 : 4); U.uPA.value = this.lib.a; U.uPB.value = this.lib.b; U.uMT.value = this.lib.tab; this.mats.features({ QUAL: this.qual, VOL: 1, ...(this.qual && [...this.envs.values()].some(Boolean) ? { PROBE: 1 } : {}) }); this.shadows.size(this.qual); this.depth = q === 'low' ? 1 : this.set.portalDepth;
    this.gl.setPixelRatio(1); this.gl.setSize(Math.max(2, Math.round(cw * sc)), Math.max(2, Math.round(ch * sc)), false); this.post.size(this.gl.domElement.width, this.gl.domElement.height, this.samples, q !== 'low', this.qual);
  }
  setGhost(g: { itemId: string; x: number; z: number; rot: number; valid: boolean; y?: number } | null) { this.ghost = g; }
  dispose() { for (const b of this.builds.values()) disposeRoom(b); this.builds.clear(); for (const f of [...this.people.values(), ...this.ents.values()]) f.dispose(); for (const w of this.folk.values()) w.p.dispose(); for (const id of [...this.beasts.keys()]) this.dropBeast(id); this.shadows.dispose(); this.post.dispose(); U.uTex.value?.dispose(); this.gl.dispose(); }

  onEvent(ev: GameEvent, view: GameView) {
    if (ev.e === 'shift') this.transit = Math.max(this.transit, 0.4); else if (ev.e === 'hurt') this.hurt = Math.min(1, this.hurt + 0.35 + ev.amount / 60); else if (ev.e === 'blow') this.struck(ev); else if (ev.e === 'died') this.hurt = 1; else if (ev.e === 'runStart' || ev.e === 'runEnd') this.transit = 1;
    else if (ev.e === 'sound') {
      const shot = ev.key === 'gun' || ev.key === 'shotgun' || ev.key === 'rifle'; const mine = !ev.room || (ev.room === view.pose.room && (ev.x === undefined || Math.hypot(ev.x - view.pose.x, (ev.z ?? view.pose.z) - view.pose.z) < 1)), room = ev.room ?? view.pose.room, x = ev.x ?? view.pose.x, z = ev.z ?? view.pose.z, f = rotY(0, -0.7, view.pose.yaw);
      if (mine && (ev.key === 'swing' || shot || ev.key === 'spray')) { this.swingAt = this.time; if (shot) this.punch = Math.max(this.punch, ev.key === 'gun' ? 0.55 : 1); this.vm.trigger(shot ? 'gun' : ev.key === 'spray' ? 'spray' : 'swing'); } else if (mine && ev.key === 'dry') this.vm.trigger('dry');
      if (ev.key === 'break') this.broke.set(room, this.time); else if (ev.key === 'open_container' && room === 'hub') { const f = view.base?.furniture.find(q => Math.hypot(q.x - x, q.z - z) < 0.05); if (f) this.peek.set(f.uid, this.time + 1.3); }
      if (ev.key === 'hit' && ev.x !== undefined) this.landed.push({ room, x, z, at: this.time });
      const fl = (r: number, g: number, b: number, range: number, max: number, kind: Flash['kind'], y = 1.3) => this.flashes.push({ room, x: mine ? x + f.x : x, y, z: mine ? z + f.z : z, r, g, b, range, life: max, max, kind });
      if (shot) fl(5, 3.2, 1.4, 11, 0.09, 'muzzle', this.eye.y - 0.12); else if (ev.key === 'fire') fl(4, 1.7, 0.4, 9, 0.5, 'burst', 0.5); else if (ev.key === 'glass' || ev.key === 'light_break') fl(1.6, 1.8, 2, 5, 0.12, 'spark', ev.key === 'glass' ? 0.4 : 2.3); else if (ev.key === 'spray') fl(0.6, 0.6, 0.55, 2, 0.9, 'smoke', 1.3); else if (ev.key === 'shutter') fl(6, 6.2, 6.6, 13, 0.1, 'muzzle', this.eye.y);
      else if (ev.key === 'blackout') this.transit = Math.max(this.transit, 0.3);
    }
  }

  /** Blows that landed: the thing recoils and flashes, bits fly, and if it was yours the camera and the weapon feel it. */
  private blows: { at: number; id?: string; kind: 'hit' | 'kill' | 'stop' | 'wall' | 'door'; room: string; x: number; y: number; z: number; dx: number; dz: number; power: number; seed: number; felt?: boolean }[] = []; private punch = 0; private lean = new THREE.Vector3();
  private struck(ev: Extract<GameEvent, { e: 'blow' }>) {
    this.landed = this.landed.filter(q => !(q.room === ev.room && this.time - q.at < 0.1 && Math.hypot(q.x - ev.x, q.z - ev.z) < 1)); // that sound was a blow to it, not one it dealt
    let dx = ev.x - (ev.fx ?? ev.x), dz = ev.z - (ev.fz ?? ev.z); const d = Math.hypot(dx, dz); if (!ev.same || d < 0.01) { dx = 0; dz = 0; } else { dx /= d; dz /= d; }
    this.blows.push({ at: this.time + (ev.mine && this.time - this.swingAt < 0.1 ? 0.07 : 0), ...(ev.id ? { id: ev.id } : {}), kind: ev.kind, room: ev.room, x: ev.x - dx * 0.25, y: ev.kind === 'wall' || ev.kind === 'door' ? this.eye.y - 0.15 : ev.y ?? 1.05, z: ev.z - dz * 0.25, dx, dz, power: ev.power, seed: Math.random() * 99 }); if (this.blows.length > 12) this.blows.shift();
    if (ev.mine) { this.punch = Math.max(this.punch, ev.kind === 'kill' ? 1 : ev.kind === 'wall' ? 0.45 : 0.45 + ev.power * 0.5); this.vm.jolt(); }
  }
  /** Blows dealt by creatures, waiting to be matched with whoever dealt them. */
  private broke = new Map<string, number>(); private peek = new Map<string, number>(); private traffic = new Traffic(); private loose = new Loose(); private wakes = new Wakes(); private leaves = new Iris(); private opened = new Set<string>(); private stir: Stir = { t: 0, dt: 0, room: '', traffic: this.traffic, calm: false, shake: 0, open: this.opened, belts: 1, forced: null, ex: 0, ez: 0, power: 1 }; private hold = { id: '', k: 0 }; private still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  /** Everything in the rooms that moves by itself or is moved by people. */
  private moving(view: GameView, shown: Set<RoomBuild>, dt: number) {
    const T = this.traffic, t = this.time, P = view.pose, o = this.stir; T.begin(); if (view.self.state !== 'dead') T.add('me', P.room, P.x, P.z, t); for (const p of view.players) if (p.state !== 'dead' && !p.hiding) T.add(p.id, p.room, p.x, p.z, t); for (const e of view.entities) if (e.state !== 'dead') T.add(e.id, e.room, e.x, e.z, t);
    const hzd = view.run?.hazard; this.stir.belts = hzd?.on ? FLOORS.get(view.run!.floorId)?.events?.find(e => e.id === hzd.id)?.belts ?? 1 : 1; this.opened.clear(); if (view.self.open?.startsWith('c:')) this.opened.add(view.self.open.slice(2)); if (view.base?.boxOpen) this.opened.add('breakers'); for (const [id, until] of this.peek) if (t < until) this.opened.add(id); else this.peek.delete(id);
    o.t = t; o.dt = dt; o.calm = this.set.cameraSway === 0 || !!this.still?.matches; o.shake = this.hazLook === 'quake' ? this.haz : 0; o.ex = P.x; o.ez = P.z;
    for (const b of shown) { o.room = b.id; o.forced = this.forcing(view, b); if (b.id !== P.room) { o.ex = 0; o.ez = 0; } else { o.ex = P.x; o.ez = P.z; } b.parts.update(o); for (const h of b.thresholds) this.leaves.of(`${b.id}:${h.i}`, h.live, dt); }
    for (let i = 0; i < T.n; i++) { const p = T.at(i), b = this.builds.get(p.room); if (!b || !shown.has(b) || !b.inst.features.water || waterDepthAt(b.inst, p.x, p.z) < 0.04) continue; const y = surfaceY(b.inst); if (y !== null) this.wakes.add(`${i}`, p.room, p.x, y, p.z, Math.hypot(p.vx, p.vz), dt, t); }
  }
  /** Which shut door is being worked at in this room, and how far they have got. */
  private forcing(view: GameView, b: RoomBuild): { id: string; k: number } | null {
    const A = view.self.action, mine = A && view.pose.room === b.id && /door|boards/i.test(A.label), P = view.pose; if (!mine && !view.players.some(p => p.act === 'pry' && p.room === b.id)) return null; let best = 3, id = -1, who = mine ? P : view.players.find(p => p.act === 'pry' && p.room === b.id)!;
    for (const d of b.inst.doors) if (d.kind === 'locked' || d.kind === 'barricade') { const q = doorPos(b.inst, d), r = Math.hypot(q.x - who.x, q.z - who.z); if (r < best) { best = r; id = d.i; } } if (id < 0) return null; this.hold.id = `${b.id}:${id}`; this.hold.k = mine ? clamp((this.time - A.start) / Math.max(0.5, A.dur)) : 0.5; return this.hold;
  }
  /** The hand a thing left, or went to. */
  private handOf(view: GameView, room: string, x: number, z: number, reach: number): (() => From | null) | null {
    let best = reach, who = ''; const P = view.pose; if (P.room === room) { best = Math.hypot(P.x - x, P.z - z); who = best < reach ? 'me' : ''; best = Math.min(best, reach); } for (const p of view.players) if (p.room === room && p.state === 'alive') { const d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; who = p.id; } } if (!who) return null;
    return () => { if (who === 'me') { const f = rotY(0.16, -0.34, P.yaw); return { x: this.eye.x + f.x, y: this.eye.y - 0.42, z: this.eye.z + f.z }; } const p = view.players.find(q => q.id === who); if (!p) return null; const f = rotY(0.2, -0.35, p.yaw); return { x: p.x + f.x, y: (p.y ?? 0) + (p.crouch ? 0.7 : 1.05), z: p.z + f.z }; };
  }
  private landed: { room: string; x: number; z: number; at: number }[] = []; private prey = { x: 0, z: 0, h: 0 };
  /** 1 at the moment of impact, 0 a third of a second later. */
  private recoil(id: string) { let k = 0, b = this.blows[0]; for (const q of this.blows) if (q.id === id && q.kind !== 'stop' && this.time >= q.at) { const u = Math.max(0, 1 - (this.time - q.at) / 0.32) * (0.55 + q.power * 0.45); if (u > k) { k = u; b = q; } } return k ? { k, dx: b!.dx, dz: b!.dz } : null; }

  // ------------------------------------------------------------------ frame
  render(view: GameView) {
    if (this.lost) return; who.name = view.players.find(p => p.id === view.self.id)?.name ?? who.name; if (this.canvas.clientWidth && (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h)) this.resize();
    const s = this.set, dt = (this.dt = clamp(view.dt, 0, 0.1)), C = view.self.corruption; this.time = view.t; this.tick += dt; this.frame++;
    this.transit = Math.max(0, this.transit - dt / 0.12 * (this.transit > 0.6 ? 0.8 : 1)); this.hurt = Math.max(0, this.hurt - dt * 1.8); this.punch = Math.max(0, this.punch - dt * 5.5); this.blows = this.blows.filter(q => this.time - q.at < 0.8); for (const f of this.flashes) f.life -= dt; this.flashes = this.flashes.filter(f => f.life > 0);
    const run = view.run, bo = run?.blackout && view.rooms.get(view.pose.room)?.floorId !== 'hub'; this.power += ((bo ? 0 : 1) - this.power) * Math.min(1, dt * (bo ? 9 : 3)); const ps = view.base?.power.state, hp = ps === 'blackout' ? 0.03 : view.base?.breakers.includes('main') ? 0.08 : ps === 'brownout' ? 0.55 : 1; this.hubPower += (hp - this.hubPower) * Math.min(1, dt * 5);
    const hz = view.run?.hazard?.on && !(bo && view.run.hazard.look === 'dark') && view.pose.room !== 'hub' ? view.run.hazard.look : null; this.haz += ((hz ? 1 : 0) - this.haz) * Math.min(1, dt * 2); if (hz) this.hazLook = hz;
    if (hz === 'flash' && s.flicker && Math.random() < dt * 0.9) this.flashes.push({ room: view.pose.room, x: view.pose.x + (Math.random() - 0.5) * 14, y: 3 + Math.random() * 5, z: view.pose.z + (Math.random() - 0.5) * 14, r: 6, g: 5.4, b: 4.4, range: 30, life: 0.16, max: 0.16, kind: 'muzzle' });
    // threshold heartbeat: faster and redder as the window closes
    const fr = run ? clamp(run.t / Math.max(1, run.total)) : 0, late = run?.phase === 'sealing' ? 1 : fr; this.pulsePhase += dt * Math.PI * 2 * (s.flicker ? lerp(0.35, 3.4, late ** 2.5) : 0.3); this.pulse = run && run.phase !== 'sealed' ? 0.72 + (s.flicker ? 0.28 + 0.2 * late : 0.12) * Math.sin(this.pulsePhase) : 0.35; const m = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; this.threshCol = late < 0.6 ? m(TEAL, AMBER, clamp((late - 0.3) / 0.3)) : m(AMBER, RED, clamp((late - 0.6) / 0.3));

    // drop rooms the client no longer knows
    for (const [id, b] of this.builds) if (!view.rooms.has(id)) { disposeRoom(b); this.builds.delete(id); }
    const start = view.rooms.get(view.pose.room), fresh = !(this.stutter > 0) || !start; this.stutter -= dt;
    if (this.stutter <= 0 && s.flicker && s.glitch > 0.2) { const k = C.proximity * s.glitch; if (k > 0.35 && Math.random() < dt * k * 2.4) this.stutter = 0.035 + Math.random() * 0.075 * k; }
    U.uTime.value = this.time % 3600; U.uTick.value = this.tick % 1000; U.uStrobe.value = s.flicker ? 1 : 0;
    if (start && (fresh || this.frame < 3)) this.drawScene(view, start, dt); else if (!start) { this.gl.setRenderTarget(this.post.scene); this.gl.setClearColor(0x050505, 1); this.gl.clear(); }
    const pal = (start && this.builds.get(start.id)?.pal) ?? paletteOf(start?.floorId ?? 'hub'), gt = lin(pal.grade.tint), lum = Math.max(...gt, 0.01), tint = gt.map(v => Math.sqrt(v / lum)) as V3; const lw = lin(pal.wall), lf = lin(pal.floor), al = clamp((lw[0] + lw[1] + lw[2] + lf[0] + lf[1] + lf[2]) / 6), ex = 1.55 - 1.75 * al + 0.55 * al * al /* eyes adapt to pale rooms */; if (!this.grade) this.grade = { tint, sat: pal.grade.sat, contrast: pal.grade.contrast, ex }; else { const k = Math.min(1, dt * 2.5); this.grade.tint = m(this.grade.tint, tint, k); this.grade.ex = lerp(this.grade.ex, ex, k); this.grade.sat = lerp(this.grade.sat, pal.grade.sat, k); this.grade.contrast = lerp(this.grade.contrast, pal.grade.contrast, k); }
    const sy = start && waterDepthAt(start, this.eye.x, this.eye.z) > 0 ? surfaceY(start)! : -99; const b = C.base;
    this.post.run({ sanity: clamp(C.sanity + b * 0.25), stability: clamp(C.stability + b * 0.15), proximity: clamp(C.proximity), injury: clamp(C.health), transit: this.transit > 0 ? Math.min(1, this.transit * 1.2) : 0, cam: this.camK, submerged: this.eye.y < sy ? 1 : 0, downed: this.downK, hurt: this.hurt, tint: this.hazLook === 'red' ? [this.grade.tint[0] * (1 + 0.5 * this.haz), this.grade.tint[1] * (1 - 0.45 * this.haz), this.grade.tint[2] * (1 - 0.5 * this.haz)] as V3 : this.grade.tint, sat: this.grade.sat, contrast: this.grade.contrast * 1.06, fade: 1, mask: this.maskOf(view), breath: this.breathOf(view, dt), exposure: (this.grade.ex) * (view.rooms.get(view.pose.room)?.floorId === 'hub' ? this.adapt(dt) : 0.74), time: this.time, tick: this.tick }, s, fresh);
    this.gl.info.reset();
  }

  /** what the level is doing to itself just now, and how far in */
  private haz = 0; private hazLook = '';
  private fell = 0; private thud = 0; private out = new Outside(); private bodied = false; private nothing = new THREE.Scene();
  private camera(view: GameView, dt: number): { q: THREE.Quaternion; pos: V3 } {
    const s = this.set, p = view.pose, self = view.self, sw = s.cameraSway, load = clamp((self.weight / Math.max(1, self.cap) - 0.55) / 0.6), tired = clamp(1 - self.stamina / 35), t = this.time;
    if (p.air) this.fell += dt; else { if (this.fell > 0.15) this.thud = Math.min(1, this.fell * 1.4); this.fell = 0; } this.thud *= Math.exp(-dt * 9); // knees take the landing
    if (!p.air) this.walk += dt * p.speed * (p.crouch ? 2.6 : p.sprinting ? 1.95 : 2.25); this.bobK += ((p.air ? 0 : clamp(p.speed / 2.5, 0, 1.5)) - this.bobK) * Math.min(1, dt * 8); this.dip += ((p.crouch ? 1 : 0) - this.dip) * Math.min(1, dt * 10); this.downK += ((self.state !== 'alive' ? 1 : 0) - this.downK) * Math.min(1, dt * 4); this.camK += ((self.camera ? 1 : 0) - this.camK) * Math.min(1, dt * 9);
    const b = s.headBob ? this.bobK * (1 + load * 0.6) * (1 - this.camK * 0.5) : 0, foot = Math.abs(Math.sin(this.walk)), y = b * (0.034 * (foot - 0.6)) - b * load * 0.018 * Math.max(0, 1 - foot * 4), lx = b * 0.016 * Math.cos(this.walk);
    const br = Math.sin(t * lerp(1.25, 3.3, tired)), pitch = p.pitch + sw * (br * (0.0016 + tired * 0.011) + load * 0.004 * Math.sin(t * 0.9)) + b * 0.0035 * Math.sin(this.walk * 2) * sw - this.punch * this.punch * 0.022 * (s.headBob ? 1 : 0.3), yaw = p.yaw + this.punch * this.punch * 0.009 * (s.headBob ? 1 : 0) + sw * (0.0014 * Math.sin(t * 0.61) + tired * 0.006 * Math.sin(t * 1.7) + load * 0.006 * Math.sin(this.walk));
    const qk = this.hazLook === 'quake' ? this.haz * sw * 0.012 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.7))) : 0; const roll = qk * Math.sin(t * 31) + b * sw * (0.0035 + load * 0.014) * Math.cos(this.walk) + this.downK * 0.42 + sw * view.self.corruption.sanity * s.glitch * 0.02 * Math.sin(t * 0.43); const off = rotY(lx, 0, p.yaw), e = new THREE.Euler(pitch, yaw, roll, 'YXZ');
    this.eye = { x: p.x + off.x, y: p.eye + y - (s.headBob ? this.thud * 0.11 : 0) + sw * br * tired * 0.008 - poolDrop(view.rooms.get(p.room), p.x, p.z, false, p.y), z: p.z + off.z }; const q = new THREE.Quaternion().setFromEuler(e); if (this.frame % 90 === 5 || self.emote) this.bodied = Person.ready(self.look, wearModels(self.wear)); /* fetched ahead of the first emote */ this.out.update(view, sw, dt, this.bodied); return { q, pos: this.out.place(view, q, [this.eye.x, this.eye.y, this.eye.z], (p.y ?? 0) - poolDrop(view.rooms.get(p.room), p.x, p.z, false, p.y), dt) };
  }
  private room(view: GameView, r: RoomInst): RoomBuild {
    const sig = r.floorId === 'hub' ? hubSig(view.base) : ''; let b = this.builds.get(r.id); if (b && b.rev === r.rev && b.sig === sig && b.inst.seed === r.seed && b.inst.floorId === r.floorId && b.inst.moduleId === r.moduleId && !(this.stale.has(r.id) && this.rebuilt !== this.frame && (this.rebuilt = this.frame, true))) { b.inst = r; b.used = this.frame; return b; }
    const old = b; b = buildRoom(r, this.mats, view.base, sig, old, this.time - (this.broke.get(r.id) ?? -9) < 3); if (old) disposeRoom(old); this.stale.delete(r.id); b.used = this.frame; this.builds.set(r.id, b); return b;
  }
  private node(b: RoomBuild, i: number, pos: V3, q: THREE.Quaternion, dyaw: number): THREE.PerspectiveCamera {
    const c = (this.cams[i] ??= new THREE.PerspectiveCamera()); c.near = NEAR; c.far = FAR; c.fov = (2 * Math.atan(Math.tan((this.fovNow * Math.PI) / 360) * 0.75) * 180) / Math.PI /* the setting is the classic 4:3 horizontal angle */; c.aspect = this.gl.domElement.width / this.gl.domElement.height; c.updateProjectionMatrix(); c.position.set(...pos); c.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), dyaw).multiply(q); c.updateMatrixWorld(); void b; return c;
  }
  private doorRect(n: Node, d: DoorInst): Rect | null {
    const o = doorPos(n.b.inst, d), r = rotY(1, 0, wallYaw[d.wall]), f = rotY(0, -1, wallYaw[d.wall]), v = new THREE.Vector3(), m = n.cam.matrixWorldInverse, P = n.cam.projectionMatrix.elements; const dx = n.pos[0] - o.x, dz = n.pos[2] - o.z, out = dx * f.x + dz * f.z, lat = dx * r.x + dz * r.z;
    if (out > (n.level ? 0 : 0.35)) return null; if (n.level === 0 && out > -0.25 && Math.abs(lat) < DOOR_W / 2 + 0.05) return { ...n.rect };
    let poly: V3[] = [[-1, 0, 0], [1, 0, 0], [1, 1, 0], [-1, 1, 0]].map(([a, y]) => { v.set(o.x + r.x * a! * DOOR_W / 2, y! * DOOR_H, o.z + r.z * a! * DOOR_W / 2).applyMatrix4(m); return [v.x, v.y, v.z]; });
    const zc = -NEAR * 1.01, q: V3[] = []; poly.forEach((a, i) => { const b = poly[(i + 1) % 4]!; if (a[2] < zc) q.push(a); if ((a[2] < zc) !== (b[2] < zc)) { const t = (zc - a[2]) / (b[2] - a[2]); q.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), zc]); } }); poly = q; if (poly.length < 3) return null;
    const R: Rect = { x0: 1, y0: 1, x1: -1, y1: -1 }; for (const p of poly) { const x = p[0] * P[0]! / -p[2], y = p[1] * P[5]! / -p[2]; R.x0 = Math.min(R.x0, x); R.x1 = Math.max(R.x1, x); R.y0 = Math.min(R.y0, y); R.y1 = Math.max(R.y1, y); }
    const pr = n.rect, e = 0.004, z = { x0: Math.max(R.x0 - e, pr.x0), y0: Math.max(R.y0 - e, pr.y0), x1: Math.min(R.x1 + e, pr.x1), y1: Math.min(R.y1 + e, pr.y1) }; return z.x1 > z.x0 && z.y1 > z.y0 ? z : null;
  }
  /** Conservative: a full-height partition fully covers the opening from here. */
  private hidden(n: Node, d: DoorInst): boolean {
    if (!n.b.inst.walls.length) return false; const w = (n.b as RoomBuild & { tall?: Obb[] }).tall ??= n.b.inst.walls.filter(q => (q.h ?? 9) >= DOOR_H).map(q => { const l = Math.hypot(q.x2 - q.x1, q.z2 - q.z1); return { x: (q.x1 + q.x2) / 2, z: (q.z1 + q.z2) / 2, hw: l / 2 + 0.08, hd: 0.08, rot: -Math.atan2(q.z2 - q.z1, q.x2 - q.x1), h: 3, y: 0 }; });
    const o = doorPos(n.b.inst, d), r = rotY(1, 0, wallYaw[d.wall]); for (let i = -4; i <= 4; i++) { const k = (i / 4) * (DOOR_W / 2 - 0.02); if (clearLine(w, n.pos[0], n.pos[2], o.x + r.x * k, o.z + r.z * k, 1.3)) return false; } return true;
  }
  private walkPortals(view: GameView, root: Node): Node[][] {
    const levels: Node[][] = [[root]]; let count = 1;
    for (let L = 0; L < 3; L++) {
      const cur = levels[L]; if (!cur) break; const next: Node[] = []; let k = 0;
      for (const n of cur) for (const d of n.b.inst.doors) {
        if (d.i === n.back || !doorPassable(d)) continue; const rect = this.doorRect(n, d); if (!rect) continue; const dest = view.rooms.get(d.to!.room), dd = dest?.doors[d.to!.door];
        if (!dest || !dd) { n.fills.push({ i: d.i, mode: 0 }); continue; } const o = doorPos(n.b.inst, d), dist = Math.hypot(o.x - n.pos[0], o.z - n.pos[2]), tiny = (rect.x1 - rect.x0) * (rect.y1 - rect.y0) < 0.0006;
        if (L >= this.depth || k >= 15 || count > 11 || tiny || dist > 45 || this.hidden(n, d)) { n.fills.push({ i: d.i, mode: 1 }); continue; }
        const t = portalTransform(n.b.inst, d.i, dest, d.to!.door), p = t.apply(n.pos[0], n.pos[2]), pos: V3 = [p.x, n.pos[1], p.z], b = this.room(view, dest); k++; const q = root.cam.quaternion, dy = n.dyaw + t.dyaw;
        next.push({ b, cam: this.node(b, count++, pos, q, dy), dyaw: dy, level: L + 1, ref: L === 0 ? k : (k << 4) | n.ref, parent: n, door: d.i, back: d.to!.door, rect, pos, fills: [] });
      }
      if (next.length) levels.push(next); else break;
    }
    return levels;
  }
  private bind(rect: Rect | null, last = false) {
    // resolve MSAA only once per frame: three resolves after every render() whose target reports samples
    const t = this.post.scene; t.samples = this.samples; if (rect) { const W = t.width, H = t.height, x = Math.floor((rect.x0 * 0.5 + 0.5) * W), y = Math.floor((rect.y0 * 0.5 + 0.5) * H); t.scissor.set(x, y, Math.ceil((rect.x1 * 0.5 + 0.5) * W) - x, Math.ceil((rect.y1 * 0.5 + 0.5) * H) - y); t.scissorTest = true; } else { t.scissor.set(0, 0, t.width, t.height); t.scissorTest = false; }
    this.gl.setRenderTarget(t); if (!last) t.samples = 0;
  }
  private drawScene(view: GameView, start: RoomInst, dt: number) {
    const { q, pos } = this.camera(view, dt); this.fovNow += (lerp(this.set.fov * (view.aim ? 0.74 : view.pose.sprinting ? 1.05 : 1), Math.min(52, this.set.fov * 0.72) / view.pose.zoom, this.camK) - this.fovNow) * Math.min(1, dt * 12 + (this.frame < 3 ? 1 : 0));
    const b0 = this.room(view, start), root: Node = { b: b0, cam: this.node(b0, 0, pos, q, 0), dyaw: 0, level: 0, ref: 0, parent: null, door: -1, back: -1, rect: { x0: -1, y0: -1, x1: 1, y1: 1 }, pos, fills: [] };
    const levels = this.walkPortals(view, root), all = levels.flat(), shown = new Set(all.map(n => n.b));
    if (all.length < 9) for (const r of view.rooms.values()) if (!this.builds.has(r.id) || (this.builds.get(r.id)!.rev !== r.rev && !shown.has(this.builds.get(r.id)!))) { this.room(view, r); break; } // one background build per frame
    const dl = this.populate(view, shown, dt);
    for (const b of shown) if (b.marks.length) settle(b, this.mats);
    this.lib.setFloor(start.floorId);
    if (view.base && view.base.selected !== this.ready) { this.ready = view.base.selected; this.preload(this.ready); } if (this.frame % 900 === 0) trimGlbs(60000, k => !k.startsWith('props/') || [...this.builds.values()].some(b => [...b.kinds].some(n => manifests.props?.[n]?.some(f => k === `props/${f}`)))); for (const n of all) for (const m of n.b.surfaces) { this.lib.use(m, n.level ? 1 : 3); const w = m - 64; if (w < 78 && w % 3 === 0) { this.lib.use(m + 1); this.lib.use(m + 2); } }
    if (this.lib.tick()) { U.uPA.value = this.lib.a; U.uPB.value = this.lib.b; }
    // shadow maps
    this.torchM = []; U.uSpotK.value = 0; if (view.self.light && view.self.state !== 'dead' && this.qual > 0) { const lit = all.filter(n => n.level < 2); this.torchM = this.shadows.torch(lit.map(n => ({ scene: n.b.opaque, pos: new THREE.Vector3(...n.pos).add(new THREE.Vector3(0.18, -0.2, 0).applyQuaternion(n.cam.quaternion)), quat: n.cam.quaternion }))); lit.forEach((n, i) => { (n as Node & { sm?: THREE.Matrix4 }).sm = this.torchM[i]; }); }
    if (this.qual > 0) { this.uniforms(view, root, dl); let best = -1, bv = 0; for (let i = 0; i < Math.min(4, U.uNL.value); i++) { const p = U.uLP.value[i]!, c = U.uLC.value[i]!, v = (c.x + c.y + c.z) / (1.5 + (p.x - pos[0]) ** 2 + (p.z - pos[2]) ** 2); if (p.y > 1.2 && p.y < 20 && v > bv && U.uLA.value[i]!.w < 0.5) { bv = v; best = i; } } this.hero = -1; if (best >= 0) { const p = U.uLP.value[best]!; this.hero = U.uLC.value[best]!.w; this.shadows.fixture(b0.opaque, `${b0.opaque.uuid}:${this.hero}:${b0.insts.length}`, this.movers(b0), p.x, p.y, p.z); } }
    const fog = this.fogOf(b0); this.bind(null); this.gl.setClearColor(new THREE.Color().setRGB(fog[0], fog[1], fog[2], THREE.LinearSRGBColorSpace), 1); this.gl.clear(true, true, true);
    (this.gl.getContext() as WebGL2RenderingContext).depthRange(0.02, 1);
    // opaque, front level first
    levels.forEach((nodes, L) => {
      if (L > 0) {
        const mm = this.mats.mask, cl = this.mats.clearDepth; for (const n of nodes) { const p = n.parent!, d = p.b.inst.doors[n.door]!, o = doorPos(p.b.inst, d); this.mask.position.set(o.x, 0, o.z); this.mask.rotation.y = wallYaw[d.wall]; mm.stencilRef = n.ref; mm.stencilFunc = L === 1 ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc; mm.stencilFuncMask = L === 1 ? 0 : 0x0f; mm.stencilWriteMask = L === 1 ? 0x0f : 0xf0; this.bind(n.rect); this.gl.render(this.maskScene, p.cam); }
        cl.stencilFuncMask = L === 1 ? 0x0f : 0xf0; this.bind(null); this.gl.render(this.clearScene, root.cam);
      }
      for (const n of nodes) { this.uniforms(view, n, dl); this.mats.stencil(n.ref, L ? 0xff : 0); this.placeFills(n); this.bind(L ? n.rect : null); if (n.b.sky) { this.sky(n); n.b.opaque.add(this.skyMesh); } this.gl.render(n.b.opaque, n.cam); for (const f of this.fillPool) f.removeFromParent(); this.skyMesh.removeFromParent(); }
    });
    // transparent, deepest level first
    let si = 0; for (let L = levels.length - 1; L >= 0; L--) for (const n of levels[L]!) {
      const sp = (this.sprites[si++] ??= new Sprites(this.mats.sprite)); this.fx(view, n, sp); this.uniforms(view, n, dl); this.mats.stencil(n.ref, L === 0 ? 0 : L === 1 ? 0x0f : 0xff); n.b.trans.add(sp.mesh); this.placeShimmer(n); this.placeGhost(n);
      if (sp.n || n.b.trans.children.length > 1) { this.bind(L ? n.rect : null); this.gl.render(n.b.trans, n.cam); } sp.mesh.removeFromParent(); for (const f of this.fillPool) f.removeFromParent(); this.ghostObj?.removeFromParent();
    }
    // first-person hands, then the single MSAA resolve
    this.uniforms(view, root, dl, true); this.mats.stencil(0, 0); this.bind(null, true); const raw = this.gl.getContext() as WebGL2RenderingContext; raw.depthRange(0, 0.02); if (this.out.k < 0.08) this.vm.draw(this.gl, view, root.cam, { dt, time: this.time, tick: this.tick, walk: this.walk, bob: this.set.headBob ? this.bobK : 0, sway: this.set.cameraSway, cam: this.camK, down: this.downK }); else this.gl.render(this.nothing, root.cam); /* the resolve hangs on this last draw, hands or no hands */ raw.depthRange(0.02, 1);
    this.uniforms(view, root, dl); const pf = b0.pal.fogDensity; this.hazeRoom = start.id; this.hazeIn += (1 - this.hazeIn) * (1 - Math.exp(-dt * 1.6)); /* the air ahead changes with the room: ease it in */ this.post.atmosphere(root.cam, this.hazeIn * (0.006 + Math.min(pf, 0.12) * 0.075 + (start.features.steam ? 0.02 : 0)) * (b0.outdoor ? 0.6 : 1));
  }
  private ready: string | null = null;
  /** Fetch what the chosen destination needs while everyone is still at the console. */
  preload(floorId: string | null) {
    const f = floorId ? floorOf(floorId) : undefined; if (!f || !manifests.ready) { if (!manifests.ready) this.ready = null; return; } for (const k of new Set(f.modules.flatMap(m => m.props.map(p => p.kind as string)))) for (const x of manifests.props?.[k] ?? []) glb(`props/${x}`, -2);
  }
  private hazeRoom = ''; private hazeIn = 1; private fogK = 0;
  private maskOf(view: GameView): number { const id = view.self.wear?.find(w => itemDef(w)?.wear?.slot === 'head'), v = id ? itemDef(id)?.wear?.visor : undefined; return this.camK > 0.5 || this.out.k > 0.05 || !v || this.set.maskFrame === false ? 0 : { none: 0, half: 1, full: 2, round: 3, panoramic: 4 }[v]; }
  /** Condensation: builds with exertion and a failing filter, clears between breaths. */
  private breathOf(view: GameView, dt: number): number { const s = view.self, work = clamp(1 - s.stamina / 60) * 0.7 + (view.pose.sprinting ? 0.25 : 0) + (1 - (s.filter ?? 1)) * 0.35 + (s.badAir ? 0.12 : 0); this.fogK += (clamp(work) - this.fogK) * (1 - Math.exp(-dt * 0.5)); return clamp(this.fogK * (0.75 + 0.25 * Math.sin(this.time * (1.6 + this.fogK * 2)))); }
  /** Eyes settle when a home fills up with lamps, so a cosy base does not wash out. */
  private iris = 1.12; private adapt(dt: number) { let e = 0; for (let i = 0; i < U.uNL.value; i++) { const c = U.uLC.value[i]!; e += (c.x + c.y + c.z) / 3; } this.lit = Math.max(e, this.lit * (1 - Math.min(1, dt))); const want = 1.12 / (1 + 0.16 * Math.max(0, this.lit - 2.5)); this.iris += (Math.max(0.7, want) - this.iris) * Math.min(1, dt * 1.5); return this.iris; } private lit = 0;
  private dt = 0; private hero = -1; private noVol = (() => { const t = new THREE.Data3DTexture(new Uint8Array(4), 1, 1, 1); t.needsUpdate = true; return t; })();
  private movers(b: RoomBuild) { return b.parts.busy || b.opaque.children.length > 2 + b.insts.length + b.parts.meshes.length; }
  private envs = new Map<string, { t: THREE.CubeTexture; avg: number } | null>();
  /** A small scanned environment for glints, scaled to how bright this room really is. */
  private reflections(b: RoomBuild) {
    const have = manifests.hdri; if (!have?.length || this.qual < 1) return; const find = (...n: string[]) => { for (const x of n) { const f = have.find(h => h.includes(x)); if (f) return f; } return have[0]!; }, w = b.pal.wallTex, f = b.outdoor ? find('night', 'overcast') : w === 'hotel' ? find('hotel', 'office') : w === 'tile' ? find('pool', 'office') : /wallpaper|panel|siding/.test(w) ? find('office') : find('industrial');
    let e = this.envs.get(f); if (e === undefined) { this.envs.set(f, null); void new HDRLoader().loadAsync(`./art/hdri/${f}`).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); rt.fromEquirectangularTexture(this.gl, t); const d = t.image.data as unknown as ArrayLike<number>, half = d instanceof Uint16Array; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 37) { const v = half ? THREE.DataUtils.fromHalfFloat(d[i + 1]!) : d[i + 1]!; s += Math.min(v, 6); n++; } this.envs.set(f, { t: rt.texture, avg: Math.max(s / n, 0.01) }); t.dispose(); this.gl.setRenderTarget(null); this.mats.features({ QUAL: this.qual, VOL: 1, PROBE: 1 }); }).catch(() => undefined); return; }
    if (!e) { U.uProbeP.value.w = 0; return; } const g = (b.glow[0] + b.glow[1] + b.glow[2]) / 3, a = U.uAmb.value; U.uProbe.value = e.t; const lv = (g * 0.16 + (a.x + a.y + a.z) * 0.3) * 0.9; U.uProbeP.value.set(lv * 3.5, b.h * 0.5, 0, lv / e.avg);
  }
  private cordMesh = new Map<string, THREE.Mesh>();
  /** Loose cords: from the machine, along the floor, up into the hand of whoever holds the plug. */
  private cords(view: GameView, shown: Set<RoomBuild>, dt: number) {
    const b = this.builds.get('hub'), live = new Set<string>(); if (b && shown.has(b) && view.base) {
      const held = [...(view.self.cord ? [{ id: view.self.id, uid: view.self.cord.uid, len: view.self.cord.length, col: cordColor(view.self.cord.cable), x: view.pose.x, z: view.pose.z, yaw: view.pose.yaw, own: true }] : []), ...view.players.filter(p => p.cord && p.room === 'hub').map(p => ({ id: p.id, uid: p.cord!, len: 10, col: cordColor(p.hands ?? ''), x: p.x, z: p.z, yaw: p.yaw, own: false }))];
      for (const c of held) {
        const f = view.base.furniture.find(q => q.uid === c.uid) ?? view.base.outlets.find(q => q.id === c.uid); if (!f) continue; live.add(c.id); const s = Math.sin(c.yaw), k = Math.cos(c.yaw), fw = c.own ? 0.42 : 0.3, sd = 0.22, hx = c.x - s * fw + k * sd, hz = c.z - k * fw - s * sd, hy = c.own ? view.pose.eye - 0.42 : 1.02; let g0 = this.cordLag.get(c.id); if (!g0) this.cordLag.set(c.id, (g0 = { hx, hz, x: new Spring(5, 0.45), z: new Spring(5, 0.45), was: 0 })); const lx = g0.x.to(clamp((hx - g0.hx) / Math.max(dt, 1e-3), -5, 5) * -0.055, dt), lz = g0.z.to(clamp((hz - g0.hz) / Math.max(dt, 1e-3), -5, 5) * -0.055, dt); g0.hx = hx; g0.hz = hz;
        const now = hx * 7.31 + hz * 3.17 + hy * 1.93 + lx * 5.3 + lz * 2.9 + c.yaw * 0.7; if (Math.abs(now - g0.was) < 0.002 && this.cordMesh.get(c.id)?.parent === b.opaque) continue; g0.was = now; // lying still: nothing to redraw
        const L = Math.hypot(hx - f.x, hz - f.z), taut = clamp((L - c.len + 1) / 1), n = 18, pts: [number, number, number][] = [], nx = -(hz - f.z) / (L || 1), nz = (hx - f.x) / (L || 1);
        for (let i = 0; i <= n; i++) { const t = i / n, sag = Math.sin(t * Math.PI) * (1 - taut), lie = 0.014 + (hy - 0.014) * Math.pow(t, lerp(7, 1.2, taut)), wob = sag * (0.14 * Math.sin(t * 9 + 1) + 0.07 * Math.sin(t * 17)); pts.push([lerp(f.x, hx, t) + nx * wob + lx * sag, i === 0 ? 0.25 : lie, lerp(f.z, hz, t) + nz * wob + lz * sag]); }
        const g = new Geo(); g.paint(T.flat, taut > 0.6 ? 0xd8452a : c.col, { gloss: 0.35, em: taut > 0.6 ? 0.15 : 0 }).tube(pts, 0.011, 6); g.push(hx, hy, hz, c.yaw); if (view.base.outlets.some(o => o.id === c.uid)) { g.paint(T.flat, c.col, { gloss: 0.4 }).box(0, -0.02, -0.03, 0.05, 0.035, 0.1, 0.008); g.paint(T.flat, 0x16130f); for (const z of [-0.06, -0.03, 0]) g.box(-0.009, 0.015, z, 0.005, 0.002, 0.014, 0).box(0.009, 0.015, z, 0.005, 0.002, 0.014, 0); } else { g.paint(T.flat, 0x1e1c1a, { gloss: 0.4 }).box(0, -0.015, -0.02, 0.04, 0.03, 0.055, 0.006); g.paint(T.paintmetal, 0xc0a050, { gloss: 0.9 }).box(-0.009, -0.004, -0.055, 0.004, 0.012, 0.02, 0).box(0.009, -0.004, -0.055, 0.004, 0.012, 0.02, 0); } g.pop();
        let m = this.cordMesh.get(c.id); const geo = g.solid.toGeometry(); if (!m) { m = new THREE.Mesh(geo, this.mats.solid); m.frustumCulled = false; this.cordMesh.set(c.id, m); } else { m.geometry.dispose(); m.geometry = geo; } if (m.parent !== b.opaque) b.opaque.add(m);
      }
    }
    for (const [id, m] of this.cordMesh) if (!live.has(id)) { m.removeFromParent(); m.geometry.dispose(); this.cordMesh.delete(id); this.cordLag.delete(id); }
  }
  private cordLag = new Map<string, { hx: number; hz: number; x: Spring; z: Spring; was: number }>();
  private trail = new Map<string, { o: THREE.Mesh; key: string }>();
  /** Glowsticks, chalk, extenders and rope: small meshes kept for as long as the host lists them. */
  private trails(view: GameView, shown: Set<RoomBuild>) {
    const live = new Set<string>();
    for (const p of view.patches) {
      if (p.kind !== 'glow' && p.kind !== 'arrow' && p.kind !== 'rope' && p.kind !== 'extender') continue; live.add(p.id); const key = `${p.kind}${p.pts?.length ?? 0}${p.on ? 1 : 0}`; let e = this.trail.get(p.id);
      if (!e || e.key !== key) {
        e?.o.geometry.dispose(); e?.o.removeFromParent(); const g = new Geo(), c = glowHue(p.hue ?? 90), hex = c.clone().lerp(new THREE.Color(1, 1, 1), 0.25).getHex();
        if (p.kind === 'glow') { g.push(0, 0.011, 0, p.yaw ?? 0, Math.PI / 2); g.paint(T.flat, hex, { em: 1, grime: 0 }).cyl(0, -0.075, 0, 0.0085, 0.0085, 0.15, 8); g.paint(T.flat, 0xd8d8d0, { gloss: 0.4 }).cyl(0, 0.075, 0, 0.0095, 0.007, 0.014, 8); g.pop(); }
        else if (p.kind === 'arrow') { g.push(0, 0.006, 0, p.yaw ?? 0); g.paint(T.flat, 0xe9e6da, { em: 0.12, gloss: 0, grime: 0 }); const bar = (x0: number, z0: number, x1: number, z1: number, w: number) => { const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * w, nz = ((x1 - x0) / l) * w; g.quad([x0 + nx, 0, z0 + nz], [x1 + nx, 0, z1 + nz], [x1 - nx, 0, z1 - nz], [x0 - nx, 0, z0 - nz], [0, 0, 1, 1], true); }; bar(0.01, 0.32, -0.01, -0.3, 0.02); bar(-0.01, -0.31, 0.17, -0.1, 0.019); bar(0, -0.3, -0.18, -0.08, 0.02); bar(0.02, 0.3, 0.004, -0.2, 0.009); g.pop(); }
        else if (p.kind === 'extender') { const on = !!p.on; g.push(0, 0, 0, p.yaw ?? 0); g.paint(T.flat, 0x3a4038, { gloss: 0.3 }).box(0, 0, 0, 0.17, 0.11, 0.12, 0.01); g.paint(T.paintmetal, 0x8a8c88, { gloss: 0.6 }).tube([[0.055, 0.1, 0], [0.055, 0.72, 0]], 0.006, 6).tube([[-0.03, 0.1, 0], [-0.1, 0.5, 0]], 0.0045, 6); g.paint(T.flat, on ? 0x7dffb0 : 0xff5a3a, { em: 1, grime: 0 }).box(-0.045, 0.065, 0.061, 0.018, 0.018, 0.004, 0).ball(0.055, 0.73, 0, 0.012, 0.012, 0.012, 8, 6); g.pop(); }
        else { const q = p.pts!, v: [number, number, number][] = []; for (let i = 0; i + 1 < q.length; i += 2) v.push([q[i]!, 0.013 + 0.004 * Math.sin(i * 1.7), q[i + 1]!]); if (v.length > 1) { g.paint(T.fabric, 0xe0762a, { gloss: 0.05, grime: 0.15 }).tube(v, 0.011, 6); } }
        const geo = g.solid.toGeometry(), o = new THREE.Mesh(geo, this.mats.solid); o.frustumCulled = false; e = { o, key }; this.trail.set(p.id, e);
      }
      const b = this.builds.get(p.room); if (b && shown.has(b)) { if (p.kind === 'rope') e.o.position.set(0, 0, 0); else e.o.position.set(p.x, 0.002 - poolDrop(b.inst, p.x, p.z, true), p.z); if (e.o.parent !== b.opaque) b.opaque.add(e.o); } else e.o.removeFromParent();
    }
    for (const [id, e] of this.trail) if (!live.has(id)) { e.o.removeFromParent(); e.o.geometry.dispose(); this.trail.delete(id); }
  }
  private fogOf(b: RoomBuild): V3 { const f = lin(b.pal.fog), k = b.hub ? 0.5 + 0.5 * this.hubPower : (b.inst.features.dark ? 0.35 : 1) * (0.22 + 0.78 * this.power) * (b.outdoor ? 1.25 : 0.9), e = b.outdoor ? 0.012 : 0.003; return [f[0] * k + e, f[1] * k + e, f[2] * k + e * 1.2]; }
  private level(l: RoomBuild['lights'][number], t: number): number {
    if (l.broken) return 0; if (!l.flicker) return 1; const f = clamp(l.flicker); if (!this.set.flicker) return 1 - f * 0.3;
    const a = n1(t * 0.7 + l.phase), burst = a > 0.62 - f * 0.25 ? 1 : 0.12, q = n1(t * 17 + l.phase * 3); return clamp(1 - f * burst * (q > 0.5 ? 0.9 : 0.15) - f * 0.1 * n1(t * 3 + l.phase));
  }
  private uniforms(view: GameView, n: Node, dl: DLight[], hands = false) {
    U.uDynL.value = -1; { const v = n.b.vol; U.uVR.value = v?.[0] ?? this.noVol; U.uVG.value = v?.[1] ?? this.noVol; U.uVB.value = v?.[2] ?? this.noVol; U.uVN.value.set(...n.b.volN, v ? 1 : 0); U.uWear.value.copy(n.b.wear); const m = (n as Node & { sm?: THREE.Matrix4 }).sm; U.uSpotK.value = m ? 1 : 0; if (m) U.uSpotM.value.copy(m); }
    const b = n.b, r = b.inst, P = n.pos, pal = b.pal, pw = b.hub ? this.hubPower : this.power, t = this.time, dark = !!r.features.dark; U.uAtlas.value = b.atlas; U.uBounce.value = b.bounce; U.uGrid.value.set(r.w, r.d, b.rows, b.gh); U.uRoom.value.set(r.w, b.h, r.d, b.outdoor ? 1 : 0);
    const lv = U.uLv.value; lv.fill(0); let sum = 0, tot = 0; const amb = lampLin(pal.light), fg = lin(pal.fog), ak = pal.ambient * (b.outdoor ? 0.42 : pal.pristine ? 0.66 : 0.12) * (dark ? 0.4 : 1) * lerp(b.hub ? 0.45 : 0.2, 1, pw), mx = b.outdoor ? 0.75 : pal.pristine ? 0.15 : 0.3;
    b.lights.forEach(l => { const v = this.level(l, t) * (l.lv === LV_STEADY && !b.hub ? pw : pw); if (l.lv < LV_THRESH) lv[l.lv] = v; const w = l.broken ? 0 : l.r + l.g + l.b; sum += v * w; tot += w; }); lv[LV_STEADY] = pw; lv[LV_THRESH] = this.pulse; U.uPower.value = tot ? sum / tot : pw;
    const mn = b.outdoor ? 0.045 : dark ? 0.032 : 0.018; // eyes adjust: even a dead room keeps its outlines
    U.uAmb.value.set(lerp(amb[0], fg[0] * 1.6, mx) * ak + mn, lerp(amb[1], fg[1] * 1.6, mx) * ak + mn * 1.05, lerp(amb[2], fg[2] * 1.6, mx) * ak + mn * 1.2);
    this.reflections(b);
    const c = b.lights.filter(l => !l.broken && l.lv < LV_STEADY).map(l => ({ l, d: l.kind === 2 ? -1 : Math.hypot(l.x - P[0], (l.y - P[1]) * 0.3, l.z - P[2]) })).sort((x, y) => x.d - y.d), far = c[this.maxL]?.d ?? Infinity; let i = 0;
    for (const { l, d } of c.slice(0, this.maxL)) { const k = lv[l.lv]! * (far === Infinity ? 1 : clamp((far - d) / (0.22 * far))); U.uLP.value[i]!.set(l.x, l.y, l.z, l.range); U.uLC.value[i]!.set(l.r * k, l.g * k, l.b * k, l.lv >= b.rows ? 0 : l.lv); U.uLA.value[i]!.set(l.ex, l.ez, l.kind, l.shade ? 1 : 0); if (n.level === 0 && l.lv === this.hero) U.uDynL.value = i; i++; } U.uNL.value = i;
    const f = this.fogOf(b), dens = pal.fogDensity * (b.outdoor ? 0.7 : 0.42) + (r.features.fog ?? 0) * 0.055 + (r.features.steam ? 0.025 : 0) + (this.hazLook === 'fog' ? this.haz * 0.13 : 0) + view.self.corruption.sanity * 0.012 * this.set.glitch; U.uFog.value.set(f[0], f[1], f[2], dens);
    const w = r.features.water; if (w && w.depth > 0.01) { U.uWDepth.value = w.depth; U.uWater.value.set(surfaceY(r)!, w.dark ? 1 : 0, w.current?.x ?? 0, w.current?.z ?? 0); const q = w.rect ?? { x: 0, z: 0, w: r.w, d: r.d }; U.uWRect.value.set(q.x, q.z, q.w / 2, q.d / 2); } else U.uWater.value.set(-99, 0, 0, 0);
    // point lights that move or come and go
    const D: (DLight & { d: number })[] = []; const push = (x: DLight) => D.push({ ...x, d: Math.hypot(x.x - P[0], x.z - P[2]) - (x.r + x.g + x.b) * 0.4 }); for (const x of dl) if (x.room === r.id) push(x);
    for (const th of b.thresholds) if (th.live) { const o = rotY(0, 0.35, th.yaw), k = this.pulse * 1.15; push({ room: r.id, x: th.x + o.x, y: 1.5, z: th.z + o.z, r: this.threshCol[0] * k, g: this.threshCol[1] * k, b: this.threshCol[2] * k, range: 6.5 }); }
    for (const d of r.doors) if (doorPassable(d)) { const o = this.builds.get(d.to!.room); if (!o) continue; const g = o.glow, k = (o.hub ? this.hubPower : this.power) * 1.1; if (g[0] + g[1] + g[2] < 0.05) continue; const p = doorPos(r, d), e = rotY(0, -0.7, wallYaw[d.wall]); push({ room: r.id, x: p.x + e.x, y: 1.7, z: p.z + e.z, r: g[0] * k, g: g[1] * k, b: g[2] * k, range: 5 }); }
    D.sort((x, y) => x.d - y.d); const nd = Math.min(MAX_D, this.set.quality === 'low' ? 4 : 8, D.length); for (let k = 0; k < nd; k++) { const x = D[k]!; U.uDP.value[k]!.set(x.x, x.y, x.z, x.range); U.uDC.value[k]!.set(x.r, x.g, x.b, 0); } U.uND.value = nd;
    // torches
    let ns = 0; const spot = (x: number, y: number, z: number, d: THREE.Vector3, k: number) => { if (ns >= 4) return; U.uSP.value[ns]!.set(x, y, z, 20); U.uSD.value[ns]!.set(d.x, d.y, d.z, 0.42); U.uSC.value[ns]!.set(1.0 * k, 0.93 * k, 0.78 * k, 0); ns++; };
    if (view.self.light && hands) { const a = U.uAmb.value; a.x += 0.05; a.y += 0.047; a.z += 0.04; } else if (view.self.light && view.self.state !== 'dead') { const d = new THREE.Vector3(0.0, -0.02, -1).normalize().applyQuaternion(n.cam.quaternion), o = new THREE.Vector3(0.18, -0.2, 0).applyQuaternion(n.cam.quaternion); spot(P[0] + o.x, P[1] + o.y, P[2] + o.z, d, 2.1); }
    for (const p of view.players) if (p.light && p.room === r.id && p.state !== 'dead' && ns < 4) { const e = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch - 0.05, p.yaw, 0, 'YXZ')); spot(p.x + e.x * 0.35, p.state === 'downed' ? 0.3 : p.crouch ? 0.85 : 1.15, p.z + e.z * 0.35, e, 0.95); } U.uNS.value = ns;
    // clip plane: only what is beyond the opening we look through
    if (n.level) { const d = r.doors[n.back]!, o = doorPos(r, d), e = rotY(0, 1, wallYaw[d.wall]); U.uClip.value.set(e.x, 0, e.z, -(e.x * o.x + e.z * o.z) + 0.001); } else U.uClip.value.set(0, 0, 0, 1);
  }
  private pooled(i: number): THREE.Mesh { return (this.fillPool[i] ??= (() => { const m = new THREE.Mesh(this.fillGeo, this.fillDark); m.frustumCulled = false; return m; })()); }
  private setFill(i: number, n: Node, d: { x: number; z: number; yaw: number }, off: number, mat: THREE.Material, to: THREE.Scene, order = 0) { const m = this.pooled(i), o = rotY(0, off, d.yaw); m.material = mat; m.scale.set(1, 1, 1); m.position.set(d.x + o.x, 0, d.z + o.z); m.rotation.y = d.yaw; m.renderOrder = order; to.add(m); void n; }
  private placeFills(n: Node) {
    let i = 0; const g = n.b.glow, w = lin(n.b.pal.wall); (this.fillDark.uniforms.uCol!.value as THREE.Vector3).set(w[0] * (g[0] * 1.2 + 0.02) * this.power, w[1] * (g[1] * 1.2 + 0.02) * this.power, w[2] * (g[2] * 1.2 + 0.02) * this.power);
    for (const f of n.fills) { const d = n.b.inst.doors[f.i]!, o = doorPos(n.b.inst, d); this.setFill(i++, n, { x: o.x, z: o.z, yaw: wallYaw[d.wall] }, -0.02, f.mode ? this.fillDark : this.fillStatic, n.b.opaque); }
    for (const t of n.b.thresholds) { const u = this.leaves.of(`${n.b.id}:${t.i}`, t.live, 0), g = Iris.gap(u, t.live); if (g >= 1) continue; if (g <= 0) { this.setFill(i++, n, t, -0.03, this.sealed, n.b.opaque); continue; } for (const s of [-1, 1]) { const at = rotY(s * (DOOR_W / 4) * (1 + g), 0, t.yaw), j = i++; this.setFill(j, n, { x: t.x + at.x, z: t.z + at.z, yaw: t.yaw }, -0.02, this.sealed, n.b.opaque); this.pooled(j).scale.x = Math.max(0.001, (1 - g) / 2); } } // two halves, drawing back into the jambs
  }
  private placeShimmer(n: Node) { let i = 0; for (const t of n.b.thresholds) if (t.live && t.i !== n.back) { const d = Math.hypot(t.x - n.pos[0], t.z - n.pos[2]); (this.shimmer.uniforms.uCol!.value as THREE.Vector3).set(...this.threshCol); this.shimmer.uniforms.uFade!.value = clamp((d - 0.25) / 1.1) * this.pulse * 0.75; this.setFill(i++, n, t, 0.03, this.shimmer, n.b.trans, 2); break; } }
  private placeGhost(n: Node) {
    const g = this.ghost; if (!g || !n.b.hub || n.level) return; const gk = g.itemId + this.itemRev; if (this.ghostId !== gk) { this.ghostId = gk; const o: THREE.Object3D = g.itemId === 'dig' ? new THREE.Mesh(new THREE.BoxGeometry(DIG + 0.3, 2.84, DIG + 0.3).translate(0, 1.43, 0), this.mats.ghost) : itemMesh(g.itemId, this.mats); o.traverse(q => { if ((q as THREE.Mesh).isMesh) { (q as THREE.Mesh).material = this.mats.ghost; q.frustumCulled = false; } }); this.ghostObj = new THREE.Group(); this.ghostObj.add(o); const v: number[] = [], G = BUILD_GRID; for (let i = -4; i <= 4; i++) for (const [a, b, c, d] of [[i, -4, i, 4], [-4, i, 4, i]] as const) { const w = 0.006, h = a === c; v.push(...(h ? [a * G - w, 0, b * G, a * G + w, 0, b * G, a * G + w, 0, d * G, a * G - w, 0, b * G, a * G + w, 0, d * G, a * G - w, 0, d * G] : [a * G, 0, b * G - w, c * G, 0, b * G + w, c * G, 0, b * G - w, a * G, 0, b * G - w, a * G, 0, b * G + w, c * G, 0, b * G + w])); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); const gm = new THREE.Mesh(gg, this.mats.ghostGrid); gm.frustumCulled = false; gm.name = 'grid'; this.ghostObj.add(gm); }
    const o = this.ghostObj!; o.position.set(g.x, 0.012 + (g.y ?? 0), g.z); o.children[0]!.rotation.y = g.rot; o.children[0]!.position.y = g.itemId === 'dig' ? 0 : hangY(furnitureProp(g.itemId), n.b.h); (this.mats.ghost.uniforms.uCol!.value as THREE.Vector3).set(...(g.valid ? [0.25, 0.9, 0.55] : [1.0, 0.16, 0.1]) as V3); n.b.trans.add(o);
  }
  private sky(n: Node) {
    const p = n.b.pal, f = this.fogOf(n.b), u = this.mats.sky.uniforms, k = p.wallTex === 'siding' ? 1 : p.wallTex === 'rock' || p.floorTex === 'snow' ? 2 : p.wallTex === 'brick' || p.wallTex === 'concrete' ? 3 : 0; (u.uSky!.value as THREE.Vector4).set(k, k === 3 ? 0.5 : 1, 0, 0); (u.uSkyTop!.value as THREE.Vector3).set(f[0] * 0.18 + 0.001, f[1] * 0.2 + 0.0015, f[2] * 0.28 + 0.003); (u.uSkyLow!.value as THREE.Vector3).set(f[0] * 1.05, f[1] * 1.05, f[2] * 1.1);
    const S = p.sky, sv = u.uSun!.value as THREE.Vector4; sv.w = 0;
    if (S) { // daylight has colours of its own; it fails with everything else when the threshold does
      const q = 0.15 + 0.85 * this.power, a = lin(S.top), l = lin(S.low); (u.uSky!.value as THREE.Vector4).set({ plain: 0, mountains: 4, dunes: 5, pillars: 6 }[S.far], S.stars ?? 0, 0, 0); (u.uSkyTop!.value as THREE.Vector3).set(a[0] * q, a[1] * q, a[2] * q); (u.uSkyLow!.value as THREE.Vector3).set(l[0] * q, l[1] * q, l[2] * q);
      if (S.sun) { const d = sunDir(S.sun), c = lin(S.sun.color); sv.set(d[0], d[1], d[2], q); (u.uSunC!.value as THREE.Vector3).set(...c); }
    }
    u.uYaw!.value = 0; // each outdoor room shares one horizon; doors keep it continuous only when rooms are not rotated
  }

  // ------------------------------------------------------------------ moving things
  private attach(f: Figure, view: GameView, shown: Set<RoomBuild>, room: string, x: number, z: number, y: number, yaw: number, scale: number, both = true) {
    const b = this.builds.get(room); if (b) y -= poolDrop(b.inst, x, z); f.mesh.removeFromParent(); f.twin.removeFromParent(); f.hold?.removeFromParent(); if (!b || !shown.has(b)) return false;
    f.mesh.position.set(x, y, z); f.mesh.rotation.set(0, yaw, 0); f.mesh.scale.setScalar(scale); b.opaque.add(f.mesh); if (f.hold) { f.mesh.updateMatrixWorld(); b.opaque.add(f.hold); }
    if (both) for (const d of b.inst.doors) { if (!doorPassable(d)) continue; const o = doorPos(b.inst, d), dx = x - o.x, dz = z - o.z; if (Math.hypot(dx, dz) > 1.1 * scale) continue; const dest = view.rooms.get(d.to!.room), db = dest && this.builds.get(dest.id); if (!db || !shown.has(db) || !dest.doors[d.to!.door]) continue; const t = portalTransform(b.inst, d.i, dest, d.to!.door), p = t.apply(x, z); f.twin.position.set(p.x, y, p.z); f.twin.rotation.set(0, yaw + t.dyaw, 0); f.twin.scale.setScalar(scale); db.opaque.add(f.twin); break; }
    return true;
  }
  private dropBeast(id: string) { const b = this.beasts.get(id); if (b) { b.c.dispose(); this.beasts.delete(id); } }
  private near(view: GameView, shown: Set<RoomBuild>, room: string, x: number, z: number, reach: number): { b: RoomBuild; x: number; z: number; dyaw: number } | null {
    const b = this.builds.get(room); if (!b) return null; for (const d of b.inst.doors) { if (!doorPassable(d)) continue; const o = doorPos(b.inst, d); if (Math.hypot(x - o.x, z - o.z) > reach) continue; const dest = view.rooms.get(d.to!.room), db = dest && this.builds.get(dest.id); if (!db || !shown.has(db) || !dest.doors[d.to!.door]) continue; const t = portalTransform(b.inst, d.i, dest, d.to!.door), p = t.apply(x, z); return { b: db, x: p.x, z: p.z, dyaw: t.dyaw }; } return null;
  }
  /** Two people on one load face each other across it, as long as neither has turned right away. */
  private mate(view: GameView, p: GameView['players'][number]): { yaw: number; gap: number; size: { w: number; h: number; d: number } } | null {
    if (!p.carrying && !p.carryHelper) return null; let best: { x: number; z: number; item: string } | null = null, bd = 4.3; const see = (room: string, x: number, z: number, item: string | null, helper: boolean) => { const it = p.carrying ?? item, d = Math.hypot(x - p.x, z - p.z); if (room === p.room && it && (p.carrying ? helper : !!item) && d < bd && d > 0.2) { bd = d; best = { x, z, item: it }; } };
    for (const q of view.players) if (q.id !== p.id && q.state === 'alive') see(q.room, q.x, q.z, q.carrying, q.carryHelper); see(view.pose.room, view.pose.x, view.pose.z, view.self.carrying?.itemId ?? null, false);
    const b = best as { x: number; z: number; item: string } | null; if (!b) return null; const yaw = Math.atan2(-(b.x - p.x), -(b.z - p.z)); if (Math.abs(wrapAngle(yaw - p.yaw)) > 1.4) return null; return { yaw, gap: bd, size: propDef(furnitureProp(b.item)) };
  }
  /** Draw a clothed, animated body. False while the art for it is not in memory. */
  private dressed(view: GameView, shown: Set<RoomBuild>, id: string, o: { room: string; x: number; z: number; yaw: number; pitch: number; wear: string[] | undefined; look: GameView['self']['look'] | undefined; t: number; dt: number; crouch: boolean; state: string; act: string | null; swing: number; camera: boolean; id: boolean; carrying: string | null; hands: string | null; light: boolean; hiding: boolean; talking: number; wrong?: boolean; up?: number; using?: string | undefined; emote?: EmoteView | undefined; /** whoever has the other end of the same load: which way they are, how far, how big it is */ mate?: { yaw: number; gap: number; size: { w: number; h: number; d: number } } | null; /** on the other end of someone's load */ lift?: boolean }): boolean {
    const models = wearModels(o.wear); if (!Person.ready(o.look, models)) return false; let w = this.folk.get(id); if (!w) { w = { p: new Person(glb(bodyFile(o.look))!, glb('characters/anims.glb')!, this.mats), x: o.x, z: o.z, room: o.room, vf: 0, vs: 0, face: 0, faceK: 0 }; this.folk.set(id, w); }
    const p = w.p; p.dress(o.look, models); if (w.room === o.room && o.dt > 0) { const v = rotY((o.x - w.x) / o.dt, (o.z - w.z) / o.dt, -o.yaw); if (Math.hypot(v.x, v.z) < 9) { w.vf = -v.z; w.vs = -v.x; } } w.x = o.x; w.z = o.z; w.room = o.room;
    const used = o.using && /^(drink|eat|read|bandage)$/.test(o.act ?? '') ? o.using : null; p.grip(o.carrying ? null : used ?? o.hands ?? (o.camera ? 'item.tool.camera' : o.light ? 'item.tool.flashlight' : null), o.carrying, n => itemMesh(n, this.mats), this.itemRev);
    const whole = (!!o.emote && !emoteDef(o.emote.id)?.walk) || !!o.mate; if (whole) w.face = o.emote?.yaw ?? o.mate!.yaw; w.faceK += ((whole ? 1 : 0) - w.faceK) * (1 - Math.exp(-o.dt * 7)); const yaw = o.yaw + wrapAngle(w.face - o.yaw) * w.faceK;
    const b = this.builds.get(o.room), y = (b ? -poolDrop(b.inst, o.x, o.z, false, o.up ?? 0) : 0) + (o.up ?? 0); p.root.removeFromParent(); p.twin.removeFromParent(); const vis = !!b && shown.has(b); p.root.position.set(o.x, y, o.z); p.root.rotation.y = yaw;
    const D = o.carrying ? propDef(furnitureProp(o.carrying)) : null, E = D ?? o.mate?.size ?? null, end = !!o.mate && !!E && E.w > E.d, len = E ? (end ? E.w : E.d) : 0, haul = E ? { w: end ? E.d : E.w, d: len, h: E.h, turn: end, mate: !!o.mate, z: o.mate ? clamp(o.mate.gap / 2 - len / 2, 0.3, 0.52) : 0.35 } : o.lift ? { w: 0.8, d: 0.5, h: 0.5, z: 0.35, turn: false, mate: true } : null;
    p.pose({ t: o.t, dt: o.dt, vf: w.vf, vs: w.vs, crouch: o.crouch, state: o.state, pitch: o.pitch, act: o.act, using: o.using ?? null, swing: o.swing, camera: o.camera, id: o.id, light: o.light, hiding: o.hiding, talking: o.talking, wrong: o.wrong, yaw, item: used ?? o.hands, haul, up: o.up ?? 0, emote: o.emote });
    if (haul && p.hold) { const s = (w.sway ??= { p: new Spring(6.5, 0.32), r: new Spring(6, 0.32), v: w.vf, yaw }), h = Math.max(o.dt, 1e-3), k = 1 / Math.max(0.7, Math.sqrt(haul.w * haul.d + haul.h)); s.p.to(clamp((w.vf - s.v) / h, -9, 9) * 0.016 * k + 0.012 * Math.sin(o.t * 1.7), o.dt); s.r.to(clamp((wrapAngle(yaw - s.yaw) / h) * 0.03 * k, -0.14, 0.14) + w.vs * 0.012, o.dt); s.v = w.vf; s.yaw = yaw; p.hold.rotation.x += s.p.x; p.hold.rotation.z += s.r.x; p.hold.position.y -= Math.abs(s.p.x) * 0.1; } else delete w.sway;
    if (!vis) return true; b.opaque.add(p.root); const nb = this.near(view, shown, o.room, o.x, o.z, 1.1); if (nb) { p.placeTwin(nb.x, y, nb.z, yaw + nb.dyaw); nb.b.opaque.add(p.twin); } return true;
  }
  /** A creature with a real model. The footage effects ride on top and back off when you film it. */
  private beast(view: GameView, shown: Set<RoomBuild>, e: GameView['entities'][number], look: ReturnType<typeof lookOf>, t: number, dt: number, clear: boolean, st: boolean, seed: number, out: DLight[]): boolean {
    const own = !!creatureEntry(e.def), as = own ? e.def : look.like ?? e.def, g = creatureGlb(as), en = creatureEntry(as); let w = this.beasts.get(e.id); if (w && w.def !== e.def) { this.dropBeast(e.id); w = undefined; } if (!g || !en?.clips?.idle) return false; if (!w) { w = { c: new Beast(g, en, this.mats, e.def, !!look.lit), def: e.def }; this.beasts.set(e.id, w); }
    const c = w.c, d = e.room === view.pose.room ? Math.hypot(e.x - this.eye.x, e.z - this.eye.z) : 9, prox = clamp(1 - d / 7), dead = e.state === 'dead', gs = this.set.glitch, b = this.builds.get(e.room); c.root.removeFromParent(); c.twin.removeFromParent();
    for (let i = this.blows.length - 1; i >= 0; i--) { const q = this.blows[i]!; if (q.id === e.id && !q.felt && this.time >= q.at) { q.felt = true; if (q.kind !== 'stop') c.mover.hit(q.dx, q.dz, q.power, t, q.kind === 'kill'); else c.mover.hit(q.dx, q.dz, q.power * 0.3, t, false); } }
    for (let i = this.landed.length - 1; i >= 0; i--) { const q = this.landed[i]!; if (q.room === e.room && Math.hypot(q.x - e.x, q.z - e.z) < 1.3 && !dead) { this.landed.splice(i, 1); c.mover.strike(t); } }
    if (!b || !shown.has(b)) return true;
    const sc = (en.scale ?? 1) * (own ? 1 : look.like ? look.scale || 1 : en.height || !look.scale || look.shape === 'leviathan' ? 1 : look.scale), def = entityDef(e.def), P = view.pose, y = -poolDrop(b.inst, e.x, e.z);
    c.pose({ e, t, dt, scale: sc, y, prey: preyOf(e, { room: P.room, x: P.x, z: P.z, eye: P.eye, up: view.self.state === 'alive' }, view.players, this.prey), reach: def?.attackRange ?? 1.5, every: def?.attackCooldown ?? 1.3, calm: !st }, d);
    const gl = dead ? 0 : clamp((e.heat * 0.22 + prox * 0.2) * (clear ? 0.1 : 1)) * gs; c.u.uGl.value.set(gl * (n1(t * 5 + e.phase) > 0.55 ? 1 : 0.25), 0, seed + (hashString(e.id) % 50), 1); c.u.uRim.value.set(0.75, 0.82, 0.9, clear ? 0.7 : 0.25); c.u.uEmK.value = dead ? 0 : look.shape === 'grin' ? 1 : 0.8; const rc = this.recoil(e.id); if (rc) c.u.uRim.value.set(2.2, 0.55, 0.4, 0.75 + rc.k); if (look.like && !own) c.u.uTint.value.set(look.tint);
    if (look.lit) { const l = lin(look.tint), k = look.lit.k * (dead ? Math.max(0.12, 1 - c.mover.sinceState * 0.6) : 0.92 + 0.08 * n1(t * 9 + e.phase)); c.u.uLit.value.set(l[0] * k, l[1] * k, l[2] * k, look.lit.hollow ?? 0); if (!dead) out.push({ room: e.room, x: e.x, y: 1.2 * sc, z: e.z, r: l[0] * k * 0.7, g: l[1] * k * 0.7, b: l[2] * k * 0.7, range: 5 }); }
    b.opaque.add(c.root); const nb = this.near(view, shown, e.room, e.x, e.z, 0.9 * Math.max(1, sc * c.mover.body.hip)); if (nb) { c.placeTwin(nb.x, c.root.position.y, nb.z, nb.dyaw); nb.b.opaque.add(c.twin); }
    if (en.light && !dead) { const L = en.light, k = (L.intensity ?? 0.5) * 0.9, col = lin(parseInt((L.color ?? '#ffffff').slice(1), 16)), a = L.at ?? [0, 1.5, 0.2], q = rotY(-a[0]! * sc, -a[2]! * sc, e.yaw); out.push({ room: e.room, x: e.x + q.x, y: a[1]! * sc, z: e.z + q.z, r: col[0] * k, g: col[1] * k, b: col[2] * k, range: (L.range ?? 3) * 1.4 }); } return true;
  }
  private setHold(f: Figure, id: string | null) { const k = id ?? ''; if (f.holdId === k) return; f.hold?.removeFromParent(); f.hold = id ? itemMesh(id, this.mats) : null; if (f.hold) f.hold.matrixAutoUpdate = false; f.holdId = k; }
  private populate(view: GameView, shown: Set<RoomBuild>, dt: number): DLight[] {
    const out: DLight[] = [], t = this.time, g = this.set.glitch, st = this.set.flicker, seed = Math.floor(this.tick * (st ? 9 : 1.2)) % 997, clear = view.self.camera; for (const b of shown) b.opaque.userData.n = 0;
    // players
    const alive = new Set<string>(); const person = (id: string, map: Map<string, Figure>, hue: number) => { let f = map.get(id); if (!f) { f = newPlayerFigure(this.mats); map.set(id, f); } hueColor(hue, f.u.uTint.value); return f; };
    for (const p of view.players) {
      if (p.id === view.self.id) continue; alive.add(p.id);
      if (p.hiding && p.state === 'alive') { const w = this.folk.get(p.id), f = this.people.get(p.id); if (w) { w.p.root.removeFromParent(); w.p.twin.removeFromParent(); w.x = p.x; w.z = p.z; w.vf = w.vs = 0; } if (f) { f.dispose(); this.people.delete(p.id); } continue; } // inside it, out of sight
      if (this.dressed(view, shown, p.id, { room: p.room, x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, wear: p.wear, look: p.look, t, dt, crouch: p.crouch, state: p.state, act: p.act, swing: p.swing, camera: p.camera, id: p.idShown > t, carrying: p.carrying, lift: p.carryHelper, hands: p.carryHelper ? null : p.hands, light: p.light && !p.carryHelper, hiding: p.hiding, talking: p.talking, up: p.y ?? 0, using: p.using, emote: p.emote, mate: this.mate(view, p) })) { const old = this.people.get(p.id); if (old) { old.dispose(); this.people.delete(p.id); } continue; }
      const f = person(p.id, this.people, p.hue), hold = p.carrying ?? (p.camera ? null : p.hands) ?? (p.light ? 'item.tool.flashlight' : null); this.setHold(f, hold); const mo = hold ? itemModel(hold) : null, carry = !!p.carrying;
      posePerson(f, { t, dt, moving: p.moving, crouch: p.crouch, state: p.state, pitch: p.pitch, carrying: carry, camera: p.camera, light: p.light, held: !!p.hands, long: mo?.hold === 'long' && !carry, swing: p.swing, id: p.idShown > t }); f.solve();
      if (!this.attach(f, view, shown, p.room, p.x, p.z, p.y ?? 0, p.yaw, 1)) continue; f.u.uGl.value.set(0, 0, seed, 1); f.u.uRim.value.set(1, 1, 1, 0.12);
      if (f.hold) { const m = f.hold.matrix; if (carry) { const d = propDef(furnitureProp(p.carrying!)); m.makeTranslation(0, 0.62, -(0.35 + d.d / 2)); m.premultiply(f.mesh.matrixWorld); } else { const L = new THREE.Matrix4(), gun = mo!.hold === 'gun', up = mo!.lay && !gun; L.makeRotationX(gun ? Math.PI / 2 * 0.9 : up ? -0.35 : 0.8); L.setPosition(0.23, up || gun ? 0.86 : 0.8, -0.03); if (p.light && !p.hands) { L.makeRotationX(-Math.PI * 0.95); L.setPosition(0.23, 0.86, -0.02); } m.multiplyMatrices(f.world[HAND_R]!, L); m.premultiply(f.mesh.matrixWorld); } f.hold.matrixWorldNeedsUpdate = true; }
    }
    if (this.out.k > 0) { const P = view.pose, S = view.self; alive.add(S.id); this.dressed(view, shown, S.id, { room: P.room, x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, wear: S.wear, look: S.look, t, dt, crouch: P.crouch, state: S.state, act: null, swing: -9, camera: false, id: false, carrying: null, hands: S.hands?.itemId ?? null, light: S.light, hiding: false, talking: 0, up: P.y, emote: S.emote }); const me = this.folk.get(S.id); if (me && !this.out.shows) { me.p.root.removeFromParent(); me.p.twin.removeFromParent(); } }
    for (const [id, w] of this.folk) if (!alive.has(id) && !id.startsWith('e:')) { w.p.dispose(); this.folk.delete(id); }
    for (const [id, f] of this.people) if (!alive.has(id)) { f.dispose(); this.people.delete(id); }
    // entities
    const seen = new Set<string>(); for (const e0 of view.entities) {
      const rc = this.recoil(e0.id), e = rc ? { ...e0, x: e0.x + rc.dx * 0.2 * rc.k + Math.sin(t * 90) * 0.02 * rc.k, z: e0.z + rc.dz * 0.2 * rc.k } : e0;
      seen.add(e.id); const mask = !!e.disguise && e.state !== 'dead' && e.state !== 'hunting', L0 = lookOf(e.def);
      if (mask && this.dressed(view, shown, `e:${e.id}`, { room: e.room, x: e.x, z: e.z, yaw: e.yaw, pitch: 0, wear: e.disguise!.wear, look: e.disguise!.look, t, dt, crouch: false, state: 'alive', act: null, swing: -9, camera: false, id: false, carrying: null, hands: null, light: false, hiding: false, talking: 0, wrong: true })) { this.dropBeast(e.id); continue; }
      const eh = this.folk.get(`e:${e.id}`); if (eh) { eh.p.dispose(); this.folk.delete(`e:${e.id}`); } if (!mask && this.beast(view, shown, e0, L0, t, dt, clear, st, seed, out)) { const old = this.ents.get(e.id); if (old) { old.dispose(); this.ents.delete(e.id); } continue; }
      const dis = e.disguise && e.state !== 'dead' && e.state !== 'hunting', key = dis ? 'face' : e.def; let f = this.ents.get(e.id); if (f && ((f as Figure & { k?: string }).k !== key)) { f.dispose(); f = undefined; } if (!f) { f = dis ? newPlayerFigure(this.mats) : newEntityFigure(e.def, this.mats); (f as Figure & { k?: string }).k = key; this.ents.set(e.id, f); } if (dis) hueColor(e.disguise!.hue, f.u.uTint.value);
      const look = lookOf(e.def), sc = look.scale || 1, mv = Number.isNaN(f.px) ? 0 : Math.hypot(e.x - f.px, e.z - f.pz) / Math.max(dt, 1e-3); f.px = e.x; f.pz = e.z; if (mv < 12) f.v += (mv - f.v) * Math.min(1, dt * 7);
      if (dis) { posePerson(f, { t, dt, moving: f.v > 3.2 ? 2 : f.v > 0.25 ? 1 : 0, crouch: false, state: 'alive', pitch: 0, carrying: false, camera: false, light: false, held: false, long: false, swing: -9, id: false, wrong: 1 }); f.solve(); }
      else { for (let i = this.landed.length - 1; i >= 0; i--) { const q = this.landed[i]!; if (q.room === e.room && Math.hypot(q.x - e.x, q.z - e.z) < 1) { this.landed.splice(i, 1); f.strikeAt = t; } } const rb = this.builds.get(e.room); if (rb && shown.has(rb)) { poseEntity(f, e, t, Math.min(dt, 0.1), f.v / sc); f.solve(); } }
      const same = e.room === view.pose.room, d = same ? Math.hypot(e.x - this.eye.x, e.z - this.eye.z) : 9, prox = clamp(1 - d / 9), dead = e.state === 'dead', gl = dead ? 0.02 : clamp((dis ? e.heat * 0.25 : 0.05 + e.heat * 0.45 + prox * 0.4) * (clear ? 0.12 : 1)) * g; f.u.uGl.value.set(gl, clear ? 1 : 0, seed + (hashString(e.id) % 50), 1); f.u.uRim.value.set(0.75, 0.82, 0.9, dis ? 0.12 : clear ? 1.1 : 0.5); f.u.uEmK.value = dead ? 0 : look.shape === 'grin' ? 1.25 : 1; if (rc) { f.u.uRim.value.set(2.2, 0.55, 0.4, 0.75 + rc.k); f.u.uGl.value.x = Math.min(1, gl + rc.k * 0.4 * g); }
      const fl = look.shape === 'moth' || look.shape === 'swarm', ey = dis ? 0 : fl ? 1.35 * (1 - sc) : look.shape === 'leviathan' ? Math.max(-0.5 * sc, 1.3 - 1.17 * sc) : 0; f.u.uDark.value = dis ? 1 : clear ? 0.8 : 0.5;
      if (look.shape === 'puddle' || look.shape === 'window') f.u.uGl.value.x *= 0.3; if (look.shape === 'grin') { f.u.uRim.value.w = 0; f.u.uEmK.value = dead ? 0 : 0.5; }
      if (!this.attach(f, view, shown, e.room, e.x, e.z, ey, e.yaw, dis ? 1 : sc)) continue; const gw = look.shape === 'grin' ? 0.15 : look.glow ?? (look.shape === 'leviathan' ? 0.7 : look.shape === 'window' ? 0.5 : 0); if (gw && !dead && !dis) { const c = look.shape === 'leviathan' ? lin(0xbfffe0) : look.shape === 'window' ? lin(0xe0bc68) : look.shape === 'grin' ? lin(0xe8f2ff) : lin(look.tint), o = rotY(0, look.shape === 'leviathan' ? -1.9 * sc : -0.5, e.yaw); out.push({ room: e.room, x: e.x + o.x, y: look.shape === 'leviathan' ? 1.7 * sc : 1.4, z: e.z + o.z, r: c[0] * gw, g: c[1] * gw, b: c[2] * gw, range: 5 }); }
    }
    for (const id of this.beasts.keys()) if (!seen.has(id)) this.dropBeast(id); for (const [id, w] of this.folk) if (id.startsWith('e:') && !seen.has(id.slice(2))) { w.p.dispose(); this.folk.delete(id); }
    if (this.landed.length) this.landed = this.landed.filter(q => t - q.at < 0.25);
    for (const [id, f] of this.ents) if (!seen.has(id)) { f.dispose(); this.ents.delete(id); }
    // things on the floor
    const gs = new Set<string>(), old = new Set<string>(); for (const id of view.rooms.keys()) if (this.loose.known(id, t)) old.add(id); for (const i of view.ground) { gs.add(i.id); const key = (i.cache ? 'cache' : i.itemId) + this.itemRev; let o = this.grounds.get(i.id); if (!o || o.key !== key) { o?.o.removeFromParent(); const h = hashString(i.id), m = itemModel(i.itemId), n = new THREE.Group(); if (i.cache) n.add(new THREE.Mesh(cacheModel(), this.mats.solid)); else { const q = itemMesh(i.itemId, this.mats); const bx = q.userData.box as THREE.Box3 | undefined; if (bx) { if (bx.max.y - bx.min.y > 2.2 * (bx.max.x - bx.min.x) && !/extinguisher|lantern|jug/.test(i.itemId)) { q.rotation.x = Math.PI / 2; q.position.y = bx.max.z; } else q.position.y = -bx.min.y; } else if (m.lay) { q.rotation.set(Math.PI / 2, 0, 0); q.position.y = 0.03; } else if (m.hold === 'gun') { q.rotation.z = Math.PI / 2; const g = m.solid; if (g && !g.boundingBox) g.computeBoundingBox(); q.position.y = -(g?.boundingBox?.min.x ?? -0.03); } n.add(q); if (i.count > 1 && !i.itemId.startsWith('furniture.')) { const q2 = q.clone(); q2.position.x += 0.11; q2.position.z += 0.05; q2.rotation.y += 0.8; n.add(q2); } } n.userData.yaw = (h % 628) / 100; const isNew = !o; o = { o: n, key }; this.grounds.set(i.id, o); if (isNew && old.has(i.room) && !i.cache) { const b = this.builds.get(i.room), hand = this.handOf(view, i.room, i.x, i.z, 4.5)?.(), fell = view.entities.find(e => e.room === i.room && e.state === 'dead' && Math.hypot(e.x - i.x, e.z - i.z) < 1.6); this.loose.start(i.id, fell ? { x: fell.x, y: 0.55, z: fell.z } : hand ?? { x: i.x, y: 0.35, z: i.z }, { x: i.x, y: b ? topAt(standing(view, b.inst), i.x, i.z) : 0, z: i.z }, t, i.itemId.startsWith('furniture.')); } }
      const b = this.builds.get(i.room); if (b && shown.has(b)) { this.loose.put(i.id, o.o, i.x, 0.004 + topAt(standing(view, b.inst), i.x, i.z) - poolDrop(b.inst, i.x, i.z, true), i.z, t, o.o.userData.yaw as number); if (o.o.parent !== b.opaque) b.opaque.add(o.o); if (i.cache) out.push({ room: i.room, x: i.x, y: 0.6, z: i.z, r: 0.35, g: 0.27, b: 0.13, range: 2.6 }); } else o.o.removeFromParent(); }
    for (const p of view.patches) { const f = st ? 0.75 + 0.25 * n1(t * 11 + p.x) : 0.85; if (p.kind === 'fire') out.push({ room: p.room, x: p.x, y: 0.7, z: p.z, r: 2.1 * f, g: 0.85 * f, b: 0.2 * f, range: 8 }); else if (p.kind === 'salt') out.push({ room: p.room, x: p.x, y: 0.4, z: p.z, r: 1 * f, g: 0.4 * f, b: 0.12 * f, range: p.r + 2.5 }); else if (p.kind === 'beacon') { const k = 0.55 + 0.25 * Math.sin(t * 2.2); out.push({ room: p.room, x: p.x, y: 1.2, z: p.z, r: TEAL[0] * k, g: TEAL[1] * k, b: TEAL[2] * k, range: 6.5 }); } else if (p.kind === 'glow') { const c = glowHue(p.hue ?? 90), k = 1.7 + 0.1 * Math.sin(t * 1.3 + p.x * 7); out.push({ room: p.room, x: p.x, y: 0.22, z: p.z, r: c.r * k, g: c.g * k, b: c.b * k, range: 5.5 }); } else if (p.kind === 'extender' && p.on) { const k = (t % 2) < 0.18 ? 0.5 : 0.12; out.push({ room: p.room, x: p.x, y: 0.4, z: p.z, r: 0.3 * k, g: 1 * k, b: 0.55 * k, range: 3 }); } else if (p.kind === 'gas') out.push({ room: p.room, x: p.x, y: 0.8, z: p.z, r: 0.1, g: 0.14, b: 0.03, range: p.r + 1 }); }
    for (const p of view.patches) if (p.kind === 'beacon' || p.kind === 'cake' || p.kind === 'noise') { const k = `patch:${p.id}`, id = p.kind === 'beacon' ? 'item.tool.beacon' : p.kind === 'cake' ? 'item.tech.party_cake' : 'item.tech.noisemaker'; let o = this.grounds.get(k); gs.add(k); if (!o) { o = { o: itemMesh(id, this.mats), key: id }; if (p.kind === 'beacon') o.o.scale.setScalar(1.5); this.grounds.set(k, o); const f = old.has(p.room) && this.handOf(view, p.room, p.x, p.z, 16)?.(); if (f) this.loose.start(k, f, { x: p.x, y: 0, z: p.z }, t, false); } const b = this.builds.get(p.room); if (b && shown.has(b)) { this.loose.put(k, o.o, p.x, 0.004, p.z, t, 0); b.opaque.add(o.o); } }
    for (const [id, o] of this.grounds) if (!gs.has(id)) { this.grounds.delete(id); const room = [...shown].find(b => b.opaque === o.o.parent)?.id, to = room ? this.handOf(view, room, o.o.position.x, o.o.position.z, 3.2) : null; if (to) this.loose.take(id, o.o, t, to); else o.o.removeFromParent(); }
    this.loose.update(t);
    this.trails(view, shown); this.cords(view, shown, dt); this.moving(view, shown, dt);
    for (const f of this.flashes) { const k = this.set.flicker ? f.life / f.max : 0.25 * (f.life / f.max); if (f.kind !== 'smoke') out.push({ ...f, r: f.r * k, g: f.g * k, b: f.b * k }); }
    if (st) for (const b of shown) for (const s of b.sparks) if (n1(t * 6 + s.x * 9) > 0.78) out.push({ room: b.id, x: s.x, y: 0.2, z: s.z, r: 0.7, g: 0.8, b: 1.1, range: 2.5 });
    return out;
  }
  private fx(view: GameView, n: Node, sp: Sprites) {
    const b = n.b, id = b.id, t = this.time, st = this.set.flicker, pw = b.hub ? this.hubPower : this.power; sp.begin();
    for (const l of b.lights) if (l.halo && !l.broken) { const k = this.level(l, t) * pw, m = Math.max(l.r, l.g, l.b, 0.01), w = l.halo * 1.15; sp.add(0, l.x, l.y, l.z, w, w, [l.r / m, l.g / m, l.b / m], 0.42 * k * Math.min(1.3, m)); if (b.outdoor && l.y > 3) sp.add(5, l.x, l.y / 2 - 0.1, l.z, 2.6, l.y, [l.r / m, l.g / m, l.b / m], 0.045 * k, Math.PI); }
    for (const f of b.fires) for (let i = 0; i < 9; i++) { const a = i * 2.4, q = Math.sqrt(i / 9) * 0.2, h = 0.62 - q * 1.3; sp.add(2, f.x + Math.cos(a) * q, f.y + 0.08 + h * 0.47, f.z + Math.sin(a) * q, h * 0.9, h, [1, 0.8, 0.6], 0.7, 0, i * 3.7 + f.x); }
    for (const s of b.steam) { const u = (t * 0.06 + s.s) % 1; sp.add(1, s.x + Math.sin(t * 0.1 + s.s * 9) * 0.5, s.y + u * 0.9, s.z, s.s * (1 + u * 0.5), s.s, [0.42, 0.45, 0.45], 0.2 * Math.sin(u * Math.PI) * (0.3 + 0.7 * pw), 0, s.s * 7); }
    for (const th of b.thresholds) if (th.live) { const o = rotY(0, 0.18, th.yaw); sp.add(0, th.x + o.x, DOOR_H + 0.2, th.z + o.z, 2.4, 1.5, this.threshCol, 0.2 * this.pulse); for (let i = 0; i < 5; i++) { const u = (t * 0.22 + i * 0.2) % 1, q = rotY(Math.sin(i * 7.7 + t * 0.4) * 0.72, 0.1 + 0.25 * u, th.yaw); sp.add(0, th.x + q.x, 0.1 + u * 2.1, th.z + q.z, 0.07, 0.07, this.threshCol, 0.7 * Math.sin(u * Math.PI) * this.pulse); } }
    if (st) for (const s of b.sparks) { const k = n1(t * 6 + s.x * 9); if (k > 0.78) for (let i = 0; i < 6; i++) { const u = (t * 4 + i * 0.17) % 1, a = i * 1.9 + Math.floor(t * 4); sp.add(3, s.x + Math.cos(a) * u * 0.3, 0.05 + u * 0.35 - u * u * 0.4 + 0.05, s.z + Math.sin(a) * u * 0.3, 0.035, 0.09, [2.2, 1.9, 1.3], 1 - u, a); } }
    const lead = b.hub && view.base ? itemDef(view.self.hands?.itemId ?? '')?.cable : undefined; if (lead) { // everything the held cord could go into lights up: sockets green, machines amber
      const B = view.base!, c = view.self.cord, m = c && B.furniture.find(q => q.uid === c.uid), e = m ?? (c && B.outlets.find(q => q.id === c.uid)), near = (q: { x: number; z: number }) => !e || Math.hypot(q.x - e.x, q.z - e.z) <= lead.length, a = 0.45 + 0.2 * Math.sin(t * 4);
      if (!c || m) for (const o of B.outlets) if (near(o) && plugsIn(B.furniture, B.outlets, o.id) < OUTLET_PLUGS[o.kind]) sp.add(0, o.x, o.kind === 'wall' ? 0.33 : (o.y ?? 0) + 0.08, o.z, 0.45, 0.45, [0.5, 1.2, 0.8], a);
      if (!m) for (const q of B.furniture) { const d = itemDef(q.itemId)?.furniture; if (!q.cable && (d?.draw || d?.generation || d?.capacity) && near(q)) sp.add(0, q.x, 0.7, q.z, 0.9, 0.9, [1.3, 0.8, 0.3], a * 0.8); }
    }
    for (const p of view.patches) {
      if (p.room !== id) continue; const r = Math.max(0.3, p.r), end = clamp((p.until - t) / 1.2);
      if (p.kind === 'fire') { const m = Math.min(22, Math.round(8 + r * r * 8)); for (let i = 0; i < m; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / m) * r * 0.85, h = (0.75 + 0.35 * Math.sin(i * 5.1)) * (1.1 - (q / r) * 0.45); sp.add(2, p.x + Math.cos(a) * q, h * 0.47, p.z + Math.sin(a) * q, h * 0.95, h, [1, 0.75, 0.5], 0.42 * end, 0, i * 3.7); } sp.add(1, p.x, 1.5, p.z, r * 1.7, 1.6, [0.05, 0.045, 0.04], 0.35 * end, 0, 3); sp.add(0, p.x, 0.5, p.z, r * 3, r * 2.4, [1, 0.45, 0.12], 0.16 * end); }
      else if (p.kind === 'glow') { const c = glowHue(p.hue ?? 90); sp.add(0, p.x, 0.05, p.z, 0.55, 0.4, [c.r, c.g, c.b], 0.4); } else if (p.kind === 'extender') { if (p.on && t % 2 < 0.2) sp.add(0, p.x, 0.72, p.z, 0.4, 0.4, [0.4, 1.3, 0.8], 0.8); }
      else if (p.kind === 'gas') for (let i = 0; i < 12; i++) { const a = i * 2.4 + t * 0.12, q = Math.sqrt((i + 0.5) / 12) * r * 0.8; sp.add(1, p.x + Math.cos(a) * q, 0.45 + 0.4 * Math.sin(i * 3 + t * 0.4) + 0.3, p.z + Math.sin(a) * q, r * 0.95, r * 0.75, [0.33, 0.38, 0.1], 0.75 * end, i, i * 5.3); }
      else if (p.kind === 'salt') { sp.add(4, p.x, 0.03, p.z, r * 2, r * 2, [1.5, 0.55, 0.14], 0.8 * end, 0, 2); for (let i = 0; i < 10; i++) { const u = (t * 0.5 + i * 0.137) % 1, a = i * 2.4; sp.add(0, p.x + Math.cos(a) * r * 0.8, u * 0.9, p.z + Math.sin(a) * r * 0.8, 0.06, 0.06, [1.5, 0.6, 0.15], (1 - u) * end); } }
      else if (p.kind === 'beacon') { const u = (t * 0.45) % 1; sp.add(5, p.x, 1.6, p.z, 0.75, 3.2, TEAL, 0.5); sp.add(4, p.x, 0.03, p.z, (0.4 + u * 3) * 1.6, (0.4 + u * 3) * 1.6, TEAL, 0.5 * (1 - u)); sp.add(0, p.x, 0.36, p.z, 0.9, 0.9, TEAL, 0.55 + 0.2 * Math.sin(t * 2.2)); }
      else if (p.kind === 'noise') { const u = (t * 1.6) % 1; sp.add(4, p.x, 0.03, p.z, 0.4 + u * 1.8, 0.4 + u * 1.8, [0.9, 0.8, 0.5], 0.35 * (1 - u)); } else if (p.kind === 'cake') sp.add(0, p.x, 0.2, p.z, 0.8, 0.8, [1, 0.72, 0.35], 0.35);
    }
    for (const g of view.ground) if (g.cache && g.room === id) { sp.add(0, g.x, 0.3, g.z, 1.3, 1.1, [1, 0.8, 0.42], 0.22 + 0.06 * Math.sin(t * 1.7)); sp.add(5, g.x, 0.9, g.z, 0.3, 1.8, [1, 0.8, 0.42], 0.14); }
    for (const p of view.players) if (p.light && p.room === id && p.state !== 'dead' && p.id !== view.self.id) { const e = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch - 0.05, p.yaw, 0, 'YXZ')), y = p.state === 'downed' ? 0.3 : p.crouch ? 0.85 : 1.15, to = Math.pow(Math.max(0, -(e.x * (p.x - n.pos[0]) + e.z * (p.z - n.pos[2])) / Math.max(0.3, Math.hypot(p.x - n.pos[0], p.z - n.pos[2]))), 3); const hb = this.folk.get(p.id)?.p.bone('attach_hand_r'), h0 = hb ? hb.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(p.x + e.x * 0.3, y, p.z + e.z * 0.3); sp.add(0, h0.x + e.x * 0.14, h0.y + e.y * 0.14, h0.z + e.z * 0.14, 0.18 + to * 0.55, 0.18 + to * 0.55, [1, 0.93, 0.78], 0.4 + to * 0.6); for (let i = 1; i < 7; i++) { const q = 0.4 + i * 0.42; sp.add(0, p.x + e.x * q, y + e.y * q, p.z + e.z * q, 0.24 + i * 0.27, 0.24 + i * 0.27, [1, 0.93, 0.78], 0.065 / (1 + i * 0.18)); } }
    for (const e of view.entities) if (e.room === id && e.state !== 'dead' && !e.disguise && !this.beasts.has(e.id)) { const L = lookOf(e.def), s = L.scale || 1, f = rotY(0, -1, e.yaw); if (L.shape === 'grin') { for (let i = 0; i < 6; i++) sp.add(6, e.x + Math.sin(i * 2.1 + t * 0.6) * 0.18, 0.5 + i * 0.22, e.z + Math.cos(i * 2.1 + t * 0.5) * 0.18, 0.85, 0.95, [0.004, 0.004, 0.005], 0.62, 0, i * 3 + Math.floor(t * 8) * 0.13); sp.add(0, e.x + f.x * 0.16, 1.52 * s, e.z + f.z * 0.16, 0.95, 0.62, [0.85, 0.92, 1], 0.05 + 0.07 * e.heat); } else if (L.shape === 'leviathan') { const q = rotY(0, -1.67 * s, e.yaw); sp.add(0, e.x + q.x, 1.94 * s, e.z + q.z, 1.7 * s, 1.7 * s, [0.55, 1, 0.8], 0.6 + 0.15 * Math.sin(t * 1.4)); } else if (L.shape === 'wraith') for (let i = 0; i < 4; i++) sp.add(6, e.x + Math.sin(i * 2 + t) * 0.2, 0.3 + i * 0.3, e.z + Math.cos(i * 2 + t) * 0.2, 1, 0.9, [0.012, 0.014, 0.016], 0.35, 0, i * 4); else if (L.shape === 'window') sp.add(0, e.x + f.x * 0.1, 1.5, e.z + f.z * 0.1, 2.2, 2.4, [0.9, 0.68, 0.32], 0.12); }
    for (const r of this.wakes.rings) if (r.room === id) { const a = t - r.t; if (a < 0 || a > 1.6) continue; const k = 1 - a / 1.6, L = U.uAmb.value, g = 0.05 + (L.x + L.y + L.z) * 0.35; for (let i = 0; i < 2; i++) { const s = 0.25 + (a - i * 0.16) * 1.35; if (s > 0.25) sp.add(4, r.x, r.y + 0.012, r.z, s * 2, s * 2, [0.75 * g, 0.9 * g, 0.92 * g], r.k * k * k * (i ? 0.35 : 0.6)); } }
    // soft contact shadows for everything that is not baked into the room
    for (const p of view.players) if (p.room === id && p.id !== view.self.id) { const s = p.state === 'alive' ? 0.95 : 1.7; sp.add(7, p.x, 0.012, p.z, s, s, [0, 0, 0], 0.6); }
    if (this.out.shows && view.pose.room === id) sp.add(7, view.pose.x, 0.012, view.pose.z, 0.95, 0.95, [0, 0, 0], 0.6 * this.out.k);
    for (const e of view.entities) if (e.room === id) { const L = lookOf(e.def); if (L.shape === 'puddle' || L.shape === 'window' || L.shape === 'grin') continue; const s = (L.shape === 'spider' || L.shape === 'limbs' ? 1.9 : L.shape === 'leviathan' ? 3.4 : L.shape === 'quadruped' ? 1.5 : 0.95) * (L.scale || 1); sp.add(7, e.x, 0.012, e.z, s, s, [0, 0, 0], L.shape === 'moth' || L.shape === 'swarm' ? 0.3 : 0.65); }
    for (const g of view.ground) if (g.room === id) { const s = g.itemId.startsWith('furniture.') || g.cache ? 1.2 : 0.42; sp.add(7, g.x, 0.011, g.z, s, s, [0, 0, 0], 0.5); }
    for (const q of this.blows) if (q.room === id && t >= q.at) { const a = t - q.at, u = Math.min(1, a / (q.kind === 'kill' ? 0.75 : 0.5)), soft = q.kind === 'hit' || q.kind === 'kill', n = Math.round((soft ? 8 : 7) * (0.6 + q.power) * (q.kind === 'kill' ? 1.8 : 1));
      if (a < 0.09) sp.add(0, q.x, q.y, q.z, 0.35 + q.power * 0.35, 0.35 + q.power * 0.35, soft ? [1.6, 0.9, 0.7] : [2, 1.8, 1.4], (st ? 0.9 : 0.35) * (1 - a / 0.09));
      for (let i = 0; i < n; i++) { const an = q.seed + i * 2.4, sp0 = 0.5 + n1(q.seed + i) * 1.3, vx = Math.cos(an) * sp0 * 0.7 + q.dx * (soft ? 1.1 : -1), vz = Math.sin(an) * sp0 * 0.7 + q.dz * (soft ? 1.1 : -1), vy = 0.6 + n1(q.seed * 3 + i) * 1.8, x = q.x + vx * a, z = q.z + vz * a, y = Math.max(0.03, q.y + vy * a - 4.6 * a * a); if (soft) sp.add(1, x, y, z, 0.13 + u * 0.08, 0.13 + u * 0.08, [0.42, 0.05, 0.035], 1 - u * u, an, i); else sp.add(3, x, y, z, 0.03, 0.08, [2, 1.7, 1.2], (st ? 1 : 0.4) * Math.max(0, 1 - a * 4), an); }
      if (soft) sp.add(1, q.x + q.dx * a * 0.5, q.y, q.z + q.dz * a * 0.5, 0.35 + u * 0.7, 0.35 + u * 0.7, [0.34, 0.07, 0.05], 0.6 * (1 - u), q.seed, 5); }
    for (const f of this.flashes) if (f.room === id) { const u = 1 - f.life / f.max; if (f.kind === 'muzzle') sp.add(0, f.x, f.y, f.z, 0.8, 0.8, [3, 2, 1], (st ? 1 : 0.2) * (1 - u)); else if (f.kind === 'smoke') for (let i = 0; i < 5; i++) sp.add(1, f.x + Math.sin(i * 2) * u * 0.5, f.y - 0.1 + Math.cos(i * 3) * u * 0.3, f.z + Math.cos(i * 2) * u * 0.5, 0.4 + u * 1.3, 0.4 + u * 1.3, [0.5, 0.5, 0.46], 0.45 * (1 - u), i, i * 3); else for (let i = 0; i < 12; i++) { const a = i * 2.4, q = u * (f.kind === 'burst' ? 1.6 : 0.7); sp.add(3, f.x + Math.cos(a) * q, f.y + u * 0.8 * Math.sin(i * 1.3) - u * u * 0.9, f.z + Math.sin(a) * q, 0.05, 0.13, [2.4, 1.6, 0.7], 1 - u, a); } }
    if (!n.level && this.qual > 0 && !n.b.outdoor) { const N = this.qual > 1 ? 130 : 70, B = 6; for (let i = 0; i < N; i++) { const h = (k: number) => { const q = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return q - Math.floor(q); }, w = (v: number, c: number) => c + ((((v - c) % B) + B * 1.5) % B) - B / 2; const x = w(h(1) * B + t * 0.03 * (h(4) - 0.5) + Math.sin(t * 0.2 + i) * 0.15, n.pos[0]), y = ((h(2) * 3 - t * 0.015 * (0.5 + h(5))) % 3 + 3) % 3, z = w(h(3) * B + t * 0.03 * (h(6) - 0.5) + Math.cos(t * 0.17 + i * 2) * 0.15, n.pos[2]); if (y > b.h || Math.abs(x) > b.inst.w / 2 || Math.abs(z) > b.inst.d / 2) continue; const s = 0.007 + 0.008 * h(7); sp.add(8, x, y, z, s, s, [1, 0.97, 0.9], 0.9); } }
    sp.end(n.pos);
  }

  // ------------------------------------------------------------------ queries
  private eyeFor(view: GameView) { const p = view.pose; return { x: p.x, y: p.eye - poolDrop(view.rooms.get(p.room), p.x, p.z, false, p.y), z: p.z }; }
  pick(view: GameView, reach: number) { return pickRay(view, this.eyeFor(view), reach); }
  floorPoint(view: GameView) {
    const r = view.rooms.get(view.pose.room), p = view.pose; if (!r || r.floorId !== 'hub') return null; const cp = Math.cos(p.pitch), dy = Math.sin(p.pitch); let t = dy < -0.02 ? -p.eye / dy : 6 / Math.max(0.2, cp); t = Math.min(t, 6 / Math.max(0.2, cp)); const x = p.x - Math.sin(p.yaw) * cp * t, z = p.z - Math.cos(p.yaw) * cp * t; return { x: clamp(x, -r.w / 2 + 0.05, r.w / 2 - 0.05), z: clamp(z, -r.d / 2 + 0.05, r.d / 2 - 0.05) };
  }
}
export { createPreview } from './preview.ts';
const glowHue = (h: number) => new THREE.Color().setHSL((h % 360) / 360, 0.95, 0.55);
export function createRenderer(canvas: HTMLCanvasElement): IRenderer { return new Renderer(canvas); }
