"""Body-slot outfits."""
import sys
import numpy as np
from garment import *
def easef(torso=.02, arm=.018, leg=.02, cuff=None, waist=None, calf=None, shoulder=None, seat=0):
    def f(p):
        x, y = np.abs(p[:, 0]), p[:, 1]; a = np.clip((x - .20) / .06, 0, 1) * (y > 1.0); l = np.clip((.86 - y) / .08, 0, 1); e = torso * (1 - a) + arm * a; e = e * (1 - l) + leg * l
        if waist is not None: e = e + (waist - torso) * np.exp(-((y - 1.03) / .07) ** 2) * (1 - a)
        if cuff is not None: t = np.clip((x - .38) / .11, 0, 1) * a; e = e * (1 - t) + cuff * t
        if calf is not None: t = np.clip((.5 - y) / .35, 0, 1); e = e * (1 - t) + calf * t
        if shoulder is not None: e = e + (shoulder - torso) * np.clip((y - 1.36) / .1, 0, 1) * (1 - a)
        return e + seat * np.exp(-((y - .86) / .1) ** 2) * (p[:, 2] < 0) * (1 - a)
    return f
top = lambda lo=.86: (lambda c: (c[:, 1] > lo))
bottom = lambda hi=1.03, lo=.075: (lambda c: (c[:, 1] < hi) & (c[:, 1] > lo) & (np.abs(c[:, 0]) < .34) & ~((c[:, 1] < .12) & (c[:, 2] > .075)))
suit = lambda lo=.075: (lambda c: (c[:, 1] > lo) & ~((c[:, 1] < .12) & (c[:, 2] > .075)))
SKINS = ('torso', 'upperarms', 'hips', 'thighs', 'shins')
FULL = SKINS + ('forearms', 'neck')
def zipline(g, x, y0, y1, mat, tape, w=.022, z=1):
    ys = np.linspace(y0, y1, 26); p = np.array([g.at(x, y, z)[0] for y in ys]); g.strap(p, w, tape, t=.0015); g.strap(p + [0, 0, .0015 * z], .007, mat, t=.002); q, n = g.at(x, y1 - .02, z); g.box(q + n * .006 - [0, .012, 0], ((1, 0, 0), (0, 1, 0), n), (.006, .026, .003), mat, .001)
def cuffs(g, mat, w=.045, t=.004, d=.02, **k):
    for s in 'lr':
        h, f = P[JI[f'hand_{s}']], P[JI[f'forearm_{s}']]; ax = nz(h - f); g.ring(h - ax * d, ax, w, mat, t=t, seg=20, rmax=.12, **k)
def limb(s, a, b, f): p, q = P[JI[f'{a}_{s}']], P[JI[f'{b}_{s}']]; return p + (q - p) * f, nz(q - p)
def side_pt(g, s, y, d=1): return g.at(0, y, 0., axis=(-1 if s == 'l' else 1, 0, -.15 * d))

def trousers(g, mat, belt, tris=3300, ease=None, grow=.07, bend=.6, cargo=None, hi=1.03, **k):
    g.shell(bottom(hi), ease or easef(.012, 0, .024, calf=.03, seat=.006), mat, grow=grow, bend=bend, tris=tris, frames=k.pop('frames', 24), **k)
    if cargo:
        for s in 'lr':
            c, n = side_pt(g, s, .665); g.pocket(c, n, .15, .17, cargo, bulge=.016, snap='metal', nu=4, nv=4)
        for s, sg in (('l', 1), ('r', -1)):
            c, n = g.at(sg * .15, .50, 1); g.patch(c, n, .13, .2, cargo, t=.0035, r=.02, nu=4, nv=5)   # double knee
            c, n = g.at(sg * .085, .90, -1); g.patch(c, n, .12, .13, cargo, t=.004, r=.015, nu=4, nv=4)

