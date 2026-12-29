"""Gloves, boots, headwear, accessories, rigs and backpacks."""
import sys
import numpy as np
from garment import *
from suits import MET, REF, RUBB, WEBB, limb, side_pt, zipline, webharness, torso_band, tapes, pads, fur, ribs, prism, easef
import masks
from masks import direc, C, STE, PLA, vents
LEA = dict(col=0x6b4a2c, scan='brown_leather', m=.25, vary=.6, rough=.72, bump=.8, wear=0xa58a63, wearing=.6, dirt=.6, stitch=0xb39a6c)
def slab_mesh(fv, ft, V, W, ease, keep):
    """base-mesh faces -> shell mesh tuple"""
    k = keep(V[fv].mean(1)); fv, ft = fv[k], ft[k]; used = np.unique(fv); mp = -np.ones(len(V), int); mp[used] = np.arange(len(used)); return V[used], mp[fv], ft, W[used]
def hands_shell(g, mat, ease, smooth=1, cuff=.02, tris=3600, tip=0.0, hem=.012, level=1, tuck=0.0):
    F0 = mh.base()[2]['body']; fv = np.array(F0)[..., 0] - 1; ft = np.array(F0)[..., 1] - 1; T = mh.base()[1]; MV, MF, MU, MW = [], [], [], []; off = 0
    for s in 'lr':
        h, f = P[JI[f'hand_{s}']], P[JI[f'forearm_{s}']]; ax = nz(h - f); sg = 1 if s == 'l' else -1; k = lambda c: (c[:, 0] * sg > .3) & (((c - h) @ ax) > -cuff); V, F, t, W = slab_mesh(fv, ft, A, BW, ease, k); tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); import scipy.sparse as sp; E = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]); Ad = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(V),) * 2).tocsr(); Ad.data[:] = 1; deg = np.asarray(Ad.sum(1)).ravel()[:, None]; X = V.copy(); N = glb.vertex_normals(V, tri); 
        for _ in range(smooth): X = .5 * X + .5 * (Ad @ X) / deg; N = nz(.5 * N + .5 * (Ad @ N) / deg)
        d = ((X - V) * N).sum(1, keepdims=True); tp = np.clip(((V - h) @ ax - .1) / .07, 0, 1)[:, None]; cf = np.clip(-((V - h) @ ax + .0) / .03, 0, 1)[:, None]; X = V + N * (np.maximum(d, 0) * .6 + ease * (1 + .5 * cf)) + 0 * tp
        u = T[t]; s3 = np.sqrt(area3(V, F.tolist(), None) / areau(u.reshape(-1, 2), F.tolist(), None)); MV.append(X); MF += (F + off).tolist(); MU += list(u * s3 + [0 if s == 'l' else 3, 0]); MW.append(W); off += len(V)
    V = np.concatenate(MV); return g.shell(None, None, mat, mesh=(V, MF, MU, np.concatenate(MW), np.zeros(len(V))), level=level, sim=False, tris=tris, hem=hem, low='dec')
def palmmask(s): 
    import rig; m = np.zeros((s.S, s.S), np.float32)
    for q, sg in (('l', 1), ('r', -1)): m += np.clip((s.no @ rig.B[q]['palm'].astype(np.float32)) * 2.5 + .3, 0, 1) * (s.pos[..., 0] * sg > 0)
    return cv2.GaussianBlur(m, (0, 0), 1.2)
def palm(c2, scan, rough=.75):
    def fn(s, c, r, h, mt, M): k = palmmask(s)[..., None]; a = tex.tile(scan, s.S, s.ppm, .12, 0).mean(-1); d = tex.tile(scan, s.S, s.ppm, .12, 1); c = c * (1 - k) + tex.hx(c2) * (a / a.mean())[..., None] * k; e = np.exp(-((k[..., 0] - .5) / .16) ** 2); return c * (1 - .35 * e[..., None]), r * (1 - k[..., 0]) + rough * k[..., 0], h + d * k[..., 0] * 3 + k[..., 0] * 3 - e * 1.5, mt
    return fn
def wrist_cuff(g, mat, w=.05, r0=.0, r1=.0, d=.03, t=.003, m=22, flare=0, bandmat=None):
    for s in 'lr':
        h, f = P[JI[f'hand_{s}']], P[JI[f'forearm_{s}']]; ax = nz(f - h); a = nz(np.cross(ax, [0, 0, 1.])); b = np.cross(ax, a); R_ = []
        for q, lift in ((-d, r0), (-d + .006, r0 + t), (w * .5, (r0 + r1) / 2 + t + .002), (w, r1 + t), (w + .002, r1 + t * .5), (w, r1), (w * .5, r1 * .5)):
            c = h + ax * q; ring = []
            for th in np.arange(m) * 2 * np.pi / m: v = a * np.cos(th) + b * np.sin(th); k = ray(g.body, c, v, .1); rr = np.linalg.norm(k[0] - c) if k else .035; ring.append(c + v * (min(rr, .05) * .5 + .034 * .5 + lift))
            R_.append(np.array(ring))
        g.loft(R_, mat)
        if bandmat: g.ring(h + ax * w * .55, ax, .02, bandmat, seg=22, rmax=.14)
def G(n): g = Garment(n); g.body = bvh(A, BF); return g
GH = ('hands',)
def gloves_work():
    g = G('gloves_work'); g.mats = {'glove': dict(col=0x6f6650, scan='denim_fabric', m=.12, rough=.9, dirt=.75, dirtcol=0x2a2016, stitch=0xa99a70, double=False, fn=palm(0x9a7440, 'brown_leather'), wear=0xb9a075, wearing=.4), 'cuff': dict(col=0x7a5a34, scan='brown_leather', m=.2, rough=.8, wear=0xa88c62, wearing=.5, dirt=.6, stitch=0xd1bb8d), 'strap': dict(col=0x3a2e20, scan='brown_leather', m=.1, rough=.7), 'metal': MET}
    hands_shell(g, 'glove', .0042, 2); wrist_cuff(g, 'cuff', .052, .010, .023, .004, t=.003)
    knuckles(g, 'cuff', .004, (.052, .022)); g.finish(1024, 'hands', GH)
def knuckles(g, mat, t, size, bulge=.004):
    import rig
    for s in 'lr': b = rig.B[s]; c = P[JI[f'index1_{s}']] * .5 + P[JI[f'fingers1_{s}']] * .5 - b['fwd'] * .012; n = -b['palm']; h = ray(g.bv, c + n * .08, -n, .2); g.patch(h[0], n, *size, mat, t=t, bulge=bulge, r=.006, up=b['fwd'], nu=5, nv=3)
def gloves_nitrile():
    g = G('gloves_nitrile'); g.mats = {'nit': dict(col=0x3565a8, rough=.36, scan='crepe_georgette', m=.2, bump=.4, vary=.12, dirt=.45, wear=0x6d95cc, wearing=.3, folds=.5, mottle=.1)}; hands_shell(g, 'nit', .0014, 0, cuff=.05); g.finish(512, 'hands', GH, stitch=False)
def gloves_rubber():
    g = G('gloves_rubber'); g.mats = {'rub': dict(col=0x1c1d1e, rough=.48, scan='fabric_leather_01', m=.2, bump=.3, vary=.15, dirt=.6, dust=.3, wear=0x4c4b48, wearing=.4, folds=.4)}; hands_shell(g, 'rub', .0048, 2); wrist_cuff(g, 'rub', .16, .008, .040, .01, t=.003); 
    for f in (.02, .035): tapes(g, 'rub', [('hand', 'forearm', f)], .006)
    g.finish(1024, 'hands', GH, stitch=False)
def gloves_winter():
    g = G('gloves_winter'); g.mats = {'nyl': dict(col=0x39424c, scan='stretch_poplin', m=.12, rough=.7, folds=1.1, stitch=0x6b7680, wear=0x7c868e, dirt=.5, fn=palm(0x2a241e, 'brown_leather')), 'cuff': dict(col=0x4b5661, scan='stretch_poplin', m=.15, rough=.75, folds=.6, stitch=0x7c868e, dirt=.5), 'web': WEBB, 'fleece': dict(col=0x8d8575, scan='curly_teddy_natural', m=.08, rough=1)}
    hands_shell(g, 'nyl', .0105, 5); wrist_cuff(g, 'cuff', .10, .016, .030, .015, t=.006, bandmat='web'); knuckles(g, 'cuff', .006, (.06, .05), .006); g.finish(1024, 'hands', GH)
def gloves_meg():
    g = G('gloves_meg'); g.mats = {'fab': dict(col=0x34382b, scan='scuba_suede', m=.1, rough=.82, stitch=0x5b5f4a, wear=0x64675a, dirt=.5, fn=palm(0x1d1c1a, 'fabric_leather_01')), 'armor': dict(col=0x1c1f1d, rough=.5, wear=0x72726a, wearing=1, dirt=.4), 'web': dict(col=0x20231c, scan='hessian_230', m=.08, rough=.9), 'mark': dict(col=0x9fa38c, rough=.7)}
    hands_shell(g, 'fab', .0034, 2, cuff=.035); knuckles(g, 'armor', .009, (.066, .024), .005); import rig
    for s in 'lr':
        b = rig.B[s]
        for f, w in ((.35, .018), (.55, .018)): 
            for o in (-.018, .012): c = P[JI[f'hand_{s}']] + b['fwd'] * .09 * f + b['up'] * o; n = -b['palm']; h = ray(g.bv, c + n * .08, -n, .2); g.patch(h[0], n, w, .014, 'armor', t=.004, bulge=.002, r=.003, up=b['fwd'], nu=2, nv=2)
    wrist_cuff(g, 'web', .035, .004, .006, -.012, t=.004); g.finish(1024, 'hands', GH)

