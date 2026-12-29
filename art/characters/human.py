"""human_a.glb / human_b.glb: body in regions, eyes, brows, lashes, hair on the shared skeleton."""
import sys, os, json
import numpy as np, cv2
from PIL import Image
import mh, glb, tex, bl
from mathutils.bvhtree import BVHTree
from mathutils import Vector
SK = mh.X + 'skins/'
REG = ['head', 'neck', 'torso', 'upperarms', 'forearms', 'hands', 'hips', 'thighs', 'shins', 'feet']
def region_of(j):
    n = mh.JN[j].split('_')[0]
    return {'head': 'head', 'neck': 'neck', 'chest': 'torso', 'spine': 'torso', 'shoulder': 'torso', 'hips': 'hips', 'root': 'hips', 'upperarm': 'upperarms', 'forearm': 'forearms', 'thigh': 'thighs', 'shin': 'shins', 'foot': 'feet', 'toe': 'feet'}.get(n, 'hands')

def mhclo(folder, obj, clo, V):
    """fit an accessory to a body shape. returns V, T, faces, weights"""
    v, t, F = mh.read_obj(f'{folder}/{obj}'); B, sc, on = [], {}, False
    for l in open(f'{folder}/{clo}', errors='replace'):
        p = l.split()
        if not p: continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): sc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
        elif p[0] == 'verts': on = True
        elif on and len(p) in (1, 9) and p[0].lstrip('-').isdigit(): B.append([float(x) for x in p] if len(p) == 9 else [float(p[0])] * 3 + [1, 0, 0, 0, 0, 0])
        elif on and len(B) and not p[0].lstrip('-').isdigit(): on = False
    B = np.array(B)[:len(v)]; ix = B[:, :3].astype(int); w = B[:, 3:6]
    s = np.array([abs(V[sc[a][0], i] - V[sc[a][1], i]) / sc[a][2] if a in sc else 0.1 for i, a in enumerate('xyz')])
    P = (V[ix] * w[..., None]).sum(1) + B[:, 6:9] * s; W = (mh.skin_weights()[ix] * w[..., None]).sum(1).clip(0); W /= W.sum(1, keepdims=True)
    return P, t, [q for g in F.values() for q in g], W

def split(P, T, faces, W):
    """per-corner uv faces -> unique vertices and triangles"""
    key, tri, idx = {}, [], []
    for q in faces:
        r = []
        for a in q:
            k = (a[0] - 1, a[1] - 1)
            if k not in key: key[k] = len(idx); idx.append(k)
            r.append(key[k])
        for i in range(1, len(r) - 1): tri.append((r[0], r[i], r[i + 1]))
    idx = np.array(idx); return P[idx[:, 0]], T[idx[:, 1]], np.array(tri), W[idx[:, 0]], idx[:, 0]

