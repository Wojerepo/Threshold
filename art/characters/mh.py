"""Parametric human source: base mesh, macro shapes, joints, weights and fitted accessories.
Everything is returned in metres, glTF space (+Y up, +Z forward, character's left = +X)."""
import os, json, functools
import numpy as np
RAW = os.environ.get('ART_RAW', '/tmp/claude-0/s/887428217987/scratchpad/art')
D = RAW + '/mh/makehuman/data/'
X = RAW + '/dl/mhassets/x/'
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../packages/client/public/art/characters'))
WORK = RAW + '/work'
os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)

def read_obj(path):
    V, T, F = [], [], {}
    g = ''
    for l in open(path, errors='replace'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': g = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            q = [[int(a) if a else 0 for a in (s.split('/') + ['0'])[:2]] for s in p[1:]]
            F.setdefault(g, []).append(q)
    return np.array(V), np.array(T), F

@functools.lru_cache(None)
def base():
    return read_obj(D + '3dobjs/base.obj')

@functools.lru_cache(None)
def target(name):
    ix, d = [], []
    for l in open(D + 'targets/macrodetails/' + name + '.target'):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); ix.append(int(a[0])); d.append([float(x) for x in a[1:4]])
    return np.array(ix, int), np.array(d).reshape(-1, 3)

def shape(sex='male', old=0.25, muscle=0.15, weight=0.0, race=(0.5, 0.25, 0.25), ideal=0.35, height=0.0):
    """muscle/weight -1..1 around average, old 0 = 25 y, 1 = 90 y."""
    V = base()[0].copy()
    def add(n, w):
        if abs(w) > 1e-6:
            i, d = target(n); V[i] += d * w
    ms = [('averagemuscle', 1 - abs(muscle)), ('maxmuscle' if muscle > 0 else 'minmuscle', abs(muscle))]
    ws = [('averageweight', 1 - abs(weight)), ('maxweight' if weight > 0 else 'minweight', abs(weight))]
    for age, aw in (('young', 1 - old), ('old', old)):
        for r, rw in zip(('caucasian', 'african', 'asian'), race): add(f'{r}-{sex}-{age}', rw * aw)
        for m, mw in ms:
            for w, ww in ws:
                add(f'universal-{sex}-{age}-{m}-{w}', aw * mw * ww)
                add(f'proportions/{sex}-{age}-{m}-{w}-idealproportions', aw * mw * ww * ideal)
                if height: add(f'height/{sex}-{age}-{m}-{w}-' + ('max' if height > 0 else 'min') + 'height', aw * mw * ww * abs(height))
    return V * 0.1

@functools.lru_cache(None)
def skel():
    return json.load(open(D + 'rigs/default.mhskel'))

@functools.lru_cache(None)
def weights():
    return json.load(open(D + 'rigs/default_weights.mhw'))['weights']

def joint(V, name):
    return V[skel()['joints'][name]].mean(0)

SIDES = (('l', 'L'), ('r', 'R'))
def _order():
    P = [('root', None), ('hips', 'root'), ('spine', 'hips'), ('chest', 'spine'), ('neck', 'chest'), ('head', 'neck')]
    for s, _ in SIDES:
        P += [(f'shoulder_{s}', 'chest'), (f'upperarm_{s}', f'shoulder_{s}'), (f'forearm_{s}', f'upperarm_{s}'), (f'hand_{s}', f'forearm_{s}'),
              (f'thumb1_{s}', f'hand_{s}'), (f'thumb2_{s}', f'thumb1_{s}'), (f'index1_{s}', f'hand_{s}'), (f'index2_{s}', f'index1_{s}'),
              (f'fingers1_{s}', f'hand_{s}'), (f'fingers2_{s}', f'fingers1_{s}')]
    for s, _ in SIDES:
        P += [(f'thigh_{s}', 'hips'), (f'shin_{s}', f'thigh_{s}'), (f'foot_{s}', f'shin_{s}'), (f'toe_{s}', f'foot_{s}')]
    P += [('attach_hand_r', 'hand_r'), ('attach_hand_l', 'hand_l'), ('attach_back', 'chest'), ('attach_head', 'head'), ('attach_chest', 'chest'), ('attach_hip_l', 'hips'), ('attach_hip_r', 'hips')]
    return P
ORDER = _order()
JN = [n for n, _ in ORDER]
JI = {n: i for i, n in enumerate(JN)}
PAR = [-1 if p is None else JI[p] for _, p in ORDER]
NSKIN = JI['attach_hand_r']