# ------------------------------------------------------------------------------------------------ feet
def boot(g, top, ease, up, sole='sole', sole_h=.030, welt=.009, toe=.006, shaft=None, tris=2800, heel=True, smooth=8, cap=None, tread=True):
    """upper from the smooth foot form, plus a wrapped outsole with heel block"""
    def e(p):
        y = p[:, 1]; t = np.clip((y - .10) / max(top - .10, .01), 0, 1); return ease * (1 - t) + (shaft if shaft is not None else ease) * t + toe * np.clip((p[:, 2] - .12) / .08, 0, 1)
    def warp(V, V0): V = V.copy(); lo = V0[:, 1] < .02; V[:, 1] = np.maximum(V[:, 1], .012); k = np.clip((V0[:, 2] - .13) / .08, 0, 1) * (V0[:, 1] > .012); V[:, 1] += k * .010; return V
    p = g.shell(lambda c: (c[:, 1] < top) & (np.abs(c[:, 0]) < .34), e, up, sim=False, level=1, smooth=smooth, tris=tris, hem=.02, warp=warp); hv = g.hv
    for sg in (1, -1):
        from scipy.spatial import ConvexHull; v = hv[(hv[:, 0] * sg > 0) & (hv[:, 1] < .05)][:, [0, 2]]; H = v[ConvexHull(v).vertices]; c = H.mean(0); O = resample(np.c_[H, 0 * H[:, :1]], 44, True)[:, :2]; w = np.exp(-((O[:, 1] - .06) / .035) ** 2) * .008; O[:, 0] -= np.sign(O[:, 0] - c[0]) * w * (np.sign(O[:, 0] - c[0]) != sg); d = nz(O - c); X = lambda k, y, z0=None: np.stack([O[:, 0] + d[:, 0] * k, np.full(len(O), y), O[:, 1] + d[:, 1] * k], 1)
        spring = lambda q: q + np.array([0, 1, 0]) * (np.clip((q[:, 2:] - .16) / .07, 0, 1) ** 2 * .008); R_ = [spring(x) for x in (X(-.02, .004), X(.002, .0035), X(.0045, .009), X(.0045, sole_h * .55), X(welt - .003, sole_h * .6), X(welt, sole_h * .72), X(welt, sole_h * .95), X(welt - .003, sole_h), X(-.004, sole_h + .003))]; g.loft(R_, sole)
        q = spring(X(-.02, .004)); g.add(q, [tuple(range(len(q)))[::-1]], [(a, b) for a, _, b in q[::-1]], sole)
        if heel:
            z1 = .035; k = O[:, 1] < z1; hO = O[k]; hO = hO[np.argsort(np.arctan2(hO[:, 0] - c[0], -(hO[:, 1] - z1)))]; 
            if len(hO) > 3: L_ = [np.stack([hO[:, 0], 0 * hO[:, 0] + y, hO[:, 1]], 1) + np.c_[nz(hO - [c[0], .0]) * k2, 0 * hO[:, :1]][:, [0, 2, 1]] for y, k2 in ((.0, .001), (.0015, .005), (.012, .0055))]; g.loft(L_, sole)
    return p
def laces(g, y0, z_ok, n=6, mat='lace', ey='metal', w=.028, top=.17):
    for sg in (1, -1):
        cx = sg * .195; pts = []; path = []
        for t in np.linspace(0, 1, n):
            tgt = np.array([cx, .075 + (top - .075) * t, .115 - .055 * t]); dr = nz(np.array([0, -.75 + .55 * t, -.55 - .4 * t])); h = ray(g.bv, tgt - dr * .15, dr, .4)
            if h: path.append((h[0], -dr))
        L_, R_ = [], []
        for p, n_ in path:
            for q, o in ((L_, -w), (R_, w)):
                h = ray(g.bv, p + n_ * .05 + np.array([o, 0, 0]), -n_, .12)
                if h: q.append(h[0] + n_ * .002); g.lathe(h[0] + n_ * .001, n_, [(.0018, .002), (.0042, .002), (.0045, -.001)], ey, 8)
                else: q.append(p + np.array([o, 0, 0]))
        for i in range(len(path)):
            n_ = path[i][1]; m = path[i][0] + n_ * .006; g.tube(np.array([L_[i], m, R_[i]]), .0021, mat, 5, 7)
            if i: a = path[i - 1][0] * .5 + path[i][0] * .5 + n_ * .0075; g.tube(np.array([L_[i - 1], a, R_[i]]), .0021, mat, 5, 7); g.tube(np.array([R_[i - 1], a + n_ * .002, L_[i]]), .0021, mat, 5, 7)
        c, n_ = path[-1]; 
        for o in (-1, 1): g.tube(np.array([c + n_ * .006, c + n_ * .014 + [o * .020, -.004, .004], c + n_ * .014 + [o * .030, -.022, .004], c + n_ * .008 + [o * .006, -.002, 0]]), .0021, mat, 5, 9); g.tube(np.array([c + n_ * .008, c + n_ * .014 + [o * .014, -.028, 0], c + n_ * .010 + [o * .020, -.045, .016]]), .0021, mat, 5, 7)
def foot_fn(cap=None, capcol=None, panels=(), mud=.6):
    """toe cap, heel counter and side seams painted as raised leather"""
    def fn(s, c, r, h, mt, M):
        x, y, z = (s.pos[..., i] for i in range(3)); 
        if cap: e = z - (cap + .8 * (y - .05) ** 1 * .4); k = np.clip(e / .003, 0, 1); ln = np.exp(-(e / .0022) ** 2); h = h + k * 5 - ln * 2; c = c * (1 - .4 * ln[..., None]); c = c * (1 - k[..., None]) + (tex.hx(capcol) if capcol else c) * k[..., None]
        for f in panels: e = f(x, y, z); k = np.clip(e / .003, 0, 1); ln = np.exp(-(e / .0022) ** 2); st = np.exp(-((e - .006) / .0012) ** 2); h = h + k * 4 - ln * 2 - st * 1.5; c = c * (1 - .35 * ln - .15 * st)[..., None]
        m = np.clip((.075 - y) / .06, 0, 1) * np.clip(tex.noise(s.S, 22, 61) * 2 - .55, 0, 1) * mud; c = c * (1 - m[..., None]) + tex.hx(0x5b4a33) * m[..., None]; return c, r + (.95 - r) * m, h + m * 3, mt
    return fn
def ridg(p=.007):
    def fn(s, c, r, h, mt, M): a = np.arctan2(s.pos[..., 2] - .08, np.abs(s.pos[..., 0]) - .198); k = np.clip(np.cos(a * 58) * 3, -1, 1) * (s.pos[..., 1] < .020); m = np.clip(tex.noise(s.S, 30, 62) * 2 - .6, 0, 1)[..., None] * .6; return c * (1 + .25 * k[..., None]) * (1 - m) + tex.hx(0x5b4a33) * m, r, h + k * 3, mt
    return fn
SOL = dict(col=0x1e1c1a, rough=.85, dirt=.6, wear=0x55504a, wearing=.5, fn=ridg())
heelc = lambda x, y, z: (.018 + .25 * y) - z - .02; quarter = lambda x, y, z: .085 - .30 * (y - .05) - z
def boots_work():
    g = G('boots_work'); g.mats = {'lea': {**LEA, 'col': 0x5f4027, 'wear': 0xa07c50, 'wearing': .8, 'fn': foot_fn(.150, None, (heelc, quarter))}, 'sole': SOL, 'lace': dict(col=0x8a7b52, scan='hessian_230', m=.03, rough=.95), 'metal': MET, 'pad': dict(col=0x3a2c20, scan='brown_leather', m=.1, rough=.8, stitch=0x7a6748), 'tongue': {**LEA, 'col': 0x4c331f}}
    boot(g, .205, .010, 'lea', shaft=.013, toe=.012)
    for sg in (1, -1): h = g.at(sg * .195, .16, 1); g.ring((sg * .194, .197, .02), (0, 1, 0), .026, 'pad', t=.006, seg=22, rmax=.14, lift=.001); g.ring((sg * .194, .020, .02), (0, 1, 0), .004, 'pad', t=.001, seg=22, rmax=.14)
    laces(g, .07, None, 4, top=.125); g.finish(1024, 'feet', ('feet',))
def sneakers():
    g = G('sneakers'); g.mats = {'canvas': dict(col=0x55302c, scan='denim_fabric', m=.08, rough=.95, wear=0x9d7c70, wearing=.5, dirt=.8, dirtcol=0x5d4c36, stitch=0xb8ab95, fn=foot_fn(.178, 0xb9b2a0, (heelc, quarter), .4)), 'sole': dict(col=0xb8b19e, rough=.75, dirt=.9, dirtcol=0x4e4230, wear=0xd6d0c0, fn=ridg()), 'lace': dict(col=0xc4bda9, scan='hessian_230', m=.03, rough=.95, dirt=.6), 'metal': MET}
    boot(g, .105, .0065, 'canvas', sole_h=.032, welt=.004, shaft=.007, toe=.004, heel=False); laces(g, .07, None, 5, w=.02, top=.105); g.finish(1024, 'feet', ('feet',))
def boots_rubber():
    g = G('boots_rubber'); g.mats = {'rub': dict(col=0x2c3a2b, rough=.42, scan='fabric_leather_01', m=.4, bump=.2, vary=.1, dirt=.8, dirtcol=0x4e4230, dust=.3, wear=0x5b6a57, wearing=.4, folds=.5, fn=foot_fn(.165, None, (heelc,), .9)), 'sole': {**SOL, 'col': 0x4a3b28}, 'band': dict(col=0x8c7d3c, rough=.5, dirt=.6), 'metal': MET}
    boot(g, .40, .014, 'rub', shaft=.052, toe=.012, sole_h=.034)
    for sg in (1, -1): g.ring((sg * .165, .388, .02), (0, 1, 0), .022, 'rub', t=.004, seg=26, rmax=.2, lift=.001); g.ring((sg * .166, .360, .02), (0, 1, 0), .008, 'band', t=.002, seg=26, rmax=.2); g.strap(np.array([g.at(sg * .30, y, .0, axis=(-sg, 0, 0))[0] for y in (.385, .36, .335)]), .02, 'rub', t=.004, seg=4)
    g.finish(1024, 'feet', ('feet', 'shins'), stitch=False)
