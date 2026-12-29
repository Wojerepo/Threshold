"""Shelter-building kinds. python3 props_shelter.py [names]"""
import sys; from lib_model import *; from props_hub import frame, crt, legs, screen
import convert_ph as C
W = {}; TEX = {}
def prop(tex=1024):
    def d(fn): W[fn.__name__] = fn; TEX[fn.__name__] = tex; return fn
    return d
def ph(slug, m, only=None, drop=None, tris=.4):
    """bring a scanned part in, keeping its texture as a bake source via its own UVs"""
    for o in C.load(slug, only, drop):
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d'); src = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image.colorspace_settings.name == 'sRGB'); p = f'{TMP}/ph_{slug}.png'; im = src.copy(); im.scale(1024, 1024); im.filepath_raw = p; im.file_format = 'PNG'; im.save()
        me = o.data; me.uv_layers[0].name = 'lab'; [me.uv_layers.remove(u) for u in list(me.uv_layers)[1:]]; me.materials.clear(); me.materials.append(lab(p, rough=.6)); [setattr(q, 'material_index', 0) for q in me.polygons]; [me.color_attributes.remove(a) for a in list(me.color_attributes)]; a = me.color_attributes.new('part', 'FLOAT_COLOR', 'CORNER'); me.transform(m); PARTS.append(o)
T = Matrix.Translation; RZ = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z'); RX = lambda a: Matrix.Rotation(math.radians(a), 4, 'X')
def studs(xs, h=2.7, d=.09, y=0): [box((.07, d, h - .14), (x, y, .07), timber('#7a6246', 'z'), b=.005) for x in xs]
def wallframe(holes=()):
    box((2., .1, .07), (0, 0, 0), timber(), b=.005); box((2., .1, .07), (0, 0, 2.63), timber(), b=.005); studs((-.965, .965))
CORR = lambda c='#6d5746': mat('corr', c, 'metal_corrugated_rust', .1, None, .1, .1, dirt=.5, k=.15)
def corr(x0, x1, z0, z1, y, m, pitch=.076, amp=.009, thick=.0025):
    n = int((x1 - x0) / pitch * 6); return sheet(lambda u, v: (x0 + (x1 - x0) * u, y + amp * math.sin(u * (x1 - x0) / pitch * 2 * math.pi), z0 + (z1 - z0) * v), n, 1, m, thick)
def skin(x0, x1, z0, z1, seed=0):
    """patched outer face: ply sheets, corrugated iron, planks; back face ply"""
    c = [ply('#86704f', 'z'), ply('#77664c', 'z'), ply('#6d6046', 'x')]; w = x1 - x0
    return c, w
@prop()
def build_wall():
    wallframe(); studs((-.33, .33)); [box((1.0 - .008, .018, 1.28), (x, -.062, z), ply(c, 'z'), b=.002) for x, z, c in ((-.5, .02, '#86704f'), (.5, .02, '#75664d'), (-.5, 1.4, '#7d6b4e'))]; corr(.0, 1.0, 1.25, 2.68, -.066, CORR())
    for i in range(12): z = .03 + i * .222; box((2. if i % 4 else 1.98, .016, .205), (0, .058, z), timber(['#6f583c', '#7d6243', '#65523a'][i % 3]), b=.003)
    box((1.96, .02, .09), (0, -.075, 1.3), steel('#6a655e'), b=.002); bolts([(x, -.088, 1.345) for x in np.linspace(-.9, .9, 10)], dark(), .01); bolts([(x, -.072, z) for x in (-.96, -.36, -.03, .03, .36, .96) for z in (.1, .5, .9, 1.22, 1.5, 2.0, 2.55)], steel(), .006); box((.36, .01, .3), (-.55, -.075, .5), rusty(), (0, 6, 0)); bolts([(-.55 + a * .15, -.081, .65 + b * .12) for a in (-1, 1) for b in (-1, 1)], steel(), .009)
    text('bw', 'SEC 3', 90, 40, (-.55, -.0715, 2.2), .4, .16, '#7d6b4e', (52, 44, 34)); tube([(.72, -.09, .0), (.72, -.09, 1.15), (.78, -.09, 1.2), (.99, -.09, 1.2)], .012, dark())
def doorhole():
    box((2., .1, .07), (0, 0, 2.63), timber(), b=.005); [box((.525, .1, .07), (a * .7375, 0, 0), timber(), b=.005) for a in (-1, 1)]; studs((-.965, .965, -.515, .515)); box((1.1, .1, .1), (0, 0, 2.1), timber(), b=.005)
@prop()
def build_wall_door():
    doorhole(); 
    for a in (-1, 1): box((.52, .018, 2.6), (a * .74, -.062, .05), ply(['#86704f', '#75664d'][a > 0], 'z'), b=.002); box((.52, .018, 2.6), (a * .74, .062, .05), ply('#7a694c', 'z'), b=.002); box((.05, .15, 2.1), (a * .5, 0, 0), steel('#625d55'), b=.004)
    corr(-.48, .48, 2.1, 2.67, -.066, CORR()); box((.96, .018, .55), (0, .062, 2.1), ply(), b=.002); box((1.05, .15, .05), (0, 0, 2.08), steel('#625d55'), b=.004); box((.95, .15, .012), (0, 0, 0), mat('dp', '#55524c', 'diamond_plate', .7, .5, .3, .4), b=.002)
    for z in (.3, 1.05, 1.8): cyl(.018, .12, (.485, -.085, z), dark(), 'z', 10); box((.1, .008, .09), (.55, -.077, z - .045), dark())
    bolts([(a * x, -.073, z) for a in (-1, 1) for x in (.55, .96) for z in (.15, .7, 1.3, 1.95, 2.55)], steel(), .007); text('bwd', 'MASK ON', 120, 34, (0, -.0885, 2.42), .5, .12, '#b49a48'); box((.09, .05, .13), (-.62, -.095, 1.15), paint('#4c5d4f')); cyl(.02, .02, (-.62, -.125, 1.22), plastic('#8d3328'), 'y', 12)
