"""Armour: soft and hard vests, a flak jacket, a riot suit, three helmets, and the pieces between. Plain cloth and plate, no badges. Built with the same tools as gear.py."""
import sys
import numpy as np
from gear import *
from suits import trousers, flap, cuffs, top, bottom, SKINS, FULL as BODY
from masks import GLS
_dome = dome
def dome(g, mat, prof, lift=None, **k): return _dome(g, mat, prof, lift=lift or (lambda a, e: 0. * a), **k)
HC, HR = (0, 1.70, .030), dict(rx=.124, ry=.120, rz=.162)      # clears the hair of both bodies
_done = Garment._shell_done
def _shell_done(g, *a):
    """trims take their weights from whichever layer they sit on, not from the last one made"""
    p = _done(g, *a); L = [(q.V, q.W) for q in g.shells]; g.wkd = cKDTree(np.concatenate([v for v, _ in L])); g.ww = np.concatenate([w for _, w in L]); return p
Garment._shell_done = _shell_done
class Multi:
    """several surfaces read as one"""
    def __init__(s, *b): s.b = b
    def ray_cast(s, *a): return min((q.ray_cast(*a) for q in s.b), key=lambda h: 9 if h[0] is None else h[3])
    def find_nearest(s, *a): return min((q.find_nearest(*a) for q in s.b), key=lambda h: 9 if h[0] is None else h[3])
handpin = lambda v: np.clip((v[:, 1] - 1.49) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .06) * .8
def torso_only(lo=.89, hi=1.52, cut=.0): u = P[JI['upperarm_l']] - [.018, 0, 0]; return lambda c: (c[:, 1] > lo) & (c[:, 1] < hi) & ((np.abs(c[:, 0]) - u[0] + cut) * .8 + (c[:, 1] - u[1]) * .6 < 0)
def sleeves(g, mat, w=.05, r0=.012, r1=.018, d=-.012, t=.004): g.body = bvh(A, BF); wrist_cuff(g, mat, w, r0, r1, d, t=t)
SHIRT = dict(col=0x6a6f66, scan='terlenka', m=.2, rough=.92, folds=.7, stitch=0x8a8e82, wear=0x8f9488, dirt=.5); TROU = dict(col=0x3a3b34, scan='denim_fabric', m=.35, rough=.92, stitch=0x62635a, wear=0x77776a, wearing=.5, dirt=.75, dirtcol=0x3a2f20)
NYL = dict(col=0x2c2f31, scan='stretch_poplin', m=.12, rough=.78, folds=.35, stitch=0x55595a, wear=0x6b6f6e, wearing=.5, dirt=.5); PLT = dict(col=0x1d2021, rough=.5, wear=0x83837a, wearing=1.1, dirt=.55, dust=.4, fn=scuff); WB = {**WEBB, 'col': 0x26282a}
def under(g, shirt='shirt', tr=3000, ez=None):
    """shirt and trousers below"""
    trousers(g, 'trouser', None, cargo='trouser', tris=tr); tb = g.tb = g.bv
    g.shell(top(.90), ez or easef(.014, .021, 0, cuff=.010, waist=.014, shoulder=.012), shirt, grow=.07, bend=.7, tris=4000, over=(tb, .004), pin=handpin, seed=71); g.sb = g.bv; sleeves(g, shirt, .045, .010, .015); return g.sb
def straps(g, mat, w=.055, x=.10, t=.008, lift=.004, y=1.40):
    """over the shoulder, front to back"""
    for sg in (1, -1):
        tp = max((k[0] for k in (ray(b, np.array([sg * x, 1.8, .01]), (0, -1, 0)) for b in (g.bv, g.sb)) if k), key=lambda v: v[1]); q = np.array([g.at(sg * x * .95, y - .06)[0], g.at(sg * x, y)[0], tp, g.at(sg * x, y, -1)[0], g.at(sg * x * .95, y - .06, -1)[0]]); g.strap(resample(q, 20), w, mat, t=t, lift=lift)
def plate(g, x, y, w, h, mat, z=1, t=.018, bulge=.012, r=.03, **k): c, n = g.at(x, y, z); n = nz(n * [.35, .15, 1]); g.patch(c, n, w, h, mat, t=t, bulge=bulge, r=r, nu=7, nv=7, **k); return c, n
def side_wrap(g, y, mat, w=.05, t=.005): torso_band(g, y, mat, w, t=t, lift=.004)

