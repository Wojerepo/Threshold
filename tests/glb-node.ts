/** Reads a creature model without a browser: skeleton and clips only, pictures left out. */
import { readFileSync } from 'node:fs';
// @ts-ignore three lives in the client package, and its types do not come with it by path
import * as THREE_ from '../packages/client/node_modules/three/build/three.module.js';
// @ts-ignore
import { GLTFLoader } from '../packages/client/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
// @ts-ignore
import { MeshoptDecoder } from '../packages/client/node_modules/three/examples/jsm/libs/meshopt_decoder.module.js';
export const THREE: any = THREE_; type GLTF = any;
export const ART = new URL('../packages/client/public/art/', import.meta.url);
export async function readGlb(file: string): Promise<GLTF> {
  const b = readFileSync(new URL(file, ART)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n).toString()), bin = b.subarray(20 + n);
  delete j.images; delete j.textures; delete j.samplers; j.materials = (j.materials ?? []).map((m: { name?: string }) => ({ name: m.name })); j.extensionsUsed = (j.extensionsUsed ?? []).filter((e: string) => !/texture|materials/i.test(e)); j.extensionsRequired = (j.extensionsRequired ?? []).filter((e: string) => !/texture|materials/i.test(e));
  let s = Buffer.from(JSON.stringify(j)); s = Buffer.concat([s, Buffer.alloc((4 - (s.length % 4)) % 4, 0x20)]); const h = Buffer.alloc(20); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + s.length + bin.length, 8); h.writeUInt32LE(s.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  const all = Buffer.concat([h, s, bin]), g = new GLTFLoader(); g.setMeshoptDecoder(MeshoptDecoder); await MeshoptDecoder.ready;
  const r = await g.parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength) as ArrayBuffer, ''); r.scene.traverse((o: any) => { if ((o as { isBone?: boolean }).isBone) o.name = o.name.replace(/_\d+$/, ''); }); r.scene.updateMatrixWorld(true); return r;
}