def boots_winter():
    g = G('boots_winter'); g.mats = {'nyl': dict(col=0x4a4038, scan='scuba_suede', m=.2, rough=.85, folds=.9, stitch=0x7d705f, dirt=.6, wear=0x8a7d6c), 'rub': dict(col=0x23221f, rough=.6, scan='fabric_leather_01', m=.2, bump=.3, dirt=.7, wear=0x5a5750), 'sole': SOL, 'felt': dict(col=0x9a9384, scan='curly_teddy_natural', m=.12, rough=1, vary=1.2, mottle=.5), 'lace': dict(col=0x9a8a5c, scan='hessian_230', m=.03, rough=.95), 'metal': MET, 'web': WEBB}
    g.mats['nyl']['fn'] = lambda s, c, r, h, mt, M: (lambda k: (c * (1 - k[..., None]) + tex.hx(0x23221f) * k[..., None], r * (1 - k) + .55 * k, h * (1 - k) + k * 6, mt))(np.clip((.085 + .02 * np.sin(s.pos[..., 2] * 30) - s.pos[..., 1]) / .003, 0, 1)); boot(g, .30, .020, 'nyl', shaft=.036, toe=.014, sole_h=.036, welt=.012)
    for sg in (1, -1): r_ = g.ring((sg * .176, .298, .02), (0, 1, 0), .03, 'felt', t=.012, seg=24, rmax=.2, lift=.002); g.ring((sg * .18, .245, .02), (0, 1, 0), .02, 'web', t=.003, seg=24, rmax=.2); g.ring((sg * .19, .135, .01), (0, 1, .35), .02, 'web', t=.003, seg=24, rmax=.2)
    laces(g, .07, None, 4, top=.13, w=.026); g.finish(1024, 'feet', ('feet',))
def boots_meg():
    g = G('boots_meg'); g.mats = {'fab': dict(col=0x33372b, scan='scuba_suede', m=.12, rough=.85, stitch=0x5b5f4a, wear=0x6a6d5c, dirt=.6, fn=foot_fn(.158, 0x1f211d, (heelc, quarter), .6)), 'sole': dict(col=0x2a2b28, rough=.92, dirt=.6, fn=ridg()), 'lace': dict(col=0x4a4d3c, scan='hessian_230', m=.03, rough=.95), 'metal': {**PLA}, 'web': dict(col=0x20231c, scan='hessian_230', m=.08, rough=.9), 'armor': dict(col=0x1c1f1d, rough=.55, wear=0x72726a, wearing=.9)}
    boot(g, .25, .0085, 'fab', shaft=.014, toe=.008, sole_h=.027)
    for sg in (1, -1): g.ring((sg * .19, .235, .02), (0, 1, 0), .03, 'web', t=.004, seg=22, rmax=.14); c, n = g.at(sg * .195, .13, -1); g.patch(c, n, .055, .08, 'armor', t=.006, bulge=.004, r=.012); c, n = g.at(sg * .33, .13, .02, axis=(-sg, 0, 0)); g.lathe(c, n, [(0, .006), (.014, .005), (.017, 0), (.017, -.004)], 'armor', 18)
    laces(g, .07, None, 4, top=.125, w=.024); g.finish(1024, 'feet', ('feet',))

# ------------------------------------------------------------------------------------------------ headwear
def dome(g, mat, prof, n=48, lift=None, thick=.004, rx=.118, rz=.142, ry=.118, c=(0, 1.70, .012), W=None, cap=True, inner=None):
    """prof(az)->lowest elevation; radius by ellipsoid plus lift(az, el)"""
    az = np.linspace(-180, 180, n, endpoint=False); lo = prof(az); R_ = []; E = lambda e, k: np.array(c) + direc(az, e) * np.array([rx, ry, rz]) * (1 + (lift(az, e) if lift else 0))[:, None] - nz(direc(az, e)) * k
    for q in (.0, .06, .16, .28, .42, .56, .7, .82, .92, .985): R_.append(E(lo + (90 - lo) * q, 0))
    R_ = [E(lo + 14, thick * 3), E(lo + 1, thick), E(lo - .5, thick * .5)] + R_; g.loft(R_, mat, rigid='head', cap=cap, hard=True); return R_
def hdone(g, size=1024, **k): g.finish(size, 'headwear', (), skip_b=True, ao=16, **k)
def hardhat():
    g = G('hardhat'); g.mats = {'shell': dict(col=0xb9871c, rough=.45, wear=0xd9c890, wearing=.8, dirt=.65, dust=.6, fn=scuff, mottle=.12), 'web': WEBB, 'plast': dict(col=0x2a2b2c, rough=.6, wear=0x66645e), 'mark': dict(col=0xc8c4b4, rough=.6, wear=0xb9871c, wearing=1)}
    ridge = lambda a, e: .055 * np.exp(-((np.sin(np.radians(a)) * np.cos(np.radians(e))) / .10) ** 2) * np.clip((e - 18) / 25, 0, 1) + .02 * np.exp(-((np.abs(np.sin(np.radians(a)) * np.cos(np.radians(e))) - .28) / .05) ** 2) * np.clip((e - 25) / 25, 0, 1); low = lambda a: 8 + 0 * a; R_ = dome(g, 'shell', low, lift=ridge); az = np.linspace(-180, 180, 48, endpoint=False); b = np.array([0, 1.70, .012]) + direc(az, 8 + 0 * az) * [.118, .118, .142]; o = nz(direc(az, 0 * az)); w = .010 + .040 * np.clip(np.cos(np.radians(az)), 0, 1) ** 2.2; dn = np.array([0, -1, 0]); br = [b - o * .004 + [0, .004, 0], b + o * w[:, None] * .5 + dn * w[:, None] * .12 + [0, .001, 0], b + o * w[:, None] + dn * w[:, None] * .32, b + o * (w + .001)[:, None] + dn * (w * .32 + .004)[:, None], b + o * w[:, None] * .5 + dn * (w * .12 + .004)[:, None], b - o * .006 - [0, .003, 0]]; g.loft(br, 'shell', rigid='head', hard=True)
    h = masks.head(); p, d = h.strap([(a, 22 - 10 * (1 - np.cos(np.radians(a))) * .5) for a in np.linspace(-180, 180, 13)], 40, .002); g.strap(p[:-1], .026, 'plast', closed=True, normals=d[:-1], project=False, seg=39, rigid='head'); 
    for s in (-1, 1): q = np.array([[s * .112, 1.715, .03], [s * .100, 1.64, .035], [s * .082, 1.58, .06], [s * .045, 1.545, .10], [0, 1.535, .115]]); g.strap(q, .012, 'web', normals=nz(q - [0, 1.62, .03]), project=False, rigid='head')
    c = np.array([0, 1.70, .012]) + direc(0., 26.) * [.118, .118, .142]; g.patch if 0 else g.box(c + [0, 0, .001], ((1, 0, 0), (0, .86, -.5), (0, .5, .86)), (.05, .022, .004), 'mark', .001, 'head'); hdone(g, stitch=False)
def scuff(s, c, r, h, mt, M): n = tex.noise(s.S, 6, 71); x = np.indices((s.S, s.S)); l = np.zeros((s.S, s.S), np.uint8); rg = np.random.default_rng(3); [cv2.line(l, tuple(int(v) for v in p), tuple(int(v) for v in p + rg.normal(size=2) * 40), 255, 1) for p in rg.random((130, 2)) * s.S]; k = cv2.GaussianBlur(l.astype(np.float32) / 255, (0, 0), .7) * .7; return c * (1 - .25 * np.clip(n * 2 - 1, 0, 1)[..., None]) * (1 - k[..., None]) + tex.hx(0xd8cfae) * k[..., None], r + .3 * k, h - k * 2, mt
def lampbox(g, c, ax, up, w=.052, h=.036, d=.03, body='plast', lens='lamp'):
    ax = nz(np.array(ax, float)); up = nz(np.array(up, float) - ax * (np.array(up, float) @ ax)); rt = np.cross(up, ax); g.box(c, (rt, up, ax), (w, h, d), body, .006, 'head' if g.headlike else None); r = h * .42; q = c + ax * d * .5; rg = 'head' if g.headlike else None; g.lathe(q, ax, [(r * 1.18, -.004), (r * 1.18, .006), (r, .007), (r * .95, .003)], body, 22, rg); g.lathe(q, ax, [(0, .005), (r * .5, .0045), (r * .97, .003)], lens, 20, rg)
LAMP = dict(col=0xfff1d6, rough=.2, glow=0xffe9c4, dirt=0)
def headlamp():
    g = G('headlamp'); g.headlike = True; g.mats = {'web': dict(col=0x3a3d42, scan='hessian_230', m=.05, rough=.9, stitch=0x9a4a22, inset=.004, double=False, wear=0x777a80), 'plast': dict(col=0x9a3f1a, rough=.5, wear=0xd0a48a, dirt=.5), 'dark': PLA, 'lamp': LAMP, 'cable': RUBB}
    h = masks.head(); p, d = h.strap([(a, 38 - 26 * (1 - np.cos(np.radians(a))) * .5) for a in np.linspace(-180, 180, 13)], 44, .004); g.strap(p[:-1], .026, 'web', closed=True, normals=d[:-1], project=False, seg=43, rigid='head', t=.002); p2, d2 = h.strap([(0, 44), (0, 80), (0, 125), (0, 166)], 18, .004); g.strap(p2, .018, 'web', normals=d2, project=False, seg=18, rigid='head')
    a, b = h.strap([(0, 38), (1, 38)], 2, .004); g.box(a[0] + b[0] * .004, ((1, 0, 0), np.cross(b[0], [1, 0, 0]), b[0]), (.062, .036, .008), 'dark', .003, 'head'); lampbox(g, a[0] + b[0] * .022, (0, -.05, 1), (0, 1, 0)); a, b = h.strap([(180, 14), (181, 14)], 2, .004); g.box(a[0] + b[0] * .013, ((1, 0, 0), (0, 1, 0), b[0]), (.07, .04, .026), 'dark', .007, 'head'); p, d = h.strap([(8, 41), (40, 40), (90, 28), (150, 18), (172, 17)], 20, .008); g.tube(p, .002, 'cable', 6, 24, rigid='head'); hdone(g, 512)
