"""Animation toolkit: BVH retargeting, two-bone IK, key poses, loops, foot locking. Local rotations are relative to an all-identity A-pose bind."""
import subprocess, os
import numpy as np
from scipy.spatial.transform import Rotation as Rt, Slerp
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d
import mh
P = mh.people()['P']; J = mh.JI; NS = mh.NSKIN; FPS = 30
nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def frame(a, b):
    """orthonormal frame(s): x = a, y = b made perpendicular"""
    a = nz(np.asarray(a, float)); b = np.asarray(b, float); a, b = np.broadcast_arrays(a, b); b = nz(b - a * (a * b).sum(-1, keepdims=True)); return np.stack([a, b, np.cross(a, b)], -1)
def bind(s):
    p = lambda n: P[J[f'{n}_{s}']]; ua, fa = nz(p('forearm') - p('upperarm')), nz(p('hand') - p('forearm')); hinge = nz(np.cross(ua, fa))
    kn = (p('index1') + p('fingers1')) / 2 - p('hand'); up = p('index1') - p('fingers1'); f = nz(kn); up = nz(up - f * (up @ f)); pn = nz(np.cross(p('index1') - p('hand'), p('fingers1') - p('hand'))); pn = pn if pn[1] < 0 else -pn
    return dict(ua=ua, fa=fa, hinge=hinge, fwd=f, up=up, palm=pn, lu=np.linalg.norm(p('forearm') - p('upperarm')), lf=np.linalg.norm(p('hand') - p('forearm')),
                th=nz(p('shin') - p('thigh')), sh=nz(p('foot') - p('shin')), lt=np.linalg.norm(p('shin') - p('thigh')), ls=np.linalg.norm(p('foot') - p('shin')), ft=nz(p('toe') - p('foot')), grip=P[J[f'attach_hand_{s}']] - p('hand'))
B = {s: bind(s) for s in 'lr'}
SOLE = {s: P[J[f'foot_{s}']][1] for s in 'lr'}

