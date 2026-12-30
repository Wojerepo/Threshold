/** A procedural item on a clear background, for looking at its shape and for making inventory pictures. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { itemModel } from '../items.ts';
import { mid } from '../pbr.ts';

let gl: THREE.WebGLRenderer | null = null, env: THREE.Texture | null = null;
const KIND: [number, number, number][] = [[mid('steel'), 0.85, 0.34], [mid('metal'), 0.35, 0.5], [mid('wood'), 0, 0.5], [mid('fabric'), 0, 0.95], [mid('rubber'), 0, 0.85], [mid('cardboard'), 0, 0.9]];
function meshOf(geo: THREE.BufferGeometry): THREE.Group {
  const o = new THREE.Group(), P = geo.attributes.position!, N = geo.attributes.aNor!, C = geo.attributes.aCol!, M = geo.attributes.aMat!, ix = geo.index!, by = new Map<number, number[]>();
  const col = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) for (let k = 0; k < 3; k++) { const c = C.getComponent(i, k) * 1.0; col[i * 3 + k] = c * c; nor[i * 3 + k] = N.getComponent(i, k); }
  const raw = M.array as Uint8Array; for (let i = 0; i < ix.count; i += 3) { const l = raw[ix.getX(i) * M.itemSize]!; let a = by.get(l); if (!a) by.set(l, (a = [])); a.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)); }
  for (const [l, tris] of by) { const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(tris); const k = KIND.find(q => q[0] === l) ?? [0, 0, 0.55]; o.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: k[1]!, roughness: k[2]! }))); } return o;
}
/** `yaw` and `pitch` of the camera round it, `roll` of the thing itself, in degrees. */
export function itemPicture(id: string, o: { yaw?: number; pitch?: number; roll?: number; w?: number; h?: number; bg?: number; type?: string; lie?: boolean; pad?: number } = {}): string {
  const w = o.w ?? 512, h = o.h ?? 256; if (!gl) { gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.95; env = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.03).texture; } gl.setSize(w, h, false); if (o.bg === undefined) gl.setClearColor(0, 0); else gl.setClearColor(o.bg, 1);
  const sc = new THREE.Scene(); sc.environment = env; sc.environmentIntensity = 0.75; const m = meshOf(itemModel(id).solid!), spin = new THREE.Group(); if (o.lie) m.rotation.x = Math.PI / 2; spin.add(m); const D = Math.PI / 180, ya = (o.yaw ?? 0) * D, pi = (o.pitch ?? 0) * D;
  const dir = new THREE.Vector3(Math.sin(ya) * Math.cos(pi), Math.sin(pi), Math.cos(ya) * Math.cos(pi)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20); sc.add(spin); cam.position.copy(dir).multiplyScalar(5); cam.lookAt(0, 0, 0); cam.rotateZ((o.roll ?? 0) * D); cam.updateMatrixWorld();
  const b = new THREE.Box3(), v = new THREE.Vector3(); spin.updateMatrixWorld(true); spin.traverse(q => { const g = (q as THREE.Mesh).geometry; if (!g) return; const p = g.attributes.position!; for (const i of [...(g.index!.array as Uint32Array)]) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(q.matrixWorld).applyMatrix4(cam.matrixWorldInverse)); });
  const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = Math.max(s.x / w, s.y / h) * (o.pad ?? 1.06); cam.left = c.x - (k * w) / 2; cam.right = c.x + (k * w) / 2; cam.top = c.y + (k * h) / 2; cam.bottom = c.y - (k * h) / 2; cam.updateProjectionMatrix();
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6), rim = new THREE.DirectionalLight(0xbcd4f0, 1.6); const at = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(cam.quaternion); key.position.copy(at(-1, 1.6, 1.4)); rim.position.copy(at(1.5, 0.6, -0.8)); sc.add(key, rim); gl.render(sc, cam); return gl.domElement.toDataURL(o.type ?? 'image/webp', 0.9);
}