# ------------------------------------------------------------------------------------------------ bodies
def vest_soft():
    g = Garment('vest_soft'); g.mats = {'shirt': {**SHIRT, 'col': 0x7d8894}, 'trouser': {**TROU, 'col': 0x34363b}, 'nyl': NYL, 'web': WB, 'edge': {**WB, 'col': 0x1b1d1e}, 'hook': dict(col=0x1a1b1c, scan='curly_teddy_natural', m=.05, rough=1), 'metal': MET}
    sb = under(g); g.shell(torso_only(.93, 1.50, .010), easef(.036, .03, 0, waist=.034, shoulder=.026), 'nyl', grow=.02, bend=6, tris=3400, sim=False, over=(sb, .008), smooth=10, hem=.02)
    torso_band(g, .945, 'edge', .024, t=.004, lift=.002); plate(g, 0, 1.23, .27, .33, 'nyl', t=.010, bulge=.006); plate(g, 0, 1.23, .29, .36, 'nyl', z=-1, t=.010, bulge=.006); side_wrap(g, 1.06, 'web', .055); side_wrap(g, 1.17, 'web', .055); straps(g, 'nyl', .06, .105, t=.009)
    for sg in (1, -1):
        for y in (1.06, 1.17): c, n = g.at(sg * .115, y); g.patch(c, n, .055, .048, 'hook', t=.010, r=.006, lift=.004, nu=3, nv=2)
        c, n = g.at(sg * .10, 1.385); g.patch(c, n, .05, .045, 'hook', t=.012, r=.006, lift=.004, nu=3, nv=2)
    c, n = g.at(-.075, 1.27); g.pocket(c, n, .10, .10, 'nyl', bulge=.012, snap='metal'); c, n = g.at(.075, 1.275); g.patch(c, n, .10, .035, 'hook', t=.016, r=.004); g.collar('shirt', h=.045, y=1.505, r=(.080, .082), flare=.05, gap=.12); g.finish(1024, 'body', SKINS + ('forearms',))
def vest_plate():
    g = Garment('vest_plate'); g.mats = {'shirt': {**SHIRT, 'col': 0x57594a}, 'trouser': {**TROU, 'col': 0x4a4636}, 'car': {**NYL, 'col': 0x4b4a38, 'stitch': 0x77755c, 'wear': 0x86846c}, 'web': {**WEBB, 'col': 0x55533f}, 'mesh': dict(col=0x2a2b25, scan='scuba_suede', m=.05, rough=1), 'metal': MET, 'plast': PLA, 'mag': dict(col=0x2a2c2d, rough=.55, metal=.4, wear=0x77756c, wearing=.8)}
    sb = under(g); g.shell(torso_only(1.02, 1.47, .030), easef(.030, .03, 0, waist=.030, shoulder=.022), 'mesh', grow=.02, bend=6, tris=2600, sim=False, over=(sb, .008), smooth=10, hem=.018)
    for z in (1, -1): plate(g, 0, 1.235, .275, .355, 'car', z=z, t=.036, bulge=.012, r=.045, taper=.12)
    side_wrap(g, 1.115, 'car', .13, t=.012); straps(g, 'car', .062, .10, t=.014, lift=.006)
    for z in (1, -1):
        for y in (1.10, 1.145, 1.19, 1.235, 1.28, 1.325): q = np.array([(lambda s: s[0] + nz(s[1] * [.35, .15, 1]) * .041)(g.at(x, y, z)) for x in np.linspace(-.122, .122, 9)]); g.strap(q, .022, 'web', normals=(0, 0, z), project=False, seg=12, t=.002)
    for x in (-.085, 0, .085):
        c, n = g.at(x, 1.135); n = nz(n * [.35, .1, 1]); up = np.array([0, 1., 0]); rt = nz(np.cross(up, n)); up = np.cross(n, rt); q = c + n * .062; g.box(q, (rt, up, n), (.074, .125, .036), 'car', .009); g.box(q + up * .066 + n * .002, (rt, up, n), (.060, .030, .022), 'mag', .004); g.strap(np.array([q + n * .019 + up * .02, q + n * .021 + up * .06, q + up * .085 + n * .004, q - n * .018 + up * .075]), .026, 'web', project=False, t=.003, normals=n)
    c, n = g.at(.075, 1.345); n = nz(n * [.35, .15, 1]); g.box(c + n * .058, (nz(np.cross([0, 1, 0], n)), (0, 1, 0), n), (.060, .085, .028), 'car', .008); c, n = g.at(0, 1.05, -1); g.box(c + n * .05, ((-1, 0, 0), (0, 1, 0), (0, 0, -1)), (.17, .11, .05), 'car', .014)
    for sg in (1, -1): c, n = g.at(sg * .10, 1.40); g.buckle(c + n * .020, n, (1, 0, 0), .03, 'plast')
    tp = g.at(0, 1.44, -1); g.tube(np.array([tp[0] + [-.045, -.01, -.03], tp[0] + [-.04, .02, -.05], tp[0] + [.04, .02, -.05], tp[0] + [.045, -.01, -.03]]), .008, 'web', 8, 14); g.collar('shirt', h=.045, y=1.505, r=(.080, .082), flare=.04, gap=.1); g.finish(1024, 'body', SKINS + ('forearms',))
