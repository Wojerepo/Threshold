"""Mesh container and numpy "sculpting" tools. Metres, +Y up, +Z forward."""
import numpy as np, numba as nb
from scipy.spatial import cKDTree
from scipy import sparse
from scipy.sparse.linalg import spsolve, factorized

# ---------- noise
@nb.njit(cache=True)
def _h(i, j, k, s):
    n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffffff) / 16777215.0
@nb.njit(cache=True)
def _vn(x, y, z, s):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); u, v, w = x - i, y - j, z - k
    u = u*u*u*(u*(u*6-15)+10); v = v*v*v*(v*(v*6-15)+10); w = w*w*w*(w*(w*6-15)+10)
    r = 0.0
    for a in range(2):
        for b in range(2):
            for c in range(2):
                r += (u if a else 1-u) * (v if b else 1-v) * (w if c else 1-w) * _h(i+a, j+b, k+c, s)
    return r * 2 - 1
@nb.njit(parallel=True, cache=True)
def _fbm(P, oct_, s, ridged):
    out = np.empty(len(P))
    for q in nb.prange(len(P)):
        x, y, z = P[q]; a = 0.5; t = 0.0
        for o in range(oct_):
            n = _vn(x, y, z, s + o)
            t += a * ((1 - 2*abs(n)) if ridged else n)
            x, y, z = x*2.03+1.7, y*2.03+9.2, z*2.03+3.1; a *= 0.5
        out[q] = t
    return out
def fbm(P, freq=1.0, oct=4, seed=0, ridged=False, stretch=(1, 1, 1)):
    return _fbm(np.ascontiguousarray(np.asarray(P, float) * freq * np.array(stretch, float)), oct, seed, ridged)
def cells(P, freq, seed=0):
    """Worley: distance to nearest and second nearest feature point (cell units) and cell id hash."""
    return _cells(np.ascontiguousarray(np.asarray(P, float) * freq), seed)
@nb.njit(parallel=True, cache=True)
def _cells(P, s):
    out = np.empty((len(P), 3))
    for q in nb.prange(len(P)):
        x, y, z = P[q]; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); d1 = d2 = 9.; h = 0.
        for a in range(-1, 2):
            for b in range(-1, 2):
                for c in range(-1, 2):
                    I, J, K = i+a, j+b, k+c
                    d = np.sqrt((I+_h(I,J,K,s)-x)**2 + (J+_h(I,J,K,s+1)-y)**2 + (K+_h(I,J,K,s+2)-z)**2)
                    if d < d1: d2 = d1; d1 = d; h = _h(I,J,K,s+3)
                    elif d < d2: d2 = d
        out[q, 0] = d1; out[q, 1] = d2; out[q, 2] = h
    return out
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t*t*(3-2*t)