def jacket_field():
    g = Garment('jacket_field'); g.mats = {
        'shell': dict(col=0x5d5a41, scan='terlenka', m=.25, rough=.86, stitch=0x8b8560, wear=0x8f8a6c, wearing=.45, dirt=.55, bump=1.2),
        'trouser': dict(col=0x3f3d37, scan='denim_fabric', m=.35, rough=.9, vary=.7, stitch=0x6d6856, wear=0x6f6a5c, wearing=.5, dirt=.75, dirtcol=0x3a2f20),
        'hoodie': dict(folds=1, col=0x55595c, scan='knitted_fleece', m=.3, rough=.95, dirt=.4, stitch=0x3e4143), 'rib': dict(col=0x3c4042, scan='cotton_jersey', m=.15, rough=.95, fn=ribs), 'tape': dict(col=0x23231f, scan='hessian_230', m=.2, rough=.9),
        'metal': MET, 'webbing': dict(col=0x2c2a24, scan='hessian_230', m=.15, rough=.9)}
    trousers(g, 'trouser', None, cargo='trouser'); tb = g.bv
    g.shell(top(.90), easef(.026, .021, 0, cuff=.012, waist=.03, shoulder=.02), 'shell', grow=.075, bend=.5, tris=4800, skirt=(5, .12, .02), over=(tb, .004), pin=lambda v: np.clip((v[:, 1] - 1.49) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .06) * .8, seed=3)
    zipline(g, 0, .80, 1.47, 'metal', 'tape'); ys = np.linspace(.80, 1.485, 18); pts = np.array([g.at(.018, y)[0] for y in ys]); g.strap(pts, .055, 'shell', t=.005, lift=.003)      # storm flap
    for y in (.86, 1.0, 1.14, 1.28, 1.41): c, n = g.at(.022, y); g.stud(c, n, 'metal', .0075, lift=.0095)
    for s, sg in (('l', 1), ('r', -1)):
        c, n = g.at(sg * .115, 1.285); g.pocket(c, n, .115, .13, 'shell', bulge=.012, snap='metal'); c, n = g.at(sg * .13, .90); g.pocket(c, n, .15, .16, 'shell', bulge=.017, snap='metal')
        c, ax = limb(s, 'upperarm', 'forearm', .45); h = ray(g.bv, c + np.array([sg * .3, .25, 0]), -nz(np.array([sg * .3, .25, 0]))); g.pocket(h[0], nz(np.array([sg * .3, .25, 0])), .085, .11, 'shell', bulge=.008, up=-ax, nu=4, nv=4)
        q, ax = limb(s, 'forearm', 'hand', .08); g.patch(*[x for x in (lambda h: (h[0], h[1]))(ray(g.bv, q + np.array([sg * .06, 0, -.2]), nz(np.array([-sg * .06, 0, .2]))))], .10, .15, 'shell', t=.0035, r=.03, up=-ax, nu=4, nv=4)
    cuffs(g, 'shell', .035, .004, .022); 
    for s in 'lr': h, ax = limb(s, 'forearm', 'hand', 1.0); g.ring(h - ax * .008, ax, .03, 'rib', t=.001, lift=-.006, seg=20, rmax=.1)
    c, n = g.at(0, 1.40, -1); g.patch(c, n, .34, .15, 'shell', t=.0035, r=.02, nu=7, nv=3)                               # yoke
    g.collar('hoodie', h=.05, y=1.50, r=(.076, .078), front=.0); g.collar('shell', h=.06, y=1.498, r=(.094, .095), flare=.10, front=.012, gap=.32)
    hoodroll(g, 'hoodie')
    for sg in (1, -1): q = np.array([[sg * .035, 1.51, .098], [sg * .045, 1.47, .125], [sg * .05, 1.40, .15], [sg * .052, 1.34, .165]]); g.tube(q, .0028, 'webbing', 6); g.tube(q[-1:] + np.array([[0, .004, 0], [0, -.012, 0]]), .0036, 'metal', 6, 2)
    c, n = g.at(-.07, 1.345); g.patch(c, n, .055, .022, 'webbing', t=.002, r=.003, nu=3, nv=2)
    g.finish(1024, 'body', SKINS + ('forearms',), meta={'cuffs': True}, density={'hoodie': .8, 'tape': .6})
def ribs(s, c, r, h, mt, M):
    x = np.indices((s.S, s.S))[1] / s.ppm; k = np.sin(x * 2 * np.pi / .004 * .5); return c * (1 + .18 * k[..., None]), r, h + k * 1.2, mt
def hoodroll(g, mat, drop=.0, size=1.0):
    """hood lying on the shoulders"""
    m, k = 26, 18; R_ = []
    for f in np.linspace(-1, 1, m):
        a = f * 2.35; c = np.array([np.sin(a) * .112, 1.505 - .02 * np.cos(a), .015 - np.cos(a) * .115]); b = max(0, np.cos(a * .72)) ** .7; rw = (.014 + .026 * b) * size; rh = (.014 + .030 * b) * size; o = nz(np.array([np.sin(a), 0, -np.cos(a)])); c = c + o * rw * .5 + np.array([0, -.03 * b, 0]); w = .15 * np.sin(f * 9)
        R_.append([c + o * rw * np.cos(t) * (1 + .12 * np.sin(3 * t + f * 14)) + np.array([0, 1, 0]) * rh * np.sin(t) * (1 + .10 * np.sin(2 * t + f * 11)) - np.array([0, 1, 0]) * (.10 * b ** 1.6 + .012 * np.sin(f * 17)) * max(0, np.cos(t)) ** 2 + o * .005 * np.sin(3 * t + f * 6) for t in np.arange(k) * 2 * np.pi / k])
    w = np.zeros(mh.NSKIN); w[JI['chest']] = .8; w[JI['neck']] = .2; return g.loft(R_, mat, W=np.repeat(w[None], m * k, 0))

def fur(g, pts, mat, r=.022, ln=.03, n=260, seed=1, rigid='head', out=None, closed=True):
    """fur trim: soft core plus tapering locks"""
    n = int(n * 2.4); ln = ln * .5; rng = np.random.default_rng(seed); m = len(pts); g.tube(pts, r * 1.15, mat, 9, 40, closed=closed, rigid=rigid); V, F, uv = [], [], []; T_ = nz(np.roll(pts, -1, 0) - np.roll(pts, 1, 0)); c = pts.mean(0)
    for i in range(n):
        k = rng.integers(m); p = pts[k] + (pts[(k + 1) % m] - pts[k]) * rng.random() * (closed or k < m - 1); u = nz(p - c) if out is None else nz(np.array(out, float)); w = np.cross(T_[k], u); a = rng.uniform(-2.2, 2.2); d = nz(u * np.cos(a) + w * np.sin(a) + rng.normal(size=3) * .25); q = p + d * r * .7; l = ln * rng.uniform(.5, 1.2); s1 = nz(np.cross(d, rng.normal(size=3))) * .0075; s2 = np.cross(d, s1); b = len(V); V += [q + s1, q - s1 * .5 + s2 * .87, q - s1 * .5 - s2 * .87, q + d * l + rng.normal(size=3) * .004 - [0, l * .15, 0]]; F += [(b, b + 1, b + 3), (b + 1, b + 2, b + 3), (b + 2, b, b + 3)]; o = rng.random(2) * .05; uv += [o, o + [.005, 0], o + [.0025, .03]] * 3
    g.add(np.array(V), F, np.array(uv), mat, rigid=rigid)