def blocks(p=.075):
    def fn(s, c, r, h, mt, M): x = np.indices((s.S, s.S)) / s.ppm; k = np.minimum(np.abs((x[0] / p) % 1 - .5), np.abs((x[1] / p) % 1 - .5)); ln = np.exp(-(((.5 - np.maximum(np.abs((x[0] / p) % 1 - .5), np.abs((x[1] / p) % 1 - .5)))) / .06) ** 2); return c * (1 - .35 * ln[..., None]), r, h - ln * 7 + k * 3, mt
    return fn
def flak_jacket():
    g = Garment('flak_jacket'); g.mats = {'shirt': {**SHIRT, 'col': 0x5c5a42}, 'trouser': {**TROU, 'col': 0x4a4a36}, 'canvas': dict(col=0x565a3e, scan='rough_linen', m=.2, rough=.94, bump=.9, stitch=0x82856a, wear=0x969474, wearing=.6, dirt=.65, dirtcol=0x3a2f20, fn=blocks(), hs=.8), 'plain': dict(col=0x4e5238, scan='rough_linen', m=.2, rough=.94, stitch=0x82856a, wear=0x969474, dirt=.6), 'web': {**WEBB, 'col': 0x4a4a34}, 'metal': MET, 'zip': dict(col=0x2a2722, rough=.5)}
    sb = under(g); puff = lambda V, V0: V + nz((V - [0, 0, .02]) * [1, 0, 1]) * (np.abs(np.sin((V0[:, 1:2] - .90) / .15 * np.pi)) * .008)
    g.shell(torso_only(.86, 1.515, .006), easef(.052, .044, 0, waist=.050, shoulder=.042), 'canvas', grow=.02, bend=8, tris=4000, sim=False, over=(sb, .010), warp=puff, smooth=8, hem=.025); torso_band(g, .875, 'plain', .036, t=.006, lift=.003); zipline(g, 0, .88, 1.46, 'zip', 'web'); q = np.array([g.at(.02, y)[0] for y in np.linspace(.88, 1.47, 18)]); g.strap(q, .062, 'plain', t=.007, lift=.004)
    for y in (.93, 1.07, 1.21, 1.35, 1.44): c, n = g.at(.026, y); g.stud(c, n, 'metal', .008, lift=.013)
    for sg in (1, -1):
        c, n = g.at(sg * .125, .985); g.pocket(c, n, .15, .15, 'plain', bulge=.020, snap='metal'); c, n = g.at(sg * .115, 1.31); g.pocket(c, n, .105, .11, 'plain', bulge=.014, snap='metal')
        for dx, dy in ((.0, 0), (.0, .055)): c, n = g.at(sg * (.150), 1.10 + dy); g.patch(c, n, .05, .03, 'web', t=.006, r=.004, nu=2, nv=2)
        s = 'l' if sg > 0 else 'r'; u = P[JI[f'upperarm_{s}']]; a = nz(np.array([sg * .55, .80, .05])); h = ray(g.bv, u + a * .35, -a, .5); _, ax = limb(s, 'upperarm', 'forearm', 0)
        if h: g.patch(h[0] + ax * .005, a, .17, .15, 'plain', t=.018, bulge=.010, r=.04, up=-ax, nu=6, nv=6)
    g.collar('plain', h=.085, y=1.495, r=(.112, .114), flare=.10, gap=.14, t=.018, front=.006); g.collar('shirt', h=.045, y=1.50, r=(.080, .082)); g.finish(1024, 'body', SKINS + ('forearms',))
