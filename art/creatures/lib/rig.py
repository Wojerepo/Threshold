"""Skeleton, mocap retargeting, clip surgery, IK. Joints have identity rest orientation, so a global rotation is simply 'how far from bind'."""
import numpy as np, subprocess, os, re
from scipy.spatial.transform import Rotation as Ro, Slerp
from .paths import MOCAP
FPS = 30
def norm(v): return v/np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def R(x=0, y=0, z=0): return Ro.from_euler('xyz', [x, y, z], degrees=True).as_matrix()
def Rs(x, y, z): return Ro.from_euler('xyz', np.stack(np.broadcast_arrays(x, y, z), -1), degrees=True).as_matrix()
def between(a, b):
    """minimal rotation a->b, batched"""
    a, b = np.broadcast_arrays(norm(np.asarray(a, float)), norm(np.asarray(b, float))); v = np.cross(a, b); c = (a*b).sum(-1); s = np.linalg.norm(v, axis=-1); ang = np.arctan2(s, c); ax = np.where(s[..., None] > 1e-7, v/np.maximum(s, 1e-9)[..., None], np.array([1., 0, 0])); return Ro.from_rotvec((ax*ang[..., None]).reshape(-1, 3)).as_matrix().reshape(a.shape+(3,))
def frame(d, up): d = norm(d); x = norm(np.cross(up, d)); return np.stack([x, np.cross(d, x), d], -1)
class Skel:
    def __init__(s, names, par, pos): s.names = list(names); s.par = list(par); s.pos = np.array(pos, float); s.n = len(s.names); s.off = s.pos-np.array([s.pos[p] if p >= 0 else np.zeros(3) for p in s.par])
    def ix(s, n): return s.names.index(n)
    def add(s, name, parent, pos): s.names.append(name); s.par.append(s.ix(parent)); s.pos = np.r_[s.pos, [np.asarray(pos, float)]]; s.n += 1; s.off = np.r_[s.off, [s.pos[-1]-s.pos[s.par[-1]]]]; return s