class Motion:
    """world rotations (T,NS,3,3) + hips path"""
    def __init__(m, n): m.G = np.tile(np.eye(3), (n, NS, 1, 1)); m.h = np.tile(P[J['hips']], (n, 1)).astype(float); m.curl = {s: np.tile([25., 30, 25, 30, 10, 15], (n, 1)) for s in 'lr'}
    @property
    def n(m): return len(m.h)
    def pos(m):
        T = np.zeros((m.n, NS, 3))
        for i in range(NS):
            p = mh.PAR[i]
            if mh.JN[i] == 'hips': T[:, i] = m.h
            elif p >= 0: T[:, i] = T[:, p] + np.einsum('tij,j->ti', m.G[:, p], P[i] - P[p])
        return T
    def fingers(m):
        for s in 'lr':
            b = B[s]; H = m.G[:, J[f'hand_{s}']]; ax = np.cross(b['fwd'], b['palm'])   # + turns fingers to the palm
            c = np.radians(m.curl[s]); i1 = Rt.from_rotvec(c[:, 0:1] * ax).as_matrix(); i2 = Rt.from_rotvec(c[:, 1:2] * ax).as_matrix(); f1 = Rt.from_rotvec(c[:, 2:3] * ax).as_matrix(); f2 = Rt.from_rotvec(c[:, 3:4] * ax).as_matrix()
            t = nz(P[J[f'thumb2_{s}']] - P[J[f'thumb1_{s}']]); opp = nz(np.cross(t, b['palm'])); flex = nz(np.cross(t, -b['up']))
            t1 = (Rt.from_rotvec(c[:, 4:5] * flex * .6) * Rt.from_rotvec(c[:, 4:5] * opp * .7)).as_matrix(); t2 = Rt.from_rotvec(c[:, 5:6] * flex).as_matrix()
            m.G[:, J[f'index1_{s}']] = H @ i1; m.G[:, J[f'index2_{s}']] = H @ i1 @ i2; m.G[:, J[f'fingers1_{s}']] = H @ f1; m.G[:, J[f'fingers2_{s}']] = H @ f1 @ f2; m.G[:, J[f'thumb1_{s}']] = H @ t1; m.G[:, J[f'thumb2_{s}']] = H @ t1 @ t2
    def twist(m):
        """share wrist roll between forearm and hand so the sleeve does not candy-wrap"""
        for s in 'lr':
            f, h = J[f'forearm_{s}'], J[f'hand_{s}']; L = Rt.from_matrix(np.swapaxes(m.G[:, f], 1, 2) @ m.G[:, h]).as_quat(); ax = B[s]['fa']; d = L[:, :3] @ ax; a = 2 * np.arctan2(d, L[:, 3]); a = (a + np.pi) % (2 * np.pi) - np.pi
            m.G[:, f] = m.G[:, f] @ Rt.from_rotvec((a * .55)[:, None] * ax).as_matrix()
    def arm(m, s, tgt, pole, fwd=None, up=None, w=1):
        """solve the arm so the closed hand sits at tgt. pole: direction the elbow points to; fwd/up: hand frame (knuckles, thumb side)"""
        b = B[s]; T = m.pos(); S = T[:, J[f'upperarm_{s}']]; tgt = np.broadcast_to(np.asarray(tgt, float), S.shape); pole = np.broadcast_to(np.asarray(pole, float), S.shape)
        if fwd is not None: H = frame(np.broadcast_to(np.asarray(fwd, float), S.shape), np.broadcast_to(np.asarray(up, float), S.shape)) @ frame(b['fwd'], b['up']).T; wr = tgt - np.einsum('tij,j->ti', H, b['grip'])
        else: H = None; wr = tgt
        d = wr - S; L = np.linalg.norm(d, axis=1, keepdims=True).clip(.12, (b['lu'] + b['lf']) * .995); x = nz(d); c = (b['lu'] ** 2 + L ** 2 - b['lf'] ** 2) / (2 * b['lu'] * L); py = nz(pole - x * (pole * x).sum(1, keepdims=True)); E = x * c * b['lu'] + py * np.sqrt(np.maximum(1 - c * c, 0)) * b['lu']; ua = nz(E); fa = nz(x * L - E); hg = nz(np.cross(ua, fa))
        m.G[:, J[f'upperarm_{s}']] = frame(ua, hg) @ frame(b['ua'], b['hinge']).T; m.G[:, J[f'forearm_{s}']] = frame(fa, hg) @ frame(b['fa'], b['hinge']).T
        if H is not None: m.G[:, J[f'hand_{s}']] = H
        else: m.G[:, J[f'hand_{s}']] = m.G[:, J[f'forearm_{s}']]
    def leg(m, s, ankle, foot=None, knee=(0, 0, 1)):
        b = B[s]; S = m.pos()[:, J[f'thigh_{s}']]; ankle = np.broadcast_to(np.asarray(ankle, float), S.shape); knee = np.broadcast_to(np.asarray(knee, float), S.shape); d = ankle - S; L = np.linalg.norm(d, axis=1, keepdims=True).clip(.15, (b['lt'] + b['ls']) * .9985); x = nz(d); c = (b['lt'] ** 2 + L ** 2 - b['ls'] ** 2) / (2 * b['lt'] * L)
        py = nz(knee - x * (knee * x).sum(1, keepdims=True)); K = x * c * b['lt'] + py * np.sqrt(np.maximum(1 - c * c, 0)) * b['lt']; side = nz(np.cross(py, x)); bs = np.array([1., 0, 0]); r = lambda a, a0: frame(a, side) @ frame(a0, bs).T
        sg = np.sign((np.cross([0, 0, 1.], [0, -1., 0]) @ bs)); side = side * sg; m.G[:, J[f'thigh_{s}']] = r(nz(K), b['th']); m.G[:, J[f'shin_{s}']] = r(nz(x * L - K), b['sh'])
        if foot is not None: m.G[:, J[f'foot_{s}']] = foot; m.G[:, J[f'toe_{s}']] = foot
    def local(m):
        m.fingers(); L = np.zeros((m.n, NS, 4)); 
        for i in range(NS):
            p = mh.PAR[i]; R = m.G[:, i] if p < 0 else np.swapaxes(m.G[:, p], 1, 2) @ m.G[:, i]; q = Rt.from_matrix(R).as_quat()
            for t in range(1, len(q)):
                if q[t] @ q[t - 1] < 0: q[t] = -q[t]
            L[:, i] = q
        return L
    def cut(m, ix): o = Motion(len(ix)); o.G = m.G[ix].copy(); o.h = m.h[ix].copy(); o.curl = {s: m.curl[s][ix].copy() for s in 'lr'}; return o