# ---------- mesh
class M:
    """v (n,3); f (m,4) quads, tris have f[:,3]==-1; uv (m,4,2); a: point attributes; mat (m,)"""
    def __init__(s, v, f, uv=None, a=None, mat=None):
        s.v = np.asarray(v, float); f = np.asarray(f, int)
        if f.shape[1] == 3: f = np.c_[f, np.full(len(f), -1)]
        s.f = f; s.uv = np.zeros((len(f), 4, 2)) if uv is None else np.asarray(uv, float)
        if s.uv.shape[1] == 3: s.uv = np.concatenate([s.uv, s.uv[:, :1]], 1)
        s.a = dict(a or {}); s.mat = np.zeros(len(f), int) if mat is None else np.asarray(mat, int); s._n = None
    def copy(s): return M(s.v.copy(), s.f.copy(), s.uv.copy(), {k: x.copy() for k, x in s.a.items()}, s.mat.copy())
    def tris(s):
        q = s.f[:, 3] >= 0
        return np.concatenate([s.f[:, :3], s.f[q][:, [0, 2, 3]]])
    def n(s):
        t = s.tris(); a, b, c = s.v[t[:, 0]], s.v[t[:, 1]], s.v[t[:, 2]]; fn = np.cross(b-a, c-a); o = np.zeros_like(s.v)
        for i in range(3):
            for k in range(3): o[:, k] += np.bincount(t[:, i], fn[:, k], len(s.v))
        return o / np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-12)
    def edges(s):
        q = s.f[:, 3] >= 0; T = s.f[~q]; Q = s.f[q]
        e = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]], T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.sort(e, 1)
        return np.unique(e, axis=0)
    def lap(s):
        """row-normalised neighbour matrix"""
        e = s.edges(); n = len(s.v); A = sparse.coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr()
        d = np.maximum(np.asarray(A.sum(1)).ravel(), 1); return sparse.diags(1/d) @ A
    def smooth(s, it=5, mask=None, lam=0.6, vol=True):
        W = s.lap(); m = (np.ones(len(s.v)) if mask is None else mask)[:, None]
        for i in range(it):
            s.v += m*lam*(W @ s.v - s.v)
            if vol: s.v -= m*(lam*1.04)*(W @ s.v - s.v)
        return s
    def membrane(s, mask):
        """replace masked verts by the biharmonic surface spanned by the rest (features vanish, no folds)"""
        n = len(s.v); L = sparse.identity(n) - s.lap(); I = np.where(mask)[0]; B = (L @ L).tocsr()
        ob = np.where(~mask)[0]; A = B[I][:, I].tocsc(); fa = factorized(A)
        rhs = -(B[I][:, ob] @ s.v[ob]); s.v[I] = np.stack([fa(np.asarray(rhs[:, k]).ravel()) for k in range(3)], 1); return s
    def keep(s, fm):
        """keep faces in mask, compact verts"""
        f = s.f[fm]; u = np.unique(f[f >= 0]); r = np.full(len(s.v)+1, -1); r[u] = np.arange(len(u))
        return M(s.v[u], r[f], s.uv[fm], {k: x[u] for k, x in s.a.items()}, s.mat[fm])
    def keepv(s, vm):
        f = s.f; ok = vm[f[:, 0]] & vm[f[:, 1]] & vm[f[:, 2]] & (vm[f[:, 3]] | (f[:, 3] < 0)); return s.keep(ok)
    def xf(s, R=np.eye(3), t=(0, 0, 0), sc=1.0):
        s.v = (s.v*sc) @ np.asarray(R).T + np.asarray(t, float)
        if np.prod(np.atleast_1d(sc)) * np.linalg.det(R) < 0 and np.size(sc) > 1: s.flip()
        return s
    def flip(s):
        q = s.f[:, 3] >= 0; s.f[q] = s.f[q][:, ::-1]; s.uv[q] = s.uv[q][:, ::-1]
        t = ~q; s.f[t] = s.f[t][:, [2, 1, 0, 3]]; s.uv[t] = s.uv[t][:, [2, 1, 0, 3]]; return s
    def set(s, **k):
        for n, x in k.items():
            x = np.asarray(x, float); s.a[n] = np.broadcast_to(x, (len(s.v),)+x.shape).copy() if x.ndim < 2 and x.shape != (len(s.v),) else x.copy()
        return s
    # ---- sculpting
    def disp(s, h, n=None): s.v += (s.n() if n is None else n) * np.asarray(h)[:, None]; return s
    def stroke(s, pts, r, h, face=None, sharp=1.0, taper=0.0, collect=None):
        """raise (h>0) or cut a ridge along a curve. r,h scalars or per point. face: only where the normal looks that way."""
        P, R, H = curve(pts, r, h)
        if taper: t = np.linspace(0, 1, len(P)); H = H * sstep(0, taper, t) * sstep(0, taper, 1-t)
        T = cKDTree(P); d, i = T.query(s.v, distance_upper_bound=float(R.max())); ok = np.isfinite(d); I = i[ok]; x = d[ok]/R[I]
        w = np.where(x < 1, (1-x*x)**2, 0) ** sharp * H[I]; o = np.zeros(len(s.v)); o[ok] = w
        n = s.n()
        if face is not None: o *= sstep(-0.1, 0.5, n @ (np.asarray(face, float)/np.linalg.norm(face)))
        if collect is not None: collect += np.abs(o)/np.abs(H).max()
        return s.disp(o, n)
def curve(pts, r=None, h=None, n=None, step=0.003):
    """Catmull-Rom through points, with radius and height interpolated"""
    p = np.asarray(pts, float)
    if len(p) == 1: p = np.repeat(p, 2, 0)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; n = n or max(2, int(L[-1]/step)); t = np.linspace(0, len(p)-1, n); i = np.minimum(t.astype(int), len(p)-2); u = (t-i)[:, None]
    q = np.concatenate([[2*p[0]-p[1]], p, [2*p[-1]-p[-2]]]); a, b, c, d = q[i], q[i+1], q[i+2], q[i+3]
    P = 0.5*((2*b)+(-a+c)*u+(2*a-5*b+4*c-d)*u**2+(-a+3*b-3*c+d)*u**3)
    if r is None: return P
    f = lambda x: np.interp(t, np.linspace(0, len(p)-1, np.size(x)), np.atleast_1d(x)) if np.size(x) > 1 else np.full(n, float(np.ravel(x)[0]))
    return P, f(r), f(h)