def bone_map():
    M = {'root': 'hips', 'spine05': 'hips', 'spine04': 'spine', 'spine03': 'spine', 'spine02': 'chest', 'spine01': 'chest', 'neck01': 'neck', 'neck02': 'neck', 'neck03': 'neck'}
    for s, S in SIDES:
        M.update({f'pelvis.{S}': 'hips', f'breast.{S}': 'chest', f'clavicle.{S}': f'shoulder_{s}', f'shoulder01.{S}': f'shoulder_{s}',
                  f'upperarm01.{S}': f'upperarm_{s}', f'upperarm02.{S}': f'upperarm_{s}', f'lowerarm01.{S}': f'forearm_{s}', f'lowerarm02.{S}': f'forearm_{s}',
                  f'wrist.{S}': f'hand_{s}', f'finger1-1.{S}': f'thumb1_{s}', f'finger1-2.{S}': f'thumb1_{s}', f'finger1-3.{S}': f'thumb2_{s}',
                  f'finger2-1.{S}': f'index1_{s}', f'finger2-2.{S}': f'index2_{s}', f'finger2-3.{S}': f'index2_{s}',
                  f'upperleg01.{S}': f'thigh_{s}', f'upperleg02.{S}': f'thigh_{s}', f'lowerleg01.{S}': f'shin_{s}', f'lowerleg02.{S}': f'shin_{s}', f'foot.{S}': f'foot_{s}'})
        for i in range(1, 5): M[f'metacarpal{i}.{S}'] = f'hand_{s}'
        for i in (3, 4, 5): M[f'finger{i}-1.{S}'] = f'fingers1_{s}'; M[f'finger{i}-2.{S}'] = M[f'finger{i}-3.{S}'] = f'fingers2_{s}'
        for i in range(1, 6):
            for k in (1, 2, 3): M[f'toe{i}-{k}.{S}'] = f'toe_{s}'
    return M

def skin_weights():
    """(19158, NSKIN) weights of every base-mesh vertex on the game joints."""
    M = bone_map(); W = np.zeros((19158, NSKIN))
    for b, l in weights().items():
        a = np.array(l); W[a[:, 0].astype(int), JI[M.get(b, 'head')]] += a[:, 1]
    s = W.sum(1, keepdims=True)
    return W / np.maximum(s, 1e-9)

def joints_of(V):
    """rest position of every game joint for a base-mesh shape"""
    h = lambda b: joint(V, f'{b}____head')
    P = np.zeros((len(JN), 3)); S = lambda n, v: P.__setitem__(JI[n], v)
    S('hips', h('spine05')); S('spine', h('spine04')); S('chest', h('spine02')); S('neck', h('neck01')); S('head', h('head'))
    for s, B in SIDES:
        S(f'shoulder_{s}', h(f'clavicle.{B}')); S(f'upperarm_{s}', h(f'upperarm01.{B}')); S(f'forearm_{s}', h(f'lowerarm01.{B}')); S(f'hand_{s}', h(f'wrist.{B}'))
        S(f'thumb1_{s}', h(f'finger1-1.{B}')); S(f'thumb2_{s}', h(f'finger1-3.{B}')); S(f'index1_{s}', h(f'finger2-1.{B}')); S(f'index2_{s}', h(f'finger2-2.{B}'))
        S(f'fingers1_{s}', (h(f'finger3-1.{B}') + h(f'finger4-1.{B}') + h(f'finger5-1.{B}')) / 3); S(f'fingers2_{s}', (h(f'finger3-2.{B}') + h(f'finger4-2.{B}') + h(f'finger5-2.{B}')) / 3)
        S(f'thigh_{s}', h(f'upperleg01.{B}')); S(f'shin_{s}', h(f'lowerleg01.{B}')); S(f'foot_{s}', h(f'foot.{B}')); S(f'toe_{s}', (h(f'toe1-1.{B}') + h(f'toe3-1.{B}')) / 2)
    return P

def bend_tips(V, deg=22):
    """bake a relaxed curl in the last phalanx so two-joint fingers close into a believable fist"""
    W = weights(); V = V.copy(); r = np.radians(deg)
    for s, B in SIDES:
        for f in (2, 3, 4, 5):
            a = joint(V, f'finger{f}-2.{B}____head'); p = joint(V, f'finger{f}-3.{B}____head'); d = p - a; d /= np.linalg.norm(d)
            wr = joint(V, f'wrist.{B}____head'); i5 = joint(V, f'finger5-1.{B}____head'); i2 = joint(V, f'finger2-1.{B}____head')
            ax = i5 - i2; ax -= d * (ax @ d); ax /= np.linalg.norm(ax)   # across the knuckles
            nrm = np.cross(d, ax);  # sign so that the tip moves to the palm (down/in)
            th1 = joint(V, f'finger1-2.{B}____head') - i2
            if nrm @ np.array([0, -1.0, 0]) + 0.5 * (nrm @ th1) / np.linalg.norm(th1) < 0: ax = -ax
            for name, k in ((f'finger{f}-3.{B}', 1.0),):
                L = np.array(W[name]); ix = L[:, 0].astype(int); w = L[:, 1:2]
                v = V[ix] - p; c, sn = np.cos(r * k), np.sin(r * k)
                R = v * c + np.cross(ax, v) * sn + ax * (v @ ax)[:, None] * (1 - c)
                V[ix] += (R - v) * w
    return V