def E(x, y, z): return Rt.from_euler('YXZ', np.stack(np.broadcast_arrays(y, x, z), -1), degrees=True).as_matrix()   # pitch, yaw, roll

# ---------------------------------------------------------------- mocap
def bvh(name):
    f = f'{mh.WORK}/{name}.bvh'
    if not os.path.exists(f): open(f, 'w').write(subprocess.run(['git', '-C', mh.RAW + '/mocap', 'show', f'HEAD:data/{int(name.split("_")[0]):03d}/{name}.bvh'], capture_output=True, text=True, check=True).stdout)
    N, st, cur, ch = [], [], None, []; L = open(f).read().split('\n'); i = 0
    while i < len(L):
        p = L[i].split(); i += 1
        if not p: continue
        if p[0] in ('ROOT', 'JOINT'): N.append(dict(name=p[1], par=st[-1] if st else -1, ch=[])); cur = len(N) - 1
        elif p[0] == 'End': N.append(dict(name=N[st[-1]]['name'] + '_end', par=st[-1], ch=[])); cur = len(N) - 1
        elif p[0] == '{': st.append(cur)
        elif p[0] == '}': st.pop()
        elif p[0] == 'OFFSET': N[cur]['off'] = np.array(p[1:4], float)
        elif p[0] == 'CHANNELS': N[cur]['ch'] = p[2:]
        elif p[0] == 'MOTION': break
    dt = float(L[i + 1].split()[-1]); D = np.array([l.split() for l in L[i + 2:] if l.strip()], float); st = max(1, round(1 / FPS / dt)); D = D[1::st]; k = 0; G, pos = {}, None
    for ix, n in enumerate(N):
        c = n['ch']; v = D[:, k:k + len(c)]; k += len(c); r = [q for q in range(len(c)) if c[q].endswith('rotation')]
        R = Rt.from_euler(''.join(c[q][0] for q in r), v[:, r], degrees=True).as_matrix() if r else np.tile(np.eye(3), (len(D), 1, 1))
        if len(c) == 6: pos = v[:, [c.index(a + 'position') for a in 'XYZ']]
        G[ix] = R if n['par'] < 0 else G[n['par']] @ R
    ix = {n['name']: q for q, n in enumerate(N)}; return N, ix, G, pos

def retarget(name, a=0, b=None):
    """frames a..b at 30 fps -> Motion heading +Z"""
    N, ix, G, pos = bvh(name); g = lambda n: G[ix[n]]; o = lambda n: nz(N[ix[n]]['off']); m = Motion(len(pos)); I = np.eye(3)
    m.G[:, J['hips']] = g('Hips'); m.G[:, J['spine']] = g('LowerBack'); m.G[:, J['chest']] = g('Spine1'); m.G[:, J['neck']] = g('Neck1') if 'Neck1' in ix else g('Neck'); m.G[:, J['head']] = g('Head')
    for s, S, x in (('l', 'Left', 1), ('r', 'Right', -1)):
        b_ = B[s]; da, df = o(S + 'ForeArm'), o(S + 'Hand'); hg = np.cross(da, [0, 0, 1.]); fr = lambda G_, a0, s0, a1, s1: G_ @ frame(a1, s1) @ frame(a0, s0).T
        m.G[:, J[f'shoulder_{s}']] = g(S + 'Shoulder'); m.G[:, J[f'upperarm_{s}']] = fr(g(S + 'Arm'), b_['ua'], b_['hinge'], da, hg); m.G[:, J[f'forearm_{s}']] = fr(g(S + 'ForeArm'), b_['fa'], b_['hinge'], df, hg); m.G[:, J[f'hand_{s}']] = fr(g(S + 'Hand'), b_['fwd'], b_['palm'], df, np.array([0, -1., 0]))
        dt, ds, dfo = o(S + 'Leg'), o(S + 'Foot'), o(S + 'ToeBase'); z = np.array([0, 0, 1.]); m.G[:, J[f'thigh_{s}']] = fr(g(S + 'UpLeg'), b_['th'], z, dt, z); m.G[:, J[f'shin_{s}']] = fr(g(S + 'Leg'), b_['sh'], z, ds, z)
        F = fr(g(S + 'Foot'), b_['ft'] * [0, 1, 1], [0, 1, 0], dfo * [0, 1, 1], [0, 1, 0]); m.G[:, J[f'foot_{s}']] = F; m.G[:, J[f'toe_{s}']] = F
    leg = sum(np.linalg.norm(N[ix[q]]['off']) for q in ('LeftLeg', 'LeftFoot')); m.h = pos * ((B['l']['lt'] + B['l']['ls']) / leg); m = m.cut(np.arange(a, b or m.n)); return m

