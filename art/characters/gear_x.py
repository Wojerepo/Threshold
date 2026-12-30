"""Second wardrobe: clothes with their own outlines. Built with the same tools as suits.py, masks.py and gear.py."""
import sys
import numpy as np
from gear import *
from suits import trousers, flap, cuffs, neckpin, top, bottom, hoodroll, oil, SKINS, FULL as BODY, DUCT, seams
from masks import facepiece, loop, FULL, HALF, gb, valve, cart, harness, crown, GLS, WEB, RUB, done, visor, skirt, eyelens
WHEAT = 0x9a8a64
# ------------------------------------------------------------------------------------------------ cloth patterns
HC, HR = (0, 1.70, .030), dict(rx=.120, ry=.116, rz=.160)      # an ellipsoid that clears the hair of both bodies
class Multi:
    """several surfaces read as one"""
    def __init__(s, *b): s.b = b
    def ray_cast(s, *a): return min((q.ray_cast(*a) for q in s.b), key=lambda h: 9 if h[0] is None else h[3])
    def find_nearest(s, *a): return min((q.find_nearest(*a) for q in s.b), key=lambda h: 9 if h[0] is None else h[3])
_done = Garment._shell_done
def _shell_done(g, *a):
    """trims take their weights from whichever layer they sit on, not from the last one made"""
    base = getattr(g, 'base', None); p = _done(g, *a); L = [(q.V, q.W) for q in g.shells] + ([base] if base else []); g.wkd = cKDTree(np.concatenate([v for v, _ in L])); g.ww = np.concatenate([w for _, w in L]); return p
Garment._shell_done = _shell_done
def sleeves(g, mat, w=.05, r0=.012, r1=.018, d=-.012, t=.004): g.body = bvh(A, BF); wrist_cuff(g, mat, w, r0, r1, d, t=t)
def uvm(s): x = np.indices((s.S, s.S)) / s.ppm; return x[1], x[0]
def check(c1, c2, p=.045, w=.42):
    """woven check, drawn on the body so it lines up across panels"""
    def fn(s, c, r, h, mt, M): u, v = uvm(s); a = (np.sin(u * 2 * np.pi / p) > w)[..., None] * .55; b = (np.sin(v * 2 * np.pi / p) > w)[..., None] * .55; l = ((np.abs((u / p + .25) % 1 - .5) < .03) | (np.abs((v / p + .25) % 1 - .5) < .03))[..., None] * .5; c = c * (1 - a) + tex.hx(c1) * a * (c / tex.hx(M_COL(s, M, c))).clip(.6, 1.4); c = c * (1 - b) + tex.hx(c1) * b; return c * (1 - l) + tex.hx(c2) * l, r, h, mt
    return fn
def M_COL(s, M, c): q = c[M].mean(0) if M.any() else np.ones(3); return int(q[0] * 255) << 16 | int(q[1] * 255) << 8 | max(1, int(q[2] * 255))
def pinstripe(c1, p=.012, w=.16):
    def fn(s, c, r, h, mt, M): u, v = uvm(s); k = (np.abs((u / p) % 1 - .5) < w)[..., None] * .7; return c * (1 - k) + tex.hx(c1) * k, r, h, mt
    return fn
def cord(p=.0055):
    def fn(s, c, r, h, mt, M): u, v = uvm(s); k = np.abs(np.sin(u * np.pi / p)); return c * (.66 + .42 * k)[..., None], r, h + k * 4, mt
    return fn
def knit2(pu=.0085, pv=.0072, bands=(), rib=False):
    def fn(s, c, r, h, mt, M):
        u, v = uvm(s)
        for y0, y1, col in bands: k = ((s.pos[..., 1] > y0) & (s.pos[..., 1] < y1))[..., None]; c = np.where(k, tex.hx(col), c)
        a = u / pu; q = v / pv + np.abs((a % 1) - .5) * 1.5; k = np.abs(np.sin(a * np.pi)) ** .6; z = .5 + .5 * np.cos(q * 2 * np.pi)
        if rib: b = np.clip(np.sin(a * np.pi / 2) * 3, -1, 1) * .5 + .5; k = k * (.4 + .6 * b); return c * (.6 + .4 * k + .08 * z)[..., None], r, h + k * 7, mt
        return c * (.56 + .34 * k + .2 * z)[..., None], r, h + k * 7 + z * 3.5, mt
    return fn
def quilt(p=.062):
    """puffed bands, drawn by height"""
    def fn(s, c, r, h, mt, M): t = ((s.pos[..., 1] - .90) / p) % 1; b = np.sin(np.pi * t) ** .55; ln = np.exp(-((t - .5) ** 2 - .25) ** 2 / .0004); return c * (.60 + .46 * b)[..., None] * (1 - .3 * ln)[..., None], r, h + b * 26, mt
    return fn
def weave(p=.022, rows=.016):
    def fn(s, c, r, h, mt, M):
        a = np.arctan2(s.pos[..., 0], -(s.pos[..., 2] + .16)) * .19 / p; v = s.pos[..., 1] / rows; o = (np.floor(v) % 2) * .5; k = np.abs(np.sin((a + o) * np.pi)) ; e = np.sin(np.pi * (v % 1)) ** .5; n = tex.noise(s.S, 90, 31)[..., None]
        return c * (.34 + .74 * (k ** .5 * e))[..., None] * (.8 + .4 * n), r, h + k * e * 14, mt
    return fn
def grain(p=.010):
    def fn(s, c, r, h, mt, M): k = tex.noise(s.S, 5, 44) * 5 + s.pos[..., 2] / p; g_ = np.abs((k % 1) - .5) * 2; return c * (.74 + .30 * g_)[..., None], r, h + g_ * 1.2, mt
    return fn
def torso_only(lo=.89, hi=1.52, cut=.0):
    """faces of the body between the arm holes"""
    u = P[JI['upperarm_l']] - [.018, 0, 0]; return lambda c: (c[:, 1] > lo) & (c[:, 1] < hi) & ((np.abs(c[:, 0]) - u[0] + cut) * .8 + (c[:, 1] - u[1]) * .6 < 0)
handpin = lambda v: np.clip((v[:, 1] - 1.49) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .06) * .8
def buttons(g, x, ys, mat, r=.0095, lift=.012):
    for y in ys: c, n = g.at(x, y); g.lathe(c + n * lift, n, [(0, .0012), (r * .6, .0008), (r * .8, .0026), (r, .0018), (r, -.004)], mat, 14)
def lapels(g, mat, y0, y1=1.47, w=.07, x=.012, z=.0, t=.004):
    for sg in (1, -1):
        for k in range(1):
            q = [(sg * x, y0), (sg * (x + .018), y0 + (y1 - y0) * .3), (sg * (x + .04), y0 + (y1 - y0) * .62), (sg * (x + .058), y1 - .035)]; p = np.array([g.at(*v)[0] for v in q]); g.strap(p, w, mat, t=t, lift=.004, seg=12)
# ------------------------------------------------------------------------------------------------ body
def coat_oilskin():
    g = Garment('coat_oilskin'); g.mats = {'skin': dict(col=0x4a3d28, scan='fabric_leather_01', m=.4, bump=.5, vary=.35, rough=.5, folds=.35, stitch=0x8a7a52, wear=0x7a6644, wearing=.45, dirt=.45, dirtcol=0x1c150d, mottle=.18), 'trouser': dict(col=0x34322d, scan='denim_fabric', m=.35, rough=.9, stitch=0x5d5848, wear=0x6f6a5c, dirt=.8), 'lea': LEA, 'metal': MET, 'cord': dict(col=0x5b5236, scan='denim_fabric', m=.12, rough=1, fn=cord(.005)), 'horn': dict(col=0x2a2018, rough=.35, wear=0x7a6448)}
    trousers(g, 'trouser', None, tris=2400); tb = g.bv
    g.shell(top(.90), easef(.034, .032, 0, cuff=.020, waist=.030, shoulder=.030), 'skin', grow=.06, bend=2.5, tris=5200, skirt=(9, .42, .10), over=(tb, .006), pin=handpin, seed=61, mass=.4); g.hem_y -= .06; body = g.bv
    flap(g, .54, 1.47, 'skin', .075, .022, t=.005, lift=.004, n=34); buttons(g, .036, (.62, .76, .90, 1.05, 1.20), 'horn', .012, .016)
    for sg in (1, -1): c, n = g.at(sg * .145, .84); g.pocket(c, n, .17, .19, 'skin', bulge=.020); c, n = g.at(sg * .085, .47, -1); g.lathe(c + n * .002, n, [(.003, .003), (.007, .003), (.008, -.001)], 'metal', 12)
    torso_band(g, 1.03, 'skin', .045, t=.004, lift=.002); sleeves(g, 'cord', .055, .020, .026)
    cu = P[JI['upperarm_l']]; g.shell(lambda c: (c[:, 1] > 1.215) & (np.abs(c[:, 0]) < .315), easef(.050, .052, 0, shoulder=.040), 'skin', grow=.06, bend=2.5, tris=2600, over=(body, .010), pin=lambda v: np.clip((v[:, 1] - 1.50) / .03, 0, 1), seed=62, mass=.4)
    buttons(g, 0, (1.31, 1.42), 'horn', .012, .006); g.collar('cord', h=.075, y=1.50, r=(.104, .106), flare=.22, gap=.34, t=.007, front=.02); g.finish(1024, 'body', SKINS + ('forearms', 'neck'))
def uniform_caretaker():
    g = Garment('uniform_caretaker'); g.mats = {'shirt': dict(col=0x9b9684, scan='rough_linen', m=.2, rough=.92, stitch=0x6a6658, dirt=.55, wear=0xb8b3a0, folds=1, fn=check(0x5a6a58, 0x7a3a2a, .05)), 'bib': dict(col=0x3c4a44, scan='denim_fabric_03', m=.3, rough=.9, vary=.6, stitch=0xa09a78, wear=0x7f8f86, wearing=.7, dirt=.8, dirtcol=0x231c12), 'metal': MET, 'brass': dict(col=0x9a7a34, rough=.4, metal=1, wear=0xd0b878, dirt=.4), 'tag': dict(col=0xb8b19a, scan='rough_linen', m=.1, rough=.95, stitch=0x7a2a1f, dirt=.6), 'rag': dict(col=0x8a3a2a, scan='rough_linen', m=.1, rough=1, dirt=.7, folds=1), 'pencil': dict(col=0xb8892a, rough=.5)}
    g.shell(top(.93), easef(.016, .020, 0, cuff=.010, waist=.012, shoulder=.012), 'shirt', grow=.08, bend=.4, tris=4000, pin=handpin, seed=64); sb = g.bv; buttons(g, .0, (1.37, 1.42), 'tag', .006, .003); sleeves(g, 'shirt', .045, .010, .015)
    g.shell(bottom(1.10), easef(.026, 0, .030, calf=.034, seat=.012, waist=.026), 'bib', grow=.07, bend=.9, tris=3400, over=(sb, .004), seed=65, frames=24); g.bv = Multi(g.bv, sb)
    c, n = g.at(0, 1.20); g.patch(c, n, .23, .27, 'bib', t=.006, r=.012, nu=6, nv=6); c, n = g.at(0, 1.235); g.pocket(c + n * .004, n, .15, .12, 'bib', bulge=.012, flap=False); torso_band(g, 1.085, 'bib', .035, t=.004, lift=.002)
    for sg in (1, -1):
        tp = ray(g.bv, np.array([sg * .09, 1.7, .01]), (0, -1, 0))[0]; q = np.array([g.at(sg * .095, 1.315)[0] + [0, 0, .006], g.at(sg * .095, 1.41)[0], tp, g.at(sg * .085, 1.40, -1)[0], g.at(sg * .045, 1.24, -1)[0], g.at(sg * .02, 1.09, -1)[0]]); g.strap(resample(q, 22), .034, 'bib', t=.004, lift=.002); c, n = g.at(sg * .095, 1.30); g.box(c + n * .010, ((1, 0, 0), np.cross(n, [1, 0, 0]), n), (.040, .030, .004), 'brass', .0015); g.lathe(c + n * .009 - [0, .024, 0], n, [(0, .003), (.007, .002), (.008, -.002)], 'brass', 12)
        c, n = g.at(sg * .15, .50); g.patch(c, n, .13, .19, 'bib', t=.004, r=.02); c, n = side_pt(g, 'l' if sg > 0 else 'r', .70); g.patch(c, n, .10, .17, 'bib', t=.004, bulge=.008); c, n = g.at(sg * .085, .90, -1); g.patch(c, n, .12, .13, 'bib', t=.004)
    c, n = g.at(-.075, .965, -1); g.patch(c - [0, .05, 0], n, .07, .15, 'rag', t=.008, bulge=.010, rot=8); c, n = g.at(.035, 1.265); g.patch(c, n, .075, .028, 'tag', t=.014, r=.003); c, n = g.at(-.045, 1.30); g.lathe(c + n * .014, (0, 1, 0), [(0, .035), (.0015, .03), (.0035, .022), (.0035, -.06)], 'pencil', 6)
    c, n = g.at(-.16, 1.05, 0, axis=(1, 0, -.4)); q = [c + n * .012, c + n * .022 - [0, .10, 0], c + n * .020 - [0, .15, -.03], c + n * .024 - [0, .10, -.055], g.at(-.10, 1.0)[0] + [0, 0, .01]]; g.tube(np.array(q), .0026, 'metal', 6, 44, corr=.0012, pitch=.007)
    g.collar('shirt', h=.045, y=1.492, r=(.084, .086), flare=.42, gap=.26, front=.014); g.finish(1024, 'body', SKINS + ('forearms',))