def knit(p=.0052):
    def fn(s, c, r, h, mt, M): az = np.arctan2(s.pos[..., 0], s.pos[..., 2] - .02); y = s.pos[..., 1]; u = az * 34 / np.pi; v = y / .0065 + np.abs((u % 1) - .5) * 1.3; k = np.abs(np.sin(u * np.pi)) ** .6; q = .5 + .5 * np.cos(v * 2 * np.pi); return c * (.62 + .30 * k + .16 * q)[..., None], r, h + k * 7 + q * 3, mt
    return fn
def hullcap(g, mat, lowf, lift, n=48, thick=.005, sag=0, extra=None):
    h = masks.head(); az = np.linspace(-180, 180, n, endpoint=False); lo = lowf(az); R_ = []
    def ring(e, l):
        d = direc(az, e); o = [];
        for v in d: q = ray(h.hv, C + v * .4, -v, .39); o.append(np.linalg.norm(q[0] - C) if q else .1)
        o = np.array(o); o = (np.roll(o, 1) + o + np.roll(o, -1)) / 3; return C + d * (o + l + (extra(az, e) if extra is not None else 0))[:, None]
    for q in (0, .08, .2, .34, .48, .62, .76, .88, .97): R_.append(ring(lo + (90 - lo) * q, lift + sag * np.sin(np.pi * q)))
    g.loft([ring(lo + 6, .0005), ring(lo, lift * .5)] + R_, mat, rigid='head', cap=True); return ring, lo, az
def beanie():
    g = G('beanie'); g.mats = {'knit': dict(col=0x4b5a4a, rough=1, scan='knitted_fleece', m=.1, bump=.4, dirt=.45, fn=knit(), hs=.8), 'fold': dict(col=0x425142, rough=1, scan='knitted_fleece', m=.1, bump=.4, dirt=.45, fn=knit(), hs=.8)}
    lo = lambda a: 24 - 26 * (1 - np.cos(np.radians(a))) * .5; ring, l, az = hullcap(g, 'knit', lo, .008, sag=.010, extra=lambda a, e: .012 * np.exp(-((np.abs(a) - 180) / 60) ** 2) * (np.asarray(e) > 40)); g.loft([ring(l + 2, .004), ring(l - 3, .006), ring(l - 4, .012), ring(l + 4, .0165), ring(l + 14, .017), ring(l + 19, .015), ring(l + 20, .008)], 'fold', rigid='head'); hdone(g, stitch=False)
def trapper_hat():
    g = G('trapper_hat'); g.mats = {'cloth': dict(col=0x5a4a35, scan='rough_linen', m=.2, rough=.95, stitch=0x8b7a5a, folds=.5, dirt=.5, wear=0x8f7d60), 'fur': dict(col=0x6e5c47, scan='curly_teddy_natural', m=.12, rough=1, vary=1.4, mottle=.8, dirt=.4), 'web': WEBB}
    lo = lambda a: 34 - 30 * (1 - np.cos(np.radians(a))) * .5; ring, l, az = hullcap(g, 'cloth', lo, .012, sag=.014); g.loft([ring(l + 18, .012), ring(l + 15, .026), ring(l + 4, .032), ring(l - 5, .028), ring(l - 7, .014), ring(l, .006)], 'fur', rigid='head'); fp = ring(l + 6, .024); fur(g, fp, 'fur', .010, .028, 420, 5)
    for s in (-1, 1):
        a = s * np.array([72, 84, 98, 112, 124.]); h = masks.head(); R_ = []
        for e, w, k in ((6, 1, .014), (-6, 1.0, .018), (-18, .92, .021), (-30, .8, .023), (-40, .55, .022), (-45, .25, .016)): cc = 98 * s; q = np.concatenate([cc + (a - cc) * w, (cc + (a - cc) * w)[::-1]]); kk = np.r_[np.full(5, k + .010) * [1, 1.15, 1.2, 1.15, 1], np.full(5, k - .010)]; r = np.minimum(h.r(q, 0 * q + e, 1), .098); R_.append(C + direc(q, e) * (r + kk)[:, None])
        g.loft(R_, 'fur', rigid='head', cap=True); fur(g, R_[2][:5], 'fur', .004, .024, 60, 7 + s, closed=False, out=(s, 0, .2)); fur(g, R_[4][:5], 'fur', .004, .026, 60, 9 + s, closed=False, out=(s, -.6, 0)); q = R_[-1].mean(0); g.tube(np.array([q, q + [s * .004, -.04, .004], q + [s * -.002, -.085, .012]]), .0022, 'web', 5, 8, rigid='head')
    hdone(g)
def helmet_rescue():
    g = G('helmet_rescue'); g.headlike = True; g.mats = {'shell': dict(col=0x8e2f1d, rough=.42, wear=0xcaa08c, wearing=.8, dirt=.6, dust=.5, fn=scuff, mottle=.1), 'plast': {**PLA, 'col': 0x222425}, 'web': WEBB, 'lamp': LAMP, 'foam': dict(col=0x26282a, scan='knitted_fleece', m=.05, rough=1), 'ref': REF, 'dark': dict(col=0x0d0e0f, rough=.9, dirt=0)}
    f = lambda a, e: -.02 * np.exp(-((np.abs(np.sin(np.radians(a)) * np.cos(np.radians(e))) - .38) / .07) ** 2) * np.clip((e - 22) / 20, 0, 1) + .025 * np.exp(-((np.sin(np.radians(a)) * np.cos(np.radians(e))) / .2) ** 2) * np.clip((e - 20) / 25, 0, 1); R_ = dome(g, 'shell', lambda a: 10 - 14 * np.clip(-np.cos(np.radians(a)) + .2, 0, 1), lift=f, rx=.120, rz=.146, ry=.114, thick=.006); az = np.linspace(-180, 180, 48, endpoint=False); g.tube(R_[2], .0045, 'plast', 6, 48, closed=True, rigid='head', smooth=False)
    cc = np.array([0, 1.70, .012]); E = lambda a, e, k=1.0: cc + direc(float(a), float(e)) * np.array([.120, .114, .146]) * k
    for s in (-1, 1):
        for a in (60, 92, 124): p = E(s * a, 38, .985); d = direc(float(s * a), 38.); g.box(p, (np.cross([0, 1, 0], d), np.cross(d, np.cross([0, 1, 0], d)), d), (.034, .011, .006), 'dark', .003, 'head')
        q = np.array([[s * .114, 1.71, .05], [s * .100, 1.64, .045], [s * .082, 1.58, .065], [s * .045, 1.545, .10], [0, 1.535, .115]]); g.strap(q, .015, 'web', normals=nz(q - [0, 1.62, .03]), project=False, rigid='head'); q = np.array([[s * .110, 1.70, -.06], [s * .095, 1.64, .0], [s * .086, 1.59, .055]]); g.strap(q, .013, 'web', normals=nz(q - [0, 1.62, .03]), project=False, rigid='head'); p = E(s * 90, 12, 1.01); g.box(p, ((0, 0, 1), (0, 1, 0), (s, .1, 0)), (.05, .022, .008), 'plast', .003, 'head')
        t = np.array([E(s * a, 20, 1.004) for a in np.linspace(105, 165, 8)]); g.strap(t, .018, 'ref', normals=nz(t - cc), project=False, t=.0006, rigid='head')
    p = E(0, 24, 1.03); g.box(p, ((1, 0, 0), (0, .91, -.41), (0, .41, .91)), (.05, .044, .012), 'plast', .004, 'head'); lampbox(g, p + [0, .002, .024], (0, -.08, 1), (0, 1, 0), .058, .042, .034); p = E(180, 20, 1.03); g.box(p, ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.066, .042, .026), 'plast', .008, 'head'); ln = np.array([E(a, 30 + 12 * np.sin(np.radians(a)), 1.03) for a in np.linspace(12, 168, 14)]); g.tube(ln, .0024, 'plast', 6, 24, rigid='head'); hdone(g, stitch=False)

# ------------------------------------------------------------------------------------------------ accessories: worn over any outfit
def over(n, torso=.036, leg=.036, arm=.028):
    g = G(n); g.headlike = False; pt = pattern(); V = pt['V']; F = pt['F']; tri = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); N = glb.vertex_normals(V, tri); O = V + N * easef(torso, arm, leg, waist=torso * .95)(V)[:, None]; O[:, 0] = np.where((V[:, 1] < .82) & (np.abs(V[:, 0]) > .01), np.sign(V[:, 0]) * np.maximum(np.abs(O[:, 0]), .003), O[:, 0]); g.bv = bvh(O, F); W = BW[pt['src']]; g.wkd = cKDTree(O); g.ww = W; return g
def adone(g, slot='accessory', size=1024, **k): g.finish(size, slot, (), ao=16, **k)
def kneepads():
    g = over('kneepads', leg=.034); g.mats = {'cap': dict(col=0x25282a, rough=.5, wear=0x8a877c, wearing=1.2, dirt=.55, dust=.4, fn=scuff), 'pad': dict(col=0x3c3a33, scan='scuba_suede', m=.1, rough=.95, stitch=0x6b6858, dirt=.7), 'web': WEBB, 'buckle': PLA}
    pads(g, 'pad', 'web', t=.010, w=(.14, .20)); pads(g, 'cap', None, t=.024, w=(.105, .13))
    for sg in (1, -1): c, n = g.at(sg * .21, .565, 1); g.buckle(c + n * .003, n, (1, 0, 0), .02, 'buckle')
    adone(g)
