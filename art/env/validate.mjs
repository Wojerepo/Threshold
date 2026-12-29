// npx tsx art/env/validate.mjs : parse every env GLB with the game's own three.js GLTFLoader + meshopt; check bounds, tris, manifests
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire(new URL('../../packages/client/package.json', import.meta.url)), imp = p => import(pathToFileURL(req.resolve(p)).href);
globalThis.self = globalThis; globalThis.createImageBitmap ??= async () => ({ width: 1, height: 1, close() {} });
const THREE = await imp('three'), { GLTFLoader } = await imp('three/examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await imp('three/examples/jsm/libs/meshopt_decoder.module.js');
const A = new URL('../../packages/client/public/art/', import.meta.url), J = p => JSON.parse(readFileSync(new URL(p, A))), loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); THREE.ImageBitmapLoader.prototype.load = function (u, ok) { ok({ width: 1, height: 1, close() {} }); };
let bad = 0, n = 0; for (const dir of ['props', 'items']) for (const f of readdirSync(new URL(dir, A)).filter(x => x.endsWith('.glb'))) try {
  const b = readFileSync(new URL(`${dir}/${f}`, A)), g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''), box = new THREE.Box3().setFromObject(g.scene), s = box.getSize(new THREE.Vector3()); let maps = 0, m = 0, t = 0;
  g.scene.traverse(o => { if (o.isMesh) { m++; t += (o.geometry.index?.count ?? 0) / 3; if (o.material.map && o.material.normalMap && o.material.roughnessMap) maps++; } }); n++;
  if (!maps || !(s.x > 0) || t > 12500 || m > 5 || (dir === 'props' && (Math.abs(box.min.y) > .02 && !/lamp|lights/.test(f)))) { console.log('CHECK', dir, f, 'meshes', m, 'pbr', maps, 'tris', t, s.toArray().map(v => +v.toFixed(2)), 'y0', box.min.y.toFixed(3)); }
} catch (e) { bad++; console.log('BAD', f, String(e).slice(0, 200)); }
for (const [k, v] of Object.entries(J('props/props.json'))) for (const f of v) if (!existsSync(new URL('props/' + f, A))) { bad++; console.log('missing', k, f); }
for (const [k, v] of Object.entries(J('items/items.json'))) if (!existsSync(new URL('items/' + v.file, A))) { bad++; console.log('missing', k); }
for (const [k, v] of Object.entries(J('materials/materials.json'))) for (const x of ['col', 'nrm', 'orm']) if (!existsSync(new URL('materials/' + v[x], A))) { bad++; console.log('missing', k, x); }
for (const v of Object.values(J('materials/decals/decals.json'))) if (!existsSync(new URL('materials/' + v.col, A))) { bad++; console.log('missing decal', v.col); }
for (const f of J('hdri/hdri.json')) if (!existsSync(new URL('hdri/' + f, A))) { bad++; console.log('missing hdri', f); }
console.log(n, 'glbs loaded,', bad, 'problems');