@prop()
def build_wall_window():
    wallframe(); studs((-.6, .6)); box((1.2, .1, .08), (0, 0, .95), timber(), b=.005); box((1.2, .1, .08), (0, 0, 2.05), timber(), b=.005)
    for y in (-.062, .062):
        c = ply('#86704f' if y < 0 else '#75664d', 'z'); box((2., .018, .97), (0, y, .02), c, b=.002); box((2., .018, .56), (0, y, 2.12), ply('#7d6b4e'), b=.002); [box((.4, .018, 1.13), (a * .8, y, .99), ply('#79694d', 'z'), b=.002) for a in (-1, 1)]
        s = steel('#66615a'); [box((1.24, .03, .06), (0, y * 1.05, z), s) for z in (.96, 2.08)]; [box((.06, .028, 1.06), (a * .59, y * 1.05, 1.02), s) for a in (-1, 1)]
    box((.03, .03, 1.1), (0, 0, 1.), steel('#66615a')); quad(1.14, 1.06, (0, 0, 1.55), glass()); wr = steel('#8c8880')
    for i in range(1, 20): box((.0025, .0025, 1.06), (-.57 + i * .057, 0, 1.02), wr, b=0)
    for i in range(1, 19): box((1.14, .0025, .0025), (0, 0, 1.02 + i * .056), wr, b=0)
    bolts([(x, -.082, z) for x in np.linspace(-.55, .55, 6) for z in (.99, 2.11)], dark(), .008); bolts([(a * .96, -.073, z) for a in (-1, 1) for z in (.2, .8, 1.5, 2.2, 2.6)], steel(), .007); box((1.3, .12, .03), (0, -.1 + .06, .93), timber(), b=.004)
@prop()
def build_wall_mesh():
    s = steel('#5c5a54'); [box((.045, .045, 2.7), (a * .975, 0, 0), s) for a in (-1, 1)]; [box((1.9, .04, .04), (0, 0, z), s) for z in (.02, 1.33, 2.64)]; box((.04, .04, 2.6), (0, 0, .04), s); w = steel('#85827a')
    for sg in (1, -1):
        for i in range(-20, 21):
            x0 = i * .1; pts = []
            for z in (.05, 2.65):
                pts.append((x0 + sg * (z - 1.35) * .75, sg * .004, z))
            (ax, y, az), (bx, _, bz) = pts; t0, t1 = 0., 1.
            for lim in (-.955, .955):
                if (ax - lim) * (bx - lim) < 0: t = (lim - ax) / (bx - ax); (t0, t1) = (max(t0, t), t1) if abs(ax) > .955 and (ax - lim) * lim > 0 else (t0, min(t1, t))
            if t1 - t0 > .02 and abs(ax + (bx - ax) * (t0 + t1) / 2) < .955: tube([(ax + (bx - ax) * t, y, az + (bz - az) * t) for t in (t0, t1)], .0028, w, 4, 0)
    [box((.12, .07, .012), (a * .92, 0, 0), s) for a in (-1, 1)]; text('mesh', 'KEEP SHUT', 110, 40, (.45, -.03, 1.7), .4, .15, '#b49a48'); box((.42, .006, .17), (.45, -.022, 1.615), dark())
@prop()
def build_wall_sandbag():
    r = np.random.default_rng(3)
    for k in range(7):
        n = 4; z = k * .152; off = .25 if k % 2 else 0
        for row in ((-.12, .12) if k < 5 else (0,)):
            for i in range(n + (k % 2)):
                x0 = -1 + i * .5 - off; a, b = max(x0, -1), min(x0 + .5, 1); w = b - a; cx = (a + b) / 2 + r.normal(0, .004); c = cloth(['#7c6e52', '#6f6349', '#877858'][r.integers(3)], tile=.7, dirt=.8, bump=.6); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1); j = r.normal(0, .03, 3)
                for v in bm.verts: s = [math.copysign(abs(q) ** .55, q) for q in v.co]; v.co = (s[0] * (w / 2 + .012), s[1] * (.145 if k < 5 else .19), s[2] * .088 * (1 - .12 * s[0] * s[0]) + .012 * math.sin(s[0] * 5 + j[0] * 60) * (s[2] > 0))
                _ = _add_(bm, c, (cx, row + r.normal(0, .008), z + .08), (r.normal(0, 3), r.normal(0, 2), r.normal(0, 2)))
from lib_model import _add as _add_
@prop(512)
def build_pillar():
    t = timber('#7a6246', 'z'); box((.17, .17, 2.2), (0, 0, .42), t, b=.01, seg=2); box((.25, .25, .06), (0, 0, 2.64), timber()); s = dark('#4a4640'); box((.24, .24, .012), (0, 0, 0), s); cyl(.045, .3, (0, 0, .16), s); cyl(.028, .2, (0, 0, .32), steel()); cyl(.055, .035, (0, 0, .3), rusty()); box((.2, .2, .012), (0, 0, .41), s); box((.2, .2, .012), (0, 0, 2.62), s); tube([(-.12, -.0, .3), (.12, 0, .3)], .01, steel())
    [box((.182, .182, .03), (0, 0, z), steel('#6a655e'), b=.003) for z in (.6, 2.4)]; [box((.05, .012, .26), (a * .06, -.09, .42), s) for a in (-1, 1)]; bolts([(a * .06, -.098, z) for a in (-1, 1) for z in (.48, .62)], steel(), .009); text('pil', '2.7', 50, 30, (0, -.0865, 1.5), .1, .06, '#7a6246', (150, 40, 28))
@prop()
def build_floor_wood():
    [box((.09, 1.98, .018), (x, 0, 0), timber('#5d4a34', 'y')) for x in (-.9, 0, .9)]; c = ['#7d6243', '#6f583c', '#8a6e4c', '#65523a']; r = np.random.default_rng(5)
    for i in range(13): y = -1 + .077 + i * .1538; k = r.uniform(-.5, .5); [box((b - a - .004, .149, .022), ((a + b) / 2, y, .018 + r.uniform(-.001, .001)), timber(c[r.integers(4)]), b=.003) for a, b in ((-1, k), (k, 1))]; bolts([(x + r.normal(0, .004), y + s * .045, .0402) for x in (-.9, 0, .9) for s in (-1, 1)], dark(), .005, 'z')
@prop()
def build_floor_tile():
    box((2, 2, .018), (0, 0, 0), concrete('#5f5b52'), b=.002); r = np.random.default_rng(6)
    for i in range(8):
        for j in range(8):
            if (i, j) in ((6, 1), (7, 1)): continue
            c = '#8d897a' if (i + j) % 2 else '#5e655f'; box((.242, .242, .012), (-.875 + i * .25, -.875 + j * .25, .0175), mat('tile', c, 'plastic_aged', 0., .38, .1, .35, '#a39c8a', 0., dirt=.7, k=.9), (r.normal(0, .25), r.normal(0, .25), r.normal(0, .3)), b=.002)