def vest_quilted():
    g = Garment('vest_quilted'); g.mats = {'quilt': dict(col=0x7a3b22, scan='stretch_poplin', m=.15, rough=.62, bump=.6, wear=0xb07a5a, wearing=.45, dirt=.55, fn=quilt(), hs=.75), 'trim': dict(col=0x4a2a1c, scan='scuba_suede', m=.1, rough=.9), 'knit': dict(col=0x6a6a5c, scan='knitted_fleece', m=.1, bump=.3, rough=1, dirt=.4, fn=knit2(), hs=.7), 'trouser': dict(col=0x4a4434, scan='denim_fabric', m=.35, rough=.92, stitch=0x7a7258, wear=0x8a836c, dirt=.8), 'metal': MET, 'zip': dict(col=0x2a2624, rough=.5), 'rib': dict(col=0x55564a, scan='knitted_fleece', m=.1, rough=1, fn=knit2(rib=True), hs=.7)}
    trousers(g, 'trouser', None, cargo='trouser', tris=3000); tb = g.bv
    g.shell(top(.90), easef(.016, .022, 0, cuff=.010, waist=.016, shoulder=.014), 'knit', grow=.07, bend=.8, tris=4400, over=(tb, .004), pin=handpin, seed=66); kb = g.bv; sleeves(g, 'rib', .055, .009, .014)
    puff = lambda V, V0: V + nz((V - [0, 0, .02]) * [1, 0, 1]) * (np.abs(np.sin((V0[:, 1:2] - .90) / .062 * np.pi)) * .012)
    g.shell(torso_only(.885, 1.515, .012), easef(.048, .04, 0, waist=.044, shoulder=.036), 'quilt', grow=.02, bend=6, tris=3600, sim=False, over=(kb, .010), warp=puff, smooth=8, hem=.025); torso_band(g, .900, 'trim', .034, t=.005, lift=.003); zipline(g, 0, .91, 1.46, 'zip', 'trim')
    for sg in (1, -1): c, n = g.at(sg * .125, 1.0); g.patch(c, n, .014, .15, 'trim', rot=-sg * 14, t=.004, r=.004, nu=2)
    c, n = g.at(-.11, 1.36); g.patch(c, n, .06, .03, 'trim', t=.004, r=.003); g.collar('quilt', h=.07, y=1.495, r=(.106, .108), flare=.06, gap=.16, t=.014, front=.006); g.collar('rib', h=.05, y=1.50, r=(.076, .078)); g.finish(1024, 'body', SKINS + ('forearms',), stitch=True)
def poncho():
    g = Garment('poncho'); g.mats = {'wool': dict(col=0x7a6a50, scan='wool_boucle', m=.14, rough=1, bump=1.1, dirt=.55, wear=0xa8987a, wearing=.3, folds=.8, fn=blanket), 'fringe': dict(col=0xa39474, scan='hessian_230', m=.04, rough=1), 'knit': dict(col=0x3e4448, scan='knitted_fleece', m=.1, bump=.3, rough=1, fn=knit2(), hs=.7), 'trouser': dict(col=0x3c372e, scan='denim_fabric', m=.35, rough=.92, stitch=0x6a6250, wear=0x7a735e, dirt=.8), 'lea': LEA, 'metal': MET}
    trousers(g, 'trouser', None, cargo='trouser', tris=3000); tb = g.bv; g.shell(top(.90), easef(.014, .017, 0, cuff=.010, waist=.014, shoulder=.012), 'knit', grow=.07, bend=.8, tris=3600, over=(tb, .004), pin=handpin, seed=67); sleeves(g, 'knit', .055, .009, .014)
    nu, nv = 56, 20; ph = np.linspace(-np.pi, np.pi, nu, endpoint=False); V = []; W = []
    sq = lambda a, p: np.sign(a) * np.abs(a) ** p
    for v in np.linspace(0, 1, nv):
        for f in ph:
            s, k = np.sin(f), np.cos(f); r0 = np.array([s * .098, 0, k * .100 + .012]); ex, ez = .47, .315; r1 = np.array([sq(s, .72) * ex, 0, sq(k, .72) * ez + .035]); t = v; q = r0 * (1 - t) + r1 * t; d = np.hypot(q[0], q[2] - .012); q[1] = 1.505 - .02 * (k > 0) * k * (1 - t) - (.34 * t ** 1.15 if True else 0) * (1 - .30 * abs(s) ** 3) - .20 * abs(k) * t ** 2 + .015; V.append(q)
            a = np.clip((abs(q[0]) - .14) / .15, 0, 1); a = a * a * (3 - 2 * a) * .92 * (1 - .8 * np.clip((q[2] - .06) / .14, 0, 1)); sd = 'l' if q[0] > 0 else 'r'; w = np.zeros(mh.NSKIN); w[JI[f'upperarm_{sd}']] = a; y = np.clip((1.30 - q[1]) / .28, 0, 1); w[JI['chest']] = (1 - a) * (1 - y); w[JI['spine']] = (1 - a) * y * .75; w[JI['hips']] = (1 - a) * y * .25; W.append(w)
    V, W = np.array(V), np.array(W); F, uv = [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V.reshape(nv, nu, 3)[:, nu // 2], axis=0), axis=1))]; mid = V.reshape(nv, nu, 3)[nv * 2 // 3]; a = np.r_[0, np.cumsum(np.linalg.norm(np.roll(mid, -1, 0) - mid, axis=1))]
    for r in range(nv - 1):
        for i in range(nu): j = (i + 1) % nu; F.append([r * nu + i, (r + 1) * nu + i, (r + 1) * nu + j, r * nu + j]); uv.append(np.array([[a[i], -L[r]], [a[i], -L[r + 1]], [a[i + 1], -L[r + 1]], [a[i + 1], -L[r]]]) + [0, -9])
    q = F[nu * 5]; n_ = np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])
    if n_ @ (V[q].mean(0) - [0, 1.2, 0]) < 0: F = [f[::-1] for f in F]; uv = [u[::-1] for u in uv]
    pin = np.zeros(len(V)); pin[:nu * 2] = 1; jb = g.bv; g.shell(None, None, 'wool', mesh=(V, F, uv, W, pin), level=1, grow=.02, bend=1.2, frames=34, tris=4200, hem=.0, over=(jb, .022), seed=68, mass=.35, low='dec', stiff=12); g.poncho = True
    c, n = g.at(0, 1.475); g.box(c + n * .006 - [0, .02, 0], ((1, 0, 0), np.cross(n, [1, 0, 0]), n), (.05, .10, .005), 'lea', .0015, 'chest'); g.collar('wool', h=.055, y=1.50, r=(.092, .094), flare=.18, gap=.2, t=.008, front=.015); g.finish(1024, 'body', SKINS + ('forearms',), stitch=False, skip_b=False)
def blanket(s, c, r, h, mt, M):
    y = np.hypot(np.abs(s.pos[..., 0]) * .8, s.pos[..., 2]) + (1.5 - s.pos[..., 1]) * .75; t = (y / .13) % 1
    for lo, hi, col in ((.0, .16, 0x3a2a24), (.20, .26, 0xa8482a), (.30, .55, 0xb29a6a), (.60, .64, 0x2f4a50), (.70, .76, 0xa8482a)): k = ((t > lo) & (t < hi))[..., None]; c = np.where(k, tex.hx(col) * (.75 + .5 * tex.noise(s.S, 60, 9)[..., None]), c)
    return c, r, h, mt
def coat_lab():
    g = Garment('coat_lab'); g.mats = {'coat': dict(col=0xc6c4b8, scan='rough_linen', m=.18, bump=.5, vary=.3, rough=.88, folds=1, stitch=0x9a988c, wear=0xdcdace, wearing=.3, dirt=.75, dirtcol=0x6a5638, mottle=.18, fn=stains), 'trouser': dict(col=0x4a4c4e, scan='poly_wool_herringbone', m=.12, rough=.9, dirt=.6), 'shirt': dict(col=0x8fa0ac, scan='cotton_jersey', m=.1, rough=.9, dirt=.35, fn=pinstripe(0xd8d8d0, .009, .2)), 'tie': dict(col=0x5a2a22, scan='hessian_230', m=.03, rough=.7, fn=pinstripe(0xb8a05a, .016, .10)), 'btn': dict(col=0xe0dccc, rough=.4), 'pen': dict(col=0x1f2f6a, rough=.4), 'pen2': dict(col=0x9a2a20, rough=.4), 'steel': STE, 'card': dict(col=0xb8b4a4, rough=.5, dirt=.5), 'metal': MET}
    trousers(g, 'trouser', None, tris=2400); tb = g.bv; g.shell(top(.90), easef(.024, .026, 0, cuff=.018, waist=.024, shoulder=.018), 'coat', grow=.075, bend=.9, tris=5000, skirt=(8, .36, .085), over=(tb, .005), pin=handpin, seed=70); g.hem_y -= .06
    P3 = [g.at(x, y)[0] for x, y in ((0, 1.24), (.0, 1.30), (0, 1.36), (0, 1.42), (0, 1.47))]
    for k, w in enumerate((.026, .052, .078, .098)): pass
    q = np.array(P3); sh = g.strap(q, .10, 'shirt', t=.0035, lift=.003, seg=9); u = np.repeat(np.linspace(.12, 1, 9), 4); X = sh.V.copy(); X[:, 0] *= u; sh.V = X; g.strap(np.array([g.at(0, y)[0] for y in (1.215, 1.27, 1.33, 1.39, 1.445, 1.475)]), .034, 'tie', t=.007, lift=.006, w_end=.022); c, n = g.at(0, 1.478); g.box(c + n * .013, ((1, 0, 0), (0, 1, 0), n), (.028, .028, .014), 'tie', .005)
    lapels(g, 'coat', 1.20, 1.475, .058); flap(g, .56, 1.21, 'coat', .035, .012, t=.003, lift=.003, n=26); buttons(g, .012, (.72, .86, 1.0, 1.13), 'btn', .009, .010)
    for sg in (1, -1): c, n = g.at(sg * .125, .85); g.patch(c, n, .15, .17, 'coat', t=.004, bulge=.012, r=.012)
    c, n = g.at(.112, 1.30); g.patch(c, n, .10, .115, 'coat', t=.004, bulge=.006); up = np.array([0, 1, 0])
    for i, m in enumerate(('pen', 'pen2', 'steel')): x, nn = g.at(.090 + .018 * i, 1.35); g.lathe(x + nn * .008, up, [(0, .024), (.003, .023), (.004, .018), (.004, -.03)], m, 8); g.box(x + nn * .014 + [0, .004, 0], ((1, 0, 0), up, nn), (.002, .030, .002), 'steel', .0005)
    c, n = g.at(-.105, 1.33); g.patch(c, n, .055, .035, 'card', t=.003, r=.003); c, n = g.at(-.12, .80); g.tube(np.array([c + n * .02 + [.03, .09, 0], c + n * .03 + [.02, .125, 0], c + n * .03 + [-.02, .13, 0], c + n * .02 + [-.03, .09, 0]]), .0035, 'metal', 6, 12)
    sleeves(g, 'coat', .035, .018, .021, t=.003); g.collar('shirt', h=.04, y=1.498, r=(.076, .078), flare=.12, gap=.12); g.collar('coat', h=.034, y=1.496, r=(.086, .088), flare=.42, gap=.60, front=.0); g.finish(1024, 'body', SKINS + ('forearms',))
