"""Garment construction: shells cut from a tailored pattern over the body, draped with cloth simulation, plus pockets, flaps, straps,
hoses, pads and hardware projected on the draped cloth. One atlas, one worn PBR material, skinned, with morph 'b' for the second body."""
import os, json, heapq
import numpy as np, cv2, bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.spatial import cKDTree
import mh, bl, tex, glb
R = mh.people(); P = R['P']; JI = mh.JI; A, B = R['a'], R['b']; BW = mh.skin_weights()
TF = np.array(mh.base()[2]['helper-tights'])[..., 0] - 1; BF = np.array(mh.base()[2]['body'])[..., 0] - 1
nz = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
_bodyv = np.unique(np.concatenate([TF.ravel(), BF.ravel()])); _bt = cKDTree(A[_bodyv]); _bd = B[_bodyv] - A[_bodyv]
def to_b(p, k=24):
    """where a point on body a's outfit goes on body b"""
    p = np.atleast_2d(p); d, i = _bt.query(p, k); w = np.exp(-(d / (d[:, :1] + .025)) ** 2 * 1.5); return p + (_bd[i] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)
def rigid_b(V):
    """rigid best fit of to_b for hard parts"""
    q = to_b(V); a, b = V.mean(0), q.mean(0); return V + (b - a)
_c0, _T = P[JI['chest']], TF
def bvh(V, F): return BVHTree.FromPolygons(V.tolist(), F.tolist() if isinstance(F, np.ndarray) else F)
def ray(bv, o, d, dist=2.0):
    h = bv.ray_cast(Vector(o), Vector(d), dist); return None if h[0] is None else (np.array(h[0]), np.array(h[1]))
def near(bv, p): h = bv.find_nearest(Vector(p)); return np.array(h[0]), np.array(h[1])

# ------------------------------------------------------------------------------------------------ pattern
def pattern():
    """tights helper -> quads with seams at real garment seams and metre-scaled uv islands (cached)"""
    c = mh.WORK + '/pattern.npz'
    if os.path.exists(c): return dict(np.load(c))
    used = np.unique(TF); mp = -np.ones(len(A), int); mp[used] = np.arange(len(used)); V, F = A[used], mp[TF]; adj = {}
    for q in F:
        for i in range(4): a, b = q[i], q[(i + 1) % 4]; adj.setdefault(a, set()).add(b); adj.setdefault(b, set()).add(a)
    kd = cKDTree(V); N = lambda *p: int(kd.query(p)[1])
    def path(a, b, bias=lambda p: 0):
        D, pr, H = {a: 0}, {}, [(0, a)]
        while H:
            d, u = heapq.heappop(H)
            if u == b: break
            if d > D[u]: continue
            for w in adj[u]:
                n = d + np.linalg.norm(V[u] - V[w]) * (1 + bias(V[w]))
                if n < D.get(w, 9e9): D[w] = n; pr[w] = u; heapq.heappush(H, (n, w))
        r = [b]
        while r[-1] != a: r.append(pr[r[-1]])
        return r
    E = set(); PT = []; add = lambda r: (E.update(tuple(sorted(x)) for x in zip(r, r[1:])), PT.append(r))
    for s, sg in (('l', 1), ('r', -1)):
        u, e, w = P[JI[f'upperarm_{s}']], P[JI[f'forearm_{s}']], P[JI[f'hand_{s}']]; th, kn, an = P[JI[f'thigh_{s}']], P[JI[f'shin_{s}']], P[JI[f'foot_{s}']]
        top = N(sg * .175, 1.50, .0); pit = N(sg * .175, 1.30, .01); pl = np.array([.80 * sg, .60, 0]); on = lambda p, c0=(u - [sg * .018, 0, 0]): 14 * abs((p - c0) @ pl)
        fr, bk = N(sg * .165, 1.41, .11), N(sg * .165, 1.41, -.07)
        for a, b in ((top, fr), (fr, pit), (pit, bk), (bk, top)): add(path(a, b, on))
        neck = N(sg * .058, 1.56, .03); add(path(neck, top, lambda p: 8 * abs(p[2] - .015)))
        el = N(*(e + nz(np.array([-sg * .5, -.6, 0])) * .05)); wr = N(*(w + nz(np.array([-sg * .6, -.6, -.2])) * .035)); add(path(pit, el)); add(path(el, wr))   # under-sleeve
        hipo = N(sg * .175, .95, 0); ko = N(*(kn + [sg * .06, 0, -.005])); ao = N(*(an + [sg * .04, .06, -.01])); zz = lambda p: 6 * abs(p[2] - .005)
        add(path(pit, hipo, zz)); add(path(hipo, ko, zz)); add(path(ko, ao, zz))
        cr = N(0, .80, .01); ki = N(*(kn - [sg * .055, 0, .005])); ai = N(*(an + [-sg * .035, .06, -.01])); add(path(cr, ki, zz)); add(path(ki, ai, zz))
        for q in (ao, ai): pass
        add(path(ai, ao, lambda p: 30 * abs(p[1] - V[ai][1]))); add(path(ao, ai, lambda p: 30 * abs(p[1] - V[ai][1]) + (5 if p[2] > V[ai][2] else 0)))
        wst = lambda p: 12 * abs(p[1] - 1.0)
        f0, b0 = N(0, 1.0, .12), N(0, 1.0, -.1); sd = N(sg * .16, 1.0, .0); add(path(sd, f0, wst)); add(path(sd, b0, wst)); 
        add(path(N(0, 1.0, .12), cr, lambda p: 20 * abs(p[0]))); add(path(N(0, 1.0, -.1), cr, lambda p: 20 * abs(p[0])))
    sv = np.zeros(len(V), bool)      # straighten the seams, then let the rest of the mesh relax around them
    for r in PT:
        r = np.array(r); q = V[r].copy()
        for _ in range(14): q[1:-1] = q[1:-1] * .4 + (q[2:] + q[:-2]) * .3
        V[r[1:-1]] = q[1:-1]; sv[r] = True
    b_ = set(); cnt = {}
    for q in F.tolist():
        for i in range(4): e = tuple(sorted((q[i], q[(i + 1) % 4]))); cnt[e] = cnt.get(e, 0) + 1
    for e, nn_ in cnt.items():
        if nn_ == 1: b_.update(e)
    for _ in range(3): V = np.array([V[i] if sv[i] or i in b_ else V[i] * .5 + V[list(adj[i])].mean(0) * .5 for i in range(len(V))])
    bl.reset(); o = bl.mesh('p', V, F, np.zeros((len(F) * 4, 2))); me = o.data
    for e in me.edges: e.use_seam = tuple(sorted(e.vertices)) in E
    bl.active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.01); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    _, lv, st, uv = bl.arrays(o); t = uv.reshape(-1, 4, 2)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    el = {}; pairs = []
    for i, q in enumerate(F.tolist()):
        for k in range(4):
            e = tuple(sorted((q[k], q[(k + 1) % 4])))
            if e in E: continue
            if e in el: pairs.append((el[e], i))
            else: el[e] = i
    pairs = np.array(pairs); n, isl = connected_components(coo_matrix((np.ones(len(pairs)), (pairs[:, 0], pairs[:, 1])), shape=(len(F), len(F))))
    ar = lambda p: np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1).sum()
    for k in range(n):  # metres, upright
        q = t[isl == k]; s = np.sqrt(ar(V[F[isl == k]]) / ar(np.concatenate([q, np.zeros(q.shape[:2] + (1,))], -1))); q = q * s
        y = V[F[isl == k]][..., 1].ravel(); p = q.reshape(-1, 2) - q.reshape(-1, 2).mean(0); g = p.T @ (y - y.mean()); g /= np.linalg.norm(g); t[isl == k] = (np.stack([p @ [g[1], -g[0]], p @ g], 1)).reshape(-1, 4, 2) + np.array([k * 2.0, 0])
    d = dict(V=V, F=F, uv=t, isl=isl, src=used); np.savez(c, **d); print('islands', n, np.bincount(isl)); return d

def vweights(o):
    W = np.zeros((len(o.data.vertices), mh.NSKIN))
    for v in o.data.vertices:
        for q in v.groups:
            if q.group < mh.NSKIN: W[v.index, q.group] = q.weight
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)
class Part:
    def __init__(s, V, F, uv, mat, W=None, rigid=None, hard=False, Vb=None): s.V = np.asarray(V, float); s.F = [tuple(int(i) for i in f) for f in F]; s.uv = np.asarray(uv, float).reshape(-1, 2); s.mat = mat; s.W = W; s.rigid = rigid; s.hard = hard; s.Vb = Vb

