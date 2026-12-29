"""Shared creature building blocks: painting, teeth, hair cards, humanoid clips, and the bake -> glb -> manifest step."""
import numpy as np, json, os, sys, fcntl
from scipy.spatial import cKDTree
from .paths import OUT, WORK
from .mesh import *
from .mesh import _fbm
from .body import Body, macro, rot, HUMAN
from .bl import *
from .rig import *
from .rig import R as Rm
from .glb import GLB
def sk_of(b): return Skel(b.names, b.par, b.j)
def one(m, names, j): w = np.zeros((len(m.v), len(names))); w[:, names.index(j)] = 1; m.a['w'] = w; return m
def bindw(m, src, k=6): m.a['w'] = transfer(src.v, src.a['w'], m.v, k); return m
def segw(m, sk, bones, fall=0.05):
    """weights from distance to bone segments. bones: [(joint, a, b)]"""
    D = []
    for n, a, b in bones: a, b = np.asarray(a, float), np.asarray(b, float); d = b-a; t = np.clip((m.v-a) @ d/max(d @ d, 1e-9), 0, 1); D.append(np.linalg.norm(m.v-a-t[:, None]*d, axis=1))
    D = np.stack(D, 1); w = np.exp(-(D-D.min(1, keepdims=True))/fall); w[w < .02] = 0; w /= w.sum(1, keepdims=True); W = np.zeros((len(m.v), sk.n))
    for i, (n, _, _) in enumerate(bones): W[:, sk.ix(n)] += w[:, i]
    m.a['w'] = W; return m
def rests(*ms):
    for m in ms: m.a['rest'] = m.v.copy()
def follow(hi, lo, it=2):
    """move the game mesh onto the sculpted form"""
    s = M(hi.v.copy(), hi.f).smooth(it); _, i = cKDTree(hi.v).query(lo.v); lo.v = s.v[i]*.6+lo.v*.4; return lo
def fine(m, n=2, lim=420000):
    """subdivide up to n times while the result stays affordable"""
    while n and ntris(m)*3 < lim: m = midpoint(m); n -= 1
    return m.copy()
def midpoint(m):
    """1-to-4 triangle split with a light smooth; far cheaper than Catmull-Clark on marching-cubes output"""
    t = m.tris(); nv = len(m.v); e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, i = np.unique(e[:, 0]*nv+e[:, 1], return_inverse=True); a, b = u//nv, u % nv; i = i.reshape(3, -1)+nv; f = np.concatenate([np.stack([t[:, 0], i[0], i[2]], 1), np.stack([i[0], t[:, 1], i[1]], 1), np.stack([i[2], i[1], t[:, 2]], 1), i.T]); h = lambda x: np.concatenate([x, (x[a]+x[b])/2]); return M(h(m.v), f, None, {k: h(x) for k, x in m.a.items()}).smooth(2)
def paint(m, base, var=(), rough=0.6, rvar=0.08, seed=0, mottle=0.18):
    """base colour plus patches [(colour, freq, lo, hi, strength)] from noise, stored linear in Col / Rgh"""
    v = m.a.get('rest', m.v); c = np.tile(lin(base), (len(v), 1)); n = fbm(v, 9, 5, seed); c *= (1+mottle*2*n)[:, None]
    for i, (col, fr, lo, hi, k) in enumerate(var): w = sstep(lo, hi, fbm(v, fr, 5, seed+11*i+3))*k; c = c*(1-w)[:, None]+lin(col)*w[:, None]
    m.a['Col'] = np.clip(c, 0, 1); m.a['Rgh'] = np.clip(rough+rvar*2*fbm(v, 14, 4, seed+77), .05, 1); return m
def tint(m, w, col, rough=None):
    w = np.clip(w, 0, 1); m.a['Col'] = m.a['Col']*(1-w)[:, None]+lin(col)*w[:, None]
    if rough is not None: m.a['Rgh'] = m.a['Rgh']*(1-w)+rough*w
    return m
