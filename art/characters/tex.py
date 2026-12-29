"""Texture tools: rasterise UV layouts, compose worn PBR materials from CC0 scans, bake through Cycles."""
import os, urllib.request, functools
import numpy as np, cv2
from PIL import Image
import mh
SC = mh.RAW + '/scans/'; TX = mh.RAW + '/dl/tex/'

@functools.lru_cache(None)
def scan(name):
    """(colour 0..1 sRGB, height 0..1, roughness) of a Poly Haven texture, 1k"""
    for d in (SC, TX):
        if os.path.exists(f'{d}{name}_col.jpg'): break
    else:
        d = TX; os.makedirs(d, exist_ok=True)
        for s, o in (('diff', 'col'), ('disp', 'disp'), ('rough', 'rough')):
            ok = os.system(f'curl -sfL -o {d}{name}_{o}.jpg https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{name}/{name}_{s}_1k.jpg')
            if ok: raise IOError(name + ' ' + s)
    I = lambda s: np.asarray(Image.open(f'{d}{name}_{s}.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS), np.float32) / 255
    return I('col'), I('disp')[..., 0], I('rough')[..., 0]

def hx(c): return np.array([(c >> 16 & 255), (c >> 8 & 255), c & 255], np.float32) / 255

def raster(uv, tri, size):
    """uv per vertex, returns (tri index or -1, barycentrics) images; row 0 = v 1 (top)"""
    P = uv * size; P = np.stack([P[:, 0], size - P[:, 1]], 1); T = P[tri]; ID = np.full((size, size), -1, np.int32); B = np.zeros((size, size, 3), np.float32)
    mn = np.floor(T.min(1) - 1).astype(int).clip(0, size); mx = np.ceil(T.max(1) + 1).astype(int).clip(0, size)
    for k in range(len(tri)):
        (x0, y0), (x1, y1) = mn[k], mx[k]
        if x1 <= x0 or y1 <= y0: continue
        a, b, c = T[k]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        X = np.arange(x0, x1) + 0.5; Y = np.arange(y0, y1)[:, None] + 0.5
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; w0 = 1 - w1 - w2
        m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if m.any(): ID[y0:y1, x0:x1][m] = k; q = B[y0:y1, x0:x1]; q[m] = np.stack([w0, w1, w2], -1)[m]
    return ID, B

def interp(ID, B, tri, A):
    A = np.asarray(A, np.float32); A = A[:, None] if A.ndim == 1 else A; o = np.zeros(ID.shape + (A.shape[1],), np.float32); m = ID >= 0
    o[m] = (A[tri[ID[m]]] * B[m][..., None]).sum(1); return o

def dilate(img, mask, n=12):
    """spread chart colours outside their borders"""
    img = img.astype(np.float32).copy(); m = mask.astype(np.float32); k = np.ones((3, 3), np.float32)
    for _ in range(n):
        s = cv2.filter2D(img * (m[..., None] if img.ndim == 3 else m), -1, k, borderType=cv2.BORDER_CONSTANT); w = cv2.filter2D(m, -1, k, borderType=cv2.BORDER_CONSTANT)
        new = (m == 0) & (w > 0); img[new] = s[new] / (w[new][:, None] if img.ndim == 3 else w[new]); m[new] = 1
    if (m == 0).any() and (m > 0).any(): img[m == 0] = img[m > 0].mean(0)
    return img

@functools.lru_cache(16)
def noise(size, scale, seed=0, octaves=4):
    """smooth fractal noise 0..1"""
    r = np.random.default_rng(seed); o = np.zeros((size, size), np.float32); a = 1
    for i in range(octaves):
        n = max(2, int(scale * 2 ** i)); g = r.random((n + 3, n + 3)).astype(np.float32); o += a * cv2.resize(g, (size, size), interpolation=cv2.INTER_CUBIC); a *= 0.55
    return (o - o.min()) / (o.max() - o.min())

def tile(name, size, ppm, metres, ch, rot=0):
    """scan channel tiled over an atlas with `ppm` pixels per metre"""
    im = scan(name)[ch]; s = 1024 / (ppm * metres); y, x = np.mgrid[0:size, 0:size].astype(np.float32); x *= s; y *= s
    if s > 1: im = cv2.GaussianBlur(im, (0, 0), s * 0.4)
    if rot: x, y = y, x
    return cv2.remap(im, x % 1024, y % 1024, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)

def height_normal(h, strength):
    """height (pixels units) -> tangent normal, OpenGL (+Y up)"""
    h = h.astype(np.float32); dx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8 * strength; dy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8 * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)

def blend_n(a, b):
    n = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)

def save(img, path):
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path); return path

def bake(kind, low, high, size, samples=8, extr=0.012, dist=0.03):
    """Cycles bake to an array (row 0 = top). low must have an active uv map and one material."""
    import bpy, bl
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.cycles.use_denoising = False
    im = bpy.data.images.new('bake', size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    mats = []
    for m in low.data.materials:
        m.use_nodes = True; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n; mats.append((m, n))
    b = sc.render.bake; b.margin = 0; b.use_clear = True; b.use_selected_to_active = bool(high); b.cage_extrusion = extr; b.max_ray_distance = dist; b.normal_space = 'TANGENT'
    if kind == 'AO':
        if not sc.world: sc.world = bpy.data.worlds.new('w')
        sc.world.light_settings.distance = 0.12
    bl.active(low, high or ()); bpy.ops.object.bake(type=kind)
    a = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(size, size, 4)[::-1, :, :3].copy()
    for m, n in mats: m.node_tree.nodes.remove(n)
    bpy.data.images.remove(im); return a
