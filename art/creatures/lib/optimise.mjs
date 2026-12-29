// node optimise.mjs <dir with node_modules> in.glb out.glb
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const [, , nd, a, b] = process.argv; const rq = createRequire(nd + '/x.js'); const im = (n) => import(pathToFileURL(rq.resolve(n)).href);
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await im('meshoptimizer');
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(a);
await d.transform(F.resample({ tolerance: 2e-4 }), F.dedup(), F.prune({ keepLeaves: true, keepAttributes: true }), F.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeTexcoord: 13 }));
await io.write(b, d);