def near(m, c, r, r2=None): d = np.linalg.norm(m.v-np.asarray(c, float), axis=1); return 1-sstep(r2 if r2 is not None else 0, r, d)
def anatomy(m, b, k=1.0, veins=0.0):
    """ribs, spine, clavicles, scapulae and limb tendons stroked onto a human-derived mesh in ANY bind pose; uses b.R and joints"""
    J = lambda n: b.j[b.ix(n)]; Rg = lambda n: b.R[n]; ch = J('chest'); X = Rg('chest'); nk = J('neck'); H = np.linalg.norm(nk-ch)
    # snap helper: project a point to the closest surface vertex along the chest frame
    T = cKDTree(m.v)
    def snap(pts): d, i = T.query(np.asarray(pts, float)); return m.v[i]
    for sg in (-1, 1):
        for i in range(7):
            y = 0.02+H*0.80-i*H*0.155; w = 0.13+0.012*min(i, 3)-0.004*max(0, i-4); pts = []
            for a in np.linspace(0.25, 2.8, 9): pts.append(ch+X @ np.array([sg*w*np.sin(a)*1.05, y-0.045*(1-np.cos(a*.9))-0.0*a+0.05*(a/2.8), w*.95*np.cos(a)]))
            m.stroke(snap(pts), .015, .0065*k, taper=.12)
        m.stroke(snap([J('neck')+X @ np.array([sg*.02, -.02, .06]), J(f'upperarm_{"l" if sg > 0 else "r"}')+X @ np.array([-sg*.02, .05, .02])]), .014, .007*k, taper=.1)
    sp = [J('hips')+(J('spine')-J('hips'))*0, J('spine'), J('chest'), J('neck'), J('head')]; back = [p+b.R[n] @ np.array([0, 0, -.12]) for p, n in zip(sp, ('hips', 'spine', 'chest', 'neck', 'neck'))]; C = curve(back, n=20)
    for p in snap(C): m.stroke([p], .017, .008*k)
    for s in 'lr':
        for a, c, off in (('forearm', 'hand', .03), ('shin', 'foot', .03)):
            A, B = J(f'{a}_{s}'), J(f'{c}_{s}'); F = b.R[f'{a}_{s}']
            for sx in (-1, 1): m.stroke(snap([A*.6+B*.4+F @ np.array([sx*off, 0, off]), B+F @ np.array([sx*.012, 0, .025])]), .008, .004*k, taper=.2)
    return m
def smile(c, w, h, d): return None
def tooth(r, l, blunt=.55, seg=8):
    m = tube([[0, 0, 0], [0, -l*.45, 0], [0, -l*.85, 0], [0, -l, 0]], [r*.8, r, r*blunt*1.1, r*blunt*.5], seg=seg, n=6, squash=.62); return m
def place(m, p, dirn, out):
    """tooth placed at p, pointing along dirn, its flat facing out"""
    y = -norm(np.asarray(dirn, float)); z = np.asarray(out, float); z = norm(z-y*(z @ y)); x = np.cross(y, z); return m.xf(np.stack([x, y, z], 1), p)
_strand = None
def strands(res=512, seed=4, colr='#3a2f27', gap=.45):
    """hair card atlas (linear rgba, bottom-left origin, roots at v=1): 4 columns of thinning strands"""
    import cv2
    rs = np.random.RandomState(seed); a = np.zeros((res, res), np.uint8); sh = np.zeros((res, res), np.float32); W = res//4
    for c in range(4):
        n = [70, 48, 30, 16][c]
        for i in range(n):
            x = W*c+W*(.14+.72*rs.rand()); L = res*(rs.uniform(.55, .99)); y = np.linspace(0, L, 24); wob = rs.normal(0, W*.05)*np.sin(y/res*rs.uniform(2, 7)+rs.rand()*6)*(y/res)+(rs.normal(0, W*.10))*(y/res)**2; X = np.clip(x+wob, W*c+3, W*c+W-3); P = np.stack([X, y], 1); g = rs.uniform(.45, 1.25)
            for k in range(23): th = 3 if k < 12 else (2 if k < 20 else 1); q = tuple(P[k].astype(int)); r = tuple(P[k+1].astype(int)); cv2.line(a, q, r, 255, th, cv2.LINE_AA); cv2.line(sh, q, r, g, th)
    c = lin(colr)[None, None]*np.where(sh > 0, sh, .7)[..., None]; o = np.concatenate([c, a[..., None]/255.], -1); return o[::-1]