def shell_limb(g, s, a, b, f, mat, w, h, t, out, bv=None):
    """a hard shell on one face of a limb"""
    q, ax = limb(s, a, b, f); d = nz(np.array(out, float)); k = ray(bv or g.bv, q + d * .3, -d, .45)
    if k: g.patch(k[0], d, w, h, mat, t=t, bulge=.014, r=.03, up=-ax, nu=6, nv=6)
def suit_riot():
    g = Garment('suit_riot'); g.mats = {'shirt': {**SHIRT, 'col': 0x23262a, 'stitch': 0x43474b, 'wear': 0x5a5e62}, 'trouser': {**TROU, 'col': 0x212327, 'stitch': 0x43474b, 'wear': 0x565a60}, 'pad': dict(col=0x2a2d31, scan='scuba_suede', m=.1, rough=.95, stitch=0x4d5257, dirt=.6), 'shell': {**PLT, 'col': 0x16181a}, 'web': WB, 'buckle': PLA, 'metal': MET}
    sb = under(g, ez=easef(.018, .024, 0, cuff=.012, waist=.018, shoulder=.014)); g.shell(torso_only(.95, 1.50, .012), easef(.040, .034, 0, waist=.038, shoulder=.030), 'pad', grow=.02, bend=6, tris=3000, sim=False, over=(sb, .008), smooth=10, hem=.02); g.bv = Multi(g.bv, g.sb, g.tb)
    for z in (1, -1):
        for y, w, h in ((1.36, .30, .17), (1.215, .285, .12), (1.09, .265, .12)): plate(g, 0, y, w, h, 'shell', z=z, t=.022, bulge=.016, r=.03)
    for y in (1.09, 1.215): side_wrap(g, y, 'web', .036, t=.005)
    straps(g, 'pad', .07, .105, t=.012); torso_band(g, .965, 'web', .045, t=.006, lift=.004); c, n = g.at(0, .965); g.buckle(c + n * .012, n, (1, 0, 0), .04, 'buckle'); plate(g, 0, .845, .16, .13, 'pad', t=.016, bulge=.010, taper=.35)
    for s, sg in (('l', 1), ('r', -1)):
        up = nz(np.array([sg * .62, .78, .06])); u = P[JI[f'upperarm_{s}']]; h = ray(g.bv, u + up * .35, -up, .5); _, ax = limb(s, 'upperarm', 'forearm', 0)
        if h: g.patch(h[0] + ax * .012, up, .17, .17, 'shell', t=.022, bulge=.020, r=.06, up=-ax, nu=7, nv=7)
        shell_limb(g, s, 'upperarm', 'forearm', .62, 'shell', .105, .13, .016, (sg * .85, .30, -.25)); shell_limb(g, s, 'forearm', 'hand', .05, 'shell', .10, .11, .022, (sg * .35, -.05, -1)); shell_limb(g, s, 'forearm', 'hand', .55, 'shell', .095, .17, .016, (sg * .55, .15, -.75))
        for a, b, f in (('upperarm', 'forearm', .55), ('forearm', 'hand', .42), ('forearm', 'hand', .72)): q, ax = limb(s, a, b, f); g.ring(q, ax, .024, 'web', t=.004, seg=20, rmax=.14)
        for y, w, h, t in ((.72, .135, .20, .018), (.515, .125, .13, .028), (.31, .115, .27, .020)): c, n = g.at(sg * .155 + sg * .012 * (y < .6), y, 1); g.patch(c, nz(n * [.6, .2, 1]), w, h, 'shell', t=t, bulge=.016, r=.03, nu=6, nv=6)
        c, n = side_pt(g, s, .72); g.patch(c, n, .13, .19, 'shell', t=.016, bulge=.010, r=.03, nu=5, nv=5)
        for y in (.76, .66, .45, .37, .24): g.ring((sg * (.150 + .02 * (y < .5)), y, .02), (0, 1, 0), .026, 'web', t=.004, seg=22, rmax=.17)
    g.collar('pad', h=.075, y=1.495, r=(.108, .110), flare=.06, gap=.10, t=.016, front=.004); g.finish(1024, 'body', BODY)