def clip(g, c, n, up, mat, w=.02, h=.05): n = nz(np.array(n)); up = nz(np.array(up, float) - n * (np.array(up, float) @ n)); g.box(c, (np.cross(up, n), up, n), (w, h, .004), mat, .0015)
def chest_lamp():
    g = over('chest_lamp'); g.mats = {'body': dict(col=0x4a5038, rough=.55, wear=0x8f8c78, wearing=.9, dirt=.6), 'dark': PLA, 'lamp': LAMP, 'web': WEBB, 'metal': MET}
    webharness(g, False, 'web', 'dark', w=.028) if 0 else None; c, n = g.at(.105, 1.31); n = nz(n * [.6, .2, 1]); g.strap(np.array([g.at(x, 1.315 + .02 * abs(x) * 4)[0] for x in np.linspace(-.17, .17, 14)]), .03, 'web'); 
    for sg in (1, -1): tp = ray(g.bv, np.array([sg * .105, 1.7, .01]), (0, -1, 0))[0]; g.strap(resample(np.array([g.at(sg * .11, 1.32)[0], g.at(sg * .11, 1.41)[0], tp, g.at(sg * .10, 1.40, -1)[0], g.at(sg * .05, 1.30, -1)[0], g.at(0, 1.22, -1)[0]]), 22), .03, 'web')
    clip(g, c + n * .006, n, (0, 1, 0), 'metal', .024, .07); q = c + n * .030; g.box(q - [0, .035, 0], ((1, 0, 0), (0, 1, 0), n), (.042, .095, .036), 'body', .009)
    for k in range(4): g.box(q - [0, .055 - .012 * k, 0] + n * .018, ((1, 0, 0), (0, 1, 0), n), (.036, .005, .004), 'dark', .001)
    ax = nz(np.array([0, -.12, 1])); h = q + [0, .030, 0]; g.lathe(h - ax * .004, ax, [(0, -.022), (.018, -.022), (.021, -.018), (.021, .012), (.026, .018), (.0265, .034), (.024, .035), (.0225, .030)], 'body', 26); g.lathe(h - ax * .004, ax, [(0, .032), (.010, .0315), (.0228, .030)], 'lamp', 22); g.lathe(q + [.0, .055, 0] , (0, 1, 0), [(0, .006), (.007, .005), (.008, -.004)], 'dark', 12); adone(g, size=512)
def dosimeter():
    g = over('dosimeter'); g.mats = {'case': dict(col=0xa08a2c, rough=.5, wear=0x4c4a42, wearing=.9, dirt=.6), 'dark': PLA, 'screen': dict(col=0x9fb59a, rough=.2, glow=0x25331f, dirt=.2, fn=lcd), 'web': WEBB, 'metal': MET, 'cable': RUBB, 'led': dict(col=0xff5a30, glow=0xff4a20, dirt=0)}
    c, n = g.at(-.105, 1.29); n = nz(n * [.6, .2, 1]); up = nz(np.array([0, 1, 0]) - n * n[1]); rt = np.cross(up, n); clip(g, c + n * .005, n, up, 'metal', .03, .08); q = c + n * .022; A3 = (rt, up, n); g.box(q, A3, (.062, .098, .028), 'case', .007); g.box(q + up * .018 + n * .0135, A3, (.046, .034, .004), 'dark', .0015); g.box(q + up * .018 + n * .0150, A3, (.038, .026, .003), 'screen', .0008); g._lcd = (q + up * .018, rt, up)
    for x in (-.014, .0, .014): g.lathe(q - up * .016 + rt * x + n * .014, n, [(0, .003), (.0045, .0025), (.005, -.002)], 'dark', 10)
    g.lathe(q - up * .034 + n * .0135, n, [(0, .001), (.010, .001), (.012, .0025), (.013, -.002)], 'grille', 16); g.mats['grille'] = {**PLA, 'fn': vents(q - up * .034, n, .012, dots=True, r1=.95)}; g.lathe(q + up * .040 + rt * .020 + n * .0135, n, [(0, .003), (.003, .002), (.0035, -.002)], 'led', 8); g.lathe(q + up * .049 - rt * .02, up, [(0, .034), (.0035, .033), (.004, .006), (.006, .004), (.006, -.002)], 'dark', 10)
    t = np.linspace(0, 1, 90); a = q - up * .05; b = g.at(-.15, 1.03)[0] + [0, 0, .015]; ln = a + (b - a) * t[:, None] + np.array([0, 0, .02]) * np.sin(np.pi * t)[:, None] + np.stack([np.cos(t * 75), 0 * t, np.sin(t * 75)], 1) * .006 * np.sin(np.pi * t)[:, None] ** .3; g.tube(ln, .0017, 'cable', 5, 120); adone(g, size=512)
def lcd(s, c, r, h, mt, M): x = np.indices((s.S, s.S)); i, j = np.nonzero(M); u = np.zeros((s.S, s.S)); v = u.copy(); u[M] = (j - j.min()) / max(1, np.ptp(j)); v[M] = (i - i.min()) / max(1, np.ptp(i)); k = ((np.abs(v - .45) < .22) & ((u * 5 % 1) > .3) & (np.abs(np.abs(v - .45) - .12) > .05)) | ((v > .8) & (u < .6)); return c * (1 - .8 * k[..., None]), r, h, mt
def lanyard():
    g = over('lanyard'); g.mats = {'web': dict(col=0x7a2a1f, scan='hessian_230', m=.05, rough=.9, dirt=.5, wear=0xa86a5a), 'card': dict(col=0xc9c5b6, rough=.35, dirt=.45, fn=idcard), 'sleeve': dict(col=0x9fa6a4, rough=.25, dirt=.4), 'metal': MET, 'brass': dict(col=0x9a7a34, rough=.4, metal=1, wear=0xd0b878, dirt=.5), 'whistle': dict(col=0xc05a18, rough=.4, dirt=.4)}
    e = g.at(0, 1.19)[0] + [0, 0, .008]
    for sg in (1, -1): tp = ray(g.bv, np.array([sg * .085, 1.7, -.01]), (0, -1, 0))[0]; pts = resample(np.array([g.at(0, 1.475, -1)[0], g.at(sg * .05, 1.475, -1)[0], tp, g.at(sg * .075, 1.40)[0], g.at(sg * .045, 1.30)[0], e]), 26); g.strap(pts, .013, 'web', t=.0014)
    g.lathe(e, (0, 0, 1), [(.006, .002), (.009, .002), (.009, -.002), (.006, -.002), (.006, .002)], 'metal', 14); g.box(e - [0, .016, -.002], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.010, .022, .005), 'metal', .0015); n = nz(np.array([.05, .06, 1])); up = nz(np.array([.06, 1, -.06])); rt = np.cross(up, n); q = e - [0, .078, -.007]; g.box(q, (rt, up, n), (.064, .096, .0035), 'sleeve', .0015); g.box(q + n * .0012, (rt, up, n), (.056, .086, .003), 'card', .0008)
    k = e + [.026, -.022, .004]; g.lathe(k, (0, .2, 1), [(.010, .001), (.0118, .001), (.0118, -.001), (.010, -.001), (.010, .001)], 'metal', 16)
    for i, a in enumerate((-.35, .05, .4)): d = np.array([np.sin(a), -np.cos(a), .05 * i]); p = np.cross(d, [0, 0, 1]); g.lathe(k + d * .020 + [0, 0, .003 * i], (0, 0, 1), [(.003, .001), (.0085, .001), (.009, -.001)], 'brass', 12); g.box(k + d * .042 + [0, 0, .003 * i], (p, d, (0, 0, 1)), (.006, .030, .002), 'brass', .0006); g.box(k + d * .050 + p * .004 + [0, 0, .003 * i], (p, d, (0, 0, 1)), (.005, .009, .0018), 'brass', .0005)
    w = e + [-.028, -.030, .008]; g.lathe(w, (1, 0, 0), [(0, .008), (.009, .008), (.010, .007), (.010, -.007), (.009, -.008), (0, -.008)], 'whistle', 18); g.box(w + [0, .009, .012], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.014, .006, .024), 'whistle', .0015); g.tube(np.array([e, e + [-.016, -.008, .006], w + [0, .012, 0]]), .0014, 'metal', 5, 8); adone(g, size=512)
def idcard(s, c, r, h, mt, M):
    if not M.any(): return c, r, h, mt
    i, j = np.nonzero(M & (s.no[..., 2] > .9)); u = (np.indices((s.S, s.S))[1] - j.min()) / max(1, np.ptp(j)); v = (np.indices((s.S, s.S))[0] - i.min()) / max(1, np.ptp(i)); c = c.copy(); c[v < .2] = tex.hx(0x2f4a38); ph = (np.abs(u - .28) < .2) & (np.abs(v - .45) < .19); c[ph] = tex.hx(0x5a5e60); c[ph & (np.hypot((u - .28) * 1.0, (v - .42) * 1.4) < .1)] = tex.hx(0xb58f78); tx = (u > .55) & (u < .93) & (np.abs((v * 13) % 1 - .5) < .2) & (v > .27) & (v < .64); c[tx] = tex.hx(0x2b2b28); b = (v > .74) & (v < .9) & (u > .08) & (u < .92) & (np.sin(u * 140 + np.sin(u * 63) * 2) > .1); c[b] = tex.hx(0x1c1c1a); return c, r, h, mt