def cards(roots, normals, flow, length, width, seg=3, rs=None, lift=.25, droop=.6, spread=.35):
    """hair cards. flow: (n,3) combing direction; returns mesh with card UVs"""
    rs = rs or np.random.RandomState(1); V, F, U = [], [], []; n = len(roots); length = np.broadcast_to(length, n); width = np.broadcast_to(width, n)
    for i in range(n):
        d = norm(flow[i]+normals[i]*lift+rs.normal(0, spread, 3)); sd = np.cross(normals[i], d); sd = sd/max(np.linalg.norm(sd), 1e-6); p = roots[i]-normals[i]*.004; L = length[i]*rs.uniform(.7, 1.15); c = rs.randint(0, 4); b = len(V)
        for k in range(seg+1):
            t = k/seg; V += [p-sd*width[i]*(.5-.12*t), p+sd*width[i]*(.5-.12*t)]; d = norm(d+np.array([0, -droop/seg, 0])-normals[i]*lift*.5/seg); p = p+d*L/seg
        for k in range(seg): F.append([b+2*k, b+2*k+2, b+2*k+3, b+2*k+1]); u0, u1 = c/4, (c+1)/4; U.append([[u0, 1-k/seg], [u0, 1-(k+1)/seg], [u1, 1-(k+1)/seg], [u1, 1-k/seg]])
    return M(V, F, U)
def scatter(m, w, n, seed=0):
    """n random surface samples with per-vertex density w -> points, normals"""
    rs = np.random.RandomState(seed); t = m.tris(); A = np.linalg.norm(np.cross(m.v[t[:, 1]]-m.v[t[:, 0]], m.v[t[:, 2]]-m.v[t[:, 0]]), axis=1)*w[t].mean(1); i = rs.choice(len(t), n, p=A/A.sum()); r = rs.rand(n, 2); f = r.sum(1) > 1; r[f] = 1-r[f]; N = m.n(); g = lambda X: X[t[i, 0]]*(1-r.sum(1))[:, None]+X[t[i, 1]]*r[:, :1]+X[t[i, 2]]*r[:, 1:]; return g(m.v), norm(g(N))