# ------------------------------------------------------------------------------------------------ heads
def E_(k=1.0, **q): r = {**HR, **q}; return lambda a, e, k2=1.0: np.array(HC) + direc(float(a), float(e)) * np.array([r['rx'], r['ry'], r['rz']]) * k * k2
def chin(g, mat, cup=None, w=.014, x=.116, y0=1.705):
    for s in (-1, 1): q = np.array([[s * x, y0, .045], [s * .102, 1.64, .042], [s * .083, 1.58, .062], [s * .045, 1.545, .10], [0, 1.535, .115]]); g.strap(q, w, mat, normals=nz(q - [0, 1.62, .03]), project=False, rigid='head'); q = np.array([[s * x, y0 - .005, -.05], [s * .097, 1.64, .0], [s * .086, 1.59, .055]]); g.strap(q, w * .9, mat, normals=nz(q - [0, 1.62, .03]), project=False, rigid='head')
def helmet_steel():
    g = G('helmet_steel'); g.headlike = True; g.mats = {'shell': dict(col=0x4a4e38, rough=.72, wear=0x8a8a80, wearing=.9, wear_metal=.8, dirt=.7, dust=.5, fn=scuff, mottle=.2), 'lea': LEA, 'web': {**WEBB, 'col': 0x55523c}, 'metal': MET, 'net': dict(col=0x3a3a2a, scan='hessian_230', m=.03, rough=1), 'band': dict(col=0x2c2620, scan='rubber' if 0 else 'brown_leather', m=.08, rough=.9)}
    az = np.linspace(-180, 180, 56, endpoint=False); lo = lambda a: 6 - 7 * np.clip(-np.cos(np.radians(a)) + .1, 0, 1) - 6 * np.sin(np.radians(a)) ** 2 * (np.cos(np.radians(a)) < .3); dome(g, 'shell', lo, thick=.005, n=56, c=HC, **HR); l = lo(az); b = np.array(HC) + direc(az, l) * [HR['rx'], HR['ry'], HR['rz']]; o = nz(direc(az, 0 * az)); w = (.013 + .020 * np.clip(np.cos(np.radians(az)), 0, 1) ** 3 + .012 * np.clip(-np.cos(np.radians(az)), 0, 1) ** 2)[:, None]; dn = np.array([0, -1., 0]); up = np.array([0, 1., 0])
    g.loft([b + up * .010, b + o * w * .35 + up * .002, b + o * w * .8 - up * w * .30, b + o * w - up * w * .42, b + o * w * .96 - up * (w * .42 + .003), b + o * w * .5 - up * (w * .2 + .003), b - o * .006 - up * .002], 'shell', rigid='head', hard=True)
    E = E_(1.012); g.tube(np.array([E(a, lo(np.array(float(a))) + 10) for a in np.linspace(-180, 180, 40, endpoint=False)]), .0055, 'band', 6, 48, closed=True, rigid='head')
    for i in range(12):
        a = i * 30.; q = np.array([E(a + (k % 2) * 15, 16 + k * 9, 1.0) for k in range(8)]); g.tube(q, .0013, 'net', 5, 14, rigid='head'); q = np.array([E(a - (k % 2) * 15, 16 + k * 9, 1.0) for k in range(8)]); g.tube(q, .0013, 'net', 5, 14, rigid='head')
    p = E(28, 17, 1.02); d = direc(28., 17.); g.box(p, (nz(np.cross([0, 1, 0], d)), nz(np.cross(d, np.cross([0, 1, 0], d))), d), (.055, .022, .010), 'net', .003, 'head'); chin(g, 'lea', x=.119); hdone(g, stitch=False)