def yaw_all(m, deg): 
    R = E(0, deg, 0); m.G = R @ m.G; m.h = m.h @ R.T; return m
def heading(m, travel=True):
    if travel: d = m.h[-1] - m.h[0]
    else: d = m.G[:, J['hips'], :, 2].mean(0)
    return np.degrees(np.arctan2(d[0], d[2]))
def smooth(m, s):
    q = np.stack([Rt.from_matrix(m.G[:, i]).as_quat() for i in range(NS)], 1)
    for i in range(NS):
        for t in range(1, m.n):
            if q[t, i] @ q[t - 1, i] < 0: q[t, i] *= -1
    q = gaussian_filter1d(q, s, 0, mode='nearest'); m.G = Rt.from_quat(q.reshape(-1, 4)).as_matrix().reshape(m.G.shape); m.h = gaussian_filter1d(m.h, s, 0, mode='nearest'); return m
def mix(A, B_, w):
    """rotation blend of (…,3,3) by w"""
    r = Rt.from_matrix((np.swapaxes(A, -1, -2) @ B_).reshape(-1, 3, 3)).as_rotvec().reshape(A.shape[:-1]); return A @ Rt.from_rotvec((r * w).reshape(-1, 3)).as_matrix().reshape(A.shape)
def best_cycle(m, lo, hi, vmin=.35, want=1):
    F = np.concatenate([(m.G[:, i] @ np.array([.3, -.4, .2])) for i in range(1, NS) if not any(k in mh.JN[i] for k in ('thumb', 'index', 'fingers', 'hand'))] + [m.h[:, 1:2] * 6], 1); V = np.gradient(F, axis=0); F = np.concatenate([F, V * 4], 1); best = (9e9, 0, 0)
    for a in range(2, m.n - lo - 2):
        for b in range(a + lo, min(a + hi, m.n - 2)):
            if np.linalg.norm((m.h[b] - m.h[a])[[0, 2]]) * FPS / (b - a) < vmin: continue
            dv = m.h[b] - m.h[a]; z = m.G[a:b, J['hips'], :, 2].mean(0); cs = (nz(dv[[0, 2]]) @ nz(z[[0, 2]])) * want
            if cs < .97: continue
            d = np.linalg.norm(F[a] - F[b]) + .02 * abs((a + b) / 2 - m.n / 2) / m.n
            if d < best[0]: best = (d, a, b)
    return best
def loop(m, a, b, blend=7, travel=True):
    """seamless in-place cycle a..b. returns Motion, speed vector (m/s)"""
    n = b - a; v = (m.h[b] - m.h[a]) / n; v[1] = 0; o = m.cut(np.arange(a, b)); 
    for k in range(blend):   # tail eases into the frames that precede the start
        w = (k + 1) / (blend + 1); i = n - blend + k; j = a - blend + k
        if j < 0: continue
        w = w * w * (3 - 2 * w); o.G[i] = mix(o.G[i], m.G[j], w); h = m.h[j] + (m.h[b] - m.h[a]); o.h[i] = o.h[i] * (1 - w) + h * w
    o.h = o.h - v * np.arange(n)[:, None]; c = o.h.mean(0); o.h[:, 0] -= c[0]; o.h[:, 2] -= c[2] - P[J['hips']][2]; return o, v * FPS
def ground(m, k=None):
    T = m.pos(); y = np.minimum(*[np.minimum(T[:, J[f'foot_{s}'], 1] - P[J[f'foot_{s}']][1], T[:, J[f'toe_{s}'], 1] - P[J[f'toe_{s}']][1]) for s in 'lr']); m.h[:, 1] -= np.percentile(y, 8) if k is None else np.min(y); return m
