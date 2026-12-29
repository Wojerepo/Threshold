"""Numpy helpers for tileable PBR work. Images are float32 HxWx3 sRGB in 0..1 unless noted; everything wraps."""
import numpy as np, cv2
from scipy import ndimage as nd
from PIL import Image

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], np.float32) / 255
def lin(c): return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(c): c = np.maximum(c, 0); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055).astype(np.float32)
def lum(c): return c @ np.array([.2126, .7152, .0722], np.float32)
def sm(a, b, x): t = np.clip((x - a) / (b - a + 1e-9), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, m):
    a = np.asarray(a, np.float32); b = np.asarray(b, np.float32); m = np.asarray(m, np.float32)
    if m.ndim == 2 and max(a.ndim, b.ndim) == 3 or (m.ndim == 2 and (a.ndim == 1 or b.ndim == 1) and (a.shape == (3,) or b.shape == (3,))): m = m[..., None]
    return a * (1 - m) + b * m
def blur(x, s):
    if np.isscalar(s) and s <= 0: return x
    sig = (s, s) if np.isscalar(s) else s
    if x.ndim == 3: return np.dstack([nd.gaussian_filter(x[..., i], sig, mode='wrap') for i in range(x.shape[2])])
    return nd.gaussian_filter(x, sig, mode='wrap')
def rd(path, size, gray=False):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    im = im.astype(np.float32) / (65535 if im.dtype == np.uint16 else 255)
    if im.ndim == 3: im = im[..., :3][..., ::-1]
    if im.shape[0] != size or im.shape[1] != size: im = cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA if im.shape[0] > size else cv2.INTER_CUBIC)
    if gray and im.ndim == 3: im = im.mean(-1)
    if not gray and im.ndim == 2: im = np.dstack([im] * 3)
    return np.clip(im, 0, 1)
def noise(n, seed, beta=2.0, lo=1, hi=None, ax=1., ay=1.):
    """Periodic fractal noise 0..1 (rank-normalised-ish). beta = spectral falloff, lo/hi = cycles per tile band, ax/ay stretch."""
    r = np.random.default_rng(seed); fy = np.fft.fftfreq(n)[:, None] * n * ay; fx = np.fft.rfftfreq(n)[None] * n * ax
    f = np.hypot(fx, fy); f[0, 0] = 1; amp = f ** (-beta / 2 - .5); amp[f < lo] = 0
    if hi: amp *= np.exp(-(f / hi) ** 2)
    amp[0, 0] = 0
    z = np.fft.irfft2(amp * np.exp(2j * np.pi * r.random(amp.shape)), s=(n, n)); z = z / (z.std() + 1e-9)
    return np.clip(.5 + z / 5.0, 0, 1).astype(np.float32)
def warp(x, dx, dy):
    n = x.shape[0]; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    f = lambda c: nd.map_coordinates(c, [yy + dy, xx + dx], order=1, mode='grid-wrap')
    return np.dstack([f(x[..., i]) for i in range(x.shape[2])]) if x.ndim == 3 else f(x)
def flatten(c, sigma, k=1.):
    """Remove low-frequency variation so tiling is not noticeable."""
    b = blur(c, sigma); m = b.mean((0, 1), keepdims=True); return np.clip(c * mix(1., m / np.maximum(b, .02), np.float32(k)), 0, 1)
def grade(c, target=None, k=1., sat=1., con=1., gam=1.):
    if gam != 1: c = c ** gam
    if target is not None:
        t = hexc(target) if isinstance(target, str) else target
        l = lin(c); m = l.mean((0, 1)); c = srgb(l * mix(np.ones(3), lin(t) / np.maximum(m, 1e-3), np.float32(k)))
    g = lum(c)[..., None]; c = g + (c - g) * sat; m = c.mean((0, 1), keepdims=True)
    return np.clip(m + (c - m) * con, 0, 1)
def colorize(c, target, k=1., keep=.35):
    """Repaint: keep luminance detail, replace hue. keep = how much of the original chroma survives."""
    l = lum(lin(c)); l = l / l.mean(); rep = srgb(lin(hexc(target))[None, None] * l[..., None]); own = grade(c, target)
    return np.clip(mix(c, mix(rep, own, np.float32(keep)), np.float32(k)), 0, 1)