@prop()
def build_floor_metal():
    d = mat('dp', '#5b5953', 'diamond_plate', .8, .48, .5, .4, dirt=.7, k=.85); s = steel('#5c5a54')
    for a in (-1, 1):
        for b in (-1, 1): box((.985, .985, .012), (a * .5, b * .5, .038), d, b=.002)
    [box((.05, 2, .038), (x, 0, 0), s) for x in (-.97, 0, .97)]; [box((2, .05, .037), (0, y, 0), s) for y in (-.97, 0, .97)]; bolts([(a * .5 + c * .45, b * .5 + e * .45, .052) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1) for e in (-1, 1)], dark(), .012, 'z')
def mattress(w, d, z, c, y=0):
    sheet(lambda u, v: ((u - .5) * w, y + (v - .5) * d, z + .11 + .012 * math.sin(u * 17) * math.sin(v * 31) - .03 * max(0, abs(u - .5) * 2 - .85) * 6 - .03 * max(0, abs(v - .5) * 2 - .93) * 8), 14, 26, c, 0); box((w, d, .09), (0, y, z), c, b=.03, seg=2)
@prop()
def bunk_bed():
    s = paint('#4f584d'); [cyl(.024, 1.8, (a * .465, b * .99, .9), s, seg=14) for a in (-1, 1) for b in (-1, 1)]; [cyl(.027, .02, (a * .465, b * .99, .01), rubber(), seg=12) for a in (-1, 1) for b in (-1, 1)]
    for z in (.36, 1.24):
        [box((.03, 1.96, .05), (a * .465, 0, z), s) for a in (-1, 1)]; [box((.92, .03, .05), (0, b * .99, z), s) for b in (-1, 1)]; [box((.9, .02, .006), (0, -.85 + i * .19, z + .035), steel(), b=0) for i in range(10)]; mattress(.88, 1.9, z + .045, cloth('#77705c'))
        sheet(lambda u, v, z=z: (-.5 + u, -.95 + v * 1.22, z + .165 + .022 * math.sin(u * 11 + v * 5) * math.sin(v * 13 + z * 3) - .16 * max(0, abs(u - .5) * 2 - .86) * 6), 22, 24, cloth('#4d5444' if z < 1 else '#5d4a3c'), .012); box((.6, .34, .1), (0, .72, z + .16), cloth('#a39a83'), (4, 0, 3), b=.04, seg=3)
    [cyl(.016, .92, (0, b * .99, z), s, 'x', 10) for b in (-1, 1) for z in (.62, .9, 1.5, 1.7)]; [cyl(.013, .34, (.485, -.45 + 0, .3 + i * .26), s, 'y', 10) for i in range(5)]; [cyl(.014, 1.35, (.485, y, .87), s, seg=10) for y in (-.62, -.28)]; tube([(-.465, -.6, 1.5), (-.465, .2, 1.5)], .012, s); [cyl(.012, .22, (-.465, y, 1.39), s, seg=8) for y in (-.6, .2)]
@prop()
def wood_stove():
    ph('barrel_stove', T((0, 0, .0)) @ Matrix.Diagonal((.98, .95, .92, 1)), tris=.35); s = dark('#3b3834'); r = rusty('#54372a'); cyl(.31, .03, (0, 0, .805), s, seg=28); cyl(.085, 1.7, (0, .1, 1.67), r, seg=18); [cyl(.092, .04, (0, .1, z), s, seg=18) for z in (.86, 1.35, 1.9, 2.45)]; cyl(.13, .02, (0, .1, 2.57), s, seg=20); box((.05, .02, .05), (.0, .0, 1.5), s); tube([(0, .0, 1.12), (.0, -.03, 1.12), (.05, -.05, 1.12)], .006, steel()); lathe([(.001, 0), (.09, 0), (.1, .02), (.1, .11), (.096, .11), (.09, .012), (.001, .012)], (-.13, -.12, .82), paint('#5d6a62')); tube([(-.23, -.12, .9), (-.2, -.12, 1.0), (-.06, -.12, 1.0), (-.03, -.12, .9)], .004, steel()); box((.7, .6, .02), (0, 0, 0), concrete('#5c574e')); [cyl(.045 + .01 * (i % 2), .3, (.2, -.21 + 0 * i, .06 + i * .085), timber('#6a5338', 'x'), 'x', 10) for i in range(2)]; quad(.2, .1, (0, -.297, .2), glow('#ff7a30', 1.6))
@prop()
def water_tank():
    p = plastic('#3e5a63', .5); box((.86, .86, .1), (0, 0, 0), timber(), b=.006); lathe([(.001, .12), (.40, .12), (.43, .16), (.43, .5), (.415, .52), (.415, .56), (.43, .58), (.43, .92), (.415, .94), (.415, .98), (.43, 1.0), (.43, 1.3), (.38, 1.42), (.2, 1.5), (.2, 1.54), (.001, 1.54)], (0, 0, -.02), p, seg=36); cyl(.17, .05, (0, 0, 1.55), dark(), seg=24); [box((.03, .03, .03), (.17 * math.cos(a), .17 * math.sin(a), 1.535), dark()) for a in np.linspace(0, 6.28, 7)[:-1]]
    s = steel(); [cyl(.437, .03, (0, 0, z), s, seg=36, b=.002) for z in (.3, 1.12)]; tube([(.0, -.4, .2), (0, -.44, .2)], .022, brass()); box((.05, .05, .05), (0, -.42, .175), brass()); tube([(0, -.43, .19), (0, -.44, .12)], .014, brass()); cyl(.03, .008, (0, -.42, .25), plastic('#8d3328'), seg=12); tube([(.3, -.33, .16), (.36, -.36, .4), (.36, -.36, 1.2), (.3, -.28, 1.42)], .012, plastic('#b9b39a', .3)); text('wt', 'POTABLE\nBOIL ANYWAY', 130, 70, (0, -.441, .78), .34, .2, '#3e5a63', (205, 200, 176)); gauge((-.24, -.375, 1.1), .045, 'wtg')