def helmet_ballistic():
    g = G('helmet_ballistic'); g.headlike = True; g.mats = {'shell': dict(col=0x3c3f36, rough=.88, scan='fabric_leather_01', m=.2, bump=.5, wear=0x7f7f72, wearing=.8, dirt=.55, dust=.4, mottle=.1), 'plast': {**PLA, 'col': 0x1c1e1e}, 'web': {**WEBB, 'col': 0x33352c}, 'foam': dict(col=0x222422, scan='knitted_fleece', m=.05, rough=1), 'velc': dict(col=0x2e3029, scan='curly_teddy_natural', m=.05, rough=1), 'metal': MET}
    low = lambda a: 12 - 26 * np.clip(-np.cos(np.radians(a)) * 1.2 + .35, 0, 1) + 10 * np.exp(-((np.abs(((np.asarray(a, float) + 180) % 360) - 180) - 88) / 20.) ** 2); dome(g, 'shell', low, thick=.010, n=60, c=HC, **{**HR, 'rx': .128, 'rz': .165, 'ry': .121}); az = np.linspace(-180, 180, 60, endpoint=False); E = E_(1, rx=.128, rz=.165, ry=.121); g.tube(np.array([E(a, float(low(a)) - .3, .985) for a in az]), .0048, 'plast', 7, 60, closed=True, rigid='head', smooth=False)
    for s in (-1, 1):
        q = np.array([E(s * a, 25 - 5 * (a - 60) / 70, 1.012) for a in np.linspace(52, 132, 14)]); g.strap(q, .024, 'plast', normals=nz(q - np.array(HC)), project=False, t=.007, rigid='head', seg=14); q2 = np.array([E(s * a, 25 - 5 * (a - 60) / 70, 1.055) for a in np.linspace(58, 126, 10)]); g.strap(q2, .009, 'plast', normals=nz(q2 - np.array(HC)), project=False, t=.003, rigid='head', seg=10)
        for a in (60, 128): p = E(s * a, 25 - 5 * (a - 60) / 70, 1.05); d = direc(float(s * a), 20.); g.lathe(p, d, [(0, .003), (.004, .0025), (.0045, -.002)], 'metal', 10, 'head')
        p = E(s * 95, 50, 1.004); d = direc(s * 95., 50.); g.box(p, (nz(np.cross([0, 1, 0], d)), nz(np.cross(d, np.cross([0, 1, 0], d))), d), (.075, .045, .004), 'velc', .002, 'head')
    p = E(0, 27, 1.03); d = nz(np.array([0, .36, 1.])); A3 = ((1, 0, 0), nz(np.cross(d, [1, 0, 0])), d); g.box(p, A3, (.052, .056, .008), 'plast', .003, 'head'); g.box(p + d * .006, A3, (.026, .036, .008), 'plast', .003, 'head'); p = E(180, 12, 1.02); g.box(p, ((-1, 0, 0), (0, 1, 0), (0, 0, -1)), (.085, .045, .024), 'velc', .008, 'head'); p = E(0, 78, 1.004); g.box(p, ((1, 0, 0), (0, 0, -1), (0, 1, 0)), (.09, .10, .004), 'velc', .002, 'head'); chin(g, 'web', x=.120, y0=1.70); hdone(g, stitch=False)
def helmet_riot():
    g = G('helmet_riot'); g.headlike = True; g.mats = {'shell': dict(col=0x202428, rough=.36, wear=0x7c8084, wearing=.8, dirt=.5, dust=.5, fn=scuff), 'plast': {**PLA, 'col': 0x17191a}, 'visor': dict(col=0xb8c8cc, glass=.09, rough=.06), 'web': WB, 'pad': dict(col=0x24272a, scan='scuba_suede', m=.08, rough=.95, stitch=0x474c50, dirt=.5), 'metal': MET, 'lift': dict(col=0x2a2d2f, rough=.6)}
    c = (0, 1.69, .030); K = dict(rx=.136, ry=.134, rz=.172); low = lambda a: 22 - 46 * np.clip((np.abs(((np.asarray(a, float) + 180) % 360) - 180) - 62) / 46., 0, 1); dome(g, 'shell', low, thick=.010, n=64, c=c, **K); C0 = np.array(c); E = lambda a, e, k=1.0: C0 + direc(float(a), float(e)) * np.array([K['rx'], K['ry'], K['rz']]) * k; az = np.linspace(-180, 180, 64, endpoint=False); g.tube(np.array([E(a, float(low(a)), .99) for a in az]), .0055, 'plast', 7, 64, closed=True, rigid='head', smooth=False)
    R_ = []
    for e in (30, 24, 14, 4, -6, -16, -26, -34, -38): a = np.linspace(-76, 76, 34); k = 1.20 + .20 * np.clip((20 - e) / 58, 0, 1) * np.cos(np.radians(a)) ** 1.5 - .05 * (e > 26); R_.append(C0 + direc(a, e + 0 * a) * np.array([K['rx'], K['ry'], K['rz']]) * (k - .10 * (np.abs(a) / 76.) ** 4)[:, None])
    sheet = [np.concatenate([r, (r - nz(r - C0) * .0028)[::-1]]) for r in R_]; g.loft(sheet, 'visor', rigid='head', hard=True); rim = np.concatenate([R_[0], np.array([r[-1] for r in R_[1:-1]]), R_[-1][::-1], np.array([r[0] for r in R_[1:-1]])[::-1]]); g.tube(rim, .0036, 'plast', 7, 96, closed=True, rigid='head', smooth=False); q = np.array([r[[4, -5]].mean(0) * 0 + r[17] for r in R_[:3]])
    t = R_[0] + nz(R_[0] - C0) * .004; g.strap(t, .030, 'plast', normals=nz(R_[0] - C0), project=False, t=.004, rigid='head', seg=33)
    for s in (-1, 1): p = E(s * 80, 18, 1.10); d = nz(np.array([s * 1., .12, .10])); g.lathe(p, d, [(0, .016), (.014, .016), (.019, .012), (.021, .004), (.021, -.018)], 'plast', 24, 'head'); g.lathe(p, d, [(0, .019), (.006, .0185), (.008, .015)], 'metal', 12, 'head')
    sk = []; 
    for y, k, f in ((1.660, .97, 0), (1.62, .99, .006), (1.575, 1.02, .016), (1.545, 1.05, .024), (1.540, 1.02, .018), (1.58, .96, .006)): a = np.linspace(100, 260, 26); d = direc(a, 0 * a); sk.append(np.array([0, y, .030]) + d * (np.array([K['rx'], 0, K['rz']]) * k + [f, 0, f]))
    g.loft(sk, 'pad', closed=False, rigid='head', hard=False); chin(g, 'web', x=.122, y0=1.675); hdone(g, stitch=False)

