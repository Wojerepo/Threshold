"""Blender side: conversion, subdivision, decimation, unwrap, cloth, material graphs and baking."""
import bpy, numpy as np, os, time
from .mesh import M
from .paths import SCANS, WORK
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = False; s.render.threads_mode = 'AUTO'
reset()
def to_obj(m, name='o', smooth=True):
    f = m.f; q = f[:, 3] >= 0; keep = np.ones_like(f, bool); keep[~q, 3] = False
    loops = f[keep]; cnt = np.where(q, 4, 3); st = np.r_[0, np.cumsum(cnt)[:-1]]
    me = bpy.data.meshes.new(name); me.vertices.add(len(m.v)); me.vertices.foreach_set('co', m.v.astype(np.float32).ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops.astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', st.astype(np.int32))
    me.update(calc_edges=True); me.validate(); u = me.uv_layers.new(name='UV'); uv = m.uv[keep].astype(np.float32)
    if len(uv) == len(u.uv): u.uv.foreach_set('vector', uv.ravel())
    me.polygons.foreach_set('material_index', m.mat.astype(np.int32)[:len(me.polygons)]); me.polygons.foreach_set('use_smooth', np.full(len(me.polygons), smooth))
    for k, x in m.a.items():
        x = np.asarray(x, np.float32)
        if len(x) != len(me.vertices): continue
        if x.ndim == 1: me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', x)
        elif x.shape[1] == 3: me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', x.ravel())
        else:
            for i in range(x.shape[1]): me.attributes.new(f'{k}#{i}', 'FLOAT', 'POINT').data.foreach_set('value', x[:, i])
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def from_obj(o, ev=True):
    if ev: dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, depsgraph=dg)
    else: me = o.data
    n = len(me.vertices); v = np.empty(n*3, np.float32); me.vertices.foreach_get('co', v); np_ = len(me.polygons); st = np.empty(np_, np.int32); ct = np.empty(np_, np.int32); me.polygons.foreach_get('loop_start', st); me.polygons.foreach_get('loop_total', ct); li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); mi = np.empty(np_, np.int32); me.polygons.foreach_get('material_index', mi)
    if ct.max() > 4: raise ValueError('ngons')
    ix = st[:, None]+np.minimum(np.arange(4), ct[:, None]-1); f = li[ix]; f[ct == 3, 3] = -1; uv = np.zeros((np_, 4, 2))
    if me.uv_layers: u = np.empty(len(me.loops)*2, np.float32); me.uv_layers[0].uv.foreach_get('vector', u); uv = u.reshape(-1, 2)[ix]
    a, grp = {}, {}
    for t in me.attributes:
        if t.domain != 'POINT' or t.name.startswith('.') or t.name == 'position': continue
        if t.data_type == 'FLOAT': x = np.empty(n, np.float32); t.data.foreach_get('value', x)
        elif t.data_type == 'FLOAT_VECTOR': x = np.empty(n*3, np.float32); t.data.foreach_get('vector', x); x = x.reshape(-1, 3)
        else: continue
        if '#' in t.name: b, i = t.name.split('#'); grp.setdefault(b, {})[int(i)] = x
        else: a[t.name] = x
    for b, d in grp.items(): a[b] = np.stack([d[i] for i in range(len(d))], 1)
    return M(v.reshape(-1, 3), f, uv, a, mi)
def drop(o): me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
def mod(m, *mods, frames=0):
    """apply modifiers: ('SUBSURF', {...})"""
    o = to_obj(m)
    for t, kw in mods:
        x = o.modifiers.new(t, t)
        for k, v in kw.items(): setattr(x, k, v)
    r = from_obj(o); drop(o); return r