@prop()
def air_scrubber():
    g = paint('#5d6a62'); d = dark(); s = steel(); box((.88, .56, .08), (0, 0, .05), d); [cyl(.045, .04, (a * .36, b * .22, .045), rubber(), 'x', 14) for a in (-1, 1) for b in (-1, 1)]; box((.86, .54, .86), (0, 0, .13), g, b=.012, seg=2)
    box((.42, .014, .6), (-.18, -.272, .26), g, b=.006); [box((.34, .02, .012), (-.18, -.282, .33 + i * .036), d, (30, 0, 0), b=0) for i in range(13)]; [box((.03, .025, .06), (.05, -.285, z), s) for z in (.34, .74)]
    lathe([(.15, 0), (.17, 0), (.17, .02), (.15, .03), (.15, 0)], (.24, -.268, .72), s, rot=(90, 0, 0)); cyl(.03, .03, (.24, -.27, .72), d, 'y', 14); [box((.05, .006, .115), (.24 + .085 * math.cos(a), -.27, .72 + .085 * math.sin(a) - .0575), d, (0, 90 - math.degrees(a), 20), b=0) for a in np.linspace(0, 6.28, 6)[:-1]]; [tube([(.24 + math.cos(t) * r_, -.292, .72 + math.sin(t) * r_) for t in np.linspace(0, 6.28, 17)], .003, s, 5, 0) for r_ in (.05, .1, .15)]
    [cyl(.105, .36, (x, .02, 1.19), paint(c), seg=22, b=.012) for x, c in ((-.28, '#7c7a52'), (-.02, '#7c7a52'))]; [cyl(.112, .03, (x, .02, z), s, seg=22) for x in (-.28, -.02) for z in (1.05, 1.32)]; tube([(-.28, .02, 1.36), (-.28, .02, 1.45), (-.02, .02, 1.45), (-.02, .02, 1.36)], .025, rubber(), 10); tube([(.28, .02, .98), (.28, .02, 1.2), (.28, .0, 1.4), (.18, 0, 1.45), (.0, .02, 1.45)], .05, rubber('#33322f'), 12); gauge((.1, -.285, .92), .04, 'as'); knob((.3, -.272, .4), .022, plastic('#1d1c1a')); [cyl(.009, .012, (.2 + i * .05, -.275, .5), glow(c, 1.6), 'y', 10) for i, c in enumerate(('#6fe08a', '#ffb347'))]; text('ast', 'AIR 2  CHANGE FILTERS', 180, 24, (0, -.2715, .19), .5, .05, '#5d6a62', (205, 192, 150))
@prop()
def gun_rack():
    w = timber('#6a5338', 'z'); [box((.05, .28, 1.68), (a * .575, 0, 0), w) for a in (-1, 1)]; box((1.2, .3, .05), (0, 0, .1), timber('#6a5338')); box((1.2, .3, .04), (0, 0, 1.66), timber('#6a5338')); [box((1.1, .012, .185), (0, .13, .16 + i * .19), timber(['#5d4a34', '#66523a'][i % 2])) for i in range(8)]; box((1.1, .06, .04), (0, -.02, 1.12), timber('#6a5338')); [box((.02, .08, .05), (-.44 + i * .125, -.07, 1.12), cloth('#4a4034', 'leather_worn')) for i in range(8)]; box((1.1, .012, .1), (0, -.14, .15), timber('#5d4a34'))
    for i in (0, 2, 5): x = -.44 + i * .125 + .06; box((.035, .11, .3), (x, -.03, .16), wood('#4a3424', 'z'), (6, 0, 0), b=.012, seg=2); cyl(.011, .78, (x, .015, .83), dark(), seg=10, rot=(-3, 0, 0)); box((.032, .05, .28), (x, -.005, .44), wood('#4a3424', 'z'), b=.01); box((.03, .05, .12), (x, -.012, .46), dark())
    box((.34, .24, .16), (.33, 0, 1.18), paint('#5d6350')); text('gr', 'SIGN OUT', 90, 24, (.33, -.121, 1.26), .22, .05, '#c9bf9f'); [box((.1, .12, .08), (-.4 + i * .13, 0, 1.18), cloth('#8a6b45', 'cardboard')) for i in range(4)]
@prop()
def gear_stand():
    s = dark('#48453f'); box((.56, .56, .02), (0, 0, 0), s); cyl(.02, 1.45, (0, 0, .73), s, seg=12); [box((.5, .04, .03), (0, 0, .02), s, (0, 0, a)) for a in (45, -45)]
    c = cloth('#6e6a3e', 'tarp_green'); prof = [(.95, .19, .13), (1.05, .185, .125), (1.2, .2, .13), (1.35, .215, .125), (1.45, .2, .1), (1.5, .1, .07)]
    def torso(u, v):
        z = .62 + v * .9; a = u * 2 * math.pi; r = np.interp(z, [.62, .95, 1.2, 1.38, 1.46, 1.52], [.245, .2, .205, .22, .17, .07]); q = np.interp(z, [.62, .95, 1.2, 1.46, 1.52], [.19, .135, .135, .1, .06]); f = 1 + .035 * math.sin(a * 5 + z * 9) * (1.5 - z); return (math.cos(a) * r * f, math.sin(a) * q * f, z)
    sheet(torso, 36, 18, c, 0); [tube([(a * .19, 0, 1.4), (a * .27, 0, 1.3), (a * .285, -.02, 1.05), (a * .27, -.06, .82)], .058, c, 12) for a in (-1, 1)]; [tube([(a * .27, -.055, .85), (a * .268, -.065, .78), (a * .265, -.075, .72)], .045, rubber(), 10) for a in (-1, 1)]; box((.014, .014, .8), (0, -.14, .64), dark(), (-3, 0, 0)); tube([(.23 * math.cos(t), .16 * math.sin(t), .97) for t in np.linspace(0, 6.28, 19)], .016, cloth('#3f382c', 'leather_worn'), 6, 0); box((.05, .02, .05), (0, -.165, .945), brass()); [box((.09, .05, .12), (a * .12, -.155, .9), cloth('#4d4a38'), b=.012, seg=2) for a in (-1, 1)]
    ball(.1, (0, .02, 1.66), rubber('#4a4540'), (.92, 1.05, 1.18), 18); ph('old_gas_mask', T((0, .0, 1.66)) @ Matrix.Scale(.98, 4), tris=.3); [box((.09, .22, .1), (a * .13, -.05, .02), rubber(), b=.02, seg=2) for a in (-1, 1)]; [cyl(.055, .22, (a * .13, 0, .2), rubber(), seg=14) for a in (-1, 1)]
