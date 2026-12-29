"""Small modelling kit: bevelled parts + layered materials (scan, edge wear, crease dirt, dust) baked to one col/nrm/orm atlas.
Blender space: Z up, front faces -Y (becomes +Z in glTF). Units: metres."""
import bpy, bmesh, math, os, subprocess, time, numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.normpath(os.path.join(HERE, '../../packages/client/public/art')); TMP = '/tmp/claude-0/s/887428217987/scratchpad/art/work/env'; os.makedirs(TMP, exist_ok=True)
NODE = os.environ.get('ART_NODE', '/tmp/claude-0/s/887428217987/scratchpad/art/node'); rng = np.random.default_rng(1)
def hexl(h): c = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c)
MATS = {}; SC = 1.  # SC < 1: wear, dirt and noise scaled for hand-held things
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); PARTS.clear(); global rng; rng = np.random.default_rng(1)
PARTS = []
# name: scan, its tile metres, metal, rough (None = scan), bump, wear (edges), wear colour, wear metal, dirt, dust
SCAN = {'metal_painted': 2., 'steel_worn': .8, 'rust': 1., 'plywood': 1.6, 'wood_furn': 1.4, 'rubber': .5, 'plastic_aged': .5, 'leather_worn': .6, 'fabric': .5, 'tarp_green': 1.2, 'cardboard': .8, 'concrete_wall': 2.5, 'concrete_floor': 3., 'diamond_plate': 1.2, 'metal_corrugated_rust': 2., 'pool_tile_dirty': 1.5, 'plaster_painted': 2.5, 'metal_grate': 1.}
def mat(kind, color=None, scan=None, metal=0., rough=None, bump=.3, wear=.5, wc='#6f6a62', wm=.8, dirt=.6, dust=.25, grain=None, tile=1., k=.75, img=None):
    key = repr((kind, color, scan, metal, rough, bump, wear, wc, wm, dirt, dust, grain, tile, k, img))
    if key in MATS: return MATS[key]
    m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; N = t.nodes; L = t.links; N.clear()
    def nd(ty, **kw):
        n = N.new(ty); ins = kw.pop('i', {}); [setattr(n, a, b) for a, b in kw.items()]
        for a, b in ins.items(): (L.new(b, n.inputs[a]) if isinstance(b, bpy.types.NodeSocket) else setattr(n.inputs[a], 'default_value', b))
        return n
    def math_(op, a, b=0., c=None, clamp=False): n = nd('ShaderNodeMath', operation=op, use_clamp=clamp, i={0: a, 1: b}); return n.outputs[0]
    def mixc(f, a, b, bt='MIX'): n = nd('ShaderNodeMix', data_type='RGBA', blend_type=bt, clamp_factor=True, i={0: f, 6: a, 7: b}); return n.outputs[2]
    def mixf(f, a, b): n = nd('ShaderNodeMix', data_type='FLOAT', i={0: f, 2: a, 3: b}); return n.outputs[0]
    def ramp(v, a, b): n = nd('ShaderNodeMapRange', clamp=True, i={0: v, 1: a, 2: b}); return n.outputs[0]
    co = nd('ShaderNodeTexCoord').outputs['Object']; at = nd('ShaderNodeAttribute', attribute_name='part'); sep = nd('ShaderNodeSeparateXYZ', i={0: co})
    co2 = co; flat = grain in ('y', 'z')
    pos = nd('ShaderNodeVectorMath', operation='ADD', i={0: co2, 1: at.outputs['Color']}).outputs[0]
    def noise(sc, det=5, ro=.6): return nd('ShaderNodeTexNoise', i={'Vector': pos, 'Scale': sc, 'Detail': det, 'Roughness': ro}).outputs[0]
    height = None; col = (*hexl(color or '#808080'), 1); rgh = rough if rough is not None else .6
    if scan:
        if flat:  # per-face planar projection with u along the grain
            na = nd('ShaderNodeSeparateXYZ', i={0: nd('ShaderNodeVectorMath', operation='ABSOLUTE', i={0: nd('ShaderNodeNewGeometry').outputs['True Normal']}).outputs[0]}).outputs; ps = nd('ShaderNodeSeparateXYZ', i={0: pos}).outputs
            cb = lambda a, b: nd('ShaderNodeCombineXYZ', i={0: ps[a], 1: ps[b]}).outputs[0]; vz, vy, vx = (cb(1, 0), cb(0, 2), cb(1, 2)) if grain == 'y' else (cb(0, 1), cb(2, 0), cb(2, 1))
            def pick(f, a, b): return nd('ShaderNodeMix', data_type='VECTOR', i={0: f, 4: a, 5: b}).outputs[1]
            pos_t = pick(math_('GREATER_THAN', na[2], .7), pick(math_('GREATER_THAN', na[0], .7), vy, vx), vz)
        else: pos_t = pos
        mp = nd('ShaderNodeMapping', i={0: pos_t, 3: (1 / (SCAN[scan] * tile * max(SC, .4)),) * 3})
        def im(x, cs):
            q = bpy.data.images.load(f'{ART}/materials/{scan}_{x}.webp', check_existing=True); q.colorspace_settings.name = cs; return nd('ShaderNodeTexImage', image=q, projection='FLAT' if flat else 'BOX', projection_blend=.15, i={0: mp.outputs[0]}).outputs[0]
        c = im('col', 'sRGB'); avg = np.asarray(Image.open(f'{ART}/materials/{scan}_col.webp').convert('RGB').resize((1, 1), Image.BOX))[0, 0] / 255; al = [((v + .055) / 1.055) ** 2.4 for v in avg]; height = nd('ShaderNodeRGBToBW', i={0: c}).outputs[0]
        if color: tgt = hexl(color); r = nd('ShaderNodeVectorMath', operation='SCALE', i={0: tuple(tgt), 3: math_('DIVIDE', height, .2126 * al[0] + .7152 * al[1] + .0722 * al[2])}).outputs[0]; own = mixc(1., c, (*[min(tgt[q] / al[q], 4) for q in range(3)], 1), 'MULTIPLY'); col = mixc(k, own, r)
        else: col = c
        sr = nd('ShaderNodeSeparateColor', i={0: im('orm', 'Non-Color')}).outputs[1]; rgh = sr if rough is None else math_('ADD', math_('MULTIPLY', math_('SUBTRACT', sr, .6), .45), rough, clamp=True)
    if img:
        uv = nd('ShaderNodeUVMap', uv_map='lab'); q = bpy.data.images.load(img, check_existing=True); col = nd('ShaderNodeTexImage', image=q, extension='EXTEND', i={0: uv.outputs[0]}).outputs[0]
    n1, n2 = noise(9 / SC), noise(55 / SC, 4, .7); part = at.outputs['Alpha']
    col = mixc(1., col, nd('ShaderNodeCombineColor', i={i: math_('ADD', .80, math_('ADD', math_('MULTIPLY', part, .16), math_('MULTIPLY', n1, .24))) for i in range(3)}).outputs[0], 'MULTIPLY')
    geo = nd('ShaderNodeNewGeometry'); bev = nd('ShaderNodeBevel', samples=2, i={0: .007 * SC}); dot = nd('ShaderNodeVectorMath', operation='DOT_PRODUCT', i={0: bev.outputs[0], 1: geo.outputs['Normal']}).outputs['Value']
    ao = nd('ShaderNodeAmbientOcclusion', samples=4, i={'Distance': .12 * SC}).outputs['AO']; ao2 = nd('ShaderNodeAmbientOcclusion', samples=2, i={'Distance': .5 * SC}).outputs['AO']
    e = ramp(math_('ADD', math_('MULTIPLY', math_('SUBTRACT', 1., dot), 2.6), math_('MULTIPLY', math_('SUBTRACT', math_('ADD', math_('MULTIPLY', n2, .6), math_('MULTIPLY', n1, .4)), .5), 1.5)), .62 - .35 * wear, .80 - .32 * wear); e = math_('MULTIPLY', e, ramp(ao, .35, .7)); e = math_('MULTIPLY', e, min(1., wear * 1.8))
    chip = ramp(n2, .70 - .06 * wear, .73 - .06 * wear) if wm > .5 and wear > .3 else 0.
    if wear > 0 and not img:
        em = math_('MAXIMUM', e, math_('MULTIPLY', chip, ramp(n1, .5, .62))) if chip != 0. else e
        col = mixc(math_('MULTIPLY', em, .9), col, (*hexl(wc), 1)); rgh = mixf(em, rgh, .42 if wm > .5 else .75); met = mixf(em, metal, wm)
        if wm > .5: col = mixc(math_('MULTIPLY', ramp(n1, .55, .75), math_('MULTIPLY', math_('SUBTRACT', 1., math_('ABSOLUTE', math_('SUBTRACT', math_('MULTIPLY', em, 2.), 1.))), .7)), col, (*hexl('#4a2413'), 1))
    else: met = metal
    crease = math_('MULTIPLY', ramp(math_('ADD', math_('SUBTRACT', 1., ao), math_('MULTIPLY', math_('SUBTRACT', n1, .5), .35)), .12, .75), dirt); low = math_('MULTIPLY', ramp(math_('ADD', sep.outputs[2], math_('MULTIPLY', n1, -.25)), .12, -.12), dirt * .8 if SC == 1 else 0.)
    d = math_('MAXIMUM', crease, low); col = mixc(d, col, mixc(1., col, (.17, .125, .08, 1), 'MULTIPLY')); rgh = mixf(d, rgh, .92); met = mixf(d, met, 0.)
    up = nd('ShaderNodeSeparateXYZ', i={0: geo.outputs['Normal']}).outputs[2]; du = math_('MULTIPLY', math_('MULTIPLY', ramp(up, .7, .95), ramp(n1, .3, .7)), dust); col = mixc(du, col, (.20, .175, .135, 1)); rgh = mixf(du, rgh, .95); met = mixf(du, met, 0.)
    orm = nd('ShaderNodeCombineColor', i={0: math_('MULTIPLY', math_('ADD', math_('MULTIPLY', ao, .55), math_('MULTIPLY', ao2, .45)), 1.), 1: rgh, 2: met}).outputs[0]
    em1 = nd('ShaderNodeEmission', i={0: col}); em1.name = 'E_col'; em2 = nd('ShaderNodeEmission', i={0: orm}); em2.name = 'E_orm'
    h = math_('ADD', math_('MULTIPLY', height, 1.) if height is not None else 0., math_('MULTIPLY', n2, .25)); bm = nd('ShaderNodeBump', i={'Strength': bump, 'Distance': .004 * SC, 'Height': h, 'Normal': bev.outputs[0]}); df = nd('ShaderNodeBsdfDiffuse', i={'Normal': bm.outputs[0]}); df.name = 'E_nrm'
    ou = nd('ShaderNodeOutputMaterial'); ou.name = 'OUT'; ti = nd('ShaderNodeTexImage'); ti.name = 'TARGET'; MATS[key] = m; return m