def stains(s, c, r, h, mt, M):
    n = tex.noise(s.S, 7, 81, 4); k = np.clip((n - .63) * 9, 0, 1) * np.clip(s.no[..., 2] * 1.5, 0, 1); d = np.exp(-((n - .63) / .012) ** 2) * .5 * np.clip(s.no[..., 2] * 1.5, 0, 1); return c * (1 - .28 * k[..., None]) * (1 - (d * .5)[..., None] * np.array([.3, .6, 1.])), r, h, mt
def cardigan():
    g = Garment('cardigan'); g.mats = {'knit': dict(col=0x6a5a34, scan='knitted_fleece', m=.1, bump=.4, rough=1, dirt=.4, fn=knit2(.011, .009, ((.96, .985, 0xa8945c), (1.0, 1.02, 0xa8945c))), hs=.95, wear=0x9a8858, wearing=.25), 'rib': dict(col=0x52452a, scan='knitted_fleece', m=.1, rough=1, dirt=.4, fn=knit2(.010, .009, rib=True), hs=.9), 'shirt': dict(col=0xb0a894, scan='cotton_jersey', m=.1, rough=.9, dirt=.4, fn=check(0x6f7f8a, 0x4a3a34, .03)), 'trouser': dict(col=0x4a3626, scan='denim_fabric', m=.1, rough=.95, dirt=.65, wear=0x8a7055, wearing=.5, fn=cord(.0065), hs=.8), 'elbow': dict(col=0x8a6238, scan='brown_leather', m=.1, rough=.75, stitch=0xd0b888, dirt=.5), 'p1': dict(col=0x3f5560, scan='denim_fabric', m=.1, rough=.95, stitch=0xc8b890, dirt=.5), 'p2': dict(col=0x8a3f34, scan='rough_linen', m=.1, rough=.95, stitch=0xd8c8a0, dirt=.5), 'btn': dict(col=0x3a2414, rough=.4, wear=0x8a6a44)}
    trousers(g, 'trouser', None, tris=3000); tb = g.bv; g.shell(top(.895), easef(.028, .027, 0, cuff=.018, waist=.034, shoulder=.018), 'knit', grow=.10, bend=1.4, tris=4800, over=(tb, .006), pin=handpin, seed=72)
    q = np.array([g.at(0, y)[0] for y in (1.23, 1.29, 1.35, 1.41, 1.47)]); sh = g.strap(q, .11, 'shirt', t=.003, lift=.002, seg=9); u = np.repeat(np.linspace(.10, 1, 9), 4); X = sh.V.copy(); X[:, 0] *= u; sh.V = X
    for sg in (1, -1): p = [(sg * .006, 1.20), (sg * .020, 1.28), (sg * .040, 1.37), (sg * .062, 1.455)]; g.strap(np.array([g.at(*v)[0] for v in p]), .036, 'rib', t=.007, lift=.003, seg=12)
    flap(g, .885, 1.20, 'rib', .040, .004, t=.007, lift=.003, n=14); buttons(g, .004, (.90, .97, 1.04, 1.11, 1.18), 'btn', .010, .013); torso_band(g, .888, 'rib', .078, t=.007, lift=.003); sleeves(g, 'rib', .070, .016, .024, t=.006)
    for s, sg in (('l', 1), ('r', -1)): e = P[JI[f'forearm_{s}']]; a = nz(np.array([sg * .35, -.05, -1.])); h = ray(g.bv, e + a * .3, -a, .4); _, ax = limb(s, 'upperarm', 'hand', .5); g.patch(h[0], a, .095, .135, 'elbow', t=.004, r=.04, up=-ax); c, n = g.at(sg * .115, .955); g.patch(c, n, .12, .12, 'knit', t=.007, bulge=.010, r=.012)
    c, n = g.at(-.12, 1.30); g.patch(c, n, .075, .07, 'p1', t=.004, r=.004, rot=9); c, n = g.at(.10, 1.13); g.patch(c, n, .055, .06, 'p2', t=.004, r=.004, rot=-13); c, n = g.at(.09, 1.32, -1); g.patch(c, n, .085, .075, 'p2', t=.004, r=.004, rot=6); g.collar('shirt', h=.042, y=1.498, r=(.080, .082), flare=.42, gap=.3, front=.012); g.finish(1024, 'body', SKINS + ('forearms',))
def robe_hotel():
    g = Garment('robe_hotel'); g.mats = {'robe': dict(col=0x8e7f68, scan='curly_teddy_natural', m=.05, bump=.5, vary=.9, rough=1, dirt=.6, dirtcol=0x3c2c1c, folds=1, wear=0xb8a98e, wearing=.3), 'trim': dict(col=0x5a2024, scan='velour_velvet', m=.1, rough=.9, dirt=.4, wear=0x8a4a4a), 'pj': dict(col=0x7f8f9a, scan='cotton_jersey', m=.1, rough=.95, dirt=.6, folds=1, fn=pinstripe(0xc8c4b4, .024, .17)), 'btn': dict(col=0xd8d0bc, rough=.4), 'gold': dict(col=0xa8883a, scan='hessian_230', m=.03, rough=.7)}
    trousers(g, 'pj', None, tris=2600, ease=easef(.012, 0, .034, calf=.040, seat=.006)); tb = g.bv; g.shell(top(.90), easef(.034, .036, 0, cuff=.034, waist=.018, shoulder=.024), 'robe', grow=.08, bend=1.6, tris=5000, skirt=(9, .44, .055), over=(tb, .006), pin=handpin, seed=74, mass=.35); g.hem_y -= .06
    q = np.array([g.at(0, y)[0] for y in (1.20, 1.27, 1.34, 1.41, 1.47)]); sh = g.strap(q, .115, 'pj', t=.003, lift=.002, seg=9); u = np.repeat(np.linspace(.08, 1, 9), 4); X = sh.V.copy(); X[:, 0] *= u; sh.V = X; buttons(g, 0, (1.33, 1.41), 'btn', .006, .006)
    for sg in (-1, 1):
        p = [(sg * .012 + .010, .60), (sg * .010 + .010, .85), (sg * .008, 1.03), (sg * .012, 1.17), (sg * .034, 1.29), (sg * .060, 1.40), (sg * .078, 1.465)] if sg < 0 else [(.004, 1.14), (.014, 1.20), (.034, 1.29), (.060, 1.40), (.078, 1.465)]; g.strap(np.array([g.at(*v)[0] for v in p]), .066, 'trim', t=.010, lift=.004 if sg < 0 else .002, seg=22)
    torso_band(g, 1.045, 'trim', .042, t=.007, lift=.006); c, n = g.at(.035, 1.045); g.box(c + n * .018, ((1, 0, 0), (0, 1, 0), n), (.040, .046, .018), 'trim', .007)
    for a, l in ((-.35, .24), (.25, .30)): e = [c + n * .020, c + n * .030 + [a * .10, -.05, 0], g.at(.035 + a * .16, 1.045 - l * .6)[0] + n * .012, g.at(.035 + a * .20, 1.045 - l)[0] + n * .012]; g.strap(np.array(e), .036, 'trim', t=.006, normals=n, project=False, seg=12); g.box(e[-1] - [0, .012, 0], ((1, 0, 0), (0, 1, 0), n), (.034, .03, .010), 'gold', .003)
    c, n = g.at(.115, 1.29); g.patch(c, n, .105, .11, 'robe', t=.006, bulge=.006); g.patch(c + [0, .045, 0], n, .107, .022, 'trim', t=.011, r=.003, nv=2); c, n = g.at(.118, 1.275); g.lathe(c + n * .010, n, [(.012, .0015), (.016, .002), (.017, 0)], 'gold', 18)
    for sg in (1, -1): c, n = g.at(sg * .145, .86); g.patch(c, n, .15, .17, 'robe', t=.007, bulge=.014)
    sleeves(g, 'trim', .085, .036, .042, t=.006); g.collar('trim', h=.036, y=1.492, r=(.088, .090), flare=.45, gap=.75, t=.011); g.finish(1024, 'body', SKINS + ('forearms',), stitch=False)
# ------------------------------------------------------------------------------------------------ hands
def hands_part(g, mat, ease, lim, **k):
    """hands_shell that stops before the fingers"""
    F0 = mh.base()[2]['body']; import gear; old = gear.slab_mesh
    def cut(fv, ft, V, W, e, keep):
        kp = lambda c: keep(c) & np.array([(q - P[JI['hand_l' if q[0] > 0 else 'hand_r']]) @ nz(P[JI['fingers1_l' if q[0] > 0 else 'fingers1_r']] - P[JI['hand_l' if q[0] > 0 else 'hand_r']]) < lim and np.linalg.norm(q - P[JI['thumb2_l' if q[0] > 0 else 'thumb2_r']]) > .030 for q in c]); return old(fv, ft, V, W, e, kp)
    gear.slab_mesh = cut
    try: return hands_shell(g, mat, ease, **k)
    finally: gear.slab_mesh = old
def gloves_fingerless():
    g = G('gloves_fingerless'); g.mats = {'knit': dict(col=0x4a4f58, scan='knitted_fleece', m=.06, bump=.4, rough=1, dirt=.5, fn=knit2(.0055, .005), hs=.8), 'rib': dict(col=0x7a3a30, scan='knitted_fleece', m=.06, rough=1, dirt=.5, fn=knit2(.006, .005, rib=True), hs=.8)}
    hands_part(g, 'knit', .0052, .118, smooth=1, cuff=.045, tris=2600, hem=.006); wrist_cuff(g, 'rib', .085, .007, .014, .006, t=.004); g.finish(512, 'hands', (), stitch=False)
def gloves_welder():
    g = G('gloves_welder'); g.mats = {'hide': dict(col=0x9a6a34, scan='brown_leather', m=.22, rough=.88, bump=1, stitch=0xe0c890, wear=0xc8a068, wearing=.6, dirt=.8, dirtcol=0x17110b, fn=scorch), 'cuff': dict(col=0x7a4a28, scan='brown_leather', m=.3, rough=.9, stitch=0xe0c890, wear=0xb08a5c, dirt=.7, fn=scorch), 'trim': dict(col=0x2a2420, rough=.8)}
    hands_shell(g, 'hide', .0095, 4); wrist_cuff(g, 'cuff', .20, .014, .058, .012, t=.004); knuckles(g, 'cuff', .005, (.075, .055), .004)
    for s in 'lr': h, f = P[JI[f'hand_{s}']], P[JI[f'forearm_{s}']]; ax = nz(f - h); g.ring(h + ax * .012, ax, .010, 'trim', t=.003, seg=20, rmax=.12)
    g.finish(1024, 'hands', GH)
