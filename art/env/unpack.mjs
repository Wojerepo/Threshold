// node unpack.mjs outDir a.glb b.glb ... : decode meshopt so Blender can read our final files
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const req = createRequire((process.env.ART_NODE ?? process.cwd()) + '/x.js'), imp = async n => import(pathToFileURL(req.resolve(n)).href);
const { NodeIO } = await imp('@gltf-transform/core'), { ALL_EXTENSIONS } = await imp('@gltf-transform/extensions'), { dequantize } = await imp('@gltf-transform/functions'), { MeshoptDecoder } = await imp('meshoptimizer'); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), [, , out, ...files] = process.argv;
for (const f of files) { const d = await io.read(f); await d.transform(dequantize()); for (const e of d.getRoot().listExtensionsUsed()) if (/meshopt|quantiz/i.test(e.extensionName)) e.dispose(); await io.write(out + '/' + f.split('/').pop(), d); }