def carab(g, c, ax, side, mat, s=1.0):
    ax, side = nz(np.array(ax, float)), nz(np.array(side, float)); o = np.array([(0, .028), (.011, .024), (.013, .010), (.010, -.016), (.004, -.025), (-.004, -.025), (-.010, -.016), (-.010, .010), (-.008, .024)]) * s; p = np.array([c + side * x + ax * y for x, y in o]); g.tube(p, .0032 * s, mat, 6, 26, closed=True); return g.tube(np.array([c + side * .0118 * s + ax * y * s for y in (.010, .000, -.010)]), .0048 * s, mat, 8, 4)
def harness():
    g = over('harness'); g.mats = {'web': dict(col=0x9a3a1a, scan='hessian_230', m=.06, rough=.9, stitch=0xd0b080, inset=.005, wear=0xb8805a, dirt=.6), 'metal': {**STE}, 'dark': dict(col=0x25272a, scan='scuba_suede', m=.1, rough=.95, stitch=0x55585c), 'alu': dict(col=0x3f6a86, rough=.35, metal=.9, wear=0xb8bcc0, wearing=.9, wear_metal=1), 'rope': dict(col=0xb8a86a, scan='hessian_230', m=.02, rough=.95, dirt=.5)}
    webharness(g, True, 'web', 'metal', w=.04); torso_band(g, 1.055, 'dark', .075, t=.006, lift=-.003)
    for sg in (1, -1):
        c, n = g.at(sg * .12, 1.045); g.tube(np.array([c + n * .008 + [sg * -.03, .0, 0], c + n * .016 + [0, -.022, 0], c + n * .008 + [sg * .03, 0, 0]]), .004, 'dark', 6, 10)
        for i, m in enumerate(('alu', 'metal', 'alu')[:3 if sg > 0 else 2]): carab(g, c + n * (.018 + .002 * i) + [sg * (-.016 + .016 * i), -.050, 0], (.08 * i, 1, 0), (.3, 0, 1) if i % 2 else (1, 0, .2), m)
        L_, ax = limb('l' if sg > 0 else 'r', 'thigh', 'shin', .1); a, n = g.at(sg * .11, .90); g.strap(np.array([g.at(sg * .12, y)[0] for y in np.linspace(1.03, .885, 7)]), .03, 'web')
    c, n = g.at(0, 1.055); carab(g, c + n * .02 - [0, .035, 0], (0, 1, 0), (1, 0, .1), 'alu', 1.3); s0 = g.at(-.20, 1.03, .0, axis=(1, 0, -.1)); t = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    for k in range(5): g.tube(s0[0] + s0[1] * (.014 + .007 * (k % 3)) + np.stack([0 * t, -.085 + np.cos(t) * (.080 + .004 * k), np.sin(t) * (.045 + .003 * k)], 1) @ np.eye(3), .0048, 'rope', 6, 24, closed=True)
    adone(g)
def glowsticks():
    g = over('glowsticks'); g.mats = {'web': dict(col=0x4a4733, scan='hessian_230', m=.06, rough=.9, stitch=0x7c785a, wear=0x7f7b62), 'cap': PLA, 'green': dict(col=0x9dff6a, rough=.25, glow=0x55d43a, dirt=.1), 'orange': dict(col=0xffa04a, rough=.25, glow=0xd8651c, dirt=.1), 'dead': dict(col=0xb9c2b0, rough=.3, dirt=.4), 'metal': MET}
    A2 = lambda f: (.13 - .27 * f, 1.42 - .40 * f); fr = [g.at(*A2(f))[0] for f in np.linspace(0, 1, 14)]; bk = [g.at(-.14 + .27 * f, 1.02 + .40 * f, -1)[0] for f in np.linspace(0, 1, 12)]; sd = [g.at(0, 1.02, 0, axis=(1, 0, 0))[0]]; tp = [ray(g.bv, np.array([.135, 1.7, .01]), (0, -1, 0))[0]]; g.strap(np.array(fr + sd + bk + tp), .045, 'web', t=.003, closed=True, seg=54); al = nz(np.array([-.27, -.40, 0])); 
    for i, f in enumerate(np.linspace(.12, .88, 7)):
        c, n = g.at(*A2(f)); n = nz(n * [.6, .5, 1]); a = nz(np.cross(n, al)); a = a if a[1] > 0 else -a; q = c + n * .014; m = ('green', 'orange', 'green', 'dead', 'green', 'orange', 'green')[i]; g.lathe(q, a, [(0, .068), (.006, .067), (.0078, .062), (.0078, -.052)], m, 12); g.lathe(q, a, [(.0088, -.048), (.0092, -.052), (.0092, -.068), (.006, -.071), (0, -.071)], 'cap', 12); g.ring if 0 else g.strap(np.array([c + al * .014 + n * .003, q + al * .007 + n * .0085, q - al * .007 + n * .0085, c - al * .014 + n * .003]), .03, 'web', t=.002, normals=n, project=False, seg=7)
    c, n = g.at(*A2(.97)); g.buckle(c + n * .003, n, al, .04, 'metal'); adone(g)
def scarf():
    g = over('scarf'); g.mats = {'knit': dict(col=0x7d3a2a, rough=1, scan='knitted_fleece', m=.08, bump=.8, dirt=.45, fn=stripes, hs=.9, folds=.5)}; m, k = 40, 18; R_ = []
    for lay, (y0, rr, th, ph) in enumerate(((1.505, .102, .030, 0), (1.478, .124, .028, 1.3))):
        R_ = []
        for f in np.arange(m) / m * 2 * np.pi: o = np.array([np.sin(f), 0, np.cos(f)]); c = np.array([0, y0 + .010 * np.sin(2 * f + ph) - .030 * max(0, np.cos(f)) ** 2 + .010 * max(0, -np.cos(f)), .012]) + o * [rr, 1, rr * 1.02]; t = np.arange(k) * 2 * np.pi / k; R_.append(c + o * (np.cos(t) * th * .72 * (1 + .14 * np.sin(5 * f + 2 * t + ph)))[:, None] + np.array([0, 1, 0]) * (np.sin(t) * th * 1.05 * (1 + .12 * np.sin(4 * f - t)))[:, None])
        w = np.zeros(mh.NSKIN); w[JI['neck']] = .4; w[JI['chest']] = .6; g.loft(R_ + [R_[0]], 'knit', W=np.repeat(w[None], (m + 1) * k, 0))
    for x0, L_, s in ((.055, .34, 1), (.10, .24, 2)):
        pts = []; 
        for f in np.linspace(0, 1, 14): c, n = g.at(x0 + .012 * np.sin(f * 5 + s), 1.46 - L_ * f); pts.append(c + n * (.030 - .014 * f))
        pts = np.array(pts); n = nz(np.array([.1, .1, 1])); rt = np.array([1, 0, -.1]); RR = [p + rt * .062 * np.cos(t)[:, None] * np.array([1.0]) * .9 + n * (np.sin(t) * .010 * (1 + .3 * np.sin(3 * t + i)))[:, None] for i, p in enumerate(pts) for t in [np.arange(14) * 2 * np.pi / 14]]; g.loft(RR, 'knit', cap=True)
        for i in range(11): a = pts[-1] + rt * (-.052 + .0104 * i); g.tube(np.array([a, a + [.002, -.02, .002], a + [.003 * np.sin(i * 2.1), -.045, .0]]), .0026, 'knit', 4, 4)
    adone(g, stitch=False)
def stripes(s, c, r, h, mt, M): x = np.indices((s.S, s.S)) / s.ppm; u = x[1] / .0075; v = x[0] / .006 + np.abs((u % 1) - .5) * 1.4; k = np.abs(np.sin(u * np.pi)) ** .6; q = .5 + .5 * np.cos(v * 2 * np.pi); b = (np.sin(s.pos[..., 1] * 2 * np.pi / .075) > .35)[..., None] * (s.pos[..., 1:2] < 1.42); c = np.where(b, tex.hx(0xb39a6a), c); return c * (.6 + .32 * k + .16 * q)[..., None], r, h + k * 6 + q * 3, mt
def tool_belt():
    g = over('tool_belt'); g.mats = {'lea': LEA, 'pouch': {**LEA, 'col': 0x7d5733}, 'metal': MET, 'steel': STE, 'wood': dict(col=0x8a6236, scan='rough_linen', m=.05, rough=.7, dirt=.6), 'tape': dict(col=0x1e1f20, rough=.5), 'red': dict(col=0x8c2a1c, rough=.45, wear=0xc89a8a, dirt=.5)}; torso_band(g, .985, 'lea', .055, t=.005, lift=.002)
    c, n = g.at(0, .985); g.lathe(c + n * .010, n, [(.022, .003), (.030, .003), (.031, -.003), (.022, -.003), (.022, .003)], 'metal', 4 * 5, scale=(1.1, .9)); g.box(c + n * .011 + [.012, 0, 0], ((1, 0, 0), (0, 1, 0), n), (.036, .005, .004), 'metal', .001)
    def pouch(ax, w, h, d, dy=-.075, flp=True): 
        s = g.at(0, .985, ax[3] if len(ax) > 3 else 0, axis=ax[:3]); c, n = s[0], nz(s[1] * [1, .1, 1]); up = np.array([0, 1, 0]); rt = np.cross(up, n); q = c + n * (d * .5 + .004) + [0, dy, 0]; R_ = []
        for y, k in ((-.5, .7), (-.46, .92), (-.3, 1.0), (.1, 1.02), (.42, 1.0), (.5, .96)): t = np.arange(20) * 2 * np.pi / 20; e = lambda v: np.sign(v) * np.abs(v) ** .45; R_.append(q + rt * (e(np.cos(t)) * w * .5 * k)[:, None] + n * (e(np.sin(t)) * d * .5 * k)[:, None] + up * h * y)
        g.loft(R_, 'pouch', hard=True, cap=True); g.box(q + n * d * .5 + up * h * .28, (rt, up, n), (w * 1.02, h * .42, .005), 'lea', .002); g.box(q + up * h * .5, (rt, n, -up), (w * 1.03, d * 1.05, .006), 'lea', .002); g.lathe(q + n * (d * .5 + .003) + up * h * .14, n, [(0, .002), (.005, .0015), (.006, -.001)], 'metal', 10); return q, n, rt
    pouch((-1, 0, -.12), .11, .13, .05); pouch((1, 0, -.12), .10, .12, .045); pouch((-.55, 0, -1, 0), .09, .10, .04, -.06)
    s = g.at(0, .985, 0, axis=(1, 0, .75)); c, n = s; n = nz(n * [1, 0, 1]); rt = np.cross([0, 1, 0], n); g.lathe(c + n * .018 - [0, .03, 0], (0, 1, 0), [(.021, .003), (.024, .003), (.0245, -.003), (.021, -.003), (.021, .003)], 'metal', 18); h = c + n * .020 - [0, .02, 0]; g.lathe(h, (.03, 1, .0), [(0, .03), (.012, .03), (.0135, .02), (.0125, -.08), (.0155, -.17), (.0165, -.25), (.013, -.262), (0, -.263)], 'wood', 14); hd = h + [0, .038, 0]; g.lathe(hd, n * .2 + rt, [(0, .062), (.0145, .062), (.0155, .058), (.0145, .048), (.010, .040), (.011, .012), (.012, -.012), (.007, -.02)], 'steel', 16); g.box(hd - nz(n * .2 + rt) * .040, (np.cross([0, 1, 0], nz(n * .2 + rt)), (0, 1, 0), nz(n * .2 + rt)), (.020, .010, .062), 'steel', .003)
    c, n = g.at(.10, .93); 
    for k in range(3): x = c + n * .012 + [.016 * k, 0, 0]; g.lathe(x, (0, 1, 0), [(0, .075), (.007, .073), (.0085, .06), (.0075, .03), (.0055, .02), (.003, .018), (.003, -.05)], ('red', 'wood', 'tape')[k], 12)
    g.patch(c + [.016, -.015, 0], n, .07, .07, 'pouch', t=.020, bulge=.002, r=.008); adone(g)

