"""Raking-light contact sheet of materials (tiled 2x2 so seams show). python3 sheet_materials.py out.jpg [names]"""
import sys, json, os, numpy as np, cv2
from lib_tex import *
D = os.path.normpath(os.path.join(os.path.dirname(__file__), '../../packages/client/public/art/materials')); J = json.load(open(D + '/materials.json'))
names = sys.argv[2:] or list(J); S = int(os.environ.get('S', 420)); C = int(os.environ.get('C', 4)); T = float(os.environ.get('T', 2))
def rdw(f): return np.asarray(Image.open(f'{D}/{f}').convert('RGB'), np.float32) / 255
cells = []
for k in names:
    c, n, o = (rdw(J[k][x]) for x in ('col', 'nrm', 'orm')); z = int(1024 * T); idx = np.arange(z) % 1024; c, n, o = (a[idx][:, idx] for a in (c, n, o))
    yy, xx = np.mgrid[0:z, 0:z] / z; v = n * 2 - 1; L = np.dstack([.75 - xx, .1 + yy - .0, np.full_like(xx, .5)]); dl = np.linalg.norm(L, axis=2, keepdims=True); L /= dl; H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H, axis=2, keepdims=True)
    nl = np.clip((v * L).sum(2), 0, 1); nh = np.clip((v * H).sum(2), 0, 1); r = np.clip(o[..., 1], .05, 1); p = 2 / r ** 4 - 2 + 1e-3; sp = nh ** np.clip(p, 1, 4000) * (p + 2) / 8 * (.04 + .6 * o[..., 2]); a = lin(c)
    out = a * (1 - .8 * o[..., 2:3]) * (nl[..., None] / (dl ** 2 + .25) * .8 + .22 * o[..., 0:1]) + np.minimum(sp, 3)[..., None] * nl[..., None] * .35
    im = (np.clip(srgb(out * 1.5), 0, 1) * 255).astype(np.uint8); im = cv2.resize(im, (S, S), interpolation=cv2.INTER_AREA); cv2.putText(im, k, (5, S - 7), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); cells.append(im)
while len(cells) % C: cells.append(np.zeros((S, S, 3), np.uint8))
Image.fromarray(np.vstack([np.hstack(cells[i:i + C]) for i in range(0, len(cells), C)])).save(sys.argv[1], quality=88)