@prop()
def medical_cabinet():
    p = paint('#b3ae9a', .5); s = steel(); box((.7, .32, 1.56), (0, .01, .04), p, b=.012, seg=2); [box((.05, .05, .05), (a * .3, b * .12, 0), dark()) for a in (-1, 1) for b in (-1, 1)]; box((.62, .006, .82), (0, -.146, .72), dark('#2a2a28')); [box((.6, .02, .012), (0, -.15, z), s) for z in (.97, 1.24)]; r = np.random.default_rng(2)
    for z in (.735, .985, 1.255):
        for i in range(7): x = -.25 + i * .083; h = r.uniform(.07, .15); cyl(.026, h, (x, -.155, z + h / 2), plastic(['#6b3f1c', '#b9b39a', '#4a5b52', '#8d3328'][r.integers(4)]), seg=10) if i % 3 else box((.06, .03, h), (x, -.155, z), cloth(['#b9b09a', '#8a3a2c'][r.integers(2)], 'cardboard'))
    [quad(.3, .8, (a * .155, -.178, 1.12), glass()) for a in (-1, 1)]; [box((w, .02, h), (x, -.17, z), p) for w, h, x, z in ((.66, .05, 0, .69), (.66, .05, 0, 1.51), (.045, .8, -.31, .72), (.045, .8, .31, .72), (.05, .8, 0, .72))]; [cyl(.009, .1, (a * .035, -.19, 1.12), s, seg=8) for a in (-1, 1)]
    [box((.31, .016, .56), (a * .16, -.156, .09), p, b=.005) for a in (-1, 1)]; [cyl(.009, .1, (a * .035, -.18, .5), s, seg=8) for a in (-1, 1)]; box((.09, .003, .2), (.16, -.1655, .27), paint('#4f7a5a')); box((.2, .0035, .09), (.16, -.1655, .325), paint('#4f7a5a')); text('mc', 'MEDICAL', 120, 30, (0, -.181, 1.535), .3, .035, '#4f7a5a', (214, 208, 186))
@prop()
def workbench_heavy():
    t = timber('#7a6246'); d = paint('#4a5550'); s = steel(); [box((.09, .09, .82), (a * .92, b * .35, 0), timber('#6a5338', 'z'), b=.008) for a in (-1, 1) for b in (-1, 1)]; [box((1.9, .09, .06), (0, b * .35, .2), t) for b in (-1, 1)]; [box((2., .16, .07), (0, -.335 + i * .168, .82), timber(['#7a6246', '#6b5539', '#856c4c'][i % 3]), b=.006) for i in range(5)]; box((1.86, .7, .02), (0, 0, .26), ply()); box((1.0, .4, .012), (-.45, -.18, .885), s)
    for i in range(3): box((.5, .02, .13), (.6, -.4, .33 + i * .16), d, b=.006); box((.14, .02, .02), (.6, -.415, .4 + i * .16), s)
    box((.54, .66, .52), (.6, -.05, .29), d); ph('bench_vice_01', T((-.72, -.22, .89)), tris=.7); box((2., .03, .6), (0, .39, .9), mat('peg', '#6b5a42', 'cardboard', 0., .8, .2, .3, '#a98d66', 0.), b=.004); r = np.random.default_rng(1); [box((.004, .004, .004), (-.95 + i * .1, .374, .95 + j * .1), dark(), b=0) for i in range(20) for j in range(6)]
    ph('cross_pein_hammer', T((-.7, .355, 1.2)), tris=.5); ph('pipe_wrench', T((-.45, .35, 1.2)) @ RZ(90), tris=.12); ph('adjustable_wrench', T((-.25, .355, 1.22)), tris=.3); ph('rusted_hacksaw', T((.1, .355, 1.28)), tris=.3); [cyl(.012, .1, (.42 + i * .06, .35, 1.3), plastic(['#8d3328', '#c99a3a', '#2b2a28'][i % 3]), seg=10) for i in range(5)]; [cyl(.004, .12, (.42 + i * .06, .35, 1.19), s, seg=6) for i in range(5)]
    [lathe([(.001, 0), (.035, 0), (.035, .08), (.03, .09), (.001, .09)], (.5 + i * .09, .28, .89), plastic(['#6b3f1c', '#4a5b52', '#b9b39a', '#6b3f1c'][i], .3), seg=14) for i in range(4)]; box((.3, .2, .012), (.35, -.1, .89), cloth('#6b2f26'), (0, 0, 14)); box((.22, .14, .1), (-.2, .25, .89), paint('#5d6350')); tube([(.85, .33, .9), (.88, .3, 1.3), (.8, .1, 1.46), (.72, .0, 1.38)], .01, dark()); lathe([(.02, .06), (.075, 0), (.07, 0), (.016, .05)], (.72, -.01, 1.32), paint('#4c5d4f')); ball(.024, (.72, -.01, 1.335), glow('#ffd9a0', 2))
@prop()
def electronics_bench():
    g = paint('#5a6470'); s = steel(); legs(1.66, .76, .76, g); box((1.7, .8, .04), (0, 0, .76), wood('#6d5138'), b=.006); box((1.62, .02, .2), (0, .36, .5), g); box((.9, .55, .006), (-.05, -.08, .8), rubber('#3c5148')); [box((.03, .3, .56), (a * .82, .24, .8), g) for a in (-1, 1)]; [box((1.66, .3, .025), (0, .24, z), wood('#6d5138')) for z in (1.08, 1.34)]
    crt('scope', .3, .24, .26, (-.56, .22, .8), ('~~/\\_/\\__', '  50 HZ', '  LOCK'), '#6b6f66'); box((.34, .24, .18), (-.15, .24, .8), paint('#6b6f66')); gauge((-.24, .118, .9), .04, 'e1'); gauge((-.14, .118, .9), .04, 'e2'); [knob((-.06, .12, .84 + i * .05), .012, plastic('#1d1c1a')) for i in range(3)]; box((.4, .22, .12), (.35, .24, 1.105), paint('#56685c')); [knob((.22 + i * .06, .13, 1.16), .016, plastic('#1d1c1a')) for i in range(5)]
    for i in range(6): 
        for j in range(3): box((.085, .1, .055), (-.72 + i * .092, .2, 1.107 + j * .062), plastic(['#4d6d7a', '#8d3328', '#b49a48', '#4a5b52'][(i + j * 2) % 4]), b=.004)
    ph('circuit_board', T((.02, -.1, .81)) @ Matrix.Scale(.7, 4), tris=.12); ph('retro_multimeter', T((.45, -.05, .81)) @ RZ(-20), tris=.25); cyl(.03, .06, (.72, -.2, .83), dark()); tube([(.72, -.2, .86), (.7, -.22, .95), (.66, -.25, 1.0)], .006, s); cyl(.011, .12, (.64, -.27, 1.02), plastic('#b86a2a'), rot=(50, 0, 30), seg=10); [cyl(.045, .05, (.45 + i * .1, .22, 1.39), [brass(), rubber('#6b2219'), rubber()][i], 'x', 18) for i in range(3)]; box((.34, .24, .1), (-.4, .22, 1.365), cloth('#8a6b45', 'cardboard')); tube([(-.8, .1, .8), (-.8, .08, 1.2), (-.6, -.05, 1.36), (-.4, -.12, 1.28)], .009, dark()); cyl(.09, .03, (-.4, -.13, 1.25), plastic('#b9b39a'), seg=24); cyl(.07, .006, (-.4, -.13, 1.233), glow('#fff2d8', 1.8), seg=24)