# ------------------------------------------------------------------------------------------------ rigs and packs
def shoulder_straps(g, web, w=.05, pad=None, y1=1.10, x=.115, xb=.09, buck=None, back=True, yb=1.40, lift=.004):
    for sg in (1, -1):
        tp = ray(g.bv, np.array([sg * x, 1.7, .01]), (0, -1, 0))[0]; q = [g.at(sg * xb, yb, -1)[0], g.at(sg * (x + xb) / 2, 1.43, -1)[0], tp, g.at(sg * (x + .005), 1.42)[0], g.at(sg * (x + .015), 1.32)[0], g.at(sg * (x + .025), 1.22)[0]]; g.strap(resample(np.array(q), 20), w, pad or web, t=.010 if pad else .003, lift=lift); lo = [g.at(sg * (x + .025), 1.24)[0], g.at(sg * (x + .035), y1 + .05)[0], g.at(0, y1, 0., axis=(-sg, 0, .1))[0], g.at(sg * .12, y1, -1)[0]]; g.strap(resample(np.array(lo), 16), .025, web, t=.0025, lift=lift + .002)
        if buck: c, n = g.at(sg * (x + .025), 1.225); g.buckle(c + n * (lift + .006), n, (0, 1, 0), .028, buck)
def rig_basic():
    g = over('rig_basic'); g.mats = {'canvas': dict(col=0x6f6545, scan='rough_linen', m=.2, rough=.95, bump=1, stitch=0x9a8f66, wear=0x9c9270, wearing=.5, dirt=.7), 'web': {**WEBB, 'col': 0x565036}, 'metal': MET, 'plast': PLA, 'wood': dict(col=0x5c5c50, rough=.5, metal=.6, wear=0x99968a)}
    c, n = g.at(0, 1.13); g.patch(c, n, .30, .17, 'canvas', t=.006, r=.02, nu=8, nv=4, follow=1); shoulder_straps(g, 'web', .036, y1=1.10, buck='plast'); g.strap(np.array([g.at(sg * .155, 1.07)[0] for sg in (1,)] + [g.at(0, 1.07, 0, axis=(-1, 0, 0))[0]] + [g.at(x, 1.07, -1)[0] for x in (.12, 0, -.12)] + [g.at(0, 1.07, 0, axis=(1, 0, 0))[0], g.at(-.155, 1.07)[0]]), .03, 'web', seg=24)
    for x in (-.112, -.038, .038, .112): c, n = g.at(x, 1.12); n = nz(n * [.7, 0, 1]); g.pocket(c + n * .006, n, .068, .135, 'canvas', bulge=.022, snap=None, nu=4, nv=4, follow=.3); g.strap(np.array([c + n * .036 + [0, .06, 0], c + n * .040 + [0, .03, 0], c + n * .036 + [0, -.005, 0]]), .014, 'web', normals=n, project=False, seg=5); g.stud(c + n * .03, n, 'metal', .006, lift=.032) if 0 else None
    c, n = g.at(.115, 1.30); g.pocket(c, n, .075, .08, 'canvas', bulge=.012); adone(g, 'rig')
def rig_meg():
    g = over('rig_meg'); g.mats = {'cord': dict(col=0x363a2c, scan='scuba_suede', m=.12, rough=.88, stitch=0x5d614c, wear=0x6d705f, wearing=.5, dirt=.55), 'web': dict(col=0x2a2d22, scan='hessian_230', m=.06, rough=.9, stitch=0x50543f, inset=.004, double=False), 'plast': PLA, 'mark': dict(col=0x9fa38c, rough=.7, wear=0x363a2c, wearing=1), 'cable': RUBB, 'led': dict(col=0x40ff70, glow=0x35ff66, dirt=0)}
    c, n = g.at(0, 1.245); g.patch(c, n, .29, .31, 'cord', t=.020, bulge=.004, r=.04, nu=7, nv=7, follow=.55); c, n = g.at(0, 1.26, -1); g.patch(c, n, .29, .33, 'cord', t=.018, bulge=.003, r=.04, nu=7, nv=7, follow=.55); shoulder_straps(g, 'web', .055, 'cord', y1=1.12, x=.105, xb=.09)
    for y in (1.10, 1.17): torso_band(g, y, 'cord', .055, t=.006, lift=.002)
    for y in (1.33, 1.295): c, n = g.at(0, y); g.strap(np.array([c + [x, 0, .024 - .35 * x * x] for x in np.linspace(-.125, .125, 9)]), .022, 'web', normals=(0, 0, 1), project=False, seg=9)
    for x in (-.088, .0, .088): c, n = g.at(x, 1.15); c = c + [0, 0, .021]; g.pocket(c, (x * 1.2, 0, 1), .080, .13, 'cord', bulge=.024, nu=4, nv=4, follow=.2)
    c, n = g.at(.095, 1.35); q = c + [0, 0, .035]; g.box(q, ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.052, .10, .028), 'plast', .006); g.lathe(q + [.015, .05, 0], (0, 1, 0), [(0, .10), (.004, .099), (.005, .012), (.007, .008), (.007, 0)], 'plast', 10); g.lathe(q + [-.012, .05, 0], (0, 1, 0), [(0, .010), (.006, .010), (.007, 0)], 'plast', 12); g.lathe(q + [-.015, .036, .0135], (0, 0, 1), [(0, .002), (.003, .0015), (.0035, -.002)], 'led', 8); c, n = g.at(-.085, 1.355); g.box(c + [0, 0, .025], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.075, .026, .004), 'mark', .001); adone(g, 'rig')
def sack(g, c, size, mat, rings, m=26, p=.5, rigid=None, sag=.0):
    """soft box: rings = [(height 0..1, width k, depth k)]"""
    w, h, d = size; t = np.arange(m) * 2 * np.pi / m; e = lambda v: np.sign(v) * np.abs(v) ** p; R_ = [np.array(c) + np.stack([e(np.cos(t)) * w * .5 * a * (1 + .02 * np.sin(5 * t + y * 9)), np.full(m, (y - .5) * h) - sag * (e(np.sin(t)) < 0) * np.sin(np.pi * y) * .3, e(np.sin(t)) * d * .5 * b * (1 + .03 * np.sin(4 * t + y * 7))], 1) for y, a, b in rings]; q = R_[0]; R_ = [(q - q.mean(0)) * .3 + q.mean(0)] + R_; g.loft(R_, mat, rigid=rigid, cap=True); return R_
BK = np.zeros(mh.NSKIN); BK[JI['chest']] = .9; BK[JI['spine']] = .1
def packpatch(g, bv, c, n, w, h, mat, **k): o = g.bv; g.bv = bv; k0 = len(g.parts); (g.pocket if k.pop('flap', False) else g.patch)(c, n, w, h, mat, **k); g.bv = o; [setattr(p, 'rigid', BK) for p in g.parts[k0:]]
def packbase(g, mat, size, y, z0, rings, **k): 
    c = np.array([0, y, z0 - size[2] / 2]); R_ = sack(g, c, size, mat, rings, rigid=BK, **k); m = len(R_[0]); V = np.concatenate(R_); F = [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i) for r in range(len(R_) - 1) for i in range(m)]; return c, bvh(V, F)