def scorch(s, c, r, h, mt, M): n = tex.noise(s.S, 10, 91, 4); k = np.clip((n - .58) * 6, 0, 1); return c * (1 - .72 * k[..., None]), r, h, mt
def gloves_mitts():
    g = G('gloves_mitts'); g.mats = {'felt': dict(col=0x7a7468, scan='wool_boucle', m=.10, bump=.9, rough=1, dirt=.5, wear=0x9a9486, wearing=.2, folds=.4), 'trim': dict(col=0x8a3a24, scan='wool_boucle', m=.08, rough=1), 'palm': dict(col=0x5a3c22, scan='brown_leather', m=.12, rough=.8, stitch=0xc8b080, dirt=.5), 'yarn': dict(col=0x8a3a24, rough=1)}
    import rig
    for s in 'lr':
        h, tip = P[JI[f'hand_{s}']], P[JI[f'fingers2_{s}']]; mid_ = P[JI[f'fingers1_{s}']] * .55 + P[JI[f'index1_{s}']] * .45; ax = nz(mid_ - h); e2 = nz(tip - mid_); b = rig.B[s]; a = nz(np.cross(ax, b['palm'])); R_ = []; W = []; ds = [-.012, .015, .045, .072, .098, .118, .138, .156, .170, .180, .186]
        for q in ds:
            t = np.clip((q - .085) / .06, 0, 1); c = h + ax * min(q, .092) + nz(ax * (1 - t * .75) + e2 * t * .75) * max(0, q - .092); d2 = nz(ax * (1 - t) + e2 * t); n = nz(b['palm'] - d2 * (b['palm'] @ d2)); sd = np.cross(d2, n); th = np.arange(22) * 2 * np.pi / 22; end = np.sqrt(max(0, 1 - np.clip((q - .135) / .053, 0, 1) ** 2.2)); wd = (.034 + .016 * np.clip(q / .07, 0, 1)) * end + .003; hh = (.027 + .003 * np.clip(q / .07, 0, 1)) * end + .003; ring = np.array([c + sd * np.cos(x) * wd + n * np.sin(x) * hh for x in th]); 
            if q > .0 and q < .150:
                for i in range(22): v = nz(ring[i] - c); k = ray(g.body, c + v * .12, -v, .12); ring[i] = c + v * max(np.linalg.norm(ring[i] - c), min((np.linalg.norm(k[0] - c) + .006) if k else 0, .062))
                rr = np.linalg.norm(ring - c, axis=1); 
                for _ in range(2): rr = (np.roll(rr, 1) + 2 * rr + np.roll(rr, -1)) / 4
                ring = c + nz(ring - c) * rr[:, None]
            R_.append(ring); w = np.zeros(mh.NSKIN); f1 = np.clip((q - .075) / .03, 0, 1); f2 = np.clip((q - .125) / .025, 0, 1); w[JI[f'hand_{s}']] = 1 - f1; w[JI[f'fingers1_{s}']] = f1 * (1 - f2) * .6; w[JI[f'index1_{s}']] = f1 * (1 - f2) * .4; w[JI[f'fingers2_{s}']] = f1 * f2; W += [w] * 22
        g.loft(R_, 'felt', W=np.array(W), cap=True); t1, t2 = P[JI[f'thumb1_{s}']], P[JI[f'thumb2_{s}']]; te = t2 + nz(t2 - t1) * .034; tp = np.array([t1 * .6 + h * .4, t1, t1 * .4 + t2 * .6, t2, te]); n = 12; T_ = g.tube(tp, np.array([.018, .020, .020, .0195, .019, .0185, .018, .0175, .0165, .015, .011, .004]), 'felt', 12, n); k = np.repeat(np.linspace(0, 1, n), 12); w = np.zeros((n * 12, mh.NSKIN)); a2 = np.clip((k - .5) / .2, 0, 1); a0 = np.clip(1 - k / .25, 0, 1); w[:, JI[f'hand_{s}']] = a0; w[:, JI[f'thumb1_{s}']] = (1 - a0) * (1 - a2); w[:, JI[f'thumb2_{s}']] = (1 - a0) * a2; T_.W = w
    wrist_cuff(g, 'trim', .075, .013, .022, .010, t=.007); g.finish(512, 'hands', GH, stitch=False)
# ------------------------------------------------------------------------------------------------ feet
def boots_wellington():
    g = G('boots_wellington'); g.mats = {'rub': dict(col=0xb88a1a, rough=.30, scan='fabric_leather_01', m=.4, bump=.15, vary=.1, dirt=.7, dirtcol=0x4e4230, dust=.3, wear=0xd8b860, wearing=.4, folds=.4, fn=foot_fn(.170, None, (heelc,), .9)), 'sole': {**SOL, 'col': 0x6a5430}, 'band': dict(col=0x5a4a28, rough=.5, dirt=.6), 'lin': dict(col=0xa8a290, scan='cotton_jersey', m=.1, rough=1)}
    boot(g, .43, .017, 'rub', shaft=.070, toe=.014, sole_h=.036)
    for sg in (1, -1): g.ring((sg * .163, .415, .02), (0, 1, 0), .024, 'band', t=.004, seg=28, rmax=.22, lift=.001); g.ring((sg * .172, .285, .02), (0, 1, 0), .010, 'rub', t=.003, seg=28, rmax=.22)
    g.finish(1024, 'feet', ('feet', 'shins'), stitch=False, meta={'over': True})
def boots_slippers():
    g = G('boots_slippers'); g.mats = {'felt': dict(col=0x6a2a24, scan='wool_boucle', m=.10, bump=.6, rough=1, dirt=.55, fn=check(0x2f6a4a, 0xe0c878, .026)), 'fur': dict(col=0xb0a488, scan='curly_teddy_natural', m=.10, rough=1, vary=1.2, mottle=.5), 'sole': dict(col=0x4a4034, rough=.95, dirt=.7), 'pom': dict(col=0xb8ac90, scan='curly_teddy_natural', m=.06, rough=1)}
    boot(g, .088, .011, 'felt', sole_h=.022, welt=.004, shaft=.011, toe=.010, heel=False, smooth=14)
    for sg in (1, -1): g.ring((sg * .194, .080, .022), (0, 1, -.18), .024, 'fur', t=.012, seg=26, rmax=.14, lift=.001); c, n = g.at(sg * .20, .30, 1, axis=(0, -1, 0)) if False else (np.array([sg * .200, .088, .135]), nz(np.array([0, .8, .6]))); fur(g, c + np.stack([np.cos(np.arange(8) * .785) * .006, 0 * np.arange(8), np.sin(np.arange(8) * .785) * .006], 1), 'pom', .009, .026, 70, 5, rigid=f"foot_{'l' if sg > 0 else 'r'}")
    g.finish(512, 'feet', ('feet',), stitch=False)
def boots_clogs():
    g = G('boots_clogs'); g.mats = {'wood': dict(col=0xa87c46, scan='wood_table_worn', m=.3, rough=.6, vary=.6, wear=0xd8b880, wearing=.8, dirt=.8, dirtcol=0x3a2a18, fn=grain(.012)), 'sole': dict(col=0x8a6236, rough=.8, dirt=.8, fn=grain(.010)), 'sock': dict(col=0x7f7a68, scan='knitted_fleece', m=.06, rough=1, dirt=.5, fn=knit2(.006, .005, rib=True), hs=.7), 'lea': LEA, 'metal': MET}
    boot(g, .30, .0085, 'sock', sole_h=.030, shaft=.013, toe=.002, heel=False, smooth=10); sb = g.bv; boot(g, .072, .016, 'wood', sole_h=.044, welt=.006, shaft=.013, toe=.024, smooth=22, sole='sole')
    g.bv = sb
    for sg in (1, -1): q = [g.at(sg * .15, .055, .10, axis=(sg, 0, 0))[0], np.array([sg * .20, .118, .092]), g.at(sg * .25, .055, .10, axis=(-sg, 0, 0))[0]]; g.strap(np.array([[sg * .152, .058, .085], [sg * .165, .098, .083], [sg * .20, .118, .082], [sg * .236, .095, .083], [sg * .254, .055, .085]]), .034, 'lea', t=.004, normals=np.array([[-sg, .2, 0], [-sg * .5, .8, 0], [0, 1, .3], [sg * .5, .8, 0], [sg, .2, 0]]), project=False, seg=12)
    g.finish(1024, 'feet', ('feet',), stitch=False)
# ------------------------------------------------------------------------------------------------ headwear
def brim(g, mat, wf, drop, low=9, c=(0, 1.70, .012), rx=.118, ry=.118, rz=.142, n=48, t=.0035, curl=0.0):
    """flat or drooping brim round a dome. wf(az)=width, drop(az)=fall per metre"""
    az = np.linspace(-180, 180, n, endpoint=False); b = np.array(c) + direc(az, low + 0 * az) * [rx, ry, rz]; o = nz(direc(az, 0 * az)); w = wf(az)[:, None]; d = drop(az)[:, None]; dn = np.array([0, -1., 0]); S = lambda k, u: b + o * w * k + dn * (d * w * k ** 1.4 - curl * np.maximum(0, k - .8) * w) + [0, u, 0]
    return g.loft([b - o * .006 + [0, .006, 0], S(.0, t), S(.25, t), S(.5, t), S(.75, t), S(.94, t), S(1.0, t * .4), S(1.0, -t * .4), S(.94, -t), S(.6, -t), S(.2, -t), b - o * .008 - [0, t, 0]], mat, rigid='head', hard=True)
def miner_helmet():
    g = G('miner_helmet'); g.headlike = True; g.mats = {'shell': dict(col=0x3a2c20, scan='brown_leather', m=.3, bump=.6, rough=.5, wear=0x8a6a48, wearing=.9, dirt=.75, dirtcol=0x0e0c0a, dust=.6, fn=scuff, mottle=.3), 'web': WEBB, 'brass': dict(col=0x9a7630, rough=.36, metal=1, wear=0xd8bc78, wear_metal=1, dirt=.6), 'dish': dict(col=0xc8c4b4, rough=.18, metal=1, dirt=.3), 'flame': dict(col=0xfff0c8, rough=.3, glow=0xffd890, dirt=0), 'lea': LEA, 'metal': MET}
    rib = lambda a, e: .040 * np.exp(-((np.sin(np.radians(a)) * np.cos(np.radians(e))) / .06) ** 2) * np.clip((e - 14) / 20, 0, 1); dome(g, 'shell', lambda a: 8 + 0 * a, lift=rib, thick=.006, c=HC, **HR); brim(g, 'shell', lambda a: .016 + .036 * np.clip(np.cos(np.radians(a)), 0, 1) ** 1.6 + .020 * np.clip(-np.cos(np.radians(a)), 0, 1) ** 2, lambda a: .35 + 0 * a, low=8, t=.0045, c=HC, **HR)
    cc = np.array(HC); E = lambda a, e, k=1.0: cc + direc(float(a), float(e)) * np.array([.120, .116, .160]) * k; p = E(0, 26, 1.05); f = nz(np.array([0, .42, 1])); g.box(p, ((1, 0, 0), np.cross(f, [1, 0, 0]), f), (.056, .058, .006), 'lea', .002, 'head'); q = p + np.array([0, .004, .012]); ax = nz(np.array([0, .02, 1])); g.lathe(q + [0, -.022, .014], (0, 1, 0), [(0, .046), (.010, .046), (.011, .040), (.019, .036), (.020, .022), (.0175, .019), (.0175, .014), (.021, .012), (.021, -.018), (.018, -.022), (0, -.022)], 'brass', 22, 'head')
    d = q + [0, .012, .030]; g.lathe(d, ax, [(.004, -.012), (.007, .0), (.022, .008), (.034, .020), (.0355, .021), (.034, .0225)], 'brass', 28, 'head'); g.lathe(d, ax, [(0, .004), (.007, .004), (.021, .0105), (.0335, .0222)], 'dish', 28, 'head'); g.lathe(d, ax, [(0, .034), (.0035, .026), (.0050, .018), (.0032, .006)], 'flame', 10, 'head'); g.tube(np.array([d + [0, .020, .0], d + [.0, .040, -.006], d + [0, .046, -.020]]), .0022, 'brass', 6, 8, rigid='head')
    for s in (-1, 1): q = np.array([[s * .112, 1.705, .045], [s * .100, 1.64, .042], [s * .082, 1.58, .062], [s * .045, 1.545, .10], [0, 1.535, .115]]); g.strap(q, .013, 'lea', normals=nz(q - [0, 1.62, .03]), project=False, rigid='head')
    hdone(g, stitch=False)
