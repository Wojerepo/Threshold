"""3 small equirect environment maps, webp (sRGB) at 512x256, tone-compressed from CC0 Poly Haven HDRIs."""
import os, json, numpy as np, cv2, lib_fetch as F
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../packages/client/public/art/hdri')); os.makedirs(OUT, exist_ok=True); J = {}
import sys
for name, slug in (a.split('=') for a in sys.argv[1:]):
    u = F.ph_files(slug)['hdri']['1k']['hdr']['url']; p = F.curl(u, f'{F.RAW}/hdri/{slug}.hdr'); im = cv2.resize(cv2.imread(p, cv2.IMREAD_UNCHANGED), (512, 256), interpolation=cv2.INTER_AREA)
    im *= .35 / max(float(np.median(im)), 1e-3); im = np.minimum(im, 60); cv2.imwrite(f'{OUT}/{name}.hdr', im); J[name] = {'file': f'{name}.hdr', 'source': f'https://polyhaven.com/a/{slug}'}; print(name, os.path.getsize(f'{OUT}/{name}.hdr') // 1024, 'KB')
json.dump([v['file'] for v in J.values()], open(OUT + '/hdri.json', 'w'), indent=1)