def low_body(R):
    """decimated body: positions for both shapes, uv, weights, tris (cached)"""
    c = mh.WORK + '/lowbody.npz'
    if os.path.exists(c): return dict(np.load(c))
    V, T, F = mh.base(); f = np.array(F['body']); fv, ft = f[..., 0] - 1, f[..., 1] - 1; t = T[ft]
    c0 = t.mean(1); inside = ((c0[:, 0] > .755) & (c0[:, 1] < .14)) | ((c0[:, 0] < .155) & (c0[:, 1] > .54) & (c0[:, 1] < .64) & (t.max(1)[:, 0] < .155))
    # remove mouth interior and eye sockets
    fv, ft = fv[~inside], ft[~inside]; W = mh.skin_weights(); j = W[fv].sum(1).argmax(1); reg = np.array([REG.index(region_of(k)) for k in j])
    bl.reset(); uv = T[ft].reshape(-1, 2); used = np.unique(fv); mp = -np.ones(len(V), int); mp[used] = np.arange(len(used)); o = bl.mesh('b', R['a'][used], mp[fv], uv)
    keep = np.zeros(len(used)); r = {'head': 0.0, 'hands': 0.55, 'feet': 1.0}
    for k, q in enumerate(REG): keep[np.unique(mp[fv[reg == k]])] = r.get(q, 0.75)
    fr = (R['a'][used][:, 2] > R['P'][mh.JI['head']][2] + 0.02) & (R['a'][used][:, 1] > 1.55); keep[(keep == 0) & ~fr] = 0.5  # back of the head may go
    g = o.vertex_groups.new(name='k')
    for i, x in enumerate(keep): g.add([i], float(x), 'REPLACE')
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 0.52; m.vertex_group = 'k'; m.vertex_group_factor = 2; m.use_collapse_triangulate = True
    P, lv, st, uv = bl.arrays(o, True); tri = lv.reshape(-1, 3); uvt = uv.reshape(-1, 3, 2)
    # bind to the full mesh for shape b and weights
    A = R['a']; qt = np.concatenate([fv[:, [0, 1, 2]], fv[:, [0, 2, 3]]]); bv = BVHTree.FromPolygons(A.tolist(), qt.tolist()); Pb = np.zeros_like(P); Wl = np.zeros((len(P), mh.NSKIN))
    for i, p in enumerate(P):
        q, n, k, d = bv.find_nearest(Vector(p)); a = A[qt[k]]; M = np.stack([a[1] - a[0], a[2] - a[0], np.array(n)], 1); u = np.linalg.solve(M, p - a[0]); w = np.array([1 - u[0] - u[1], u[0], u[1]])
        Pb[i] = R['b'][qt[k]].T @ w; Wl[i] = np.maximum(W[qt[k]].T @ w, 0)
    Wl /= Wl.sum(1, keepdims=True); d = dict(Pa=P, Pb=Pb, W=Wl, tri=tri, uvt=uvt); np.savez(c, **d); return d

HEAD = (0.632, 0.143, 1.0, 0.824); HAND = (0.355, 0.005, 0.769, 0.2); BODY = (0.0, 0.0, 0.76, 0.98)
def crop(img, box, size):
    h = img.shape[0]; x0, y0, x1, y1 = box; return cv2.resize(img[int((1 - y1) * h):int((1 - y0) * h), int(x0 * h):int(x1 * h)], size, interpolation=cv2.INTER_AREA)

