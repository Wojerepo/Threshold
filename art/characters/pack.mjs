// Packs a raw GLB: meshopt geometry (positions stay float so every file shares the same inverse bind matrices), webp textures.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { statSync } from 'node:fs';
const req = createRequire(process.env.ART_NODE + '/x.js'); const imp = async n => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await imp('@gltf-transform/extensions'), fn = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [, , a, b] = process.argv, doc = await io.read(a), anim = doc.getRoot().listAnimations().length > 0;
if (!anim) {
  await doc.transform(fn.reorder({ encoder: MeshoptEncoder, target: 'size' }), fn.quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|WEIGHTS|JOINTS)/, patternTargets: /^NORMAL/, quantizeNormal: 9, quantizeTexcoord: 14, quantizeWeight: 8, cleanup: false }));
  for (const [slots, q] of [[/baseColor|emissive/, 84], [/normal/, 88], [/metallic|occlusion/, 80]]) await doc.transform(fn.textureCompress({ encoder: sharp, targetFormat: 'webp', slots, quality: q, effort: 80 }));
} else await doc.transform(fn.resample({ tolerance: 2e-4 }));
await doc.transform(fn.prune({ keepLeaves: true, keepAttributes: true, keepSolidTextures: true }), fn.dedup());
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod[anim ? 'FILTER' : 'QUANTIZE'] });
await io.write(b, doc); let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += p.getIndices().getCount() / 3;
console.log(b.split('/').pop(), (statSync(b).size / 1024).toFixed(0) + ' KB', t ? t + ' tris' : '', doc.getRoot().listTextures().map(x => x.getName() + ':' + (x.getImage().length / 1024 | 0)).join(' '));
