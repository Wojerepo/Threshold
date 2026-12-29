"""Look at the characters: turntables, close-ups, outfit matrix, animation strips. Reads the unpacked GLBs in the work folder.
usage: render.py out.jpg [--body a|b] [--wear m1,m2] [--views full:0,full:180,head:20] [--clip name --n 6] [--res 500x800]"""
import sys, json, struct, argparse, os
import numpy as np
import mh, bl, glb
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
class Raw:
    def __init__(s, path):
        d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; s.j = json.loads(d[20:20 + n]); s.b = d[28 + n:]; s.path = path
    def a(s, i):
        a = s.j['accessors'][i]; v = s.j['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; return np.frombuffer(s.b, t, a['count'] * NC[a['type']], v['byteOffset']).reshape(a['count'], -1)
    def img(s, i):
        im = s.j['images'][i]; v = s.j['bufferViews'][im['bufferView']]; p = f"{mh.WORK}/ri_{os.path.basename(s.path)}_{i}.png"; open(p, 'wb').write(s.b[v['byteOffset']:v['byteOffset'] + v['byteLength']]); return p
def raw(name): return Raw(f'{mh.WORK}/glb_{name}.glb')
def qmat(q):
    x, y, z, w = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(q.shape[:-1] + (3, 3))
def fk(rot, hips):
    """local quats (J,4), hips pos -> world matrices (R, p) per joint"""
    P = mh.people()['P']; n = mh.NSKIN; R = np.zeros((n, 3, 3)); T = np.zeros((n, 3)); L = qmat(rot)
    for i in range(n):
        p = mh.PAR[i]; t = P[i] - (P[p] if p >= 0 else 0) if mh.JN[i] != 'hips' else hips
        if p < 0: R[i], T[i] = L[i], t
        else: R[i] = R[p] @ L[i]; T[i] = T[p] + R[p] @ t
    return R, T
def clip_frames(name, ts=None, n=6, file='anims'):
    r = raw(file); a = next(x for x in r.j['animations'] if x['name'] == name); S = a['samplers']; t = r.a(S[0]['input'])[:, 0]; ix = np.linspace(0, len(t) - 1, n + 1)[:-1].astype(int) if ts is None else [int(np.argmin(abs(t - q))) for q in ts]; out = []
    D = [(c['target']['node'], c['target']['path'], r.a(S[c['sampler']]['output'])) for c in a['channels']]
    for f in ix:
        q = np.tile([0, 0, 0, 1.], (mh.NSKIN, 1)); h = mh.people()['P'][1]
        for nd, p, x in D:
            if p == 'rotation': q[nd] = x[f]
            else: h = x[f]
        out.append(fk(q, h))
    return out
def rest(): q = np.tile([0, 0, 0, 1.], (mh.NSKIN, 1)); return fk(q, mh.people()['P'][1])
def ramp(s): return np.array([[.96, .80, .70], [.80, .60, .48], [.52, .35, .26], [.27, .17, .13]])[min(3, int(s * 4))]
MATS = {}
def load(name, pose=None, off=(0, 0, 0), b=0, skin=(.78, .57, .46), hide=(), only=None):
    r = raw(name); R, T = pose or rest(); P = mh.people()['P']; res = []
    for nd in r.j['nodes']:
        if 'mesh' not in nd or nd.get('extras', {}).get('region') in hide or (only and nd['name'] not in only): continue
        p = r.j['meshes'][nd['mesh']]['primitives'][0]; A = p['attributes']; V = r.a(A['POSITION']).astype(float)
        if b and p.get('targets'): V = V + r.a(p['targets'][0]['POSITION'])
        J, W = r.a(A['JOINTS_0']), r.a(A['WEIGHTS_0']); X = np.zeros_like(V)
        for k in range(4): j = J[:, k]; X += W[:, k:k + 1] * (np.einsum('nij,nj->ni', R[j], V - P[j]) + T[j])
        tri = r.a(p['indices']).reshape(-1, 3); uv = r.a(A['TEXCOORD_0'])[tri.ravel()].copy(); uv[:, 1] = 1 - uv[:, 1]; m = r.j['materials'][p['material']]; key = (name, m['name'], tuple(skin))
        if key not in MATS:
            q = m['pbrMetallicRoughness']; tx = lambda d: r.img((lambda t: t.get('source', t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')))(r.j['textures'][d['index']])) if d else None
            c = q['baseColorFactor']; am = m.get('alphaMode'); MATS[key] = bl.material(m['name'], c[:3], q['roughnessFactor'], q['metallicFactor'], tx(q.get('baseColorTexture')), tx(m.get('normalTexture')), tx(q.get('metallicRoughnessTexture')), alpha=am in ('MASK', 'BLEND') and 'baseColorTexture' in q, tint=skin if m.get('extras', {}).get('skin') else (c[:3] if min(c[:3]) < 1 and 'baseColorTexture' in q else None), opacity=c[3] if am == 'BLEND' and 'baseColorTexture' not in q else None, emit=m.get('emissiveFactor'), emit_tex=tx(m.get('emissiveTexture')))
        o = bl.mesh(nd['name'], X + np.array(off), tri, uv, MATS[key])
        res.append(o)
    return res
def manifest():
    p = mh.OUT + '/characters.json'; return json.load(open(p)) if os.path.exists(p) else {'wear': {}}
def dress(body, wear, pose=None, off=(0, 0, 0), skin=(.78, .57, .46)):
    M = manifest()['wear']; hide = {h for w in wear for h in M.get(w, {}).get('hides', [])}; o = load('human_' + body, pose, off, skin=skin, hide=hide)
    for w in wear: o += load(w, pose, off, b=body == 'b')
    return o
VIEW = {'full': ((0, .9, 0), 4.3, 26), 'head': ((0, 1.66, .06), 1.25, 20), 'torso': ((0, 1.25, 0), 2.1, 26), 'legs': ((0, .45, 0), 2.3, 26), 'hand': ((-.5, 1.05, .26), .8, 22), 'feet': ((0, .1, .05), 1.6, 24), 'far': ((0, .95, 0), 12, 12)}
def shots(views, tag, dx=0.0):
    ps = []
    for i, v in enumerate(views):
        n, y = v.split(':'); t, d, f = VIEW[n]; bl.orbit(float(y), d, (t[0] + dx, t[1], t[2]), 5 if n != 'feet' else 25, f); ps.append(bl.shot(f'{mh.WORK}/sh_{tag}_{i}.png'))
    return ps
if __name__ == '__main__':
    A = argparse.ArgumentParser(); A.add_argument('out'); A.add_argument('--body', default='a'); A.add_argument('--wear', default=''); A.add_argument('--views', default='full:20,full:200,head:25'); A.add_argument('--clip'); A.add_argument('--n', type=int, default=6); A.add_argument('--res', default='500x800'); A.add_argument('--s', type=int, default=10); A.add_argument('--yaw', type=float, default=50); a = A.parse_args()
    bl.reset(); W, H = map(int, a.res.split('x')); bl.studio((W, H), a.s); wear = [w for w in a.wear.split(',') if w]
    if a.clip:
        F = clip_frames(a.clip, n=a.n); y = np.radians(a.yaw)
        for i, f in enumerate(F): dress(a.body, wear, f, (np.cos(y) * (i - (a.n - 1) / 2) * 1.0, 0, -np.sin(y) * (i - (a.n - 1) / 2) * 1.0))
        bl.orbit(a.yaw, 14, (0, .9, 0), 5, 2 * np.degrees(np.arctan(max(W / H * 1.05, a.n * .55) / 14))); bl.shot(mh.WORK + '/strip.png'); bl.sheet([mh.WORK + '/strip.png'], a.out)
    else: dress(a.body, wear); bl.sheet(shots(a.views.split(','), 'x'), a.out)