def rbf_warp(src, dst, pts):
    """smooth space warp taking joints src -> dst"""
    n = len(src); K = np.linalg.norm(src[:, None] - src[None], axis=2); A = np.zeros((n + 4, n + 4)); A[:n, :n] = K + np.eye(n) * 1e-6
    A[:n, n] = 1; A[:n, n + 1:] = src; A[n, :n] = 1; A[n + 1:, :n] = src.T
    c = np.linalg.lstsq(A, np.vstack([dst - src, np.zeros((4, 3))]), rcond=None)[0]
    K2 = np.linalg.norm(pts[:, None] - src[None], axis=2)
    return pts + K2 @ c[:n] + c[n] + pts @ c[n + 1:]

@functools.lru_cache(None)
def people():
    """{'a': V, 'b': V, 'P': joints}: both bodies warped onto one shared skeleton, 1.78 m tall, feet at y=0."""
    A = shape('male', old=0.22, muscle=0.22, weight=0.05, race=(0.5, 0.25, 0.25), ideal=0.45)
    B = shape('female', old=0.18, muscle=0.12, weight=0.02, race=(0.5, 0.25, 0.25), ideal=0.35)
    nb = 13380; R = {}
    for k, V in (('a', A), ('b', B)):
        y0, y1 = V[:nb, 1].min(), V[:nb, 1].max(); V = V.copy(); V[:, 1] -= y0; V *= 1.78 / (y1 - y0)
        V = bend_tips(V); hip = joints_of(V)[JI['foot_l']]; V[:, 2] -= hip[2] - 0.0 - 0.02
        R[k] = V
    use = [i for i in range(NSKIN) if JN[i] != 'root']
    Pa, Pb = joints_of(R['a']), joints_of(R['b']); P = 0.62 * Pa + 0.38 * Pb
    P[:, 0][[JI[n] for n in ('hips', 'spine', 'chest', 'neck', 'head')]] = 0
    for k, Q in (('a', Pa), ('b', Pb)):
        V = R[k]; top = V[:nb, 1].argmax(); src = [Q[i] for i in use]; dst = [P[i] for i in use]
        # keep head top and soles fixed so both stay 1.78 m
        head = Q[JI['head']]; crown = V[top].copy(); src.append(crown); dst.append(np.array([0, 1.78, crown[2] + (P[JI['head']] - head)[2]]))
        for s in 'lr':
            f = Q[JI[f'foot_{s}']]; t = Q[JI[f'toe_{s}']]
            for q, o in ((f, 'foot'), (t, 'toe')):
                a = q.copy(); a[1] = 0; b = P[JI[f'{o}_{s}']].copy(); b[1] = 0; src.append(a); dst.append(b)
        R[k] = rbf_warp(np.array(src), np.array(dst), V)
        R[k][:, 1] -= R[k][:nb, 1].min()
        if k == 'a': t = np.clip((R[k][:, 1] - 1.51) / .1, 0, 1); t = t * t * (3 - 2 * t); R[k][:, 0] *= 1 + .10 * t; R[k][:, 2] += t * (.05 * (R[k][:, 2] - .04) + .004)
    # attach points
    def S(n, v): P[JI[n]] = v
    for s in 'lr':
        h, i1, f1 = P[JI[f'hand_{s}']], P[JI[f'index1_{s}']], P[JI[f'fingers1_{s}']]
        palm = (h * 0.32 + (i1 + f1) / 2 * 0.68); n = np.cross(i1 - h, f1 - h); n /= np.linalg.norm(n); n *= -1 if n[1] > 0 else 1
        S(f'attach_hand_{s}', palm + n * 0.034)
    c, hd = P[JI['chest']], P[JI['head']]; H = P[JI['hips']]
    S('attach_back', [0, c[1] + 0.12, c[2] - 0.14]); S('attach_chest', [0, c[1] + 0.06, c[2] + 0.14]); S('attach_head', [0, hd[1] + 0.09, hd[2] + 0.03])
    S('attach_hip_l', [0.17, H[1] - 0.02, H[2]]); S('attach_hip_r', [-0.17, H[1] - 0.02, H[2]])
    R['P'] = P; return R

if __name__ == '__main__':
    R = people(); np.set_printoptions(precision=3, suppress=True)
    for n, p in zip(JN, R['P']): print(f'{n:14s}', p)
    for k in 'ab': v = R[k][:13380]; print(k, v.min(0), v.max(0))