class Garment:
    """parts live in A-pose metres on body a"""
    def __init__(g, name): g.name = name; g.parts = []; g.highs = []; g.shells = []; g.mats = {}; bl.reset(); g.bv = bvh(A, BF[:, :4])
    # -------------------------------------------------------------------------------------------- cloth
    def shell(g, keep, ease, mat, mesh=None, level=2, smooth=6, grow=.05, bend=.8, frames=24, pin=None, skirt=None, tris=6500, sim=True, hem=.02, stiff=15, mass=.25, seed=0, press=0.0, under=None, warp=None, collide=True, name=None, detail=0.0, over=None, low='grid'):
        """keep(c)->bool on face centres; ease(p)->metres off the body; pin(p)->0..1; skirt=(rows, drop, flare): extends the lowest opening into a coat skirt"""
        if mesh is None:
            pt = pattern(); V = pt['V'].copy(); F = pt['F']; uv = pt['uv']; k = keep(V[F].mean(1)); F, uv = F[k], uv[k]; armf = np.isin(pt['isl'][k], [4, 7]); W = BW[pt['src']]
            used = np.unique(F); mp = -np.ones(len(V), int); mp[used] = np.arange(len(used)); V, W, F = V[used], W[used], mp[F]; n0 = len(V)
            E = np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]); import scipy.sparse as sp; Ad = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), shape=(len(V),) * 2).tocsr(); Ad.data[:] = 1; deg = np.asarray(Ad.sum(1)).ravel(); bnd = np.zeros(len(V), bool)
            from collections import Counter; ec = Counter(tuple(sorted(e)) for e in E.tolist()); be = [e for e, c in ec.items() if c == 1]; bnd[np.unique(be)] = True
            V0 = V.copy(); L = V.copy()
            for _ in range(smooth): L2 = (Ad @ L) / deg[:, None]; L2[bnd] = L[bnd]; L = .5 * L + .5 * L2
            N = glb.vertex_normals(L, np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])); es = ease(V0); es = np.broadcast_to(es, len(V)); V = np.maximum(((L - V0) * N).sum(1), -.004)[:, None] * N + V0 + N * es[:, None]
            for _ in range(3): L2 = (Ad @ V) / deg[:, None]; L2[bnd] = V[bnd]; V = .5 * V + .5 * L2
            leg = (V0[:, 1] < .82) & (np.abs(V0[:, 0]) > .01); sx = np.sign(V0[:, 0]); V[leg, 0] = sx[leg] * np.maximum(np.abs(V[leg, 0]), .006)
            if warp: V = warp(V, V0)
            faces, fuv = F.tolist(), list(uv)
            if skirt:
                rows, drop, flare = skirt; nb = {}; g.under = list(g.parts)
                for a, b in be: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
                low = min((v for v in nb if abs(V0[v][0]) < .3), key=lambda v: V0[v][1]); lp = [low, nb[low][0]]
                while True:
                    q = [x for x in nb[lp[-1]] if x != lp[-2]][0]
                    if q == lp[0]: break
                    lp.append(q)
                if np.cross(V[lp[0]] - V[lp].mean(0), V[lp[1]] - V[lp].mean(0))[1] < 0: lp = lp[::-1]
                lp = np.array(lp); g.hem_y = V[lp][:, 1].mean() - drop; c = V[lp].mean(0); base = V[lp].copy(); base[:, 1] = base[:, 1].mean(); m = len(lp); rad = nz((base - c) * [1, 0, 1]); per = np.r_[0, np.cumsum(np.linalg.norm(np.roll(base, -1, 0) - base, axis=1))]; prev = lp; o = np.array([-3., 0]); NV = [V]; NW = [W]
                hipw = np.zeros(mh.NSKIN); hipw[JI['hips']] = 1
                for r in range(1, rows + 1):
                    f = r / rows; ring = base + rad * flare * f; ring[:, 1] -= drop * f; tl = np.clip(ring[:, 0] / .10, -1, 1); w = np.zeros((m, mh.NSKIN)); q = .92 * f ** .5; w[:, JI['hips']] = 1 - q; w[:, JI['thigh_l']] = q * (.5 + .5 * tl); w[:, JI['thigh_r']] = q * (.5 - .5 * tl)
                    if r <= 2: w = w * .5 * r + W[lp] * (1 - .5 * r)
                    ids = np.arange(m) + sum(len(x) for x in NV); NV.append(ring); NW.append(w)
                    for i in range(m):
                        j = (i + 1) % m; faces.append([prev[i], ids[i], ids[j], prev[j]]); y0, y1 = -drop * (r - 1) / rows, -drop * r / rows; half = 3 * (per[i] > per[-1] / 2); fuv.append(np.array([[per[i] + half, y0], [per[i] + half, y1], [per[i + 1] + half, y1], [per[i + 1] + half, y0]]) + o)
                    prev = ids
                V, W = np.concatenate(NV), np.concatenate(NW)
                q = faces[-1]; n_ = np.cross(V[q[1]] - V[q[0]], V[q[2]] - V[q[0]])
                if n_ @ (V[q].mean(0) - c) < 0: k_ = rows * m; faces[-k_:] = [f[::-1] for f in faces[-k_:]]; fuv[-k_:] = [u[::-1] for u in fuv[-k_:]]
        else: V, faces, fuv, W, pw0 = mesh; n0 = 0; bnd = None; armf = np.zeros(0, bool)
        UV0 = np.concatenate([np.asarray(u) for u in fuv]); import hashlib; pw = np.zeros(len(V)) if pin is None else np.broadcast_to(pin(V), len(V)).astype(float)
        key = hashlib.sha1(b''.join(np.ascontiguousarray(x).tobytes() for x in (V.round(5), np.concatenate([np.asarray(f) for f in faces]), UV0.round(4), W.round(3), pw.round(3))) + repr((level, grow, bend, frames, tris, sim, stiff, mass, seed, press, collide, detail, over and over[1])).encode()).hexdigest()[:16]; cf = f'{mh.WORK}/sh_{key}.npz'
        o = bl.mesh(name or g.name, V, faces, UV0)
        for j in range(mh.NSKIN):
            vg = o.vertex_groups.new(name=mh.JN[j]); ii = np.nonzero(W[:, j] > .001)[0]
            for i in ii: vg.add([int(i)], float(W[i, j]), 'REPLACE')
        pv = o.vertex_groups.new(name='pin'); pw = np.zeros(len(V)) if pin is None else np.broadcast_to(pin(V), len(V)).astype(float)
        if mesh is not None: pw = np.asarray(pw0, float)
        elif pin is None: pw[:n0][bnd] = 1.0
        for i in np.nonzero(pw > .01)[0]: pv.add([int(i)], float(pw[i]), 'REPLACE')
        o1 = o.copy(); o1.data = o.data.copy(); bpy.context.scene.collection.objects.link(o1)
        for q, l in ((o, level), (o1, 1)): s = q.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = l; s.uv_smooth = 'NONE'; bl.active(q); bpy.ops.object.modifier_apply(modifier='s')
        pre = bl.coords(o); cached = os.path.exists(cf)
        if cached: o.data.vertices.foreach_set('co', bl.g2b(np.load(cf)['hv']).ravel()); o.data.update()
        elif sim:
            if collide:
                bo = bl.mesh('col', np.where(np.isin(np.arange(len(A)), np.unique(TF))[:, None], A, A), np.concatenate([BF])); bo.modifiers.new('c', 'COLLISION'); bo.collision.thickness_outer = .004; bo.collision.cloth_friction = 12
            if detail:
                nn = np.random.default_rng(seed); x = bl.coords(o); d = sum(np.sin(x @ (nn.normal(size=3) * f) + nn.random() * 6) for f in (18, 26, 40)) / 3 * detail; me = o.data; me.vertices.foreach_set('co', bl.g2b(x + nz(x - x.mean(0)) * d[:, None]).ravel())
            c = o.modifiers.new('cl', 'CLOTH'); t = c.settings; t.quality = 4; t.mass = mass; t.tension_stiffness = t.compression_stiffness = stiff; t.shear_stiffness = 5; t.bending_stiffness = bend; t.bending_damping = 1; t.air_damping = 2; t.vertex_group_mass = 'pin'; t.pin_stiffness = 1; t.shrink_min = -grow; t.shrink_max = -grow
            t.tension_damping = t.compression_damping = 8
            if press: t.use_pressure = True; t.uniform_pressure_force = press
            c.collision_settings.collision_quality = 2; c.collision_settings.distance_min = .003; c.collision_settings.use_self_collision = False; c.point_cache.frame_end = frames; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
            import time; t0 = time.time(); [sc.frame_set(f) for f in range(1, frames + 1)]; print('  drape', len(o.data.vertices), round(time.time() - t0, 1), 's')
            bl.active(o); bpy.ops.object.modifier_apply(modifier='cl')
            if collide: bpy.data.objects.remove(bo)
            m = o.modifiers.new('sm', 'SMOOTH'); m.iterations = 2; m.factor = .5; bpy.ops.object.modifier_apply(modifier='sm')
        # nothing may sit inside the skin (both bodies) or an inner layer
        x = bl.coords(o); mn = .005 + (over[1] if over else 0)
        for bv in ([bvh(A, BF)] + ([over[0]] if over else [])) if not cached else []:
            for i, p in enumerate(x):
                h = bv.find_nearest(Vector(p), .06)
                if h[0] is not None:
                    d = (p - np.array(h[0])) @ np.array(h[1])
                    if d < mn: x[i] = p + np.array(h[1]) * (mn - d)
        o.data.vertices.foreach_set('co', bl.g2b(x).ravel()); o.data.update()
        hv, hl, _, hu = bl.arrays(o); hf = hl.reshape(-1, 4)
        if not cached: np.savez(cf, hv=hv)
        if low == 'dec':
            hi = o.copy(); hi.data = o.data.copy(); bpy.context.scene.collection.objects.link(hi); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / (len(hf) * 2); m.use_collapse_triangulate = True; bl.active(o); bpy.ops.object.modifier_apply(modifier='d'); Vl, lv, st, u = bl.arrays(o); T = lv.reshape(-1, 3); W = vweights(o)
        else:   # keep the pattern's own grid (sleeves one level finer) so panel seams stay straight in the texture
            v1, l1, _, u1 = bl.arrays(o1); f1 = l1.reshape(-1, 4); u1 = u1.reshape(-1, 4, 2); W1 = vweights(o1); ix = cKDTree(pre).query(v1)[1]; X = hv[ix]; X = X * .5 + .5 * X; Fb = np.array(faces); Ub = np.concatenate([np.asarray(q) for q in fuv]).reshape(-1, 4, 2); fine = np.zeros(len(Fb), bool); fine[:len(armf)] = armf
            if fine.any():
                ed = {}
                for q, k in zip(Fb.tolist(), fine):
                    for i in range(4): ed.setdefault(tuple(sorted((q[i], q[(i + 1) % 4]))), set()).add(bool(k))
                mixd = [e for e, k in ed.items() if len(k) == 2]
                if mixd:
                    mm = np.array(mixd); kd1 = cKDTree(v1[len(V):]); mid = (v1[mm[:, 0]] + v1[mm[:, 1]]) / 2; j = kd1.query(mid)[1] + len(V); X[j] = (X[mm[:, 0]] + X[mm[:, 1]]) / 2
            F2 = np.concatenate([Fb[~fine], f1[np.repeat(fine, 4)]]) if fine.any() else Fb; U2 = np.concatenate([Ub[~fine], u1[np.repeat(fine, 4)]]) if fine.any() else Ub; us, inv = np.unique(F2, return_inverse=True); F2 = inv.reshape(-1, 4); Vl = X[us]; W = W1[us]; d1 = np.linalg.norm(Vl[F2[:, 0]] - Vl[F2[:, 2]], axis=1) <= np.linalg.norm(Vl[F2[:, 1]] - Vl[F2[:, 3]], axis=1); A1, A2 = np.where(d1[:, None], [[0, 1, 2]], [[0, 1, 3]]), np.where(d1[:, None], [[0, 2, 3]], [[1, 2, 3]]); T = np.concatenate([np.take_along_axis(F2, A1, 1), np.take_along_axis(F2, A2, 1)]); u = np.concatenate([np.take_along_axis(U2, A1[..., None], 1), np.take_along_axis(U2, A2[..., None], 1)]).reshape(-1, 2)
        if low != 'dec' and mesh is None:   # trouser legs keep to their own side
            hW = W[cKDTree(Vl).query(hv)[1]]
            for X_, W_ in ((Vl, W), (hv, hW)): sd = W_[:, JI['thigh_l']] + W_[:, JI['shin_l']] - W_[:, JI['thigh_r']] - W_[:, JI['shin_r']]; k = (X_[:, 1] < .80) & (np.abs(sd) > .12); q = np.sign(sd[k]); X_[k, 0] = q * np.maximum(q * X_[k, 0], .002 + .010 * np.clip((.80 - X_[k, 1]) / .1, 0, 1))
        bpy.data.objects.remove(o); bpy.data.objects.remove(o1); hi = bl.mesh('hi', hv, hf, hu); return g._shell_done(hi, hv, hf, Vl, T, u, W, mat, hem)
    def _shell_done(g, hi, hv, hf, Vl, T, u, W, mat, hem):
        hl = hf.ravel(); g.highs.append(hi); p = Part(Vl, T, u, mat, W); p.shell = True; g.bv = bvh(Vl, T); g.hv = hv; g.shells.append(p); g.parts.append(p); 
        if hem: g._hem(p, hem)
        g.wkd = cKDTree(Vl); g.ww = W; return p
    def _hem(g, p, d):
        """folded edge: openings turn 3 mm in and run back up inside, so the cloth reads as thick"""
        from collections import Counter; T = np.array(p.F); E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); ec = Counter(tuple(sorted(e)) for e in E.tolist()); N = glb.vertex_normals(p.V, T); ue = {}
        cu = p.uv.reshape(-1, 3, 2)
        for f, t in enumerate(T.tolist()):
            for k in range(3): ue[(t[k], t[(k + 1) % 3])] = (cu[f, k], cu[f, (k + 1) % 3])
        b = [e for e in E.tolist() if ec[tuple(sorted(e))] == 1]; bv = np.unique(b); opp = {}
        cen = np.zeros_like(p.V); cnt = np.zeros(len(p.V))
        for f in T:
            for i in f: cen[i] += p.V[f].mean(0); cnt[i] += 1
        inw = nz(cen[bv] / cnt[bv][:, None] - p.V[bv]); n = len(p.V); mp = {v: i for i, v in enumerate(bv)}; m = len(bv)
        r1 = p.V[bv] - N[bv] * .0035; r2 = r1 + inw * d - N[bv] * .001; p.V = np.concatenate([p.V, r1, r2]); p.W = np.concatenate([p.W, p.W[bv], p.W[bv]]); u = [p.uv]
        for a, c in b:
            i, j = mp[a], mp[c]; ua, uc = ue[(a, c)]; p.F += [(c, a, n + i), (c, n + i, n + j), (n + j, n + i, n + m + i), (n + j, n + m + i, n + m + j)]; e = np.array([.002, .002]); u.append(np.array([uc, ua, ua, uc, ua, uc, uc, ua, ua, uc, ua, uc]))
        p.uv = np.concatenate(u)
    def wt(g, V, k=6):
        if not hasattr(g, 'wkd'): g.wkd = cKDTree(A[_bodyv]); g.ww = BW[_bodyv]
        d, i = g.wkd.query(V, k); w = 1 / (d + .003); return (g.ww[i] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)
    def add(g, V, F, uv, mat, rigid=None, hard=False, W=None):
        p = Part(V, F, uv, mat, W, rigid, hard); g.parts.append(p); return p
    # -------------------------------------------------------------------------------------------- pieces on the cloth
    def at(g, x, y, z=1, axis=None):
        """surface point and frame hit from the front (z=1), back (-1) or from a side (axis vector towards the body)"""
        d = np.array([0, 0, -z], float) if axis is None else nz(np.array(axis, float)); o = np.array([x, y, 0.]) - d * 1.0 if axis is None else np.array([x, y, z if axis is not None else 0.]) - d * .6
        h = ray(g.bv, o, d)
        if h is None: raise ValueError(f'no surface at {x} {y} {z}')
        a = nz(np.cross(d, [0, 1, 0])); b = np.cross(d, a); ns = [q[1] * (1 if q[1] @ d < 0 else -1) for i in (-1, 0, 1) for j in (-1, 0, 1) for q in [ray(g.bv, o + a * i * .03 + b * j * .03, d)] if q and np.linalg.norm(q[0] - h[0]) < .08]
        return h[0], nz(np.mean(ns, 0) - d * .15)
    def patch(g, c, n, w, h, mat, t=.004, bulge=0.0, r=.012, up=(0, 1, 0), nu=4, nv=4, rot=0, taper=0, lift=0.0, follow=.75, skew=0):
        """padded cloth panel following the surface; t edge height, bulge extra volume in the middle"""
        n = nz(np.array(n)); up = np.array(up, float); up = nz(up - n * (up @ n)); rt = np.cross(up, n)
        if rot: a = np.radians(rot); up, rt = up * np.cos(a) + rt * np.sin(a), rt * np.cos(a) - up * np.sin(a)
        e = [0, .02 if nu > 2 else .04]; us = np.r_[0, .0025 / w, np.linspace(r / w * .7, 1 - r / w * .7, nu), 1 - .0025 / w, 1]; vs = np.r_[0, .0025 / h, np.linspace(r / h * .7, 1 - r / h * .7, nv), 1 - .0025 / h, 1]; V = []; Q = []; D_ = np.full((len(vs), len(us)), np.nan)
        for j, v in enumerate(vs):
            for i, u in enumerate(us):
                x, y = (u - .5) * w * (1 - taper * (v - .5)), (v - .5) * h + skew * (u - .5); cx, cy = max(abs(x) - (w / 2 - r), 0), max(abs(y) - (h / 2 - r), 0)
                if cx > 0 and cy > 0: k = r / max(np.hypot(cx, cy), r); x -= np.sign(x) * cx * (1 - k); y -= np.sign(y) * cy * (1 - k)
                q = np.array(c) + rt * x + up * y; hit = ray(g.bv, q + n * .07, -n, .16); Q.append(q)
                if hit: D_[j, i] = (hit[0] - q) @ n
        md = np.nanmedian(D_[2:-2, 2:-2]) if np.isfinite(D_[2:-2, 2:-2]).any() else 0; far = np.abs(D_ - md) > .03; D_[far] = np.nan
        for _ in range(12):
            if not np.isnan(D_).any(): break
            pd = np.pad(D_, 1, constant_values=np.nan); nb = np.stack([pd[:-2, 1:-1], pd[2:, 1:-1], pd[1:-1, :-2], pd[1:-1, 2:]]); import warnings; warnings.simplefilter('ignore'); f_ = np.nanmean(nb, 0); D_ = np.where(np.isnan(D_), f_ - .001, D_)
        D_ = np.nan_to_num(D_, nan=md)
        for j, v in enumerate(vs):
            for i, u in enumerate(us):
                bd = i in (0, len(us) - 1) or j in (0, len(vs) - 1); k = -.004 if bd else t * (.8 if (i in (1, len(us) - 2) or j in (1, len(vs) - 2)) else 1) + bulge * (np.sin(np.pi * u) * np.sin(np.pi * v)) ** .6; V.append(Q[j * len(us) + i] + n * (D_[j, i] * follow + md * (1 - follow) + k + lift))
        V = np.array(V); a, b = len(us), len(vs); F, uv = [], []
        for j in range(b - 1):
            for i in range(a - 1): F.append((j * a + i, j * a + i + 1, (j + 1) * a + i + 1, (j + 1) * a + i)); uv += [(us[i] * w, vs[j] * h), (us[i + 1] * w, vs[j] * h), (us[i + 1] * w, vs[j + 1] * h), (us[i] * w, vs[j + 1] * h)]
        return g.add(V, F, uv, mat)
    def pocket(g, c, n, w, h, mat, bulge=.014, flap=True, snap=None, t=.005, **k):
        g.patch(c, n, w, h, mat, t=t, bulge=bulge, **k)
        if flap:
            n = nz(np.array(n)); up = np.array(k.get('up', (0, 1, 0)), float); up = nz(up - n * (up @ n)); fc = np.array(c) + up * h * .36; g.patch(fc, n, w * 1.06, h * .36, mat, t=.009 + bulge * .55, bulge=.003, nu=k.get('nu', 4), nv=2, up=k.get('up', (0, 1, 0)), rot=k.get('rot', 0))
            if snap:
                for sx in (-.3, .3): g.stud(fc - up * h * .1, n, snap, .007, off=np.cross(up, n) * w * sx)
    def stud(g, c, n, mat, r=.007, off=0, lift=.012):
        c = np.array(c) + off; h = ray(g.bv, c + np.array(n) * .07, -np.array(n), .16); p = (h[0] if h else c) + np.array(n) * lift; return g.lathe(p, n, [(0, .003), (r * .7, .0028), (r, .001), (r, -.006)], mat, seg=10)
    def strap(g, pts, width, mat, t=.0025, closed=False, project=True, lift=.001, normals=None, seg=None, edge=True, w_end=None, rigid=None, W=None, bv=None, hug=None):
        """flat webbing/tape along points; pts are projected on the cloth"""
        pts = np.asarray(pts, float); n0 = len(pts); s0 = np.linspace(0, 1, n0); pts = resample(pts, seg or max(6, int(plen(pts, closed) / .03)), closed); m = len(pts); bv = bv or g.bv
        if normals is None:
            q = [near(bv, p) for p in pts]; nrm = np.array([a[1] for a in q]); 
            if project: 
                pts = np.array([a[0] for a in q])
                for _ in range(2): pts = smooth_line(pts, closed)
            for _ in range(3): nrm = nz(smooth_line(nrm, closed))
        else:
            q = np.asarray(normals, float); q = q if q.ndim == 1 or len(q) == m else np.stack([np.interp(np.linspace(0, 1, m), s0, q[:, i]) for i in range(3)], 1); nrm = nz(np.broadcast_to(q, pts.shape))
        tg = nz(np.roll(pts, -1, 0) - np.roll(pts, 1, 0)); 
        if not closed: tg[0] = nz(pts[1] - pts[0]); tg[-1] = nz(pts[-1] - pts[-2])
        sd = nz(np.cross(tg, nrm))
        if hug if hug is not None else project:      # never dip into the cloth anywhere across the width
            lf = np.zeros(m)
            for i in range(m):
                for a in (-.46, 0, .46):
                    q = pts[i] + sd[i] * a * width; h = ray(bv, q + nrm[i] * .05, -nrm[i], .09)
                    if h: lf[i] = max(lf[i], (h[0] - q) @ nrm[i])
            lf = np.minimum(lf, .03); lf = np.maximum(lf, (np.roll(lf, 1) + lf + np.roll(lf, -1)) / 3) if closed else lf; pts = pts + nrm * lf[:, None]
        ww = np.full(m, width); 
        if w_end: ww = np.linspace(width, w_end, m)
        prof = [(-.5, -.0025), (-.47, t), (.47, t), (.5, -.0025)]; k = len(prof); V = np.array([pts[i] + sd[i] * a * ww[i] + nrm[i] * (b + lift) for i in range(m) for a, b in prof]); F, uv = [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[pts, pts[:1]], axis=0), axis=1))]
        for i in range(m if closed else m - 1):
            j = (i + 1) % m
            for q in range(k - 1): F.append((i * k + q, j * k + q, j * k + q + 1, i * k + q + 1)); a, b = prof[q][0] * width, prof[q + 1][0] * width; uv += [(a, L[i]), (a, L[i + 1]), (b, L[i + 1]), (b, L[i])]
        F = [f[::-1] for f in F]; uv = np.array(uv).reshape(-1, 4, 2)[:, ::-1].reshape(-1, 2); return g.add(V, F, uv, mat, rigid=rigid, W=W)
    over_body = .024
    def ring(g, c, axis, width, mat, t=.002, seg=28, lift=.002, rmax=.4, tilt=0, bv=None):
        """band around a limb or the torso: plane through c with normal axis"""
        axis = nz(np.array(axis, float)); a = nz(np.cross(axis, [0, 0, 1.] if abs(axis[2]) < .8 else [1., 0, 0])); b = np.cross(axis, a); pts, nn = [], []
        for th in np.linspace(0, 2 * np.pi, seg, endpoint=False):
            d = a * np.cos(th) + b * np.sin(th); h = ray(bv or g.bv, np.array(c), d, rmax)
            if h is None: pts.append(None); continue
            pts.append(h[0]); nn.append(d)
        ok = [p for p in pts if p is not None]
        if len(ok) < 6 and bv is None and getattr(g, 'body', None) is not None: return g.ring(c, axis, width, mat, t, seg, lift + g.over_body, rmax, tilt, g.body)
        pts = np.array(ok); r = np.linalg.norm(pts - c, axis=1); md = np.median(r); bad = r > md * 1.9; pts = pts[~bad]; nn = np.array(nn)[~bad]
        for _ in range(2): pts = smooth_line(pts, True)
        return g.strap(pts, width, mat, t, True, False, lift, normals=nn, seg=len(pts), hug=True, bv=bv)
    def tube(g, pts, r, mat, seg=8, n=None, closed=False, corr=0.0, pitch=.008, rigid=None, W=None, caps=True, smooth=True):
        pts = np.asarray(pts, float); ln = plen(pts, closed); n = n or max(6, int(ln / (pitch / 2 if corr else .025))); pts = resample(pts, n, closed, smooth); T = nz(np.gradient(pts, axis=0)); 
        if closed: T = nz(np.roll(pts, -1, 0) - np.roll(pts, 1, 0))
        u = nz(np.cross(T[0], [0, 1, .01] if abs(T[0][1]) < .9 else [1., 0, 0])); V = []; rr = np.broadcast_to(r, n).astype(float).copy()
        if corr: rr = rr + corr * np.where(np.arange(n) % 2, 1, -1)
        for i in range(n):
            u = nz(u - T[i] * (u @ T[i])); w = np.cross(T[i], u)
            for k in range(seg): a = 2 * np.pi * k / seg; V.append(pts[i] + (u * np.cos(a) + w * np.sin(a)) * rr[i])
        F, uv = [], []; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[pts, pts[:1]], axis=0), axis=1))]; c = 2 * np.pi * r / seg if np.isscalar(r) else 2 * np.pi * np.mean(r) / seg
        for i in range(n if closed else n - 1):
            j = (i + 1) % n
            for k in range(seg): l = (k + 1) % seg; F.append((i * seg + k, i * seg + l, j * seg + l, j * seg + k)); uv += [(k * c, L[i]), ((k + 1) * c, L[i]), ((k + 1) * c, L[i + 1]), (k * c, L[i + 1])]
        if caps and not closed:
            for i, rev in ((0, True), (n - 1, False)): f = [i * seg + k for k in range(seg)]; f = f[::-1] if rev else f; F.append(tuple(f)); uv += [(np.cos(2 * np.pi * k / seg) * .004, np.sin(2 * np.pi * k / seg) * .004) for k in range(seg)]
        return g.add(V, F, uv, mat, rigid=rigid, W=W)
    def lathe(g, c, axis, prof, mat, seg=20, rigid=None, up=None, scale=(1, 1), hard=True, W=None):
        """prof: [(radius, height along axis)] from the top centre outwards and down"""
        axis = nz(np.array(axis, float)); a = np.array(up, float) if up is not None else (np.array([0, 1., 0]) if abs(axis[1]) < .9 else np.array([0, 0, 1.])); a = nz(a - axis * (a @ axis)); b = np.cross(axis, a); V, F, uv = [], [], []; L = 0; ix = []; pl = []
        for q, (r, h) in enumerate(prof):
            if q: L += np.hypot(r - prof[q - 1][0], h - prof[q - 1][1])
            pl.append(L)
            if r < 1e-6: ix.append([len(V)] * seg); V.append(np.array(c) + axis * h)
            else: ix.append(list(range(len(V), len(V) + seg))); V += [np.array(c) + axis * h + (b * np.cos(t) * scale[0] + a * np.sin(t) * scale[1]) * r for t in np.arange(seg) * 2 * np.pi / seg]
        for q in range(len(prof) - 1):
            rm = max(prof[q][0], prof[q + 1][0]); flat = abs(prof[q + 1][1] - prof[q][1]) < abs(prof[q + 1][0] - prof[q][0])
            for k in range(seg):
                l = (k + 1) % seg; f = [ix[q][k], ix[q + 1][k], ix[q + 1][l], ix[q][l]]; t0, t1 = 2 * np.pi * k / seg, 2 * np.pi * (k + 1) / seg; r0, r1 = prof[q][0], prof[q + 1][0]
                if flat and rm < .2: u = [(r0 * np.cos(t0), r0 * np.sin(t0)), (r1 * np.cos(t0), r1 * np.sin(t0)), (r1 * np.cos(t1), r1 * np.sin(t1)), (r0 * np.cos(t1), r0 * np.sin(t1))]; u = [(x + 3 * (q + 1), y) for x, y in u]
                else: u = [(rm * t0, -pl[q]), (rm * t0, -pl[q + 1]), (rm * t1, -pl[q + 1]), (rm * t1, -pl[q])]
                k2 = [i for i in range(4) if i == 0 or f[i] != f[i - 1]]; k2 = [i for i in k2 if not (i == 3 and f[3] == f[0])]
                if len(k2) >= 3: F.append(tuple(f[i] for i in k2)); uv += [u[i] for i in k2]
        return g.add(V, F, uv, mat, rigid=rigid, hard=hard, W=W)
    def box(g, c, axes, size, mat, bevel=.003, rigid=None, taper=0, hard=True, W=None):
        """bevelled box; axes = (x,y,z) direction rows"""
        X = np.array([nz(np.array(a, float)) for a in axes]); s = np.array(size) / 2; b = min(bevel, s.min() * .95); V, F, uv = [], [], []
        def face(ax, sg):
            i, j = (ax + 1) % 3, (ax + 2) % 3; L = []
            for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p = np.zeros(3); p[ax] = sg * s[ax]; p[i] = a * (s[i] - b); p[j] = e * (s[j] - b); L.append(p)
            return L if sg > 0 else L[::-1]
        key = {}
        def vid(p):
            k = tuple(np.round(p, 6)); 
            if k not in key: key[k] = len(V); V.append(p)
            return key[k]
        import itertools; polys = [face(a, sg) for a in range(3) for sg in (1, -1)]
        for a in range(3):   # edge bevels
            i, j = (a + 1) % 3, (a + 2) % 3
            for si, sj in itertools.product((1, -1), repeat=2):
                q = []; 
                for e, (m1, m2) in ((-1, (0, 1)), (-1, (1, 0)), (1, (1, 0)), (1, (0, 1))): p = np.zeros(3); p[a] = e * (s[a] - b); p[i] = si * (s[i] - (b if m1 else 0)); p[j] = sj * (s[j] - (b if m2 else 0)); q.append(p)
                nn = np.cross(q[1] - q[0], q[2] - q[0]); out = np.zeros(3); out[i] = si; out[j] = sj; polys.append(q if nn @ out > 0 else q[::-1])
        for sg in itertools.product((1, -1), repeat=3):
            sg = np.array(sg); q = [np.where(np.arange(3) == a, s, s - b) * sg for a in range(3)]; nn = np.cross(q[1] - q[0], q[2] - q[0]); polys.append(q if nn @ sg > 0 else q[::-1])
        for q in polys:
            q = [np.array(p) for p in q]; nn = nz(np.cross(q[1] - q[0], q[2] - q[0])); e = nz(q[1] - q[0]); f = np.cross(nn, e); F.append(tuple(vid(p) for p in q)); uv += [((p - q[0]) @ e, (p - q[0]) @ f) for p in q]
        V = np.array(V); 
        if taper: V[:, 0] *= 1 - taper * (V[:, 1] / s[1]); V[:, 2] *= 1 - taper * (V[:, 1] / s[1])
        return g.add(np.array(c) + V @ X, F, uv, mat, rigid=rigid, hard=hard, W=W)
    def slab(g, outline, c, n, up, t, mat, bevel=.0015, rigid=None, hole=None):
        """flat plate cut to an outline (metres, in the plane), bevelled"""
        n = nz(np.array(n, float)); up = nz(np.array(up, float) - n * (np.array(up, float) @ n)); rt = np.cross(up, n); O = np.array(outline, float); m = len(O); cc = O.mean(0); ins = cc + (O - cc) * (1 - bevel / np.linalg.norm(O - cc, axis=1).mean()); L = [(O, -t), (O, -bevel), (ins, 0)]; V = [np.array(c) + rt * x + up * y + n * h for Q, h in L for x, y in Q]; F, uv = [], []; pe = np.r_[0, np.cumsum(np.linalg.norm(np.roll(O, -1, 0) - O, axis=1))]
        for q in range(2):
            for i in range(m): j = (i + 1) % m; F.append((q * m + i, q * m + j, (q + 1) * m + j, (q + 1) * m + i)); uv += [(pe[i], q * t), (pe[i + 1], q * t), (pe[i + 1], q * t + t), (pe[i], q * t + t)]
        F.append(tuple(2 * m + i for i in range(m))); uv += [tuple(p + [0, .5]) for p in ins]; return g.add(V, F, uv, mat, rigid=rigid, hard=True)
    def buckle(g, c, n, along, w, mat, rigid=None):
        """side-release style buckle"""
        n = nz(np.array(n)); al = nz(np.array(along, float) - n * (np.array(along) @ n)); s = np.cross(al, n); c = np.array(c) + n * .004; g.box(c, (s, al, n), (w * 1.25, w * .9, .008), mat, .0025, rigid); g.box(c + al * w * .62, (s, al, n), (w * 1.25, w * .28, .007), mat, .002, rigid); return g.box(c + n * .002, (s, al, n), (w * .5, w * 1.5, .0075), mat, .002, rigid)
    def raw(g, V, F, mat, uv=None, rigid=None, hard=False, W=None, high=None):
        p = g.add(V, F, np.zeros((sum(len(f) for f in F), 2)) if uv is None else uv, mat, rigid=rigid, hard=hard, W=W); p.auto = uv is None
        if high is not None: g.highs.append(high)
        return p
    def loft(g, rings, mat, closed=True, W=None, rigid=None, hard=False, cap=False):
        """surface through point rings (equal counts), outside = ring order x direction"""
        RR = [np.asarray(r, float) for r in rings]; m = len(RR[0]); V = np.concatenate(RR); F, uv = [], []; mid = RR[len(RR) // 2]; a = np.r_[0, np.cumsum(np.linalg.norm(np.roll(mid, -1, 0) - mid, axis=1))]; b = np.r_[0, np.cumsum([np.linalg.norm(q - p, axis=1).mean() for p, q in zip(RR, RR[1:])])]
        for r in range(len(RR) - 1):
            for i in range(m if closed else m - 1): j = (i + 1) % m; F.append((r * m + i, r * m + j, (r + 1) * m + j, (r + 1) * m + i)); uv += [(a[i], b[r]), (a[i + 1], b[r]), (a[i + 1], b[r + 1]), (a[i], b[r + 1])]
        c0 = V.mean(0); vol = sum(np.dot(V[f[0]] - c0, np.cross(V[f[1]] - c0, V[f[2]] - c0)) + np.dot(V[f[0]] - c0, np.cross(V[f[2]] - c0, V[f[3]] - c0)) for f in F)
        if vol < 0: F = [f[::-1] for f in F]; uv = [uv[i * 4 + q] for i in range(len(F)) for q in (3, 2, 1, 0)]
        if cap: n = len(RR) - 1; F.append(tuple(n * m + i for i in range(m))); q = RR[-1] - RR[-1].mean(0); u = nz(q[0]); w = nz(np.cross(np.cross(u, q[m // 4]), u)); uv += [(p @ u, p @ w + 5) for p in q]
        return g.add(V, F, uv, mat, W=W, rigid=rigid, hard=hard)
    def collar(g, mat, h=.055, y=1.505, r=(.078, .082), c=(0, .012), t=.004, flare=.0, front=0.0, m=28, gap=0.0):
        """stand collar around the neck, doubled over; front lowers the front edge, gap opens it at the throat"""
        th = np.linspace(gap, 2 * np.pi - gap, m, endpoint=gap > 0); C = lambda k, y0, d: np.stack([np.sin(th) * (r[0] + d) * k, y0 + 0 * th, c[1] + np.cos(th) * (r[1] + d) * k], 1)
        fr = np.clip(np.cos(th), 0, 1) ** 1.5; lo = np.stack([0 * th, -.03 * fr + .012 * np.clip(-np.cos(th), 0, 1), 0 * th], 1); R_ = [C(1.10, y - .02, .004) + lo, C(1.02, y, .004) + lo]
        for q in (.35, .7, .95): p = C(1 + flare * q, y + h * q, .003); p[:, 1] -= front * q * fr; p += lo * (1 - q * .5); R_.append(p)
        tp = R_[-1]; ce = np.array([0, 0, c[1]]); inn = lambda p, d, dy: p - nz((p - ce) * [1, 0, 1]) * d + [0, dy, 0]; R_ += [inn(tp, t * .5, .003), inn(tp, t, 0), inn(tp, t * 1.3, -h * .8)]
        w = np.zeros(mh.NSKIN); w[JI['neck']] = .45; w[JI['chest']] = .55; W = np.repeat(w[None], len(R_) * m, 0); k = m * 2; W[:k] = g.wt(np.concatenate(R_[:2])) if g.shells else W[:k]
        return g.loft([x[::-1] for x in R_][::1], mat, closed=gap == 0, W=np.concatenate([W[i * m:(i + 1) * m][::-1] for i in range(len(R_))]))
    def hood(g, mat, ease=.02, grow=.03, opening=(.86, 1.02, .60), tris=1500, neck=(.125, .115, 1.485), sim=True, bend=2, back=0.0, peak=0.0, nu=40, nv=22, down=0):
        """raised hood: ring around the face to ring at the neck, draped"""
        hd = np.concatenate([A[np.unique(BF)], hair_pts()]); hd = hd[hd[:, 1] > 1.50]; C0 = np.array([0, 1.665, .045]); from scipy.spatial import ConvexHull; hu = ConvexHull(hd); hv = bvh(hd, np.array([s if np.cross(hd[s[1]] - hd[s[0]], hd[s[2]] - hd[s[0]]) @ (hd[s].mean(0) - C0) > 0 else s[::-1] for s in hu.simplices])); V, W = [], []; ph = np.linspace(-np.pi, np.pi, nu, endpoint=False)
        for v in np.linspace(0, 1, nv):
            for f in ph:
                s, k = np.sin(f), np.cos(f); D0 = nz(np.array([s * opening[0], k * opening[1], opening[2]])); E = np.array([s * neck[0], neck[2] + .02 * k * (k > 0), .0 - k * neck[1]]); M = np.array([s * 1.25, .85 * k if k > 0 else .75 * k, -.95 * k if k > 0 else -.42 * k]) + np.array([0, 0, -.12]); D = nz((1 - v) ** 2 * D0 + 2 * v * (1 - v) * M * 1.1 + v * v * nz(E - C0)); h = ray(hv, C0, D, .5); rr = np.linalg.norm(h[0] - C0) if h else .12; q = C0 + D * (rr + ease * (1 if v > .06 else .6) + back * max(0, -D[2]) * np.sin(np.pi * v)); t = np.clip((v - .62) / .38, 0, 1); t = t * t * (3 - 2 * t); q = q * (1 - t) + E * t; q[1] += peak * max(0, k) * np.exp(-v * 9); V.append(q); hw = np.clip((q[1] - 1.50) / .07, 0, 1) ; w = np.zeros(mh.NSKIN); w[JI['head']] = hw; w[JI['neck']] = (1 - hw) * .5; w[JI['chest']] = (1 - hw) * .5; W.append(w)
        V, W = np.array(V), np.array(W); F, uv = [], []; mid = V.reshape(nv, nu, 3)[nv // 3]; a = np.r_[0, np.cumsum(np.linalg.norm(np.roll(mid, -1, 0) - mid, axis=1))]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V.reshape(nv, nu, 3)[:, nu // 2 - 8], axis=0), axis=1))]
        for r in range(nv - 1):
            for i in range(nu): j = (i + 1) % nu; F.append([r * nu + i, r * nu + j, (r + 1) * nu + j, (r + 1) * nu + i][::-1]); uv.append(np.array([[a[i], -L[r]], [a[i + 1], -L[r]], [a[i + 1], -L[r + 1]], [a[i], -L[r + 1]]])[::-1] + [0, -8])
        pin = np.zeros(len(V)); pin[:nu * 2] = 1; pin[-nu * 2:] = 1; ob, kd, ww = g.bv, getattr(g, 'wkd', None), getattr(g, 'ww', None); hvv = getattr(g, 'hv', None); p = g.shell(None, None, mat, mesh=(V, F, uv, W, pin), level=1, grow=grow, bend=bend, frames=18, tris=tris, sim=sim, hem=.014, over=(hv, .009)); g.hood_bv = g.bv
        if kd is not None: g.bv, g.wkd, g.ww, g.hv = ob, kd, ww, hvv
        g.face_ring = V[:nu]; return p
    # -------------------------------------------------------------------------------------------- finish
    def finish(g, size=1024, slot='body', hides=(), extra=None, ao=20, skip_b=False, out=None, density=None, meta=None, stitch=True, nrm_scale=1.0):
        """pack, bake, paint, skin, export. density: {mat: uv scale}"""
        def drop(p, test, anyv=False):
            keep, uk, c = [], [], 0
            for f in p.F:
                f = tuple(f); n_ = len(f)
                if not (any if anyv else all)(test(p.V[i]) for i in f): keep.append(f); uk.append(p.uv[c:c + n_])
                c += n_
            p.F = keep; p.uv = np.concatenate(uk) if uk else np.zeros((0, 2))
        for p in getattr(g, 'under', []): drop(p, lambda v: v[1] > g.hem_y - .015, True)   # nothing hides under a coat
        if g.name.startswith('hazmat'):
            for p in g.parts:
                if getattr(p, 'shell', False): drop(p, lambda v: v[1] < .115)
        g.parts = [p for p in g.parts if len(p.F)]
        VV, FF, UU, MI, WW, VB, SH, HARD = [], [], [], [], [], [], [], []; names = []; off = 0
        for p in g.parts:
            if p.mat not in names: names.append(p.mat)
            W = p.W
            if W is None:
                if p.rigid is not None:
                    if isinstance(p.rigid, str): w = np.zeros(mh.NSKIN); w[JI[p.rigid]] = 1
                    else: w = np.asarray(p.rigid)
                    W = np.repeat(w[None], len(p.V), 0)
                elif p.hard: w = g.wt(p.V.mean(0)[None])[0]; W = np.repeat(w[None], len(p.V), 0)
                else: W = g.wt(p.V)
            VB.append(p.Vb if p.Vb is not None else (rigid_b(p.V) if (p.hard or p.rigid is not None) else to_b(p.V))); VV.append(p.V); WW.append(W); FF += [tuple(i + off for i in f) for f in p.F]; UU.append(p.uv + np.array([len(UU) * 10.0, 0])); MI += [names.index(p.mat)] * len(p.F); SH += [getattr(p, 'shell', False)] * len(p.F); off += len(p.V)
        V, Vb, W, uv = map(np.concatenate, (VV, VB, WW, UU)); MI = np.array(MI)
        o = bl.mesh('low', V, FF, uv); me = o.data; m0 = bpy.data.materials.new('bake'); m0.use_nodes = True; me.materials.append(m0); at = me.attributes.new('mi', 'INT', 'FACE'); at.data.foreach_set('value', MI.astype(np.int32)); bl.active(o)
        # auto-uv for parts without a layout
        au = np.concatenate([[getattr(p, 'auto', False)] * len(p.F) for p in g.parts]); bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.use_uv_select_sync = False
        if au.any():
            bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); me.polygons.foreach_set('select', au); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=.002, scale_to_bounds=False, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT')
            u = bl.arrays(o)[3]; ls = np.zeros(len(me.loops), bool); st = bl.arrays(o)[2]; cnt = np.array([len(f) for f in FF]); lf = np.repeat(np.arange(len(FF)), cnt); s = au[lf]; T3, Tu = area3(V, FF, au), areau(u, FF, au); u[s] *= np.sqrt(T3 / Tu); u[s] += [-50, 0]; me.uv_layers.active.data.foreach_set('uv', u.ravel()); bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.object.mode_set(mode='OBJECT')
        if density:
            u = bl.arrays(o)[3]; cnt = np.array([len(f) for f in FF]); lf = np.repeat(np.arange(len(FF)), cnt); pi = np.concatenate([[k] * len(p.F) for k, p in enumerate(g.parts)])[lf]
            for k, p in enumerate(g.parts):
                q = density.get(p.mat, 1)
                if q != 1: s = pi == k; c = u[s].mean(0); u[s] = c + (u[s] - c) * q
            me.uv_layers.active.data.foreach_set('uv', u.ravel())
        for q in (me.polygons,): q.foreach_set('select', np.ones(len(q), bool))
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.004, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
        tr = o.modifiers.new('t', 'TRIANGULATE'); bpy.ops.object.modifier_apply(modifier='t'); _, lv, st, uv = bl.arrays(o); T = lv.reshape(-1, 3); MI = np.zeros(len(T), np.int32); me.attributes['mi'].data.foreach_get('value', MI)
        key = np.concatenate([lv[:, None], np.round(uv * 1e5).astype(int)], 1); q, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = lv[first]; U = uv[first]; TT = inv.reshape(-1, 3)
        weld = glb.weld_ids(V); N = sharp_normals(V, T, weld)      # per corner
        key = np.concatenate([lv[:, None], np.round(uv * 1e5).astype(int), np.round(N * 50).astype(int)], 1); q, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = lv[first]; U = uv[first]; TT = inv.reshape(-1, 3); Nc = N[first]; Nbv = sharp_normals(Vb, T, weld)[first]
        me.normals_split_custom_set(bl.g2b(N).tolist())
        ID, BC = tex.raster(U, TT, size); IN = ID >= 0; pos = tex.interp(ID, BC, TT, V[vi]); no = tex.interp(ID, BC, TT, Nc); mi = np.where(IN, MI[ID], -1)
        print('  bake'); [setattr(x, 'hide_render', x is not o) for x in bpy.data.objects]; AO = tex.bake('AO', o, None, size, ao)[..., 0]; [setattr(x, 'hide_render', False) for x in bpy.data.objects]; bn = None
        if g.highs: bn = tex.bake('NORMAL', o, g.highs + [hcopy(o, MI, names, g)], size, 1); bad = np.abs(np.linalg.norm(bn * 2 - 1, axis=-1) - 1) > .25; bn = bn * 2 - 1; bn[bad | ~IN] = (0, 0, 1); bn = nz(bn)
        ppm = size * np.sqrt(areau(uv, T.tolist(), None) / area3(V, T.tolist(), None)); paint = Paint(g, size, ppm, names, mi, pos, no, AO, bn, IN, ID)
        cp, np_, op, ep = paint.run(stitch); G = glb.Glb(); fn = f'{mh.WORK}/{g.name}'
        mat = G.material(g.name, tex.save(cp, fn + '_col.png'), tex.save(np_ * .5 + .5, fn + '_nrm.png'), tex.save(op, fn + '_orm.png'), nrm_scale=nrm_scale, **({'emissive': (1, 1, 1), 'emis_tex': tex.save(ep, fn + '_emi.png')} if ep is not None else {}))
        glass = [i for i, n in enumerate(names) if g.mats[n].get('glass')]; fs = ~np.isin(MI, glass); order = [('', fs, mat)]
        for i in glass: m = g.mats[names[i]]; order.append(('_' + names[i], MI == i, G.material(f'{g.name}_{names[i]}', color=(*[float(x) for x in tex.hx(m['col'])], m['glass']), rough=m.get('rough', .08), metal=0, alpha='BLEND', extras={'visor': True}, double=False)))
        nt = 0
        for sfx, s, mt in order:
            if not s.any(): continue
            t = TT[s]; u, inv = np.unique(t, return_inverse=True); nt += len(t); q = vi[u]; G.mesh(g.name + sfx, V[q], Nc[u], U[u], W[q], inv.reshape(-1, 3), mt, morph=None if skip_b else (Vb[q], Nbv[u]))
        G.save(f'{mh.OUT}/{g.name}.glb'); register(g.name, slot, hides, meta); return o

def area3(V, F, s):
    a = 0
    for k, f in enumerate(F):
        if s is None or s[k]:
            for i in range(1, len(f) - 1): a += np.linalg.norm(np.cross(V[f[i]] - V[f[0]], V[f[i + 1]] - V[f[0]])) / 2
    return a
def areau(u, F, s):
    a = 0; c = 0
    for k, f in enumerate(F):
        if s is None or s[k]:
            q = u[c:c + len(f)]
            for i in range(1, len(f) - 1): x, y = q[i] - q[0], q[i + 1] - q[0]; a += abs(x[0] * y[1] - x[1] * y[0]) / 2
        c += len(f)
    return max(a, 1e-12)
def sharp_normals(V, T, weld, ang=52):
    """corner normals, smooth below `ang` degrees between faces"""
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(fn, axis=1, keepdims=True); u = fn / np.maximum(ar, 1e-14); c = np.cos(np.radians(ang)); lst = {}; w = weld[T]
    for f in range(len(T)):
        for i in w[f]: lst.setdefault(i, []).append(f)
    out = np.zeros((len(T) * 3, 3))
    for i, fs in lst.items():
        fs = np.array(fs); D = u[fs] @ u[fs].T > c; S = D @ fn[fs]
        for k, f in enumerate(fs):
            for q in range(3):
                if w[f][q] == i: out[f * 3 + q] = S[k]
    return nz(out)
def hcopy(o, MI, names, g):
    """everything that is not cloth bakes against itself"""
    h = o.copy(); h.data = o.data.copy(); bpy.context.scene.collection.objects.link(h); sh = np.zeros(len(h.data.polygons), bool); k = 0; cnt = []
    for p in g.parts: n = sum(len(f) - 2 for f in p.F); cnt += [getattr(p, 'shell', False) or getattr(p, 'low_only', False)] * n
    sh[:] = cnt; import bmesh; bm = bmesh.new(); bm.from_mesh(h.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(sh)[0]], context='FACES'); bm.to_mesh(h.data); bm.free(); return h
def plen(p, closed=False): q = np.r_[p, p[:1]] if closed else p; return np.linalg.norm(np.diff(q, axis=0), axis=1).sum()
def smooth_line(p, closed):
    if closed: return p * .5 + (np.roll(p, 1, 0) + np.roll(p, -1, 0)) * .25
    q = p.copy(); q[1:-1] = p[1:-1] * .5 + (p[2:] + p[:-2]) * .25; return q
def resample(p, n, closed=False, smooth=True):
    q = np.r_[p, p[:1]] if closed else p; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; t = np.linspace(0, s[-1], n + 1)[:-1] if closed else np.linspace(0, s[-1], n)
    from scipy.interpolate import CubicSpline
    if len(q) > 2 and smooth and (np.diff(s) > 1e-9).all(): return CubicSpline(s, q, bc_type='periodic' if closed else 'natural')(t)
    return np.stack([np.interp(t, s, q[:, i]) for i in range(3)], 1)

def hair_pts():
    import human; o = []
    for k in 'ab': n = human.HAIR[k][0]; v = human.mhclo(f'{mh.X}hair/{n}', n + '.obj', n + '.mhclo', R[k])[0]; o.append(v[(v[:, 1] > 1.62)])
    return np.concatenate(o[:1])
# ------------------------------------------------------------------------------------------------ paint
class Paint:
    """material recipe keys: col, scan, m (metres per tile), rough, metal, bump, vary, wear (edge colour), wearing 0..1, dirt 0..1, dust, stitch colour, glow"""
    def __init__(s, g, size, ppm, names, mi, pos, no, AO, bn, IN, ID): s.g, s.S, s.ppm, s.names, s.mi, s.pos, s.no, s.AO, s.bn, s.IN, s.ID = g, size, ppm, names, mi, pos, no, AO, bn, IN, ID
    def run(s, stitch):
        S, IN = s.S, s.IN; col = np.zeros((S, S, 3), np.float32); rough = np.full((S, S), .8, np.float32); metal = np.zeros((S, S), np.float32); N = s.bn.copy() if s.bn is not None else np.dstack([np.zeros((S, S, 2)), np.ones((S, S))]); H = np.zeros((S, S), np.float32); emi = None
        AO_ = np.clip(s.AO, 0, 1).copy(); bad = cv2.dilate((IN & (N[..., 2] < .40)).astype(np.uint8), np.ones((5, 5))) > 0; N[bad] = (0, 0, 1)   # rays that hit the other leg or an inner layer
        px, py = np.abs(s.pos[..., 0]), s.pos[..., 1]; leg = np.clip((.10 - px) / .05, 0, 1) * np.clip((py - .15) / .1, 0, 1) * np.clip((.90 - py) / .06, 0, 1); AO_ = np.maximum(AO_, .62 * leg); AO_[bad] = np.maximum(AO_[bad], .6)
        ao = tex.dilate(AO_, IN, 6); n1, n2, n3 = tex.noise(S, 5, 3), tex.noise(S, 24, 7), tex.noise(S, 110, 13, 3); y = s.pos[..., 1]; up = s.no[..., 1]
        cur = cv2.GaussianBlur(ao, (0, 0), 1.5) - cv2.GaussianBlur(ao, (0, 0), 9); bN = np.dstack([cv2.GaussianBlur(N[..., i].astype(np.float32), (0, 0), 1.2) for i in (0, 1)]); conv = -(cv2.Sobel(bN[..., 0], cv2.CV_32F, 1, 0) - cv2.Sobel(bN[..., 1], cv2.CV_32F, 0, 1)); conv = cv2.GaussianBlur(conv, (0, 0), 1.5)
        cv = np.clip(-conv * 1.2, -1, 1)      # + on ridges
        for i, n in enumerate(s.names):
            m = s.g.mats[n]; M = s.mi == i
            if not M.any() or m.get('glass'): continue
            M2 = cv2.dilate(M.astype(np.uint8), np.ones((9, 9))) > 0; M2 &= M | ~IN; base = tex.hx(m['col']); c = np.ones((S, S, 3), np.float32) * base; r = np.full((S, S), m.get('rough', .8), np.float32); h = np.zeros((S, S), np.float32); mt = np.full((S, S), m.get('metal', 0), np.float32)
            if m.get('scan'):
                a, d, q = (tex.tile(m['scan'], S, s.ppm, m.get('m', .3), ch) for ch in range(3)); l = a.mean(-1); l = l / l.mean(); c = c * (1 + (l - 1) * m.get('vary', .8))[..., None]; h += (d - d.mean()) * m.get('bump', 1.0) * 6; h += (tex.noise(S, 34, 77, 3) - .5) * m.get('folds', 0) * 30; r = np.clip(r + (q - q.mean()) * .5, .05, 1)
            c *= (1 + (n1 - .5) * m.get('mottle', .22) + (n2 - .5) * m.get('mottle', .22) * .6)[..., None]
            if m.get('fn'): c, r, h, mt = m['fn'](s, c, r, h, mt, M)
            w = m.get('wearing', .4); ridge = np.clip(cv * .55 - .10 + (n3 - .5) * .22, 0, .8) * w
            if m.get('wear') is not None: k = ridge[..., None]; c = c * (1 - k) + tex.hx(m['wear']) * k; r = r * (1 - ridge) + m.get('wear_rough', .55) * ridge; mt = mt * (1 - ridge) + m.get('wear_metal', m.get('metal', 0)) * ridge
            else: c = c * (1 + ridge * .35)[..., None]
            d = m.get('dirt', .5); g = np.clip((1 - ao) * 1.1 + np.clip(-cv, 0, 1) * .16 + (n2 - .5) * .55 + (n1 - .5) * .4, 0, 1) * d; low = np.clip((.55 - y) / .55, 0, 1) ** 1.6 * np.clip(.35 + (n1 + n2 - .9) * 1.4, 0, 1) * d * 1.3 * m.get('low', 1); knee = 0
            if m.get('knees', 1) and s.g.shells:
                kn = np.exp(-((y - .5) / .10) ** 2) * np.clip(s.no[..., 2], 0, 1) * (np.abs(s.pos[..., 0]) < .3); knee = kn * np.clip(.4 + (n2 - .4) * 2, 0, 1) * d * .9
            g = np.clip(g + low + knee, 0, .85)[..., None]; dc = tex.hx(m.get('dirtcol', 0x2b2318)); c = c * (1 - g) + (c * .35 + dc * .65) * g; r = r * (1 - g[..., 0]) + .92 * g[..., 0]
            st = np.clip((n3 - .74) * 5, 0, 1) * np.clip((n1 - .45) * 3, 0, 1) * d; c *= (1 - .55 * st)[..., None]
            du = m.get('dust', .2) * np.clip(up, 0, 1) * np.clip(n2 * 1.4 - .3, 0, 1); c = c * (1 - du[..., None]) + tex.hx(0x8f8672) * du[..., None]; r = r + (.95 - r) * du
            if stitch and m.get('stitch') is not None and m['stitch'] is not False:
                E = M & (s.dist(M) < 40); d2 = s.dist(M); p = m.get('inset', .007) * s.ppm; x = np.indices((S, S)); dash = ((x[0] + x[1]) % 7) < 4.6
                for q in ((p, p + max(2.2, .006 * s.ppm)) if m.get('double', True) else (p,)): ln = np.exp(-((d2 - q) / .6) ** 2); c = c * (1 - (ln * dash * .38)[..., None]) + tex.hx(m['stitch']) * (ln * dash * .38)[..., None]; h += ln * (np.where(dash, .3, -.6)); 
                h -= np.exp(-(d2 / 1.6) ** 2) * 1.5; h += np.exp(-((d2 - p * .5) / (p * .6)) ** 2) * 1.0; c *= (1 - .3 * np.exp(-(d2 / 2.0) ** 2))[..., None]
            if m.get('glow') is not None: emi = np.zeros((S, S, 3), np.float32) if emi is None else emi; emi[M2] = tex.hx(m['glow'])
            nn = tex.height_normal(h, m.get('hs', .55)); q = M2; col[q] = c[q]; rough[q] = r[q]; metal[q] = mt[q]; N[q] = tex.blend_n(N, nn)[q]
        col = np.clip(col * (1 - .35 * np.clip(1 - ao, 0, 1) ** 1.3)[..., None], 0, 1); k = cv2.dilate(IN.astype(np.uint8), np.ones((7, 7))) > 0; col = tex.dilate(col, k, 6); N = nz(tex.dilate(N, k, 6)); orm = np.stack([np.clip(ao ** .9, 0, 1), np.clip(rough, .05, 1), np.clip(metal, 0, 1)], -1); return col, N, tex.dilate(orm, k, 6), emi
    def dist(s, M):
        """pixels to the nearest border of the chart, inside material M"""
        if not hasattr(s, '_d'): s._d = {}
        k = id(M)
        if k not in s._d: s._d = {k: cv2.distanceTransform(M.astype(np.uint8), cv2.DIST_L2, 5)}
        return s._d[k]

def register(name, slot, hides, meta=None):
    import fcntl; p = mh.OUT + '/characters.json'; lk = open(mh.WORK + '/lock', 'w'); fcntl.flock(lk, fcntl.LOCK_EX); d = json.load(open(p)) if os.path.exists(p) else {}
    d.setdefault('wear', {})[name] = {'file': f'characters/{name}.glb', 'slot': slot, 'hides': list(hides), **(meta or {})}; open(p + '.tmp', 'w').write(json.dumps(d, indent=1)); os.replace(p + '.tmp', p)
