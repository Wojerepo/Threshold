"""Cycles contact sheet of final GLBs. python3 sheet_models.py out.jpg cell_metres cols file.glb ...   (a 1.78 m grey figure stands in the first cell if cell >= 2)"""
import sys, os, math, subprocess, bpy
from mathutils import Vector, Matrix
out, cell, cols, files = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]; T = '/tmp/claude-0/s/887428217987/scratchpad/art/work/un'; os.makedirs(T, exist_ok=True)
subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'unpack.mjs'), T, *files], check=True, env={**os.environ, 'ART_NODE': os.environ.get('ART_NODE', '/tmp/claude-0/s/887428217987/scratchpad/art/node')})
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; rows = math.ceil((len(files) + (cell >= 2)) / cols); fit = cell < 0; cell = abs(cell)
def put(objs, i):
    x, y = (i % cols) * cell, (i // cols) * cell * 1.05
    for o in objs:
        if o.parent is None: o.matrix_world = Matrix.Translation((x, y, 0)) @ o.matrix_world
i = 0
if cell >= 2:
    for r, h, z in ((.17, .85, .425), (.24, .6, 1.15), (.1, .24, 1.65)): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(0, 0, z)); put([bpy.context.object], 0)
    i = 1
for f in files:
    b = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=T + '/' + os.path.basename(f)); new = [o for o in bpy.data.objects if o not in b]; ms = [o for o in new if o.type == 'MESH' and o.data.materials]; [bpy.data.objects.remove(o) for o in new if o.type == 'MESH' and o not in ms and o.name.startswith('Ico')]; new = [o for o in bpy.data.objects if o not in b]
    bpy.context.view_layer.update(); p = [o.matrix_world @ Vector(c) for o in ms for c in o.bound_box]; lo = min(v.z for v in p)
    if fit: s = cell * .8 / max(max(v[a] for v in p) - min(v[a] for v in p) for a in range(3)); m = Matrix.Scale(s, 4) @ Matrix.Translation((-sum(v.x for v in p) / len(p), 0, -lo)); [setattr(o, 'matrix_world', m @ o.matrix_world) for o in new if o.parent is None]
    elif lo < 0 : [setattr(o, 'matrix_world', Matrix.Translation((0, 0, -lo)) @ o.matrix_world) for o in new if o.parent is None]
    bpy.context.view_layer.update(); put(new, i); i += 1
bpy.ops.mesh.primitive_plane_add(size=400); g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .115, .1, 1); g.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; bpy.context.object.data.materials.append(g)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; n = w.node_tree; e = n.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../packages/client/public/art/hdri/industrial.hdr')); n.links.new(e.outputs[0], n.nodes['Background'].inputs[0]); n.nodes['Background'].inputs[1].default_value = .9
W, H = cols * cell, rows * cell * 1.05; bpy.ops.object.light_add(type='SUN', rotation=(math.radians(50), math.radians(-25), 0)); bpy.context.object.data.energy = 2.5; bpy.context.object.data.angle = .1
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.type = 'ORTHO'; el = math.radians(28); co.rotation_euler = (math.pi / 2 - el, 0, 0); mid = Vector((W / 2 - cell / 2, H / 2 - cell / 2, cell * .4)); co.location = mid + Vector((0, -math.cos(el), math.sin(el))) * 60; c.clip_end = 300
hh = H * math.sin(el) + cell * .95; px = int(os.environ.get('PX', 1500)); c.ortho_scale = max(W, hh); sc.render.resolution_x = px; sc.render.resolution_y = int(px * hh / W); c.ortho_scale = W if W >= hh else hh
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get('SPP', 24)); sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = .6; sc.render.image_settings.file_format = 'JPEG'; sc.render.filepath = out; bpy.ops.render.render(write_still=True)
