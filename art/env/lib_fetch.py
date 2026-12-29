"""Polite, cached downloads of CC0 assets from Poly Haven and ambientCG. Raw files stay outside the repo ($ART_RAW)."""
import json, os, subprocess, time, zipfile, glob, re, sys
RAW = os.environ.get('ART_RAW', '/tmp/claude-0/s/887428217987/scratchpad/art/raw')
UA = 'threshold-art-pipeline/1.0'
os.makedirs(RAW, exist_ok=True)

def curl(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 0: return dst
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    for i in range(4):
        r = subprocess.run(['curl', '-sSfL', '--max-time', '300', '-A', UA, url, '-o', dst + '.part'])
        if r.returncode == 0:
            os.replace(dst + '.part', dst); time.sleep(.15); return dst
        time.sleep(2 * (i + 1))
    raise RuntimeError('download failed ' + url)

def ph_files(slug):
    p = curl(f'https://api.polyhaven.com/files/{slug}', f'{RAW}/api/{slug}.json')
    return json.load(open(p))

PH_KEYS = {'col': ('Diffuse', 'diffuse', 'col', 'Color', 'coll1', 'col_01', 'col1', 'col_1'), 'nrm': ('nor_gl',), 'rough': ('Rough', 'rough'), 'ao': ('AO', 'ao'),
           'disp': ('Displacement', 'disp'), 'metal': ('Metal', 'metal')}
def ph_texture(slug, res='1k'):
    """-> dict of local jpg/png paths."""
    f = ph_files(slug); out = {}
    for k, names in PH_KEYS.items():
        for n in names:
            if n in f and res in f[n]:
                fm = f[n][res]; e = fm.get('jpg') or fm.get('png')
                if e: out[k] = curl(e['url'], f'{RAW}/tex/{slug}/{os.path.basename(e["url"])}'); break
    if 'col' not in out: print('!! no colour', slug, list(f), file=sys.stderr)
    return out

def acg_texture(aid, res='1K', fmt='JPG'):
    d = f'{RAW}/acg/{aid}_{res}'
    if not glob.glob(d + '/*'):
        z = curl(f'https://ambientcg.com/get?file={aid}_{res}-{fmt}.zip', f'{RAW}/acg/{aid}_{res}-{fmt}.zip')
        os.makedirs(d, exist_ok=True)
        with zipfile.ZipFile(z) as zf:
            for n in zf.namelist():
                b = os.path.basename(n)
                if b.lower().endswith(('.jpg', '.png')): open(f'{d}/{b}', 'wb').write(zf.read(n))
    out = {}
    for p in glob.glob(d + '/*'):
        b = os.path.basename(p)
        for k, s in (('col', '_Color'), ('nrm', '_NormalGL'), ('rough', '_Roughness'), ('ao', '_AmbientOcclusion'), ('disp', '_Displacement'), ('metal', '_Metalness'), ('alpha', '_Opacity')):
            if s in b: out[k] = p
    return out

def texture(ident, res=1):
    """'ph:slug' or 'acg:Id'"""
    src, i = ident.split(':')
    return ph_texture(i, f'{res}k') if src == 'ph' else acg_texture(i, f'{res}K')

def ph_model(slug, res='1k'):
    """Download the glTF package of a Poly Haven model, return the .gltf path."""
    f = ph_files(slug)['gltf']
    r = res if res in f else sorted(f)[0]
    g = f[r]['gltf']; d = f'{RAW}/models/{slug}'
    for rel, inc in g.get('include', {}).items():
        assert '..' not in rel and not rel.startswith('/')
        curl(inc['url'], f'{d}/{rel}')
    return curl(g['url'], f'{d}/{slug}.gltf')