def subdiv(m, n=1, simple=False): return mod(m, ('SUBSURF', dict(levels=n, render_levels=n, subdivision_type='SIMPLE' if simple else 'CATMULL_CLARK', uv_smooth='PRESERVE_BOUNDARIES')))
def ntris(m): return len(m.f)+int((m.f[:, 3] >= 0).sum())
def decimate(m, tris, weight=None, sym=False):
    """weight: per vertex 0..1, 1 = keep more detail"""
    r = tris/ntris(m)
    if r >= 1: return m
    o = to_obj(m); x = o.modifiers.new('d', 'DECIMATE'); x.ratio = r; x.use_collapse_triangulate = True; x.use_symmetry = sym
    if weight is not None:
        g = o.vertex_groups.new(name='k')
        q = np.round(np.clip(1-weight, 0, 1)*20).astype(int)
        for k in range(1, 21):
            i = np.where(q == k)[0]
            if len(i): g.add(i.tolist(), k/20, 'REPLACE')
        x.vertex_group = 'k'; x.vertex_group_factor = .3
    a = from_obj(o); drop(o); return a
def remesh(m, h): return mod(m, ('REMESH', dict(mode='VOXEL', voxel_size=h, adaptivity=0.0)))
def unwrap(m, smart=None, margin=0.004, density=None, angle=66):
    """smart: bool face mask to smart-project (True = all). Other faces keep their UV islands. density: per-face scale. Everything is packed to 0..1."""
    smart = np.ones(len(m.f), bool) if smart is None else smart; o = to_obj(m); bpy.context.view_layer.objects.active = o; o.select_set(True)
    def sel(mask): o.data.polygons.foreach_set('select', mask); 
    bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
    if smart.any(): sel(smart); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=np.radians(angle), island_margin=0.002, area_weight=0.3); bpy.ops.object.mode_set(mode='OBJECT')
    # equalise texel density by island (average), then weight
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    if density is not None:
        u = o.data.uv_layers[0].uv; a = np.empty(len(u)*2, np.float32); u.foreach_get('vector', a); a = a.reshape(-1, 2); ct = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('loop_total', ct); a *= np.repeat(density, ct)[:, None]; u.foreach_set('vector', a.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE' if len(m.f) < 1 else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    r = from_obj(o, False); drop(o); r.mat = m.mat.copy(); return r
def drape(cloth, body, frames=60, mass=0.3, pin=None, stiff=15, bend=0.5, thick=0.006, gravity=1.0, shrink=0.0, self_col=False, quality=5, wind=None, press=0.0):
    """Cloth simulation of `cloth` over static `body`. pin: per-vertex 0..1"""
    s = bpy.context.scene; b = to_obj(body, 'b'); c = b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = thick; b.collision.cloth_friction = 12
    o = to_obj(cloth, 'c'); x = o.modifiers.new('cl', 'CLOTH'); t = x.settings; t.quality = quality; t.mass = mass; t.tension_stiffness = t.compression_stiffness = stiff; t.shear_stiffness = stiff*.4; t.bending_stiffness = bend; t.air_damping = 1.5; t.shrink_min = shrink; t.tension_damping = t.compression_damping = 8
    if press: t.use_pressure = True; t.uniform_pressure_force = press
    x.collision_settings.distance_min = thick; x.collision_settings.use_self_collision = self_col; x.collision_settings.self_distance_min = thick*.7; x.collision_settings.collision_quality = 2; t.effector_weights.gravity = gravity
    if pin is not None:
        g = o.vertex_groups.new(name='p'); q = np.round(np.clip(pin, 0, 1)*20).astype(int)
        for k in range(1, 21):
            i = np.where(q == k)[0]
            if len(i): g.add(i.tolist(), k/20, 'REPLACE')
        t.vertex_group_mass = 'p'; t.pin_stiffness = 1
    s.frame_start = 1; s.frame_end = frames; x.point_cache.frame_start = 1; x.point_cache.frame_end = frames; s.use_gravity = True; s.gravity = (0, -9.81, 0)
    for f in range(1, frames+1): s.frame_set(f)
    r = from_obj(o); drop(o); drop(b); s.frame_set(1)
    if len(r.v) == len(cloth.v): r.a = cloth.a
    return r

# ---------- materials
class G:
    """tiny node graph helper"""
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.geo = s.nd('ShaderNodeNewGeometry')
    def nd(s, t, **k):
        n = s.t.nodes.new(t)
        for a, v in k.items(): setattr(n, a, v)
        return n
    def link(s, a, b):
        if hasattr(a, 'bl_idname') and 'Socket' in a.bl_idname: s.t.links.new(a, b)
        else:
            if b.type == 'RGBA' and np.size(a) == 3: a = (*a, 1)
            if b.type == 'RGBA' and np.size(a) == 1: a = (a, a, a, 1)
            if b.type == 'VECTOR' and np.size(a) == 1: a = (a, a, a)
            b.default_value = a
    def math(s, op, a, b=0.0, c=0.0, clamp=False):
        n = s.nd('ShaderNodeMath', operation=op, use_clamp=clamp); s.link(a, n.inputs[0]); s.link(b, n.inputs[1])
        if op in ('MULTIPLY_ADD', 'SMOOTH_MIN', 'WRAP'): s.link(c, n.inputs[2])
        return n.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        n = s.nd('ShaderNodeMix', data_type='RGBA', blend_type=mode); s.link(f, n.inputs[0]); s.link(a, n.inputs[6]); s.link(b, n.inputs[7]); return n.outputs[2]
    def attr(s, name, vec=False): n = s.nd('ShaderNodeAttribute', attribute_name=name); return n.outputs['Vector' if vec else 'Fac']
    def scan(s, file, scale, rot=(0, 0, 0), stretch=(1, 1, 1), uv=False, blend=0.25):
        """scale = tiles per metre"""
        img = bpy.data.images.load(f'{SCANS}/{file}.jpg', check_existing=True); img.colorspace_settings.name = 'Non-Color'
        mp = s.nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value = [scale*x for x in stretch]; mp.inputs['Rotation'].default_value = np.radians(rot)
        if uv: src = s.nd('ShaderNodeUVMap').outputs[0]
        else: src = s.nd('ShaderNodeAttribute', attribute_name='rest').outputs['Vector']
        s.t.links.new(src, mp.inputs[0]); n = s.nd('ShaderNodeTexImage', image=img, projection='FLAT' if uv else 'BOX')
        if not uv: n.projection_blend = blend
        s.t.links.new(mp.outputs[0], n.inputs[0]); return n.outputs[0]
    def ao(s, dist=0.05, inside=False, samples=8): n = s.nd('ShaderNodeAmbientOcclusion', samples=samples, inside=inside, only_local=False); n.inputs['Distance'].default_value = dist; return n.outputs['AO']
    def noise(s, scale, detail=6, rough=.6, dist=0.0):
        n = s.nd('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough; n.inputs['Distortion'].default_value = dist; s.t.links.new(s.nd('ShaderNodeAttribute', attribute_name='rest').outputs['Vector'], n.inputs[0]); return n.outputs[0]
    def ramp(s, x, a, b, lo=0., hi=1.): n = s.nd('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); s.link(x, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; n.inputs[3].default_value = lo; n.inputs[4].default_value = hi; return n.outputs[0]
    def done(s, col, rough, metal, ao, bump=None, emit=None):
        s.sock = dict(col=col, rough=rough, metal=metal, ao=ao, bump=bump, emit=emit); return s
    def mode(s, what):
        out = next((n for n in s.t.nodes if n.type == 'OUTPUT_MATERIAL'), None) or s.nd('ShaderNodeOutputMaterial')
        if what == 'nrm':
            d = s.nd('ShaderNodeBsdfDiffuse')
            if s.sock['bump'] is not None: s.t.links.new(s.sock['bump'], d.inputs['Normal'])
            s.t.links.new(d.outputs[0], out.inputs[0]); return
        e = s.nd('ShaderNodeEmission')
        if what == 'col': s.link(s.sock['col'], e.inputs[0])
        elif what == 'emit': s.link(0.0 if s.sock['emit'] is None else s.sock['emit'], e.inputs[0])
        else:
            c = s.nd('ShaderNodeCombineColor'); s.link(s.sock['ao'], c.inputs[0]); s.link(s.sock['rough'], c.inputs[1]); s.link(s.sock['metal'], c.inputs[2]); s.t.links.new(c.outputs[0], e.inputs[0])
        s.t.links.new(e.outputs[0], out.inputs[0])
def _mean(file):
    from PIL import Image
    a = np.asarray(Image.open(f'{SCANS}/{file}.jpg').convert('RGB').resize((64, 64)), float)/255; return a.reshape(-1, 3).mean(0)
def surface(name, scan, scale, detail=0.8, bump=0.004, scan2=None, scale2=None, mask2=None, detail2=None, bump2=None, cavity=0.55, cav_dist=0.03, ao_dist=0.25, rough_var=0.5, hue=0.25, micro=0.0, uv=False, stretch=(1, 1, 1), spots=0.0, emit=None, edge=0.0, metal=None, samples=8):
    """Layered surface. Per-vertex 'Col' (linear) and 'Rgh' carry the painted breakup; scans add texel detail, cavities and height."""
    g = G(name); col = g.attr('Col', True); r = g.attr('Rgh')
    def layer(sc, sl):
        c = g.scan(sc+'_col', sl, uv=uv, stretch=stretch); mn = _mean(sc+'_col'); lum = g.nd('ShaderNodeRGBToBW'); g.t.links.new(c, lum.inputs[0]); l = g.math('DIVIDE', lum.outputs[0], float(mn @ [.2126, .7152, .0722]))
        cn = g.mix(1.0, c, tuple(np.clip(1/mn, 0, 60)*1.0), 'MULTIPLY'); return g.mix(hue, l, cn), g.scan(sc+'_disp', sl, uv=uv, stretch=stretch), g.scan(sc+'_rough', sl, uv=uv, stretch=stretch), float(_mean(sc+'_rough')[0])
    d, h, rr, rm = layer(scan, scale); D = g.mix(detail, 1.0, d); H = g.math('MULTIPLY', h, bump); R = g.math('MULTIPLY', g.math('SUBTRACT', rr, rm), rough_var)
    if scan2:
        d2, h2, rr2, rm2 = layer(scan2, scale2); k = g.attr(mask2); D = g.mix(k, D, g.mix(detail if detail2 is None else detail2, 1.0, d2)); H = g.math('ADD', g.math('MULTIPLY', H, g.math('SUBTRACT', 1.0, k)), g.math('MULTIPLY', g.math('MULTIPLY', h2, bump if bump2 is None else bump2), k)); R = g.math('ADD', g.math('MULTIPLY', R, g.math('SUBTRACT', 1.0, k)), g.math('MULTIPLY', g.math('MULTIPLY', g.math('SUBTRACT', rr2, rm2), rough_var), k))
    c = g.mix(1.0, col, D, 'MULTIPLY')
    if spots: n = g.ramp(g.noise(55, 3, .7), .56, .68); c = g.mix(g.math('MULTIPLY', n, spots), c, g.mix(1.0, c, (0.35, 0.28, 0.25), 'MULTIPLY'))
    cv = g.ramp(g.ao(cav_dist, samples=samples), 0.25, 0.95); c = g.mix(1.0, c, g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, cv), cavity), 1.0, (0.12, 0.10, 0.09)), 'MULTIPLY')
    if edge: e = g.ramp(g.ao(0.02, True, samples), 0.75, 0.2); c = g.mix(g.math('MULTIPLY', e, edge), c, g.mix(1.0, c, 1.9, 'MULTIPLY'))
    if micro: H = g.math('ADD', H, g.math('MULTIPLY', g.noise(420, 3, .6), micro))
    b = g.nd('ShaderNodeBump'); b.inputs['Strength'].default_value = 1.0; b.inputs['Distance'].default_value = 1.0; g.t.links.new(H, b.inputs['Height'])
    ro = g.math('ADD', g.math('ADD', r, R), g.math('MULTIPLY', g.math('SUBTRACT', 1.0, cv), 0.12)); ro = g.math('MINIMUM', g.math('MAXIMUM', ro, 0.06), 1.0)
    return g.done(c, ro, g.attr('Mtl') if metal is None else metal, g.ao(ao_dist, samples=samples), b.outputs[0], g.attr('Emi', True) if emit else None)