def tapes(g, mat, spots, w=.05, **k):
    for s in 'lr':
        for a, b, f in spots: c, ax = limb(s, a, b, f); g.ring(c, ax, w, mat, seg=22, rmax=.17, **k)
def torso_band(g, y, mat, w=.05, **k): g.ring((0, y, .01), (0, 1, 0), w, mat, seg=36, rmax=.32, **k)
def flap(g, y0, y1, mat, w=.05, x=.02, t=.004, lift=.003, n=22, studs=0, sm='metal'):
    g.strap(np.array([g.at(x, y)[0] for y in np.linspace(y0, y1, n)]), w, mat, t=t, lift=lift)
    for y in np.linspace(y0 + .03, y1 - .03, studs) if studs else []: c, q = g.at(x + w * .2, y); g.stud(c, q, sm, .007, lift=lift + t + .002)
def seams(g, mat, w=.026, legs=True):
    """sealed tape over the pattern seams"""
    for s, sg in (('l', 1), ('r', -1)):
        pts = [g.at(sg * .16, y, 0., axis=(-sg, 0, 0))[0] for y in np.linspace(1.24, .15, 24)]; g.strap(np.array(pts), w, mat, t=.0008, lift=.0006)
        u = P[JI[f'upperarm_{s}']]; c = u - [sg * .012, 0, 0]; ax = nz(np.array([sg * .80, .60, 0])); g.ring(c, ax, w, mat, t=.0014, lift=.0026, seg=26, rmax=.2)
def pads(g, mat, strapm=None, knee=True, elbow=True, t=.010, w=(.13, .17)):
    for s, sg in (('l', 1), ('r', -1)):
        if knee:
            c, n = g.at(sg * .152, .515, 1); g.patch(c, n, *w, mat, t=t, bulge=.012, r=.03, nu=5, nv=5)
            if strapm:
                for dy in (-.05, .055): q, ax = limb(s, 'thigh', 'shin', 1.0); g.ring(np.array([sg * .151, .515 + dy, .03]), (0, 1, 0), .022, strapm, seg=20, rmax=.16)
        if elbow:
            e = P[JI[f'forearm_{s}']]; a = nz(np.array([sg * .35, -.05, -1.])); h = ray(g.bv, e - a * .0 + a * .3, -a, .4); _, ax = limb(s, 'upperarm', 'hand', .5); g.patch(h[0], a, w[0] * .8, w[1] * .8, mat, t=t, bulge=.009, r=.025, up=-ax, nu=4, nv=4)
            if strapm:
                for f in (-.12, .14): q, ax = limb(s, 'upperarm', 'forearm', 1 + f) if f < 0 else limb(s, 'forearm', 'hand', f); g.ring(q, ax, .02, strapm, seg=18, rmax=.13)
def prism(s, c, r, h, mt, M): x = np.indices((s.S, s.S)) / s.ppm / .006; k = (np.abs(((x[0] + x[1]) % 1) - .5) < .07) | (np.abs(((x[0] - x[1]) % 1) - .5) < .07); return c * (1 - .22 * k[..., None]), r + .15 * k, h - k * .6, mt
MET = dict(col=0x8a8478, rough=.42, metal=.9, wear=0xb8b2a4, dirt=.6, wear_metal=1); REF = dict(col=0xc9cac4, rough=.32, metal=.35, dirt=.45, fn=prism, wear=0x7c7c74, wearing=.6)
RUBB = dict(col=0x202222, rough=.6, dirt=.5, dust=.3, wear=0x55534d); WEBB = dict(col=0x2c2a24, scan='hessian_230', m=.15, rough=.9, wear=0x6d6a5c); DUCT = dict(col=0x8f9294, rough=.42, metal=.25, scan='hessian_230', m=.05, bump=.3, dirt=.55, wear=0x5b584f, folds=.4)
def neckpin(v): return np.clip((v[:, 1] - 1.47) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .06) * .7 + (v[:, 1] < .10) * .6

def coveralls():
    g = Garment('coveralls'); g.mats = {'cloth': dict(col=0x39485a, scan='denim_fabric_03', m=.3, vary=.6, rough=.9, stitch=0x8a8f94, wear=0x7f8b96, wearing=.55, dirt=.85, dirtcol=0x17130f, fn=oil), 'metal': MET, 'tape': WEBB, 'tee': dict(col=0x6d6a62, scan='cotton_jersey', m=.2, rough=.95, dirt=.6), 'patch': dict(col=0x9a978a, scan='rough_linen', m=.15, rough=.95, stitch=0x4a4a44, dirt=.7)}
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.50), easef(.021, .019, .023, cuff=.010, waist=.013, calf=.028, shoulder=.016), 'cloth', grow=.07, bend=.6, tris=6800, pin=neckpin)
    zipline(g, 0, .88, 1.45, 'metal', 'tape'); flap(g, .88, 1.45, 'cloth', .04, .016); torso_band(g, 1.03, 'cloth', .042, t=.004, lift=.002)
    for s, sg in (('l', 1), ('r', -1)):
        c, n = g.at(sg * .105, 1.29); g.pocket(c, n, .12, .135, 'cloth', bulge=.010, snap='metal'); c, n = g.at(sg * .10, .905, -1); g.patch(c, n, .13, .145, 'cloth', t=.004, bulge=.006); c, n = side_pt(g, s, .60); g.patch(c, n, .10, .17, 'cloth', t=.004, bulge=.008)
        c, n = g.at(sg * .115, .955); g.patch(c, n, .11, .012, 'tape', rot=-sg * 55, t=.002, r=.003); c, n = g.at(sg * .15, .51); 
    c, n = g.at(-.153, .50); g.patch(c, n, .12, .16, 'patch', t=.003, r=.01, rot=8); c, n = g.at(-.105, 1.375); g.patch(c, n, .075, .028, 'patch', t=.002, r=.003)
    cuffs(g, 'cloth', .032, .003, .02); g.collar('tee', h=.03, y=1.498, r=(.074, .076)); g.collar('cloth', h=.058, y=1.488, r=(.090, .092), flare=.34, front=.012, gap=.42); g.finish(1024, 'body', FULL[:-1])