# ---------- humanoid clips
def feet(sk): return {f'{a}_{s}': [(0, -sk.pos[sk.ix(f'{a}_{s}')][1], 0)] for a in ('foot', 'toe') for s in 'lr'}
def mc(sk, name, a=0, b=None, **k): return retarget(sk, name, a, b, **k)
def biped(sk, idle=('77_02', 0, 6), walk=('91_27',), run=('09_01',), pose=None, walk_sec=None, run_sec=None, holds=(), vmin=.3, attack='swipe', gains=None, lag=.05, pron=60, level=.85):
    """the six standard clips. pose: {joint: (x,y,z) degrees} posture applied everywhere"""
    FE = feet(sk); P = {}; pose = pose or {}
    def finish_(c, flight=False):
        for s, g in (('l', -1), ('r', 1)): c.add(f'forearm_{s}', 0, g*pron*.5, 0); c.add(f'hand_{s}', 0, g*pron*.5, 0)
        f = c.fk()[0][:, sk.ix('head'), :, 2].mean(0); up = -np.degrees(np.arctan2(-f[1], np.hypot(f[0], f[2])))*level; c.add('neck', up*.45); c.add('head', up*.55)  # mocap subjects watch the floor; these watch you
        for j, o in pose.items():
            if j in sk.names: c.add(j, *o)
        for j, g in (gains or {}).items(): c.gain(j, g)
        return c.ground(FE, flight=flight)
    i = loopify(mc(sk, *idle), 3, 5, 14, vmin=-1, still=0); i.p[:, [0, 2]] -= i.p[:, [0, 2]].mean(0); br = np.sin(2*np.pi*i.u*max(1, round(i.T/i.fps/2.4))); i.add('chest', -2.2*br); i.add('neck', 1.5*br); P['idle'] = finish_(i)
    w = loopify(mc(sk, *walk), .95, 2.6, 6, vmin=vmin, still=.035)
    if walk_sec: w = w.retime(walk_sec)
    if holds: w = w.warp(holds)
    w.delay('head', lag); w.delay('neck', lag*.6); P['move'] = finish_(w); w.stride(FE)
    sprint = run[0][:2] in ('09', '35'); r = loopify(mc(sk, *run), *((.5, 1.1, 4) if sprint else (.9, 1.9, 6)), vmin=1.0 if sprint else vmin, still=.02 if sprint else .035, sway=.4)
    if not sprint and not run_sec: r = r.retime(r.T/r.fps*.68)
    if run_sec: r = r.retime(run_sec)
    r.delay('head', lag*.7); P['hunt'] = finish_(r, True); r.stride(FE)
    b = P['idle']; a = Clip(sk, 1, False); a.l = np.repeat(b.l[:1], 30, 0); a.p = np.repeat(b.p[:1], 30, 0)
    if attack == 'swipe':
        a.key('spine', [(0, (0, 0, 0)), (.3, (-14, -26, 0)), (.46, (30, 30, 0)), (.62, (26, 24, 0)), (1, (0, 0, 0))]); a.key('chest', [(0, (0, 0, 0)), (.3, (-10, -18, 0)), (.46, (16, 20, 0)), (1, (0, 0, 0))]); a.key('head', [(0, (0, 0, 0)), (.3, (12, 24, 0)), (.46, (-26, -24, 0)), (.65, (-20, -20, 0)), (1, (0, 0, 0))])
        a.key('upperarm_r', [(0, (0, 0, 0)), (.3, (-70, 0, -50)), (.46, (-75, 40, 10)), (.62, (-40, 50, 20)), (1, (0, 0, 0))]); a.key('forearm_r', [(0, (0, 0, 0)), (.3, (-70, 0, 0)), (.46, (-10, 0, 0)), (1, (0, 0, 0))]); a.key('upperarm_l', [(0, (0, 0, 0)), (.34, (-30, 0, 30)), (.55, (-80, -20, 0)), (.75, (-50, -30, 0)), (1, (0, 0, 0))]); a.key('forearm_l', [(0, (0, 0, 0)), (.34, (-60, 0, 0)), (.55, (-15, 0, 0)), (1, (0, 0, 0))])
    else: # both arms take hold and pull in
        a.key('spine', [(0, (0, 0, 0)), (.28, (-16, 0, 0)), (.45, (34, 0, 0)), (.7, (18, 0, 6)), (1, (0, 0, 0))]); a.key('head', [(0, (0, 0, 0)), (.28, (14, 0, 12)), (.45, (-36, 0, -6)), (.7, (-20, 0, -14)), (1, (0, 0, 0))])
        for s, g in (('l', 1), ('r', -1)): a.key(f'upperarm_{s}', [(0, (0, 0, 0)), (.28, (-45, 0, g*45)), (.45, (-105, 0, g*8)), (.7, (-70, -g*18, 0)), (1, (0, 0, 0))]); a.key(f'forearm_{s}', [(0, (0, 0, 0)), (.28, (-60, 0, 0)), (.45, (0, 0, 0)), (.7, (-75, 0, 0)), (1, (0, 0, 0))])
    if 'jaw' in sk.names: a.key('jaw', [(0, (0, 0, 0)), (.3, (8, 0, 0)), (.44, (26, 0, 0)), (.7, (20, 0, 0)), (1, (0, 0, 0))])
    st = ease(a.sec, [(0, (0, 0)), (.3, (-.08, .03)), (.46, (.24, -.12)), (.65, (.2, -.1)), (1, (0, 0))]); G0, P0 = a.fk(); a.p[:, 2] += st[:, 0]; a.p[:, 1] += st[:, 1]
    leadl = ease(a.sec, [(0, (0, 0, 0)), (.32, (0, .10, .05)), (.46, (0, 0, .42)), (.7, (0, 0, .42)), (.85, (0, .07, .2)), (1, (0, 0, 0))])
    for s in 'lr': plant(a, s, P0[:, sk.ix(f'foot_{s}')]+(leadl if s == 'l' else 0), G0)
    a.meta['hit'] = .46; P['attack'] = a
    s_ = Clip(sk, 1, True); n = 48; s_.l = np.repeat(b.l[:1], n, 0); s_.p = np.repeat(b.p[:1], n, 0); u = s_.u*2*np.pi; G0, P0 = s_.fk(); s_.add('spine', 20+6*np.sin(u), 10*np.sin(u+1), 9*np.cos(u)); s_.add('chest', 14, 6*np.sin(u+.6), 0); s_.add('neck', 14+6*np.sin(2*u), 0, 0); s_.add('head', 12, 14*np.sin(u+2), 12*np.cos(u*1)); s_.add('upperarm_r', -62+5*np.sin(u), 34, 0); s_.add('forearm_r', -98, 0, 0); s_.add('upperarm_l', -12+6*np.cos(u), 0, 8); s_.p[:, 1] -= .07+.015*np.sin(u); s_.p[:, 0] += .035*np.sin(u); s_.p[:, 2] -= .05
    for s in 'lr': plant(s_, s, P0[:, sk.ix(f'foot_{s}')], G0)
    s_.tremor('head', 2.5, 8, 1); s_.tremor('chest', 1.0, 9, 2); P['stunned'] = s_
    d = Clip(sk, 1, False); n = 54; d.l = np.repeat(b.l[:1], n, 0); d.p = np.repeat(b.p[:1], n, 0); hip = sk.pos[sk.ix('hips')][1]; t = d.sec
    # knees go, sit back onto the heels, then topple sideways
    e = lambda k: ease(t, k)[:, 0]
    dr = e([(0, 0), (.18, .06), (.62, hip*.60), (.85, hip*.62), (1.25, hip-.13), (1.8, hip-.13)]); d.p[:, 1] -= dr; d.p[:, 2] += e([(0, 0), (.62, -.10), (1.25, .05), (1.8, .05)]); d.p[:, 0] += e([(0, 0), (.8, .02), (1.25, .28), (1.8, .28)]); tip = e([(0, 0), (.75, 4), (1.22, 84), (1.34, 79), (1.46, 82), (1.8, 82)]); d.add('hips', e([(0, 0), (.6, 14), (1.2, 4), (1.8, 4)]), 0, -tip)
    for s, g in (('l', 1), ('r', -1)): d.key(f'thigh_{s}', [(0, (0, 0, 0)), (.62, (-68, 0, g*6)), (1.25, (-50-g*14, 0, g*4)), (1.8, (-50-g*14, 0, g*4))]); d.key(f'shin_{s}', [(0, (0, 0, 0)), (.62, (112, 0, 0)), (1.25, (70+g*16, 0, 0)), (1.8, (70+g*16, 0, 0))]); d.key(f'foot_{s}', [(0, (0, 0, 0)), (.62, (30, 0, 0)), (1.8, (35, 0, 0))]); d.key(f'upperarm_{s}', [(0, (0, 0, 0)), (.3, (12, 0, g*22)), (.8, (-8, 0, g*4)), (1.25, (-48, 0, g*10-(20 if s == 'l' else 0))), (1.8, (-44, 0, 0))]); d.key(f'forearm_{s}', [(0, (0, 0, 0)), (.5, (-22, 0, 0)), (1.3, (-50, 0, 0)), (1.8, (-44, 0, 0))])
    d.key('spine', [(0, (0, 0, 0)), (.2, (-8, 0, 0)), (.7, (22, 0, 0)), (1.3, (16, 0, -8)), (1.8, (18, 0, -8))]); d.key('neck', [(0, (0, 0, 0)), (.2, (-10, 0, 0)), (.75, (26, 0, 0)), (1.24, (12, 0, 14)), (1.36, (14, 0, -14)), (1.8, (14, 0, -12))]); P['die'] = d; return P
