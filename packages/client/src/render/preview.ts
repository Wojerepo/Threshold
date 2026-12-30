/** The figure on the equipment screen: the same body, clothes and clips as in the field, lit in a corner of the shelter. */
import * as THREE from 'three';
import type { Look } from '@threshold/shared';
import type { UIDeps } from '../contracts.ts';
import type { Materials, SkinUniforms } from './materials.ts';
import { Person, bodyFile, wearModels } from './people.ts';
import { glb, image, manifests } from './art.ts';
import { itemFile } from './items.ts';

type Preview = ReturnType<NonNullable<UIDeps['createPreview']>>;
/** Plain physically based materials: this canvas has its own context and cannot use the room renderer's. */
class Plain {
  private maps = new Map<THREE.Texture, THREE.Texture>();
  private copy(t: THREE.Texture | null, srgb = false) { if (!t) return null; let c = this.maps.get(t); if (!c) { c = t.clone(); c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; c.anisotropy = 4; c.needsUpdate = true; this.maps.set(t, c); } return c; }
  make(src: THREE.MeshStandardMaterial, tint?: THREE.Color): THREE.MeshStandardMaterial { const m = src.clone(); m.map = this.copy(src.map, true); m.normalMap = this.copy(src.normalMap); m.roughnessMap = this.copy(src.roughnessMap); m.metalnessMap = this.copy(src.metalnessMap); m.aoMap = null; m.emissiveMap = this.copy(src.emissiveMap, true); if (tint) m.color.multiply(tint); m.envMapIntensity = 0.7; return m; }
  textured = (src: THREE.MeshStandardMaterial, o: { skin?: SkinUniforms } = {}) => this.make(src, o.skin?.uTint.value) as unknown as THREE.ShaderMaterial;
  drop = (m: THREE.Material) => { m.dispose(); };
  dispose() { for (const t of this.maps.values()) t.dispose(); this.maps.clear(); }
}
export function createPreview(canvas: HTMLCanvasElement): Preview {
  if (manifests.ready && !manifests.characters) throw new Error('no character art');
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.5; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.setClearColor(0x0b0a08, 1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 0.1, 20), stand = new THREE.Group(), mats = new Plain(); scene.add(stand); scene.fog = new THREE.Fog(0x0b0a08, 4.6, 8);
  const key = new THREE.SpotLight(0xffd9a8, 58, 9, 0.6, 0.7), rim = new THREE.SpotLight(0x9fc4d8, 42, 9, 0.7, 0.8), fill = new THREE.PointLight(0xffb27a, 9, 8), amb = new THREE.HemisphereLight(0x8a8f92, 0x4a3a28, 1.9); key.position.set(-1.7, 3.0, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; rim.position.set(1.7, 2.5, -1.5); fill.position.set(1.8, 1.0, 2.4); for (const l of [key, rim]) { l.target.position.set(0, 1.0, 0); scene.add(l.target); } scene.add(key, rim, fill, amb);
  const wall = new THREE.MeshStandardMaterial({ color: 0x6a655c, roughness: 0.95 }), ground = new THREE.MeshStandardMaterial({ color: 0x5a564e, roughness: 0.9 }), back = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), wall), floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), ground); back.position.set(0, 2.5, -1.9); floor.rotation.x = -Math.PI / 2; floor.position.z = 1; back.receiveShadow = floor.receiveShadow = true; scene.add(back, floor);
  let dead = false, backed = false; const surfaces = () => { if (backed || !manifests.materials) return; backed = true; for (const [n, m, w, h] of [['concrete_wall_stained', wall, 9, 5], ['concrete_floor_stained', ground, 9, 7]] as const) { const e = manifests.materials[n]; if (!e) continue; void image(e.col.includes('/') ? e.col : `materials/${e.col}`, 1024).then(im => { if (!im || dead) return; const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / e.metres, h / e.metres); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; m.map = t; m.color.set(0xb0a898); m.needsUpdate = true; }); } };
  let person: Person | null = null, body = '', want: { wear: string[]; look: Look; hands: string | null } | null = null, t = 0, yaw = 0.35, held = '', item: THREE.Object3D | null = null;
  const update = () => {
    if (!want || !Person.ready(want.look, wearModels(want.wear))) return; if (!person || body !== want.look.body) { person?.dispose(); person = new Person(glb(bodyFile(want.look))!, glb('characters/anims.glb')!, mats as unknown as Materials); body = want.look.body; stand.add(person.root); held = ''; item = null; }
    person.dress(want.look, wearModels(want.wear)); person.root.traverse(o => { if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true; });
    if (held !== (want.hands ?? '')) { const f = want.hands ? itemFile(want.hands) : null, g = f ? glb(f, 3) : null; if (want.hands && f && !g) return; item?.removeFromParent(); held = want.hands ?? ''; item = null; if (g && !want.hands!.startsWith('furniture.')) { item = new THREE.Group(); for (const p of g.parts) { const m = new THREE.Mesh(p.geo, mats.make(p.mat)); m.applyMatrix4(p.matrix); m.castShadow = true; item.add(m); } person.bone('attach_hand_r')?.add(item); person.hold = item; } }
  };
  return {
    set(wear, look, hands) { want = { wear, look, hands }; }, rotate(d) { yaw += d; },
    frame(dt) {
      if (dead) return; t += dt; surfaces(); update(); const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height, r = Math.min(globalThis.devicePixelRatio || 1, 2); if (!w || !h) return; if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { gl.setPixelRatio(r); gl.setSize(w, h, false); }
      cam.aspect = w / h; const fit = Math.max(1, 0.46 / cam.aspect); cam.position.set(0, 1.12, 4.9 * fit); cam.lookAt(0, 0.93, 0); cam.updateProjectionMatrix(); (scene.fog as THREE.Fog).near = 5.4 * fit; (scene.fog as THREE.Fog).far = 9 * fit;
      if (person) { person.root.rotation.y = Math.PI + yaw; person.pose({ t, dt, vf: 0, vs: 0, crouch: false, state: 'alive', pitch: 0.04, act: null, swing: -9, camera: false, id: false, item: item ? held : null, light: false, hiding: false, talking: 0 }); } gl.render(scene, cam);
    },
    dispose() { dead = true; person?.dispose(); mats.dispose(); gl.dispose(); },
  };
}