def rain_hat():
    g = G('rain_hat'); g.mats = {'oil': dict(col=0x8a7420, scan='fabric_leather_01', m=.3, bump=.4, rough=.42, wear=0xa8943c, wearing=.4, dirt=.5, dust=0, dirtcol=0x2a2010, stitch=0x4a3e14, mottle=.2, folds=.25), 'band': dict(col=0x5a4a18, rough=.5, dirt=.6), 'tie': WEBB, 'lin': dict(col=0x5a4a3a, scan='cotton_jersey', m=.1, rough=1)}
    dome(g, 'oil', lambda a: 10 + 0 * a, lift=lambda a, e: -.02 * np.abs(np.sin(np.radians(np.asarray(a) * 3))) * np.clip((np.asarray(e) - 10) / 60, 0, 1), thick=.004, c=HC, **HR); A3 = lambda a: np.cos(np.radians(a)); brim(g, 'oil', lambda a: .062 + .018 * np.abs(np.sin(np.radians(a))) + .075 * np.clip(-A3(a), 0, 1) ** 1.5, lambda a: .55 + .55 * np.clip(-A3(a), 0, 1) + .10 * np.sin(np.radians(a * 4)), low=10, n=56, curl=.6, c=HC, **HR)
    az = np.linspace(-180, 180, 48, endpoint=False); b = np.array(HC) + direc(az, 16 + 0 * az) * [.1215, .1175, .1620]; g.strap(b, .022, 'band', closed=True, normals=direc(az, 6 + 0 * az), project=False, seg=48, rigid='head', t=.002)
    for s in (-1, 1): q = np.array([[s * .110, 1.70, .03], [s * .098, 1.635, .04], [s * .080, 1.575, .065], [s * .035, 1.535, .108], [s * .006, 1.525, .118]]); g.tube(q, .0022, 'tie', 6, 18, rigid='head'); g.tube(np.array([[0, 1.525, .118], [s * .014, 1.505, .128], [s * .010, 1.47, .134]]), .0022, 'tie', 5, 8, rigid='head')
    hdone(g)
def ear_defenders():
    g = G('ear_defenders'); g.mats = {'cup': dict(col=0x9a2f1c, rough=.42, wear=0xd8a898, wearing=.7, dirt=.6, dust=.4, fn=scuff), 'pad': dict(col=0x1c1c1c, scan='fabric_leather_01', m=.1, rough=.6, dirt=.5), 'band': dict(col=0x26282a, scan='fabric_leather_01', m=.1, rough=.7, stitch=0x6a6a62, wear=0x77756c), 'steel': STE, 'plast': PLA}
    h = masks.head(); a, d = h.strap([(-90, 10), (-90, 50), (0, 89), (90, 50), (90, 10)], 34, .008); a = np.array([p for p in a]); th = np.linspace(-1.62, 1.62, 30); arc = np.stack([np.sin(th) * .114, 1.672 + np.cos(th) * .140, 0 * th + .012], 1); nr = np.stack([np.sin(th), np.cos(th), 0 * th], 1); g.strap(arc, .030, 'band', normals=nr, project=False, seg=30, rigid='head', t=.007); 
    for s in (-1, 1):
        c = np.array([s * .094, 1.652, .012]); ax = np.array([s, 0, 0.]); g.lathe(c, ax, [(.020, -.004), (.034, -.006), (.040, .002), (.040, .012), (.034, .016)], 'pad', 26, 'head', scale=(.84, 1.08)); g.lathe(c, ax, [(.038, .013), (.040, .018), (.039, .030), (.033, .040), (.020, .045), (0, .046)], 'cup', 28, 'head', scale=(.84, 1.08))
        for z in (-.012, .012): g.tube(np.array([[s * .115, 1.70, .012 + z], [s * .134, 1.700, .012 + z], [s * .138, 1.672, .012 + z * .8], [s * .136, 1.652, .012 + z * .3]]), .0018, 'steel', 6, 12, rigid='head')
        g.box(np.array([s * .117, 1.702, .012]), ((0, 0, 1), (0, 1, 0), (s, 0, 0)), (.036, .022, .012), 'plast', .004, 'head')
    hdone(g, 512, stitch=False)
def watch_cap():
    g = G('watch_cap'); g.mats = {'wool': dict(col=0x25303c, scan='poly_wool_herringbone', m=.12, rough=.95, bump=.6, stitch=0x3d4a58, dirt=.45, wear=0x5a6876, wearing=.4), 'band': dict(col=0x1a1f26, scan='hessian_230', m=.05, rough=.9, dirt=.4), 'peak': dict(col=0x141516, rough=.22, wear=0x5a5a58, wearing=.8, dirt=.5, dust=.5), 'brass': dict(col=0x9a7a34, rough=.4, metal=1, wear=0xd0b878, dirt=.5), 'cord': dict(col=0x8a6f30, scan='hessian_230', m=.02, rough=.7)}
    az = np.linspace(-180, 180, 48, endpoint=False); a = np.radians(az); h = masks.head(); tilt = lambda y: np.array([0, 1, 0]) * y
    def ring(y, rx, rz, z0=.026, lean=.06): return np.stack([np.sin(a) * rx, 1.705 + y + np.cos(a) * lean * rz, z0 + np.cos(a) * rz], 1)
    g.loft([ring(-.014, .108, .146), ring(-.014, .113, .152), ring(.0, .114, .153), ring(.022, .114, .153), ring(.040, .113, .152)], 'band', rigid='head')
    g.loft([ring(.034, .111, .150), ring(.044, .116, .155, lean=.08), ring(.072, .134, .168, .028, .12), ring(.088, .145, .176, .030, .16), ring(.096, .143, .174, .030, .18), ring(.103, .114, .140, .028, .19), ring(.108, .060, .074, .026, .19), ring(.108, .012, .015, .026, .19)], 'wool', rigid='head', cap=True); g.tube(ring(.091, .1455, .1765, .030, .165), .0028, 'band', 6, 48, closed=True, rigid='head')
    pz = np.linspace(-62, 62, 17); pa = np.radians(pz); R_ = []; b = np.stack([np.sin(pa) * .112, 1.700 + np.cos(pa) * .009, .026 + np.cos(pa) * .151], 1); o = np.stack([np.sin(pa) * .55, 0 * pa, np.cos(pa)], 1); w = .058 * np.cos(pa * 1.35).clip(0) ** .6 + .002
    for k, u in ((0, .002), (.5, .002), (.94, .002), (1, 0), (.94, -.002), (.5, -.002), (0, -.002)): R_.append(b + o * (w * k)[:, None] - np.array([0, 1, 0]) * (w * k * .62)[:, None] + [0, u, 0])
    g.loft(R_, 'peak', closed=False, rigid='head', hard=True); cz = np.linspace(-64, 64, 16); g.tube(np.stack([np.sin(np.radians(cz)) * .1165, 1.710 + np.cos(np.radians(cz)) * .010, .026 + np.cos(np.radians(cz)) * .1555], 1), .0032, 'cord', 6, 24, rigid='head')
    for s in (-1, 1): g.lathe(np.array([s * .1045, 1.716, .095]), (s, 0, .6), [(0, .005), (.005, .004), (.006, 0)], 'brass', 12, 'head')
    g.box(np.array([0, 1.772, .189]), ((1, 0, 0), nz(np.array([0, 1, .45])), nz(np.array([0, -.45, 1]))), (.040, .030, .005), 'brass', .002, 'head'); hdone(g, stitch=False)
def flat_cap():
    g = G('flat_cap'); g.mats = {'tweed': dict(col=0x6a5f48, scan='poly_wool_herringbone', m=.10, vary=1.2, rough=1, bump=.8, stitch=0x3f3828, dirt=.5, wear=0x8f836a, fn=check(0x4a5240, 0x8a5a34, .034)), 'p1': dict(col=0x7a3a2a, scan='rough_linen', m=.08, rough=1, stitch=0xd0c090, dirt=.5), 'lin': dict(col=0x3a3024, rough=.9)}
    lo = lambda a: 30 - 20 * (1 - np.cos(np.radians(a))) * .5; ring, l, az = hullcap(g, 'tweed', lo, .010, sag=.020, extra=lambda a, e: .022 * np.clip(np.cos(np.radians(a)), 0, 1) ** 1.5 * np.exp(-((np.asarray(e) - 48) / 16) ** 2) + .014 * np.abs(np.sin(np.radians(a))) * np.exp(-((np.asarray(e) - 40) / 20) ** 2) + .010 * np.clip(-np.cos(np.radians(a)), 0, 1) * np.exp(-((np.asarray(e) - 40) / 25) ** 2))
    g.loft([ring(l + 6, .006), ring(l - 1, .009), ring(l - 1, .014), ring(l + 6, .016), ring(l + 9, .010)], 'tweed', rigid='head'); pz = np.linspace(-52, 52, 15); pa = np.radians(pz); h = masks.head(); b, d = h.strap([(-52, 31.5), (-26, 32.5), (0, 33), (26, 32.5), (52, 31.5)], 15, .012); o = np.stack([np.sin(pa) * .5, 0 * pa, np.cos(pa)], 1); w = .050 * np.cos(pa * 1.55).clip(0) ** .6 + .002; R_ = []
    for k, u in ((0, .004), (.5, .004), (.92, .003), (1, 0), (.92, -.003), (.5, -.004), (0, -.004)): R_.append(b + o * (w * k)[:, None] - np.array([0, 1, 0]) * (w * k * .45)[:, None] + [0, u, 0])
    g.loft(R_, 'tweed', closed=False, rigid='head'); q, dd = h.strap([(60, 52), (61, 52)], 2, .030); f = dd[0]; g.box(q[0] + f * .002, (nz(np.cross([0, 1, 0], f)), nz(np.cross(f, np.cross([0, 1, 0], f))), f), (.045, .04, .005), 'p1', .002, 'head'); hdone(g)
# ------------------------------------------------------------------------------------------------ respirators
def carts(g, spots, r=.036, h=.032):
    for s, c, ax in spots: g.lathe(c, ax, [(r * .75, -.024), (r * .77, .002), (r * .68, .005)], 'shell', 22, 'head'); cart(g, c, ax, r, h, 'can', 'band')
def mask_welder():
    g = Garment('mask_welder'); g.mats = {'rubber': {**RUB, 'col': 0x2a2c2c}, 'plate': dict(col=0x3a3f3c, rough=.5, metal=.2, wear=0x9a9a90, wear_metal=.8, wearing=1.1, dirt=.7, dirtcol=0x120f0c, dust=.3, fn=spatter), 'frame': dict(col=0x6a2a1c, rough=.5, metal=.2, wear=0xa89a88, wearing=1, dirt=.6), 'lens': dict(col=0x0a1a12, rough=.05, dirt=.1), 'shell': {**PLA, 'col': 0x232527}, 'can': {**PLA, 'col': 0x7a7a68, 'wearing': .7}, 'band': dict(col=0x8a6a1c, rough=.6, wear=0x9b958a, dirt=.5), 'grille': {**PLA, 'col': 0x2a2b2a}, 'web': WEB, 'steel': STE, 'hide': dict(col=0x6a4a2a, scan='brown_leather', m=.15, rough=.85, stitch=0xc8b080, dirt=.6)}
    facepiece(g, loop(HALF), 'rubber', lambda a, e: .010 + .020 * gb(a, e + 26, 26, 24), (0, -26)); az = np.linspace(-84, 84, 25); a = np.radians(az)
    def face(y, rx, rz, z0, k): x = np.sin(a) * (rx - k); z = z0 + np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .62 * (rz - k); return np.stack([x, 0 * a + y, z], 1)
    P_ = [(1.838, .100, .165, .010), (1.822, .116, .198, .012), (1.77, .126, .218, .012), (1.70, .130, .226, .012), (1.63, .129, .228, .012), (1.575, .122, .226, .012), (1.535, .104, .218, .010), (1.515, .078, .206, .008)]; R_ = []
    for y, rx, rz, z0 in P_: f = face(y, rx, rz, z0, 0); b = face(y, rx, rz, z0, .005); R_.append(np.concatenate([f, b[::-1]]))
    q0 = R_[0].mean(0); g.loft([R_[0] * [1, 1, 1] - [0, .003, 0]] + R_ + [R_[-1] + [0, .003, 0]], 'plate', rigid='head', hard=True); g.tube(np.array([p for p in face(1.838, .100, .165, .010, .002)]), .0035, 'plate', 6, 24, rigid='head')
    w = np.array([0, 1.685, .240]); g.box(w, ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.142, .082, .020), 'frame', .005, 'head'); g.box(w + [0, .002, .0085], ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.112, .052, .008), 'lens', .002, 'head')
    for x in (-.060, .060): 
        for y in (-.032, .032): g.lathe(w + [x, y, .010], (0, 0, 1), [(0, .003), (.004, .0025), (.005, 0)], 'steel', 10, 'head')
    carts(g, [(s, C + np.array([s * .060, -.116, .150]), (s * .62, -.50, .55)) for s in (-1, 1)], .036, .034); h = head(); p, d = h.strap([(k, 40 - 14 * (1 - np.cos(np.radians(k))) * .5) for k in np.linspace(-180, 180, 13)], 40, .004); g.strap(p[:-1], .026, 'hide', closed=True, normals=d[:-1], project=False, seg=39, rigid='head', t=.003); p2, d2 = h.strap([(-90, 34), (-90, 62), (0, 89), (90, 62), (90, 34)], 20, .004); g.strap(p2, .020, 'hide', normals=d2, project=False, seg=20, rigid='head')
    for s in (-1, 1): c = np.array([s * .124, 1.755, .022]); g.lathe(c, (s, 0, 0), [(0, .012), (.013, .011), (.0155, .007), (.0155, -.014)], 'frame', 16, 'head')
    harness(g, [[(-46, -26), (-80, -26), (-125, -28), (-180, -28), (-235, -28), (-280, -26), (-314, -26)]], w=.017); done(g, stitch=False)