class Clip:
    """l: local rotations (T,J,3,3); p: root offset from bind (T,3); t: optional extra local translations {joint:(T,3)}; s: scales {joint:(T,3)}"""
    def __init__(s, sk, T, loop=True, fps=FPS): s.sk = sk; s.l = np.tile(np.eye(3), (T, sk.n, 1, 1)); s.p = np.zeros((T, 3)); s.loop = loop; s.fps = fps; s.t = {}; s.s = {}; s.speed = 0.0; s.meta = {}
    @property
    def T(s): return len(s.l)
    @property
    def u(s): return np.arange(s.T)/(s.T if s.loop else max(s.T-1, 1))
    @property
    def sec(s): return np.arange(s.T)/s.fps
    def copy(s): c = Clip(s.sk, 1, s.loop, s.fps); c.l = s.l.copy(); c.p = s.p.copy(); c.t = {k: v.copy() for k, v in s.t.items()}; c.s = {k: v.copy() for k, v in s.s.items()}; c.speed = s.speed; c.meta = dict(s.meta); return c
    def fk(s):
        G = np.empty_like(s.l); P = np.empty((s.T, s.sk.n, 3))
        for j in range(s.sk.n):
            p = s.sk.par[j]; o = s.sk.off[j]+s.t.get(s.sk.names[j], 0)
            if p < 0: G[:, j] = s.l[:, j]; P[:, j] = o+(s.p if j == 0 else 0)
            else: G[:, j] = G[:, p] @ s.l[:, j]; P[:, j] = P[:, p]+np.einsum('tab,tb->ta', G[:, p], np.broadcast_to(o, (s.T, 3)))
        return G, P
    def setg(s, name, Rg):
        """set a joint's global rotation, given current parents"""
        G, _ = s.fk(); j = s.sk.ix(name); p = s.sk.par[j]; s.l[:, j] = np.swapaxes(G[:, p], 1, 2) @ Rg if p >= 0 else Rg; return s
    def add(s, name, x=0, y=0, z=0, pre=True):
        """add an offset rotation in degrees (scalars or arrays over time); pre = in the parent's axes"""
        j = s.sk.ix(name); o = Rs(*np.broadcast_arrays(np.asarray(x, float)*np.ones(s.T), y, z)); s.l[:, j] = o @ s.l[:, j] if pre else s.l[:, j] @ o; return s
    def gain(s, name, g):
        j = s.sk.ix(name); q = Ro.from_matrix(s.l[:, j]); m = q.mean(); s.l[:, j] = (m*Ro.from_rotvec((m.inv()*q).as_rotvec()*g)).as_matrix(); return s
    def delay(s, name, sec): j = s.sk.ix(name); k = int(round(sec*s.fps)); s.l[:, j] = np.roll(s.l[:, j], k, 0) if s.loop else s.l[np.clip(np.arange(s.T)-k, 0, s.T-1), j]; return s
    def sample(s, f):
        """resample at fractional frames f"""
        f = np.asarray(f, float); c = s.copy(); n = s.T
        if s.loop: a = np.floor(f).astype(int) % n; b = (a+1) % n
        else: f = np.clip(f, 0, n-1); a = np.floor(f).astype(int); b = np.minimum(a+1, n-1)
        w = f-np.floor(f); lerp = lambda x: x[a]*(1-w)[:, None]+x[b]*w[:, None]; c.p = lerp(s.p); c.t = {k: lerp(v) for k, v in s.t.items()}; c.s = {k: lerp(v) for k, v in s.s.items()}; c.l = mixr(s.l[a], s.l[b], w[:, None]); return c
    def warp(s, holds):
        """off-tempo playback. holds: list of (phase, seconds) freezes; frames between are redistributed so the total stays put"""
        T = s.T; w = np.ones(T)
        for ph, sec in holds: k = int(round(sec*s.fps)); i0 = int(ph*T); w[np.arange(i0, i0+k) % T if s.loop else np.clip(np.arange(i0, i0+k), 0, T-1)] = 0.06
        w /= w.sum(); f = np.r_[0, np.cumsum(w)[:-1]]*(T if s.loop else T-1); r = s.sample(f); r.loop = s.loop; return r
    def retime(s, sec): n = int(round(sec*s.fps)); return s.sample(np.arange(n)*(s.T/n) if s.loop else np.linspace(0, s.T-1, n))
    def low(s, contacts):
        """lowest contact height over time. contacts: {joint: [(offset vec in bind), ...]}"""
        G, P = s.fk(); y = []
        for n, os_ in contacts.items():
            j = s.sk.ix(n)
            for o in os_: y.append(P[:, j, 1]+G[:, j, 1] @ np.asarray(o, float))
        return np.stack(y, 1)
    def ground(s, contacts, smooth=3, flight=False):
        y = s.low(contacts).min(1)
        if flight: y = np.full(s.T, np.percentile(y, 6))
        elif smooth:
            k = np.hanning(2*smooth+3)[1:-1]; k /= k.sum(); y = np.convolve(np.pad(y, len(k)//2, 'wrap' if s.loop else 'edge'), k, 'valid')
        s.p[:, 1] -= y; return s
    def stride(s, contacts, axis=2):
        """speed that keeps planted feet planted (in-place loop)"""
        G, P = s.fk(); Y, V = [], []
        for n, os_ in contacts.items():
            j = s.sk.ix(n)
            for o in os_: q = P[:, j]+G[:, j] @ np.asarray(o, float); Y.append(q[:, 1]); V.append(-(np.roll(q, -1, 0)-np.roll(q, 1, 0))[:, axis]*s.fps/2)
        Y, V = np.stack(Y, 1), np.stack(V, 1); m = Y < Y.min()+0.025; m &= V > 0.05; s.speed = float(np.median(V[m])) if m.any() else 0.0; return s.speed
    def tremor(s, name, deg, hz=9, seed=0):
        rs = np.random.RandomState(seed); n = s.T; t = np.arange(n)/n; o = np.zeros((n, 3)); d = n/s.fps
        for k in range(4): c = max(1, round(hz*d*(.6+.25*k))); o += rs.normal(size=3)*np.sin(2*np.pi*(c*t[:, None]+rs.rand(3)))
        return s.add(name, *(o*deg/2).T)
    def key(s, name, keys):
        """additive eased keyframes: [(sec, (x,y,z)), ...] degrees, in parent axes"""
        o = ease(s.sec, keys); return s.add(name, *o.T)
    def keyp(s, keys): s.p += ease(s.sec, keys); return s
def ease(t, keys):
    kt = np.array([k[0] for k in keys], float); kv = np.array([k[1] for k in keys], float).reshape(len(keys), -1); i = np.clip(np.searchsorted(kt, t, 'right')-1, 0, len(kt)-2); u = np.clip((t-kt[i])/np.maximum(kt[i+1]-kt[i], 1e-6), 0, 1); u = u*u*(3-2*u); return kv[i]*(1-u)[:, None]+kv[i+1]*u[:, None]
def mixr(A, B, w):
    """slerp of rotation matrices, w broadcast over leading dims"""
    sh = A.shape[:-2]; a = Ro.from_matrix(A.reshape(-1, 3, 3)); b = Ro.from_matrix(B.reshape(-1, 3, 3)); w = np.broadcast_to(w, sh).reshape(-1, 1); return (a*Ro.from_rotvec((a.inv()*b).as_rotvec()*w)).as_matrix().reshape(A.shape)
def blend(a, b, w):
    """per-frame blend of two clips of equal length"""
    c = a.copy(); w = np.broadcast_to(w, (a.T,)); c.l = mixr(a.l, b.l, w[:, None]); c.p = a.p*(1-w)[:, None]+b.p*w[:, None]; return c
def seq(a, b, k=6):
    """a then b with k-frame cross-fade"""
    n = a.T+b.T-k; c = a.copy(); c.loop = False; ia = np.clip(np.arange(n), 0, a.T-1); ib = np.clip(np.arange(n)-(a.T-k), 0, b.T-1); A, B = a.copy(), b.copy(); A.l, A.p = a.l[ia], a.p[ia]; B.l, B.p = b.l[ib], b.p[ib]; w = np.clip((np.arange(n)-(a.T-k))/k, 0, 1); w = w*w*(3-2*w); r = blend(A, B, w); r.loop = False; r.t = {}; r.s = {}; return r
def tofrom(c, base, start=5, end=5):
    """ease a one-shot from and back to a base pose (frame 0 of base)"""
    w = np.ones(c.T)
    if start: w[:start] = np.linspace(0, 1, start, endpoint=False)
    if end: w[-end:] = np.linspace(1, 0, end)
    w = w*w*(3-2*w); b = c.copy(); b.l = np.repeat(base.l[:1], c.T, 0); b.p = np.repeat(base.p[:1], c.T, 0); r = blend(b, c, w); r.t, r.s = c.t, c.s; return r

# ---------- mocap
BV = {'hips': 'Hips', 'spine': 'LowerBack', 'chest': 'Spine1', 'neck': 'Neck1', 'head': 'Head'}
for a, b in (('l', 'Left'), ('r', 'Right')): BV.update({f'shoulder_{a}': f'{b}Shoulder', f'upperarm_{a}': f'{b}Arm', f'forearm_{a}': f'{b}ForeArm', f'hand_{a}': f'{b}Hand', f'thigh_{a}': f'{b}UpLeg', f'shin_{a}': f'{b}Leg', f'foot_{a}': f'{b}Foot', f'toe_{a}': f'{b}ToeBase'})
_bv = {}
def bvh(name):
    if name in _bv: return _bv[name]
    c = f'{MOCAP}/../cre/tmp/{name}.bvh'
    if not os.path.exists(c):
        t = subprocess.run(['git', '-C', MOCAP, 'show', f'HEAD:data/{int(name.split("_")[0]):03d}/{name}.bvh'], capture_output=True, text=True).stdout
        if not t: raise FileNotFoundError(name)
        open(c, 'w').write(t)
    H, D = open(c).read().split('MOTION'); names, par, off, ch, st = [], [], [], [], []; end = False
    for l in H.splitlines():
        p = l.split()
        if not p: continue
        if p[0] in ('ROOT', 'JOINT'): names.append(p[1]); par.append(st[-1] if st else -1); cur = len(names)-1
        elif p[0] == 'End': end = True
        elif p[0] == '{': st.append(-2 if end else cur)
        elif p[0] == '}': st.pop(); end = False
        elif p[0] == 'OFFSET' and not end: off.append([float(x) for x in p[1:4]])
        elif p[0] == 'CHANNELS': ch.append(p[2:])
    X = np.array([[float(x) for x in l.split()] for l in D.strip().splitlines()[2:] if l.strip()]); X = X[::4]; k = 0; n = len(names); G = np.empty((len(X), n, 3, 3)); pos = None
    for j in range(n):
        c = ch[j]; d = X[:, k:k+len(c)]; k += len(c)
        if len(c) == 6: pos = d[:, :3]; d = d[:, 3:]; c = c[3:]
        L = Ro.from_euler(''.join(x[0] for x in c).upper(), d, degrees=True).as_matrix(); G[:, j] = L if par[j] < 0 else G[:, par[j]] @ L
    r = dict(names=names, par=par, off=np.array(off), G=G, pos=pos); _bv[name] = r; return r
def retarget(sk, name, a=0.0, b=None, yaw=True, bend=None):
    """mocap segment [a,b] seconds as a Clip on sk (human joint names). Heading is removed; travel is left in p."""
    d = bvh(name); f0 = int(a*FPS)+1; f1 = len(d['G']) if b is None else min(len(d['G']), int(b*FPS)+1); G = d['G'][f0:f1]; T = len(G); c = Clip(sk, T, False); O = np.empty((T, sk.n, 3, 3)); ii = {n: i for i, n in enumerate(d['names'])}
    hip = G[:, ii['Hips']]; fw = hip[:, :, 2]; yw = np.unwrap(np.arctan2(fw[:, 0], fw[:, 2])); k = min(T, 61); ys = np.convolve(np.pad(yw, k//2, 'edge'), np.ones(k)/k, 'valid')[:T] if yaw else np.full(T, yw[0]); Y = Ro.from_euler('y', -ys[:, None]).as_matrix()
    def srcdir(n):  # rest direction of the source bone
        kid = {'upperarm': 'forearm', 'forearm': 'hand', 'thigh': 'shin', 'shin': 'foot', 'shoulder': 'upperarm'}.get(n[:-2])
        return d['off'][ii[BV[kid+n[-2:]]]] if kid else None
    for j, n in enumerate(sk.names):
        p = sk.par[j]
        if n in BV:
            A = np.eye(3); s = srcdir(n)
            if s is not None: kid = {'upperarm': 'forearm', 'forearm': 'hand', 'thigh': 'shin', 'shin': 'foot', 'shoulder': 'upperarm'}[n[:-2]]+n[-2:]; A = between(sk.pos[sk.ix(kid)]-sk.pos[j], s)
            elif n[:4] == 'hand': A = between(sk.pos[sk.ix('hand'+n[-2:])]-sk.pos[sk.ix('forearm'+n[-2:])], d['off'][ii[BV[n]]])
            O[:, j] = Y @ G[:, ii[BV[n]]] @ A
        else: O[:, j] = O[:, p] if p >= 0 else np.eye(3)
        c.l[:, j] = O[:, j] if p < 0 else np.swapaxes(O[:, p], 1, 2) @ O[:, j]
    leg = lambda P, a_, b_: np.linalg.norm(P[a_]-P[b_]); src = np.linalg.norm(d['off'][ii['LeftLeg']])+np.linalg.norm(d['off'][ii['LeftFoot']]); dst = np.linalg.norm(sk.pos[sk.ix('shin_l')]-sk.pos[sk.ix('thigh_l')])+np.linalg.norm(sk.pos[sk.ix('foot_l')]-sk.pos[sk.ix('shin_l')])
    q = d['pos'][f0:f1]; q = q-q[:1]; v = np.diff(q, axis=0, prepend=q[:1]); v = np.einsum('tab,tb->ta', Y, v); q = np.cumsum(v, 0)*dst/src; q[:, 1] = (d['pos'][f0:f1, 1])*dst/src; hipb = sk.pos[sk.ix('hips')]
    c.p = q; c.p[:, 1] -= hipb[1]; c.meta['hiproot'] = 1; return c
def fixhips(c):
    """root sits at the floor: put travel on it so the hips pivot about themselves"""
    j = c.sk.ix('hips'); return c
def loopify(c, lo=0.8, hi=2.2, k=8, start=None, sway=0.5, vmin=0.3, still=0.02):
    """find the best repeating stretch, remove forward travel, cross-fade the seam"""
    G, P = c.fk(); Q = P-P[:, c.sk.ix('hips')][:, None]; F = Q.reshape(c.T, -1); a, b = int(lo*c.fps), int(hi*c.fps); best = (1e9, 0, a)
    for s0 in (range(0, c.T-a-k-1, 2) if start is None else [int(start*c.fps)]):
        for n in range(a, min(b, c.T-s0-k-1)):
            tv = np.linalg.norm((c.p[s0+n]-c.p[s0])[[0, 2]])/(n/c.fps)
            if tv < vmin or np.abs(F[s0]-F[s0+n//2]).mean() < still: continue
            e = np.abs(F[s0:s0+k]-F[s0+n:s0+n+k]).mean()
            if e < best[0]: best = (e, s0, n)
    e, s0, n = best; r = c.copy(); A = c.l[s0:s0+n].copy(); T = c.l[s0+n:s0+n+k]; p = c.p[s0:s0+n+k].copy(); tr = (c.p[s0+n]-c.p[s0])/n; q = p-np.arange(n+k)[:, None]*tr*[1, 0, 1]; q[:, [0, 2]] -= q[:n, [0, 2]].mean(0); w = np.linspace(1, 0, k, endpoint=False); w = w*w*(3-2*w); A[:k] = mixr(A[:k], T, w[:, None]); q[:k] = q[:k]*(1-w)[:, None]+q[n:n+k]*w[:, None]; r.l = A; r.p = q[:n]*[sway, 1, sway]; r.loop = True; r.meta['seam'] = e; return r

# ---------- IK
def ik2(c, up, lo, end, target, pole, soft=0.995):
    """analytic two-bone IK in global space. target (T,3), pole: direction the joint bends towards (T,3)"""
    sk = c.sk; G, P = c.fk(); a, b, e = sk.ix(up), sk.ix(lo), sk.ix(end); A = P[:, a]; la, lb = np.linalg.norm(sk.pos[b]-sk.pos[a]), np.linalg.norm(sk.pos[e]-sk.pos[b]); d = target-A; L = np.linalg.norm(d, axis=1); L = np.clip(L, abs(la-lb)*1.02+1e-4, (la+lb)*soft); d = norm(d); pole = np.broadcast_to(pole, d.shape); q = norm(pole-d*(pole*d).sum(1, keepdims=True)); ca = (la*la+L*L-lb*lb)/(2*la*L); ca = np.clip(ca, -1, 1); K = A+d*(la*ca)[:, None]+q*(la*np.sqrt(1-ca*ca))[:, None]; E = A+d*L[:, None]
    bu, bl = sk.pos[b]-sk.pos[a], sk.pos[e]-sk.pos[b]; bn = np.cross(bu, bl)
    if np.linalg.norm(bn) < 1e-4*la*lb: bn = np.cross(bu, np.array([0, 0, 1.0]))
    wn = np.cross(K-A, E-K); wn = np.where(np.linalg.norm(wn, axis=1, keepdims=True) < 1e-7, np.cross(d, q), wn)
    Ru = frame(K-A, wn) @ frame(bu, bn).T; Rl = frame(E-K, wn) @ frame(bl, bn).T; c.setg(up, Ru); c.setg(lo, Rl); return c