def oil(s, c, r, h, mt, M): n = tex.noise(s.S, 9, 51, 4); k = np.clip((n - .60) * 7, 0, 1) * (np.clip((s.pos[..., 2]) * 8, 0, 1) * .8 + .2); return c * (1 - .62 * k[..., None]), r - .38 * k, h, mt

def hazmat_light():
    g = Garment('hazmat_light'); g.mats = {'tyvek': dict(col=0xd3d3ca, scan='crepe_georgette', m=.4, bump=.6, vary=.35, rough=.72, wear=0xe6e6de, wearing=.2, dirt=.85, dirtcol=0x5d4c33, mottle=.10, low=1.5, hs=.4), 'seam': dict(col=0xbfc1bb, rough=.7, dirt=.6), 'duct': DUCT, 'zip': dict(col=0xe4e4da, rough=.6, dirt=.5), 'elastic': dict(col=0xc4c4ba, scan='crepe_georgette', m=.05, rough=.8, dirt=.6)}
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.50), easef(.036, .032, .038, cuff=.012, waist=.030, calf=.036, shoulder=.03, seat=.02), 'tyvek', grow=.09, bend=2.2, tris=7000, pin=neckpin, seed=5)
    bv = g.bv; g.hood('tyvek', ease=.022, grow=.045, opening=(.80, .98, .62), bend=1.5, tris=1700, peak=.0, back=.02); zipline(g, 0, .90, 1.44, 'zip', 'seam'); flap(g, .90, 1.46, 'tyvek', .045, .018, t=.0012); fr = resample(g.face_ring, 48, True); g.tube(fr + nz(fr - fr.mean(0)) * .002, .0055, 'elastic', 8, 48, closed=True, rigid='head')
    torso_band(g, 1.035, 'elastic', .018, lift=-.002); cuffs(g, 'duct', .06, .0015, .012); tapes(g, 'duct', [('shin', 'foot', .86)], .055, t=.0015, lift=.004)
    c, n = g.at(-.15, .53); g.patch(c, n, .11, .06, 'duct', t=.0014, r=.003, rot=12); c, n = g.at(.10, 1.36); g.patch(c, n, .07, .035, 'seam', t=.001, r=.003); g.finish(1024, 'body', FULL + ('hair',), meta={'hood': True}, stitch=False)
def hazmat_yellow():
    g = Garment('hazmat_yellow'); g.mats = {'pvc': dict(col=0xb08d17, scan='fabric_leather_01', m=.5, bump=.25, vary=.15, rough=.48, wear=0xcdb458, wearing=.35, dirt=.8, dirtcol=0x33260f, mottle=.16, low=1.3), 'seam': dict(col=0x97770f, rough=.4, dirt=.7), 'rub': RUBB, 'zip': MET, 'velcro': dict(col=0x2a2822, scan='hessian_230', m=.06, rough=1), 'mark': dict(col=0x1c1b18, rough=.6, wear=0xb08d17, wearing=1.0)}
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.50), easef(.050, .040, .052, cuff=.022, waist=.052, calf=.058, shoulder=.036, seat=.012), 'pvc', grow=.045, bend=14, stiff=30, tris=6600, pin=neckpin, seed=8, mass=.4)
    seams(g, 'seam', .028); g.hood('pvc', ease=.036, grow=.045, opening=(.92, 1.02, .52), bend=10, tris=1500, back=.03, peak=.018); fr = resample(g.face_ring, 48, True); g.tube(fr, .010, 'rub', 8, 48, closed=True, rigid='head')
    flap(g, .88, 1.46, 'pvc', .085, .03, t=.006, lift=.004); 
    for y in (.93, 1.07, 1.21, 1.35): c, n = g.at(.045, y); g.patch(c, n, .045, .035, 'velcro', t=.0125, r=.004, nu=3, nv=2)
    zipline(g, -.022, .93, 1.44, 'zip', 'rub'); cuffs(g, 'rub', .05, .006, .015, lift=.004); tapes(g, 'rub', [('shin', 'foot', .86)], .05, t=.004, lift=.005); pads(g, 'pvc', elbow=False, t=.006, w=(.15, .24))
    for x, w in ((-.03, .05), (.03, .05)): c, n = g.at(x * 1.0, 1.33, -1); g.patch(c, n, .018, .13, 'mark', t=.001, r=.002, rot=35 * np.sign(x), nu=2)
    c, n = g.at(0, 1.245, -1); g.patch(c, n, .16, .016, 'mark', t=.001, r=.002, nv=2); g.finish(1024, 'body', FULL + ('hair',), meta={'hood': True}, stitch=False)
