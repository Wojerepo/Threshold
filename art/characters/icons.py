"""Inventory icons: every gear item and pack on transparency, lit from the top left."""
import sys, os
import numpy as np
from PIL import Image
from render import *
IC = os.path.abspath(mh.OUT + '/../icons'); os.makedirs(IC, exist_ok=True)
VIEWS = {'gloves': (-140, 20), 'gauntlets': (-140, 20), 'boots_c': (55, 14), 'boots': (55, 14), 'sneak': (55, 16), 'backp': (150, 8), 'scarf': (20, 12), 'mask': (32, 6), 'lanya': (14, 4), 'harne': (22, 4), 'tool_': (24, 16), 'kneep': (18, 4)}
def icon(name, slot):
    bl.reset(); MATS.clear(); bl.studio((512, 512), 24); sc = bl.bpy.context.scene; sc.render.film_transparent = True; pose = None
    for o in list(sc.objects):
        if o.type == 'LIGHT': bl.bpy.data.objects.remove(o)
    if slot == 'body': pose = clip_frames('idle', n=1)[0]
    if name in ('kneepads',): pose = clip_frames('idle', n=1)[0]
    for o in load(name, pose): pass
    if name.startswith(('gloves', 'gauntlets')):
        for o in list(sc.objects):
            if o.type == 'MESH':
                import bmesh; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x > 0], context='VERTS'); bm.to_mesh(o.data); bm.free()
    ob = [o for o in sc.objects if o.type == 'MESH']; V = np.concatenate([bl.coords(o) for o in ob if len(o.data.vertices)]); c = (V.min(0) + V.max(0)) / 2; r = np.linalg.norm(V - c, axis=1).max(); yaw, pit = next((v for k, v in VIEWS.items() if name.startswith(k)), (26, 6)); yr = np.radians(yaw)
    right = np.array([np.cos(yr), 0, -np.sin(yr)]); fwd = np.array([np.sin(yr), 0, np.cos(yr)])
    def area(d, e, s, col): 
        l = bl.bpy.data.lights.new('a', 'AREA'); l.size = s * r; l.energy = e * r * r; l.color = col; o = bl.bpy.data.objects.new('a', l); sc.collection.objects.link(o); p = c + d * r * 3.2; o.location = bl.g2b(p).tolist(); o.rotation_euler = Vector_(bl.g2b(c - p)).to_track_quat('-Z', 'Y').to_euler()
    from mathutils import Vector; global Vector_; Vector_ = lambda v: Vector(v.tolist())
    up = np.array([0, 1., 0]); area(bl.np.array(-right * .8 + up * 1.0 + fwd * .8), 330, 1.0, (1, .95, .86)); area(right * 1.0 + up * .1 + fwd * .5, 60, 2.0, (.75, .85, 1)); area(right * .6 + up * .8 - fwd * 1.1, 200, .9, (.85, .93, 1)); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    bl.orbit(yaw, r * 5.2, c, pit, 26); p = bl.shot(mh.WORK + f'/ic_{name}.png'); im = Image.open(p).convert('RGBA'); bb = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox(); im = im.crop(bb); s = 248 / max(im.size); im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS); W, H = im.width + 8, im.height + 8; o = Image.new('RGBA', (W, H)); o.paste(im, (4, 4)); return o
if __name__ == '__main__':
    M = manifest()['wear']; names = sys.argv[1:] or list(M)
    for n in names:
        slot = M[n]['slot']; id_ = ('item.pack.' if slot in ('rig', 'backpack') else 'item.gear.') + n; icon(n, slot).save(f'{IC}/{id_}.webp', quality=88)
    fs = [f for f in sorted(os.listdir(IC)) if f.split('.')[2] in M]; S = Image.new('RGB', (9 * 150, ((len(fs) + 8) // 9) * 150), (52, 54, 52))
    for i, f in enumerate(fs): t = Image.open(f'{IC}/{f}').convert('RGBA'); t.thumbnail((140, 140)); S.paste(t, ((i % 9) * 150 + 5 + (140 - t.width) // 2, (i // 9) * 150 + 5 + (140 - t.height) // 2), t)
    S.save(mh.WORK + '/icons.jpg')
