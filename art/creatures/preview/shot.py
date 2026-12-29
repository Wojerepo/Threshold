"""python3 shot.py <glb> <out.png> '<json views>'   or import sheet()"""
import sys, os, json, subprocess, base64
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(H))
from lib.paths import WORK, ROOT, OUT
def sheet(jobs, human=f'{WORK}/out/human_ref.glb', w=380, h=420, cols=6):
    """jobs: [(glb path, png path, views)]"""
    from playwright.sync_api import sync_playwright
    js = f'{WORK}/tmp/preview.js'; subprocess.run([f'{ROOT}/node_modules/esbuild/bin/esbuild', f'{H}/main.js', '--bundle', '--format=iife', f'--outfile={js}', '--log-level=error'], check=True, env={**os.environ, 'NODE_PATH': f'{ROOT}/packages/client/node_modules'})
    res = []
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); pg = b.new_page(viewport=dict(width=w*cols, height=600)); errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('pageerror', lambda e: errs.append(str(e)))
        def serve(r):
            u = r.request.url.split('local.test')[1]
            if u == '/': r.fulfill(body='<!doctype html><body style="margin:0"><script src="/x.js"></script>', content_type='text/html')
            elif u == '/x.js': r.fulfill(path=js, content_type='text/javascript')
            elif u.startswith('/f'): r.fulfill(path=u[2:], content_type='model/gltf-binary')
            else: r.fulfill(status=404)
        pg.route('**/*', serve); pg.goto('http://local.test/')
        for g, out, views in jobs:
            i = pg.evaluate('(a)=>shot(a)', dict(file='/f'+g, views=views, w=w, h=h, cols=cols, human='/f'+human if human and os.path.exists(human) else None)); d = pg.evaluate("()=>document.querySelector('canvas').toDataURL('image/jpeg',.88)"); open(out, 'wb').write(base64.b64decode(d.split(',')[1])); res.append(i); print(os.path.basename(g), i, errs[-3:], flush=True)
        b.close()
    return res
if __name__ == '__main__': sheet([(sys.argv[1], sys.argv[2], json.loads(sys.argv[3]))])