# --- material shorthands
def paint(c='#5b6457', wear=.5, **k): return mat('paint', c, 'steel_worn', 0., .5, .12, wear, k.pop('wc', '#7a756c'), .8, k=.92, **k)
def steel(c='#8a8780', **k): return mat('steel', c, 'steel_worn', .9, .42, .15, .3, '#a8a49a', 1., **k)
def dark(c='#34322f', **k): return mat('dark', c, 'steel_worn', .6, .5, .15, .35, '#8a857b', .9, **k)
def rusty(c='#5f3d2a', **k): return mat('rusty', c, 'rust', .15, .85, .6, .15, '#7d6a58', .6, **k)
def ply(c='#8f7350', g='x', **k): return mat('ply', c, 'plywood', 0., .8, .4, .45, '#b39a72', 0., grain=g, **k)
def timber(c='#7d6243', g='x', **k): return mat('timber', c, 'wood_furn', 0., .85, .8, .5, '#a98d66', 0., grain=g, **k)
def wood(c='#5a4030', g='x', **k): return mat('wood', c, 'wood_furn', 0., .55, .3, .5, '#94744f', 0., grain=g, **k)
def plastic(c='#2b2a28', r=.5, **k): return mat('plastic', c, 'plastic_aged', 0., r, .1, k.pop('wear', .25), '#77736a', 0., k=.95, **k)
def rubber(c='#222221', **k): return mat('rubber', c, 'rubber', 0., .85, .25, .2, '#4a4844', 0., **k)
def cloth(c='#66604a', s='fabric', **k): return mat('cloth', c, s, 0., .92, k.pop('bump', .7), .2, '#8f876d', 0., k=.8, **k)
def brass(c='#9a7a3c', **k): return mat('brass', c, 'steel_worn', .9, .38, .1, .4, '#c4a560', 1., **k)
def concrete(c='#7b786f', **k): return mat('concrete', c, 'concrete_wall', 0., .9, .6, .3, '#98948a', 0., **k)
FONT = '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf'
def fnt(s): return ImageFont.truetype(FONT, s) if os.path.exists(FONT) else ImageFont.load_default(s)
def label(name, w, h, draw, bg='#c9bf9f'):
    p = f'{TMP}/lab_{name}.png'; s = 4 if max(w, h) < 200 else 2; im = Image.new('RGB', (w * s, h * s), bg); draw(ImageDraw.Draw(im), w * s, h * s); im.resize((w * 2, h * 2), Image.LANCZOS).save(p); return p