@prop()
def distillery():
    s = paint('#4a4d47'); cu = mat('copper', '#94603c', 'steel_worn', .95, .36, .1, .3, '#c08a5a', 1., dirt=.6, k=.95); frame(1.18, .56, .5, s, .035); box((1.16, .54, .02), (0, 0, .48), steel()); cyl(.14, .1, (-.3, 0, .3), dark(), seg=20); tube([(-.3, 0, .28), (0, .1, .2), (.3, .15, .1)], .012, rubber('#b86a2a')); lathe([(.001, 0), (.2, 0), (.22, .03), (.22, .42), (.2, .5), (.1, .58), (.06, .62), (.06, .74), (.001, .74)], (-.3, 0, .5), cu, seg=32); [cyl(.226, .02, (-.3, 0, z), brass(), seg=32) for z in (.62, .9)]
    [box((.03, .012, .04), (-.3 + .225 * math.cos(a), .225 * math.sin(a), .9), brass()) for a in np.linspace(0, 6.28, 9)[:-1]]; tube([(-.3, 0, 1.2), (-.3, 0, 1.5), (-.05, 0, 1.56), (.25, 0, 1.45), (.3, 0, 1.3)], .025, cu, 12); lathe([(.001, 0), (.17, 0), (.18, .5), (.18, .52), (.165, .52), (.16, .03), (.001, .03)], (.3, 0, .75), timber('#6a5338', 'z'), seg=20); [cyl(.183, .02, (.3, 0, z), steel(), seg=20) for z in (.85, 1.15)]; tube([(.3 + .12 * math.cos(t), .12 * math.sin(t), 1.22 + t * .012) for t in np.linspace(0, 12.5, 40)], .011, cu, 8, 0); [box((.05, .05, .25), (.3 + a * .13, b * .13, .5), s) for a in (-1, 1) for b in (-1, 1)]
    tube([(.3, -.17, .8), (.3, -.23, .8), (.3, -.23, .72)], .011, cu); lathe([(.001, 0), (.06, 0), (.065, .02), (.065, .13), (.03, .17), (.03, .2), (.024, .2), (.024, .16), (.001, .02)], (.3, -.23, .5), plastic('#8fa39a', .15), seg=18); gauge((-.3, -.222, .8), .05, 'dst'); text('dl', 'NOT FOR SALE', 120, 26, (0, -.2805, .478), .4, .03, '#4a4d47', (205, 192, 150)); [cyl(.045, .24, (-.35 + i * .13, -.05, .2), plastic(['#4a5b3a', '#6b3f1c', '#8fa39a'][i % 3], .2), seg=12) for i in range(5)]; box((1.1, .5, .015), (0, 0, .07), ply())
@prop()
def map_board():
    w = timber('#5d4a34'); box((1.56, .02, 1.16), (0, .02, .02), mat('cork', '#8a6b48', 'cardboard', 0., .95, .5, .2, '#a98d66', 0.)); [box(q, p, w) for q, p in (((1.6, .05, .05), (0, 0, 0)), ((1.6, .05, .05), (0, 0, 1.15)), ((.05, .05, 1.1), (-.775, 0, .05)), ((.05, .05, 1.1), (.775, 0, .05)))]
    def m(q, W, H):
        r = np.random.default_rng(8)
        for k in range(9): x, y = r.uniform(.05, .8) * W, r.uniform(.05, .75) * H; w_, h_ = r.uniform(.08, .22) * W, r.uniform(.1, .22) * H; q.rectangle([x, y, x + w_, y + h_], outline=(60, 66, 80), width=5); q.text((x + 14, y + 8), 'R%02d' % (k * 5 + 2), font=fnt(34), fill=(60, 66, 80))
        for k in range(14): x, y = r.uniform(.05, .95) * W, r.uniform(.05, .95) * H; q.line([(x, y), (x, y + r.uniform(-.2, .2) * H), (x + r.uniform(-.2, .2) * W, y)], fill=(90, 96, 104), width=4)
        q.line([(W * .1, H * .8), (W * .35, H * .55), (W * .6, H * .62), (W * .85, H * .2)], fill=(160, 40, 28), width=12); q.ellipse([W * .8, H * .13, W * .9, H * .27], outline=(160, 40, 28), width=12); q.text((W * .5, H * .93), 'CORRECT AS OF YESTERDAY', font=fnt(40), fill=(60, 50, 40), anchor='mm')
    quad(.95, .72, (-.22, .006, .68), lab(label('bigmap', 380, 290, m, '#cdbf98')), (90, 0, 1.2)); y = .004; notes = lambda q, W, H: [q.line([(16, 24 + i * 22), (W - 16 - (i * 61 % 80), 24 + i * 22)], fill=(60, 56, 50), width=5) for i in range(12)]
    for i, (x, z, a, c) in enumerate(((.45, .95, 3, '#d9cfae'), (.62, .66, -4, '#cdbf98'), (.42, .5, 2, '#c9b56a'), (.6, .28, -2, '#d9cfae'), (-.55, .17, 4, '#c9b56a'), (-.2, .16, -3, '#d9cfae'), (.15, .17, 2, '#b9c0b0'))): quad(.2, .22, (x, y - i * .0004, z), lab(label(f'note{i}', 70, 76, notes, c)), (90, 0, 0) if 0 else (90, a, 0)); ball(.008, (x, -.006, z + .09), plastic(['#8d3328', '#c99a3a', '#3f6b7a'][i % 3], .3), seg=8)
    st = plastic('#8d2a20'); [tube([a, b], .0022, st, 4, 0) for a, b in (((-.45, -.006, .5), (.45, -.006, .95)), ((.45, -.006, .95), (.1, -.006, .75)), ((.1, -.006, .75), (.6, -.006, .37)))]
