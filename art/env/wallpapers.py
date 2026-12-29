"""Clean wallpapers for the base. Original patterns, drawn here; the paper tooth is noise. usage: wallpapers.py <materials dir> [sheet.png]"""
import sys, json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
S, K = 1024, 3; OUT = sys.argv[1]; N = S * K
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
rng = np.random.default_rng(4)
def noise(f, seed):   # tileable
    r = np.random.default_rng(seed); q = np.fft.fft2(r.normal(size=(S, S))); y, x = np.meshgrid(np.fft.fftfreq(S) * S, np.fft.fftfreq(S) * S, indexing='ij'); d = np.hypot(x, y); q *= np.exp(-((d - f) / (f * .6)) ** 2); n = np.real(np.fft.ifft2(q)); return (n - n.mean()) / n.std()
class Sheet:
    def __init__(s, bg): s.im = Image.new('RGB', (N, N), hx(bg)); s.d = ImageDraw.Draw(s.im)
    def wrap(s, f):   # draw at every wrapped offset so motifs cross the seam
        for ox in (-N, 0, N):
            for oy in (-N, 0, N): f(ox, oy)
def leaf(d, x, y, a, l, w, c, vein=None):
    t = np.linspace(0, 1, 22); ca, sa = np.cos(a), np.sin(a); h = np.sin(np.pi * t ** .8) * w / 2; P = [(t_ * l, h_) for t_, h_ in zip(t, h)] + [(t_ * l, -h_) for t_, h_ in zip(t[::-1], h[::-1])]; d.polygon([(x + p * ca - q * sa, y + p * sa + q * ca) for p, q in P], fill=c)
    if vein: d.line([(x, y), (x + l * .92 * ca, y + l * .92 * sa)], fill=vein, width=max(2, int(w * .07)))
def curve(d, P, c, w): d.line(P, fill=c, width=w, joint='curve')
def sprig():
    s = Sheet('ded3b8'); g, g2, r, y = hx('6f7d58'), hx('8e9a72'), hx('a8584a'), hx('c79a4b'); q = N // 4
    for i in range(4):
        for j in range(4):
            cx, cy = (i + .5) * q + (j % 2) * q / 2, (j + .5) * q; fl = -1 if (i + j) % 2 else 1
            def f(ox, oy, cx=cx, cy=cy, fl=fl):
                X, Y = cx + ox, cy + oy; t = np.linspace(0, 1, 30); P = [(X + fl * np.sin(v * 2.2) * 70 - fl * 30, Y + 250 - v * 430) for v in t]; curve(s.d, P, g, 11)
                for k, v in enumerate((.2, .36, .52, .68)): p = P[int(v * 29)]; sd = 1 if k % 2 else -1; leaf(s.d, *p, -np.pi / 2 + sd * 1.0, 150 - k * 16, 58, g if k % 2 else g2, hx('ded3b8'))
                p = P[-1]
                for k in range(6): a = k * np.pi / 3 + .3; s.d.ellipse([p[0] + np.cos(a) * 42 - 34, p[1] + np.sin(a) * 42 - 34, p[0] + np.cos(a) * 42 + 34, p[1] + np.sin(a) * 42 + 34], fill=r)
                s.d.ellipse([p[0] - 24, p[1] - 24, p[0] + 24, p[1] + 24], fill=y)
            s.wrap(f)
    return s.im
def stripe():
    s = Sheet('d9d6c4'); n = 6; w = N // n
    for i in range(n): x = i * w; s.d.rectangle([x, 0, x + w * .48, N], fill=hx('8c9b82')); s.d.rectangle([x + w * .54, 0, x + w * .56, N], fill=hx('b59a62')); s.d.rectangle([x + w * .92, 0, x + w * .94, N], fill=hx('b59a62'))
    return s.im
def trellis():
    s = Sheet('46606f'); n = 5; w = N / n; c = hx('cfd3c6')
    def f(ox, oy):
        if ox or oy: return
        for i in range(-n - 1, 2 * n + 2):
            s.d.line([(i * w, 0), (i * w + N, N)], fill=c, width=16); s.d.line([(i * w, N), (i * w + N, 0)], fill=c, width=16)
    s.wrap(f)
    for i in range(n * 2 + 1):
        for j in range(n * 2 + 1):
            if (i + j) % 2: continue
            x, y = i * w / 2, j * w / 2; s.d.ellipse([x - 30, y - 30, x + 30, y + 30], fill=hx('b9914e'))
    for i in range(n * 2 + 1):
        for j in range(n * 2 + 1):
            if (i + j) % 2 == 0: continue
            x, y = i * w / 2, j * w / 2
            for k in range(4): leaf(s.d, x, y, k * np.pi / 2, 92, 46, hx('8fa5a8'))
    return s.im