def lock_feet(m, v, thr=.045, cyc=True):
    """pin planted feet to a constant belt velocity -v (m/s, in-place clip)"""
    T = m.pos(); n = m.n; v = np.asarray(v) / FPS
    for s in 'lr':
        A = T[:, J[f'foot_{s}']]; toe = T[:, J[f'toe_{s}']]; low = np.minimum(A[:, 1] - P[J[f'foot_{s}']][1], toe[:, 1] - P[J[f'toe_{s}']][1]); W = A + v * np.arange(n)[:, None]   # belt-space
        sp = np.linalg.norm(np.gradient(toe + v * np.arange(n)[:, None], axis=0)[:, [0, 2]], axis=1); con = (low < thr) & (sp < .022); off = np.zeros((n, 3)); wt = np.zeros(n); k = 0; ext = np.concatenate([con, con]) if cyc else con; seen = set(); i = 0
        while i < len(ext):
            if ext[i]:
                j = i
                while j < len(ext) and ext[j]: j += 1
                if (i > 0 or not cyc) and j - i >= 3 and i < n and (j < len(ext) or not cyc):
                    f = np.arange(i, j); tw = toe[f % n] + v * f[:, None]; c = np.median(tw, 0); c[1] = P[J[f'toe_{s}']][1] if low[f % n].min() < .03 else c[1]; off[f % n] = c - tw; off[f % n, 1] = np.clip(off[f % n, 1], -.05, .05); wt[f % n] = 1
                i = j
            else: i += 1
        w = gaussian_filter1d(wt, 1.6, mode='wrap' if cyc else 'nearest'); o = gaussian_filter1d(off, 1.4, 0, mode='wrap' if cyc else 'nearest'); low_fix = np.maximum(0, -(low + o[:, 1])); o[:, 1] += low_fix
        kn = T[:, J[f'shin_{s}']] - (T[:, J[f'thigh_{s}']] + A) / 2; kn = nz(nz(kn) + np.array([0, 0, .35]) @ np.swapaxes(m.G[:, J['hips']], 1, 2)); m.leg(s, A + o, None, kn)
    return m

# ---------------------------------------------------------------- key poses
GRIP = {'open': [12, 14, 12, 14, 0, 5], 'relax': [28, 32, 34, 36, 12, 18], 'fist': [78, 92, 80, 95, 42, 40], 'tool': [66, 78, 70, 80, 40, 30], 'gun': [22, 30, 72, 82, 38, 28], 'trigger': [40, 52, 72, 82, 38, 28], 'cup': [42, 40, 44, 40, 30, 14], 'flat': [6, 8, 8, 10, -8, 0], 'pinch': [46, 40, 60, 60, 36, 22], 'box': [30, 28, 32, 30, 20, 10]}
DEF = dict(hip=(0, 0, 0), hr=(0, 0, 0), sp=(2, 0, 0), ch=(4, 0, 0), nk=(0, 0, 0), hd=(0, 0, 0), shr=(0, 0, 0), shl=(0, 0, 0),
           rh=(-.27, -.36, .10), rf=(0, -1, .25), ru=(.25, .2, 1), re=(-.5, -.2, -1), rg='relax', lh=(.27, -.36, .10), lf=(0, -1, .25), lu=(-.25, .2, 1), le=(.5, -.2, -1), lg='relax',
           fr=(-.155, 0, -.07), fl=(.145, 0, .08), yr=-14, yl=10, pr=0, pl=0, two=0.0, lgrip=0.0)