from masks import head
def spatter(s, c, r, h, mt, M): n = tex.noise(s.S, 60, 95, 2); k = np.clip((n - .80) * 14, 0, 1) * np.clip(s.no[..., 2] * 2, 0, 1); m2 = np.clip((tex.noise(s.S, 5, 96) - .5) * 4, 0, 1)[..., None]; return c * (1 - .35 * m2) * (1 - k[..., None]) + tex.hx(0x8a8478) * k[..., None], r, h + k * 5, mt + k * .5
def mask_beak():
    g = Garment('mask_beak'); g.mats = {'hide': dict(col=0x4a3220, scan='brown_leather', m=.16, rough=.62, bump=1, wear=0xa07a50, wearing=.8, dirt=.65, dirtcol=0x140e08, stitch=0xc0a878, mottle=.3), 'dark': dict(col=0x2a1c12, scan='brown_leather', m=.12, rough=.7, stitch=0xa89068, dirt=.6), 'brass': dict(col=0x8f6f2e, rough=.38, metal=1, wear=0xd0b070, wear_metal=1, dirt=.65), 'glass': {**GLS, 'col': 0x3a4a3c, 'glass': .55}, 'thread': dict(col=0xc8b48a, rough=.9), 'grille': dict(col=0x1a120c, rough=.8), 'steel': STE}
    facepiece(g, loop(FULL), 'hide', lambda a, e: .009 + .012 * gb(a, e + 26, 26, 22) + .004 * gb(np.abs(a) - 24, e - 8, 16, 14), (0, -8), blur=.92); h = head()
    path = np.array([[0, 1.630, .150], [0, 1.632, .185], [0, 1.622, .225], [0, 1.598, .268], [0, 1.560, .308], [0, 1.512, .338], [0, 1.478, .350]]); rs = np.array([.056, .049, .040, .031, .021, .011, .003]); S_ = []; T_ = nz(np.gradient(path, axis=0))
    from scipy.interpolate import CubicSpline as CS; tt = np.linspace(0, 1, 7); f, fr = CS(tt, path), CS(tt, rs)
    for t in np.linspace(0, 1, 15): c = f(t); d = nz(f(t, 1)); up = np.cross(d, [1, 0, 0]); r = max(.0025, fr(t)); th = np.arange(22) * 2 * np.pi / 22; S_.append(np.array([c + np.array([1, 0, 0]) * np.cos(x) * r * .92 + up * np.sin(x) * r * 1.08 for x in th]))
    g.loft(S_, 'hide', rigid='head', cap=True)
    for s in (-1, 1):
        q = [f(t) + np.array([s * .012 * (1 - t) + s * .0015, 0, 0]) + np.cross(nz(f(t, 1)), [1, 0, 0]) * -max(.002, fr(t)) * 1.05 for t in np.linspace(.02, .97, 16)]; g.tube(np.array(q), .0016, 'thread', 5, 30, rigid='head', corr=.0008, pitch=.008)
        ax = nz(np.array([s * .34, .06, 1])); c = np.array([s * .038, 1.676, .170]); g.lathe(c, ax, [(.040, -.026), (.036, -.006), (.034, .002), (.0345, .009), (.031, .012), (.0285, .010), (.028, .004)], 'brass', 30, 'head'); g.lathe(c, ax, [(0, .0075), (.015, .007), (.0285, .005)], 'glass', 26, 'head')
        for k in range(6): t = .30 + .075 * k; p = f(t); d = nz(f(t, 1)); r = fr(t); sd = np.array([s, 0, 0.]); g.lathe(p + sd * r * .915 , sd, [(0, .0010), (.0030, .0010), (.0045, .0016), (.005, -.001)], 'brass', 10, 'head')
    t = .16; c = f(t); d = nz(f(t, 1)); up = np.cross(d, [1, 0, 0]); r = fr(t); th = np.arange(24) * 2 * np.pi / 24; g.strap(np.array([c + np.array([1, 0, 0]) * np.cos(x) * r * .93 + up * np.sin(x) * r * 1.09 for x in th]), .016, 'dark', closed=True, normals=np.array([np.array([1, 0, 0]) * np.cos(x) + up * np.sin(x) for x in th]), project=False, seg=24, rigid='head')
    crown(g, (180, 10), .034, 'dark'); harness(g, [[(-68, 22), (-110, 26), (-150, 18), (-180, 10)], [(68, 22), (110, 26), (150, 18), (180, 10)], [(-60, -28), (-100, -24), (-145, -8), (-180, 6)], [(60, -28), (100, -24), (145, -8), (180, 6)], [(0, 42), (0, 80), (0, 118), (0, 162)]], 'dark', w=.019); done(g)
def mask_escape():
    g = Garment('mask_escape'); g.mats = {'bag': dict(col=0xb8561c, scan='stretch_poplin', m=.2, bump=.5, rough=.5, folds=.3, wear=0xd08850, wearing=.25, dirt=.45, dirtcol=0x3a2412, mottle=.2), 'seam': dict(col=0x8a3a10, rough=.5), 'visor': dict(col=0xb8c4b8, glass=.20, rough=.1), 'elastic': dict(col=0x2a2a28, scan='hessian_230', m=.05, rough=.95), 'shell': {**PLA, 'col': 0x2a2c2d}, 'can': dict(col=0x8a8c80, rough=.45, metal=.4, wear=0xc0c0b4, dirt=.6), 'band': dict(col=0x2f5a8a, rough=.6, dirt=.5), 'grille': {**PLA, 'col': 0x2a2b2a}, 'ref': REF, 'rubber': {**RUB, 'col': 0x3a3c3c}, 'steel': STE}
    h = head(); n = 56; ph = np.linspace(-180, 180, n, endpoint=False); a = np.radians(ph); ys = [1.455, 1.470, 1.490, 1.515, 1.545, 1.580, 1.615, 1.650, 1.690, 1.730, 1.762, 1.780]; R_ = []
    for i, y in enumerate(ys):
        ring = []
        for f in a:
            d = np.array([np.sin(f), 0, np.cos(f)]); o = np.array([0, y, .045]); q = ray(h.hv, o + d * .3, -d, .3) if y > 1.56 else None; r = np.linalg.norm(q[0] - o) if q else .0; ring.append(r)
        r = np.array(ring); nk = np.where(np.cos(a) > 0, .070, .086) ; t = np.clip((y - 1.47) / .10, 0, 1); lo = np.sqrt((np.sin(a) * (.082 * (1 - t) + .118 * t)) ** 2 + (np.cos(a) * (nk * (1 - t) + (.135 * (np.cos(a) > 0) + .118 * (np.cos(a) <= 0)) * t)) ** 2); r = np.maximum(r + (.007 + .013 * np.clip((1.77 - y) / .06, 0, 1)), lo if y < 1.75 else 0) if y > 1.56 else lo
        for _ in range(3): r = np.convolve(np.r_[r[-2:], r, r[:2]], [.1, .2, .4, .2, .1], 'valid')
        r *= 1 + (.012 * np.sin(5 * a + y * 40) + .010 * np.sin(9 * a - y * 31)) * np.clip((1.78 - y) / .05, 0, 1); q = np.stack([np.sin(a) * r, 0 * a + y, .045 + np.cos(a) * r], 1); q[:, 2] -= .020 * np.clip((1.52 - y) / .06, 0, 1); R_.append(q)
    tp_ = R_[-1]; R_ += [(tp_ - tp_.mean(0)) * k_ + tp_.mean(0) + [0, u_, 0] for k_, u_ in ((.84, .012), (.58, .021), (.25, .026))]; m = len(R_); wv = (np.sin(ph[:, None] * .0) * 0); R_[0][:, 1] += .012 * np.sin(7 * a); V = np.concatenate(R_); W = np.zeros((len(V), mh.NSKIN)); t = np.clip((V[:, 1] - 1.47) / .07, 0, 1); W[:, JI['head']] = t; W[:, JI['neck']] = (1 - t); win = lambda r, i: 6 <= r <= 9 and abs(ph[i] + 3) < 66; F, uv, FV, uvv = [], [], [], []; arc = np.r_[0, np.cumsum([np.linalg.norm(q - p, axis=1).mean() for p, q in zip(R_, R_[1:])])]
    for r in range(m - 1):
        for i in range(n): j = (i + 1) % n; f = (r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i); u = [(i * .0135, arc[r]), ((i + 1) * .0135, arc[r]), ((i + 1) * .0135, arc[r + 1]), (i * .0135, arc[r + 1])]; (FV if win(r, i) else F).append(f); (uvv if win(r, i) else uv).extend(u)
    F.append(tuple((m - 1) * n + i for i in range(n))); uv += [(np.sin(x) * .03 + 5, np.cos(x) * .03) for x in a]; g.add(V, F, uv, 'bag', W=W); g.add(V, FV, uvv, 'visor', W=W); ii = [i for i in range(n) if abs(ph[i] + 3) < 66]; ii += [ii[-1] + 1]; ed = np.concatenate([R_[6][ii], np.array([R_[r][ii[-1]] for r in (7, 8, 9)]), R_[10][ii[::-1]], np.array([R_[r][ii[0]] for r in (9, 8, 7)])]); ed = resample(ed, 60, True, False); g.strap(ed, .016, 'seam', t=.003, closed=True, normals=nz((ed - [0, 1.66, .045]) * [1, .15, 1]), project=False, seg=60, lift=.0005, rigid='head')
    fz = lambda y: ray(bvh(V, np.array([f for f in F[:-1]] + FV)), [0, y, .5], (0, 0, -1), 1)[0]; c = fz(1.578); ax = nz(np.array([0, -.28, 1])); g.lathe(c, ax, [(.042, -.010), (.043, .004), (.036, .010), (.034, .014)], 'shell', 28, 'head'); cart(g, c + ax * .010, ax, .040, .050, 'can', 'band', seg=30); nr = R_[2] * .5 + R_[1] * .5; g.strap(nr + nz((nr - nr.mean(0)) * [1, 0, 1]) * .002, .022, 'elastic', t=.004, closed=True, normals=nz((nr - nr.mean(0)) * [1, 0, 1]), project=False, seg=56, rigid='neck'); k = nr[n // 2 + 4]; g.tube(np.array([k + [0, 0, .008], k + [.015, -.02, .014], k + [.010, -.055, .012]]), .003, 'elastic', 6, 8, rigid='neck')
    bk = R_[9][[n - 6 + q if n - 6 + q < n else q - 6 for q in range(12)]]; g.strap(bk + nz((bk - [0, 1.73, .045]) * [1, 0, 1]) * .002, .020, 'ref', t=.001, normals=nz((bk - [0, 1.73, .045]) * [1, 0, 1]), project=False, seg=12, rigid='head'); facepiece(g, loop(HALF), 'rubber', lambda a_, e: .008 + .014 * gb(a_, e + 26, 26, 24), (0, -26)); done(g, ('hair',), {'hood': True}, stitch=False)
def mask_goggles():
    g = Garment('mask_goggles'); g.mats = {'cloth': dict(col=0x6a4a34, scan='rough_linen', m=.12, rough=1, dirt=.7, folds=1.6, wear=0x9a7a5c, stitch=0x3a2a1e, fn=check(0x2f3a44, 0xb8a078, .032)), 'pad': dict(col=0x2a2a28, scan='knitted_fleece', m=.05, rough=1, dirt=.4), 'frame': dict(col=0x3a3832, scan='brown_leather', m=.1, rough=.6, wear=0x8a7a5a, dirt=.6), 'steel': STE, 'glass': {**GLS, 'col': 0x6a5a2a, 'glass': .5}, 'web': {**WEB, 'col': 0x4a4234}, 'shell': {**PLA, 'col': 0x3a3c3a}, 'can': {**PLA, 'col': 0x8a8270}, 'band': dict(col=0x4a6a3a, rough=.6, dirt=.5), 'grille': {**PLA, 'col': 0x2a2b2a}}
    h = head(); L = loop([(0, 12), (18, 6), (44, -4), (74, -10), (84, -30), (62, -56), (30, -66), (0, -70)], 60); fold = lambda a, e: .012 + .012 * gb(a, e + 24, 30, 26) + .0045 * np.sin(e * .42 + np.abs(a) * .11) * np.clip(np.abs(a) / 24, .25, 1) + .003 * np.sin(e * .23 - a * .13); facepiece(g, L, 'cloth', fold, (0, -28), rings=(1, .96, .9, .83, .76, .68, .6, .52, .44, .35, .26, .16, .07), edge=.006, blur=.95)
    p, d = h.strap([(78, -14), (110, -14), (150, -12), (180, -10), (210, -12), (250, -14), (282, -14)], 30, .008); g.strap(p, .070, 'cloth', normals=d, project=False, seg=30, rigid='head', t=.005, W=None); k = h.strap([(178, -16), (184, -16)], 2, .016)[0][0]
    g.lathe(k, (0, .1, -1), [(0, .012), (.012, .010), (.017, .002), (.016, -.008)], 'cloth', 12, 'head', scale=(1.3, .9))
    for s in (-1, 1): q = np.array([k + [0, 0, -.004], k + [s * .030, -.030, -.012], k + [s * .042, -.085, -.004], k + [s * .050, -.13, .006]]); g.strap(q, .036, 'cloth', normals=(0, .1, -1), project=False, seg=9, rigid='head', t=.004, w_end=.050)
    c = h.p(np.array(0.), np.array(-26.), .026, 1); ax = nz(np.array([0, -.30, 1])); g.lathe(c, ax, [(.040, -.012), (.041, .002), (.036, .008)], 'shell', 26, 'head'); cart(g, c + ax * .004, ax, .037, .020, 'can', 'band')
    for s in (-1, 1):
        ax = nz(np.array([s * .36, .04, 1])); c = np.array([s * .0375, 1.677, .166]); g.lathe(c, ax, [(.041, -.030), (.0365, -.010), (.0345, .004)], 'frame', 28, 'head', scale=(1.0, .88)); g.lathe(c, ax, [(.034, .000), (.0355, .004), (.0345, .012), (.0305, .013), (.030, .008)], 'steel', 28, 'head', scale=(1.0, .88)); g.lathe(c, ax, [(0, .0105), (.016, .010), (.030, .0085)], 'glass', 26, 'head', scale=(1.0, .88))
    g.box(np.array([0, 1.680, .184]), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), (.022, .010, .007), 'steel', .002, 'head'); harness(g, [[(44, 11), (90, 16), (135, 14), (180, 12), (225, 14), (270, 16), (316, 11)]], w=.024); done(g, stitch=False)