def plant(c, s, target, G0, pole=(0, 0, 1)):
    """IK a leg to a world target, keeping the foot's original orientation"""
    ik2(c, f'thigh_{s}', f'shin_{s}', f'foot_{s}', target, np.asarray(pole, float)); c.setg(f'foot_{s}', G0[:, c.sk.ix(f'foot_{s}')]); return c

# ---------- output
def manifest(entity, **k):
    p = f'{OUT}/creatures.json'
    with open(f'{WORK}/tmp/lock', 'w') as lk:
        fcntl.flock(lk, fcntl.LOCK_EX); d = json.load(open(p)) if os.path.exists(p) else {}
        d[entity] = k; tmp = p+'.tmp'; open(tmp, 'w').write(json.dumps(dict(sorted(d.items())), indent=1)); os.replace(tmp, p)
def rnd(x, n=3): return [round(float(v), n) for v in np.ravel(x)]
def clipinfo(clips): return {n: dict({'loop': bool(c.loop), 'sec': round((c.T-(0 if c.loop else 1))/c.fps, 2)}, **({'speed': round(c.speed, 2)} if c.speed else {}), **({'hit': c.meta['hit']} if 'hit' in c.meta else {})) for n, c in clips.items()}
def finish(name, low, high, mats, sk, clips, entities, res=1024, hair=None, hair_tex=None, double=False, emit=False, estrength=1.0, q=(84, 86, 78), density=None, smart=None, cage=.012, ray=.035, uv=True, extra=None, hair_cut=.35, hair_rough=.75, alpha=None, blend=False, **info):
    """unwrap, bake, write, register. entities: {id: extra manifest fields}"""
    if uv: low = unwrap(low, smart, density=density)
    tz = f'{WORK}/tmp/{name}_tex.npz'
    if os.environ.get('REUSE') and os.path.exists(tz): T = {k: v.astype(np.float32) for k, v in np.load(tz).items()}  # animation-only rebuild
    else: T = bake(low, high, mats, res, cage, ray, emit=emit, name=name)
    np.savez_compressed(f'{WORK}/tmp/{name}_tex.npz', **{k: v.astype(np.float16) for k, v in T.items()})
    g = GLB(name); col = T['col']
    if alpha is not None: col = np.concatenate([col, alpha(low, res, T)[..., None]], -1)
    m = g.material(name, col, T['nrm']*.5+.5 if T['nrm'].min() < -.2 else T['nrm'], T['orm'], T.get('emit'), efac=(1, 1, 1), estrength=estrength if emit else None, double=double, cutoff=.4 if alpha is not None and not blend else None, blend=blend, q=q); g.skeleton(sk, clips); g.mesh(name, low, low.a['w'], m)
    if hair is not None: hm = g.material('hair', hair_tex, rough=hair_rough, metal=0., cutoff=hair_cut, double=True); g.mesh('hair', hair, hair.a['w'], hm)
    if extra: extra(g, T)
    g.save()
    for e, x in entities.items(): manifest(e, file=f'{name}.glb', forward='+z', clips=clipinfo(clips), **{**info, **x})
    return T
