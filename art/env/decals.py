"""Alpha decals -> materials/decals/<name>.webp + decals.json. All artwork and wording is ours. `metres` is the real width."""
import os, json, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from lib_tex import *
import lib_fetch as F
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../packages/client/public/art/materials/decals')); os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/truetype'; J = {}; n = 512
def font(sz, bold=True, mono=False):
    for p in ((f'{FD}/dejavu/DejaVuSansMono-Bold.ttf',) if mono else ()) + (f'{FD}/liberation/LiberationSansNarrow-Bold.ttf', f'{FD}/liberation/LiberationSans-Bold.ttf', f'{FD}/dejavu/DejaVuSans-Bold.ttf'):
        if os.path.exists(p): return ImageFont.truetype(p, sz)
    return ImageFont.load_default(sz)
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
def nz(s, b=2., lo=1, hi=None, **k): return noise(n, s, b, lo, hi, **k)
def out(name, col, a, metres, where, aspect=1., rough=None, tags=()):
    c = np.ones((n, n, 3), np.float32) * (hexc(col) if isinstance(col, str) else col); edge0 = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)); a = a * sm(0, .015, edge0)
    h = int(round(n * aspect)); im = Image.fromarray((np.clip(np.dstack([c, a]), 0, 1) * 255).astype(np.uint8), 'RGBA')
    if h != n: im = im.resize((n, h), Image.LANCZOS)
    im.save(f'{OUT}/{name}.webp', 'WEBP', quality=80, method=5); J[name] = {'col': f'decals/{name}.webp', 'metres': metres, 'w': metres, 'h': round(metres * aspect, 3), 'where': where, 'tags': list(tags) or [where]}
def bloom(seed, sx=.36, sy=.36, cy=.5):
    d = np.hypot((xx - .5 + (nz(seed, 2.6, 1, 10) - .5) * .25) / sx, (yy - cy + (nz(seed + 1, 2.6, 1, 10) - .5) * .25) / sy) + (nz(seed + 2, 2., 6, 60) - .5) * .1
    return (1 - sm(.8, 1.04, d)) * (.35 + .65 * sm(.1, .95, d)), np.exp(-((d - .95) / .04) ** 2) + .4 * np.exp(-((d - .7) / .03) ** 2)
f, r = bloom(3); out('water_stain', mix(hexc('#7a5a2c'), hexc('#3f2a14'), r), np.clip(f * .42 + r * .4, 0, 1), 1.1, 'ceiling', tags=('ceiling', 'wall'))
f, r = bloom(23, .2, .46, .42); out('water_run', mix(hexc('#76592f'), hexc('#3b2814'), r), np.clip(f * .4 + r * .3 + drips(n, 5, .25) * .25 * f, 0, 1), .9, 'wall', 1.8)
d = drips(n, 41, .5); top = 1 - sm(.2, .95, yy + (nz(8) - .5) * .5); side = sm(0, .2, xx) * sm(0, .2, 1 - xx); wd = np.exp(-((xx - .5) / .22) ** 2); out('rust_run', mix(hexc('#7c3f17'), hexc('#3a1c0c'), nz(9, 1.4)), np.clip((d * 1.6 + .5 * top * nz(10, 1.2, 4, 90, ay=.15)) * top * wd * side, 0, .9), .5, 'metal', 2., tags=('metal', 'wall'))
c = nz(51, 1.5, 3, 160); fall = np.exp(-((np.hypot(xx - .5, yy - .6)) / .3) ** 2); dots = sm(.60, .80, c * .6 + fall * .4 + (nz(52, .4, 60, 256) - .5) * .5); out('mould', mix(hexc('#1c211a'), hexc('#474b36'), nz(53)), np.clip(dots * .85, 0, 1), 1., 'wall', tags=('wall', 'ceiling'))
def crack(seed, k):
    im = Image.new('L', (n * 2, n * 2), 0); d = ImageDraw.Draw(im); g = np.random.default_rng(seed)
    def go(x, y, a, L, w, dep):
        a0 = a
        for _ in range(int(L)):
            a = a * .96 + a0 * .04 + g.normal(0, .17); nx, ny = x + math.cos(a) * 14, y + math.sin(a) * 14; d.line([(x, y), (nx, ny)], fill=255, width=max(1, int(w))); x, y = nx, ny; w = max(1, w * .985)
            if dep < 3 and g.random() < .07: go(x, y, a + g.choice([-1, 1]) * g.uniform(.5, 1.1), L * .5, w * .6, dep + 1)
    import math
    for q in range(k): go(n * g.uniform(.7, 1.3), n * .12, 1.5 + g.normal(0, .2), 110, 7, 0)
    return np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255
