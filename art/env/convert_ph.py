"""Poly Haven models -> props/items glb. python3 convert_ph.py props|items [names]"""
import sys, os, re, json, math, subprocess
import bpy, numpy as np
from mathutils import Matrix, Vector
import lib_fetch as F, ph_models as P
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../packages/client/public/art')); TMP = '/tmp/claude-0/s/887428217987/scratchpad/art/work/env'; os.makedirs(TMP, exist_ok=True)
NODE = os.environ.get('ART_NODE', '/tmp/claude-0/s/887428217987/scratchpad/art/node')
DIM = {k: tuple(float(x) for x in v) for k, *v in re.findall(r'(\w+): p\(([\d.]+), ([\d.]+), ([\d.]+)', open(os.path.join(ROOT, '../../../shared/src/props.ts')).read())}
DIM.update(ammo_crate=(.8, .45, .4), generator_large=(1.8, .9, 1.3), wood_stove=(.7, .6, 2.6))
# only=object regex, rot=(x,y,z) degrees, max tris, tex px, stretch=per-axis freedom, add=callable
O = {
 'bookshelf': dict(st=.28), 'desk': dict(tex=768, st=.25), 'couch_a': dict(tex=768), 'couch_b': dict(tex=768, st=.2), 'shelf_b': dict(pre=.1), 'bench': dict(st=.4), 'trash_can': dict(only='rust|^(?!.*rust).{0,0}$', drop='lid'), 'car_b': dict(tex=1024, tris=9000),
 'plant': dict(tris=9000, dec={'leaves': .07, 'pebbles': .02, 'pot': .3, 'stem': .3}), 'rock_a': dict(tris=2800, tex=768, st=.25, rot=(0, 0, 90), dec={'boulder': .045}), 'rock_b': dict(tris=2600, tex=768, st=.5), 'boulder': dict(tris=5000, tex=1024), 'dead_tree': dict(rot=(0, -90, 0), tris=6000, tex=1024, st=0, byh=1),
 'suitcase': dict(only='_02_', st=.2), 'float_ring': dict(rot=(90, 0, 0)), 'radio_set': dict(drop='antenna|microphone|cable|plug', st=.2), 'generator_large': dict(rot=(0, 0, 90), tris=9000, tex=768), 'street_lamp': dict(byh=1), 'stove': dict(st=.35), 'tv': dict(st=.2, tex=768), 'extinguisher': dict(byh=1), 'desk_lamp': dict(byh=1), 'round_table': dict(st=.3), 'ammo_crate': dict(st=.2), 'dresser_b': dict(), 'shelf_a': dict(st=.35), 'generator': dict(tris=8000, st=.2), 'toolbox': dict(st=.35), 'nightstand': dict(st=.2),
}
I = {  # grip height as fraction of the long axis; grip 'up' = shaft on +Y, 'forward' = points along -Z
 'crowbar': dict(g=.28, s=1.15), 'pipe_wrench': dict(g=.3, rot=(0, 0, 90)), 'fire_axe': dict(g=.3, s=1.25, rot=(0, 0, 180), tint=(.9, .62, .55)), 'extinguisher': dict(g=.8, s=.85), 'flashlight': dict(rot=(0, 0, 180), grip='forward', g=.5), 'jug': dict(), 'fuel_can': dict(tint=(1., .55, .45)), 'bat': dict(g=.2), 'hammer': dict(g=.3),
 'knife': dict(g=.25, s=1.35), 'cleaver': dict(g=.2, s=.7), 'pan': dict(rot=(-90, 0, 0), g=.2), 'welding_torch': dict(g=.4), 'lantern': dict(g=.95), 'apple': dict(), 'potato': dict(), 'circuit': dict(), 'wall_clock': dict(), 'duck': dict(s=.5), 'tape': dict(s=2.), 'search_lamp': dict(rot=(0, 0, 180), grip='forward', g=.8), 'notebook': dict(only='closed'),
}
GR = {'chair_a': (.8, .62, .59, .52), 'couch_b': (.9, .55, .50, .42), 'armchair_a': (.9, .55, .52, .45), 'barrel_a': (.4, .62, .62, .58), 'barrel_b': (.45, .72, .72, .66), 'boulder': (.3, .55, .53, .5), 'rock_a': (.5, .62, .6, .57), 'rock_b': (.4, .52, .5, .48), 'bench': (.55, .75, .75, .72), 'dresser_a': (.8, .68, .65, .57),
 'stove': (.8, .74, .72, .64), 'float_ring': (.7, .8, .76, .72), 'shelf_b': (.6, .62, .6, .56), 'plant': (.7, .75, .75, .7), 'extinguisher': (.8, .75, .72, .7), 'generator': (.75, .78, .76, .72), 'car_b': (.6, .7, .7, .7), 'generator_large': (.75, .72, .7, .66), 'round_table': (.75, .75, .75, .75)}
def bounds(ms):
    v = np.concatenate([np.array([(o.matrix_world @ x.co)[:] for x in o.data.vertices]) for o in ms]); return v.min(0), v.max(0)