def backpack_school():
    g = over('backpack_school'); g.mats = {'nyl': dict(col=0x2f3f5c, scan='stretch_poplin', m=.1, rough=.75, bump=1, folds=1.1, stitch=0x5b6c8c, wear=0x7f8ba0, wearing=.5, dirt=.6), 'trim': dict(col=0x5a4a38, scan='fabric_leather_01', m=.15, rough=.7, stitch=0x8f7a5c, wear=0x9a8668, dirt=.5), 'web': WEBB, 'zip': dict(col=0x1a1b1c, rough=.6), 'metal': MET, 'patch': dict(col=0xb09a3a, rough=.8, dirt=.5)}
    z0 = g.at(0, 1.25, -1)[0][2] - .002; R_ = [(0, .86, .8), (.03, .97, .95), (.12, 1.02, 1.06), (.4, 1.0, 1.05), (.7, .97, .95), (.86, .88, .8), (.95, .70, .60), (1, .42, .36)]; c, bv = packbase(g, 'nyl', (.29, .42, .16), 1.235, z0, R_, sag=.03); shoulder_straps(g, 'web', .055, 'nyl', y1=1.08, buck='zip'); b = c - [0, 0, .2]
    packpatch(g, bv, c + [0, -.095, -.09], (0, 0, -1), .22, .17, 'nyl', bulge=.030, t=.006, r=.03, nu=6, nv=5, flap=False); packpatch(g, bv, c + [0, -.185, -.085], (0, 0, -1), .27, .05, 'trim', t=.004, nu=6, nv=2); packpatch(g, bv, c + [0, .075, -.09], (0, 0, -1), .055, .04, 'trim', t=.005, r=.01, nu=3, nv=3); packpatch(g, bv, c + [.07, -.09, -.12], (0, 0, -1), .04, .04, 'patch', t=.034, r=.018, nu=3, nv=3)
    zp = np.array([np.array([x, 1.235 + .075 + np.sqrt(max(0, 1 - (x / .15) ** 2)) * .10, 0]) for x in np.linspace(-.143, .143, 26)]); q = []
    for p in zp: h = ray(bv, [p[0], p[1], c[2] - .3], (0, 0, 1), 1); q.append(h[0] if h else [p[0], p[1], c[2]])
    g.strap(np.array(q), .012, 'zip', normals=(0, .1, -1), project=False, rigid=BK, t=.002); g.tube(np.array([[-.03, 1.44, z0 - .05], [-.03, 1.475, z0 - .05], [.03, 1.475, z0 - .05], [.03, 1.44, z0 - .05]]), .006, 'web', 8, 14, rigid=BK); adone(g, 'backpack')
def backpack_hiker():
    g = over('backpack_hiker'); g.mats = {'canvas': dict(col=0x5c5a3a, scan='rough_linen', m=.25, rough=.92, folds=.9, stitch=0x8a865c, wear=0x8f8b68, wearing=.5, dirt=.65), 'lea': LEA, 'web': WEBB, 'metal': MET, 'mat': dict(col=0x4b5a63, scan='knitted_fleece', m=.08, rough=1, dirt=.5, fn=roll), 'frame': dict(col=0x8a8c88, rough=.4, metal=.9, wear=0xc0c0ba, dirt=.5), 'rope': dict(col=0xb8a06a, scan='hessian_230', m=.02, rough=.95), 'cup': dict(col=0x4d6a5a, rough=.4, metal=.2, wear=0x23221f, dirt=.5)}
    z0 = g.at(0, 1.25, -1)[0][2] - .02; R_ = [(0, .85, .8), (.03, .98, .97), (.1, 1.03, 1.05), (.35, 1.0, 1.04), (.7, .98, 1.0), (.92, .92, .95), (1, .86, .88)]; c, bv = packbase(g, 'canvas', (.33, .52, .20), 1.24, z0, R_, sag=.03); sack(g, c + [0, .275, -.004], (.355, .085, .235), 'canvas', [(0, .96, .96), (.15, 1.01, 1.0), (.55, 1.0, 1.0), (.85, .88, .86), (1, .62, .60)], rigid=BK); shoulder_straps(g, 'web', .06, 'lea', y1=1.05, buck='metal'); torso_band(g, 1.0, 'web', .035, t=.004)
    packpatch(g, bv, c + [0, -.09, -.12], (0, 0, -1), .23, .22, 'canvas', bulge=.040, t=.006, flap=True, nu=5, nv=5)
    for sg in (1, -1):
        packpatch(g, bv, c + [sg * .17, -.10, 0], (sg, 0, 0), .13, .22, 'canvas', bulge=.040, t=.006, flap=True, nu=4, nv=4); st = np.array([c + [sg * .085, y, -.105 - dz] for y, dz in ((.28, .018), (.20, .022), (.10, .012), (.02, .048), (-.02, .05))]); g.strap(st, .02, 'lea', normals=(0, 0, -1), project=False, rigid=BK, t=.003, lift=.006); g.buckle(st[2] - [0, 0, .006], (0, 0, -1), (0, 1, 0), .022, 'metal', rigid=BK); g.tube(np.array([[sg * .15, .96, z0 + .012], [sg * .15, 1.25, z0 + .012], [sg * .15, 1.50, z0 + .008]]), .008, 'frame', 8, 10, rigid=BK)
    r = c + [0, .385, -.01]; g.lathe(r, (1, 0, 0), [(0, .235), (.03, .235), (.062, .232), (.066, .224), (.066, -.224), (.062, -.232), (.03, -.235), (0, -.235)], 'mat', 26, BK)
    for x in (-.11, .11): t = np.arange(18) * 2 * np.pi / 18; g.strap(r + np.stack([0 * t + x, np.cos(t) * .067, np.sin(t) * .067], 1), .022, 'lea', closed=True, normals=np.stack([0 * t, np.cos(t), np.sin(t)], 1), project=False, seg=18, rigid=BK)
    q = c + [.215, .10, -.05]; g.lathe(q, (0, 1, 0), [(.036, .035), (.038, .035), (.0385, .033), (.036, -.035), (.030, -.040), (0, -.040)], 'cup', 20, BK); g.tube(np.array([q + [.037, .02, 0], q + [.058, .015, 0], q + [.056, -.018, 0], q + [.035, -.022, 0]]), .003, 'cup', 6, 10, rigid=BK); t = np.linspace(0, 2 * np.pi, 20, endpoint=False)
    for k in range(4): g.tube(c + [-.225 - .008 * (k % 2), .05, -.03] + np.stack([0 * t, np.cos(t) * (.095 + .005 * k), np.sin(t) * (.055 + .004 * k)], 1), .0055, 'rope', 6, 24, closed=True, rigid=BK)
    adone(g, 'backpack')
def roll(s, c, r, h, mt, M): d = np.hypot(s.pos[..., 1] - 1.625, s.pos[..., 2] - np.mean(s.pos[..., 2][M])); e = np.abs(s.no[..., 0]) > .7; k = np.clip(np.cos(d * 2 * np.pi / .011) * 2, 0, 1) * e; return c * (1 - .5 * k[..., None]), r, h - k * 4, mt
def backpack_meg():
    g = over('backpack_meg'); g.mats = {'cord': dict(col=0x363a2c, scan='scuba_suede', m=.12, rough=.86, stitch=0x5d614c, wear=0x6d705f, wearing=.5, dirt=.55, folds=.5), 'shell': dict(col=0x23262a, rough=.55, wear=0x74746c, wearing=.9, dirt=.5, dust=.4), 'web': dict(col=0x2a2d22, scan='hessian_230', m=.06, rough=.9, stitch=0x50543f, inset=.004, double=False), 'plast': PLA, 'mark': dict(col=0x9fa38c, rough=.7, wear=0x363a2c, wearing=1), 'ref': REF, 'cable': RUBB, 'led': dict(col=0x40ff70, glow=0x35ff66, dirt=0)}
    z0 = g.at(0, 1.25, -1)[0][2] - .004; R_ = [(0, .9, .82), (.03, .99, .97), (.1, 1.0, 1.0), (.5, 1.0, 1.0), (.85, .98, .95), (.96, .94, .86), (1, .84, .74)]; c, bv = packbase(g, 'cord', (.31, .47, .17), 1.25, z0, R_, p=.36); shoulder_straps(g, 'web', .06, 'cord', y1=1.06, buck='plast'); torso_band(g, 1.03, 'cord', .05, t=.007)
    g.box(c + [0, .045, -.092], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.235, .30, .035), 'shell', .012, BK)
    for x in (-.075, 0, .075): g.box(c + [x, .045, -.112], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.028, .26, .010), 'shell', .004, BK)
    packpatch(g, bv, c + [0, -.165, -.09], (0, 0, -1), .25, .11, 'cord', bulge=.030, t=.006, nu=5, nv=4, flap=True); g.box(c + [0, .165, -.112], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.10, .028, .006), 'mark', .001, BK); g.strap(np.array([c + [x, -.105, -.095] for x in np.linspace(-.13, .13, 6)]), .022, 'ref', normals=(0, 0, -1), project=False, rigid=BK, lift=.004)
    for sg in (1, -1):
        packpatch(g, bv, c + [sg * .16, -.09, 0], (sg, 0, 0), .11, .20, 'cord', bulge=.030, t=.006, flap=True, nu=4, nv=4)
        for y in (.05, .13): g.strap(np.array([c + [sg * .11, y, -.095], c + [sg * .150, y, -.082], c + [sg * .160, y, -.04], c + [sg * .160, y, .04], c + [sg * .150, y, .075]]), .022, 'web', normals=nz(np.array([[sg * .3, 0, -1], [sg, 0, -1], [sg, 0, -.2], [sg, 0, .2], [sg, 0, .5]])), project=False, rigid=BK, lift=.003)
    a = c + [-.13, .235, .02]; g.lathe(a, (0, 1, 0), [(0, .26), (.0035, .259), (.0045, .05), (.008, .045), (.009, 0), (.009, -.02)], 'cable', 10, BK); q = c + [.12, .19, -.085]; g.lathe(q, (0, 0, -1), [(0, .006), (.004, .005), (.005, 0)], 'led', 10, BK); g.tube(np.array([c + [.10, .235, .05], c + [.09, .26, .09], [.115, 1.50, -.02], [.125, 1.47, .08], [.13, 1.36, .19], [.12, 1.27, .205]]), .006, 'cable', 8, 26); adone(g, 'backpack')
if __name__ == '__main__':
    import time
    for k in sys.argv[1:]: t = time.time(); globals()[k](); print(k, round(time.time() - t), 's')