@prop(512)
def ceiling_lamp():
    p = paint('#4c5d4f', .6); tube([(0, 0, 2.65), (0, 0, 2.52)], .008, rubber()); cyl(.05, .03, (0, 0, 2.635), dark()); lathe([(.03, .2), (.05, .2), (.07, .15), (.22, .03), (.25, 0), (.243, 0), (.21, .028), (.06, .14), (.03, .15)], (0, 0, 2.32), p, seg=32); cyl(.03, .05, (0, 0, 2.47), plastic('#1d1c1a')); ball(.045, (0, 0, 2.4), glow('#ffd9a0', 3), (1, 1, 1.25)); s = steel(); [tube([(.06 * math.cos(a), .06 * math.sin(a), 2.45), (.085 * math.cos(a), .085 * math.sin(a), 2.38), (.05 * math.cos(a), .05 * math.sin(a), 2.31), (0, 0, 2.3)], .0035, s, 6, 2) for a in np.linspace(0, 6.28, 7)[:-1]]; [tube([(r * math.cos(t), r * math.sin(t), z) for t in np.linspace(0, 6.28, 19)], .0035, s, 5, 0) for r, z in ((.08, 2.38), (.055, 2.32))]
@prop(512)
def wall_lamp():
    p = paint('#4c5d4f', .6); s = steel(); box((.16, .025, .2), (0, .0875, .08), p, b=.008); cyl(.07, .05, (0, .055, .18), p, 'y', 24); ball(.055, (0, -.01, .18), glow('#ffd9a0', 2.6), (1, 1.15, 1)); [tube([(.068 * math.cos(a), .03, .18 + .068 * math.sin(a)), (.07 * math.cos(a), -.04, .18 + .07 * math.sin(a)), (.02 * math.cos(a), -.085, .18 + .02 * math.sin(a))], .004, s, 6, 2) for a in np.linspace(0, 6.28, 7)[:-1]]; tube([(.07 * math.cos(t), -.03, .18 + .07 * math.sin(t)) for t in np.linspace(0, 6.28, 19)], .004, s, 5, 0); tube([(0, .08, .28), (0, .08, .35)], .012, dark()); bolts([(a * .06, .072, z) for a in (-1, 1) for z in (.1, .26)], s); lathe([(.1, 0), (.14, .05), (.137, .05), (.097, 0)], (0, .035, .18), p, rot=(90, 0, 0))
@prop(512)
def string_lights():
    c = rubber(); z = lambda x: 2.55 - .11 * (1 - (((x + 1.5) % 1.5) / .75 - 1) ** 2); tube([(x, 0, z(x)) for x in np.linspace(-1.5, 1.4999, 40)], .005, c, 6, 0); [box((.03, .06, .04), (x, .02, 2.54), dark()) for x in (-1.48, 0, 1.48)]
    for i in range(12): x = -1.36 + i * .248; cyl(.014, .045, (x, 0, z(x) - .025), plastic('#1d1c1a'), seg=10); ball(.021, (x, 0, z(x) - .065), glow(['#ffcf8a', '#ffcf8a', '#ff9d5c'][i % 3], 2.4), (1, 1, 1.3), 10)
@prop()
def tarp_partition():
    s = steel(); cyl(.016, 2., (0, 0, 2.34), s, 'x', 12); [box((.05, .05, .1), (a * .97, .0, 2.3), dark()) for a in (-1, 1)]; sheet(lambda u, v: (-.94 + u * 1.88, (.03 * math.sin(u * 21 + 1.3 * math.sin(v * 3)) + .012 * math.sin(u * 47 + v * 5)) * (1.1 - .55 * v), .04 + v * 2.25 - .02 * (math.cos(u * 6 * 2 * math.pi) < 0) * v), 72, 16, cloth('#4b5446', 'tarp_green', bump=.8), .004); [tube([(x, -.02, 2.27), (x, -.02, 2.35), (x, .02, 2.35), (x, .02, 2.27)], .003, s, 5, 2) for x in np.linspace(-.9, .9, 7)]; box((.42, .012, .34), (.35, -.034, .9), cloth('#6b5b3a'), (0, 5, 0), b=.003); sheet(lambda u, v: (-.94 + u * 1.88, .0 + .03 * math.sin(u * 21) * 1.1, .01 + v * .05), 40, 2, cloth('#39402f', 'tarp_green'), .02)
@prop()
def footlocker():
    p = paint('#50584a', .7); s = steel(); box((.93, .48, .33), (0, 0, .02), p, b=.008); box((.95, .5, .13), (0, 0, .36), p, b=.012, seg=2); box((.94, .49, .012), (0, 0, .35), dark()); [box((.03, .5, .32), (a * .46, 0, .02), s) for a in (-1, 1)]; [box((.09, .02, .1), (x, -.247, .33), s) for x in (-.3, 0, .3)]; tube([(-.02, -.265, .34), (-.02, -.265, .37), (.02, -.265, .37), (.02, -.265, .34)], .005, brass()); box((.05, .025, .05), (0, -.265, .3), brass(), b=.008); [tube([(a * .465, -.08, .25), (a * .49, -.07, .2), (a * .49, .07, .2), (a * .465, .08, .25)], .01, cloth('#3f382c', 'leather_worn')) for a in (-1, 1)]; text('fl', 'PROPERTY OF NOBODY', 190, 36, (0, -.2415, .16), .56, .09, '#50584a', (205, 192, 150)); bolts([(a * x, -.243, z) for a in (-1, 1) for x in (.44, .2) for z in (.05, .29)], s); [box((.9, .04, .02), (0, y, 0), timber()) for y in (-.18, .18)]
@prop()
def kitchen_unit():
    c = paint('#7f8a7c', .5); t = wood('#7a6246'); s = steel(); box((1.56, .52, .09), (0, .04, 0), dark()); box((1.6, .6, .76), (0, .02, .09), c, b=.006); box((1.6, .65, .04), (0, 0, .85), t, b=.006)
    for i in range(4): x = -.6 + i * .4; box((.375, .02, .5), (x, -.288, .12), c, b=.005); box((.375, .02, .17), (x, -.288, .65), c, b=.005); cyl(.008, .1, (x, -.312, .735), s, 'x', 8); cyl(.008, .1, (x + (.13 if i % 2 == 0 else -.13), -.312, .52), s, seg=8)
    box((.5, .42, .012), (-.45, 0, .885), s); box((.42, .34, .008), (-.45, 0, .894), dark('#1c1b1a'), b=0); [box(q, p, s) for q, p in (((.44, .02, .02), (-.45, -.18, .885)), ((.44, .02, .02), (-.45, .18, .885)))]; tube([(-.45, .24, .89), (-.45, .24, .93), (-.45, .2, .95), (-.45, .1, .94)], .011, s); [cyl(.016, .02, (-.45 + a * .08, .24, .9), plastic('#8d3328' if a > 0 else '#3f6b7a'), seg=10) for a in (-1, 1)]; box((.44, .36, .05), (.4, .02, .89), paint('#3a3a37')); [(cyl(.075, .008, (.3 + a * .2, .02, .944), dark(), seg=20)) for a in (0, 1)]; [box((.15, .01, .012), (.3 + a * .2, .02, .944), s, (0, 0, r)) for a in (0, 1) for r in (0, 90)]; box((.3, .2, .02), (0, -.1, .89), timber('#8a6e4c'))