def hazmat_orange():
    g = Garment('hazmat_orange'); g.mats = {'suit': dict(col=0xb0491a, scan='stretch_poplin', m=.2, bump=.5, vary=.3, rough=.62, wear=0xc98056, wearing=.4, dirt=.75, dirtcol=0x2a2019, stitch=0x7a3010), 'dark': dict(col=0x2d3033, scan='terlenka', m=.2, rough=.8, wear=0x5e6062, stitch=0x55585a, dirt=.6), 'ref': REF, 'rub': RUBB, 'web': dict(col=0x23262a, scan='hessian_230', m=.12, rough=.9, wear=0x6b6a62), 'metal': MET, 'plast': dict(col=0x222426, rough=.5, wear=0x66645e)}
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.50), easef(.034, .029, .036, cuff=.012, waist=.022, calf=.034, shoulder=.03), 'suit', grow=.06, bend=5, tris=6600, pin=neckpin, seed=12)
    g.hood('suit', ease=.024, grow=.05, opening=(.84, 1.0, .58), bend=4, tris=1500); fr = resample(g.face_ring, 48, True); g.tube(fr, .008, 'rub', 8, 48, closed=True, rigid='head'); pads(g, 'dark', t=.011, w=(.14, .22))
    for y in (1.16, .985): torso_band(g, y, 'ref', .048, t=.0015)
    tapes(g, 'ref', [('thigh', 'shin', .62), ('shin', 'foot', .52), ('upperarm', 'forearm', .55), ('forearm', 'hand', .55)], .045, t=.0015); flap(g, .90, 1.46, 'suit', .06, .022, t=.004); zipline(g, -.022, .9, 1.44, 'plast', 'rub'); cuffs(g, 'rub', .04, .005, .012); tapes(g, 'rub', [('shin', 'foot', .86)], .04, t=.004, lift=.005)
    webharness(g); c, n = g.at(-.10, 1.05); g.pocket(c, n, .10, .11, 'dark', bulge=.02); g.finish(1024, 'body', FULL + ('hair',), meta={'hood': True})
def webharness(g, legs=True, web='web', metal='metal', w=.034, lift=.004):
    for sg in (1, -1):
        f = [[sg * .035, 1.20], [sg * .075, 1.32], [sg * .10, 1.42]]; q = [g.at(x, y)[0] for x, y in f] + [g.at(sg * .105, 1.40, -1)[0], g.at(sg * .06, 1.28, -1)[0], g.at(sg * .02, 1.18, -1)[0]]; tp = ray(g.bv, np.array([sg * .105, 1.7, .01]), (0, -1, 0))[0]; q.insert(3, tp); g.strap(resample(np.array(q), 26), w, web, t=.003, lift=lift)
        if legs:
            c, n = g.at(sg * .07, 1.36); g.buckle(c, n, (0, 1, 0), w, metal)
            for f in (.10,): L_, ax = limb('l' if sg > 0 else 'r', 'thigh', 'shin', f); g.ring(L_ - [0, .02, 0], nz(np.array([sg * .45, 1, 0])), w, web, t=.003, lift=lift, seg=26, rmax=.2)
    torso_band(g, 1.055, web, .046, t=.004, lift=lift); c, n = g.at(0, 1.055); g.buckle(c + n * lift, n, (1, 0, 0), .044, metal); c, n = g.at(0, 1.20); g.lathe(c + n * .012, n, [(.017, .004), (.022, .004), (.0225, -.003), (.017, -.003), (.017, .004)], metal, 18); g.strap(np.array([g.at(x, 1.20)[0] for x in np.linspace(-.05, .05, 6)]), .03, web, lift=lift)
    c, n = g.at(0, 1.27, -1); g.lathe(c + n * .012, n, [(.020, .004), (.026, .004), (.0265, -.003), (.020, -.003), (.020, .004)], metal, 18)