def lab(img, **k): return mat('label', img=img, wear=0, rough=k.pop('rough', .6), dirt=.4, dust=.05, bump=.05)
def plain(name, color, emit=0., img=None, alpha=1., rough=.1):
    """kept outside the bake: 'glow*' or 'glass*' material"""
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = (*hexl(color), 1); b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Alpha'].default_value = alpha
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    if img: t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); m.node_tree.links.new(t.outputs[0], b.inputs['Emission Color']); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    return m
def glass(): return plain('glass', '#9fb0a8', alpha=.22, rough=.08)
def glow(c='#ffd9a0', e=1.): return plain('glow_' + c.strip('#'), c, e, rough=.4)
# --- parts
def _add(bm, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0., seg=1, smooth=True, xform=None):
    if bevel:
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .7]; bmesh.ops.bevel(bm, geom=es, offset=bevel, segments=seg, affect='EDGES', profile=.5, clamp_overlap=True)
    me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); me.materials.append(m); M = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rot[2]), 4, 'Z') @ Matrix.Rotation(math.radians(rot[1]), 4, 'Y') @ Matrix.Rotation(math.radians(rot[0]), 4, 'X')
    if xform: M = xform @ M
    me.transform(M); [setattr(p, 'use_smooth', smooth) for p in me.polygons]
    if 'lab' not in me.uv_layers: me.uv_layers.new(name='lab')
    a = me.color_attributes.new('part', 'FLOAT_COLOR', 'CORNER'); r = rng.random(4); a.data.foreach_set('color', np.tile([r[0] * 7, r[1] * 7, r[2] * 7, r[3]], len(me.loops)).astype(np.float32)); o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o); PARTS.append(o); return o