# ------------------------------------------------------------------------------------------------ hands, feet and between
def gauntlets_plate():
    g = G('gauntlets_plate'); g.mats = {'fab': dict(col=0x25282b, scan='scuba_suede', m=.1, rough=.85, stitch=0x4c5154, wear=0x5c6062, dirt=.5, fn=palm(0x1c1a18, 'fabric_leather_01')), 'plate': {**PLT, 'col': 0x1a1c1e}, 'web': WB, 'cuff': dict(col=0x2a2d30, scan='stretch_poplin', m=.12, rough=.8, stitch=0x4c5154, folds=.3)}
    hands_shell(g, 'fab', .0044, 2, cuff=.05); knuckles(g, 'plate', .013, (.072, .030), .007); import rig
    for s in 'lr':
        b = rig.B[s]; n = -b['palm']
        for f, w, h in ((.22, .062, .030), (.52, .064, .028)): c = P[JI[f'hand_{s}']] + b['fwd'] * .09 * f; k = ray(g.bv, c + n * .08, -n, .2); g.patch(k[0], n, w, h, 'plate', t=.009, bulge=.006, r=.006, up=b['fwd'], nu=5, nv=3)
        for j in ('index1', 'fingers1'):
            q = P[JI[f'{j}_{s}']]; e = P[JI[f'{j[:-1]}2_{s}']]; m = q * .45 + e * .55
            for o in ((0,) if j == 'index1' else (-.014, .012)): k = ray(g.bv, m + b['up'] * o + n * .06, -n, .12); k and g.patch(k[0], n, .017, .024, 'plate', t=.006, bulge=.003, r=.004, up=b['fwd'], nu=2, nv=3)
    wrist_cuff(g, 'cuff', .125, .010, .024, .004, t=.006, bandmat='web'); g.bv = bvh(np.concatenate([q.V for q in g.parts]), [tuple(i + o for i in f) for q, o in zip(g.parts, np.cumsum([0] + [len(q.V) for q in g.parts[:-1]])) for f in q.F])
    for s, sg in (('l', 1), ('r', -1)): h, f = P[JI[f'hand_{s}']], P[JI[f'forearm_{s}']]; ax = nz(f - h); n = -rig.B[s]['palm']; n = nz(n - ax * (n @ ax)); k = ray(g.bv, h + ax * .068 + n * .12, -n, .2); k and g.patch(k[0], n, .066, .098, 'plate', t=.010, bulge=.010, r=.016, up=ax, nu=6, nv=6)
    g.finish(1024, 'hands', GH)
def boots_combat():
    g = G('boots_combat'); g.mats = {'lea': {**LEA, 'col': 0x1e1a17, 'wear': 0x6a5c4c, 'wearing': .7, 'rough': .5, 'fn': foot_fn(.152, None, (heelc, quarter), .7)}, 'sole': SOL, 'lace': dict(col=0x1a1816, scan='hessian_230', m=.03, rough=.95), 'metal': MET, 'pad': dict(col=0x2a2420, scan='brown_leather', m=.1, rough=.7, stitch=0x4c4238)}
    boot(g, .285, .0095, 'lea', shaft=.018, toe=.012, sole_h=.034, welt=.011); laces(g, .07, None, 6, top=.20, w=.024)
    for sg in (1, -1):
        g.ring((sg * .182, .272, .02), (0, 1, 0), .028, 'pad', t=.007, seg=24, rmax=.16, lift=.001)
        for y in (.222, .175): g.ring((sg * .188, y, .02), (0, 1, .1), .020, 'pad', t=.004, seg=24, rmax=.16); c, n = g.at(sg * .33, y, .02, axis=(-sg, 0, -.2)); g.buckle(c + n * .006, n, (0, 0, 1), .018, 'metal')
    g.finish(1024, 'feet', ('feet',))
