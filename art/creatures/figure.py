"""Figures: one human body, taken a long way from human. `fig(name, height, build, ...)` does the anatomy, motion and output; `build(x)` says what is wrong with this one.
x.P(x, y, z) is a point in head space on a 1.78 m scale (eyes at y .066, mouth 0, face at z .125); x.J(n) a joint; x.add(...) hangs anything on it."""
from humanoids import *
SKIN = dict(scan='leather_white', scale=3.2, detail=.6, bump=.0026, spots=.25)
def bits(m, n=120):
    from scipy.sparse.csgraph import connected_components
    _, l = connected_components(m.lap(), False); c = np.bincount(l); return m.keepv(c[l] > n)
class Fig:
    def __init__(s, name, h, mac=('male', 'young', 'averagemuscle', 'averageweight'), race='caucasian', k=1., ln=None, th=None, arm=16, elbow=8, rots=None, head=1.):
        s.name = name; s.h = h; b = s.b = Body(macro(*mac, k=k, race=race), h); ln = dict(ln or {}); th = dict(th or {})
        for d in (ln, th):
            for n in [n for n in d if n in ('upperarm', 'forearm', 'hand', 'thumb1', 'thumb2', 'index1', 'index2', 'fingers1', 'fingers2', 'thigh', 'shin', 'foot', 'toe', 'shoulder')]:
                for q in 'lr': d.setdefault(f'{n}_{q}', d[n])
                d.pop(n)
        if head != 1: ln['head'] = th['head'] = ln['jaw'] = th['jaw'] = head
        arms_down(b, arm, elbow=elbow, len_=ln, thick=th, extra=rots); s.sk = sk_of(b); s.body = b.part(); s.o, s.X, *_ = hd(b); s.k = h/1.78*head; s.u = h/1.78; s.parts = []; s.emit = False; s.hi = None
    def P(s, x, y, z): return s.o+s.X @ (np.array([x, y, z], float)*s.k)
    def J(s, n): return s.b.j[s.b.ix(n)].copy()
    def faceless(s, r=.1): faceless(s.b, s.body, r); return s
    def skin(s, col, var=(), rough=.5, n=2, tris=6500, bones=0., veins=0., grain=0.):
        hi = s.hi = subdiv(s.body, n); bones and anatomy(hi, s.b, bones, veins)
        if grain: hi.disp(grain*fbm(hi.v, 20/s.u, 4, 3, True))
        s.lo = decimate(s.body, tris); rests(hi); paint(hi, col, var, rough, .08, 3); s.flag(hi); s.parts.append((s.lo, hi, 0)); return hi
    def flag(s, h, metal=0., emi=None): h.a['Mtl'] = np.full(len(h.v), float(metal)); h.a['Emi'] = np.tile(np.array(lin(emi) if emi else (0, 0, 0), float), (len(h.v), 1)); s.emit = s.emit or bool(emi)
    def face(s, socket=.012, r=.027, col='#1a0f0d', y=.066, x=.033):
        for sx in (-1, 1): d = near(s.hi, s.P(sx*x, y, .12), r*s.k); q = near(s.hi, s.P(sx*x, y, .107), r*1.3*s.k, r*.62*s.k); s.hi.disp(-socket*s.k*d); tint(s.hi, q*.97, col, .4)
    def mark(s, p, r, col, k=1., rough=None, d=0.): q = near(s.hi, p, r*1.15*s.k, r*.45*s.k); d and s.hi.disp(d*s.k*q); tint(s.hi, q*k, col, rough)
    def cut(s, pts, r, d, col='#120807', k=.95):
        q = [s.P(*p) for p in pts]; s.hi.stroke(q, r*s.k, -d*s.k, taper=.15)
        for a in curve(np.array(q), step=r*s.k*.6)[0] if isinstance(curve(np.array(q)), tuple) else q: tint(s.hi, near(s.hi, a, r*1.1*s.k)*k, col, .25)
    def add(s, m, j, col, var=(), rough=.6, mat=0, sub=1, n=0., nf=12, tris=None, metal=0., emi=None, k=4):
        if isinstance(j, str): one(m, s.sk.names, j)
        elif isinstance(j, dict): W = np.zeros((len(m.v), len(s.sk.names))); [W.__setitem__((slice(None), s.sk.ix(q)), w) for q, w in j.items()]; m.a['w'] = W/np.maximum(W.sum(1, keepdims=True), 1e-6)
        else: bindw(m, s.body, k)
        h = subdiv(m, sub, simple=False) if sub else m.copy()
        if n: h.disp(n*fbm(h.v, nf, 4, 5, True))
        if tris and ntris(m) > tris: m = decimate(m, tris); (isinstance(j, str) and one(m, s.sk.names, j)); (j is None and bindw(m, s.body, k)); (isinstance(j, dict)) and bindw(m, h, 3)
        rests(h); paint(h, col, var, rough, .08, len(s.parts)); s.flag(h, metal, emi); h.a.pop('w', None); s.parts.append((m, h, mat)); return h
    def horn(s, pts, r, j, col, var=(), **k): return s.add(tube(np.array(pts, float), r, seg=k.pop('seg', 9), step=k.pop('step', .03*s.u), squash=k.pop('squash', 1.)), j, col, var, **k)
    def maw(s, c, rx, ry, n=22, L=.018, j='head', tcol='#a8986f', col='#070303', wild=.25, depth=.35, fwd=(0, 0, 1), rows=1):
        """a mouth that is only a hole with a ring of teeth in it"""
        rs = np.random.RandomState(len(s.parts)+3); f = norm(s.X @ np.array(fwd, float)); up = norm(s.X @ np.array([0, 1, 0.])-f*(f @ (s.X @ np.array([0, 1, 0.])))); sd = np.cross(up, f); c = s.P(*c); B = np.stack([sd, up, f], 1); m = ball([0, 0, 0], 1., 22, 14); m.v = m.v*np.array([rx, ry, max(rx, ry)*depth])*s.k @ B.T+c; s.add(m, j, col, rough=.12)
        for q in range(rows):
            T = []
            for i in range(n):
                a = 2*np.pi*(i+.5*q)/n+rs.normal(0, .06); d = sd*np.cos(a)+up*np.sin(a); rr = (1.02-.24*q); p = c+(sd*np.cos(a)*rx+up*np.sin(a)*ry)*rr*s.k+f*max(rx, ry)*depth*s.k*(.55+.25*q); T.append(place(tooth(.0052*s.k*rs.uniform(.8, 1.3), L*s.k*rs.uniform(.6, 1.35), .4, 7), p, norm(-d+f*.55+rs.normal(0, wild*.4, 3)), f))
            s.add(join(T), j, tcol, [('#4a3520', 60, 0, .4, .6)], .32, sub=0)
    def eye(s, p, r=.0125, col='#0b0908', glint=None, emi=None, j='head'):
        h = s.add(ball(s.P(*p), r*s.k, 14, 9), j, col, rough=.08, sub=1, emi=emi)
        if glint: tint(h, near(h, s.P(p[0], p[1], p[2]+r), r*.62*s.k), glint, .08)
        return h
    def wear(s, region, col, var=(), off=.014, sim=14, rough=.9, mat=1, n=0., tris=3000, pin=None, src='helper-tights', rag=0., **k):
        lo, h = wear(s.b, region, off*s.u, sim, pin=pin, src=src, **k)
        if rag: # holes and a torn hem
            for m in (lo,): m2 = bits(m.keepv(fbm(m.v, 7/s.u, 4, 9) < rag))
            lo = m2; h = subdiv(lo, 1); h.a['rest'] = h.v.copy()
        if n: h.disp(n*fbm(h.v, 18, 4, 7, True))
        paint(h, col, var, rough, .05, len(s.parts)+2); s.flag(h); h.a.pop('w', None); lo = decimate(lo, tris) if ntris(lo) > tris else lo; bindw(lo, s.body, 4); s.parts.append((lo, h, mat)); return h
    def shirt(s, *a, sleeve=.45, hem=.16, **k):
        b = s.b; return s.wear(lambda t: (wt(b, t, 'chest', 'spine', 'neck', *lr('shoulder', 'upperarm', *(('forearm',) if sleeve < .9 else ())))+wt(b, t, 'hips')*(t.v[:, 1] > s.J('hips')[1]-hem*s.u) > .5) & (t.v[:, 1] < s.J('neck')[1]+.035*s.u) & (wt(b, t, *lr('hand')) < sleeve), *a, pin=lambda t: sstep(s.J('neck')[1]-.03*s.u, s.J('neck')[1]+.02*s.u, t.v[:, 1]), **{'off': .02, **k})
    def trousers(s, *a, cuff=.055, **k):
        b = s.b; hp = s.J('hips')[1]; return s.wear(lambda t: (wt(b, t, 'hips', 'spine', *lr('thigh', 'shin'))+wt(b, t, *lr('foot'))*(t.v[:, 1] > cuff*s.u*1.2) > .5) & (t.v[:, 1] < hp+.10*s.u) & (t.v[:, 1] > cuff*s.u), *a, pin=lambda t: sstep(hp, hp+.06*s.u, t.v[:, 1]), **{'off': .013, **k})
    def shoes(s, col='#15100d', rough=.35): h = s.wear(lambda t: (wt(s.b, t, *FOOT) > .5) & (t.v[:, 1] < .1*s.u), col, off=.009, sim=0, rough=rough, mat=2, tris=700); h.v[:, 1] = np.maximum(h.v[:, 1], .001); return h
    def gloves(s, col, rough=.8): return s.wear(lambda t: wt(s.b, t, *HAND) > .5, col, src='body', off=.0045, sim=0, rough=rough, tris=1400)
    def lathe(s, prof, c, j, col, var=(), seg=36, fold=0., folds=9, tear=0., thick=.006, squash=1., split=None, **k):
        """cloth or plate turned round an axis: prof [(r, y)] from the top; j weights by height if a dict of functions"""
        P = curve(np.array([(r, y, 0) for r, y in prof], float), n=18); P = np.asarray(P[0] if isinstance(P, tuple) else P); rs = np.random.RandomState(7); ph = rs.rand(4)*6.28; V = []; N = len(P); a = np.linspace(0, 2*np.pi, seg, endpoint=False); low = tear*(.5+.5*np.sin(a*5+ph[0]))*(.5+.5*np.sin(a*13+ph[1]))
        for side in (0, 1):
            for i, (r, y, _) in enumerate(P):
                t = i/(N-1); w = 1+fold*t*(np.sin(a*folds+ph[2]+t*1.5)*.7+.3*np.sin(a*folds*2.3+ph[3])); rr = (r*w-side*thick)*s.u; V.append(np.stack([c[0]+np.sin(a)*rr, np.full(seg, c[1]+y*s.u)-low*t**3*s.u*0+low*s.u*t**4, c[2]+np.cos(a)*rr*squash], 1))
        V = np.concatenate(V); F = []; o = N*seg
        for i in range(N-1):
            for q in range(seg):
                if split and abs(((q+.5)/seg*360+180) % 360-180) < split: continue
                q2 = (q+1) % seg; A, B, C_, D = i*seg+q, i*seg+q2, (i+1)*seg+q2, (i+1)*seg+q; F += [[A, D, C_, B], [o+A, o+B, o+C_, o+D]]
        for q in range(seg): q2 = (q+1) % seg; i = (N-1)*seg; F.append([i+q, o+i+q, o+i+q2, i+q2]); F.append([q, q2, o+q2, o+q])
        m = M(V, np.array(F)); w = {n: f(m.v) for n, f in j.items()} if isinstance(j, dict) else j; return s.add(m, w, col, var, **{'mat': 1, 'rough': .85, **k})
    def skirtw(s, top=None):
        y0 = s.J('hips')[1]; y1 = 0.; d = lambda v: np.clip((y0-v[:, 1])/(y0-y1), 0, 1); L = lambda v: sstep(-.12*s.u, .12*s.u, v[:, 0]-s.J('hips')[0])
        return {'hips': lambda v: 1-d(v)*.75, 'thigh_l': lambda v: d(v)*.45*L(v), 'thigh_r': lambda v: d(v)*.45*(1-L(v)), 'shin_l': lambda v: d(v)**2*.35*L(v), 'shin_r': lambda v: d(v)**2*.35*(1-L(v))}
    def arm2(s, dy=-.17, dz=-.03, sc=.9, col=None, var=(), rough=.5, side='lr'):
        """another pair, lower down, that does whatever the first pair does"""
        for q in side:
            w = sum(s.body.a['w'][:, s.b.ix(f'{n}_{q}')] for n in ('upperarm', 'forearm', 'hand', 'thumb1', 'thumb2', 'index1', 'index2', 'fingers1', 'fingers2')); m = s.body.keepv(w > .55); W = m.a['w'].copy(); r = s.J(f'upperarm_{q}'); m.v = (m.v-r)*sc+r+np.array([-.02*(1 if q == 'l' else -1), dy, dz])*s.u; h = subdiv(m, 2); rests(h); paint(h, col, var, rough, .08, 9); s.flag(h); m.a['w'] = W; h.a.pop('w', None); s.parts.append((decimate(m, 1500), h, 0))
    def mane(s, dens, n, L, w, flow, col, seg=3, lift=.3, droop=.7, spread=.25, seed=1):
        P, N = scatter(s.body, np.maximum(dens(s.body), 1e-9), n, seed); f = np.array([flow(p) for p in P]); c = cards(P, N, f, L*s.u, w*s.u, seg, np.random.RandomState(seed), lift, droop, spread); W = np.repeat(transfer(s.body.v, s.body.a['w'], P, 3), 2*(seg+1), 0); c.a['w'] = W; c.a['nrm'] = norm(np.repeat(N, 2*(seg+1), 0)+[0, .5, 0]); s.hair = c; s.hairc = col
    def scalp(s, v=None): m = s.body; q = (m.v-s.o) @ s.X/s.k; return wt(s.b, m, 'head')*np.clip(sstep(.09, .12, q[:, 1])+sstep(.02, -.02, q[:, 2])*sstep(-.03, .02, q[:, 1]), 0, 1)
    def done(s, scans=None, clips=None, double=True, light=None, res=768, **k):
        sc = {**{0: SKIN, 1: dict(scan='rough_linen', scale=4, detail=.75, bump=.0016), 2: dict(scan='concrete_floor_02', scale=2.2, detail=.55, bump=.0012, edge=.5)}, **(scans or {})}; s.lo = follow(s.hi, s.lo, 1); mats = [surface(f'm{i}', q['scan'], q['scale']/s.u, q.get('detail', .6), q.get('bump', .002), spots=q.get('spots', 0), edge=q.get('edge', 0), hue=q.get('hue', .12), micro=.0002, emit=s.emit or None, samples=6) for i, q in sorted(sc.items())]
        C = biped(s.sk, **(clips or {})); hair = getattr(s, 'hair', None)
        if light: light = dict(joint=light[0], at=rnd(s.P(*light[1])), color=light[2], intensity=light[3], range=light[4])
        go(s.name, s.parts, mats, s.b, s.sk, C, {f'entity.{s.name}': {}}, double=double, emit=s.emit, estrength=k.pop('estrength', 2.4) if s.emit else 1., res=res, hair=hair, hair_tex=strands(256, 5, s.hairc) if hair is not None else None, hair_rough=.8, **({'light': light} if light else {}), cage=.012*s.u, ray=.035*s.u, **k)
