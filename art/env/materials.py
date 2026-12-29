"""Build packages/client/public/art/materials. Usage: python3 materials.py [name ...]"""
import sys, os, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from lib_tex import *
import lib_fetch as F
OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '../../packages/client/public/art/materials')); os.makedirs(OUT, exist_ok=True)
N = 1024
class M:
    def __init__(s, src=None, res=1, n=N):
        s.n = n; s.src = [src] if src else []
        if src:
            t = F.texture(src, res); s.col = rd(t['col'], n); s.nrm = rd(t['nrm'], n) if 'nrm' in t else flat(n)
            s.rough = rd(t['rough'], n, 1) if 'rough' in t else np.full((n, n), .8, np.float32)
            s.ao = rd(t['ao'], n, 1) if 'ao' in t else np.ones((n, n), np.float32); s.metal = rd(t['metal'], n, 1) if 'metal' in t else np.zeros((n, n), np.float32)
            s.h = rd(t['disp'], n, 1) if 'disp' in t else None; s.alpha = rd(t['alpha'], n, 1) if 'alpha' in t else None
        else:
            s.col = np.full((n, n, 3), .5, np.float32); s.nrm = flat(n); s.rough = np.full((n, n), .8, np.float32); s.ao = np.ones((n, n), np.float32); s.metal = np.zeros((n, n), np.float32); s.h = None; s.alpha = None
    def dirt(s, m, c='#3a2f1e', k=.6, rough=.1):
        """multiply-style grime layer"""
        m = np.clip(m, 0, 1) * k; s.col = s.col * mix(np.ones(3), hexc(c) / max(hexc(c).max(), .01) * .55, m) if m.ndim == 2 else s.col; s.rough = np.clip(s.rough + rough * m, .04, 1); return s
    def crease(s, k=.6, c='#2c261c'):
        a = 1 - s.ao if s.ao.min() < .97 else 1 - cavity(s.h if s.h is not None else lum(s.col)); return s.dirt(np.clip(a * 1.6, 0, 1), c, k)
    def over(s, m, col=None, rough=None, metal=None):
        if col is not None: s.col = mix(s.col, hexc(col) if isinstance(col, str) else col, m)
        if rough is not None: s.rough = mix(s.rough, rough, m)
        if metal is not None: s.metal = mix(s.metal, metal, m)
        return s
def flat(n): a = np.zeros((n, n, 3), np.float32); a[..., :2] = .5; a[..., 2] = 1; return a
def macro(m, seed, k=.12, lo=1, hi=8): m.col = np.clip(m.col * (1 + (noise(m.n, seed, 1.6, lo, hi) - .5)[..., None] * 2 * k), 0, 1); return m
def roll(m, x, y):
    for a in ('col', 'nrm', 'rough', 'ao', 'metal', 'h'):
        v = getattr(m, a)
        if v is not None: setattr(m, a, np.roll(v, (y, x), (0, 1)))
    return m

R = {}  # name -> (fn, metres, role tags, wear 0..2, tint)
def mat(name, metres, role, wear=0, tint=False):
    def d(fn): R[name] = (fn, metres, role, wear, tint); return fn
    return d
def simple(name, metres, role, src, wear=0, tint=False, fl=0, target=None, sat=1., con=1., keep=.5, crease=.35, ns=1., r=(1., 0.), mac=.0, res=1, repaint=False, extra=None):
    def fn():
        m = M(src, res)
        if fl: m.col = flatten(m.col, fl)
        if target: m.col = colorize(m.col, target, 1, keep) if repaint else grade(m.col, target, 1, sat, con)
        else: m.col = grade(m.col, None, 1, sat, con)
        if crease: m.crease(crease)
        if ns != 1: m.nrm = nscale(m.nrm, ns)
        m.rough = np.clip(m.rough * r[0] + r[1], .04, 1)
        if mac: macro(m, len(name) * 7, mac)
        if extra: extra(m)
        return m
    R[name] = (fn, metres, role, wear, tint)

# ------------------------------------------------------------------ wallpapers
def motif_l0(n, strips=4):
    """Our own print: paired pinstripes with a stacked chevron-and-bud column between them. One strip = 0.53 m."""
    S = 2; W = n * S; im = Image.new('L', (W, W), 0); d = ImageDraw.Draw(im); sw = W / strips
    cols = 4; cw = sw / cols; rows = 24; rh = W / rows
    for s in range(strips):
        for c in range(cols):
            x = s * sw + (c + .5) * cw
            for o, a in ((-.44, 120), (-.36, 70), (.36, 70), (.44, 120)): d.rectangle([x + o * cw - 1.4 * S, 0, x + o * cw + 1.4 * S, W], fill=a)
            for r in range(-1, rows + 1):
                y = (r + (.5 if c % 2 else 0)) * rh; w = cw * .22; h = rh * .3
                for k, a in ((0, 230), (.34, 150)):
                    yy = y + k * rh; t = rh * .085
                    d.polygon([(x - w, yy + h), (x, yy), (x + w, yy + h), (x + w, yy + h + t), (x, yy + t * 1.5), (x - w, yy + h + t)], fill=a)
                b = cw * .05; yy = y + rh * .8
                d.ellipse([x - b, yy - b * 1.7, x + b, yy + b * 1.7], fill=200)
    return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255
