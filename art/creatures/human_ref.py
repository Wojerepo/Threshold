"""Plain 1.78 m scale figure for the contact sheets (kept in the cache, never shipped)."""
from lib.common import *
b = Body(macro()); m = decimate(b.part(), 9000); sk = sk_of(b); g = GLB('human_ref'); mt = g.material('grey', factor=(.32, .32, .33), rough=.9, metal=0.); g.skeleton(sk, {'idle': Clip(sk, 2)}); g.mesh('h', m, m.a['w'], mt)
import lib.glb as L; L.OUT = f'{WORK}/out'; g.save()