@prop()
def shower():
    s = steel('#6d6a62'); box((.9, .9, .1), (0, 0, 0), mat('tray', '#a9a594', 'plastic_aged', 0., .4, .1, .4, '#6f6a62', .5)); box((.78, .78, .01), (0, 0, .1), mat('dp', '#6b6963', 'diamond_plate', .8, .4, .4)); [cyl(.018, 2.1, (a * .42, b * .42, 1.15), s, seg=12) for a in (-1, 1) for b in (-1, 1)]; [cyl(.015, .84, (0, b * .42, 2.18), s, 'x', 10) for b in (-1, 1)]; [cyl(.015, .84, (a * .42, 0, 2.18), s, 'y', 10) for a in (-1, 1)]; corr(-.42, .42, .1, 2.0, .43, CORR('#76736a')); cu = mat('copper', '#94603c', 'steel_worn', .95, .36, .1, .3, '#c08a5a', 1., k=.95); tube([(0, .39, .5), (0, .39, 2.05), (0, .3, 2.12), (0, .08, 2.12), (0, .05, 2.05)], .011, cu); lathe([(.015, .06), (.03, .04), (.09, 0), (.001, 0)], (0, .05, 2.0), steel(), seg=20); [cyl(.03, .02, (a * .06, .38, 1.1), plastic('#8d3328' if a > 0 else '#3f6b7a'), 'y', 12) for a in (-1, 1)]; cyl(.012, .2, (0, .39, 1.1), cu, 'x', 10)
    fold = lambda u, v, a: .02 * math.sin(u * 40 + math.sin(v * 4)) * (1.2 - .5 * v)
    sheet(lambda u, v: (-.43 + fold(u, v, 0), -.42 + u * .84, .14 + v * 2.0), 40, 10, cloth('#8d9a92', 'plastic_aged', bump=.2), .004); sheet(lambda u, v: (-.42 + u * .34, -.43 + fold(u * .6, v, 0) * 1.5, .14 + v * 2.0), 30, 10, cloth('#8d9a92', 'plastic_aged', bump=.2), .004); box((.16, .1, .015), (.3, .36, 1.2), s); box((.07, .045, .03), (.3, .35, 1.215), plastic('#b9ac7a', .4), b=.01)
@prop()
def radio_station():
    g = paint('#56604e'); s = steel(); w = wood('#6d5138'); legs(1.36, .66, .72, dark()); box((1.4, .7, .035), (0, 0, .72), w, b=.006); box((.4, .5, .45), (.45, .05, .2), g); [box((.36, .014, .19), (.45, -.205, .225 + i * .21), g) for i in range(2)]
    box((.62, .36, .4), (-.3, .12, .755), g, b=.012, seg=2); box((.56, .01, .34), (-.3, -.065, .785), dark('#3a3d38')); gauge((-.48, -.072, 1.02), .05, 'r1'); gauge((-.35, -.072, 1.02), .05, 'r2'); cyl(.06, .03, (-.14, -.085, 1.0), plastic('#1d1c1a'), 'y', 24); cyl(.075, .006, (-.14, -.072, 1.0), brass(), 'y', 24); [knob((-.52 + i * .075, -.07, .9), .017, plastic('#1d1c1a')) for i in range(6)]; [cyl(.005, .03, (-.52 + i * .05, -.085, .83), s, 'y', 6) for i in range(7)]; cyl(.008, .012, (-.08, -.074, .83), glow('#ffb347', 1.8), 'y', 10); text('rs', 'LISTEN FIRST', 110, 22, (-.3, -.0705, 1.1), .26, .025, '#3a3d38', (205, 192, 150))
    box((.4, .3, .3), (.35, .14, .755), g, b=.01); [tube([(.35 + r * math.cos(t), -.018, .905 + r * math.sin(t)) for t in np.linspace(0, 6.28, 17)], .004, s, 5, 0) for r in (.03, .06, .09, .12)]; cyl(.13, .008, (.35, -.012, .905), cloth('#3b362c'), 'y', 24); box((.34, .26, .14), (.35, .14, 1.055), paint('#6b6f66')); [knob((.24 + i * .07, .008, 1.12), .014, plastic('#1d1c1a')) for i in range(4)]
    cyl(.05, .02, (.1, -.2, .765), dark()); tube([(.1, -.2, .77), (.1, -.2, .9), (.1, -.23, .95)], .007, s); lathe([(.001, 0), (.028, .005), (.032, .03), (.028, .055), (.001, .06)], (.1, -.24, .95), dark(), rot=(60, 0, 0)); tube([(-.55, -.24, .78), (-.58, -.24, .86), (-.5, -.24, .92), (-.42, -.24, .86), (-.45, -.24, .78)], .008, dark()); [cyl(.038, .03, (x, -.24, .795), rubber(), 'x', 16) for x in (-.56, -.44)]; cyl(.012, .28, (-.52, .24, 1.29), s, seg=10, r2=.003); quad(.26, .19, (-.2, -.24, .757), lab(label('log', 100, 72, lambda q, W, H: [q.line([(16, 24 + i * 24), (W - 16 - (i * 71 % 120), 24 + i * 24)], fill=(60, 56, 50), width=5) for i in range(11)], '#d9cfae')), (0, 0, -7)); [tube([(-.4 + i * .3, .3, .9), (-.3 + i * .2, .34, .6), (.0, .32, .3), (.1 * i, .3, .012)], .009, rubber()) for i in range(3)]
if __name__ == '__main__':
    for k in sys.argv[1:] or W:
        try: reset(); W[k](); lo, hi = bounds(); print(k, (hi - lo).round(2), 'z0 %.2f' % lo[2], end=' '); build(f'{ART}/props/{k}.glb', TEX[k], 9000)
        except Exception as e: import traceback; print('FAIL', k); traceback.print_exc()