k = crack(7, 1); sh = np.clip(np.roll(k, (2, 2), (0, 1)) - k, 0, 1); out('crack', mix(hexc('#17130f'), hexc('#c9c0a8'), sh), np.clip(k + sh * .45, 0, 1), 1.3, 'wall', tags=('wall', 'floor', 'ceiling'))
f, r = bloom(61, .33, .3); out('oil', mix(hexc('#0c0b0a'), hexc('#2a231a'), nz(62)), np.clip(f * 1.1 + .3 * (1 - sm(.2, .5, np.hypot(xx - .5, yy - .5))) , 0, .85) * (.8 + .3 * nz(63)), .9, 'floor')
sc = np.zeros((n, n), np.float32); g = np.random.default_rng(5); im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im)
for i in range(26): x, y = g.uniform(60, 420), g.uniform(120, 390); L = g.uniform(40, 200); a = g.normal(0, .22); d.line([(x - L / 2, y), (x + L / 2, y + L * a)], fill=int(g.uniform(60, 220)), width=int(g.uniform(1, 6)))
sc = blur(np.asarray(im, np.float32) / 255, .8) * (.3 + nz(71, .8, 20, 250)); out('scuff', '#191614', np.clip(sc * .8, 0, 1), .8, 'floor', .7, tags=('floor', 'wall'))
out('dirt_corner', mix(hexc('#2a2218'), hexc('#4a3d2a'), nz(81, .8)), np.clip(sm(.45, 1.05, yy + (nz(82, 1.6, 2, 60) - .5) * .7) * .75 * sm(0, .2, xx) * sm(0, .2, 1 - xx), 0, 1), 1.6, 'skirting', .4, tags=('skirting', 'wall'))
def hand():
    S = 1024; im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); d.ellipse([360, 330, 650, 640], fill=235); d.ellipse([380, 300, 640, 460], fill=235)
    for x0, y0, x1, y1, w in ((400, 380, 330, 130, 66), (475, 340, 455, 70, 70), (555, 345, 575, 85, 68), (620, 390, 690, 160, 56), (390, 540, 230, 420, 74)):
        for t in np.linspace(0, 1, 40): x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; v = 90 if .42 < t < .5 or .7 < t < .77 else 235; d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=v)
    a = np.asarray(im.resize((n, n), Image.LANCZOS), np.float32) / 255; sm_ = a.copy()
    for i in range(1, 60): s = np.zeros_like(a); s[i * 4:] = a[:-i * 4]; sm_ = np.maximum(sm_, s * (1 - i / 60) * .5 * (.3 + nz(91, 1, 10, 200, ay=.05)))
    return sm_ * (.35 + .9 * nz(92, 1., 10, 200))
out('handprint', '#2b1a12', np.clip(hand(), 0, .9), .35, 'wall')
def text_decal(name, W, H, draw, metres, where, wear=.5, seed=1, bg=None, tags=()):
    im = Image.new('RGBA', (W * 2, H * 2), bg or (0, 0, 0, 0)); draw(ImageDraw.Draw(im), W * 2, H * 2); a = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255; N2 = max(W, H)
    w = noise(N2, seed, 1.1, 4, 200)[:H, :W]; g = noise(N2, seed + 1, 1.8, 1, 30)[:H, :W]; al = a[..., 3] * (1 - wear * sm(.55, .72, w)); c = a[..., :3]
    if bg: c = c * (.72 + .4 * g)[..., None] * np.array([1, .95, .84]); fr = np.minimum.reduce([np.tile(np.arange(W), (H, 1)), np.tile(np.arange(W)[::-1], (H, 1)), np.tile(np.arange(H)[:, None], (1, W)), np.tile(np.arange(H)[::-1, None], (1, W))]); c = c * (.7 + .3 * sm(0, 14, fr + g * 14))[..., None]; al = al * sm(1, 4, fr + (w - .5) * 12)
    Image.fromarray((np.clip(np.dstack([c, al]), 0, 1) * 255).astype(np.uint8), 'RGBA').save(f'{OUT}/{name}.webp', 'WEBP', quality=82, method=5); J[name] = {'col': f'decals/{name}.webp', 'metres': metres, 'w': metres, 'h': round(metres * H / W, 3), 'where': where, 'tags': list(tags) or [where]}