CH = P[J['chest']] + np.array([0, .16, 0])   # hand targets are relative to the upper chest, in chest space
def keyed(keys, n, cyc=False, base=None, space='chest', ease='pchip'):
    """keys: [(frame, {param: value})], params persist until changed. Hands: rh/lh position of the grip, rf/lf knuckle direction, ru/lu thumb-side direction (= tool handle up), re/le elbow direction."""
    st = {**DEF, **(base or {})}; rows, fr = [], []
    for f, d in keys: st = {**st, **d}; fr.append(f); rows.append({k: np.atleast_1d(np.array(GRIP[v] if isinstance(v, str) else v, float)) for k, v in st.items()})
    if cyc and fr[-1] != n: fr.append(n); rows.append(rows[0])
    t = np.arange(n); C = {}
    for k in rows[0]:
        y = np.stack([r[k] for r in rows]); 
        if len(fr) == 1: C[k] = np.repeat(y, n, 0); continue
        if cyc: x = np.array(fr, float); C[k] = CubicSpline(x, y, bc_type='periodic')(t) if len(fr) > 3 and ease == 'cubic' else PchipInterpolator(np.concatenate([x[:-1] - n, x, x[1:] + n]), np.concatenate([y[:-1], y, y[1:]]))(t)
        else: C[k] = PchipInterpolator(fr, y)(np.minimum(t, fr[-1]))
    return build(C, n, space)
def build(C, n, space='chest'):
    m = Motion(n); m.h = P[J['hips']] + C['hip']; H = E(*C['hr'].T); m.G[:, J['hips']] = H; S = H @ E(*C['sp'].T); m.G[:, J['spine']] = S; c = S @ E(*C['ch'].T); m.G[:, J['chest']] = c; nk = c @ E(*C['nk'].T); m.G[:, J['neck']] = nk; m.G[:, J['head']] = nk @ E(*C['hd'].T)
    for s in 'lr': m.G[:, J[f'shoulder_{s}']] = c @ E(*C['sh' + s].T)
    for s in 'lr':
        yw, pt = C['y' + s][:, 0], C['p' + s][:, 0]; F = E(0 * yw, yw, 0 * yw) @ E(pt, 0 * pt, 0 * pt); f = C['f' + s]; toe = f.copy(); toe[:, 1] += P[J[f'toe_{s}']][1]; a0 = P[J[f'foot_{s}']] - P[J[f'toe_{s}']]; tz = P[J[f'toe_{s}']] - P[J[f'foot_{s}']]
        # foot pivots on the ball: ankle from toe
        flat = E(0 * yw, yw, 0 * yw); toe = toe + np.einsum('tij,j->ti', flat, np.array([tz[0], 0, tz[2]])); ank = toe + np.einsum('tij,j->ti', F, a0)
        m.leg(s, ank, F, np.einsum('tij,j->ti', E(0 * yw, yw * .8, 0 * yw), np.array([0, 0, 1.]))); m.G[:, J[f'toe_{s}']] = flat
    hands(m, C, space); return m
def hands(m, C, space='chest', which='rl'):
    c = m.G[:, J['chest']]; T = m.pos(); O = T[:, J['chest']] + np.einsum('tij,j->ti', c, CH - P[J['chest']]); X = lambda v: np.einsum('tij,tj->ti', c, v)
    if space == 'eye': O = np.tile(EYE, (m.n, 1)); X = lambda v: v
    rt = O + X(C['rh']); ru = X(C['ru']); rf = X(C['rf'])
    if 'r' in which: m.arm('r', rt, X(C['re']), rf, ru)
    if 'l' in which:
        lt = O + X(C['lh']); tw = np.clip(np.abs(C['two']), 0, 1); lt = lt * (1 - tw) + (rt + nz(ru) * C['lgrip']) * tw; lu = X(C['lu']) * (1 - tw) + ru * tw; m.arm('l', lt, X(C['le']), X(C['lf']), lu)
    m.twist()
    for s in which: m.curl[s] = C[s + 'g']
    return m
EYE = np.array([0, P[J['head']][1] + .045, P[J['head']][2] + .115])
def const(n, **k): return {a: np.repeat(np.atleast_2d(np.array(GRIP[b] if isinstance(b, str) else b, float)), n, 0) for a, b in {**DEF, **k}.items()}
def lay(m, bone, pitch=0, yaw=0, roll=0):
    """additive world rotation of a bone and everything above it"""
    R = E(np.broadcast_to(pitch, m.n), np.broadcast_to(yaw, m.n), np.broadcast_to(roll, m.n)); H = m.G[:, J['hips']]; R = H @ R @ np.swapaxes(H, 1, 2); r = J[bone]
    for i in range(NS):
        k = i
        while k >= 0 and k != r: k = mh.PAR[k]
        if k == r: m.G[:, i] = R @ m.G[:, i]
    return m