def shin_guards():
    g = over('shin_guards', leg=.036); g.mats = {'shell': PLT, 'pad': dict(col=0x2c2f31, scan='scuba_suede', m=.1, rough=.95, stitch=0x55595a, dirt=.65), 'web': WB, 'buckle': PLA, 'metal': MET}
    for sg in (1, -1):
        c, n = g.at(sg * .155, .515, 1); n = nz(n * [.6, .2, 1]); g.patch(c, n, .150, .185, 'pad', t=.012, bulge=.010, r=.035, nu=6, nv=6); g.patch(c + [0, .005, 0], n, .118, .125, 'shell', t=.030, bulge=.020, r=.04, nu=7, nv=7)
        c, n = g.at(sg * .172, .30, 1); n = nz(n * [.6, .1, 1]); g.patch(c, n, .135, .275, 'pad', t=.010, bulge=.006, r=.03, nu=6, nv=8, taper=.15); g.patch(c, n, .110, .250, 'shell', t=.024, bulge=.016, r=.03, nu=7, nv=9, taper=.18); g.patch(c, n, .022, .20, 'shell', t=.030, bulge=.012, r=.008, nu=3, nv=6)
        for y in (.585, .455, .375, .235): g.ring((sg * (.152 + .02 * (y < .42)), y, .02), (0, 1, 0), .026, 'web', t=.004, seg=22, rmax=.17); c, n = g.at(sg * .33, y, .02, axis=(-sg, 0, 0)); g.buckle(c + n * .006, n, (0, 0, 1), .022, 'buckle')
    adone(g)
def neck_guard():
    g = over('neck_guard'); g.mats = {'pad': dict(col=0x2d3033, scan='stretch_poplin', m=.1, rough=.85, stitch=0x55595a, dirt=.5, folds=.2), 'shell': PLT, 'web': WB, 'velc': dict(col=0x1a1b1c, scan='curly_teddy_natural', m=.05, rough=1)}
    g.collar('pad', h=.090, y=1.468, r=(.112, .120), c=(0, .012), flare=.14, gap=0.0, t=.020, front=.004); torso = [(0, 1.455), (.06, 1.45), (-.06, 1.45)]
    th = np.linspace(-46, 46, 13); q = np.array([[np.sin(np.radians(a)) * .142, 1.505 + .004 * np.cos(np.radians(a)), .012 + np.cos(np.radians(a)) * .150] for a in th]); g.strap(q, .062, 'shell', normals=nz((q - [0, 1.505, .012]) * [1, 0, 1] + [0, .12, 0]), project=False, t=.006, seg=13); c, n = g.at(0, 1.40); g.patch(c, nz(n * [1, .4, 1]), .17, .10, 'shell', t=.018, bulge=.010, r=.035, nu=6, nv=5, taper=-.25)
    th = np.linspace(140, 220, 9); q = np.array([[np.sin(np.radians(a)) * .146, 1.515, .012 + np.cos(np.radians(a)) * .150] for a in th]); g.strap(q, .055, 'velc', normals=nz((q - [0, 1.515, .012]) * [1, 0, 1]), project=False, t=.004, seg=9); c, n = g.at(0, 1.42, -1); g.patch(c, n, .20, .09, 'pad', t=.014, bulge=.006, r=.03, nu=6, nv=4); adone(g)
ALL = ['vest_soft', 'vest_plate', 'flak_jacket', 'suit_riot', 'helmet_steel', 'helmet_ballistic', 'helmet_riot', 'gauntlets_plate', 'boots_combat', 'shin_guards', 'neck_guard']
if __name__ == '__main__':
    import time, traceback
    for k in (sys.argv[1:] if sys.argv[1:] != ['all'] else ALL):
        t = time.time()
        try: globals()[k](); print('OK', k, round(time.time() - t), 's', flush=True)
        except Exception: traceback.print_exc(); print('FAIL', k, flush=True)