def strip(v, clips, size=2.2, **k):
    """default contact sheet views"""
    o = [dict(yaw=25, size=size, human=k.get('human', 1.0), clip='idle'), dict(yaw=115, size=size, clip='idle'), dict(yaw=200, size=size, clip='idle')]
    return o
def arch(b, group, n, inset=0.0):
    """n points along the dental arch taken from a base-mesh teeth helper, with outward directions (left to right)"""
    t = b.part(group); v = t.v; c = v.mean(0); X = b.R['jaw' if 'lower' in group else 'head']; q = (v-c) @ X; c2 = np.array([0, 0, q[:, 2].min()]); a = np.arctan2(q[:, 0], q[:, 2]-c2[2]); r = np.hypot(q[:, 0], q[:, 2]-c2[2]); bins = np.linspace(a.min(), a.max(), 25); R_ = [np.percentile(r[np.abs(a-x) < .16], 85) if (np.abs(a-x) < .16).any() else np.nan for x in bins]; R_ = np.array(R_); ok = np.isfinite(R_); x = np.linspace(bins[ok][0], bins[ok][-1], n); rr = np.interp(x, bins[ok], R_[ok])-inset; o = np.stack([np.sin(x), 0*x, np.cos(x)], 1); return (o*rr[:, None]+c2) @ X.T+c, o @ X.T, X[:, 1]
def aim(b, bone, to, dirn, up=None, bup=None):
    """global rotation taking the bone's bind direction (to joint `to`) to dirn; bup/up: secondary axis before/after"""
    d = b.j[b.ix(to)]-b.j[b.ix(bone)]
    if up is None: return between(d, dirn)
    return frame(np.asarray(dirn, float), np.asarray(up, float)) @ frame(d, np.asarray(bup, float)).T
def swing(ph, duty, L, lift, back=.5):
    """in-place foot path: phase -> (z, y, stance?). stance moves back at constant speed, swing is a smooth arc"""
    ph = ph % 1; st = ph < duty; z = np.where(st, L*(1-back)-L*ph/duty, 0); u = np.clip((ph-duty)/(1-duty), 0, 1); s = u-np.sin(2*np.pi*u)/(2*np.pi); z = np.where(st, z, -L*back+L*s); return z, np.where(st, 0, lift*np.sin(np.pi*u**.8)**1.5), st
