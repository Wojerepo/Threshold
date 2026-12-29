"""Minimal glTF 2.0 writer for skinned meshes, then meshopt + webp through optimise.mjs"""
import numpy as np, json, struct, subprocess, io, os
from PIL import Image
from scipy.spatial.transform import Rotation as Ro
from .paths import OUT, WORK, NODE
from .bl import srgb
def webp(a, q=88, res=None):
    im = Image.fromarray((np.clip(a[::-1], 0, 1)*255+.5).astype(np.uint8))
    if res and im.size[0] != res: im = im.resize((res, res), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def split(m):
    """per-corner uv to unique vertices; returns v,n,uv,tris,src"""
    n = m.a['nrm'] if 'nrm' in m.a else m.n(); f = m.f; q = f[:, 3] >= 0; ci = np.concatenate([f[:, :3], f[q][:, [0, 2, 3]]]).ravel(); cu = np.concatenate([m.uv[:, :3], m.uv[q][:, [0, 2, 3]]]).reshape(-1, 2); k = np.c_[ci, np.round(cu*8192)].astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); src = ci[i]; uv = cu[i]; uv = np.c_[uv[:, 0], 1-uv[:, 1]]; return m.v[src], n[src], uv, inv.reshape(-1, 3), src
class GLB:
    def __init__(s, name): s.name = name; s.bin = bytearray(); s.g = dict(asset=dict(version='2.0', generator='threshold art/creatures'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)], skins=[], animations=[], accessors=[], bufferViews=[], buffers=[{}], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    def view(s, b, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = dict(buffer=0, byteOffset=len(s.bin), byteLength=len(b)); s.bin += b
        if target: v['target'] = target
        s.g['bufferViews'].append(v); return len(s.g['bufferViews'])-1
    def acc(s, a, t, target=None, mm=False):
        ct = {np.dtype('float32'): 5126, np.dtype('uint32'): 5125, np.dtype('uint16'): 5123, np.dtype('uint8'): 5121}[a.dtype]; d = dict(bufferView=s.view(a.tobytes(), target), componentType=ct, count=len(a), type=t)
        if mm: d['min'] = np.atleast_1d(a.min(0)).tolist(); d['max'] = np.atleast_1d(a.max(0)).tolist()
        s.g['accessors'].append(d); return len(s.g['accessors'])-1
    def tex(s, data): s.g['images'].append(dict(bufferView=s.view(data), mimeType='image/webp')); s.g['textures'].append(dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=len(s.g['images'])-1)))); return dict(index=len(s.g['textures'])-1)
    def material(s, name, col=None, nrm=None, orm=None, emit=None, factor=None, efac=(1, 1, 1), cutoff=None, double=False, rough=1.0, metal=1.0, blend=False, q=(86, 90, 82), res=None, estrength=None):
        """col: linear rgb or rgba float (bottom-left origin)"""
        p = dict(metallicFactor=metal, roughnessFactor=rough); m = dict(name=name, pbrMetallicRoughness=p)
        if factor is not None: p['baseColorFactor'] = list(map(float, factor))+[1.0]*(4-len(factor))
        if col is not None: c = np.concatenate([srgb(col[..., :3]), col[..., 3:]], -1); p['baseColorTexture'] = s.tex(webp(c, q[0], res))
        if orm is not None: t = s.tex(webp(orm, q[2], res)); p['metallicRoughnessTexture'] = t; m['occlusionTexture'] = dict(t)
        if nrm is not None: m['normalTexture'] = s.tex(webp(nrm, q[1], res))
        if emit is not None: m['emissiveTexture'] = s.tex(webp(srgb(emit), 85, res)); m['emissiveFactor'] = list(map(float, efac))
        elif efac != (1, 1, 1): m['emissiveFactor'] = list(map(float, efac))
        if estrength: m['extensions'] = dict(KHR_materials_emissive_strength=dict(emissiveStrength=estrength)); s.g['extensionsUsed'] = sorted(set(s.g['extensionsUsed'])|{'KHR_materials_emissive_strength'})
        if cutoff: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = cutoff
        if blend: m['alphaMode'] = 'BLEND'
        if double: m['doubleSided'] = True
        s.g['materials'].append(m); return len(s.g['materials'])-1
    def skeleton(s, sk, clips, attach=None):
        s.sk = sk; N = s.g['nodes']; b0 = len(N)
        for j in range(sk.n): N.append(dict(name=sk.names[j], translation=sk.off[j].tolist()))
        for j in range(sk.n):
            if sk.par[j] >= 0: N[b0+sk.par[j]].setdefault('children', []).append(b0+j)
            else: s.g['scenes'][0]['nodes'].append(b0+j)
        I = np.tile(np.eye(4), (sk.n, 1, 1)); I[:, :3, 3] = -sk.pos; s.g['skins'].append(dict(name='skin', joints=[b0+j for j in range(sk.n)], inverseBindMatrices=s.acc(np.swapaxes(I, 1, 2).astype(np.float32).reshape(-1, 16), 'MAT4'), skeleton=b0))
        for nm, c in clips.items():
            T = c.T+(1 if c.loop else 0); t = (np.arange(T)/c.fps).astype(np.float32); ti = s.acc(t, 'SCALAR', mm=True); an = dict(name=nm, samplers=[], channels=[]); w = lambda x: np.r_[x, x[:1]] if c.loop else x
            def ch(j, path, a, ty): an['samplers'].append(dict(input=ti, output=s.acc(np.ascontiguousarray(a.astype(np.float32)), ty), interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers'])-1, target=dict(node=b0+j, path=path)))
            for j in range(sk.n):
                q = Ro.from_matrix(w(c.l[:, j])).as_quat()
                sg = np.cumprod(np.r_[1, np.where((q[1:]*q[:-1]).sum(1) < 0, -1, 1)]); q = q*sg[:, None]; ch(j, 'rotation', q, 'VEC4')  # always written, so clips never leak into each other
                nmj = sk.names[j]
                if j == 0 or nmj in c.t or any(nmj in k.t for k in clips.values()): ch(j, 'translation', w(sk.off[j]+(c.p if j == 0 else 0)+c.t.get(nmj, np.zeros((c.T, 3)))), 'VEC3')
                if any(nmj in k.s for k in clips.values()): ch(j, 'scale', w(c.s.get(nmj, np.ones((c.T, 3)))), 'VEC3')
            s.g['animations'].append(an)
    def mesh(s, name, m, W, mat):
        """W (nv, joints) dense weights"""
        v, n, uv, t, src = split(m); w = W[src]; o = np.argsort(-w, 1)[:, :4]; wv = np.take_along_axis(w, o, 1); wv[wv < 0.01] = 0; wv /= np.maximum(wv.sum(1, keepdims=True), 1e-9); o[wv == 0] = 0
        wi = np.round(wv*255).astype(int); wi[:, 0] += 255-wi.sum(1); f = np.float32
        a = dict(POSITION=s.acc(v.astype(f), 'VEC3', 34962, True), NORMAL=s.acc(n.astype(f), 'VEC3', 34962), TEXCOORD_0=s.acc(uv.astype(f), 'VEC2', 34962), JOINTS_0=s.acc(o.astype(np.uint8), 'VEC4', 34962), WEIGHTS_0=s.g['accessors'].__len__())
        d = s.acc(wi.astype(np.uint8), 'VEC4', 34962); s.g['accessors'][d]['normalized'] = True; ix = s.acc(t.astype(np.uint32).ravel(), 'SCALAR', 34963); s.g['meshes'].append(dict(name=name, primitives=[dict(attributes=a, indices=ix, material=mat)])); s.g['nodes'].append(dict(name=name, mesh=len(s.g['meshes'])-1, skin=0)); s.g['scenes'][0]['nodes'].append(len(s.g['nodes'])-1); s.tri = getattr(s, 'tri', 0)+len(t)
    def save(s):
        while len(s.bin) % 4: s.bin.append(0)
        s.g['buffers'][0]['byteLength'] = len(s.bin); s.g = {k: v for k, v in s.g.items() if v != []}; j = json.dumps(s.g).encode(); j += b' '*(-len(j) % 4); raw = f'{WORK}/out/{s.name}.raw.glb'
        with open(raw, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28+len(j)+len(s.bin))+struct.pack('<II', len(j), 0x4E4F534A)+j+struct.pack('<II', len(s.bin), 0x004E4942)+s.bin)
        out = f'{OUT}/{s.name}.glb'; subprocess.run(['node', os.path.join(os.path.dirname(__file__), 'optimise.mjs'), NODE, raw, out], check=True); print(f'{s.name}: {s.tri} tris, {os.path.getsize(raw)/1e6:.2f} -> {os.path.getsize(out)/1e6:.2f} MB', flush=True); return out
