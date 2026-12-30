"""Several outfits side by side, for checking new pieces. row.py out.jpg yaw[,yaw] [--body b] [--clip name] [--zoom head|feet|hand|torso] outfit outfit ...   an outfit is model+model+model"""
import sys
from render import *
a = sys.argv[1:]; opt = {}
while '--' in ' '.join(a) and any(x.startswith('--') for x in a): i = next(k for k, x in enumerate(a) if x.startswith('--')); opt[a[i][2:]] = a[i + 1]; del a[i:i + 2]
out, yaws, fits = a[0], a[1].split(','), a[2:]
Z = {'full': (0.92, 2.05, 1.0), 'head': (1.66, .52, .42), 'feet': (.14, .5, .62), 'hand': (.95, .7, 1.0), 'torso': (1.25, .95, .85)}[opt.get('zoom', 'full')]
ps = []
for y in yaws:
    yr = np.radians(float(y)); bl.reset(); MATS.clear(); n = len(fits); H = int(opt.get('h', 560)); W = int(H * Z[2] * n / Z[1]); bl.studio((W, H), int(opt.get('s', 8))); pose = clip_frames(opt.get('clip', 'idle'), n=4)[1 if 'clip' in opt else 0]
    for l in [o for o in bl.bpy.context.scene.objects if o.type == 'LIGHT']: bl.bpy.data.objects.remove(l)
    right, fwd = np.array([np.cos(yr), 0, -np.sin(yr)]), np.array([np.sin(yr), 0, np.cos(yr)])
    for i, f in enumerate(fits): dress(opt.get('body', 'a'), [q for q in f.split('+') if q], pose, right * (i - (n - 1) / 2) * Z[2])
    from mathutils import Vector
    for d, e, s in ((right * -.6 + fwd * 1 + [0, .9, 0], 3.2, .5), (right * .9 + fwd * .3 + [0, .3, 0], 1.2, .8), (-fwd + [0, .8, 0], 1.6, .5)): l = bl.bpy.data.lights.new('s', 'SUN'); l.energy = e; l.angle = s; o = bl.bpy.data.objects.new('s', l); bl.bpy.context.scene.collection.objects.link(o); o.rotation_euler = Vector(bl.g2b(-np.array(d)).tolist()).to_track_quat('-Z', 'Y').to_euler()
    dist = 14; cam = bl.orbit(float(y), dist, (0, Z[0], 0), 4, 2 * np.degrees(np.arctan(max(Z[1], Z[2] * n) / 2 / dist))); ps.append(bl.shot(f'{mh.WORK}/row_{y}.png'))
bl.sheet(ps, out, cols=1)
