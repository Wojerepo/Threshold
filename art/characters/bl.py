"""Thin Blender helpers. All geometry in and out is glTF space (Y up, +Z forward); conversion happens here."""
import bpy, math, os
import numpy as np

def g2b(v): v = np.asarray(v, float); return np.stack([v[..., 0], -v[..., 2], v[..., 1]], -1)
def b2g(v): v = np.asarray(v, float); return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mesh(name, V, F, uv=None, mat=None, smooth=True, coll=None):
    """F list of tuples or array (n,k). uv: per-corner array (sum corners,2)"""
    me = bpy.data.meshes.new(name)
    if isinstance(F, np.ndarray): F = F.tolist()
    me.from_pydata(g2b(V).tolist(), [], F)
    if uv is not None:
        l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.asarray(uv, float).ravel())
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); me.update()
    o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o

def coords(o, evaluated=False):
    if evaluated:
        dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    else: me = o.data
    a = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', a); return b2g(a.reshape(-1, 3))

def arrays(o, evaluated=False):
    """V, corner verts, face starts, corner uv (or None)"""
    if evaluated:
        dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh()
    else: me = o.data
    n = len(me.vertices); a = np.zeros(n * 3); me.vertices.foreach_get('co', a)
    lv = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', lv)
    st = np.zeros(len(me.polygons), int); me.polygons.foreach_get('loop_start', st)
    uv = None
    if me.uv_layers: uv = np.zeros(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    return b2g(a.reshape(-1, 3)), lv, st, uv

def active(o, sel=()):
    bpy.context.view_layer.update()
    for x in list(bpy.context.view_layer.objects):
        if x: x.select_set(False)
    for x in sel: x.select_set(True)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def image(path, srgb):
    im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'; return im

def material(name, col=(0.5, 0.5, 0.5), rough=0.6, metal=0.0, col_tex=None, nrm_tex=None, orm_tex=None, alpha=False, tint=None, trans=0.0, opacity=None, emit=None, nrm_strength=1.0, emit_tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes.get('Principled BSDF')
    if b is None:
        nt.nodes.clear(); b = nt.nodes.new('ShaderNodeBsdfPrincipled'); ou = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0], ou.inputs[0])
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    def tex(p, s): t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(p, s); return t
    if col_tex:
        t = tex(col_tex, True); out = t.outputs['Color']
        if tint is not None:
            x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(out, x.inputs[6]); x.inputs[7].default_value = (*tint, 1); out = x.outputs[2]
        nt.links.new(out, b.inputs['Base Color'])
        if alpha: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if nrm_tex:
        t = tex(nrm_tex, False); n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = nrm_strength; nt.links.new(t.outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], b.inputs['Normal'])
    if orm_tex:
        t = tex(orm_tex, False); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t.outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
    if opacity is not None: b.inputs['Alpha'].default_value = opacity
    if trans: b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 3
    if emit_tex: nt.links.new(tex(emit_tex, True).outputs[0], b.inputs['Emission Color'])
    return m

def studio(res=(700, 900), samples=24, bg=0.22):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.use_denoising = True
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    c.max_bounces = 5; c.transparent_max_bounces = 16; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'AgX'; sc.render.film_transparent = False; sc.render.use_persistent_data = True
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    if not b.outputs[0].links:
        o = w.node_tree.nodes.get('World Output') or w.node_tree.nodes.new('ShaderNodeOutputWorld'); w.node_tree.links.new(b.outputs[0], o.inputs[0])
    b.inputs[0].default_value = (bg, bg, bg * 1.05, 1); b.inputs[1].default_value = 0.6
    def area(loc, tgt, size, e, col=(1, 1, 1)):
        l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = e; l.color = col; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o)
        o.location = g2b(np.array(loc)).tolist(); d = np.array(g2b(np.array(tgt) - np.array(loc))); from mathutils import Vector; o.rotation_euler = Vector(d.tolist()).to_track_quat('-Z', 'Y').to_euler(); return o
    L = [area((1.8, 2.9, 2.4), (0, 1.1, 0), 0.9, 95, (1, 0.95, 0.88)), area((-2.6, 1.8, 1.4), (0, 1.0, 0), 1.6, 22, (0.8, 0.9, 1)), area((-1.2, 2.6, -2.4), (0, 1.2, 0), 0.8, 70, (0.9, 0.95, 1))]
    return L

def camera(eye, tgt, fov=28):
    from mathutils import Vector
    sc = bpy.context.scene; cam = sc.camera
    if not cam: cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.angle = math.radians(fov); cam.data.clip_start = 0.01; cam.location = g2b(np.array(eye, float)).tolist()
    cam.rotation_euler = Vector(g2b(np.array(tgt, float) - np.array(eye, float)).tolist()).to_track_quat('-Z', 'Y').to_euler(); return cam

def orbit(yaw, dist, tgt, pitch=4, fov=28):
    y, p = math.radians(yaw), math.radians(pitch); t = np.array(tgt, float)
    return camera(t + dist * np.array([math.sin(y) * math.cos(p), math.sin(p), math.cos(y) * math.cos(p)]), t, fov)

def shot(path):
    sc = bpy.context.scene; sc.render.filepath = path; sc.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True); return path

def sheet(paths, out, cols=None, h=None):
    from PIL import Image
    I = [Image.open(p).convert('RGB') for p in paths]
    if h: I = [i.resize((int(i.width * h / i.height), h)) for i in I]
    cols = cols or len(I); rows = (len(I) + cols - 1) // cols; w, hh = I[0].size; S = Image.new('RGB', (w * cols, hh * rows))
    for k, i in enumerate(I): S.paste(i, ((k % cols) * w, (k // cols) * hh))
    S.save(out, quality=88); return out