# ------------------------------------------------------------------------------------------------ accessories, rig, pack
def vest_hivis():
    g = over('vest_hivis'); ob = g.bv; g.base = (g.wkd.data, g.ww); g.mats = {'mesh': dict(col=0xc05a14, scan='stretch_poplin', m=.08, rough=.75, folds=1.1, stitch=0x7a3208, wear=0xe09a60, wearing=.4, dirt=.65, dirtcol=0x2a1c10, mottle=.25), 'ref': REF, 'yel': dict(col=0xb8b02a, scan='stretch_poplin', m=.08, rough=.7, dirt=.6), 'zip': dict(col=0x2a2624, rough=.5), 'card': dict(col=0xb8b4a4, rough=.4, dirt=.5)}
    g.shell(torso_only(.86, 1.50, .004), easef(.043, .04, 0, waist=.046, shoulder=.036), 'mesh', grow=.05, bend=.9, tris=2800, over=(ob, .005), pin=lambda v: np.clip((v[:, 1] - 1.44) / .04, 0, 1), seed=80, sim=False); g.bv = Multi(g.bv, ob)
    for y in (1.18, 1.02): torso_band(g, y, 'yel', .070, t=.0012); torso_band(g, y, 'ref', .044, t=.0022, lift=.002)
    for sg in (1, -1): tp = ray(g.bv, np.array([sg * .115, 1.7, .01]), (0, -1, 0))[0]; q = np.array([g.at(sg * .115, 1.21)[0], g.at(sg * .115, 1.32)[0], g.at(sg * .115, 1.42)[0], tp, g.at(sg * .115, 1.40, -1)[0], g.at(sg * .115, 1.30, -1)[0], g.at(sg * .115, 1.21, -1)[0]]); g.strap(resample(q, 24), .042, 'ref', t=.0022, lift=.002)
    zipline(g, 0, .90, 1.42, 'zip', 'mesh'); c, n = g.at(-.075, 1.34); g.patch(c, n, .07, .05, 'card', t=.003, r=.003); adone(g, size=1024)
def satchel():
    g = over('satchel'); g.mats = {'canvas': dict(col=0x6a6248, scan='rough_linen', m=.2, rough=.95, folds=.9, stitch=0xa89c70, wear=0x98906c, wearing=.5, dirt=.7), 'lea': LEA, 'web': {**WEBB, 'col': 0x4a4430}, 'metal': MET, 'paper': dict(col=0xb8ac8c, rough=.95, dirt=.4), 'tin': dict(col=0x7a8a86, rough=.4, metal=.6, dirt=.5)}
    c = np.array([.265, .845, .015]); w = np.zeros(mh.NSKIN); w[JI['hips']] = .75; w[JI['thigh_l']] = .25; A4 = ((0, 0, -1), (0, 1, 0), (1, 0, 0)); t = np.arange(26) * 2 * np.pi / 26; e = lambda v: np.sign(v) * np.abs(v) ** .45; R_ = [c + np.stack([e(np.sin(t)) * .042 * b, np.full(26, y * .24), e(np.cos(t)) * .145 * k], 1) for y, k, b in ((-.5, .3, .3), (-.5, .92, .8), (-.45, 1, 1), (-.2, 1.02, 1.12), (.1, 1.0, 1.08), (.4, .98, .95), (.5, .93, .8))]; g.loft(R_, 'canvas', rigid=w, cap=True)
    fl = [(c + np.array([-.030, .118, 0]), (-.4, 1, 0)), (c + np.array([.012, .130, 0]), (.2, 1, 0)), (c + np.array([.046, .108, 0]), (1, .5, 0)), (c + np.array([.055, .03, 0]), (1, 0, 0)), (c + np.array([.057, -.045, 0]), (1, 0, 0))]; g.strap(np.array([q for q, _ in fl]), .30, 'canvas', normals=nz(np.array([n for _, n in fl], float)), project=False, seg=14, rigid=w, t=.004, lift=.001)
    for z in (-.075, .075): q = [c + np.array([.050, .095, z]), c + np.array([.060, .03, z]), c + np.array([.062, -.045, z]), c + np.array([.058, -.082, z])]; g.strap(np.array(q), .022, 'lea', normals=(1, .1, 0), project=False, seg=10, rigid=w, t=.003, lift=.003); g.buckle(c + np.array([.062, -.052, z]), (1, 0, 0), (0, 1, 0), .022, 'metal', rigid=w)
    g.box(c + [-.004, .135, -.05], (nz(np.array([0, .1, 1.])), nz(np.array([0, 1., -.1])), (1, 0, 0)), (.10, .10, .020), 'paper', .001, w); g.lathe(c + [0, .10, .075], (.05, 1, 0), [(0, .075), (.018, .075), (.020, .070), (.020, 0)], 'tin', 18, w)
    tp = ray(g.bv, np.array([-.115, 1.7, .01]), (0, -1, 0))[0]; fr = [g.at(-.115 + .27 * f, 1.42 - .40 * f)[0] for f in np.linspace(0, 1, 9)]; bk = [g.at(-.11 + .27 * f, 1.42 - .40 * f, -1)[0] for f in np.linspace(0, 1, 9)]; q = np.array([c + [.0, .10, .13]] + fr[::-1] + [tp] + bk + [c + [.0, .10, -.13]]); g.strap(q, .038, 'web', t=.003, seg=46); c2, n = g.at(.0, 1.25); g.buckle(c2 + n * .003, n, (.27, -.40, 0), .036, 'metal'); adone(g)
def vest_cork():
    g = over('vest_cork'); g.mats = {'cork': dict(col=0xa8794a, scan='coral_mud_01', m=.12, vary=.9, bump=1, rough=.95, wear=0xd0a878, wearing=.5, dirt=.6, fn=corky), 'canvas': dict(col=0xa89e84, scan='rough_linen', m=.18, rough=.95, folds=.7, stitch=0x6a6048, dirt=.8, dirtcol=0x3a2e1c), 'web': {**WEBB, 'col': 0x8a8064}, 'rope': dict(col=0xb8a47a, scan='hessian_230', m=.02, rough=.95)}
    for z in (1, -1):
        for x in (-.093, -.031, .031, .093) if z > 0 else (-.093, -.031, .031, .093):
            for y, hh in ((1.265, .15), (1.10, .13)): c, n = g.at(x, y, z); n = nz(n * [.5, 0, 1]); m = nz(np.array([0, 1, 0])); g.box(c + n * .026, (np.cross(m, n), m, n), (.054, hh, .040), 'cork', .007)
    for y in (1.345, 1.182, 1.028): torso_band(g, y, 'canvas', .034, t=.004, lift=.003); 
    for y in (1.265, 1.10):
        for z in (1, -1): q = []; [q.append((lambda s: s[0] + nz(s[1] * [.5, 0, 1]) * .049)(g.at(x, y, z))) for x in np.linspace(-.118, .118, 9)]; g.strap(np.array(q), .026, 'web', normals=(0, 0, z), project=False, seg=12, t=.003)
    for sg in (1, -1): tp = ray(g.bv, np.array([sg * .095, 1.7, .01]), (0, -1, 0))[0]; q = np.array([g.at(sg * .09, 1.34)[0] + [0, 0, .02], g.at(sg * .095, 1.42)[0], tp, g.at(sg * .095, 1.41, -1)[0], g.at(sg * .09, 1.34, -1)[0] - [0, 0, .02]]); g.strap(resample(q, 18), .060, 'canvas', t=.006, lift=.004)
    c, n = g.at(0, 1.182); g.tube(np.array([c + n * .012 + [-.03, 0, 0], c + n * .024 + [-.012, .012, 0], c + n * .030, c + n * .024 + [.012, .012, 0], c + n * .012 + [.03, 0, 0]]), .0045, 'rope', 8, 14)
    for a in (-1, 1): g.tube(np.array([c + n * .028, c + n * .040 + [a * .012, -.05, .012], c + n * .036 + [a * .020, -.12, .020]]), .0042, 'rope', 7, 10)
    adone(g)
