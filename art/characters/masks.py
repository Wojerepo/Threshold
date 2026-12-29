"""The eight respirators. Everything is built around the wearer's own face: seals follow the skin, straps run over the skull."""
import sys
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.interpolate import CubicSpline
from scipy.spatial import ConvexHull
from garment import *
C = np.array([0, 1.645, .02])
def direc(az, el): a, e = np.broadcast_arrays(np.radians(az), np.radians(el)); return np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1)
class Head:
    def __init__(h):
        n = len(A); h.bv = bvh(np.concatenate([A, B]), np.concatenate([BF, BF + n])); pts = np.concatenate([A[np.unique(BF)], B[np.unique(BF)], hair_pts()]); pts = pts[pts[:, 1] > 1.56]; hu = ConvexHull(pts); c = pts.mean(0)
        h.hv = bvh(pts, np.array([s if np.cross(pts[s[1]] - pts[s[0]], pts[s[2]] - pts[s[0]]) @ (pts[s].mean(0) - c) > 0 else s[::-1] for s in hu.simplices])); az, el = np.arange(-180, 181, 3), np.arange(-75, 91, 3); G = np.full((len(el), len(az)), .1)
        for i, e in enumerate(el):
            for j, a in enumerate(az): d = direc(a, e); q = ray(h.bv, C + d * .34, -d, .33); G[i, j] = np.linalg.norm(q[0] - C) if q else .1
        h.raw = G; h.sm = gaussian_filter(G, (3.2, 4.0), mode=('nearest', 'wrap')); h.sm = np.maximum(h.sm, gaussian_filter(np.maximum(G, h.sm), 2.2))
    def r(h, az, el, blur=0): az = (np.asarray(az, float) + 180) % 360 - 180; at = [(np.asarray(el, float) + 75) / 3, (az + 180) / 3]; sh = np.broadcast_shapes(np.shape(az), np.shape(el)); at = [np.broadcast_to(q, sh).reshape(-1) for q in at]; f = lambda g: map_coordinates(g, at, order=1, mode='nearest').reshape(sh); return f(h.raw) * (1 - blur) + np.maximum(f(h.sm), f(h.raw)) * blur
    def p(h, az, el, lift=0, blur=0): return C + direc(az, el) * (h.r(az, el, blur) + lift)[..., None]
    def strap(h, keys, n=26, lift=.0025):
        k = np.array(keys, float); t = np.linspace(0, len(k) - 1, n); q = np.stack([np.interp(t, np.arange(len(k)), k[:, i]) for i in (0, 1)], 1) if len(k) < 3 else CubicSpline(np.arange(len(k)), k)(t); d = direc(q[:, 0], q[:, 1]); P_ = []
        for v in d: g = ray(h.hv, C + v * .4, -v, .39); P_.append(g[0] if g else C + v * .1)
        P_ = np.array(P_)
        for _ in range(2): P_ = smooth_line(P_, False)
        return P_ + d * lift, d
HD = None
def head():
    global HD
    HD = HD or Head(); return HD
def loop(half, n=52):
    """closed (az, el) outline from right-half keys listed top to bottom (first and last on the centre line)"""
    k = np.array(half, float); full = np.concatenate([k, (k[1:-1] * [-1, 1])[::-1], k[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(full, axis=0), axis=1))]; return CubicSpline(s, full, bc_type='periodic')(np.linspace(0, s[-1], n + 1)[:-1])
def facepiece(g, L, mat, lift, centre=(0, -8), rings=(1, .95, .86, .74, .6, .45, .3, .16, .06), edge=.007, blur=.9, hole=None):
    """moulded rubber: rolled flange on the skin, then a body that bulges by lift(az, el)"""
    h = head(); c = np.array(centre, float); q0 = c + (L - c) * 1.02; R_ = [h.p(q0[:, 0], q0[:, 1], -.002), h.p(*(c + (L - c) * 1.03).T, edge * .55), h.p(L[:, 0], L[:, 1], edge)]
    for f in rings[1:]:
        if hole and f < hole: break
        q = c + (L - c) * f; w = np.clip((1 - f) / .2, 0, 1); R_.append(h.p(q[:, 0], q[:, 1], edge * (1 - w) + lift(q[:, 0], q[:, 1]) * w, blur * w))
    return g.loft(R_, mat, rigid='head', cap=True), R_
gb = lambda x, y, sx, sy: np.exp(-((x / sx) ** 2 + (y / sy) ** 2))
RUB = dict(col=0x232424, rough=.72, wear=0x5a5852, wearing=.30, dirt=.5, dust=.45, dirtcol=0x4a4234, scan='fabric_leather_01', m=.12, bump=.35, vary=.25)
WEB = dict(col=0x34332c, scan='hessian_230', m=.12, rough=.92, wear=0x6d6a5c, dirt=.5)
PLA = dict(col=0x3a3b39, rough=.55, wear=0x77756c, wearing=.5, dirt=.45, dust=.35)
STE = dict(col=0x9a958a, rough=.38, metal=1, wear=0xc9c4b8, wear_metal=1, dirt=.55)
GLS = dict(col=0x9fb0a8, glass=.24, rough=.07)
def vents(c, ax, r, n=24, r0=.25, r1=.86, up=(0, 1, 0), dots=False):
    ax = nz(np.array(ax, float)); a = nz(np.array(up, float) - ax * (np.array(up, float) @ ax)); b = np.cross(ax, a)
    def fn(s, col, ro, h, mt, M):
        d = s.pos - np.array(c, np.float32); x, y = d @ b, d @ a; q = np.hypot(x, y) / r; face = np.abs(s.no @ ax) > .7
        if dots: k = ((np.hypot((x / r * 7.5 + 100) % 1 - .5, (y / r * 7.5 + 100) % 1 - .5) < .33) & (q < r1))
        else: th = np.arctan2(y, x); k = (np.cos(th * n) > .1) & (q > r0) & (q < r1) & (np.abs(q - (r0 + r1) / 2) > .03)
        k = cv2.GaussianBlur((k & face).astype(np.float32), (0, 0), .8); return col * (1 - .88 * k[..., None]), ro + .2 * k, h - 5 * k, mt
    return fn