def hazmat_sealed():
    g = Garment('hazmat_sealed'); g.mats = {'suit': dict(col=0x5f747c, scan='fabric_leather_01', m=.6, bump=.2, vary=.12, rough=.42, wear=0x8fa0a5, wearing=.35, dirt=.6, dirtcol=0x33302a, mottle=.14), 'seam': dict(col=0x4b5f67, rough=.4, dirt=.6), 'rub': {**RUBB, 'col': 0x26292b}, 'visor': dict(col=0xb4c6c4, glass=.17, rough=.08), 'zip': MET, 'valve': dict(col=0x9a2f22, rough=.5, dirt=.5, wear=0xc9c2b4), 'plast': dict(col=0x2b2e30, rough=.5, wear=0x6b6a64), 'mark': dict(col=0xc9cac4, rough=.6, wear=0x5f747c, wearing=1)}
    hump = lambda v, v0: v + np.array([0, 0, -1]) * ((.125 * np.exp(-((v0[:, 1] - 1.27) / .17) ** 4) * np.exp(-(v0[:, 0] / .15) ** 4)) * (v0[:, 2] < .0))[:, None]
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.47), easef(.062, .052, .062, cuff=.03, waist=.066, calf=.066, shoulder=.05, seat=.02), 'suit', grow=.05, bend=12, stiff=30, tris=6600, pin=lambda v: np.maximum(neckpin(v), (v[:, 2] < -.17) * .8), warp=hump, seed=15, mass=.4)
    ph = np.linspace(-180, 180, 60, endpoint=False); a = np.radians(ph); R_ = []; ys = [1.44, 1.46, 1.485, 1.515, 1.55, 1.59, 1.64, 1.69, 1.74, 1.785, 1.825, 1.858, 1.88, 1.893]; rs = [1.02, 1.0, .97, .96, .98, 1.0, 1.0, 1.0, .985, .94, .85, .68, .44, .16]
    for y, r in zip(ys, rs):
        low = np.clip((1.53 - y) / .09, 0, 1); rx, rf, rb = .185 * (1 - low) + .20 * low, .262 * (1 - low) + .165 * low, .175 * (1 - low) + .215 * low; w = 1 + .012 * np.sin(5 * a + y * 40) + .008 * np.sin(9 * a - y * 25); q = np.stack([np.sin(a) * rx, 0 * a + y, np.where(np.cos(a) > 0, np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8 * rf, np.cos(a) * rb)], 1) * np.array([1, 1, 1]); q[:, [0, 2]] *= (r * w)[:, None]; q[:, 1] += .035 * np.abs(np.sin(a)) * low * 1.0; q[:, 2] += .03; R_.append(q)
    n = len(ph); win = lambda r, i: 4 <= r <= 8 and abs(ph[i] + 3) < 78; V = np.concatenate(R_); F, uv, FV, uvv = [], [], [], []; W = np.zeros((len(V), mh.NSKIN)); t = np.clip((V[:, 1] - 1.47) / .16, 0, 1); W[:, JI['head']] = t * .55; W[:, JI['chest']] = 1 - t * .55; arc = np.r_[0, np.cumsum([np.linalg.norm(q - p, axis=1).mean() for p, q in zip(R_, R_[1:])])]
    for r in range(len(R_) - 1):
        for i in range(n): j = (i + 1) % n; f = (r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i); u = [(i * .021, arc[r]), ((i + 1) * .021, arc[r]), ((i + 1) * .021, arc[r + 1]), (i * .021, arc[r + 1])]; (FV if win(r, i) else F).append(f); (uvv if win(r, i) else uv).extend(u)
    F.append(tuple((len(R_) - 1) * n + i for i in range(n))); uv += [(np.sin(x) * .03 + 5, np.cos(x) * .03) for x in a]; g.add(V, F, uv, 'suit', W=W); g.add(V, FV, uvv, 'visor', W=W)
    ii = [i for i in range(n) if abs(ph[i] + 3) < 78]; ii = ii + [ii[-1] + 1]; ed = np.concatenate([R_[4][ii], np.array([R_[r][ii[-1]] for r in (5, 6, 7, 8)]), R_[9][ii[::-1]], np.array([R_[r][ii[0]] for r in (8, 7, 6, 5)])]); cc = np.array([0, 1.66, .03]); q = g.strap(resample(ed, 72, True, False), .026, 'rub', t=.004, closed=True, normals=nz((resample(ed, 72, True, False) - cc) * [1, .2, 1]), project=False, seg=72, lift=.0005); y = q.V[:, 1]; t = np.clip((y - 1.47) / .16, 0, 1) * .55; W = np.zeros((len(y), mh.NSKIN)); W[:, JI['head']] = t; W[:, JI['chest']] = 1 - t; q.W = W
    seams(g, 'seam', .032); z = np.array([g.at(.20 * f - .10, 1.46 - .56 * f)[0] for f in np.linspace(0, 1, 24)]); g.strap(z, .07, 'suit', t=.006, lift=.003); g.strap(z - [.045, 0, 0], .02, 'rub', t=.004, lift=.002); cuffs(g, 'rub', .06, .008, .012); tapes(g, 'rub', [('shin', 'foot', .86)], .05, t=.005, lift=.005)
    for x, y, zz in ((-.13, 1.30, 1), (.10, 1.36, 1), (.05, 1.12, -1)): c, n_ = g.at(x, y, zz); g.lathe(c, n_, [(.027, -.004), (.028, .006), (.025, .010), (.020, .0105)], 'plast', 22); g.lathe(c, n_, [(0, .015), (.012, .015), (.019, .011), (.020, .008)], 'valve', 18)
    c, n_ = g.at(.11, 1.10); g.lathe(c, n_, [(.018, -.004), (.018, .010), (.012, .012), (.012, .028), (.009, .030), (0, .030)], 'zip', 16); c, n_ = g.at(-.115, 1.17); g.patch(c, n_, .10, .05, 'mark', t=.001, r=.004); pads(g, 'suit', elbow=False, t=.007, w=(.16, .26)); g.finish(1024, 'body', FULL + ('hair',), meta={'hood': True, 'encapsulated': True}, stitch=False)
def suit_meg():
    g = Garment('suit_meg'); g.mats = {'tech': dict(col=0x3b3f30, scan='scuba_suede', m=.25, bump=.7, vary=.5, rough=.78, stitch=0x5a5f48, wear=0x6a6d58, wearing=.45, dirt=.55), 'trouser': dict(col=0x2f3229, scan='terlenka', m=.25, rough=.85, stitch=0x4d503f, wear=0x5e604f, dirt=.65), 'armor': dict(col=0x1f2220, rough=.55, wear=0x6b6c63, wearing=.9, dirt=.5, dust=.35), 'web': dict(col=0x22251e, scan='hessian_230', m=.12, rough=.9, wear=0x5e604f), 'zip': dict(col=0x15171a, rough=.4, metal=.3, wear=0x6c6b66), 'mark': dict(col=0x9fa38c, rough=.7, wear=0x3b3f30, wearing=1), 'plast': dict(col=0x191b1a, rough=.5, wear=0x55544e)}
    trousers(g, 'trouser', None, ease=easef(.010, 0, .016, calf=.012), grow=.05, bend=1.2, seed=21); tb = g.bv
    for s in 'lr': c, n = side_pt(g, s, .68); g.pocket(c, n, .13, .15, 'trouser', bulge=.012, nu=4, nv=4)
    pads(g, 'armor', 'web', elbow=False, t=.014, w=(.115, .15))
    for s, sg in (('l', 1), ('r', -1)): c, n = g.at(sg * .172, .33); g.patch(c, n, .095, .17, 'armor', t=.010, bulge=.008, r=.02, taper=.25)
    g.shell(top(.86), easef(.024, .019, 0, cuff=.008, waist=.012, shoulder=.02), 'tech', grow=.05, bend=1.5, tris=5000, over=(tb, .004), pin=lambda v: np.clip((v[:, 1] - 1.47) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .06) * .8, seed=22); pads(g, 'armor', None, knee=False, t=.013, w=(.13, .17))
    for s, sg in (('l', 1), ('r', -1)):
        a = nz(np.array([sg * .75, .62, .05])); u = P[JI[f'upperarm_{s}']]; h = ray(g.bv, u + a * .3, -a, .4); _, ax = limb(s, 'upperarm', 'forearm', 0); g.patch(h[0] + ax * .03, a, .12, .15, 'armor', t=.012, bulge=.012, r=.035, up=-ax, nu=5, nv=5)
        c, n = g.at(sg * .11, 1.30); g.patch(c, n, .012, .15, 'zip', rot=sg * 18, t=.003, r=.003, nu=2); c, n = g.at(sg * .11, 1.02); g.pocket(c, n, .12, .11, 'tech', bulge=.010); q, ax = limb(s, 'upperarm', 'forearm', .5); a = nz(np.array([sg * .3, .25, 0])); h = ray(g.bv, q + a * .3, -a, .4); g.patch(h[0], a, .07, .06, 'mark' if sg > 0 else 'web', t=.003, r=.004, up=-ax)
    g.hood('tech', ease=.016, grow=.04, opening=(.80, .98, .62), bend=1.5, tris=1500, neck=(.118, .112, 1.485)); fr = resample(g.face_ring, 48, True); g.tube(fr, .005, 'web', 8, 48, closed=True, rigid='head'); zipline(g, 0, .87, 1.47, 'zip', 'web'); flap(g, .87, 1.47, 'tech', .04, .016, t=.003); cuffs(g, 'web', .03, .004, .018); torso_band(g, .885, 'web', .02, lift=0)
    g.collar('tech', h=.06, y=1.495, r=(.098, .100), flare=.05, gap=.30, front=.02); g.finish(1024, 'body', FULL + ('hair',), meta={'hood': True})