def retro():
    s = Sheet('caa468'); n = 4; w = N / n
    for j in range(-1, n * 2 + 2):
        for i in range(-1, n + 2):
            x, y = i * w + (j % 2) * w / 2, j * w / 2
            for r, c in ((.50, '7d4425'), (.41, 'c06a2c'), (.31, 'e2c58c'), (.20, '7d4425'), (.10, 'd99a3d')): s.d.ellipse([x - r * w, y - r * w, x + r * w, y + r * w], fill=hx(c))
    # scales: later rows overlap earlier ones; redraw the first rows so the tile closes
    im = s.im.copy(); im2 = Image.new('RGB', im.size); im2.paste(im); return im2
def fern():
    s = Sheet('22362f'); cs = ['4d6f55', '3b5a48', '6d8a63', '2f4b3e']
    M = [(rng.random() * N, rng.random() * N, rng.random() * 2 * np.pi, rng.integers(4)) for _ in range(64)]
    for x, y, a, k in M:
        def f(ox, oy, x=x, y=y, a=a, k=k):
            X, Y = x + ox, y + oy
            if not (-700 < X < N + 700 and -700 < Y < N + 700): return
            L = 560; c = hx(cs[k]); s.d.line([(X, Y), (X + L * np.cos(a), Y + L * np.sin(a))], fill=c, width=12)
            for q in range(1, 13):
                t = q / 13; px, py = X + L * t * np.cos(a), Y + L * t * np.sin(a)
                for sd in (-1, 1): leaf(s.d, px, py, a + sd * (1.15 - t * .5), 190 * (1 - t) ** .7 + 34, 44, c, hx('22362f'))
        s.wrap(f)
    return s.im
def stars():
    s = Sheet('27324a'); g = [hx('c8a75c'), hx('8f8a72'), hx('d8d0b0')]; P = []
    while len(P) < 90:
        p = rng.random(2) * N
        if all(min(abs(p[0] - q[0]), N - abs(p[0] - q[0])) ** 2 + min(abs(p[1] - q[1]), N - abs(p[1] - q[1])) ** 2 > 230 ** 2 for q in P): P.append(p)
    for k, (x, y) in enumerate(P):
        def f(ox, oy, k=k, x=x, y=y):
            R = [56, 26, 18, 38][k % 4]; X, Y = x + ox, y + oy
            if k % 4 in (1, 2): s.d.ellipse([X - R / 2, Y - R / 2, X + R / 2, Y + R / 2], fill=g[k % 3]); return
            s.d.polygon([(X + (R if m % 2 == 0 else R * .36) * np.cos(m * np.pi / 5 - np.pi / 2 + k), Y + (R if m % 2 == 0 else R * .36) * np.sin(m * np.pi / 5 - np.pi / 2 + k)) for m in range(10)], fill=g[k % 3])
        s.wrap(f)
    return s.im
def plaster(): return Image.new('RGB', (N, N), hx('d9d6cd'))
P = {'plaster_clean': (plaster, 1.8), 'paper_sprig': (sprig, 1.6), 'paper_stripe': (stripe, 1.5), 'paper_trellis': (trellis, 1.5), 'paper_retro': (retro, 1.6), 'paper_fern': (fern, 2.2), 'paper_stars': (stars, 1.8)}
tooth, blot, fib = noise(260, 1), noise(5, 2), noise(60, 3); jf = OUT + '/materials.json'; J = json.load(open(jf)); T = []
for k, (f, m) in P.items():
    im = np.asarray(f().resize((S, S), Image.LANCZOS)).astype(np.float32) / 255; ink = im.mean(-1); im = im * (1 + .022 * tooth + .010 * blot)[..., None]; warm = np.clip(.05 + .012 * blot, 0, .14)[..., None]; im = im * (1 - warm) + im * np.array([1.0, .93, .78]) * warm
    h = tooth * .22 + (blot * 2 if k == 'plaster_clean' else 0) + np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32) / 255 * 3.0; dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .10, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .10; n = np.dstack([-dx, dy, np.ones_like(dx)]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    orm = np.dstack([np.ones((S, S)), np.clip(.88 - .05 * (ink - ink.mean()), .5, 1), np.zeros((S, S))]); C = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); C(im).save(f'{OUT}/{k}_col.webp', quality=86); C(n * .5 + .5).resize((512, 512)).save(f'{OUT}/{k}_nrm.webp', quality=84); C(orm).resize((256, 256)).save(f'{OUT}/{k}_orm.webp', quality=80)
    a = (im.mean((0, 1)) * 255).astype(int); J[k] = {'metres': m, 'col': f'{k}_col.webp', 'nrm': f'{k}_nrm.webp', 'orm': f'{k}_orm.webp', 'use': [], 'wear': 0, **({'tint': True} if k == 'plaster_clean' else {}), 'avg': '#%02x%02x%02x' % tuple(np.clip(a, 0, 255))}; T.append(C(im).resize((400, 400)))
json.dump(J, open(jf, 'w'), indent=1)
if len(sys.argv) > 2: W = Image.new('RGB', (2400, 800)); [[W.paste(t, (i * 400, r * 400)) for r in (0, 1)] for i, t in enumerate(T)]; W.save(sys.argv[2])