def cart(g, c, ax, r, h, body, band=None, face='grille', seg=26, knurl=True, lip=.003, rigid='head'):
    """filter cartridge: threaded neck, ribbed can, coloured band, vented face"""
    c, ax = np.array(c, float), nz(np.array(ax, float)); g.lathe(c, ax, [(r * .6, -.012), (r * .62, .002), (r * .9, .003), (r, .006), (r + lip, .008), (r + lip, .014), (r, .016), (r, h * .30)], body, seg, rigid)
    g.lathe(c, ax, [(r, h * .30), (r + .0008, h * .32), (r + .0008, h * .72), (r, h * .74)], band or body, seg, rigid); g.lathe(c, ax, [(r, h * .74), (r + lip * .8, h * .78), (r + lip * .8, h * .92), (r - .001, h), (r * .93, h), (r * .91, h - .003)], body, seg, rigid)
    m = face + str(len(g.parts)); g.mats[m] = {**g.mats[face], 'fn': vents(c, ax, r)}; g.lathe(c, ax, [(0, h - .0025), (r * .5, h - .0025), (r * .915, h - .003)], m, seg, rigid)
def valve(g, c, ax, r, mat, inner, n=6):
    """exhalation valve cover"""
    c = np.array(c, float); ax = nz(np.array(ax, float)); g.lathe(c, ax, [(r * 1.12, -.012), (r * 1.12, .003), (r, .007), (r * .97, .013), (r * .8, .0155), (r * .77, .012)], mat, 24, 'head'); m = inner + 'v' + str(len(g.parts)); g.mats[m] = {**g.mats[inner], 'fn': vents(c, ax, r * .8, n, .22, .92)}; g.lathe(c, ax, [(0, .015), (r * .4, .0145), (r * .79, .012)], m, 24, 'head')
def harness(g, straps, mat='web', w=.016, buckles='steel', n=26):
    h = head()
    for k in straps:
        p, d = h.strap(k, n); g.strap(p, w, mat, t=.0022, normals=d, project=False, seg=n, rigid='head')
        if buckles:
            for i, j in ((2, 3), (-3, -4)): g.box(p[i] + d[i] * .003, (np.cross(nz(p[j] - p[i]), d[i]), nz(p[j] - p[i]), d[i]), (w * 1.35, .012, .004), buckles, .0012, 'head')
def crown(g, cen, r, mat='web'):
    """back-of-head pad where the straps meet"""
    p, d = head().strap([cen, (cen[0] + 1, cen[1])], 2); g.lathe(p[0], d[0], [(0, .006), (r * .8, .0055), (r, .003), (r * 1.02, -.002)], mat, 20, 'head', scale=(1, .8))
def done(g, hides=(), meta=None, size=1024, **k): g.finish(size, 'head', hides, meta=meta, skip_b=k.pop('skip_b', True), stitch=k.pop('stitch', True), ao=16, **k)
HALF = [(0, 8), (12, 4), (24, -6), (37, -17), (46, -31), (42, -46), (24, -56), (0, -59)]
FULL = [(0, 38), (25, 37), (50, 30), (66, 14), (69, -4), (62, -22), (55, -36), (38, -50), (0, -58)]

def mask_half():
    g = Garment('mask_half'); g.mats = {'rubber': {**RUB, 'col': 0x3b3f41}, 'shell': {**PLA, 'col': 0x232527}, 'can': {**PLA, 'col': 0x57584f, 'wearing': .7}, 'band': dict(col=0x8a2f5c, rough=.6, wear=0x9b958a, wearing=.8, dirt=.5), 'grille': {**PLA, 'col': 0x2a2b2a}, 'web': WEB, 'steel': STE}
    bul = lambda a, e: .010 + .026 * gb(a, e + 26, 26, 24) + .010 * gb(np.abs(a) - 30, e + 30, 14, 14); facepiece(g, loop(HALF), 'rubber', bul, (0, -26)); h = head()
    f = h.p(np.array(0.), np.array(-26.), .034, .9); valve(g, f, (0, -.32, 1), .021, 'shell', 'grille'); g.strap(np.array([h.p(np.array(a), np.array(-14. - abs(a) * .28), .019 + .017 * np.exp(-(a / 24.) ** 2), .9) for a in np.linspace(-38, 38, 15)]), .016, 'shell', t=.004, normals=direc(np.linspace(-38, 38, 15), -14 - abs(np.linspace(-38, 38, 15)) * .28), project=False, seg=15, rigid='head')
    for s in (-1, 1):
        c = h.p(np.array(s * 33.), np.array(-30.), .022, .9); ax = (s * .82, -.30, .50); g.lathe(c, ax, [(.026, -.018), (.027, .001), (.024, .004)], 'shell', 24, 'head'); cart(g, c, ax, .037, .034, 'can', 'band')
    harness(g, [[(-46, -26), (-80, -26), (-125, -28), (-180, -28), (-235, -28), (-280, -26), (-314, -26)], [(-40, -14), (-75, 8), (-115, 26), (-180, 36), (-245, 26), (-285, 8), (-320, -14)], ], w=.017); harness(g, [[(-100, 21), (-50, 72), (50, 72), (100, 21)]], w=.015, buckles=None, n=20)
    done(g)
