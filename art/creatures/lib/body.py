"""Anatomical source: the MakeHuman base mesh (CC0), blended from macro targets, on our reduced skeleton, re-posed and re-proportioned."""
import numpy as np, json, os
from .paths import MH, WORK
from .mesh import M
SIDES = ('l', 'r')
PAR = {'root': None, 'hips': 'root', 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'jaw': 'head'}
for s in SIDES: PAR.update({f'shoulder_{s}': 'chest', f'upperarm_{s}': f'shoulder_{s}', f'forearm_{s}': f'upperarm_{s}', f'hand_{s}': f'forearm_{s}', f'thumb1_{s}': f'hand_{s}', f'thumb2_{s}': f'thumb1_{s}', f'index1_{s}': f'hand_{s}', f'index2_{s}': f'index1_{s}', f'fingers1_{s}': f'hand_{s}', f'fingers2_{s}': f'fingers1_{s}', f'thigh_{s}': 'hips', f'shin_{s}': f'thigh_{s}', f'foot_{s}': f'shin_{s}', f'toe_{s}': f'foot_{s}'})
HUMAN = list(PAR)
MAPB = {'root': 'hips', 'pelvis': 'hips', 'spine05': 'spine', 'spine04': 'spine', 'spine03': 'chest', 'spine02': 'chest', 'spine01': 'chest', 'breast': 'chest', 'neck': 'neck', 'clavicle': 'shoulder', 'shoulder01': 'shoulder', 'upperarm': 'upperarm', 'lowerarm': 'forearm', 'wrist': 'hand', 'metacarpal': 'hand', 'finger1-1': 'thumb1', 'finger1-2': 'thumb1', 'finger1-3': 'thumb2', 'finger2-1': 'index1', 'finger2-': 'index2', 'finger3-1': 'fingers1', 'finger4-1': 'fingers1', 'finger5-1': 'fingers1', 'finger3-': 'fingers2', 'finger4-': 'fingers2', 'finger5-': 'fingers2', 'upperleg': 'thigh', 'lowerleg': 'shin', 'foot': 'foot', 'toe': 'toe'}
HEADS = {'hips': 'root', 'spine': 'spine05', 'chest': 'spine03', 'neck': 'neck01', 'head': 'head', 'jaw': 'jaw', 'shoulder': 'clavicle', 'upperarm': 'upperarm01', 'forearm': 'lowerarm01', 'hand': 'wrist', 'thumb1': 'finger1-1', 'thumb2': 'finger1-3', 'index1': 'finger2-1', 'index2': 'finger2-2', 'fingers1': 'finger3-1', 'fingers2': 'finger3-2', 'thigh': 'upperleg01', 'shin': 'lowerleg01', 'foot': 'foot', 'toe': 'toe1-1'}
def _load():
    c = f'{WORK}/tmp/mh.npz'
    if os.path.exists(c): z = np.load(c, allow_pickle=True); return {k: z[k] for k in z.files}
    V, T, F, U, G, g = [], [], [], [], [], ''
    for l in open(f'{MH}/3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1]
        elif p[0] == 'f':
            q = [x.split('/') for x in p[1:]]; q = q+[q[0]]*(4-len(q)); F.append([int(x[0])-1 for x in q]); U.append([int(x[1])-1 for x in q]); G.append(g)
    sk = json.load(open(f'{MH}/rigs/default.mhskel')); wj = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']; B = sk['bones']
    def owner(b):
        q = b
        while q:
            if q == 'jaw': return 'jaw'
            if q == 'head': return 'head'
            q = B[q]['parent']
        base = b.split('.')[0]; side = {'L': '_l', 'R': '_r'}.get(b.split('.')[-1], '')
        for k in sorted(MAPB, key=len, reverse=True):
            if base.startswith(k): t = MAPB[k]; return t+side if t+side in PAR else t
        raise KeyError(b)
    W = np.zeros((len(V), len(HUMAN)), np.float32)
    for b, l in wj.items():
        j = HUMAN.index(owner(b))
        for i, w in l: W[i, j] += w
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    JV = np.zeros((len(HUMAN), 8), int)
    for k, n in enumerate(HUMAN):
        if n == 'root': continue
        base, sd = (n[:-2], '.'+n[-1].upper()) if n[-2:] in ('_l', '_r') else (n, ''); JV[k] = np.resize(sk['joints'][B[HEADS[base]+sd]['head']], 8)
    d = dict(V=np.array(V), T=np.array(T), F=np.array(F), U=np.array(U), G=np.array(G), W=W, JV=np.array(JV, int)); np.savez(c, **d); return d
_D = None
def _t(name):
    p = f'{MH}/targets/macrodetails/{name}.target'; o = np.zeros((len(_D['V']), 3))
    for l in open(p):
        q = l.split()
        if len(q) == 4 and q[0][0] != '#': o[int(q[0])] = [float(x) for x in q[1:]]
    return o
def rot(rx=0, ry=0, rz=0):
    x, y, z = np.radians([rx, ry, rz]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
class Body:
    """b.m mesh (all groups), b.g face group names, b.w weights (n,J), b.j joint positions, names HUMAN"""
    def __init__(s, targets, height=1.78):
        """targets: list of (name, weight), names under macrodetails"""
        global _D
        if _D is None: _D = _load()
        d = _D; V = d['V'].copy()
        for n, w in targets: V += w*_t(n)
        s.g = d['G']; body = np.unique(d['F'][s.g == 'body']); y0, y1 = V[body, 1].min(), V[body, 1].max(); k = height/(y1-y0); V[:, 1] -= y0; V *= k
        s.m = M(V, d['F'], d['T'][d['U']]); s.w = d['W']; s.names = HUMAN; s.par = [HUMAN.index(PAR[n]) if PAR[n] else -1 for n in HUMAN]
        s.j = np.array([V[i].mean(0) for i in d['JV']]); s.j[0] = 0
        s.R = {n: np.eye(3) for n in HUMAN}
    def ix(s, n): return s.names.index(n)
    def repose(s, rots=None, length=None, thick=None, shift=None, glob=None):
        """Change the BIND pose. rots: bone -> matrix applied in world axes on top of the parent's. length/thick: bone -> scale along/across the bone. shift: bone -> metres"""
        rots, length, thick, shift = rots or {}, length or {}, thick or {}, shift or {}; glob = glob or {}; n = len(s.names); G = [None]*n; J = s.j.copy(); MM = np.zeros((n, 3, 4)); S = [None]*n
        for i, b in enumerate(s.names):
            p = s.par[i]; R = (np.eye(3) if p < 0 else G[p]) @ rots.get(b, np.eye(3)); R = glob.get(b, R); G[i] = R
            kids = [c for c in range(n) if s.par[c] == i]
            tip = s.j[kids[0]] if kids else s.j[i]+(s.j[i]-s.j[p] if p >= 0 else np.array([0, 1, 0]))
            pref = [c for c in kids if s.names[c].split('_')[0] in ('spine', 'chest', 'neck', 'head', 'forearm', 'hand', 'shin', 'foot', 'toe', 'fingers1', 'upperarm')]
            if pref: tip = s.j[pref[0]]
            d = tip-s.j[i]; d = d/max(np.linalg.norm(d), 1e-9); l, t = length.get(b, 1), thick.get(b, 1); S[i] = t*np.eye(3)+(l-t)*np.outer(d, d)
            if p >= 0: J[i] = J[p]+G[p] @ S[p] @ (s.j[i]-s.j[p])
            J[i] = J[i]+np.asarray(shift.get(b, (0, 0, 0)), float)
            A = R @ S[i]; MM[i, :, :3] = A; MM[i, :, 3] = J[i]-A @ s.j[i]
        vh = np.c_[s.m.v, np.ones(len(s.m.v))]; s.m.v = np.einsum('nj,jab,nb->na', s.w, MM, vh); s.j = J
        for b, i in zip(s.names, range(n)): s.R[b] = G[i] @ s.R[b]
        return s
    def part(s, group='body'):
        fm = np.array([x == group for x in s.g]) if isinstance(group, str) else group
        s.m.a['w'] = s.w; o = s.m.keep(fm); del s.m.a['w']; return o
    def ground(s):
        b = np.unique(s.m.f[s.g == 'body']); y = s.m.v[b, 1].min(); s.m.v[:, 1] -= y; s.j[1:, 1] -= y; return s
def macro(sex='male', age='young', muscle='averagemuscle', weight='averageweight', race='caucasian', k=1.0, extra=()):
    return [(f'{race}-{sex}-{age}', 1.0), (f'universal-{sex}-{age}-{muscle}-{weight}', k)]+list(extra)