def corky(s, c, r, h, mt, M): n = tex.noise(s.S, 130, 17, 2); k = np.clip((n - .62) * 8, 0, 1); m2 = np.clip((tex.noise(s.S, 60, 18, 2) - .66) * 10, 0, 1); return c * (1 - .25 * k[..., None]) * (1 - .22 * m2[..., None]), r, h - k * 2 - m2 * 2, mt
def key_ring():
    g = over('key_ring'); g.mats = {'lea': LEA, 'metal': MET, 'steel': STE, 'brass': dict(col=0x9a7a34, rough=.4, metal=1, wear=0xd0b878, dirt=.5), 'tag': dict(col=0x9a2a1c, rough=.5, dirt=.4), 'tag2': dict(col=0xc8c0a4, rough=.6, dirt=.5)}
    torso_band(g, .985, 'lea', .036, t=.004, lift=.002); c, n = g.at(0, .985); g.box(c + n * .010, ((1, 0, 0), (0, 1, 0), n), (.046, .042, .006), 'metal', .002); s = g.at(0, .985, .02, axis=(1, 0, -.35)); o = s[0] + s[1] * .012; g.box(o - [0, .018, 0], (nz(np.cross([0, 1, 0], s[1])), (0, 1, 0), s[1]), (.026, .075, .010), 'lea', .003); w = np.zeros(mh.NSKIN); w[JI['hips']] = 1; k = o + s[1] * .046 - [0, .105, 0]; a = nz(np.cross([0, 1, 0], s[1])); th = np.linspace(0, 2 * np.pi, 28, endpoint=False); g.tube(np.stack([k + a * np.cos(t) * .058 + np.array([0, 1, 0]) * np.sin(t) * .058 for t in th]), .0032, 'steel', 8, 36, closed=True, rigid=w)
    rg = np.random.default_rng(4)
    for i in range(13):
        t = -np.pi / 2 + (i - 6) * .19; b = k + a * np.cos(t) * .058 + np.array([0, 1, 0]) * np.sin(t) * .058 + s[1] * (.004 * ((i % 3) - 1)); d = nz(a * np.cos(t) * .35 + np.array([0, -1, 0])); p = nz(np.cross(d, s[1])); m = ('steel', 'brass', 'metal')[i % 3]; L = rg.uniform(.045, .080); nn = nz(s[1] + p * rg.uniform(-.5, .5)); p = nz(np.cross(d, nn)); g.lathe(b + d * .012, nn, [(.005, .0012), (.0115, .0012), (.012, -.0012), (.005, -.0012)], m, 14, w); g.box(b + d * (.022 + L / 2), (p, d, nn), (.0055, L, .0028), m, .0008, w); g.box(b + d * (.018 + L) + p * .006, (p, d, nn), (.011, .012, .0026), m, .0007, w)
        if i in (3, 9): g.lathe(b + d * .046 + nn * .003, nn, [(0, .001), (.013, .001), (.0135, -.0012)], 'tag' if i == 3 else 'tag2', 16, w)
    adone(g, size=512)
def umbrella():
    g = over('umbrella'); g.mats = {'silk': dict(col=0x1f2226, scan='stretch_poplin', m=.08, rough=.6, folds=1.4, dirt=.5, wear=0x55585c, fn=pleat), 'wood': dict(col=0x6a4222, scan='wood_table_worn', m=.1, rough=.4, wear=0xa87a4a, dirt=.4), 'steel': STE, 'lea': LEA, 'metal': MET}
    torso_band(g, .985, 'lea', .032, t=.004, lift=.002); w = np.zeros(mh.NSKIN); w[JI['hips']] = 1; s = g.at(0, .985, .0, axis=(-1, 0, .1)); o = s[0] + s[1] * .040; ax = nz(np.array([-.02, .86, .50])); at = lambda d: o + ax * d; sd = nz(np.cross(ax, [1, 0, 0]))
    g.lathe(at(0), ax, [(0, .10), (.012, .10), (.018, .085), (.021, .04), (.022, -.10), (.020, -.28), (.014, -.46), (.008, -.54), (.0045, -.545), (.0045, -.575), (.003, -.61), (0, -.612)], 'silk', 20, w); g.lathe(at(0), ax, [(0, -.545), (.006, -.546), (.0055, -.575), (.0032, -.612), (0, -.614)], 'steel', 12, w); g.tube(np.array([at(.09), at(.17), at(.215) , at(.245) + sd * -.018, at(.235) + sd * -.045, at(.200) + sd * -.055]), .0075, 'wood', 10, 20, rigid=w); g.lathe(at(.098), ax, [(.0095, .010), (.0105, .008), (.0105, -.006), (.009, -.008)], 'steel', 14, w)
    for d in (.02, -.20): th = np.arange(14) * 2 * np.pi / 14; a = nz(np.cross(ax, [0, 1, 0])); b = np.cross(ax, a); g.strap(np.array([at(d) + (a * np.cos(t) + b * np.sin(t)) * .0225 for t in th]), .016, 'lea', closed=True, normals=np.array([a * np.cos(t) + b * np.sin(t) for t in th]), project=False, seg=14, rigid=w, t=.003)
    g.strap(np.array([s[0] + s[1] * .006, s[0] + s[1] * .016 - [0, .02, 0], at(.02) - s[1] * .022]), .024, 'lea', normals=nz(np.array([[0, 1, .2], [0, 1, .2], [0, 1, .2]])), project=False, seg=6, rigid=w, t=.004); adone(g, size=512)
def pleat(s, c, r, h, mt, M): u, v = uvm(s); k = np.abs(np.sin((u * 60 + v * 14) * np.pi / 2)); return c * (.6 + .5 * k)[..., None], r, h + k * 7, mt
def rig_apron():
    g = over('rig_apron'); g.mats = {'hide': dict(col=0x7a5530, scan='brown_leather', m=.3, rough=.78, bump=1, stitch=0xd0b888, wear=0xb08f64, wearing=.7, dirt=.75, dirtcol=0x1c130a, mottle=.3), 'web': {**WEBB, 'col': 0x4a4430}, 'metal': MET, 'steel': STE, 'wood': dict(col=0x9a7244, scan='wood_table_worn', m=.1, rough=.6), 'red': dict(col=0x9a2a1c, rough=.45), 'tape': dict(col=0xb8a030, rough=.5, dirt=.5)}
    c, n = g.at(0, 1.27); g.patch(c, n, .23, .22, 'hide', t=.006, r=.012, nu=6, nv=6); c, n = g.at(0, .985); n = np.array([0, 0, 1.]); g.patch(c, n, .31, .36, 'hide', t=.007, r=.02, nu=9, nv=9, follow=.45)
    for sg in (1, -1): tp = ray(g.bv, np.array([sg * .10, 1.7, .01]), (0, -1, 0))[0]; g.strap(resample(np.array([g.at(sg * .10, 1.36)[0], g.at(sg * .10, 1.42)[0], tp, g.at(sg * .085, 1.40, -1)[0], g.at(sg * -.02, 1.22, -1)[0], g.at(sg * -.13, 1.06, -1)[0]]), 24), .032, 'web', t=.003, lift=.004); c, n = g.at(sg * .10, 1.355); g.lathe(c + n * .010, n, [(0, .003), (.007, .002), (.008, -.002)], 'metal', 12)
    torso_band(g, 1.055, 'web', .036, t=.004, lift=.008); c, n = g.at(0, 1.27); g.patch(c + [.04, .02, 0], n, .10, .10, 'hide', t=.012, bulge=.008)
    for i, x in enumerate((.02, .045, .068)): c, n = g.at(x, 1.33); g.lathe(c + n * .016, (0, 1, 0), [(0, .040), (.005, .038), (.006, .02), (.005, -.02), (.0025, -.024), (.0025, -.06)], ('red', 'wood', 'steel')[i], 10)
    for x, w_, m in ((-.095, .10, 0), (.0, .075, 1), (.095, .10, 0)): c, n = g.at(x, .945); n = nz(n * [.6, 0, 1]); g.pocket(c + n * .006, n, w_, .125, 'hide', bulge=.020, flap=False, nu=4, nv=4, follow=.4)
    c, n = g.at(-.095, 1.0); g.lathe(c + n * .024, (.05, 1, 0), [(0, .055), (.010, .055), (.011, .045), (.009, .0), (.009, -.06)], 'wood', 12); c, n = g.at(.095, .985); g.box(c + n * .026, ((1, 0, 0), (0, 1, 0), n), (.055, .055, .022), 'tape', .005); c, n = g.at(.0, .99); g.lathe(c + n * .024 + [-.012, 0, 0], (0, 1, 0), [(0, .05), (.0035, .048), (.0035, -.04)], 'steel', 8); g.lathe(c + n * .024 + [.012, 0, 0], (0, 1, 0), [(0, .038), (.004, .037), (.0045, -.04)], 'red', 8); adone(g, 'rig')
def backpack_basket():
    g = over('backpack_basket'); g.mats = {'wick': dict(col=0x9a7440, scan='palm_bark', m=.1, vary=.6, rough=.8, bump=.4, wear=0xcaa468, wearing=.6, dirt=.7, dirtcol=0x2a1a0c, fn=weave(), hs=.8), 'rim': dict(col=0x7a5528, scan='wood_table_worn', m=.1, rough=.7, wear=0xb8935c, dirt=.6), 'lea': LEA, 'web': WEBB, 'metal': MET, 'cloth': dict(col=0x7a3a30, scan='rough_linen', m=.1, rough=1, folds=1.4, dirt=.5, fn=check(0xb8a888, 0x4a2a24, .03)), 'wood': dict(col=0x6a4a28, scan='wood_table_worn', m=.12, rough=.7, dirt=.6)}
    z0 = g.at(0, 1.25, -1)[0][2] - .010; R_ = [(0, .72, .74), (.02, .80, .82), (.15, .86, .88), (.4, .95, .98), (.65, 1.0, 1.04), (.85, .96, .98), (1, 1.02, 1.05)]; c, bv = packbase(g, 'wick', (.34, .44, .23), 1.215, z0, R_, p=.62)
    t = np.arange(26) * 2 * np.pi / 26; e = lambda v: np.sign(v) * np.abs(v) ** .62; rim = lambda y, k: c + np.stack([e(np.cos(t)) * .17 * k * 1.02, np.full(26, y), e(np.sin(t)) * .115 * k * 1.05], 1); g.tube(rim(.222, 1.0), .012, 'rim', 8, 44, closed=True, rigid=BK, corr=.0022, pitch=.014); g.tube(rim(.02, .995), .006, 'rim', 6, 44, closed=True, rigid=BK); g.tube(rim(-.205, .80), .010, 'rim', 8, 44, closed=True, rigid=BK, corr=.002, pitch=.014)
    R2 = [c + np.stack([e(np.cos(t)) * .160 * k * (1 + .05 * np.sin(5 * t + y * 60)), np.full(26, y) + .010 * np.sin(3 * t + k * 5), e(np.sin(t)) * .108 * k * (1 + .06 * np.sin(4 * t))], 1) for y, k in ((.205, 1.0), (.232, .98), (.258, .82), (.272, .5), (.276, .12))]; g.loft(R2, 'cloth', rigid=BK, cap=True)
    for sg in (1, -1):
        g.tube(np.array([c + [sg * .13, -.235, -.055], c + [sg * .13, -.235, .055]]), .010, 'wood', 8, 6, rigid=BK); st = np.array([c + [sg * .085, .275, .10], c + [sg * .085, .292, .0], c + [sg * .085, .262, -.095], c + [sg * .085, .20, -.135], c + [sg * .085, .09, -.134], c + [sg * .085, .03, -.130]]); g.strap(st, .024, 'lea', normals=nz(np.array([[0, .6, 1], [0, 1, 0], [0, .8, -.6], [0, .1, -1], [0, 0, -1], [0, 0, -1.]])), project=False, rigid=BK, t=.003, lift=.004, seg=18); g.buckle(c + [sg * .085, .085, -.139], (0, 0, -1), (0, 1, 0), .024, 'metal', rigid=BK)
    shoulder_straps(g, 'lea', .045, 'lea', y1=1.07, buck='metal'); q = c + [-.19, -.06, .01]; g.lathe(q, (0, 1, 0), [(0, .10), (.012, .10), (.013, .085), (.034, .075), (.036, .068), (.036, -.07), (.030, -.078), (0, -.078)], 'metal', 20, BK); adone(g, 'backpack')
ALL = 'coat_oilskin uniform_caretaker vest_quilted poncho coat_lab cardigan robe_hotel gloves_fingerless gloves_welder gloves_mitts boots_wellington boots_slippers boots_clogs miner_helmet rain_hat ear_defenders watch_cap flat_cap mask_welder mask_beak mask_escape mask_goggles vest_hivis satchel vest_cork key_ring umbrella rig_apron backpack_basket'.split()
if __name__ == '__main__':
    import time, traceback
    for k in (sys.argv[1:] if sys.argv[1:] != ['all'] else ALL):
        t = time.time()
        try: globals()[k](); print('OK', k, round(time.time() - t), 's', flush=True)
        except Exception: traceback.print_exc(); print('FAIL', k, flush=True)