def load(slug, only=None, drop=None):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=F.ph_model(slug)); bpy.context.view_layer.update(); new = [o for o in bpy.data.objects if o not in before]; ms = []
    for o in new:
        if o.type == 'MESH' and o.data.materials and 'Icosphere' not in o.name and not (only and not re.search(only, o.name)) and not (drop and re.search(drop, o.name)):
            mw = o.matrix_world.copy(); o.parent = None; o.data = o.data.copy(); o.data.transform(mw); o.matrix_world = Matrix(); ms.append(o)
    bpy.context.view_layer.update(); keep = set(ms); [bpy.data.objects.remove(o) for o in new if o not in keep]; return ms
def xf(ms, m): [o.data.transform(m) for o in ms]; bpy.context.view_layer.update()
def finish(ms, out, tris, tex, grade=(.82, .86, .85, .82)):
    raw = f'{TMP}/{os.path.basename(out)}'; bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = ob.data.name = os.path.basename(out)[:-4]
    bpy.ops.export_scene.gltf(filepath=raw, use_selection=True, export_apply=True, export_animations=False, export_yup=True, export_cameras=False, export_lights=False)
    r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pack.mjs'), raw, out, str(tris), str(tex)], capture_output=True, text=True, env={**os.environ, 'ART_NODE': NODE, 'GRADE': json.dumps(grade)}); print(r.stdout.strip() or r.stderr[-600:], flush=True)
def decimate(ms, dec):
    for o in ms:
        for k, r in dec.items():
            if k in o.name: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
def rot(r): return Matrix.Rotation(math.radians(r[2]), 4, 'Z') @ Matrix.Rotation(math.radians(r[1]), 4, 'Y') @ Matrix.Rotation(math.radians(r[0]), 4, 'X')
def prop(k):
    slug = P.PROPS[k][0]; o = O.get(k, {}); kind = k if k in DIM else re.sub(r'_[ab]$', '', k); T = np.array(DIM[kind]); bpy.ops.wm.read_factory_settings(use_empty=True)
    ms = load(slug, None if k == 'trash_can' else o.get('only'), o.get('drop'))
    if k == 'trash_can': ms = [m for m in ms if 'rust' in m.name]
    if k == 'cardboard_boxes':
        base = ms[0]; dm = base.modifiers.new('d', 'DECIMATE'); dm.ratio = .09; bpy.context.view_layer.objects.active = base; bpy.ops.object.modifier_apply(modifier='d'); L = []
        for (x, y, z, r, s) in ((-.21, .13, 0, 4, 1.05), (.22, .1, 0, 93, 1.1), (.02, -.2, 0, 178, .8), (-.2, .12, .36, -9, .95), (.2, .1, .375, 84, .86), (-.17, .1, .68, 12, .62)):
            c = base.copy(); c.data = base.data.copy(); bpy.context.collection.objects.link(c); c.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(r), 4, 'Z') @ Matrix.Scale(s, 4)); L.append(c)
        bpy.data.objects.remove(base); ms = L
    if 'dec' in o: decimate(ms, o['dec'])
    if 'rot' in o: xf(ms, rot(o['rot']))
    lo, hi = bounds(ms); d = hi - lo; q = T / d; s = q[2] if o.get('byh') else min(float(np.exp(np.log(q).mean())), float(q.min()) * 1.15); st = o.get('st', .1); ax = np.clip(q / s, 1 - st, 1 + st) if not o.get('byh') else np.ones(3); sc = s * ax
    xf(ms, Matrix.Diagonal((*sc, 1)) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))); lo, hi = bounds(ms); got = hi - lo
    off = got / T - 1
    if np.abs(off).max() > .15: print('  FOOTPRINT', k, 'want', T, 'got', got.round(2))
    finish(ms, f'{ROOT}/props/{k}.glb', o.get('tris', 6000), o.get('tex', 512), GR.get(k, (.82, .86, .85, .82)))
def item(k):
    o = I[k]; bpy.ops.wm.read_factory_settings(use_empty=True); ms = load(P.ITEMS[k], o.get('only'))
    if 'rot' in o: xf(ms, rot(o['rot']))
    s = o.get('s', 1); lo, hi = bounds(ms); c = (lo + hi) / 2; g = o.get('g', .5)
    if o.get('grip') == 'forward': c[1] = lo[1] + (hi[1] - lo[1]) * (.4); c[2] = lo[2] + (hi[2] - lo[2]) * g
    else: c[2] = lo[2] + (hi[2] - lo[2]) * g
    xf(ms, Matrix.Scale(s, 4) @ Matrix.Translation(Vector(-c)))
    if 'tint' in o:
        for m in {m for x in ms for m in x.data.materials}:
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED' and n.inputs['Base Color'].links:
                    src = n.inputs['Base Color'].links[0].from_socket; mx = m.node_tree.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; m.node_tree.links.new(src, mx.inputs[6]); mx.inputs[7].default_value = (*o['tint'], 1); m.node_tree.links.new(mx.outputs[2], n.inputs['Base Color'])
    finish(ms, f'{ROOT}/items/{k}.glb', 3500, 512 if k not in ('apple', 'potato', 'duck', 'tape') else 256)
if __name__ == '__main__':
    os.makedirs(ROOT + '/props', exist_ok=True); os.makedirs(ROOT + '/items', exist_ok=True)
    fn, tab = (prop, P.PROPS) if sys.argv[1] == 'props' else (item, P.ITEMS)
    for k in sys.argv[2:] or tab:
        try: fn(k)
        except Exception as e: print('FAIL', k, repr(e), flush=True)
