"""anims.glb: every clip. Third-person locomotion from CMU motion capture, actions keyed on an IK rig, first-person arm clips framed from the eye."""
import sys, json
import numpy as np
from rig import *
import glb
CL = {}; INFO = {}
def out(name, m, loop=False, speed=None, **k): CL[name] = m; INFO[name] = {'loop': loop, **({'speed': round(float(speed), 3)} if speed is not None else {}), **k}
sn = lambda n, k=1, ph=0: np.sin(2 * np.pi * (np.arange(n) / n * k + ph))

def weary(m, lean=5, arms=.0):
    lay(m, 'spine', lean * .5); lay(m, 'chest', lean * .5); lay(m, 'neck', -lean * .35); return m
def loco(name, src, rng, cyc, lean=5, back=False, speed=1.0, fps=1.0, curl='relax', sm=.8, travel_yaw=0, thr=.05, vmin=.4, drop=0):
    m = retarget(src, *rng); smooth(m, sm); yaw_all(m, -heading(m) + travel_yaw); d, a, b = best_cycle(m, *cyc, vmin, -1 if back else 1)
    # exact straightening of the chosen cycle
    dv = m.h[b] - m.h[a]; yaw_all(m, travel_yaw - np.degrees(np.arctan2(dv[0], dv[2]))); m, v = loop(m, a, b); 
    if fps != 1:
        n = int(round(m.n / fps)); ix = np.arange(n) * m.n / n; i0 = ix.astype(int) % m.n; i1 = (i0 + 1) % m.n; w = (ix - np.floor(ix)); o = m.cut(i0); 
        for t in range(n): o.G[t] = mix(m.G[i0[t]], m.G[i1[t]], w[t]); o.h[t] = m.h[i0[t]] * (1 - w[t]) + m.h[i1[t]] * w[t]
        m = o; v = v * fps
    weary(m, lean); ground(m); m.h[:, 1] -= drop; lock_feet(m, v, thr); m.twist()
    for s in 'lr': m.curl[s] = np.tile(GRIP[curl], (m.n, 1)).astype(float)
    print(name, src, 'err %.2f' % d, a, b, 'n', m.n, 'v', v.round(2)); return m, v

def locomotion():
    m, v = loco('walk', '35_01', (0, None), (26, 44), lean=7); out('walk', m, True, v[2])
    m, v = loco('run', '16_35', (0, None), (16, 30), lean=5, curl='relax'); out('run', m, True, v[2])
def idles():
    n = 150; b = sn(n, 2); w = sn(n, 1); C = const(n)
    C['hip'] = np.stack([.012 * w, -.03 + .003 * b, -.01 + .005 * sn(n, 1, .2)], 1); C['hr'] = np.stack([0 * b + 2, 2 * w, 1.6 * w], 1); C['sp'] = np.stack([3 + .8 * b, -1.0 * w, -1 * w], 1); C['ch'] = np.stack([5 + 1.3 * b, -1.0 * w, -.8 * w], 1); C['nk'] = np.stack([3 - 1.5 * b, 0 * b, 0 * b], 1); C['hd'] = np.stack([1 - .5 * b, 4 * sn(n, 1, .3), 0 * b], 1)
    C['shr'] = np.stack([0 * b, 0 * b, 2 - 1.2 * b], 1); C['shl'] = np.stack([0 * b, 0 * b, -2 + 1.2 * b], 1)
    C['rh'] = np.stack([-.275 + .004 * w, -.47 + .004 * b, .06 + .008 * w], 1); C['lh'] = np.stack([.275 + .004 * w, -.47 + .004 * b, .07 - .008 * w], 1); C['rf'][:] = (-.05, -1, .22); C['lf'][:] = (.05, -1, .22); C['ru'][:] = (.35, .2, 1); C['lu'][:] = (-.35, .2, 1)
    out('idle', build(C, n), True)

def export():
    g = glb.Glb()
    for k, m in CL.items(): g.clip(k, np.arange(m.n + (1 if INFO[k]['loop'] else 0)) / FPS, *(lambda q, h: (np.concatenate([q, q[:1]]), np.concatenate([h, h[:1]])) if INFO[k]['loop'] else (q, h))(m.local(), m.h - 0))
    g.save(mh.OUT + '/anims.glb'); json.dump(INFO, open(mh.WORK + '/clips.json', 'w'))
if __name__ == '__main__':
    locomotion(); idles(); export()
