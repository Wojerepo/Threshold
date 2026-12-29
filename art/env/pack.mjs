// node pack.mjs in.glb out.glb [maxTris] [texSize]: simplify, webp, meshopt.   ART_NODE = folder with node_modules
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { statSync } from 'node:fs';
const req = createRequire((process.env.ART_NODE ?? process.cwd()) + '/x.js'), imp = async n => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), fn = await imp('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await imp('meshoptimizer'), sharp = (await imp('sharp')).default; await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [, , a, b, max = '1e9', size = '1024'] = process.argv, doc = await io.read(a), count = () => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
await doc.transform(fn.weld(), fn.dedup()); const t0 = count(); if (t0 > +max) for (const e of [.002, .008, .03]) { if (count() > +max * 1.15) await doc.transform(fn.simplify({ simplifier: MeshoptSimplifier, ratio: +max / count(), error: e })); }
const G = process.env.GRADE ? JSON.parse(process.env.GRADE) : null; // [saturation, r, g, b]
if (G) { const seen = new Set(); for (const m of doc.getRoot().listMaterials()) { const t = m.getBaseColorTexture(); if (!t || seen.has(t)) continue; seen.add(t); const im = sharp(t.getImage()), md = await im.metadata(), k = G.slice(1); t.setImage(new Uint8Array(await im.modulate({ saturation: G[0] }).linear(md.hasAlpha ? [...k, 1] : k, md.hasAlpha ? [0, 0, 0, 0] : [0, 0, 0]).png().toBuffer())).setMimeType('image/png'); } }
for (const m of doc.getRoot().listMaterials()) { m.setNormalScale(1); if (m.getAlphaMode() === 'BLEND' && !/glass/.test(m.getName())) { m.setAlphaMode('MASK'); m.setAlphaCutoff(.4); } }
for (const [slots, q] of [[/baseColor|emissive/, 78], [/normal/, 78], [/metallic|occlusion/, 66]]) await doc.transform(fn.textureCompress({ encoder: sharp, targetFormat: 'webp', slots, quality: q, effort: 60, resize: [+size, +size] }));
await doc.transform(fn.prune(), fn.dedup(), fn.meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 })); await io.write(b, doc);
console.log(b.split('/').pop(), (statSync(b).size / 1024 | 0) + 'KB', Math.round(t0) + '->' + Math.round(count()) + ' tris', doc.getRoot().listMaterials().length + ' mats');
