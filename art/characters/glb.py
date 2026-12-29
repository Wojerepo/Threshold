"""Minimal GLB writer: skinned meshes on the shared skeleton, optional morph target 'b', clips. Then packed by pack.mjs."""
import json, struct, os, subprocess
import numpy as np
import mh

def attach_quats():
    """item convention: grip along +Y, business end -Z. Attach joints are oriented so an item added with identity sits in the closed hand."""
    P = mh.people()['P']; Q = {}
    for s in 'lr':
        h, i1, f1 = (P[mh.JI[f'{n}_{s}']] for n in ('hand', 'index1', 'fingers1'))
        fwd = (i1 + f1) / 2 - h; fwd /= np.linalg.norm(fwd)          # wrist -> knuckles
        up = i1 - f1; up -= fwd * (up @ fwd); up /= np.linalg.norm(up)  # little finger -> index: handle axis, thumb side up
        z = -fwd; x = np.cross(up, z); Q[f'attach_hand_{s}'] = mat2quat(np.stack([x, up, z], 1))
    return Q

def mat2quat(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(1 + m[i, i] - m[j, j] - m[k, k]) * 2; q = [0, 0, 0, 0]
        q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return np.array(q) / np.linalg.norm(q)

def vertex_normals(V, tri, weld=None):
    """area-weighted normals; weld: vertex -> shared id so UV seams stay smooth"""
    n = np.cross(V[tri[:, 1]] - V[tri[:, 0]], V[tri[:, 2]] - V[tri[:, 0]]); k = weld if weld is not None else np.arange(len(V))
    A = np.zeros((k.max() + 1, 3))
    for i in range(3): np.add.at(A, k[tri[:, i]], n)
    A /= np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-12); return A[k]

def weld_ids(V, eps=1e-5):
    _, inv = np.unique(np.round(V / eps).astype(np.int64), axis=0, return_inverse=True); return inv.ravel()