def arrow(d, W, H): d.line([(W * .1, H * .55), (W * .8, H * .48)], fill=(150, 40, 28, 235), width=34); d.line([(W * .6, H * .2), (W * .84, H * .48), (W * .62, H * .8)], fill=(150, 40, 28, 235), width=34, joint='curve'); [d.line([(x, H * .52), (x + 3, H * .52 + l)], fill=(150, 40, 28, 190), width=8) for x, l in ((W * .3, 120), (W * .52, 70), (W * .7, 160))]
text_decal('arrow_paint', 512, 256, arrow, .9, 'wall', .7, 3)
def graf(d, W, H): f = font(150); d.text((30, 20), 'IT HUMS', font=f, fill=(24, 22, 22, 235)); d.text((60, 210), 'BACK', font=f, fill=(24, 22, 22, 225)); d.line([(50, 200), (W - 60, 180)], fill=(24, 22, 22, 220), width=14); d.line([(420, 380), (W - 70, 250)], fill=(24, 22, 22, 220), width=14)
text_decal('graffiti_hums', 512, 256, graf, 1.4, 'wall', .6, 5)
def sten(d, W, H):
    f = font(330); d.text((40, 20), 'B-07', font=f, fill=(214, 200, 160, 240))
    for x in range(0, W, 128): d.rectangle([x + 60, 0, x + 68, H], fill=(0, 0, 0, 0))
text_decal('stencil_number', 512, 200, sten, .8, 'wall', .7, 7, tags=('wall', 'metal'))
def warn(d, W, H):
    d.rectangle([0, 0, W, H], fill=(206, 170, 52, 255)); d.rectangle([16, 16, W - 16, H - 16], outline=(20, 18, 15, 255), width=10); d.polygon([(W * .5, 60), (W * .72, 340), (W * .28, 340)], outline=(20, 18, 15, 255), width=24); d.text((W * .5, 235), '!', font=font(190), fill=(20, 18, 15, 255), anchor='mm'); d.text((W * .5, 440), 'MASK ON', font=font(140), fill=(20, 18, 15, 255), anchor='mm'); d.text((W * .5, 560), 'BEYOND THIS DOOR', font=font(64), fill=(20, 18, 15, 255), anchor='mm')
text_decal('warning_mask', 400, 330, warn, .4, 'wall', .5, 9, (206, 170, 52, 255), tags=('wall', 'metal'))
def notice(d, W, H):
    d.text((W / 2, 80), 'NOTICE TO STAFF', font=font(86), fill=(110, 28, 22, 255), anchor='mm'); d.line([(50, 140), (W - 50, 140)], fill=(40, 36, 30, 255), width=6)
    for i, t in enumerate(('The corridor was longer', 'yesterday. Facilities are', 'aware. Do not measure it.', '', 'Lights are to remain ON.', 'If a light goes off, leave', 'the way you came in, if it', 'is still there.')): d.text((56, 190 + i * 66), t, font=font(56), fill=(40, 36, 30, 255))
    d.text((56, 780), 'Floor Manager', font=font(48), fill=(40, 36, 30, 255)); d.line([(56, 770), (420, 745)], fill=(30, 40, 90, 255), width=6)
text_decal('notice', 360, 460, notice, .3, 'wall', .25, 11, (212, 203, 176, 255))
def missing(d, W, H):
    d.text((W / 2, 90), 'MISSING', font=font(150), fill=(28, 26, 24, 255), anchor='mm'); d.rectangle([120, 180, W - 120, 560], fill=(120, 116, 104, 255)); d.ellipse([W / 2 - 85, 230, W / 2 + 85, 440], fill=(62, 58, 52, 255)); d.pieslice([W / 2 - 190, 430, W / 2 + 190, 760], 180, 360, fill=(62, 58, 52, 255)); d.rectangle([120, 561, W - 120, 780], fill=(212, 203, 176, 255))
    for i, t in enumerate(('One stairwell, east side.', 'Eleven steps, green rail.', 'Last seen Tuesday.')): d.text((W / 2, 640 + i * 72), t, font=font(58), fill=(28, 26, 24, 255), anchor='mm')
text_decal('poster_missing', 360, 460, missing, .3, 'wall', .3, 13, (212, 203, 176, 255))
def tape(d, W, H):
    for x in range(-H, W, 140): d.polygon([(x, H), (x + 70, H), (x + 70 + H, 0), (x + H, 0)], fill=(26, 24, 22, 255))
text_decal('hazard_tape', 512, 48, tape, 1.2, 'floor', .55, 15, (196, 158, 44, 255), tags=('floor', 'wall'))
open(OUT + '/decals.json', 'w').write(json.dumps(J, indent=1)); print(len(J), 'decals')
ims = [Image.open(f'{OUT}/{k}.webp').convert('RGBA') for k in J]; S = 230; sh = Image.new('RGBA', (S * 6, S * ((len(ims) + 5) // 6)), (168, 158, 128, 255))
for i, im in enumerate(ims): im.thumbnail((S, S)); sh.alpha_composite(im, (i % 6 * S, i // 6 * S))
sh.convert('RGB').save('/tmp/claude-0/s/887428217987/scratchpad/art/sheets/decals.jpg')