def damask(n, reps=2):
    """Our own ogee damask: mirrored leaves and a seed head, half-drop repeat."""
    S = 1024; g = Image.new('L', (S, S), 0); d = ImageDraw.Draw(g)
    def leaf(cx, cy, ang, L, w, v=255, curl=.0):
        p = []; q = []
        for i in range(25):
            t = i / 24; a = ang + curl * t; x = cx + math.cos(a) * L * t; y = cy - math.sin(a) * L * t; hw = w * math.sin(math.pi * t ** .8) * (1 - .25 * t); nx, ny = math.sin(a), math.cos(a)
            p.append((x + nx * hw, y + ny * hw)); q.append((x - nx * hw, y - ny * hw))
        d.polygon(p + q[::-1], fill=v); d.line([(cx, cy), (cx + math.cos(ang + curl * .5) * L * .8, cy - math.sin(ang + curl * .5) * L * .8)], fill=0, width=4)
    def unit(cx, cy):
        for sgn in (1, -1):
            f = lambda a: a if sgn == 1 else math.pi - a
            for a, L, w, c, oy in ((.15, 190, 34, .9, 60), (.55, 220, 40, .8, 20), (.95, 210, 38, .55, -40), (1.25, 170, 30, .3, -90), (-.35, 170, 30, -.9, 90), (-.9, 190, 34, -.5, 110)):
                leaf(cx + sgn * 14, cy + oy, f(a), L, w, 255, c * sgn)
            for k in range(9): t = k / 8; x = cx + sgn * (30 + 215 * math.sin(math.pi * t)); y = cy + 250 - 500 * t; d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=190)
        leaf(cx, cy - 40, math.pi / 2, 210, 46, 255); d.ellipse([cx - 40, cy - 60, cx + 40, cy + 50], fill=0); d.ellipse([cx - 27, cy - 46, cx + 27, cy + 36], fill=255)
        for r in range(5): d.ellipse([cx - 7, cy + 70 + r * 26, cx + 7, cy + 88 + r * 26], fill=230)
    for ox in (-S, 0, S):
        for oy in (-S, 0, S): unit(S * .25 + ox, S * .25 + oy); unit(S * .75 + ox, S * .75 + oy)
    t = np.asarray(g.resize((n // reps, n // reps), Image.LANCZOS), np.float32) / 255; return np.tile(t, (reps, reps))
def paper(wear, base, ink, pat, seed, metres=2.12, strips=4, foxing='#6b4a1c', gloss=0.):
    """Real paper scan (relief, creases, roughness) + printed ink layer + age. wear 0..2"""
    src = ['acg:Wallpaper001A', 'acg:Wallpaper001B', 'acg:Wallpaper001C'][min(wear, 2)]
    n = N; m = M(src); tex = rd(F.texture(src)['nrm'], n); m.col = np.ones((n, n, 3), np.float32) * hexc(base); fibre = flatten(rd(F.texture(src)['col'], n), 20)
    m.col *= (.75 + .25 * fibre / fibre.mean()); a, b = nslope(tex); m.nrm = slope2n(a * 1.3, b * 1.3)
    if wear: m2 = rd(F.texture('acg:Wallpaper001A')['nrm'], n); a2, b2 = nslope(m2); a, b = nslope(m.nrm); m.nrm = slope2n(a + a2 * .8, b + b2 * .8)
    x = np.arange(n) / n * strips; sid = x.astype(int); fx = x - sid; rng = np.random.default_rng(seed)
    # printed layer: faded unevenly, worn off where the paper is rubbed
    fade = noise(n, seed + 3, 1.8, 1, 30); rub = noise(n, seed + 4, .9, 20, 400)
    im = pat * (.62 + .38 * sm(.25, .75, fade)) * (1 - .55 * sm(.62 - .05 * wear, .8, rub))
    m.col = mix(m.col, hexc(ink), im * .62); m.rough = np.clip(.82 - im * (.1 + gloss), .2, 1); m.nrm = nadd(m.nrm, blur(pat, .6), .5)
    tone = (rng.random(strips) - .5) * .05; m.col *= (1 + tone[sid])[None, :, None].astype(np.float32)   # strips from different rolls
    # yellowing toward skirting / cornice is left to the renderer; here: blotches, nicotine and fingers
    m.col = m.col * mix(np.ones(3), np.array([.93, .86, .68], np.float32), sm(.35, .85, noise(n, seed + 5, 2.0, 1, 24)) * .7)
    # seams: butt joints with slightly lifted, dirty edges
    dist = np.minimum(fx, 1 - fx) * n / strips; wob = noise(n, seed + 6, 1.5, 2, 40)[:, :1]; seam = np.exp(-(dist[None] / (.9 + wear * .5)) ** 2) * (.45 + .8 * wob); lift = np.exp(-(dist[None] / 5.) ** 2) * sm(.45, .7, noise(n, seed + 7, 1.6, 2, 16, ax=.01))
    m.col *= (1 - .42 * seam[..., None]); m.nrm = nadd(m.nrm, lift.astype(np.float32), 3 + 3 * wear); m.ao = np.clip(m.ao - seam * .5, 0, 1)
    # damp: tide marks
    fill, ring = stains(n, seed + 20 + wear, [.0, .3, .26][wear], 2, 2, run=1.2); k = [0, .5, .5][wear]
    m.col = m.col * mix(np.ones(3), np.array([.82, .69, .46], np.float32), fill * k * .75) * mix(np.ones(3), np.array([.52, .36, .19], np.float32), ring * k * .8); m.rough = np.clip(m.rough + ring * .08 - fill * .05, .1, 1)
    bub = noise(n, seed + 30, 2., 6, 30) * fill; m.nrm = nadd(m.nrm, bub, 5 * k)
    speck = sm(.80 - .03 * wear, .9, noise(n, seed + 40, .3, 40, 420)) * sm(.5, .8, noise(n, seed + 41, 1.6, 2, 20)); m.col = mix(m.col, hexc(foxing), speck * (.12 + .08 * wear))
    if wear == 2:  # torn away: show the backing paper and grey plaster beneath
        pl = M('acg:Plaster005'); pl.col = grade(pl.col, '#a59a82', 1, .8, 1.15)
        # paper lets go along the vertical seams: long smooth tongues, widest where the glue failed
        yn = np.arange(n) / n; hw = np.zeros((n, strips), np.float32)
        for j, (c, L, W) in enumerate(((.30, .24, 74), (.0, .0, 0), (.74, .17, 46), (.12, .10, 26))):
            if W: q = np.abs((yn - c + .5) % 1 - .5) / L; u = np.clip(((yn - c + .5) % 1 - .5) / L * .5 + .5, 0, 1); hw[:, j] = W * (sm(0, .07, u) * (1 - u) ** .8) * (.35 + 1.5 * noise(n, seed + 50 + j, 1.9, 2, 40)[:, 7])
        near = np.round(x).astype(int) % strips; signed = (x - np.round(x)) * n / strips; asym = np.where(signed > 0, 1., .22)
        gapw = hw[:, near] * asym[None] + (noise(n, seed + 53, 1.8, 6, 90) - .5) * 5; e = gapw - np.abs(signed)[None]; on = hw[:, near] > 3
        hole = sm(0, 1.6, e) * on; back = np.zeros((n, n), np.float32); curl = np.exp(-((e + 7) / 5.) ** 2) * on; under = np.exp(-((e - 5) / 7.) ** 2) * (e > 0) * on
        m.col = np.clip(m.col * (1 + .16 * curl[..., None] - .22 * (np.exp(-((e + 17) / 5.) ** 2) * on)[..., None]), 0, 1).astype(np.float32); hole = hole.astype(np.float32); curl = curl.astype(np.float32)
        sh = (under * .75).astype(np.float32); m.col = mix(m.col, pl.col, hole) * (1 - sh[..., None] * .9); a1, b1 = nslope(m.nrm); a2, b2 = nslope(pl.nrm)
        m.nrm = slope2n(mix(a1, a2, hole), mix(b1, b2, hole)); m.nrm = nadd(m.nrm, blur(1 - hole, .8), 5); m.nrm = nadd(m.nrm, blur(curl, 2), 9)
        m.rough = mix(m.rough, .92, hole); m.ao = np.clip(m.ao - sh * .8, 0, 1); m.src.append('acg:Plaster005')
    return m
for i, (nm, w) in enumerate((('wallpaper', 0), ('wallpaper_stained', 1), ('wallpaper_peeling', 2))):
    R[nm] = ((lambda w=w: paper(w, '#c6b063', '#9c8135', motif_l0(N), 100 + w * 0)), 2.12, 'wall.wallpaper', w, False)
def flock(w):
    p = damask(N, 2); m = paper(w, '#6e2b2e', '#451519', p, 300, foxing='#1c1210', gloss=.0); g = noise(N, 9, 1., 60, 500)
    m.rough = np.clip(m.rough * .55 + p * .42 + (g - .5) * .1, .2, 1); m.nrm = nadd(m.nrm, blur(p, .8), 1.8); m.nrm = nadd(m.nrm, g * p, 1.2); return m
for nm, w in (('hotel_damask', 0), ('hotel_damask_stained', 1), ('hotel_damask_peeling', 2)): R[nm] = ((lambda w=w: flock(w)), 2.12, 'wall.hotel', w, False)
def gold(): return paper(0, '#8a7a55', '#5f4d2c', damask(N, 2), 330, gloss=.25)
R['hotel_damask_gold'] = (gold, 2.12, 'wall.hotel', 0, False)

# ------------------------------------------------------------------ carpets
def carpet(src, target, metres, wear, seed, extra=None, pile=1.):
    def fn():
        m = M(src); n = m.n; m.col = flatten(m.col, 30); m.col = colorize(m.col, target, 1, .3); m.nrm = nscale(m.nrm, pile); m.crease(.7, '#241c10')
        fl = noise(n, seed, .2, 120, 500); m.col *= (.86 + .28 * fl)[..., None]
        if extra: extra(m)
        path = sm(.35, .75, noise(n, seed + 1, 2, 1, 6)); m.col = m.col * (1 - .10 * path[..., None]); m.dirt(blur(sm(.4, .95, noise(n, seed + 2, 2.4, 2, 20)), 12), '#4a3a20', .28)
        if wear:
            f, r = stains(n, seed + 5, .34, 2, 1); f = blur(f, 26); r = r * .25; d = .5 if wear == 1 else .3; m.col = m.col * mix(np.ones(3), np.array([.5, .43, .33], np.float32), f * d) * mix(np.ones(3), np.array([.5, .4, .26], np.float32), r * d * .7)
        if wear == 1: # damp: pile matted, water sitting in it
            wet = sm(.1, .8, f); m.rough = np.clip(m.rough - wet * .42, .42, 1); m.nrm = nadd(m.nrm, noise(n, 77, 2.4, 4, 30) * wet, 2, 1 - .5 * wet)
        if wear == 2:
            th = .6 * sm(.72, .9, noise(n, seed + 9, 1.8, 2, 40)); b = M('ph:hessian_230'); bc = grade(b.col, '#4f4330', 1, .8, 1.1); m.col = mix(m.col, bc, th * .8); m.nrm = nadd(m.nrm, 1 - th, 4)
        return m
    return fn
R['carpet'] = (carpet('acg:Carpet016', '#8d7a4c', 1.4, 0, 11), 1.4, 'floor.carpet', 0, False)
R['carpet_damp'] = (carpet('acg:Carpet016', '#75643c', 1.4, 1, 21), 1.8, 'floor.carpet', 1, False)
R['carpet_worn'] = (carpet('acg:Carpet016', '#83724a', 1.4, 2, 31), 1.8, 'floor.carpet', 2, False)
def tiles_off(m):  # office carpet tiles 0.5 m, laid quarter-turned
    n = m.n; k = 4; s = n // k; yy, xx = np.mgrid[0:n, 0:n]; q = ((xx // s + yy // s) % 2)[..., None]; r = np.random.default_rng(4).random((k, k)); m.col = np.where(q, np.rot90(m.col), m.col) * (1 + (r[yy // s, xx // s] - .5) * .14)[..., None].astype(np.float32); m.nrm = np.where(q, np.rot90(m.nrm), m.nrm)
    d = np.minimum(np.minimum(xx % s, s - xx % s), np.minimum(yy % s, s - yy % s)); e = np.exp(-(d / 1.6) ** 2); m.col *= (1 - .5 * e[..., None]).astype(np.float32); m.nrm = nadd(m.nrm, 1 - e.astype(np.float32), 2.5)
R['carpet_office'] = (carpet('acg:Carpet012', '#646b70', 2, 0, 41, tiles_off, .8), 2.0, 'floor.carpet', 0, True)
def hc(m, c1='#5a1d24', c2='#b08d4a', c3='#2a2f33'):
    n = m.n; p = np.roll(damask(n, 2), n // 8, 0); yy, xx = np.mgrid[0:n, 0:n] / n; tri = np.abs(((xx * 4 + yy * 4) % 1) - .5) * 2; tr2 = np.abs(((xx * 4 - yy * 4) % 1) - .5) * 2
    lat = np.maximum(sm(.9, .94, tri), sm(.9, .94, tr2)); dots = sm(.86, .9, tri * tr2); L = lum(m.col)[..., None] / lum(m.col).mean()
    c = hexc(c1) * np.ones((n, n, 3), np.float32); c = mix(c, hexc(c3), sm(.4, .6, p) * .85); c = mix(c, hexc(c2), lat * .8); c = mix(c, hexc(c3) * .6, dots); m.col = np.clip(c * L, 0, 1)
R['hotel_carpet'] = (carpet('acg:Carpet013', '#777777', 1.6, 0, 51, hc, 1.), 1.8, 'floor.hotelcarpet', 0, False)
R['hotel_carpet_worn'] = (carpet('acg:Carpet013', '#777777', 1.6, 2, 61, hc, 1.), 1.8, 'floor.hotelcarpet', 1, False)
R['hotel_carpet_damp'] = (carpet('acg:Carpet013', '#777777', 1.6, 1, 71, hc, 1.), 1.8, 'floor.hotelcarpet', 2, False)

# ------------------------------------------------------------------ ceilings
def droptile(wear, seed=500):
    """Mineral fibre lay-in tiles 0.6 m in an exposed T-bar grid; 4x4 tiles = 2.4 m."""
    n = N; k = 4; s = n // k; m = M('acg:Styrofoam002' if False else 'acg:Plaster001'); rng = np.random.default_rng(seed); yy, xx = np.mgrid[0:n, 0:n]
    m.col = np.ones((n, n, 3), np.float32) * hexc('#cfc8b2'); m.nrm = nscale(m.nrm, .5)
    pits = sm(.70, .76, noise(n, seed, .15, 60, 420)) ; worm = warp(noise(n, seed + 1, .6, 40, 260), (noise(n, 3, 1., 20, 90) - .5) * 14, 0); fis = sm(.71, .75, worm); p = np.clip(pits + fis, 0, 1)
    p = blur(p, .5); m.col *= (1 - .38 * p)[..., None]; m.nrm = nadd(m.nrm, 1 - blur(p, .7), 2.2); m.ao = 1 - .4 * p; m.rough[:] = .93
    r = rng.random((k, k)); age = r[yy // s, xx // s]; m.col *= (1 + (age - .5) * .1)[..., None].astype(np.float32) * mix(np.ones(3), np.array([1, .96, .86], np.float32), (r.T[yy // s, xx // s]).astype(np.float32))
    dx = np.minimum(xx % s, s - 1 - xx % s); dy = np.minimum(yy % s, s - 1 - yy % s); d = np.minimum(dx, dy).astype(np.float32)
    ctr = [(.375, .5), (.88, .13), (.12, .86)]; f, g = stains(n, seed + 8, [0, .26, .2][wear], 2, 2, centres=ctr); kf = [0, .55, .55][wear]
    m.col = m.col * mix(np.ones(3), np.array([.78, .6, .34], np.float32), f * kf * .8) * mix(np.ones(3), np.array([.45, .3, .15], np.float32), g * kf * .85)
    m.col *= (1 - .3 * np.exp(-((d - 7) / 5) ** 2))[..., None]  # dust line beside the bar
    if wear == 2:
        for (i, j) in ((1, 2), (3, 0)):  # tiles gone: dark plenum
            q = (xx // s == i) & (yy // s == j) & (d > 5); dk = blur(q.astype(np.float32), 3); v = np.clip((d - 5) / 90, 0, 1); m.col = np.where(q[..., None], hexc('#14110d') * (1.3 - v[..., None]) + noise(n, 8, 1.5, 4, 60)[..., None] * .02, m.col).astype(np.float32); m.rough[q] = 1; m.ao[q] = .15; m.nrm = np.where(q[..., None], flat(n), m.nrm)
    bar = 1 - sm(4.4, 5.2, d); gap = np.exp(-((d - 5.6) / .9) ** 2); bc = hexc('#d6d0be') * (1 - .25 * noise(n, seed + 9, 1.2, 8, 200)[..., None]); rust = sm(.62, .74, noise(n, seed + 10, 1.4, 6, 160)) * [.25, .8, 1.][wear]; bc = mix(bc, hexc('#6d4424'), rust)
    m.col = mix(m.col, bc, bar) * (1 - .75 * gap[..., None]); m.rough = mix(m.rough, .45 + .4 * rust, bar); m.metal = bar * .0; hgt = blur(bar.astype(np.float32), .7); a, b = nslope(m.nrm); kk = 1 - bar; m.nrm = nadd(slope2n(a * kk, b * kk), hgt, 5); m.ao = np.clip(m.ao * (1 - .6 * gap), 0, 1); m.src = ['acg:Plaster001']; return m
for nm, w in (('droptile', 0), ('droptile_stained', 1), ('droptile_missing', 2)): R[nm] = ((lambda w=w: droptile(w)), 2.4, 'ceil.droptile', w, True)
def damp_over(seed, amt, k, c=(.72, .6, .42), rc=(.45, .33, .2)):
    def f(m):
        a, b = stains(m.n, seed, amt, 2, 1, run=.6); m.col = m.col * mix(np.ones(3), np.array(c, np.float32), a * k * .7) * mix(np.ones(3), np.array(rc, np.float32), b * k * .4); m.rough = np.clip(m.rough - a * .08, .05, 1)
    return f
def runs(seed, amt, k, c='#3a3226'):
    def f(m): m.dirt(np.maximum(drips(m.n, seed, amt, 0, .9), np.roll(drips(m.n, seed + 9, amt * .7, 0, .7), m.n // 2, 0)), c, k)
    return f
def both(*fs):
    def f(m):
        for g in fs: g(m)
    return f
simple('plaster_ceiling', 2.5, 'ceil.plaster', 'acg:Plaster003', 0, True, fl=60, target='#c4b696', sat=.8, extra=damp_over(3, .1, .4), mac=.05)
simple('plaster_ceiling_cracked', 2.5, 'ceil.plaster', 'acg:PaintedPlaster017', 1, True, target='#bdae8c', sat=.7, con=1.2, extra=damp_over(5, .3, .85))
simple('plaster_ceiling_flaking', 2.5, 'ceil.plaster', 'acg:PaintedPlaster015', 2, False, target='#a99b7d', sat=.8, extra=damp_over(6, .4, .9))

# ------------------------------------------------------------------ concrete & plaster walls
simple('concrete_wall', 2.5, 'wall.concrete ceil.concrete', 'acg:Concrete042A', 0, True, fl=110, target='#85827a', sat=.9, con=1.12, crease=.4, extra=damp_over(13, .1, .3))
simple('concrete_wall_board', 2.5, 'wall.concrete ceil.concrete', 'acg:Concrete044A', 0, True, fl=140, target='#7f7c74', con=1.2, ns=1.3, extra=runs(17, .25, .45))
simple('concrete_wall_stained', 2.5, 'wall.concrete ceil.concrete', 'ph:concrete_wall_007', 1, True, target='#7a766b', sat=.8, con=1.2, extra=both(runs(14, .45, .95), damp_over(15, .28, .55)))
simple('concrete_wall_spalled', 2.5, 'wall.concrete ceil.concrete', 'acg:Concrete042B', 2, False, fl=160, target='#79756c', sat=.95, con=1.12, extra=runs(19, .35, .7, '#3b2a1c'))
simple('concrete_block', 2.0, 'wall.concrete', 'ph:concrete_block_wall_02', 1, True, target='#7b786f', sat=.8, con=1.1, extra=runs(23, .3, .5))
def dado(m):  # two-tone institutional gloss paint, scraped
    pass
simple('plaster_painted', 2.5, 'wall.panel wall.plaster', 'acg:Plaster004', 0, True, fl=80, target='#b3b3a8', sat=.7, con=1.15, r=(.75, 0), extra=damp_over(43, .08, .35), mac=.05)
simple('plaster_painted_worn', 2.5, 'wall.panel wall.plaster', 'acg:PaintedPlaster012', 1, True, fl=120, target='#9d9f92', sat=.6, con=1.25, extra=both(runs(44, .4, .8), damp_over(45, .2, .5)))
simple('plaster_peeling', 2.5, 'wall.panel wall.plaster', 'acg:PaintedPlaster009', 2, False, target='#8d9082', sat=.75, con=1.05, extra=runs(46, .4, .7))
def partition():
    m = M('acg:Fabric066'); n = m.n; m.col = np.tile(m.col[::2, ::2], (2, 2, 1)); m.nrm = np.tile(m.nrm[::2, ::2], (2, 2, 1)); m.rough = np.tile(m.rough[::2, ::2], (2, 2)); m.ao[:] = 1; m.col = flatten(m.col, 40); m.col = colorize(m.col, '#8f9697', 1, .2)
    yy, xx = np.mgrid[0:n, 0:n]; w = n // 2; d = np.minimum(xx % w, w - 1 - xx % w).astype(np.float32); fr = 1 - sm(8, 9, d); gp = np.exp(-((d - 9.5) / 1.2) ** 2); mid = np.exp(-(d / .9) ** 2)
    m.col = mix(m.col, hexc('#7d7b73') * (.9 + .2 * noise(n, 3, 1.2, 4, 200)[..., None]), fr) * (1 - .7 * np.maximum(gp, mid))[..., None]; m.rough = mix(m.rough, .42, fr); a, b = nslope(m.nrm); m.nrm = nadd(slope2n(a * (1 - fr), b * (1 - fr)), blur(fr, 1.2) - .8 * mid, 4)
    m.ao = np.clip(1 - gp * .6, 0, 1); damp_over(71, .14, .45)(m); m.dirt(blur(sm(.4, .95, noise(n, 72, 2.4, 2, 16)), 10), '#3f3a30', .25); return m
R['office_partition'] = (partition, 2.0, 'wall.panel', 0, True)

# ------------------------------------------------------------------ concrete floors
simple('concrete_floor', 3.0, 'floor.concrete', 'acg:Concrete036', 0, True, fl=150, target='#6d6a62', sat=.8, con=1.2, extra=damp_over(52, .16, .5, (.7, .66, .58), (.6, .55, .48)))
def oily(m): f, r = stains(m.n, 57, .14, 3, 1); m.col *= mix(np.ones(3), np.array([.3, .28, .26], np.float32), f * .8); m.rough = np.clip(m.rough - f * .42, .12, 1)
simple('concrete_floor_stained', 3.0, 'floor.concrete', 'ph:garage_floor', 1, True, target='#5f5b54', sat=.6, con=1.25, extra=both(damp_over(55, .3, .6, (.62, .58, .5), (.55, .48, .4)), oily))
simple('concrete_floor_cracked', 3.0, 'floor.concrete', 'ph:concrete_floor_damaged_01', 2, True, target='#5c5750', sat=.7, con=1.15, extra=oily)
simple('concrete_floor_painted', 3.0, 'floor.concrete', 'ph:painted_concrete', 1, False, target='#4c5a50', sat=.45, con=1.05, extra=oily)

# ------------------------------------------------------------------ metal
simple('metal_corrugated', 2.0, 'wall.metal ceil.metal', 'ph:worn_corrugated_iron', 0, False, target='#5d5a55', sat=1., con=1.2, extra=runs(81, .45, .8, '#5a3014'))
simple('metal_corrugated_rust', 2.0, 'wall.metal ceil.metal', 'acg:CorrugatedSteel007B', 1, False, target='#69503f', sat=.75, con=1., extra=runs(83, .4, .7, '#3b1f10'))
def panelize(m, seams=2, c='#2a2320'):
    n = m.n; yy, xx = np.mgrid[0:n, 0:n]; w = n // seams; d = np.minimum(np.minimum(xx % w, w - 1 - xx % w), np.minimum(yy, n - 1 - yy)).astype(np.float32); g = np.exp(-(d / 2.2) ** 2); lip = np.exp(-((d - 10) / 7) ** 2)
    s = n // 16; bx = (xx % s) - s // 2; by = (yy % s) - s // 2; near = np.abs(np.where(np.abs(d - 16) < 9, 0, 99)); 
    # rivets on both sides of every joint
    riv = np.zeros((n, n), np.float32)
    for sx in range(seams):
        for k in range(16):
            for ox in (-17, 17):
                cx = (sx * w + ox) % n; cy = k * s + s // 2; dx = np.abs(xx - cx); dx = np.minimum(dx, n - dx); riv = np.maximum(riv, np.sqrt(np.clip(1 - (dx ** 2 + (yy - cy) ** 2) / 25., 0, 1)))
    m.nrm = nadd(m.nrm, (riv - 1.2 * g).astype(np.float32), 5); m.ao = np.clip(m.ao - g * .7, 0, 1); m.dirt(g + np.clip(blur((riv > 0).astype(np.float32), 3) - riv, 0, 1), c, .9)
simple('metal_painted', 2.0, 'wall.metal', 'acg:PaintedMetal010', 0, True, target='#5f6a66', sat=.7, con=1.05, extra=both(panelize, runs(85, .35, .8, '#4a2814')))
simple('metal_painted_rust', 2.0, 'wall.metal', 'ph:rusty_metal_04', 1, False, target='#55504a', sat=1., con=1.05, extra=both(panelize, runs(87, .4, .7, '#42200f')))
simple('metal_plates_rust', 2.4, 'wall.metal ceil.metal', 'acg:MetalPlates010', 2, False, target='#5a4335', sat=.62, con=1., extra=runs(89, .4, .6, '#2c170c'))
simple('diamond_plate', 1.2, 'floor.grate', 'acg:DiamondPlate006C', 0, False, target='#4e4c47', sat=.35, con=.9, extra=oily)
simple('diamond_plate_rust', 1.2, 'floor.grate', 'ph:metal_grate_rusty', 1, False, target='#50382a', sat=.8, con=1.2, extra=oily)
def grate(src, target, seed):
    def fn():
        m = M(src); a = m.alpha if m.alpha is not None else np.ones((m.n, m.n)); m.col = grade(m.col, target, 1, .9, 1.1); dep = blur(a, 2); sh = np.clip(1 - np.roll(blur(a, 4), 6, 0) * 1.2, 0, 1)
        deep = hexc('#0b0a09') * (.6 + sh[..., None] * 1.6); m.col = mix(deep, m.col, a); m.rough = mix(1., np.clip(m.rough, .35, 1), a); m.metal *= a; m.nrm = nadd(mix(flat(m.n), m.nrm, a), blur(a, .8), 4); m.ao = mix(.12, 1., a); m.dirt(sm(.5, .85, noise(m.n, seed, 1.6, 2, 60)) * a, '#5a2f16', .6); return m
    return fn
R['metal_grate'] = (grate('acg:MetalWalkway009', '#5b5954', 91), 1.0, 'floor.grate', 0, False)
R['metal_grate_rust'] = (grate('acg:MetalWalkway010', '#54402f', 93), 1.0, 'floor.grate', 1, False)

# ------------------------------------------------------------------ brick, tile
simple('brick', 2.0, 'wall.brick', 'ph:red_brick', 0, False, fl=200, target='#5b4038', sat=.75, con=1.1, extra=runs(101, .3, .5, '#25201c'))
simple('brick_sooty', 2.0, 'wall.brick', 'ph:brick_wall_10', 1, False, target='#443a37', sat=.7, con=1.2, extra=both(runs(103, .5, .8, '#1d1a18'), damp_over(104, .2, .4, (.6, .55, .5), (1.4, 1.35, 1.25))))
simple('brick_plastered', 2.0, 'wall.brick', 'acg:PaintedPlaster014', 2, False, target='#6b6258', sat=.8, con=1.05, extra=runs(105, .45, .8))
simple('brick_dark_mixed', 2.0, 'wall.brick', 'ph:worn_brick_wall', 1, False, target='#4b423b', sat=.8, con=1.15, extra=runs(107, .35, .6))
def pool(src, wear, seed, target='#cdd8d4', sat=.6):
    def fn():
        m = M(src); m.col = grade(m.col, target, 1, sat, 1.05); m.rough = np.clip(m.rough * (.55 + .15 * wear), .06, 1); n = m.n
        gr = sm(.0, .35, blur(1 - m.ao, 1)) if m.ao.min() < .9 else np.clip(1 - cavity(m.h) , 0, 1); m.dirt(gr * (.55 + .7 * noise(n, seed, 1.6, 2, 40)), '#6b5f3a', .7 + .15 * wear); lime = drips(n, seed + 1, .3, 0, .8); m.dirt(lime, '#7a704c', .25 + .3 * wear); m.rough = np.clip(m.rough + lime * .25 + sm(.5, .9, noise(n, seed + 2, 1.2, 4, 90)) * .12, .05, 1)
        if wear: f, r = stains(n, seed + 4, .12 * wear, 2, 2); m.col *= mix(np.ones(3), np.array([.74, .72, .58], np.float32), f * .5)
        return m
    return fn
R['pool_tile'] = (pool('acg:Tiles133A', 0, 111), 1.5, 'wall.tile floor.tile ceil.tile', 0, True)
R['pool_tile_dirty'] = (pool('acg:Tiles133C', 1, 113, '#bccac4'), 1.5, 'wall.tile floor.tile ceil.tile', 1, True)
R['pool_tile_broken'] = (pool('acg:Tiles133D', 2, 115, '#aeb7ab'), 1.5, 'wall.tile floor.tile', 2, False)
R['pool_tile_blue'] = (pool('acg:Tiles134B', 1, 117, '#5b8f98', .5), 1.5, 'wall.tile floor.tile', 0, False)
simple('tile_floor_office', 2.4, 'floor.tile', 'acg:Tiles141', 1, True, target='#8d897c', sat=.7, con=1.1, extra=damp_over(119, .25, .5))
simple('linoleum', 2.0, 'floor.tile floor.wood', 'ph:old_linoleum_flooring_01', 1, False, target='#8a7a5a', sat=.6, con=1.05, extra=damp_over(121, .25, .6))
def silty(m): f, r = stains(m.n, 131, .5, 2, 2); m.col = m.col * mix(np.ones(3), np.array([.35, .36, .28], np.float32), f * .8); m.rough = np.clip(m.rough * .4, .05, 1)
simple('water_floor', 2.4, 'floor.water', 'ph:worn_tile_floor', 1, False, target='#3f4a46', sat=.7, extra=silty)

# ------------------------------------------------------------------ wood
simple('wood_panel', 2.0, 'wall.wood wall.panel', 'ph:wooden_panels', 0, False, target='#4a3222', sat=.75, con=1.1)
simple('wood_panel_coffer', 2.0, 'wall.wood', 'ph:dark_paneled_wood', 1, False, target='#3b291d', sat=.8, con=1.25)
simple('parquet', 2.0, 'floor.wood', 'acg:WoodFloor070', 0, False, target='#5d402a', sat=.75, con=1.15, crease=.5, extra=damp_over(141, .1, .4))
simple('parquet_worn', 2.0, 'floor.wood', 'ph:herringbone_parquet', 1, False, target='#5f4a35', sat=.75, con=1.25, extra=damp_over(143, .3, .7))
simple('wood_floor_boards', 2.4, 'floor.wood', 'ph:old_wood_floor', 2, False, target='#4f4136', sat=.8, con=1.15)
simple('plywood', 1.6, 'prop.wood', 'ph:plywood', 0, False, target='#96774f', sat=.8, con=1.15, extra=damp_over(145, .16, .5))
def sid(wear, seed, target):
    def fn():
        m = M('acg:WoodSiding009'); m.col = grade(m.col, target, 1, .8, 1.1); n = m.n; m.crease(.8, '#1c1d20'); runs(seed, .4 + .2 * wear, .55 + .25 * wear, '#2c2f2c')(m)
        w = M('ph:weathered_planks'); wc = grade(np.rot90(w.col), '#6a625a', 1, .8, 1.2); v = noise(n, seed + 1, .9, 6, 260, ax=.35); t = np.quantile(v, .96 - .16 * wear); k = sm(t, t + .012, v); m.col = mix(m.col, wc, k); m.nrm = nadd(m.nrm, 1 - blur(k, .6), 2.5); m.rough = mix(m.rough, .92, k); m.src.append('ph:weathered_planks'); return m
    return fn
R['siding'] = (sid(0, 151, '#8b919b'), 2.2, 'wall.siding', 0, True)
R['siding_peeling'] = (sid(2, 153, '#80868e'), 2.2, 'wall.siding', 2, True)

# ------------------------------------------------------------------ rock, ground
def wetrock(m): w = sm(.45, .75, noise(m.n, 161, 1.8, 1, 14)); m.col *= (1 - .35 * w)[..., None]; m.rough = np.clip(m.rough - .4 * w, .18, 1)
simple('rock_wall', 3.0, 'wall.rock ceil.rock', 'acg:Rock030', 0, False, fl=200, target='#4d443c', sat=.7, con=1.2, extra=wetrock)
simple('rock_wall_wet', 3.0, 'wall.rock ceil.rock', 'acg:Rock050', 1, False, fl=200, target='#453b34', sat=.6, con=1.2, extra=wetrock)
simple('rock_wall_limestone', 3.0, 'wall.rock ceil.rock', 'acg:Rock062', 1, False, fl=220, target='#574e43', sat=.8, con=1.2, extra=wetrock)
simple('rock_floor', 2.5, 'floor.rock', 'ph:rock_ground_02', 0, False, fl=160, target='#463d34', sat=.6, con=1.1, extra=wetrock)
simple('rock_floor_mud', 2.5, 'floor.rock', 'ph:brown_mud_02', 1, False, fl=160, target='#3d332a', sat=.7, con=1.1, extra=wetrock)
simple('snow', 2.5, 'floor.snow', 'ph:snow_02', 0, True, fl=200, target='#a9b4c0', sat=.7, con=1.0, crease=0)
def dsnow(m): g = M('ph:brown_mud_dry'); gc = grade(g.col, '#4a4a4c', 1, .5, 1.1); v = noise(m.n, 171, 1.4, 3, 120); k = sm(.56, .68, v); m.col = mix(m.col, gc, k * .85); a, b = nslope(m.nrm); c, d = nslope(g.nrm); m.nrm = nadd(slope2n(mix(a, c, k), mix(b, d, k)), 1 - k, 5); m.src.append('ph:brown_mud_dry')
simple('snow_dirty', 2.5, 'floor.snow', 'ph:snow_02', 1, True, target='#9aa4ae', sat=.6, con=1.3, crease=.2, extra=dsnow)
simple('mud_frozen', 2.5, 'floor.snow', 'ph:brown_mud_dry', 2, False, target='#4b4642', sat=.55, con=1.1, extra=lambda m: setattr(m, 'rough', np.clip(m.rough - .35 * sm(.5, .7, noise(m.n, 173, 1.8, 2, 20)), .15, 1)))
simple('asphalt', 3.0, 'floor.asphalt', 'acg:Asphalt025B', 0, True, target='#44454a', sat=.7, con=1.3, extra=damp_over(181, .2, .5, (.6, .6, .62), (.8, .8, .8)))
simple('asphalt_cracked', 3.0, 'floor.asphalt', 'acg:Asphalt021', 1, True, target='#404146', sat=.7, con=1.25, extra=oily)
simple('pavement', 2.4, 'floor.asphalt', 'ph:pavement_06', 0, True, target='#5a5953', sat=.5, con=1.15, extra=damp_over(183, .2, .4, (.7, .7, .7), (.8, .8, .8)))
simple('pavement_cracked', 2.4, 'floor.asphalt', 'ph:cracked_concrete', 2, True, target='#57554f', sat=.5, con=1.1)
simple('void_wall', 2.5, 'wall.void', 'ph:plastered_wall_05', 0, True, target='#1a1b1f', sat=.6, con=1.2)

# ------------------------------------------------------------------ prop surfaces
def crumple(m):
    p = M('acg:Paper003'); a, b = nslope(m.nrm); c, d = nslope(p.nrm); m.nrm = slope2n(a * .6 + c * 1.6, b * .6 + d * 1.6); m.col = np.clip(m.col * (lum(p.col) / lum(p.col).mean())[..., None] ** 1.6, 0, 1); m.rough = np.clip(m.rough - .2, .3, 1); damp_over(191, .2, .5)(m)
simple('tarp_green', 1.2, 'prop.tarp', 'acg:Fabric063', 0, False, target='#4b5446', sat=.6, con=1.1, extra=crumple)
simple('canvas_green', .6, 'prop.fabric', 'acg:Fabric063', 0, False, target='#5a5a43', sat=.8, con=1.1, extra=damp_over(193, .15, .4))
simple('rust', 1.0, 'prop.metal', 'acg:Rust006', 1, False, target='#5c3a28', sat=.75, con=1.15)
simple('brass', .6, 'prop.metal', 'acg:Metal008', 0, False, target='#8f7440', sat=.8, con=1.1, r=(1., .06), extra=lambda m: (setattr(m, 'metal', np.ones_like(m.metal)), m.dirt(sm(.45, .85, noise(m.n, 197, 1.5, 3, 90)), '#3b2f16', .8, .5)))
simple('steel_worn', .8, 'prop.metal', 'acg:Metal046B', 1, False, target='#7b7974', sat=.7, con=1.2)
simple('rubber', .5, 'prop.rubber', 'acg:Rubber004', 0, False, target='#232322', con=1.1, extra=lambda m: m.dirt(np.zeros((m.n, m.n)), k=0))
simple('leather_worn', .6, 'prop.leather', 'acg:Leather014', 1, False, target='#46301f', sat=.75, con=1.25)
simple('fabric', .5, 'prop.fabric', 'acg:Fabric045', 0, False, target='#77694c', sat=.8, con=1.1, extra=damp_over(199, .15, .4), repaint=True, keep=.3)
simple('cardboard', .8, 'prop.cardboard', 'acg:Cardboard004', 0, False, target='#8a6b45', sat=.8, con=1.2, repaint=True, keep=0., extra=damp_over(201, .2, .6))
simple('wood_furn', 1.4, 'prop.wood', 'acg:Wood066', 0, False, target='#5a4030', sat=.75, con=1.15, crease=0)
simple('plastic_aged', .5, 'prop.plastic', 'acg:Plastic018B', 1, True, target='#b7ad91', sat=1., con=1.2)

def write(name):
    fn, metres, role, wear, tint = R[name]; m = fn(); orm = np.dstack([m.ao, m.rough, m.metal])
    q = -14 if name.startswith('droptile') or 'carpet' in name else 0; save_webp(f'{OUT}/{name}_col.webp', m.col, 70 + q); save_webp(f'{OUT}/{name}_nrm.webp', m.nrm, 72 + q); save_webp(f'{OUT}/{name}_orm.webp', orm, 55 + q); return m.src
def manifest():
    p = f'{OUT}/materials.json'; j = {}
    for k, (fn, metres, role, wear, tint) in R.items():
        if all(os.path.exists(f'{OUT}/{k}_{x}.webp') for x in ('col', 'nrm', 'orm')):
            j[k] = {'metres': metres, 'col': f'{k}_col.webp', 'nrm': f'{k}_nrm.webp', 'orm': f'{k}_orm.webp', **({'tint': True} if tint else {}), 'use': role.split(), 'wear': wear, 'avg': '#%02x%02x%02x' % tuple(int(v) for v in np.asarray(Image.open(f'{OUT}/{k}_col.webp').resize((8, 8), Image.BOX)).reshape(-1, 3).mean(0))}
    open(p + '.tmp', 'w').write(json.dumps(j, indent=1)); os.replace(p + '.tmp', p)
KEEP = 'wallpaper wallpaper_stained wallpaper_peeling hotel_damask carpet carpet_damp carpet_office hotel_carpet droptile droptile_stained droptile_missing plaster_ceiling concrete_wall concrete_wall_stained concrete_floor concrete_floor_stained plaster_painted office_partition metal_painted metal_corrugated_rust diamond_plate metal_grate brick pool_tile pool_tile_dirty rock_wall rock_floor snow asphalt siding wood_panel parquet plywood tarp_green fabric rust wood_furn leather_worn cardboard rubber steel_worn plastic_aged'.split()
R = {k: v for k, v in R.items() if k in KEEP}
if __name__ == '__main__':
    names = sys.argv[1:] or list(R); srcs = {}; sp = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'material_sources.json')
    if os.path.exists(sp): srcs = json.load(open(sp))
    for i, k in enumerate(names):
        try: srcs[k] = write(k)
        except Exception as e: print('FAIL', k, repr(e)); continue
        print(k, sum(os.path.getsize(f'{OUT}/{k}_{x}.webp') for x in ('col', 'nrm', 'orm')) // 1024, 'KB', flush=True)
        if i % 8 == 7: manifest()
    manifest(); open(sp, 'w').write(json.dumps(dict(sorted(srcs.items())), indent=1))