def skin_maps(k, L, tri_uv):
    """neutral skin albedo (tint multiplies it), normals from fine detail, base-layer cloth painted over torso and hips"""
    if k == 'a': names = [('middleage_caucasian_male/middleage_lightskinned_male_diffuse.png', .5), ('old_caucasian_male/old_lightskinned_male_diffuse.png', .5)]
    else: names = [('middleage_caucasian_female/middleage_lightskinned_female_diffuse.png', .7), ('old_caucasian_female/old_lightskinned_female_diffuse.png', .3)]
    im = sum(np.asarray(Image.open(SK + n).convert('RGB'), np.float32) / 255 * w for n, w in names); S = 2048
    lum = im.mean(-1); hf = lum - cv2.GaussianBlur(lum, (0, 0), 6); col = np.clip(im - hf[..., None] * 0.15, 0, 1)
    pores = tex.noise(S, 700, 3, 1) - .5; H = cv2.GaussianBlur(lum, (0, 0), 1.2) * 6 + pores * 0.5
    N = tex.height_normal(H, 1.6); rough = 0.52 - 0.5 * hf + 0.06 * (tex.noise(S, 60, 4) - .5) + 0.5 * np.clip(0.55 - lum, 0, 1)
    # base layer: grey thermal shirt and dark shorts, by rest position
    V, T, tri = L['P' + k], L['uvt'].reshape(-1, 2), np.arange(len(L['tri']) * 3).reshape(-1, 3); ID, B = tex.raster(T, tri, S); pos = tex.interp(ID, B, tri, V[L['tri'].ravel()]); inside = ID >= 0
    P = mh.people()['P']; y = pos[..., 1]; arm = np.abs(pos[..., 0]); wob = 0.006 * (tex.noise(S, 40, 9) - .5)
    armt = (np.abs(pos[..., 0]) - 0.192) * 0.67 + (1.418 - y) * 0.74      # distance down the upper arm
    shirt = (y > 0.90 + wob) & (y < 1.505 - 0.45 * np.maximum(pos[..., 2] - 0.02, 0)) & ((arm < 0.2) | ((y < 1.12) & (arm < .3)) | (armt < 0.15 + wob)) & inside & (T is not None); shirt &= ~((arm > 0.25) & (armt >= 0.15))
    short = (y <= 0.90 + wob) & (y > 0.66 + wob) & (arm < 0.33) & inside
    big = lambda m: m | ((cv2.dilate(m.astype(np.uint8), np.ones((15, 15))) > 0) & ~inside)
    shirt, short = big(shirt), big(short); ppm = S / 2.05
    for m, sc, c, met in ((shirt, 'jersey_melange', 0x77756c, 0.35), (short, 'cotton_jersey', 0x34373a, 0.3)):
        a = tex.tile(sc, S, ppm, met, 0); a = a / a.mean() * tex.hx(c) * (0.8 + 0.4 * tex.noise(S, 14, 5))[..., None]; e = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2)[..., None]
        edge = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 5); a *= (0.75 + 0.25 * np.clip(edge * 1.4 - .4, 0, 1))[..., None]; fold = tex.noise(S, 9, 21, 3) * 26 + tex.tile(sc, S, ppm, met, 1) * 3 + edge * 5
        col = col * (1 - e) + a * e; N = N * (1 - e) + tex.height_normal(fold, 1) * e; rough = rough * (1 - e[..., 0]) + 0.9 * e[..., 0]
    cloth = (shirt | short); col = tex.dilate(col, inside | (cv2.dilate(inside.astype(np.uint8), np.ones((9, 9))) > 0), 1)
    # neutralise: divide by the average skin tone so the tint ramp sets the colour, keep warm variation; cloth pre-divided for tint 1
    mean = np.array([0.80, 0.62, 0.51], np.float32); skin = np.clip(col / mean * 0.80, 0, 1); col = np.where(cv2.GaussianBlur(cloth.astype(np.float32), (0, 0), 1.2)[..., None] > .5, col, skin)
    orm = np.stack([np.ones_like(rough), np.clip(rough, .25, 1), np.zeros_like(rough)], -1); out = {}
    for n, box, sz in (('head', HEAD, (1024, 1024)), ('body', BODY, (1024, 1024)), ('hands', HAND, (1024, 512))):
        out[n] = [tex.save(crop(col, box, sz), f'{mh.WORK}/hum_{k}_{n}_col.png'), tex.save(crop(N * .5 + .5, box, sz), f'{mh.WORK}/hum_{k}_{n}_nrm.png'), tex.save(crop(orm, box, (sz[0] // 2, sz[1] // 2)), f'{mh.WORK}/hum_{k}_{n}_orm.png')]
    return out

HAIR = {'a': ('short02', 0x2c221a), 'b': ('ponytail01', 0x3a2a1e)}
def build(k):
    R = mh.people(); L = low_body(R); M = skin_maps(k, L, None); g = glb.Glb(); P, tri, uvt, W = L['P' + k], L['tri'], L['uvt'], L['W']; N = glb.vertex_normals(P, tri)
    c = uvt.mean(1); mt = np.where((c[:, 0] > HEAD[0]) & (c[:, 1] > .149), 0, np.where((c[:, 1] < .2) & (c[:, 0] > .36) & ((c[:, 0] < .554) | (c[:, 0] > .57)) & (np.abs(P[tri].mean(1)[:, 0]) > .4), 2, 1)); reg = np.array([REG.index(region_of(j)) for j in W[tri].sum(1).argmax(1)])
    mats = [g.material('skin_' + n, *M[n], extras={'skin': True}) for n in ('head', 'body', 'hands')]
    for r, n in enumerate(REG):
        for m, box in enumerate((HEAD, BODY, HAND)):
            s = (reg == r) & (mt == m)
            if s.sum() < 8: s2 = s; 
            if not s.any(): continue
            ix = tri[s].ravel(); u = uvt[s].reshape(-1, 2); u = (u - box[:2]) / (np.array(box[2:]) - box[:2]); key = np.concatenate([ix[:, None], np.round(u * 1e5).astype(int)], 1); q, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            g.mesh(f'{n}' + ('' if m == [0, 1, 1, 1, 1, 2, 1, 1, 1, 1][r] else f'__{m}'), P[ix[first]], N[ix[first]], u[first], W[ix[first]], inv.reshape(-1, 3), mats[m], extras={'region': n})
    def acc(folder, obj, clo, name, mat, region, head=True):
        p, t, f, w = mhclo(folder, obj, clo, R[k]); v, uv, tr, w, src = split(p, t, f, w)
        if head: w = np.zeros((len(v), mh.NSKIN)); w[:, mh.JI['head']] = 1
        n = glb.vertex_normals(v, tr, src); 
        if region == 'hair' and name == 'hair':   # bend card normals towards the scalp sphere: soft shading
            c0 = R['P'][mh.JI['head']] + [0, .07, .0]; o = v - c0; o /= np.linalg.norm(o, axis=1, keepdims=True); n = o * .7 + n * .3 * np.sign((n * o).sum(1, keepdims=True)); n /= np.linalg.norm(n, axis=1, keepdims=True)
        g.mesh(name, v, n, uv, w, tr, mat, extras={'region': region})
    def small(src, size, dst, grade=None):
        i = Image.open(src).convert('RGBA').resize((size, size), Image.LANCZOS); a = np.asarray(i, np.float32) / 255
        if grade is not None: l = a[..., :3].mean(-1, keepdims=True); mk = a[..., 3] > .3; a = np.concatenate([np.clip(l / max(l[mk].mean(), .05) * tex.hx(grade), 0, 1), a[..., 3:]], -1)
        Image.fromarray((a * 255).astype(np.uint8)).save(mh.WORK + '/' + dst); return mh.WORK + '/' + dst
    hn, hc = HAIR[k]; eye = g.material('eyes', small(mh.X + 'eyes/materials/' + ('brownlight' if k == 'a' else 'grey') + '_eye.png', 256, f'eye_{k}.png'), rough=0.12, metal=0)
    acc(mh.X + 'eyes/low-poly', 'low-poly.obj', 'low-poly.mhclo', 'eyes', eye, 'head')
    b = 'eyebrow001' if k == 'a' else 'eyebrow009'; acc(f'{mh.X}eyebrows/{b}', b + '.obj', b + '.mhclo', 'brows', g.material('brows', small(f'{mh.X}eyebrows/{b}/{b}.png', 256, f'brow_{k}.png', hc), rough=.9, metal=0, alpha='BLEND'), 'head')
    acc(mh.X + 'eyelashes/eyelashes02', 'eyelashes02.obj', 'eyelashes02.mhclo', 'lashes', g.material('lashes', small(mh.X + 'eyelashes/eyelashes02/eyelashes02.png', 256, f'lash_{k}.png'), rough=.9, metal=0, alpha='BLEND'), 'head')
    acc(f'{mh.X}hair/{hn}', hn + '.obj', hn + '.mhclo', 'hair', g.material('hair', small(f'{mh.X}hair/{hn}/{hn}_diffuse.png', 1024, f'hair_{k}.png', hc), rough=.62, metal=0, alpha='MASK', cutoff=.45, double=True), 'hair')
    g.save(f'{mh.OUT}/human_{k}.glb')

if __name__ == '__main__':
    for k in (sys.argv[1:] or 'ab'): build(k)