def box(s, loc, m, rot=(0, 0, 0), b=.004, seg=1):
    """loc = centre of the bottom face"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); R = Matrix.Identity(3); o = Vector((0, 0, s[2] / 2)) if not any(rot) else Vector((0, 0, s[2] / 2)); return _add(bm, m, Vector(loc) + o, rot, min(b, min(s) * .3), seg)
def cyl(r, h, loc, m, axis='z', seg=20, r2=None, b=.003, rot=None):
    """loc = centre"""
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); return _add(bm, m, loc, rot or {'z': (0, 0, 0), 'x': (0, 90, 0), 'y': (90, 0, 0)}[axis], min(b, h * .3, r * .4) if seg > 9 else 0)
def lathe(prof, loc, m, axis='z', seg=24, rot=None):
    """prof = [(r, z)...]"""
    bm = bmesh.new(); vs = [bm.verts.new((r, 0, z)) for r, z in prof]; es = [bm.edges.new((a, b)) for a, b in zip(vs, vs[1:])]; bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=seg); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return _add(bm, m, loc, rot or {'z': (0, 0, 0), 'x': (0, 90, 0), 'y': (90, 0, 0)}[axis])
def ball(r, loc, m, s=(1, 1, 1), seg=16): bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); bmesh.ops.scale(bm, vec=s, verts=bm.verts); return _add(bm, m, loc)
def tube(pts, r, m, seg=8, smooth=3):
    """rounded path"""
    P = [Vector(p) for p in pts]
    for _ in range(smooth if len(P) > 2 else 0): P = [P[0]] + [q for a, b in zip(P, P[1:]) for q in (a.lerp(b, .25), a.lerp(b, .75))][1:-1] + [P[-1]]
    if smooth and len(P) > 26: P = P[::2] + ([P[-1]] if len(P) % 2 == 0 else [])
    bm = bmesh.new(); rings = []; up = None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); u = (up - t * up.dot(t)).normalized() if up is not None and (up - t * up.dot(t)).length > 1e-4 else t.orthogonal().normalized(); up = u; v = t.cross(u); rings.append([bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * r) for a in (2 * math.pi * k / seg for k in range(seg))])
    for a, b in zip(rings, rings[1:]): [bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k])) for k in range(seg)]
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); return _add(bm, m)
def sag(a, b, drop, r, m, n=7): A, B = Vector(a), Vector(b); return tube([A.lerp(B, i / n) - Vector((0, 0, drop * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)], r, m, 6, 0)
def quad(w, h, loc, m, rot=(90, 0, 0)):
    """label plane, faces -Y by default, loc = centre"""
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=.5, calc_uvs=False); bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts); uv = bm.loops.layers.uv.new('lab')
    for f in bm.faces:
        for l in f.loops: l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.y / h + .5)
    return _add(bm, m, loc, rot, 0, 1, False)
def sheet(fn, nu, nv, m, thick=.006):
    """cloth-like surface: fn(u,v)->xyz"""
    bm = bmesh.new(); g = [[bm.verts.new(fn(i / nu, j / nv)) for j in range(nv + 1)] for i in range(nu + 1)]; [bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])) for i in range(nu) for j in range(nv)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if thick: bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    return _add(bm, m)
def bolts(pts, m, r=.007, axis='y'): [cyl(r, r * 1.2, p, m, axis, 6, b=0) for p in pts]
def knob(loc, r, m, m2=None): cyl(r, r * 1.1, (loc[0], loc[1] - r * .55, loc[2]), m, 'y', 16, r * .85); cyl(r * 1.35, .003, (loc[0], loc[1] - .0015, loc[2]), m2 or steel(), 'y', 16); box((r * .16, .002, r * .8), (loc[0], loc[1] - r * 1.15, loc[2]), m2 or steel(), b=0)
def gauge(loc, r, name='g'):
    x, y, z = loc; lathe([(r * .1, 0), (r, 0), (r * 1.12, .006), (r * 1.12, .02), (r, .024), (r * .97, .016), (0.0001, .016)], (x, y, z), dark(), rot=(90, 0, 0))
    def d(g, w, h):
        g.arc([w * .12, h * .12, w * .88, h * .88], 140, 400, fill=(30, 28, 25), width=5)
        for i in range(11): a = math.radians(140 + i * 26); g.line([(w / 2 + math.cos(a) * w * .36, h / 2 + math.sin(a) * h * .36), (w / 2 + math.cos(a) * w * .28, h / 2 + math.sin(a) * h * .28)], fill=(30, 28, 25), width=6)
        a = math.radians(210 + (sum(map(ord, name)) * 37) % 150); g.line([(w / 2, h / 2), (w / 2 + math.cos(a) * w * .33, h / 2 + math.sin(a) * h * .33)], fill=(160, 40, 25), width=8); g.ellipse([w * .45, h * .45, w * .55, h * .55], fill=(30, 28, 25))
    quad(r * 1.9, r * 1.9, (x, y - .0172, z), lab(label('gauge_' + name, 64, 64, d, '#d8cfb0')))
def fit(g, s, W, H, size):
    f = fnt(size)
    while size > 8 and g.textlength(s, font=f) > W: size = int(size * .93); f = fnt(size)
    return f
def text(name, s, w, h, loc, wm, hm, bg='#c9bf9f', fg=(35, 32, 28), size=None, rot=(90, 0, 0)):
    lines = s.split('\n')
    def d(g, W, H): f = min((fit(g, t, W * .92, H, size or int(H * .72 / len(lines))) for t in lines), key=lambda q: q.size); [g.text((W / 2, H * (i + .5) / len(lines)), t, font=f, fill=fg, anchor='mm') for i, t in enumerate(lines)]
    quad(wm, hm, loc, lab(label(name, w, h, d, bg)), rot)
# --- bake
def build(out, tex=1024, tris=8000, spp=5, keep_uv=False):
    t0 = time.time(); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6; sc.world = bpy.data.worlds.new('w')
    extra = [o for o in PARTS if o.data.materials[0].name.startswith(('glass', 'glow'))]; body = [o for o in PARTS if o not in extra]
    def join(L, name): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]; (bpy.ops.object.join() if len(L) > 1 else 0); L[0].name = L[0].data.name = name; return L[0]
    name = os.path.basename(out)[:-4]; ob = join(body, name); ex = join(extra, name + '_x') if extra else None; me = ob.data
    me.uv_layers.new(name='atlas'); me.uv_layers['atlas'].active = True; me.uv_layers['atlas'].active_render = True; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; me.set_sharp_from_angle(angle=math.radians(62)); bpy.ops.object.modifier_apply(modifier='w')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.0035, area_weight=.2, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    im = {}
    if ex: ex.hide_render = True
    for k, ty in (('col', 'EMIT'), ('orm', 'EMIT'), ('nrm', 'NORMAL')):
        i = bpy.data.images.new(k, tex, tex, alpha=False, float_buffer=False); i.colorspace_settings.name = 'sRGB' if k == 'col' else 'Non-Color'; im[k] = i
        for mt in {s.material for s in ob.material_slots}: t = mt.node_tree; n = t.nodes; n['TARGET'].image = i; n.active = n['TARGET']; t.links.new(n['E_' + k].outputs[0], n['OUT'].inputs[0])
        sc.cycles.samples = spp if k != 'nrm' else 4; bpy.ops.object.bake(type=ty, margin=6, use_clear=True); p = f'{TMP}/{name}_{k}.png'; i.filepath_raw = p; i.file_format = 'PNG'; i.save()
    fm = bpy.data.materials.new('body'); fm.use_nodes = True; t = fm.node_tree; b = t.nodes['Principled BSDF']; tx = {}
    for k in im: q = t.nodes.new('ShaderNodeTexImage'); q.image = im[k]; tx[k] = q
    t.links.new(tx['col'].outputs[0], b.inputs['Base Color']); s = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tx['orm'].outputs[0], s.inputs[0]); t.links.new(s.outputs[1], b.inputs['Roughness']); t.links.new(s.outputs[2], b.inputs['Metallic']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tx['nrm'].outputs[0], nm.inputs[1]); t.links.new(nm.outputs[0], b.inputs['Normal'])
    g = bpy.data.node_groups.new('glTF Material Output', 'ShaderNodeTree'); g.interface.new_socket('Occlusion', in_out='INPUT', socket_type='NodeSocketFloat'); gn = t.nodes.new('ShaderNodeGroup'); gn.node_tree = g; t.links.new(s.outputs[0], gn.inputs[0])
    me.materials.clear(); me.materials.append(fm); [setattr(p, 'material_index', 0) for p in me.polygons]; me.uv_layers.remove(me.uv_layers['lab']); [me.color_attributes.remove(a) for a in list(me.color_attributes)]
    if ex: [ex.data.color_attributes.remove(a) for a in list(ex.data.color_attributes)]; ex.hide_render = False; ex.select_set(True)
    raw = f'{TMP}/{name}.raw.glb'; bpy.ops.export_scene.gltf(filepath=raw, use_selection=True, export_animations=False, export_yup=True, export_image_format='AUTO'); r = subprocess.run(['node', HERE + '/pack.mjs', raw, out, str(tris), str(tex)], capture_output=True, text=True, env={**os.environ, 'ART_NODE': NODE}); print([l for l in (r.stdout or r.stderr).split('\n') if 'KB' in l or 'rror' in l][:1], '%.0fs' % (time.time() - t0), flush=True)
def bounds():
    v = np.concatenate([np.array([x.co[:] for x in o.data.vertices]) for o in PARTS]); return v.min(0), v.max(0)