def join(ms):
    o = 0; V, F, U, K, A = [], [], [], [], {}
    keys = set().union(*[m.a.keys() for m in ms]); dims = {k: next(m.a[k].shape[1:] for m in ms if k in m.a) for k in keys}
    for m in ms:
        f = m.f.copy(); f[f >= 0] += o; F.append(f); V.append(m.v); U.append(m.uv); K.append(m.mat); o += len(m.v)
        for k in keys: A.setdefault(k, []).append(m.a.get(k, np.zeros((len(m.v),)+dims[k])))
    return M(np.concatenate(V), np.concatenate(F), np.concatenate(U), {k: np.concatenate(x) for k, x in A.items()}, np.concatenate(K))
def transfer(src_v, src_w, dst_v, k=4):
    d, i = cKDTree(src_v).query(dst_v, k=k); w = 1/(d+1e-5)**2; w /= w.sum(1, keepdims=True)
    return (src_w[i] * w.reshape(w.shape+(1,)*(src_w.ndim-1))).sum(1)
def tube(pts, r, seg=10, step=0.02, caps=True, n=None, twist=0.0, squash=1.0, uvm=(0, 1, 0, 1)):
    """swept tube with parallel transport. r scalar or list. squash = ratio of the second axis"""
    P, R, _ = curve(pts, r, 1, n=n, step=step); k = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    u = np.cross(T[0], [0, 1, 0] if abs(T[0][1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); V = []; a = np.linspace(0, 2*np.pi, seg, endpoint=False)
    for i in range(k):
        u = u - T[i]*(u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); b = a + twist*i/max(k-1, 1)
        V.append(P[i] + R[i]*(np.cos(b)[:, None]*u + squash*np.sin(b)[:, None]*w))
    V = np.concatenate(V); F, U = [], []; x0, x1, y0, y1 = uvm
    for i in range(k-1):
        for j in range(seg):
            j2 = (j+1) % seg; F.append([i*seg+j, i*seg+j2, (i+1)*seg+j2, (i+1)*seg+j]); g = lambda jj, ii: [x0+(x1-x0)*jj/seg, y0+(y1-y0)*ii/(k-1)]
            U.append([g(j, i), g(j+1, i), g(j+1, i+1), g(j, i+1)])
    if caps:
        n0 = len(V); V = np.r_[V, P[:1]-T[:1]*R[0]*.35, P[-1:]+T[-1:]*R[-1]*.35]
        for j in range(seg):
            j2 = (j+1) % seg; F += [[n0, j2, j, -1], [n0+1, (k-1)*seg+j, (k-1)*seg+j2, -1]]; U += [[[x0, y0]]*4, [[x1, y1]]*4]
    m = M(V, F, U); m.a['t'] = np.r_[np.repeat(np.linspace(0, 1, k), seg), [0, 1] if caps else []]; return m
def ball(c, r, seg=24, ring=16):
    r = np.broadcast_to(r, 3); V = [[0, 1, 0]]; F, U = [], []
    for i in range(1, ring):
        p = np.pi*i/ring
        for j in range(seg): a = 2*np.pi*j/seg; V.append([np.sin(p)*np.sin(a), np.cos(p), np.sin(p)*np.cos(a)])
    V.append([0, -1, 0]); id_ = lambda i, j: 0 if i == 0 else (len(V)-1 if i == ring else 1+(i-1)*seg+j % seg)
    for i in range(ring):
        for j in range(seg):
            q = [id_(i, j), id_(i+1, j), id_(i+1, j+1), id_(i, j+1)]; u = [[j/seg, 1-i/ring], [j/seg, 1-(i+1)/ring], [(j+1)/seg, 1-(i+1)/ring], [(j+1)/seg, 1-i/ring]]
            if i == 0: F.append([q[0], q[1], q[2], -1]); U.append([u[0], u[1], u[2], u[0]])
            elif i == ring-1: F.append([q[0], q[1], q[3], -1]); U.append([u[0], u[1], u[3], u[0]])
            else: F.append(q); U.append(u)
    return M(np.array(V)*r+np.asarray(c, float), F, U)

# ---------- signed distance modelling: rounded cones and ellipsoids blended together
@nb.njit(parallel=True, cache=True)
def _sdf(ox, oy, oz, nx, ny, nz, h, A, B, RA, RB, K, SQ):
    g = np.full((nx, ny, nz), 1.0, np.float32)
    np_ = len(A)
    for i in nb.prange(nx):
        x = ox+i*h
        for j in range(ny):
            y = oy+j*h
            for k in range(nz):
                z = oz+k*h; d = 1.0
                for p in range(np_):
                    ax, ay, az = A[p]; bx, by, bz = B[p]
                    m = max(RA[p], RB[p])*1.6+K[p]*2+0.02
                    if x < min(ax, bx)-m or x > max(ax, bx)+m or y < min(ay, by)-m or y > max(ay, by)+m or z < min(az, bz)-m or z > max(az, bz)+m: continue
                    vx, vy, vz = bx-ax, by-ay, bz-az; wx, wy, wz = x-ax, y-ay, z-az; vv = vx*vx+vy*vy+vz*vz
                    t = 0.0 if vv < 1e-12 else min(1.0, max(0.0, (wx*vx+wy*vy+wz*vz)/vv))
                    qx, qy, qz = wx-t*vx, wy-t*vy, wz-t*vz
                    # squash: anisotropic scale (sx,sy,sz) of the offset from the axis
                    l = np.sqrt((qx/SQ[p, 0])**2+(qy/SQ[p, 1])**2+(qz/SQ[p, 2])**2)
                    e = (l-(RA[p]+(RB[p]-RA[p])*t))
                    e *= min(SQ[p, 0], min(SQ[p, 1], SQ[p, 2]))*0.5+0.5
                    kk = K[p]
                    if kk >= 0:
                        if kk > 1e-6:
                            u = max(kk-abs(d-e), 0.0)/kk; d = min(d, e)-u*u*u*kk/6
                        else: d = min(d, e)
                    else: # carve
                        kk = -kk; u = max(kk-abs(-d-e), 0.0)/kk; d = max(d, -e)+u*u*u*kk/6
                g[i, j, k] = d
    return g
class SDF:
    def __init__(s): s.p = []
    def cone(s, a, b, ra, rb=None, k=0.03, sq=(1, 1, 1)): s.p.append((a, b, ra, ra if rb is None else rb, k, sq)); return s
    def ball(s, c, r, k=0.03, sq=(1, 1, 1)): return s.cone(c, c, r, r, k, sq)
    def chain(s, pts, rs, k=0.02, sq=(1, 1, 1), step=0.03):
        P, R, _ = curve(pts, rs, 1, step=step)
        for i in range(len(P)-1): s.cone(P[i], P[i+1], R[i], R[i+1], k, sq)
        return s
    def mirror(s):
        s.p += [((-a[0], a[1], a[2]), (-b[0], b[1], b[2]), ra, rb, k, sq) for a, b, ra, rb, k, sq in list(s.p) if abs(a[0])+abs(b[0]) > 1e-6]; return s
    def mesh(s, h=0.006, warp=None):
        from skimage.measure import marching_cubes
        A = np.array([p[0] for p in s.p], float); B = np.array([p[1] for p in s.p], float); RA = np.array([p[2] for p in s.p], float); RB = np.array([p[3] for p in s.p], float); K = np.array([p[4] for p in s.p], float); SQ = np.array([p[5] for p in s.p], float)
        m = np.maximum(RA, RB)[:, None]*SQ.max(1)[:, None]+0.03; lo = np.minimum(A-m, B-m).min(0); hi = np.maximum(A+m, B+m).max(0); n = np.ceil((hi-lo)/h).astype(int)+1
        g = _sdf(*lo, *n, h, A, B, RA, RB, K, SQ); v, f, _, _ = marching_cubes(g, 0.0, spacing=(h, h, h)); f = f[:, ::-1]
        o = M(v+lo, f)
        c = np.einsum('ij,ij->i', o.v[o.f[:, 0]], np.cross(o.v[o.f[:, 1]], o.v[o.f[:, 2]])).sum()
        if c < 0: o.flip()
        return o.smooth(3)
def biggest(m):
    from scipy.sparse.csgraph import connected_components
    e = m.edges(); n = len(m.v); _, l = connected_components(sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); b = np.bincount(l).argmax(); return m.keepv(l == b)