def visor(g, L, rad, mat='visor', frame='shell', centre=(0, -2), fr=.007, rings=(1, .8, .6, .4, .2, .05), cc=C, frame_t=.006, bolts=0):
    """curved lens on an ellipsoid (rad) with a moulded frame; returns the frame loop"""
    rad = np.array(rad, float); c = np.array(centre, float); E = lambda q, k=1.0: cc + direc(q[:, 0], q[:, 1]) * rad * k; R_ = [E(c + (L - c) * f) for f in rings]; g.loft(R_, mat, rigid='head', cap=True); lp = E(L); d = direc(L[:, 0], L[:, 1]); g.tube(lp + d * .0005, fr, frame, 8, len(L), closed=True, rigid='head', smooth=False)
    if bolts:
        for i in range(0, len(L), max(1, len(L) // bolts)): g.lathe(lp[i] + d[i] * fr * .7, d[i], [(0, .003), (.003, .0025), (.0036, 0)], 'steel', 8, 'head')
    return lp
def skirt(g, FL, lp, mat, out=.010, n=5, ribs=0):
    """rubber between the seal on the face and a frame loop"""
    h = head(); S = h.p(FL[:, 0], FL[:, 1], .006); R_ = [h.p(FL[:, 0] * 1.03, FL[:, 1] * 1.03, -.002), h.p(FL[:, 0] * 1.04, FL[:, 1] * 1.04, .004), S]; d = direc(FL[:, 0], FL[:, 1])
    for t in np.linspace(0, 1, n + 1)[1:]: R_.append(S * (1 - t) + lp * t + d * out * np.sin(np.pi * t) * (1 + .5 * ribs * np.cos(t * np.pi * 6)))
    g.loft(R_, mat, rigid='head')
def mask_fullface():
    g = Garment('mask_fullface'); g.mats = {'rubber': {**RUB, 'col': 0x1d1f20}, 'shell': {**PLA, 'col': 0x2c2e2f}, 'can': {**PLA, 'col': 0x9a8f78, 'wearing': .5, 'wear': 0x6c6656}, 'band': dict(col=0x5d6b2e, rough=.6, dirt=.5, wear=0x9a9880), 'grille': {**PLA, 'col': 0x50493c}, 'web': {**RUB, 'col': 0x2a2a28}, 'steel': STE, 'visor': GLS, 'cup': {**RUB, 'col': 0x4b4f50}}
    V_ = loop([(0, 36), (28, 34), (56, 26), (72, 8), (68, -12), (48, -26), (26, -32), (0, -33)]); lp = visor(g, V_, (.108, .118, .186), fr=.0065); F_ = loop(FULL); skirt(g, F_, lp, 'rubber', .008); h = head()
    facepiece(g, loop([(0, 4), (12, 0), (22, -10), (30, -24), (24, -40), (0, -46)], 32), 'cup', lambda a, e: .008 + .010 * gb(a, e + 20, 20, 20), (0, -22), rings=(1, .8, .5, .2))      # inner nose cup
    m = C + np.array([0, -.082, .168]); g.lathe(m + [0, 0, -.03], (0, -.35, 1), [(.040, -.02), (.041, .012), (.034, .022), (.026, .026)], 'shell', 28, 'head', scale=(1.35, .85)); valve(g, m + [0, -.008, -.003], (0, -.35, 1), .020, 'shell', 'grille', 8)
    for s in (-1, 1): c = C + np.array([s * .058, -.088, .122]); cart(g, c, (s * .72, -.22, .66), .046, .030, 'can', 'band'); g.lathe(c, (s * .72, -.22, .66), [(.030, -.03), (.032, 0)], 'shell', 24, 'head')
    B_ = (180, 14); crown(g, B_, .034, 'web'); harness(g, [[(-72, 24), (-110, 28), (-150, 20), (-180, 14)], [(72, 24), (110, 28), (150, 20), (180, 14)], [(-64, -26), (-100, -22), (-145, -6), (-180, 10)], [(64, -26), (100, -22), (145, -6), (180, 10)], [(0, 44), (0, 80), (0, 115), (0, 160)]], w=.019)
    done(g)
def mask_dust():
    g = Garment('mask_dust'); g.mats = {'felt': dict(col=0xcfc9b6, scan='cotton_jersey', m=.1, rough=.95, dirt=.75, dirtcol=0x5a4c36, mottle=.35, folds=.25, fn=dimple), 'edge': dict(col=0xc2bba6, rough=.95, dirt=.8, dirtcol=0x5a4c36, scan='cotton_jersey', m=.1), 'elastic': dict(col=0xb8974a, rough=.85, scan='hessian_230', m=.08, dirt=.6), 'steel': {**STE, 'dirt': .3}, 'plast': dict(col=0xd8d6cc, rough=.5, dirt=.6), 'grille': dict(col=0xb9b6ab, rough=.6, dirt=.6)}
    L = loop([(0, 9), (13, 3), (27, -8), (40, -22), (41, -38), (26, -50), (0, -55)]); rib = lambda a, e: .012 + .026 * gb(a, e + 24, 34, 28) + .0022 * np.sin((e + a * a * .010) * .42); facepiece(g, L, 'felt', rib, (0, -24), rings=(1, .95, .88, .8, .72, .64, .55, .46, .37, .28, .2, .12, .05), edge=.003, blur=1); h = head(); S = h.p(*(np.array([0, -24]) + (L - [0, -24]) * 1.015).T, .003); g.tube(S, .0024, 'edge', 6, 52, closed=True, rigid='head')
    a = np.linspace(-19, 19, 11); e = 5.5 - (a / 19) ** 2 * 7; g.strap(h.p(a, e, .0105, .55), .007, 'steel', t=.0012, normals=direc(a, e), project=False, seg=11, rigid='head'); valve(g, h.p(np.array(0.), np.array(-29.), .034, 1), (0, -.35, 1), .016, 'plast', 'grille', 4)
    harness(g, [[(-41, -24), (-80, 10), (-120, 32), (-180, 40), (-240, 32), (-280, 10), (-319, -24)], [(-41, -34), (-80, -30), (-130, -30), (-180, -30), (-230, -30), (-280, -30), (-319, -34)]], 'elastic', .0065, None, 34)
    for s in (-1, 1):
        for e in (-24, -34): q = h.p(np.array(s * 40.), np.array(float(e)), .006); g.box(q, ((0, 1, 0), direc(s * 130., 0.), direc(s * 40., e)), (.007, .003, .002), 'steel', .0008, 'head')
    done(g, stitch=False)
def dimple(s, c, r, h, mt, M): x = np.indices((s.S, s.S)) / s.ppm / .0045; k = np.maximum(0, np.cos(x[0] * np.pi * 2) * np.cos(x[1] * np.pi * 2)); return c * (1 - .10 * k[..., None]), r, h - k * 1.4, mt
def mask_improvised():
    g = Garment('mask_improvised'); g.mats = {'bottle': dict(col=0x9fb4a8, glass=.42, rough=.16), 'cloth': dict(col=0x8a7a5e, scan='rough_linen', m=.12, rough=.96, dirt=.8, stitch=0x5a4d38, folds=1), 'cloth2': dict(col=0x6b3a30, scan='denim_fabric', m=.15, rough=.95, dirt=.6, folds=1), 'tape': dict(col=0x8d9092, rough=.45, metal=.25, scan='hessian_230', m=.05, bump=.3, wear=0x4f4c45, wearing=.6, dirt=.5, folds=.5), 'cord': dict(col=0x7a6a48, scan='hessian_230', m=.04, rough=.95), 'cap': dict(col=0x2d5c8a, rough=.5, dirt=.4, wear=0x9ab0c0), 'foam': dict(col=0x4a4a44, scan='knitted_fleece', m=.05, rough=1, dirt=.6)}
    h = head(); L = loop([(0, 12), (15, 5), (32, -10), (46, -26), (46, -42), (28, -56), (0, -60)]); wob = lambda a, e: .009 + .010 * gb(a, e + 24, 34, 28) + .003 * np.sin(a * .21 + e * .13) + .002 * np.sin(e * .5); facepiece(g, L, 'cloth', wob, (0, -24), edge=.006, blur=.8); L2 = np.array([0, -24]) + (loop([(0, 2), (20, -4), (34, -18), (36, -36), (0, -48)], 40) - [0, -24]); facepiece(g, L2, 'cloth2', lambda a, e: .018 + .012 * gb(a, e + 24, 24, 20) + .002 * np.sin(a * .4), (0, -24), edge=.014, rings=(1, .92, .8, .6, .4, .2))
    c = h.p(np.array(0.), np.array(-22.), .008, 1); ax = nz(np.array([0, -.42, 1])); g.lathe(c, ax, [(.050, -.004), (.0505, .02), (.049, .035), (.0505, .046), (.046, .056), (.034, .072), (.020, .084), (.0155, .089), (.0155, .096)], 'bottle', 28, 'head')
    g.lathe(c, ax, [(.0485, .0), (.047, .03), (.040, .05), (0, .055)], 'foam', 20, 'head'); g.lathe(c, ax, [(.0535, -.002), (.0545, .004), (.0535, .014), (.055, .017), (.0535, .024), (.051, .0255)], 'tape', 28, 'head'); g.lathe(c, ax, [(.018, .083), (.0205, .087), (.0195, .090), (.0205, .095), (.018, .098)], 'cap', 16, 'head'); g.lathe(c, ax, [(.016, .095), (.021, .101), (.019, .110), (.009, .115), (0, .116)], 'cloth2', 14, 'head'); g.lathe(c, ax, [(.0175, .0972), (.0195, .099), (.0175, .1008)], 'cord', 12, 'head')
    for s in (-1, 1):
        a = s * np.array([20, 32, 46, 58.]); e = np.array([-20, -21, -22, -22.]); g.strap(h.p(a, e, .021 - .014 * (np.abs(a) - 20) / 38, .8), .036, 'tape', t=.0015, normals=direc(a, e), project=False, seg=8, rigid='head')
    p, d = h.strap([(-50, -22), (-90, -14), (-135, -12), (-180, -10), (-225, -12), (-270, -14), (-310, -22)], 34, .003); g.tube(p, .003, 'cord', 6, 40, rigid='head'); p, d = h.strap([(-48, -14), (-80, 18), (-130, 40), (-180, 44), (-230, 40), (-280, 18), (-312, -14)], 34, .003); g.tube(p, .003, 'cord', 6, 40, rigid='head')
    k = h.strap([(178, -10), (184, -10)], 2)[0]; g.tube(np.array([k[0], k[0] + [.012, .004, -.01], k[0] + [.004, -.012, -.012], k[0] + [-.008, .002, -.012], k[1]]), .0032, 'cord', 6, 16, rigid='head'); g.tube(np.array([k[0] + [0, 0, -.004], k[0] + [.012, -.03, -.008], k[0] + [.010, -.06, -.002]]), .0026, 'cord', 5, 8, rigid='head')
    done(g, stitch=False)
def mask_surplus():
    g = Garment('mask_surplus'); g.mats = {'rubber': {**RUB, 'col': 0x7b7a69, 'wear': 0x9d9a86, 'dirtcol': 0x3a3222, 'dirt': .65, 'rough': .66, 'mottle': .3}, 'hose': {**RUB, 'col': 0x5f5d4f, 'dirt': .75}, 'steel': {**STE, 'col': 0x7b7970, 'dirt': .7}, 'glass': {**GLS, 'col': 0x5f6a5c, 'glass': .55}, 'can': dict(col=0x4b5238, rough=.55, metal=.1, wear=0x8f8c80, wear_metal=.9, wearing=1.0, dirt=.6), 'grille': dict(col=0x3a3f2c, rough=.6, dirt=.6), 'web': WEB, 'bag': dict(col=0x6a6147, scan='rough_linen', m=.2, rough=.95, stitch=0x8d8468, dirt=.7)}
    h = head(); az = np.linspace(-180, 180, 56, endpoint=False); R_ = []; mz = lambda a, e: .0075 + .022 * gb(a, e + 26, 30, 22) + .006 * gb(np.abs(a) - 20, e - 9, 14, 12) + .0035 * np.exp(-((np.abs(a) - 52) / 5) ** 2) * (np.abs(e) < 60)
    for e in (-56, -50, -42, -34, -26, -18, -10, -2, 6, 14, 22, 31, 41, 52, 64, 76):
        ea = np.where(np.abs(az) > 60, np.minimum(e, 200), e) * np.where(e < -30, 1 - .30 * np.clip((np.abs(az) - 55) / 60, 0, 1), 1); r = h.r(az, ea, .65); R_.append(C + direc(az, ea) * (r + mz(az, ea))[:, None])
    G_ = np.array(R_)
    for _ in range(3):
        S_ = G_.copy(); S_[1:-1] = G_[1:-1] * .4 + (G_[2:] + G_[:-2]) * .15 + (np.roll(G_, 1, 1) + np.roll(G_, -1, 1))[1:-1] * .15; fr_ = (np.abs(az) < 75)[None, :, None]; G_ = np.where(fr_, G_ * .6 + S_ * .4, S_)
    q = G_ - [0, 0, .004]; r_ = np.hypot(q[..., 0], q[..., 2]); fw = np.clip(np.cos(np.radians(az)) * 1.6 - .3, 0, 1); cap_ = np.interp(q[..., 1], [1.46, 1.53, 1.57, 1.62], [.074, .076, .090, .30]) * (1 - fw) + np.interp(q[..., 1], [1.46, 1.515, 1.54, 1.56], [.092, .096, .17, .30]) * fw; k_ = np.minimum(1, cap_ / r_); G_[..., 0] *= k_; G_[..., 2] = .004 + q[..., 2] * k_; R_ = list(G_)
    low = R_[0].copy(); R_ = [low + direc(az, 0) * .004 - [0, .006, 0], low + direc(az, 0) * .006 - [0, .002, 0]] + R_; g.loft(R_, 'rubber', rigid='head', cap=True)
    for s in (-1, 1):
        ax = nz(np.array([s * .30, .02, 1])); c = np.array([s * .036, 1.672, .166]); g.lathe(c, ax, [(.040, -.022), (.036, -.004), (.0345, .001)], 'rubber', 28, 'head'); g.lathe(c, ax, [(.0345, -.002), (.0350, .003), (.0335, .0065), (.0300, .0070), (.0290, .0040)], 'steel', 32, 'head'); g.lathe(c, ax, [(0, .0068), (.015, .0060), (.0293, .0042)], 'glass', 28, 'head')
    m = C + np.array([0, -.062, .186]); ax = nz(np.array([0, -.62, 1])); g.lathe(m, ax, [(.031, -.03), (.029, -.004), (.027, 0), (.0275, .004), (.0275, .016), (.025, .018), (.021, .0185)], 'steel', 26, 'head'); valve(g, m + [0, -.030, -.028], (0, -1, .35), .015, 'steel', 'grille', 4)
    p = np.array([m + ax * .014, m + ax * .04 + [0, -.02, 0], [.02, 1.50, .262], [.065, 1.38, .255], [.115, 1.22, .235], [.165, 1.08, .215], [.205, .985, .16], [.215, .945, .09]]); T_ = g.tube(p, .0145, 'hose', 12, corr=.0028, pitch=.011); y = np.repeat(np.mean(T_.V.reshape(-1, 12, 3), 1)[:, 1], 12); W = np.zeros((len(T_.V), mh.NSKIN)); a = np.clip((y - 1.42) / .14, 0, 1); b_ = np.clip((1.18 - y) / .16, 0, 1); W[:, JI['head']] = a; W[:, JI['hips']] = b_; W[:, JI['chest']] = 1 - a - b_; T_.W = W; T_.Vb = T_.V + np.array([0, 0, .025]) * np.exp(-((T_.V[:, 1:2] - 1.27) / .1) ** 2)
    hc = np.array([.215, .845, .075]); g.lathe(hc, (0, 1, 0), [(0, .102), (.016, .102), (.017, .088), (.046, .084), (.049, .078), (.049, .070), (.0475, .068), (.0475, .046), (.049, .044), (.049, .038), (.0475, .036), (.0475, -.012), (.049, -.014), (.049, -.022), (.046, -.026), (0, -.026)], 'can', 30, 'hips'); c2 = hc - [0, .03, 0]
    g.box(c2 + [0, .012, 0], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.112, .085, .112), 'bag', .012, 'hips'); st = np.array([[.2, .92, .13], [.05, 1.06, .175], [-.09, 1.25, .175], [-.165, 1.44, .06], [-.12, 1.46, -.08], [.02, 1.30, -.17], [.17, 1.08, -.13], [.195, .95, -.05]]); q = g.strap(st, .024, 'web', project=False, normals=nz((st - [0, 0, .01]) * [1, 0, 1] + [0, .3, 0] * (st[:, 1:2] > 1.42)), lift=.03); W = np.zeros((len(q.V), mh.NSKIN)); u = np.clip((q.V[:, 1] - .96) / .22, 0, 1); W[:, JI['chest']] = u; W[:, JI['hips']] = 1 - u; q.W = W
    done(g, ('hair',), {'hose': True}, stitch=True, skip_b=False)
def eyelens(g, s, pts, z, mat, frame, tilt=(.42, .03, 1), c=None):
    """framed flat-ish lens from an outline"""
    ax = nz(np.array([s * tilt[0], tilt[1], tilt[2]])); up = nz(np.array([0, 1, 0]) - ax * ax[1]); rt = np.cross(up, ax); o = np.array(pts, float) * [s, 1]; o = o if s > 0 else o[::-1]; n = len(o); t = np.arange(n + 1); o = CubicSpline(t, np.r_[o, o[:1]], bc_type='periodic')(np.linspace(0, n, 25)[:-1]); lp = c + rt * o[:, :1] + up * o[:, 1:]; cc = lp.mean(0); g.loft([lp + ax * .001, cc + (lp - cc) * .6 + ax * .0045, cc + (lp - cc) * .15 + ax * .006], mat, rigid='head', cap=True); g.tube(lp, .0045, frame, 8, 24, closed=True, rigid='head', smooth=False); return lp
def mask_canister():
    g = Garment('mask_canister'); g.mats = {'rubber': {**RUB, 'col': 0x191a1a, 'wear': 0x4c4b46}, 'shell': {**PLA, 'col': 0x26282a}, 'can': dict(col=0x3d4433, rough=.5, metal=.15, wear=0x9a978b, wear_metal=.9, wearing=.9, dirt=.5), 'band': dict(col=0x9c8a34, rough=.6, dirt=.5, wear=0x4c4b46), 'grille': {**PLA, 'col': 0x1d1e1f}, 'web': {**WEB, 'col': 0x262722}, 'steel': STE, 'glass': {**GLS, 'col': 0x3d4640, 'glass': .6}}
    lf = lambda a, e: .008 + .024 * gb(a, e + 26, 26, 22) + .009 * gb(np.abs(a) - 30, e - 6, 22, 20) + .004 * np.exp(-((np.abs(a) - 14 + e * .3) / 4) ** 2) * (e < -4) * (e > -40) - .004 * gb(a, e - 12, 7, 20); facepiece(g, loop(FULL), 'rubber', lf, (0, -8), rings=(1, .96, .9, .82, .72, .62, .52, .42, .32, .22, .12, .05), blur=.92); h = head()
    for s in (-1, 1): eyelens(g, s, [(-.027, .006), (-.021, .024), (.010, .030), (.038, .021), (.041, -.006), (.020, -.029), (-.010, -.026)], 0, 'glass', 'shell', (.50, .02, 1), np.array([s * .041, 1.672, .166]))
    f = h.p(np.array(0.), np.array(-24.), .034, 1); ax = (0, -.28, 1); g.lathe(f, ax, [(.036, -.02), (.0355, .002), (.030, .008), (.028, .014), (.025, .015)], 'shell', 28, 'head'); m = 'vm'; g.mats[m] = {**g.mats['grille'], 'fn': vents(f, ax, .026, dots=True, r1=.95)}; g.lathe(f, ax, [(0, .0125), (.0255, .013)], m, 24, 'head'); valve(g, f + [0, -.034, -.022], (0, -1, .55), .016, 'shell', 'grille', 4)
    c = h.p(np.array(40.), np.array(-30.), .016, 1); ax = nz(np.array([.86, -.30, .42])); g.lathe(c, ax, [(.031, -.02), (.031, .008), (.028, .011)], 'shell', 26, 'head'); cart(g, c + ax * .006, ax, .052, .066, 'can', 'band', seg=32)
    c = h.p(np.array(-40.), np.array(-30.), .015, 1); ax = nz(np.array([-.86, -.30, .42])); g.lathe(c, ax, [(.031, -.02), (.031, .006), (.028, .010), (.026, .010), (.024, .007), (0, .007)], 'shell', 26, 'head')
    crown(g, (180, 8), .036); harness(g, [[(-70, 20), (-110, 26), (-150, 16), (-180, 8)], [(70, 20), (110, 26), (150, 16), (180, 8)], [(-62, -28), (-100, -26), (-145, -10), (-180, 4)], [(62, -28), (100, -26), (145, -10), (180, 4)], [(-26, 42), (-60, 66), (-140, 50), (-180, 16)], [(26, 42), (60, 66), (140, 50), (180, 16)]], w=.018); done(g)
def mask_rebreather():
    g = Garment('mask_rebreather'); g.mats = {'rubber': {**RUB, 'col': 0x1b1d1e}, 'shell': dict(col=0xb08a1c, rough=.5, wear=0x3c3a34, wearing=.7, dirt=.55, dust=.3), 'hose': {**RUB, 'col': 0x232526}, 'steel': STE, 'visor': {**GLS, 'col': 0x8fb0b4, 'glass': .28}, 'lung': dict(col=0x2b3436, scan='stretch_poplin', m=.1, rough=.6, stitch=0x9b8a3a, dirt=.45, folds=.5), 'web': {**WEB, 'col': 0x23262a}, 'tank': dict(col=0x9aa09c, rough=.45, metal=.3, wear=0x55534c, wearing=.8, dirt=.5), 'grille': {**PLA, 'col': 0x222425}, 'plast': PLA}
    h = head(); V_ = loop([(0, 35), (24, 33), (45, 22), (53, 4), (50, -14), (36, -27), (0, -31)]); lp = visor(g, V_, (.110, .120, .184), 'visor', 'shell', fr=.011, bolts=14); skirt(g, loop(FULL), lp, 'rubber', .006, ribs=.25)
    m = C + np.array([0, -.080, .172]); ax = nz(np.array([0, -.30, 1])); g.lathe(m - ax * .02, ax, [(.043, -.016), (.044, .014), (.038, .024), (.030, .027), (.014, .028), (0, .028)], 'shell', 28, 'head', scale=(1.15, .85)); g.lathe(m, ax, [(.013, .006), (.013, .016), (.010, .018), (0, .018)], 'steel', 16, 'head')
    chest = lambda x, y, z: np.array([x, y, z]); lung = np.array([0, 1.24, .20])
    for s in (-1, 1):
        a = m + np.array([s * .040, -.004, -.028]); q = np.array([a, a + [s * .04, -.012, -.012], [s * .125, 1.52, .12], [s * .145, 1.45, .13], [s * .13, 1.36, .185], [s * .085, 1.31, .21]]); g.lathe(a, (s, -.2, -.1), [(.021, -.02), (.0215, .012), (.018, .016)], 'plast', 18, 'head'); T_ = g.tube(q, .0165, 'hose', 12, corr=.0032, pitch=.011); y = np.repeat(np.linspace(0, 1, len(T_.V) // 12), 12); W = np.zeros((len(T_.V), mh.NSKIN)); u = np.clip((y - .22) / .4, 0, 1); u = u * u * (3 - 2 * u); W[:, JI['head']] = 1 - u; W[:, JI['chest']] = u; T_.W = W; T_.Vb = T_.V + np.array([0, 0, .03]) * u[:, None] ** 2
        n = 'chest'; g.lathe(q[-1] + [0, .004, 0], (s * .5, 1, -.15), [(.022, -.02), (.0225, .006), (.019, .010)], 'plast', 18, n).Vb = None
    vb = lambda p: setattr(p, 'Vb', p.V + np.array([0, 0, .03])); k0 = len(g.parts)
    R_ = [];   # counterlung: padded bag
    for t in np.linspace(-1, 1, 11):
        e = max(.05, 1 - abs(t) ** 3.2); th = np.linspace(0, 2 * np.pi, 28, endpoint=False); q = np.stack([.128 * e ** .35 * np.sign(np.cos(th)) * np.abs(np.cos(th)) ** .7, 0 * th + t * .085, .040 * e ** .6 * np.sin(th) * (1 + .12 * np.cos(4 * th + 5 * t))], 1); R_.append(lung + q)
    W1 = np.zeros(mh.NSKIN); W1[JI['chest']] = .85; W1[JI['spine']] = .15; g.loft([(R_[0] - R_[0].mean(0)) * .2 + R_[0].mean(0)] + R_, 'lung', rigid=W1, cap=True); g.strap(np.array([lung + [x, .015, .044 - .2 * abs(x) ** 2] for x in np.linspace(-.12, .12, 9)]), .03, 'web', normals=(0, 0, 1), project=False, rigid=W1, seg=9)
    c = lung + [-.02, -.112, .012]; g.lathe(c + [.10, 0, 0], (1, 0, 0), [(0, .0), (.012, 0), (.013, -.012), (.018, -.020), (.029, -.032), (.030, -.04), (.030, -.175), (.024, -.192), (0, -.197)], 'tank', 24, W1); g.lathe(c + [.10, 0, 0], (1, 0, 0), [(0, .022), (.014, .022), (.016, .018), (.016, .006), (.009, .004), (.009, -.004)], 'steel', 14, W1)
    for x in (.05, -.045): t = np.linspace(0, 2 * np.pi, 16, endpoint=False); g.strap(c + np.stack([0 * t + x, np.cos(t) * .031, np.sin(t) * .031], 1), .014, 'web', closed=True, normals=np.stack([0 * t, np.cos(t), np.sin(t)], 1), project=False, rigid=W1, seg=16)
    g.lathe(lung + [.0, .035, .043], (0, .1, 1), [(0, .012), (.020, .012), (.023, .008), (.024, -.01)], 'steel', 20, W1); g.lathe(lung + [.0, .035, .0435], (0, .1, 1), [(0, .0145), (.017, .0125)], 'gauge', 20, W1); g.mats['gauge'] = dict(col=0xd9d6c4, rough=.25, dirt=.2, fn=dial(lung + [0, .035, 0]))
    for s in (-1, 1): st = np.array([[s * .11, 1.31, .185], [s * .135, 1.42, .13], [s * .125, 1.485, .02], [s * .10, 1.42, -.11], [s * .04, 1.30, -.155], [-s * .06, 1.18, -.15], [-s * .15, 1.15, -.06], [-s * .165, 1.18, .06], [-s * .12, 1.20, .17]]); d = nz((st - [0, 1.2, .01]) * [1, .25, 1]); q = g.strap(st, .034, 'web', project=False, normals=d, lift=.022, w_end=.024)
    for p in g.parts[k0:]:
        if p.rigid is W1: vb(p)
    crown(g, (180, 8), .036, 'rubber'); harness(g, [[(-70, 20), (-110, 26), (-150, 16), (-180, 8)], [(70, 20), (110, 26), (150, 16), (180, 8)], [(-62, -28), (-100, -26), (-145, -10), (-180, 4)], [(62, -28), (100, -26), (145, -10), (180, 4)], [(0, 44), (0, 80), (0, 115), (0, 160)]], 'rubber', w=.022); done(g, meta={'chest': True}, skip_b=False)
def dial(c):
    def fn(s, col, ro, h, mt, M): d = s.pos - np.array(c, np.float32); r = np.hypot(d[..., 0], d[..., 1]) / .017; t = np.arctan2(d[..., 1], d[..., 0]); k = ((np.abs(((t * 12 / np.pi) % 1) - .5) > .36) & (r > .72) & (r < .9)) | ((np.abs(np.sin(t - 2.2)) * r < .06) & (np.cos(t - 2.2) > 0) & (r < .7)); red = (r > .72) & (r < .9) & (t > 2.2); return np.where(red[..., None], np.array([.6, .12, .08]), col) * (1 - .9 * k[..., None]), ro, h, mt
    return fn
def mask_meg():
    g = Garment('mask_meg'); g.mats = {'rubber': {**RUB, 'col': 0x202322}, 'shell': dict(col=0x474d3e, rough=.6, wear=0x8b8f80, wearing=.55, dirt=.45, dust=.3, scan='scuba_suede', m=.1, bump=.2), 'trim': {**PLA, 'col': 0x1f2221}, 'grille': {**PLA, 'col': 0x191b1b}, 'web': {**WEB, 'col': 0x2e322a}, 'steel': STE, 'visor': dict(col=0x2a1c0a, glass=.84, rough=.05), 'lamp': dict(col=0xfff2d8, rough=.3, glow=0xfff0d0, dirt=0), 'led': dict(col=0x40ff70, glow=0x35ff66, dirt=0), 'mark': dict(col=0xb9bca8, rough=.7, wear=0x474d3e, wearing=.9)}
    h = head(); V_ = loop([(0, 22), (30, 21), (58, 15), (74, 4), (64, -8), (34, -13), (15, -10), (0, -4)]); lp = visor(g, V_, (.103, .112, .170), 'visor', 'trim', (0, 6), fr=.0045); low = loop(FULL); skirt(g, low, lp, 'rubber', .004, 4)
    L = loop([(0, -4), (16, -10), (36, -14), (52, -20), (50, -34), (34, -48), (0, -55)], 44); ang = lambda a, e: .020 + .020 * gb(a, e + 28, 24, 20); facepiece(g, L, 'shell', ang, (0, -28), edge=.020, rings=(1, .95, .85, .7, .5, .3, .12))            # low jaw shell
    B1 = loop([(0, 40), (30, 38), (54, 30), (62, 19), (32, 23), (0, 24)], 44); facepiece(g, B1, 'shell', lambda a, e: .024 + .004 * gb(a, e - 32, 40, 8), (0, 31), edge=.018, rings=(1, .9, .7, .4, .15))
    q = C + np.array([0, .082, .172]); ax = nz(np.array([0, .10, 1])); up = np.cross(ax, [1, 0, 0]); g.box(q, ((1, 0, 0), up, ax), (.052, .026, .030), 'trim', .006, 'head'); g.box(q + ax * .0135, ((1, 0, 0), up, ax), (.040, .016, .006), 'lamp', .002, 'head')
    for s in (-1, 1):
        c = h.p(np.array(s * 44.), np.array(-31.), .024, 1); ax = nz(np.array([s * .78, -.12, .55])); up = nz(np.array([0, 1, 0]) - ax * ax[1]); b = np.cross(up, ax); m = f'gr{s}'; g.box(c, (b, up, ax), (.066, .050, .024), 'shell', .009, 'head'); g.mats[m] = {**g.mats['grille'], 'fn': slots(c, up)}; g.box(c + ax * .0125, (b, up, ax), (.050, .036, .006), m, .003, 'head'); g.box(c + ax * .013 + up * .0 - b * .029 * s, (b, up, ax), (.006, .030, .006), 'trim', .002, 'head')
    c = h.p(np.array(-20.), np.array(-22.), .040, 1); g.lathe(c, direc(-24., -18.), [(0, .003), (.0035, .002), (.0042, -.004)], 'led', 10, 'head'); g.lathe(c, direc(-24., -18.), [(.0042, .001), (.0065, .001), (.007, -.006)], 'trim', 12, 'head')
    f = h.p(np.array(0.), np.array(-38.), .036, 1); g.box(f, ((1, 0, 0), nz(np.array([0, 1, .5])), nz(np.array([0, -.5, 1]))), (.040, .022, .012), 'trim', .004, 'head')
    a = np.array([-6., 0, 6]); g.strap(h.p(a, 0 * a + 35.5, .030, 1), .008, 'mark', t=.0006, normals=direc(a, 0 * a + 35), project=False, seg=6, rigid='head')
    harness(g, [[(-64, 14), (-100, 12), (-140, 8), (-180, 6), (-220, 8), (-260, 12), (-296, 14)], [(-56, -28), (-95, -26), (-140, -24), (-180, -24), (-220, -24), (-265, -26), (-304, -28)], [(0, 42), (0, 85), (0, 130), (0, 172)]], w=.026); done(g)
def slots(c, up):
    def fn(s, col, ro, h, mt, M): y = (s.pos - np.array(c, np.float32)) @ up / .0062; k = np.clip(np.cos(y * 2 * np.pi) * 3, 0, 1); return col * (1 - .85 * k[..., None]), ro, h - 4 * k, mt
    return fn
if __name__ == '__main__':
    import time
    for k in sys.argv[1:]: t = time.time(); globals()[k](); print(k, round(time.time() - t), 's')