class Glb:
    def __init__(s): s.bin = bytearray(); s.views = []; s.acc = []; s.images = []; s.textures = []; s.mats = []; s.meshes = []; s.nodes = []; s.anims = []; s.img = {}; s.matix = {}; s.ext = set(); s.skeleton()
    def view(s, b, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.bin), 'byteLength': len(b)}
        if target: v['target'] = target
        s.bin += b; s.views.append(v); return len(s.views) - 1
    def a(s, x, typ, ct=5126, target=None, mm=False, norm=False):
        dt = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[ct]; x = np.ascontiguousarray(x, dt)
        d = {'bufferView': s.view(x.tobytes(), target), 'componentType': ct, 'count': len(x), 'type': typ}
        if mm: d['min'] = np.atleast_1d(x.min(0)).tolist(); d['max'] = np.atleast_1d(x.max(0)).tolist()
        if norm: d['normalized'] = True
        s.acc.append(d); return len(s.acc) - 1
    def skeleton(s):
        P = mh.people()['P']; Q = attach_quats(); ibm = []
        for i, n in enumerate(mh.JN):
            p = mh.PAR[i]; nd = {'name': n, 'translation': (P[i] - (P[p] if p >= 0 else 0)).round(6).tolist()}
            M = np.eye(4); q = Q.get(n)
            if q is not None:
                nd['rotation'] = q.tolist(); x, y, z, w = q
                R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
                M[:3, :3] = R.T; M[:3, 3] = -R.T @ P[i]
            else: M[:3, 3] = -P[i]
            ch = [k for k in range(len(mh.JN)) if mh.PAR[k] == i]
            if ch: nd['children'] = ch
            s.nodes.append(nd); ibm.append(M.T.ravel())
        s.skin = {'name': 'rig', 'joints': list(range(len(mh.JN))), 'skeleton': 0, 'inverseBindMatrices': s.a(np.array(ibm), 'MAT4')}
    def tex(s, path):
        if path not in s.img:
            b = open(path, 'rb').read(); mt = {'png': 'image/png', 'webp': 'image/webp', 'jpg': 'image/jpeg'}[path.split('.')[-1]]
            s.images.append({'bufferView': s.view(b), 'mimeType': mt, 'name': os.path.basename(path).split('.')[0]})
            t = {'sampler': 0}
            if mt == 'image/webp': t['extensions'] = {'EXT_texture_webp': {'source': len(s.images) - 1}}; s.ext.add('EXT_texture_webp')
            else: t['source'] = len(s.images) - 1
            s.textures.append(t); s.img[path] = len(s.textures) - 1
        return {'index': s.img[path]}
    def material(s, name, col=None, nrm=None, orm=None, color=(1, 1, 1, 1), rough=1.0, metal=1.0, alpha=None, cutoff=0.4, double=False, emissive=None, emis_tex=None, extras=None, ext=None, nrm_scale=1.0, occlusion=True):
        if name in s.matix: return s.matix[name]
        p = {'baseColorFactor': list(color), 'roughnessFactor': rough, 'metallicFactor': metal}; m = {'name': name, 'pbrMetallicRoughness': p}
        if col: p['baseColorTexture'] = s.tex(col)
        if orm: p['metallicRoughnessTexture'] = s.tex(orm)
        if orm and occlusion: m['occlusionTexture'] = s.tex(orm)
        if nrm: m['normalTexture'] = {**s.tex(nrm), 'scale': nrm_scale}
        if alpha: m['alphaMode'] = alpha
        if alpha == 'MASK': m['alphaCutoff'] = cutoff
        if double: m['doubleSided'] = True
        if emissive: m['emissiveFactor'] = list(emissive)
        if emis_tex: m['emissiveTexture'] = s.tex(emis_tex)
        if extras: m['extras'] = extras
        if ext:
            m['extensions'] = ext
            for k in ext: s.ext.add(k)
        s.mats.append(m); s.matix[name] = len(s.mats) - 1; return s.matix[name]
    def mesh(s, name, V, N, UV, W, tri, mat, morph=None, extras=None):
        """W (n, NSKIN). morph: (Vb, Nb)"""
        V = np.round(np.asarray(V) * 32768) / 32768; o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
        w[w < 0.004] = 0; w /= w.sum(1, keepdims=True); o = np.where(w > 0, o, 0)
        at = {'POSITION': s.a(V, 'VEC3', target=34962, mm=True), 'NORMAL': s.a(N, 'VEC3', target=34962), 'TEXCOORD_0': s.a(np.stack([UV[:, 0], 1 - UV[:, 1]], 1), 'VEC2', target=34962),
              'JOINTS_0': s.a(o, 'VEC4', 5121, 34962), 'WEIGHTS_0': s.a(w, 'VEC4', target=34962)}
        big = len(V) > 65535; pr = {'attributes': at, 'indices': s.a(np.asarray(tri).ravel(), 'SCALAR', 5125 if big else 5123, 34963), 'material': mat}; me = {'name': name, 'primitives': [pr]}
        if morph is not None:
            Vb, Nb = morph; Vb = np.round(np.asarray(Vb) * 32768) / 32768
            pr['targets'] = [{'POSITION': s.a(Vb - V, 'VEC3', mm=True), 'NORMAL': s.a(Nb - N, 'VEC3')}]; me['weights'] = [0]; me['extras'] = {'targetNames': ['b']}
        s.meshes.append(me); nd = {'name': name, 'mesh': len(s.meshes) - 1, 'skin': 0}
        if extras: nd['extras'] = extras
        s.nodes.append(nd)
    def clip(s, name, times, rot, hips):
        """rot (t, joints, 4) local quaternions, hips (t,3) local translation of 'hips'"""
        ti = s.a(np.asarray(times, float), 'SCALAR', mm=True); ch, sm = [], []
        def add(node, path, x, typ): sm.append({'input': ti, 'output': s.a(x, typ), 'interpolation': 'LINEAR'}); ch.append({'sampler': len(sm) - 1, 'target': {'node': node, 'path': path}})
        for j in range(mh.NSKIN):
            if mh.JN[j] == 'root': continue
            add(j, 'rotation', rot[:, j], 'VEC4')
        add(mh.JI['hips'], 'translation', hips, 'VEC3'); s.anims.append({'name': name, 'channels': ch, 'samplers': sm})
    def save(s, path, pack=True, tex=1024, **kw):
        g = {'asset': {'version': '2.0', 'generator': 'threshold art/characters'}, 'scene': 0, 'scenes': [{'nodes': [0] + list(range(len(mh.JN), len(s.nodes)))}], 'nodes': s.nodes, 'skins': [s.skin],
             'accessors': s.acc, 'bufferViews': s.views, 'buffers': [{'byteLength': 0}]}
        if s.meshes: g['meshes'] = s.meshes; g['materials'] = s.mats
        if s.images: g['images'] = s.images; g['textures'] = s.textures; g['samplers'] = [{'magFilter': 9729, 'minFilter': 9987}]
        if s.anims: g['animations'] = s.anims
        if s.ext: g['extensionsUsed'] = sorted(s.ext)
        while len(s.bin) % 4: s.bin.append(0)
        g['buffers'][0]['byteLength'] = len(s.bin); j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
        raw = mh.WORK + '/glb_' + os.path.basename(path)
        with open(raw, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(s.bin))); f.write(struct.pack('<II', len(j), 0x4E4F534A)); f.write(j); f.write(struct.pack('<II', len(s.bin), 0x004E4942)); f.write(s.bin)
        if pack:
            r = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pack.mjs'), raw, path], capture_output=True, text=True, env={**os.environ, 'ART_NODE': mh.RAW + '/nt'})
            if r.returncode: raise RuntimeError(r.stdout + r.stderr)
            print(r.stdout.strip())