def h2n(h, s):
    """height (0..1, wraps) -> slopes; s = strength in px"""
    return (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * s * .5, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s * .5
def nslope(n): v = n * 2 - 1; z = np.maximum(v[..., 2], .15); return v[..., 0] / z, v[..., 1] / z
def slope2n(sx, sy): v = np.dstack([sx, sy, np.ones_like(sx)]); v /= np.linalg.norm(v, axis=2, keepdims=True); return (v * .5 + .5).astype(np.float32)
def nadd(n, h, s, k=1.):
    """add a height field to a normal map; k = fade of the existing detail (scalar or mask)"""
    a, b = nslope(n); c, d = h2n(h, s); return slope2n(a * k + c, b * k + d)
def nscale(n, k): a, b = nslope(n); return slope2n(a * k, b * k)
def cavity(h, r=6): return np.clip(1 - np.maximum(blur(h, r) - h, 0) * 4, 0, 1)
def stains(n, seed, amount=.35, scale=3, rings=2, run=0., centres=None):
    """A few soft water blooms: (fill, tide line). Coverage is about amount/2, capped at 18 %. run>0 trails the bloom downwards."""
    r = np.random.default_rng(seed); cover = min(amount * .5, .18); k = 1 if cover < .05 else 2 if cover < .12 else 3
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); wx = (noise(n, seed + 1, 2.6, 1, 12) - .5) * n * .16; wy = (noise(n, seed + 2, 2.6, 1, 12) - .5) * n * .16; fine = (noise(n, seed + 3, 2.0, 6, 60) - .5) * .10
    fill = np.zeros((n, n), np.float32); ring = np.zeros((n, n), np.float32); w = r.dirichlet(np.full(k, 3.)) * cover
    for i in range(k):
        cx, cy = centres[i % len(centres)] if centres else r.random(2); R = np.sqrt(w[i] / np.pi) * n / np.sqrt(1 + run)
        dx = (xx + wx - cx * n + n / 2) % n - n / 2; dy = (yy + wy - cy * n + n / 2) % n - n / 2; dy = np.where(dy > 0, dy / (1 + 2 * run), dy); d = np.hypot(dx, dy) / max(R, 1) + fine
        f = (1 - sm(.82, 1.06, d)) * (.45 + .55 * sm(.2, .95, d)); g = np.exp(-((d - .97) / .035) ** 2)
        if rings > 1: g = np.maximum(g, .4 * np.exp(-((d - .72) / .03) ** 2))
        g *= .45 + .8 * noise(n, seed + 5 + i, 2, 1, 10); fill = np.maximum(fill, f); ring = np.maximum(ring, g)
    return blur(fill, 2.5), np.clip(blur(ring, 1.6), 0, 1)
def drips(n, seed, amount=.5, top=.0, fall=.8):
    """vertical run marks, periodic in x; fades downwards from `top` (0..1); returns mask"""
    c = noise(n, seed, 1.2, 3, 200)[0:1]; w = noise(n, seed + 1, 1.8, 2, 90, ax=1, ay=6); a = np.clip((c - np.quantile(c, 1 - amount)) * 8, 0, 1)
    L = .15 + fall * noise(n, seed + 2, 1.4, 4, 140)[0:1]; st = noise(n, seed + 3, .8, 3, 60)[0:1]   # every run starts at its own height, wraps
    y = (np.arange(n)[:, None] / n - top - st * 1.3) % 1.
    return blur((a * sm(0, .10, y) * (1 - sm(0, 1, y / L)) * (.35 + .9 * w)).astype(np.float32), (2, .8)).clip(0, 1)
def edge(mask, w=1.5): return np.clip(np.abs(blur(mask, w * .5) - blur(mask, w * 1.6)) * 6, 0, 1)
def save_webp(path, a, q=78, alpha=None):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); im = Image.fromarray(a)
    if alpha is not None: im = im.convert('RGB'); im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255 + .5).astype(np.uint8)))
    im.save(path, 'WEBP', quality=q, method=5)