def bake(low, high, mats, res=1024, cage=0.012, ray=0.03, samples=12, emit=False, name='x'):
    """returns dict of float arrays col(linear) nrm orm [emit], origin bottom-left"""
    for m in (low, high): m.a.setdefault('rest', m.v.copy())
    for k in ('Rgh',): high.a.setdefault(k, np.full(len(high.v), .7))
    high.a.setdefault('Mtl', np.zeros(len(high.v)))
    s = bpy.context.scene; H = to_obj(high, 'high'); L = to_obj(low, 'low'); L.data.polygons.foreach_set('material_index', np.zeros(len(L.data.polygons), np.int32))
    for g in mats: H.data.materials.append(g.m)
    lm = bpy.data.materials.new('low'); lm.use_nodes = True; L.data.materials.append(lm); node = lm.node_tree.nodes.new('ShaderNodeTexImage'); lm.node_tree.nodes.active = node
    for o in s.objects: o.select_set(False)
    H.select_set(True); L.select_set(True); bpy.context.view_layer.objects.active = L; out = {}; b = s.render.bake; b.use_selected_to_active = True; b.cage_extrusion = cage; b.max_ray_distance = ray; b.margin = 0; b.use_clear = True; b.normal_space = 'TANGENT'
    for what in ['col', 'orm', 'nrm']+(['emit'] if emit else []):
        for g in mats: g.mode(what)
        im = bpy.data.images.new(what, res, res, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); node.image = im; s.cycles.samples = samples if what != 'nrm' else 8; t = time.time()
        bpy.ops.object.bake(type='NORMAL' if what == 'nrm' else 'EMIT', use_selected_to_active=True, cage_extrusion=cage, max_ray_distance=ray, margin=0, use_clear=True)
        a = np.empty(res*res*4, np.float32); im.pixels.foreach_get(a); out[what] = a.reshape(res, res, 4); bpy.data.images.remove(im)
        print(f'  bake {what} {time.time()-t:.0f}s', flush=True)
    drop(H); drop(L); return {k: dilate(v, k) for k, v in out.items()}
def uvmask(low, res):
    import cv2
    im = np.zeros((res, res), np.uint8); T = np.concatenate([low.uv[:, :3], low.uv[low.f[:, 3] >= 0][:, [0, 2, 3]]])
    for t in T: cv2.fillConvexPoly(im, np.round((t*res-0.5)*16).astype(np.int32), 255, shift=4)
    return im > 0
def dilate(a, k, it=None):
    from scipy.ndimage import distance_transform_edt
    ok = a[..., 3] > 0.5
    if k == 'nrm': ok &= a[..., 2] > 0.15
    i = distance_transform_edt(~ok, return_distances=False, return_indices=True); o = a[i[0], i[1]][..., :3]; return o
def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x*12.92, 1.055*x**(1/2.4)-.055)
def lin(c):
    """'#rrggbb' or 0xrrggbb to linear"""
    if isinstance(c, str): c = int(c.lstrip('#'), 16)
    x = np.array([(c >> 16) & 255, (c >> 8) & 255, c & 255])/255; return np.where(x <= .04045, x/12.92, ((x+.055)/1.055)**2.4)