def parka():
    g = Garment('parka'); g.mats = {'shell': dict(col=0x46525a, scan='terlenka', m=.3, rough=.85, bump=1.1, stitch=0x6e7a80, wear=0x7f8a8f, wearing=.4, dirt=.6), 'trouser': dict(col=0x35332e, scan='denim_fabric', m=.35, rough=.9, stitch=0x5d5848, wear=0x6f6a5c, dirt=.8, dirtcol=0x3a2f20), 'lining': dict(col=0x8a4a24, scan='stretch_poplin', m=.15, rough=.7, folds=.6), 'fur': dict(col=0x8c7a60, scan='curly_teddy_natural', m=.15, rough=1, vary=1.3, mottle=.7, dirt=.5), 'metal': MET, 'cord': WEBB, 'rib': dict(col=0x2b3034, scan='cotton_jersey', m=.15, rough=.95, fn=ribs)}
    trousers(g, 'trouser', None, tris=2600); tb = g.bv
    g.shell(top(.90), easef(.046, .040, 0, cuff=.020, waist=.040, shoulder=.034), 'shell', grow=.06, bend=4, tris=5600, skirt=(8, .27, .05), over=(tb, .006), pin=lambda v: np.clip((v[:, 1] - 1.49) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .07) * .8, seed=31, mass=.4)
    flap(g, .66, 1.475, 'shell', .07, .024, t=.006, lift=.004, n=30, studs=8); torso_band(g, 1.04, 'shell', .03, t=.003, lift=-.001)
    for s, sg in (('l', 1), ('r', -1)): c, n = g.at(sg * .145, .86); g.pocket(c, n, .18, .19, 'shell', bulge=.024, snap='metal'); c, n = g.at(sg * .12, 1.285); g.pocket(c, n, .13, .15, 'shell', bulge=.013, snap='metal'); c, n = g.at(sg * .06, 1.04); g.tube(np.array([c + n * .006, c + n * .012 - [0, .04, 0], c + n * .012 + [sg * .01, -.10, 0]]), .003, 'cord', 6, 6)
    cuffs(g, 'shell', .05, .006, .03)
    for s in 'lr': h, ax = limb(s, 'forearm', 'hand', 1.0); g.ring(h - ax * .006, ax, .035, 'rib', t=.001, lift=-.010, seg=20, rmax=.12)
    g.hood('shell', ease=.034, grow=.05, opening=(.92, 1.06, .50), bend=4, tris=1500, back=.03, neck=(.14, .13, 1.49)); fr = resample(g.face_ring, 40, True); fur(g, fr + nz(fr - np.array([0, 1.66, -.05])) * .012, 'fur', .016, .042, 420); g.finish(1024, 'body', SKINS + ('forearms', 'neck', 'hair'), meta={'hood': True})
