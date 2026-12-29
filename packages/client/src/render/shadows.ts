/** Two real-time shadow maps: the player's torch, and the strongest lamp nearby. */
import * as THREE from 'three';
import { U, type Materials } from './materials.ts';

const target = (n: number) => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, depthBuffer: true, generateMipmaps: false }); };
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Shadows {
  private spot: THREE.WebGLRenderTarget; private lamp: THREE.WebGLRenderTarget; private cam = new THREE.PerspectiveCamera(56, 1, 0.12, 22); private down = new THREE.PerspectiveCamera((2 * Math.atan(3.7) * 180) / Math.PI, 1, 0.05, 20); private key = '';
  constructor(private gl: THREE.WebGLRenderer, private mats: Materials) { this.spot = target(512); this.lamp = target(512); U.uSpot.value = this.spot.depthTexture; U.uDynS.value = this.lamp.depthTexture; this.down.up.set(0, 0, -1); this.prime(); }
  /** Depth textures only exist on the GPU once their target has been bound. */
  private prime() { for (const t of [this.spot, this.lamp]) { this.gl.setRenderTarget(t); this.gl.clear(true, true, false); } this.gl.setRenderTarget(null); }
  size(q: number) { const n = q > 1 ? 1024 : 512; if (this.spot.width === n) return; this.spot.dispose(); this.lamp.dispose(); this.spot = target(n); this.lamp = target(n); U.uSpot.value = this.spot.depthTexture; U.uDynS.value = this.lamp.depthTexture; this.key = ''; this.prime(); }
  private put(s: THREE.Scene, c: THREE.Camera) { s.overrideMaterial = this.mats.depth; this.gl.render(s, c); s.overrideMaterial = null; }
  /** Scenes with the torch pose expressed in each scene's own space. Returns the lookup matrix per scene. */
  torch(list: { scene: THREE.Scene; pos: THREE.Vector3; quat: THREE.Quaternion }[]): THREE.Matrix4[] {
    const t = this.spot; this.gl.setRenderTarget(t); this.gl.clear(true, true, false); const c = this.cam;
    return list.map(e => { c.position.copy(e.pos); c.quaternion.copy(e.quat); c.updateMatrixWorld(); this.put(e.scene, c); return new THREE.Matrix4().multiplyMatrices(BIAS, c.projectionMatrix).multiply(c.matrixWorldInverse); });
  }
  /** Re-drawn only when the lamp or the room changed, or something is moving under it. */
  fixture(scene: THREE.Scene, key: string, moving: boolean, x: number, y: number, z: number) {
    if (key === this.key && !moving) return; this.key = moving ? '' : key; const c = this.down; c.position.set(x, y, z); c.lookAt(x, y - 1, z); c.updateMatrixWorld(); this.gl.setRenderTarget(this.lamp); this.gl.clear(true, true, false); this.put(scene, c);
  }
  dispose() { this.spot.dispose(); this.lamp.dispose(); }
}