def turnout():
    g = Garment('turnout'); g.mats = {'coat': dict(col=0x8b7648, scan='rough_linen', m=.35, bump=.9, vary=.5, rough=.88, stitch=0xb09b68, wear=0xa8976b, wearing=.4, dirt=1.0, dirtcol=0x14110e), 'trim': dict(col=0xa9b52a, rough=.6, scan='stretch_poplin', m=.1, dirt=.6), 'ref': REF, 'black': dict(col=0x24231f, scan='fabric_leather_01', m=.2, rough=.75, wear=0x5d584c, dirt=.6), 'metal': {**MET, 'dirt': .8}, 'collar': dict(col=0x2b2a26, scan='scuba_suede', m=.1, rough=.95), 'brace': dict(col=0x7a2018, scan='hessian_230', m=.1, rough=.9)}
    trousers(g, 'coat', None, ease=easef(.016, 0, .040, calf=.048), grow=.045, bend=7, stiff=25, tris=3200, seed=41); tb = g.bv; pads(g, 'black', elbow=False, t=.010, w=(.15, .20))
    for s in 'lr': c, ax = limb(s, 'shin', 'foot', .66); g.ring(c, ax, .075, 'trim', t=.0015, seg=24, rmax=.2); g.ring(c, ax, .045, 'ref', t=.0025, lift=.003, seg=24, rmax=.2); c, n = side_pt(g, s, .66); g.pocket(c, n, .17, .18, 'coat', bulge=.02, nu=4, nv=4)
    g.shell(top(.90), easef(.042, .034, 0, cuff=.018, waist=.044, shoulder=.036), 'coat', grow=.045, bend=7, stiff=25, tris=5000, skirt=(6, .16, .035), over=(tb, .006), pin=lambda v: np.clip((v[:, 1] - 1.49) / .03, 0, 1) + (np.linalg.norm(np.abs(v) - np.abs(P[JI['hand_l']]), axis=1) < .07) * .8, seed=42, mass=.4)
    for y in (1.20, .80): torso_band(g, y, 'trim', .078, t=.0015); torso_band(g, y, 'ref', .046, t=.0025, lift=.003)
    for s in 'lr': c, ax = limb(s, 'forearm', 'hand', .62); g.ring(c, ax, .07, 'trim', t=.0015, seg=24, rmax=.16); g.ring(c, ax, .042, 'ref', t=.0025, lift=.003, seg=24, rmax=.16)
    flap(g, .76, 1.475, 'coat', .075, .025, t=.007, lift=.005, n=28)
    for y in (.86, 1.0, 1.12, 1.29, 1.41): c, n = g.at(.02, y); g.box(c + n * .017, ((1, 0, 0), np.cross(n, [1, 0, 0]), n), (.085, .022, .006), 'metal', .002); g.box(c + n * .020 + [.03, 0, 0], ((1, 0, 0), np.cross(n, [1, 0, 0]), n), (.02, .034, .006), 'metal', .002)
    for s, sg in (('l', 1), ('r', -1)): c, n = g.at(sg * .145, .925); g.pocket(c, n, .17, .15, 'coat', bulge=.022); 
    c, n = g.at(.115, 1.33); g.pocket(c, n, .08, .12, 'coat', bulge=.02, nu=4); c, n = g.at(-.115, 1.37); g.strap(np.array([g.at(x, 1.37)[0] for x in np.linspace(-.16, -.07, 6)]), .028, 'black', lift=.003); cuffs(g, 'black', .04, .005, .02)
    g.collar('collar', h=.085, y=1.495, r=(.092, .094), flare=.10, gap=.16, t=.009, front=.0); g.finish(1024, 'body', SKINS + ('forearms', 'neck'))
def drysuit():
    g = Garment('drysuit'); g.mats = {'neo': dict(col=0x24282b, scan='scuba_suede', m=.3, bump=.4, vary=.3, rough=.55, wear=0x4e5356, wearing=.4, dirt=.45, dust=.3, stitch=0x3c4347), 'panel': dict(col=0x7a2a1d, scan='scuba_suede', m=.3, bump=.4, rough=.55, wear=0xa56a55, dirt=.5, stitch=0x3a1710), 'seal': dict(col=0x141617, rough=.4, dirt=.4), 'zip': dict(col=0x9a8a4c, rough=.4, metal=.8, dirt=.5), 'plast': dict(col=0x1c1e1f, rough=.45, wear=0x5a5a55), 'pad': dict(col=0x2f3335, scan='fabric_leather_01', m=.15, rough=.8, wear=0x676a68, stitch=0x55595a)}
    g.shell(lambda c: suit()(c) & (c[:, 1] < 1.52), easef(.016, .013, .017, cuff=.005, waist=.014, calf=.016, shoulder=.012), 'neo', grow=.055, bend=6, tris=6600, pin=neckpin, seed=51)
    c, n = g.at(0, 1.40, -1); g.strap(np.array([g.at(x, 1.40 + .02 * np.cos(x * 9), -1)[0] for x in np.linspace(-.19, .19, 18)]), .05, 'seal', t=.003); g.strap(np.array([g.at(x, 1.40 + .02 * np.cos(x * 9), -1)[0] for x in np.linspace(-.18, .18, 18)]), .014, 'zip', t=.004, lift=.003)
    for s, sg in (('l', 1), ('r', -1)):
        pts = np.array([g.at(sg * .17, y, 0., axis=(-sg, 0, -.25))[0] for y in np.linspace(1.22, .16, 26)]); g.strap(pts, .07, 'panel', t=.0015, lift=.0005); u = P[JI[f'upperarm_{s}']]; g.ring(u - [sg * .02, 0, 0], (sg * .80, .60, 0), .05, 'panel', t=.0012, lift=.0005, seg=26, rmax=.2)
    pads(g, 'pad', t=.006, w=(.14, .2)); cuffs(g, 'seal', .05, .003, -.005); g.collar('seal', h=.075, y=1.495, r=(.066, .068), t=.003); g.collar('neo', h=.035, y=1.497, r=(.082, .084), t=.006); tapes(g, 'seal', [('shin', 'foot', .95)], .05, t=.004)
    c, n = g.at(-.085, 1.33); g.lathe(c, n, [(.024, -.004), (.024, .012), (.020, .015), (.008, .016), (.008, .024), (0, .025)], 'plast', 20); a = nz(np.array([.4, .3, .3])); h = ray(g.bv, limb('l', 'upperarm', 'forearm', .35)[0] + a * .3, -a, .4); g.lathe(h[0], a, [(.026, -.004), (.026, .010), (.022, .016), (0, .017)], 'plast', 20); c, n = side_pt(g, 'r', .68); g.pocket(c, n, .15, .2, 'pad', bulge=.02, nu=4, nv=4); g.finish(1024, 'body', FULL)
if __name__ == '__main__':
    import time
    for k in sys.argv[1:]: t = time.time(); globals()[k](); print(k, round(time.time() - t), 's')
