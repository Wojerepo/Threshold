"""Bodies of their own for the ones that are not people. python3 beasts.py <name> ...
`Crit` grows a skeleton and a skin together: every lump names the joint it belongs to. +Y up, +Z forward."""
import sys
from lib.common import *
s2 = lambda u, k=1, p=0: np.sin(2*np.pi*(k*u+p))
V3 = lambda *a: np.array(a, float)
class Crit:
    def __init__(s, name, C, size=1.): s.name = name; s.names = ['root', 'body']; s.par = [-1, 0]; s.pos = [np.zeros(3), V3(*C)]; s.S = SDF(); s.segs = []; s.size = size; s.parts = []; s.L = []; s.FT = {}; s.pole = {}; s.rest = {}; s.emit = False; s.tail = []; s.wings = []; s.hair = None
    def bone(s, n, p, pos): s.names.append(n); s.par.append(s.names.index(p)); s.pos.append(V3(*pos)); return s
    def J(s, n): return s.pos[s.names.index(n)].copy()
    def cone(s, j, a, b, ra, rb=None, k=.03, sq=(1, 1, 1)): a, b = V3(*a), V3(*b); s.S.cone(a, b, ra, ra if rb is None else rb, k*s.size, sq); s.segs.append((j, a, b, ra, ra if rb is None else rb)); return s
    def ball(s, j, c, r, k=.03, sq=(1, 1, 1)): return s.cone(j, c, c, r, r, k, sq)
    def dent(s, c, r, k=.02): s.S.p.append((V3(*c), V3(*c), r, r, -k*s.size, (1, 1, 1))); return s
    def leg(s, A, B, E, F, r=(.05, .035, .025, .02), pole=None, knob=1.25, bulge=None):
        i = len(s.L); A, B, E, F = map(lambda q: V3(*q), (A, B, E, F)); n = f'l{i}'
        s.bone(n+'a', 'body', A).bone(n+'b', n+'a', B).bone(n+'c', n+'b', E); s.L.append((n+'a', n+'b', n+'c')); s.FT[i] = E; s.pole[i] = norm(V3(*pole)) if pole is not None else norm((B-(A+E)/2)+[0, .001, 0])
        s.cone(n+'a', A, B, r[0], r[1]).cone(n+'b', B, E, r[1]*1.05, r[2]).cone(n+'c', E, F, r[2], r[3], .02); s.ball(n+'b', B, r[1]*knob, .02); s.ball(n+'c', E, r[2]*knob, .02); return i
    def chain(s, base, parent, pts, rs, k=.04, sq=(1, 1, 1)):
        pts = [V3(*p) for p in pts]; J_ = []
        for i, p in enumerate(pts[:-1]): n = f'{base}{i}'; s.bone(n, parent, p); parent = n; J_.append(n); s.cone(n, p, pts[i+1], rs[i], rs[i+1], k, sq)
        return J_
    def skin(s, h, col, var=(), rough=.5, n=0., nf=10, tris=6500, mat=0, warp=None, fine_=1):
        s.sk = Skel(s.names, s.par, s.pos); m = biggest(s.S.mesh(h)); s.weigh(m); s.raw = m; hi = fine(m, fine_)
        if n: hi.disp(n*fbm(hi.v, nf/s.size, 5, 2, True)+n*.4*fbm(hi.v, nf*3.3/s.size, 4, 3))
        if warp: warp(hi)
        s.hi = hi; lo = follow(hi, decimate(m, tris), 1); s.weigh(lo); s.lo = lo; rests(hi); paint(hi, col, var, rough, .08, 4); s.flag(hi); s.parts.append((lo, hi, mat)); return hi
    def weigh(s, m, fall=.03):
        D = []
        for n, a, b, ra, rb in s.segs: d = b-a; t = np.clip((m.v-a) @ d/max(d @ d, 1e-9), 0, 1); D.append(np.linalg.norm(m.v-a-t[:, None]*d, axis=1)-(ra+(rb-ra)*t))
        D = np.stack(D, 1); w = np.exp(-(D-D.min(1, keepdims=True))/(fall*s.size)); w[w < .02] = 0; w /= w.sum(1, keepdims=True); W = np.zeros((len(m.v), len(s.names)))
        for i, q in enumerate(s.segs): W[:, s.names.index(q[0])] += w[:, i]
        m.a['w'] = W; return m
    def flag(s, h, metal=0., emi=None): h.a['Mtl'] = np.full(len(h.v), float(metal)); h.a['Emi'] = np.tile(np.array(lin(emi) if emi else (0, 0, 0), float), (len(h.v), 1)); s.emit = s.emit or bool(emi)
    def add(s, m, j, col, var=(), rough=.6, mat=0, sub=1, n=0., nf=12, metal=0., emi=None, tris=None):
        if isinstance(j, str): one(m, s.sk.names, j)
        elif j is None: bindw(m, s.lo, 4)
        h = subdiv(m, sub) if sub else m.copy()
        if n: h.disp(n*fbm(h.v, nf/s.size, 4, 5, True))
        if tris: m = decimate(m, tris); (one(m, s.sk.names, j) if isinstance(j, str) else bindw(m, s.lo, 4))
        rests(h); paint(h, col, var, rough, .08, len(s.parts)); s.flag(h, metal, emi); h.a.pop('w', None); s.parts.append((m, h, mat)); return h
    def horn(s, pts, r, j, col, var=(), **k): return s.add(tube(np.array(pts, float), r, seg=k.pop('seg', 8), step=k.pop('step', .05*s.size), squash=k.pop('squash', 1.)), j, col, var, **k)
    def teeth(s, c, up, fwd, rx, ry, n, L, r, j, a0=0, a1=2*np.pi, col='#b8a67c', wild=.2, inward=1., seed=3):
        rs = np.random.RandomState(seed); f = norm(V3(*fwd)); u = norm(V3(*up)-f*(V3(*up) @ f)); sd = np.cross(u, f); T = []
        for a in np.linspace(a0, a1, n, endpoint=a1-a0 < 6): d = sd*np.sin(a)+u*np.cos(a); p = V3(*c)+sd*np.sin(a)*rx+u*np.cos(a)*ry; T.append(place(tooth(r*rs.uniform(.8, 1.2), L*rs.uniform(.6, 1.3), .3, 7), p, norm(-d*inward+f*.5+rs.normal(0, wild*.4, 3)), f))
        return s.add(join(T), j, col, [('#4a3520', 40/s.size, 0, .4, .6)], .3, sub=0)
    def eye(s, c, r, j, col='#0a0808', glint=None, emi=None, look=(0, 0, 1)):
        h = s.add(ball(V3(*c), r, 14, 9), j, col, rough=.06, emi=emi); glint and tint(h, near(h, V3(*c)+norm(V3(*look))*r, r*.66), glint, .06); return h
    def wing(s, n, parent, base, pts, col, var=(), rough=.6, thick=.004, sub=2, n_=0., veins=None, emi=None):
        """a sheet through pts [[row of points]...] from the root outwards; one rigid joint"""
        s.sk = Skel(s.names, s.par, s.pos); P = np.array(pts, float); a, b = P.shape[:2]; up = norm(np.cross(P[0, -1]-P[0, 0], P[-1, 0]-P[0, 0])); V = np.concatenate([P.reshape(-1, 3), P.reshape(-1, 3)-up*thick]); o = a*b; F = []
        for i in range(a-1):
            for q in range(b-1): A, B, C_, D = i*b+q, i*b+q+1, (i+1)*b+q+1, (i+1)*b+q; F += [[A, B, C_, D], [o+A, o+D, o+C_, o+B]]
        rim = [i*b for i in range(a)]+[(a-1)*b+q for q in range(1, b)]+[i*b+b-1 for i in range(a-2, -1, -1)]+[q for q in range(b-2, 0, -1)]
        for i, x in enumerate(rim): y = rim[(i+1) % len(rim)]; F.append([x, y, o+y, o+x])
        h = s.add(M(V, np.array(F)), n, col, var, rough=rough, sub=sub, n=n_, mat=1, emi=emi); return h
    # ---- motion
    def clip(s, n, loop=True, fly=0., ph=None, legs=None, amp=1., flap=None, body=None, jaw=0., look=0., sway=1., squirm=0.):
        c = Clip(s.sk, n, loop); u = c.u; c.t['body'] = np.stack([.012*s2(u, 1)*sway*s.size, .012*s2(u, 2, .2)*s.size*amp+fly*s2(u, 1, .1), 0*u], 1); c.add('body', 2*s2(u, 2, .1)*amp, 2*s2(u, 1, .3)*sway, 2.5*s2(u, 1, .1)*amp)
        for i, t in enumerate(s.tail): c.add(t, 3*s2(u, 1, -.12*i)*amp, s.tailk*s2(u, s.tailn, -.13*i)*sway, 0)
        if 'neck' in s.names: c.add('neck', -3*s2(u, 2, .2)*amp, 5*s2(u, 1, .4)*look, 0); c.add('head', 4*s2(u, 2, .35)*amp, 9*s2(u, 1, .55)*look, 4*s2(u, 1, .7)*look)
        if 'jaw' in s.names: c.add('jaw', jaw+2.5*s2(u, 2, .1), 0, 0)
        for i, (l, r, k) in enumerate(s.wings): f = (flap or s.flap)*k; b_ = s2(u, s.beats if flap is None or flap else 1, -.08*i); c.add(l, 0, 0, f*b_+s.dihedral); c.add(r, 0, 0, -f*b_-s.dihedral)
        if squirm: [c.add(x, *(squirm*s2(u, k, i*.17) for k in (1, 2, 1))) for i, x in enumerate(s.names[2:]) if not x.startswith('l')]
        if body: body(c, u)
        T = {}
        for i in s.FT: T[i] = legs(c, i) if legs else np.broadcast_to(s.FT[i], (n, 3)).copy()
        for i, t in T.items(): a, b_, e = s.L[i]; ik2(c, a, b_, e, t, s.pole[i]); c.setg(e, np.broadcast_to(np.eye(3), (n, 3, 3)))
        return c
    def set(s, v, r, walk=1.1, run=.5, phases=None, lift=.10, duty=.62, rduty=.42, flap=26, beats=2, dihedral=8, tailk=7, tailn=1, die='roll', lunge=.35, jaw=24, crouch=.12, fly=0., nl=0):
        s.flap, s.beats, s.dihedral, s.tailk, s.tailn = flap, beats, dihedral, tailk, tailn; s.sk = Skel(s.names, s.par, s.pos); N = len(s.L); ph = phases or [(i//2*.27+.5*(i % 2)) % 1 for i in range(N)]; H = s.J('body')[1]; Z = s.size
        def go(sec, sp, du, li):
            return lambda c, i: s.FT[i]+np.stack([0*c.u, *(lambda q: (q[1], q[0]))(swing(c.u-ph[i], du, sp*du*sec, li*Z))], 1)
        C = {}; C['idle'] = s.clip(120, look=1., fly=fly*.6); m = C['move'] = s.clip(max(8, int(walk*30)), legs=go(walk, v, duty, lift) if N else None, amp=1.3, look=.5, fly=fly, sway=1.4); m.speed = v
        h = C['hunt'] = s.clip(max(7, int(run*30)), legs=go(run, r, rduty, lift*1.7) if N else None, amp=2.6, jaw=jaw*.4, fly=fly*.6, sway=1.7, flap=(flap*1.25 if s.wings else None), body=lambda c, u: c.t['body'].__iadd__(V3(0, -crouch*.4*H, 0))); h.speed = r
        e = lambda c, k: ease(c.sec, k)[:, 0]
        def atk(c, u):
            c.t['body'][:, 2] += e(c, [(0, 0), (.25, -.45*lunge), (.42, lunge), (.62, .8*lunge), (1, 0)])*Z; c.t['body'][:, 1] += e(c, [(0, 0), (.25, -crouch*H), (.42, crouch*.6*H), (.62, 0), (1, 0)]); c.add('body', e(c, [(0, 0), (.25, -10), (.42, 12), (.62, 6), (1, 0)]), 0, 0)
            if 'neck' in s.names: c.add('neck', e(c, [(0, 0), (.25, -28), (.42, 26), (.62, 14), (1, 0)])); c.add('head', e(c, [(0, 0), (.25, 14), (.42, -20), (.62, -4), (1, 0)]), 0, e(c, [(0, 0), (.42, 0), (.52, 16), (.6, -16), (.7, 8), (1, 0)]))
            if 'jaw' in s.names: c.add('jaw', e(c, [(0, 0), (.3, jaw*1.3), (.42, jaw*1.5), (.50, -4), (1, 0)]))
        def alegs(c, i):
            t = np.broadcast_to(s.FT[i], (c.T, 3)).copy(); f = s.FT[i][2] > .15*Z and i < nl
            if f: t += e(c, [(0, 0), (.25, .5), (.42, 1), (.6, .4), (1, 0)])[:, None]*V3(-s.FT[i][0]*.5, .55*H, .55*Z)
            return t
        a = C['attack'] = s.clip(30, False, legs=alegs if N else None, body=atk, amp=.4, sway=.3); a.meta['hit'] = .42
        st = C['stunned'] = s.clip(48, amp=2, sway=2.5, look=2, jaw=jaw*.5, body=lambda c, u: (c.t['body'].__iadd__(V3(0, -.12*H, 0)), c.tremor('body', 4, 9))); d = C['die'] = None
        def dead(c, u):
            k = e(c, [(0, 0), (.2, -.12), (.75, 1.04), (.88, .96), (1.6, 1)]); c.t['body'][:, 1] -= k*(H-s.low*Z); c.add('body', 0, 0, (k*(86 if die == 'roll' else 14)))
            if 'neck' in s.names: c.add('neck', 0, 0, k*-12); c.add('head', k*14, 0, k*-10)
            for l, r_, q in s.wings: c.add(l, 0, 0, -k*28); c.add(r_, 0, 0, k*22)
            for i, t in enumerate(s.tail): c.add(t, 0, k*9*(-1)**(i//3), 0)
        def dlegs(c, i): k = e(c, [(0, 0), (.25, 0), (.85+.04*i, 1), (1.6, 1)])[:, None]; f = s.FT[i]; to = V3(f[0]*.55+(.25*H if die == 'roll' else 0), max(.05*Z, f[1]*.5)+(.12*H*(f[0] < 0) if die == 'roll' else 0), f[2]*.7); return f*(1-k)+to*k
        C['die'] = s.clip(50, False, legs=dlegs if N else None, body=dead, amp=0, sway=0, flap=.001 if s.wings else None); s.C = C; return s
    low = .16
    def mane(s, dens, n, L, w, flow, col, seg=3, lift=.4, droop=.6, spread=.3, seed=1):
        P, N = scatter(s.lo, np.maximum(dens(s.lo), 1e-9), n, seed); f = np.array([flow(p, q) for p, q in zip(P, N)]); c = cards(P, N, f, L, w, seg, np.random.RandomState(seed), lift, droop, spread); c.a['w'] = np.repeat(transfer(s.lo.v, s.lo.a['w'], P, 3), 2*(seg+1), 0); c.a['nrm'] = norm(np.repeat(N, 2*(seg+1), 0)+[0, .5, 0]); s.hair = c; s.hairc = col
    def done(s, scans=None, res=768, height=1., light=None, estrength=2.5, **k):
        sc = {**{0: dict(scan='leather_white', scale=3, detail=.6, bump=.0025), 1: dict(scan='crepe_georgette', scale=3, detail=.4, bump=.0006), 2: dict(scan='concrete_floor_02', scale=2, detail=.55, bump=.0012, edge=.5)}, **(scans or {})}; mats = [surface(f'm{i}', q['scan'], q['scale']/s.size, q.get('detail', .6), q.get('bump', .002)*min(s.size, 2), edge=q.get('edge', 0), hue=q.get('hue', .12), micro=.0002, emit=s.emit or None, samples=6) for i, q in sorted(sc.items())]
        for l, h, i in s.parts: h.mat[:] = i; l.mat[:] = 0; l.a.setdefault('rest', l.v.copy()); [l.a.pop(x, None) for x in ('Col', 'Rgh', 'Emi', 'Mtl', 'M2')]; h.a.pop('w', None)
        if light: light = dict(joint=light[0], at=rnd(light[1]), color=light[2], intensity=light[3], range=light[4])
        import re; s.sk.names = [re.sub(r'_(\d+)$', r'x\1', n) for n in s.sk.names] # a trailing _number is taken for a copy by the loader
        finish(s.name, join([p[0] for p in s.parts]), join([p[1] for p in s.parts]), mats, s.sk, s.C, {f'entity.{s.name}': {}}, res=res, height=height, double=True, emit=s.emit, estrength=estrength if s.emit else 1., hair=s.hair, hair_tex=strands(256, 5, s.hairc) if s.hair is not None else None, hair_rough=.85, cage=.014*s.size, ray=.045*s.size, **({'light': light} if light else {}), **k)

def quad(x, H, L, W, hip, kn=.55, back=1., r=(.09, .055, .032, .026), toe=.09, fz=None):
    """four legs under a body: front pair bends back at the elbow, hind pair at the hock. returns nothing; legs 0,1 front 2,3 hind"""
    fz = fz if fz is not None else L*.42
    for sx in (1, -1): x.leg((sx*W, hip, fz), (sx*W*1.15, H*.50, fz-.10*L), (sx*W*1.05, .055*x.size, fz+.02*L), (sx*W*1.05, .03*x.size, fz+.02*L+toe), r, pole=(0, 0, -1))
    for sx in (1, -1): x.leg((sx*W*.9, hip, -L*.42), (sx*W*1.2, H*.56, -L*.30), (sx*W*1.05, .055*x.size, -L*.50), (sx*W*1.05, .03*x.size, -L*.50+toe), (r[0]*1.25, r[1]*1.1, r[2], r[3]), pole=(0, 0, 1))
def black_shuck():
    x = Crit('black_shuck', (0, .98, 0), 1.); x.cone('body', (0, 1.0, .34), (0, .95, -.05), .235, .19, .08, (.8, 1.15, 1)).cone('body', (0, .95, -.05), (0, .98, -.52), .155, .17, .08); quad(x, 1.0, 1.05, .15, .86, r=(.10, .058, .034, .036), toe=.12); x.bone('neck', 'body', (0, 1.14, .46)).bone('head', 'neck', (0, 1.36, .74)).bone('jaw', 'head', (0, 1.33, .80))
    x.cone('neck', (0, 1.10, .42), (0, 1.35, .72), .155, .115, .07).ball('head', (0, 1.40, .78), .125, .05, (.95, .9, 1.1)).cone('head', (0, 1.385, .86), (0, 1.35, 1.16), .075, .046, .04, (1.05, .8, 1)).cone('jaw', (0, 1.31, .84), (0, 1.275, 1.12), .046, .030, .02); [x.cone('head', (sx*.07, 1.48, .70), (sx*.12, 1.66, .63), .038, .008, .03, (1, 1, .5)) for sx in (1, -1)]
    for i in range(6): x.cone('body', (0, 1.17-.02*i, .30-.15*i), (0, 1.26-.03*i, .26-.16*i), .035, .012, .03)
    x.tail = x.chain('t', 'body', [(0, 1.0, -.62), (0, .90, -.80), (0, .74, -.92), (0, .56, -.98), (0, .42, -.96)], [.05, .042, .034, .024, .008]); h = x.skin(.0095, '#0c0b0d', [('#1a171a', 4, 0, .4, .7), ('#040405', 7, .1, .5, .6)], .6, n=.012, nf=8)
    for sx in (1, -1): x.eye((sx*.074, 1.437, .885), .027, 'head', '#ff3a14', emi='#ff2a08'); [tint(h, near(h, V3(sx*.06, 1.43, .88), .05), '#000000', 1.)]
    x.teeth((0, 1.345, 1.03), (0, 0, 1), (0, -1, 0), .044, .13, 22, .038, .0062, 'head', -2.2, 2.2, inward=.1); x.teeth((0, 1.315, 1.01), (0, 0, 1), (0, 1, 0), .036, .12, 18, .034, .0058, 'jaw', -2.2, 2.2, inward=.1); tint(h, near(h, V3(0, 1.33, 1.0), .10, .05), '#2a0608', .1)
    for i in range(7): sx = (-1)**i; p = V3(sx*.16, 1.02-.05*(i % 3), .28-.10*i); x.horn([p, p+[sx*.035, -.10, .02], p+[sx*.01, -.19, .05]], [.012, .011, .005], 'body', '#6a5a4a', rough=.5) # ribs that got out
    x.mane(lambda m: sstep(.0, .7, m.n()[:, 1])*sstep(.75, 1.0, m.v[:, 1])*(m.v[:, 2] < .66)+.25*(m.v[:, 1] > .7)*(m.v[:, 2] < .6), 420, .26, .05, lambda p, n: V3(np.sign(p[0])*.2, -.5, -.9), '#0a090b', lift=.6, droop=.5); x.set(1.3, 6.5, .9, .44, [0, .5, .75, .25], lift=.13, tailk=9, jaw=26); x.done(height=1.35, eyes=[[.06, 1.43, .89], [-.06, 1.43, .89]], eyeJoint='head', focus=[0, 1.38, .9], span=1.9, centre=[0, .85, .1], light=('head', V3(0, 1.43, 1.0), '#ff3a14', .35, 3))
def basilisk():
    x = Crit('basilisk', (0, .62, 0), 1.); x.cone('body', (0, .66, .75), (0, .62, -.1), .27, .34, .12, (1.25, .85, 1)).cone('body', (0, .62, -.1), (0, .60, -.95), .33, .22, .12, (1.2, .85, 1))
    for z in (.72, -.05, -.80):
        for sx in (1, -1): x.leg((sx*.26, .60, z), (sx*.72, .74, z-.06), (sx*.70, .07, z+.10), (sx*.74, .03, z+.30), (.115, .082, .05, .04), pole=(sx*.6, 1, -.1)); i = len(x.L)-1; [x.cone(f'l{i}c', (sx*.70, .06, z+.12), (sx*(.70+.10*q), .025, z+.30-.05*abs(q)), .03, .012, .015) for q in (-1, 0, 1)]
    x.bone('neck', 'body', (0, .60, .98)).bone('head', 'neck', (0, .42, 1.46)).bone('jaw', 'head', (0, .36, 1.56)); x.cone('neck', (0, .64, .92), (0, .44, 1.48), .21, .16, .1).cone('head', (0, .43, 1.50), (0, .36, 2.02), .165, .085, .06, (1.25, .75, 1)).cone('jaw', (0, .28, 1.56), (0, .23, 1.98), .095, .055, .03, (1.35, .55, 1)); [x.ball('head', (sx*.13, .50, 1.62), .06, .04) for sx in (1, -1)]
    x.tail = x.chain('t', 'body', [(0, .58, -1.10), (0, .46, -1.50), (0, .33, -1.90), (0, .22, -2.30), (0, .13, -2.75), (0, .08, -3.2)], [.21, .165, .125, .085, .045, .012], .06, (1, 1.05, 1)); far = lambda v: np.sin(v[:, 2]*26+np.sin(v[:, 0]*22)*1.2)*np.sin(v[:, 0]*30+v[:, 1]*18)
    h = x.skin(.0155, '#4d5a2e', [('#262e18', 2.2, 0, .4, .8), ('#8a8a4a', 3.4, .1, .45, .6), ('#7a5a48', 2.8, .22, .42, .9), ('#1a1c12', 8, .2, .5, .6)], .42, n=.020, nf=5, tris=8200, warp=lambda m: m.disp(.007*far(m.v))); rot_ = sstep(.12, .3, fbm(h.v, 1.7, 4, 31)); h.disp(-.022*rot_); tint(h, rot_*.85, '#5a201a', .2); tint(h, sstep(.45, .7, fbm(h.v, 5, 4, 8))*rot_, '#c8b890', .5)
    for i in range(17): z = 1.25-.21*i; y = np.interp(z, [-2.4, -1.1, 0, .8, 1.3], [.28, .80, .92, .92, .68]); hgt = .34*np.sin(np.pi*np.clip((z+2.6)/4.0, 0, 1))+.04; x.horn([(0, y-.05, z), (.0, y+hgt*.6, z-.05), (.01*(-1)**i, y+hgt, z-.16)], [.05, .034, .004], None, '#3a2f22', [('#8a7a54', 8, .1, .5, .5)], squash=.35, n=.004)
    for a in np.linspace(-1.5, 1.5, 9): p = V3(np.sin(a)*.17, .53+.06*np.cos(a), 1.44); x.horn([p, p+[np.sin(a)*.12, .16*np.cos(a)+.05, -.12], p+[np.sin(a)*.16, .30*np.cos(a)+.06, -.30]], [.034, .022, .004], 'head', '#c8b88e', [('#5a4a30', 14, 0, .4, .6)], rough=.4) # the crown it is named for
    for sx in (1, -1): x.eye((sx*.165, .535, 1.67), .044, 'head', '#d8a020', '#070503', emi='#7a4a08', look=(sx*.8, .25, .5))
    x.teeth((0, .345, 1.78), (0, 0, 1), (0, -1, 0), .125, .26, 30, .06, .010, 'head', -2.3, 2.3, inward=.05); x.teeth((0, .275, 1.76), (0, 0, 1), (0, 1, 0), .115, .24, 26, .045, .009, 'jaw', -2.3, 2.3, inward=.05); x.horn([(0, .30, 1.8), (0, .27, 2.12), (.05, .24, 2.34)], [.016, .011, .002], 'jaw', '#7a1a20', rough=.15); x.horn([(0, .27, 2.10), (-.06, .25, 2.32)], [.010, .002], 'jaw', '#7a1a20', rough=.15)
    x.low = .30; x.set(1.0, 4.2, 1.2, .55, [0, .5, .33, .83, .66, .16], lift=.12, duty=.7, tailk=8, die='drop', jaw=30, crouch=.06); x.done(scans={0: dict(scan='lichen_rock', scale=2.2, detail=.55, bump=.006)}, res=1024, height=1.0, eyes=[[.165, .535, 1.70], [-.165, .535, 1.70]], eyeJoint='head', focus=[0, .42, 1.75], span=3.4, centre=[0, .5, .2])
def mouse():
    x = Crit('mouse', (0, .88, 0), 1.6); x.cone('body', (0, .95, .45), (0, .98, -.15), .33, .47, .15).cone('body', (0, .98, -.15), (0, .82, -.70), .47, .36, .15)
    for sx in (1, -1): x.leg((sx*.28, .80, .52), (sx*.40, .50, .36), (sx*.34, .08, .62), (sx*.36, .04, .80), (.10, .055, .036, .03), pole=(sx*.3, 0, -1)); i = len(x.L)-1; [x.cone(f'l{i}c', (sx*.34, .07, .64), (sx*(.35+.07*q), .03, .86), .022, .010, .01) for q in (-1, 0, 1)]
    for sx in (1, -1): x.leg((sx*.34, .78, -.55), (sx*.50, .62, -.20), (sx*.42, .08, -.62), (sx*.44, .04, -.28), (.21, .085, .045, .035), pole=(sx*.3, .1, 1)); i = len(x.L)-1; [x.cone(f'l{i}c', (sx*.42, .07, -.40), (sx*(.44+.08*q), .03, -.18), .024, .010, .01) for q in (-1, 0, 1)]
    x.bone('neck', 'body', (0, 1.05, .74)).bone('head', 'neck', (0, 1.14, .98)).bone('jaw', 'head', (0, 1.02, 1.12)); x.cone('neck', (0, 1.02, .62), (0, 1.12, .98), .29, .24, .1).ball('head', (0, 1.17, 1.05), .24, .08, (.95, .95, 1.1)).cone('head', (0, 1.13, 1.18), (0, 1.03, 1.62), .155, .055, .06).cone('jaw', (0, 1.0, 1.14), (0, .93, 1.46), .085, .035, .03)
    x.tail = x.chain('t', 'body', [(0, .70, -1.02), (0, .48, -1.36), (0, .28, -1.72), (0, .16, -2.12), (0, .10, -2.55), (0, .08, -3.0)], [.075, .064, .054, .044, .032, .010], .03); h = x.skin(.0165, '#6a5c50', [('#3a302a', 2, 0, .4, .7), ('#9a8674', 3, .1, .5, .4), ('#8a5048', 4, .3, .5, .7)], .7, n=.016, nf=5); far = sstep(-.95, -1.15, h.v[:, 2]); tint(h, far, '#9a6a60', .45); h.disp(.006*np.sin(h.v[:, 2]*90)*far)
    for sx in (1, -1): x.eye((sx*.150, 1.27, 1.20), .058, 'head', '#070606', '#e8e0d8', look=(sx*.7, .5, .5)); [x.eye((sx*(.105+.04*q), 1.36-.02*q, 1.15-.05*q), .024, 'head', '#070606') for q in (0, 1)]
    for sx in (1, -1): # ears, chewed
        a = np.linspace(0, 2*np.pi, 22, endpoint=False); R_ = [.05, .16, .25, .275]; V = [V3(sx*(.17+.05*k), 1.36, .92)+V3(sx*np.cos(q)*r*.75, .20*(k > 0)+np.sin(q)*r*(1-.22*(k == 3)*(np.sin(q*5+sx) > .55)), -.06*np.cos(q*2)*(k > 1)-.03*k) for k, r in enumerate(R_) for q in a]; F = [[k*22+q, k*22+(q+1) % 22, (k+1)*22+(q+1) % 22, (k+1)*22+q][::sx] for k in range(3) for q in range(22)]; x.add(M(np.array(V), np.array(F)), 'head', '#9a6860', [('#5a2e2c', 5, 0, .4, .7)], sub=2, n=.006, rough=.4)
    for sx in (1, -1): x.horn([(sx*.022, 1.01, 1.57), (sx*.024, .90, 1.62), (sx*.020, .76, 1.60)], [.024, .024, .012], 'head', '#c89a40', [('#5a3a14', 8, 0, .4, .6)], squash=.5, rough=.25); x.horn([(sx*.018, .95, 1.44), (sx*.020, 1.02, 1.54), (sx*.016, 1.10, 1.555)], [.02, .02, .010], 'jaw', '#c89a40', squash=.5, rough=.25)
    x.eye((0, 1.045, 1.66), .034, 'head', '#7a3a3a'); [x.horn([(sx*.05, 1.04-.015*q, 1.56), (sx*.30, 1.08-.05*q, 1.62), (sx*.56, 1.02-.12*q, 1.52)], [.004, .003, .001], 'head', '#d8d0c0', seg=4, sub=0) for sx in (1, -1) for q in range(4)]
    x.mane(lambda m: (m.v[:, 2] > -1.05)*(m.v[:, 1] > .45)*(m.v[:, 2] < 1.25)*(fbm(m.v, 2.2, 3, 5) > -.12)*1., 520, .20, .075, lambda p, n: V3(0, -.4, -1), '#4a4038', lift=.5); x.set(1.6, 6.8, .7, .36, [0, .5, .55, .05], lift=.10, tailk=8, crouch=.2); x.done(res=1024, height=2.0, eyes=[[.15, 1.27, 1.25], [-.15, 1.27, 1.25]], eyeJoint='head', focus=[0, 1.12, 1.35], span=3.0, centre=[0, .9, .1])
def toy_hound():
    x = Crit('toy_hound', (0, .24, 0), .34); PK = '#c86a92'; x.cone('body', (0, .25, .10), (0, .24, -.13), .082, .078, .03); [x.leg((sx*.055, .20, z), (sx*.072, .12, z+.0*sz), (sx*.068, .03, z), (sx*.068, .024, z+.035), (.036, .032, .030, .030), pole=(0, 0, sz), knob=1.05) for z, sz in ((.11, -1), (-.13, 1)) for sx in (1, -1)]
    x.bone('neck', 'body', (0, .31, .15)).bone('head', 'neck', (0, .37, .19)).bone('jaw', 'head', (0, .345, .235)); x.cone('neck', (0, .28, .13), (0, .37, .19), .055, .055, .03).ball('head', (0, .39, .215), .092, .02).cone('head', (0, .372, .27), (0, .366, .315), .048, .038, .02).cone('jaw', (0, .330, .25), (0, .322, .31), .034, .026, .01); x.tail = x.chain('t', 'body', [(0, .28, -.20), (0, .34, -.26), (0, .41, -.27)], [.022, .02, .016], .01)
    h = x.skin(.0036, PK, [('#7a3450', 9, 0, .4, .7), ('#e8a8c4', 14, .1, .5, .4), ('#3a2a24', 7, .25, .45, .9)], .95, n=.0035, nf=16); [tint(h, near(h, V3(sx*.068, .02, z), .05), '#d8b0a0') for sx in (1, -1) for z in (.13, -.11)]
    for sx in (1, -1): x.horn([(sx*.06, .455, .19), (sx*.115, .44, .185), (sx*.135, .36, .19), (sx*.12, .30, .20)], [.018, .036, .036, .016], 'head', '#a84a72', [('#5a2038', 20, 0, .4, .6)], squash=.35, n=.002, nf=16, rough=.95)
    x.eye((.036, .415, .290), .0165, 'head', '#0a0808', '#ffffff'); x.horn([(-.036, .415, .285), (-.046, .38, .315), (-.044, .33, .325)], [.0035, .002, .001], 'head', '#d8d0c8', sub=0, seg=5); x.eye((-.044, .325, .325), .0155, 'head', '#e8e4d8', '#0a0808') # one button on its thread
    x.add(ball(V3(0, .392, .352), .015, 10, 7), 'head', '#2a1218', rough=.2); x.teeth((0, .352, .30), (0, 0, 1), (0, -1, 0), .034, .034, 17, .021, .0030, 'head', -2., 2., col='#e8e0c8', inward=.05); x.teeth((0, .342, .295), (0, 0, 1), (0, 1, 0), .028, .032, 14, .018, .0028, 'jaw', -2., 2., col='#e8e0c8', inward=.05)
    seam = [(np.sin(t)*.0845, .25+np.cos(t)*.0845, .02) for t in np.linspace(-1.9, 1.9, 15)]; x.horn(seam, .0016, 'body', '#2a1218', sub=0, seg=4); [x.horn([V3(*p)+[0, .001, -.011], V3(*p)+[0, .003, .011]], .0016, 'body', '#2a1218', sub=0, seg=4) for p in seam]; [x.horn([(.03, .32, -.06), (.05+.02*q, .36+.01*q, -.07+.03*q), (.06+.03*q, .345, -.05+.05*q)], [.012, .010, .003], 'body', '#d8d0c0', n=.003, nf=20, rough=1.) for q in range(4)]
    x.low = .09; x.set(.9, 4.2, .5, .28, [0, .5, .75, .25], lift=.12, tailk=16, tailn=2, jaw=30); x.done(scans={0: dict(scan='curly_teddy_natural', scale=5, detail=.8, bump=.004)}, res=512, height=.47, eyes=[[.036, .415, .305], [-.036, .415, .3]], eyeJoint='head', focus=[0, .38, .25], span=.62, centre=[0, .24, .03])
def groand():
    x = Crit('groand', (0, .46, 0), .8); x.cone('body', (0, .52, .26), (0, .44, -.38), .235, .165, .08, (1.15, 1, 1)); quad(x, .46, .72, .19, .40, r=(.105, .075, .062, .07), toe=.07); x.bone('neck', 'body', (0, .50, .42)).bone('head', 'neck', (0, .43, .56)).bone('jaw', 'head', (0, .36, .62)); x.cone('neck', (0, .50, .34), (0, .43, .56), .18, .15, .06).cone('head', (0, .44, .58), (0, .39, .84), .145, .095, .05, (1.3, .75, 1)).cone('jaw', (0, .31, .60), (0, .27, .84), .10, .075, .03, (1.3, .55, 1)); x.tail = x.chain('t', 'body', [(0, .46, -.50), (0, .38, -.62), (0, .30, -.68)], [.07, .05, .02])
    h = x.skin(.0085, '#5a6a72', [('#2c363c', 3, 0, .4, .7), ('#9ab0b8', 5, .1, .5, .5), ('#d8e4e8', 9, .3, .5, .7)], .6, n=.016, nf=7); rs = np.random.RandomState(5)
    for i in range(44): t = rs.rand(); z = .45-1.0*t; a = rs.normal(0, .55); p = V3(np.sin(a)*.20, .50+np.cos(a)*.19-.05*t, z); d = norm(V3(np.sin(a), np.cos(a)*1.1, -.7)); L = rs.uniform(.07, .20); x.horn([p, p+d*L*.6, p+d*L+[0, -.01, -.03]], [.020, .013, .002], None, ['#c8d4d6', '#8a9aa0', '#5a4a40'][rs.randint(3)], rough=.3, seg=6, squash=.6) # ragged
    for sx in (1, -1): [x.eye((sx*(.095+.032*q), .488-.014*q, .755-.050*q), .023-.003*q, 'head', '#d8f0ff', emi='#7ab8d8') for q in range(3)]; x.horn([(sx*.11, .33, .80), (sx*.15, .42, .90), (sx*.12, .54, .92)], [.024, .018, .003], 'jaw', '#d8d0b8', rough=.3)
    x.teeth((0, .355, .72), (0, 0, 1), (0, -1, 0), .12, .13, 20, .032, .008, 'head', -2.1, 2.1, inward=.05); x.teeth((0, .325, .72), (0, 0, 1), (0, 1, 0), .11, .12, 18, .030, .008, 'jaw', -2.1, 2.1, inward=.05); x.low = .18; x.set(1.1, 5.2, .75, .40, [0, .5, .5, 0], lift=.09, jaw=28); x.done(scans={0: dict(scan='rock_pitted_mossy', scale=2.6, detail=.5, bump=.004, hue=.03)}, height=.75, eyes=[[.10, .475, .75], [-.10, .475, .75]], eyeJoint='head', focus=[0, .42, .68], span=1.35, centre=[0, .40, .08])
def moon_mite():
    x = Crit('moon_mite', (0, .30, 0), .5); x.ball('body', (0, .31, -.06), .135, .05, (1.05, .92, 1.15)).ball('body', (0, .29, .09), .075, .05)
    for i, a in enumerate((28, 66, 108, 150)):
        for sx in (1, -1): t = np.radians(a); d = V3(np.sin(t)*sx, 0, np.cos(t)); x.leg(d*.07+[0, .28, .02], d*.21+[0, .41, .02], d*.30+[0, .05, .02], d*.325+[0, .012, .02], (.022, .015, .010, .006), pole=d*.4+[0, 1, 0], knob=1.35)
    h = x.skin(.0045, '#d0c8bc', [('#8a7e74', 6, 0, .4, .6), ('#e8e4dc', 10, .1, .5, .5), ('#b08a80', 5, .2, .5, .6)], .35, n=.004, nf=14); f = V3(0, .300, .150) # and it has a face. small, round, somebody's
    x.add(ball(f+[0, .0, -.018], .058, 22, 14), 'body', '#dcc4b4', [('#a87868', 16, .1, .5, .5)], rough=.4, n=.0015); [x.eye(f+V3(sx*.021, .010, .030), .0115, 'body', '#060505', '#ffffff') for sx in (1, -1)]; x.horn([f+V3(sx, y, z) for sx, y, z in ((-.016, -.018, .036), (0, -.022, .040), (.016, -.018, .036))], .0024, 'body', '#4a1c18', sub=0, seg=6); [x.horn([f+V3(sx*.012, -.022, .034), f+V3(sx*.022, -.055, .058), f+V3(sx*.006, -.072, .066)], [.007, .005, .001], 'body', '#5a4438', rough=.3) for sx in (1, -1)]
    x.mane(lambda m: (m.v[:, 1] > .27)*(m.v[:, 2] < .08)*1., 200, .12, .012, lambda p, n: V3(0, .3, -.6), '#c8c0b4', lift=1.3, droop=.3, seg=2); x.low = .11; x.set(.6, 2.4, .7, .34, lift=.12, die='drop'); x.done(res=512, height=.55, eyes=[[.021, .31, .185], [-.021, .31, .185]], eyeJoint='body', focus=[0, .30, .12], span=.8, centre=[0, .24, 0])
def lurker():
    x = Crit('lurker', (0, .82, 0), 1.); x.chain; x.cone('body', (0, .82, .34), (0, .86, -.10), .11, .13, .06, (1.35, .7, 1)); x.bone('abdomen', 'body', (0, .85, -.20)); prev = 'abdomen'; x.cone('abdomen', (0, .86, -.18), (0, .82, -.55), .125, .10, .05, (1.3, .75, 1)); x.tail = x.chain('t', 'abdomen', [(0, .82, -.58), (0, .86, -.86), (0, 1.0, -1.08), (0, 1.2, -1.14), (0, 1.36, -1.0)], [.09, .075, .055, .038, .012], .03, (1.2, .85, 1))
    x.bone('neck', 'body', (0, .84, .42)).bone('head', 'neck', (0, .80, .60)).bone('jaw', 'head', (0, .74, .66)); x.cone('neck', (0, .83, .38), (0, .80, .60), .075, .06).ball('head', (0, .81, .67), .095, .04, (1, .8, 1.4)); [x.cone('jaw', (sx*.045, .74, .72), (sx*.075, .66, .86), .026, .018, .02) for sx in (1, -1)]
    for i, (z, a, r_) in enumerate(((.30, 38, 1.05), (.14, 66, 1.1), (-.04, 92, 1.12), (-.24, 120, 1.1))):
        for sx in (1, -1): t = np.radians(a); d = V3(np.sin(t)*sx, 0, np.cos(t)); o = V3(0, 0, z); x.leg(o+d*.12+[0, .82, 0], o+d*r_*.58+[0, 1.24, 0], o+d*r_*.98+[0, .12, 0], o+d*r_*1.04+[0, .0, 0], (.042, .030, .020, .006), pole=d*.4+[0, 1, 0], knob=1.45)
    for sx in (1, -1): A = V3(sx*.09, .80, .34); x.bone(f'claw_{"l" if sx > 0 else "r"}', 'body', A); j = f'claw_{"l" if sx > 0 else "r"}'; x.cone(j, A, (sx*.30, 1.02, .66), .040, .030).cone(j, (sx*.30, 1.02, .66), (sx*.20, .70, 1.02), .030, .024).ball(j, (sx*.30, 1.02, .66), .042, .02) # the fifth pair is for you
    h = x.skin(.0095, '#4a3e30', [('#1f1912', 3, 0, .4, .8), ('#8a7650', 5, .1, .5, .5), ('#6a3428', 7, .2, .5, .6)], .28, n=.008, nf=8, tris=9000)
    for sx in (1, -1): p = V3(sx*.20, .70, 1.02); j = f'claw_{"l" if sx > 0 else "r"}'; x.horn([p, p+[-sx*.02, -.16, .12], p+[-sx*.10, -.36, .10]], [.026, .018, .002], j, '#1a1410', rough=.15); [x.horn([p+[-sx*.004*q, -.05*q, .035*q], p+[-sx*(.05+.004*q), -.05*q-.03, .035*q]], [.010, .001], j, '#1a1410', rough=.15, sub=0) for q in range(1, 6)]
    for sx in (1, -1): x.horn([(sx*.075, .66, .86), (sx*.05, .60, .95), (sx*.005, .60, .985)], [.018, .012, .002], 'jaw', '#1a1410', rough=.12); [x.eye((sx*(.022+.022*(q % 3)), .865+.012*(q//3)-.008*(q % 3), .77-.03*(q//3)-.012*(q % 3)), .0125, 'head', '#0a0a0a', '#c8e0a0') for q in range(6)]
    [x.horn([(0, .93-.01*i, .22-.16*i), (0, 1.03-.01*i, .16-.17*i), (0, 1.05-.01*i, .06-.17*i)], [.030, .018, .002], None, '#1f1912', squash=.5, rough=.2) for i in range(5)]; x.low = .28; x.set(1.0, 5., .9, .42, lift=.22, tailk=6, die='drop', crouch=.2, lunge=.5); x.done(scans={0: dict(scan='brown_leather', scale=2.4, detail=.6, bump=.003)}, height=1.4, eyes=[[.03, .87, .78], [-.03, .87, .78]], eyeJoint='head', focus=[0, .82, .7], span=2.4, centre=[0, .7, 0])
def entanglement():
    x = Crit('entanglement', (0, .55, 0), 1.); rs = np.random.RandomState(4); [x.ball('body', V3(0, .52, 0)+rs.normal(0, 1, 3)*[.16, .12, .16], rs.uniform(.08, .15), .05) for _ in range(9)]
    for i in range(8): t = np.radians(22.5+45*i); d = V3(np.sin(t), 0, np.cos(t)); q = 1.+.25*(i % 3); x.leg(d*.14+[0, .55, 0], d*.55*q+[0, .95+.2*(i % 2), 0], d*.95*q+[0, .10, 0], d*1.02*q+[0, .02, 0], (.030, .020, .015, .006), pole=d*.4+[0, 1, 0], knob=1.2)
    h = x.skin(.0095, '#3a2418', [('#6a3418', 5, 0, .4, .8), ('#1a1210', 7, .1, .5, .6), ('#7a2a22', 6, .25, .5, .8)], .55, n=.02, nf=8, tris=6000); RU = '#5a3420'; V = [('#8a4a20', 14, 0, .4, .7), ('#2a2622', 20, .2, .5, .6)]; K = dict(mat=2, metal=.55, rough=.6, sub=0)
    def wire(P, j, r=.007, nb=1): # with barbs
        x.horn(P, r, j, RU, V, seg=5, step=.035, **K); C_ = curve(np.array(P, float), step=.09)
        for p in C_[1:-1:nb]: d = rs.normal(0, 1, 3); d = norm(d)*.038; e = norm(rs.normal(0, 1, 3))*.034; x.horn([p-d, p, p+d], [.001, .005, .001], j, '#8a7a6a', V, seg=4, **K); x.horn([p-e, p, p+e], [.001, .005, .001], j, '#8a7a6a', V, seg=4, **K)
    for i in range(13): c = V3(0, .55, 0)+rs.normal(0, .05, 3); a, b_ = [norm(q) for q in rs.normal(0, 1, (2, 3))]; b_ = norm(b_-a*(a @ b_)); R_ = rs.uniform(.24, .50); wire([c+(a*np.cos(t)+b_*np.sin(t))*R_*[1, .72, 1]*(1+.1*np.sin(t*3+i))+[0, .02*t, 0] for t in np.linspace(0, 5.6, 15)], 'body', nb=2)
    for i in range(8):
        A, B, E = [x.J(f'l{i}{q}') for q in 'abc']; F = E+(E-B)*.10*[1, 0, 1]+[0, -.08, 0]
        for P0, P1, j in ((A, B, 'a'), (B, E, 'b')): d = P1-P0; u_ = norm(np.cross(d, [0, 1, .1])); w = norm(np.cross(d, u_)); wire([P0+d*t+(u_*np.cos(t*22)+w*np.sin(t*22))*.036 for t in np.linspace(0, 1, 24)], f'l{i}{j}', .005, 2)
    b = [V3(.10, .50, .20), V3(-.16, .62, .12), V3(.02, .38, -.20)] # who it has kept
    for k, p in enumerate(b[:2]): d = norm(p-[0, .5, 0]+[0, .1, .15]); x.horn([p-d*.1, p+d*.10, p+d*.20], [.036, .030, .026], 'body', '#8a7462', [('#3a2018', 14, 0, .4, .7)], n=.003, nf=20, rough=.45); [x.horn([p+d*.19+np.cross(d, [0, 1, 0])*(q-1.5)*.016, p+d*.25+np.cross(d, [0, 1, 0])*(q-1.5)*.026+[0, .02, 0], p+d*.27+np.cross(d, [0, 1, 0])*(q-1.5)*.026+[0, -.02, 0]], [.010, .009, .006], 'body', '#8a7462', rough=.45, seg=6) for q in range(4)]
    x.eye((0, .60, .24), .050, 'body', '#c8b890', '#1a0a08'); x.eye((-.09, .52, .24), .032, 'body', '#c8b890', '#1a0a08'); x.low = .30; x.set(.5, 1.0, 1.6, 1.1, lift=.18, die='drop', lunge=.5, nl=4, crouch=.05); x.done(res=1024, height=1.2, focus=[0, .55, .15], span=2.4, centre=[0, .55, 0], eyes=[[0, .6, .28], [-.09, .52, .27]], eyeJoint='body')
def steel_beast():
    x = Crit('steel_beast', (0, 1.5, 0), 2.4); Z = 2.4; x.cone('body', (0, 1.55, .75), (0, 1.55, -.75), .42, .45, .1, (1.3, .75, 1))
    for i, (z, a) in enumerate(((.75, 40), (.28, 72), (-.25, 106), (-.75, 140))):
        for sx in (1, -1): t = np.radians(a); d = V3(np.sin(t)*sx, 0, np.cos(t)); o = V3(0, 0, z*.7); x.leg(o+d*.45+[0, 1.45, 0], o+d*1.35+[0, 2.35, 0], o+d*2.0+[0, .32, 0], o+d*2.05+[0, .04, 0], (.13, .10, .075, .05), pole=d*.4+[0, 1, 0], knob=1.5)
    h = x.skin(.026, '#2a2422', [('#4a1c18', 1.4, .0, .4, .8), ('#5a4a40', 2.4, .1, .5, .5)], .35, n=.03, nf=5, tris=6000); M_ = '#4e5650'; V = [('#6a3a1c', 1.6, -.02, .35, .85), ('#23282a', 2.4, .1, .5, .6), ('#8a9088', 4, .3, .5, .5)]; K = dict(mat=2, metal=.75, rough=.5)
    def plate(c, s_, j, r=(0, 0, 0), col=M_): # riveted, and dented by people who were frightened of it
        a, b_, t = np.array(s_)/2; q = [(-a, -b_), (a, -b_), (a*.92, b_), (-a*.92, b_)]; v = np.array([[p[0], p[1], z] for z in (-t, t) for p in q]); m = M(v, np.array([[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])); m = subdiv(m, 2, True); RR = R(*r); m.xf(RR, V3(*c)); h_ = x.add(m, j, col, V, sub=1, n=.03, nf=5, **K); [x.add(ball(V3(*c)+RR @ V3(p[0]*.86, p[1]*.86, t*1.1), .030, 8, 5), j, '#7a827c', sub=0, **K) for p in q]
    plate((0, 2.02, .15), (1.15, 1.1, .07), 'body', (-90, 0, 0)); plate((0, 1.98, -.75), (1.1, .9, .07), 'body', (-110, 0, 0)); plate((0, 1.88, .95), (1.0, .75, .08), 'body', (-48, 0, 0))
    for sx in (1, -1): plate((sx*.62, 1.68, .35), (.95, .62, .06), 'body', (-22, sx*90, 0)); plate((sx*.62, 1.66, -.55), (.9, .60, .06), 'body', (-22, sx*90, 0)); x.horn([(sx*.30, 1.95, -1.05), (sx*.32, 2.45, -1.15), (sx*.34, 2.55, -1.30)], .06, 'body', '#3a2418', V, **K)
    for i in range(8): A, B, E = [x.J(f'l{i}{q}') for q in 'abc']; d = norm((B-A)*[1, 0, 1]); [x.add(tube([P0*.82+P1*.18+[0, .05, 0], P0*.5+P1*.5+[0, .06, 0], P0*.22+P1*.78+[0, .04, 0]], [r_*.8, r_*1.15, r_*.7], 12, squash=.7), f'l{i}{j}', M_, V, n=.01, nf=6, **K) for P0, P1, j, r_ in ((A, B, 'a', .17), (B, E, 'b', .14))]; x.horn([E, E+d*.05+[0, -.2, 0], E+d*.10+[0, -.31, 0]], [.09, .06, .008], f'l{i}c', '#6a6e6a', V, **K)
    x.bone('head', 'body', (0, 1.60, 1.0)) if False else None; f = V3(0, 1.50, 1.12); x.add(ball(f, .30, 26, 16), 'body', '#1a0605', [('#4a1410', 5, 0, .4, .6)], n=.02, nf=5, rough=.2) # what is inside, at the slit
    x.teeth(f+[0, 0, .20], (0, 1, 0), (0, 0, 1), .25, .23, 24, .26, .030, 'body', wild=.3); x.teeth(f+[0, 0, .27], (0, 1, 0), (0, 0, 1), .15, .14, 16, .16, .022, 'body', wild=.3, seed=8); plate((0, 1.86, 1.22), (.8, .22, .06), 'body', (-30, 0, 0)); [x.eye(f+V3(sx*(.12+.09*q), .20-.02*q, .22-.05*q), .045-.008*q, 'body', '#ffb040', emi='#ff9020') for sx in (1, -1) for q in range(3)]
    for i in range(7): a = i*.9; p = V3(np.sin(a)*.45, 2.05, np.cos(a)*.6); x.horn([p, p+[np.sin(a)*.1, .30+.1*(i % 3), .05]], [.025, .012], 'body', '#5a4a3a', V, **K) # shell splinters
    x.low = .30; x.set(1.6, 4.5, 1.5, .8, lift=.20, die='drop', lunge=.4, nl=2, crouch=.1); x.done(res=1024, height=2.4, focus=[0, 1.55, 1.1], span=4.8, centre=[0, 1.2, 0], eyes=[[.12, 1.7, 1.36], [-.12, 1.7, 1.36]], eyeJoint='body', light=('body', V3(0, 1.65, 1.5), '#ffa040', .7, 5))
def memory_lurker():
    x = Crit('memory_lurker', (0, 1.55, 0), .9); x.ball('body', (0, 1.62, 0), .26, .06, (1, .72, 1)).ball('body', (0, 1.74, -.05), .17, .08, (1.1, .7, 1.1)); [x.cone('body', (np.sin(a)*.20, 1.54, np.cos(a)*.20), (np.sin(a)*.32, 1.44, np.cos(a)*.32), .05, .012, .04, (1, .6, 1)) for a in np.linspace(0, 6.28, 13)[:-1]]
    for i in range(6): # long, jointed, hanging
        a = i/6*2*np.pi+.52; d = V3(np.sin(a), 0, np.cos(a)); n = f'arm{i}_'; ps = [d*.10+[0, 1.52, 0], d*.34+[0, 1.34, 0], d*.20+[0, .98, 0], d*.36+[0, .66, 0], d*.16+[0, .34, 0]]; x.chain(n, 'body', ps, [.030, .024, .018, .013, .004], .015); [x.ball(f'{n}{q}', ps[q], [.03, .036, .028, .021][q], .012) for q in range(1, 4)]
    x.dent((0, 1.60, .30), .115, .03); h = x.skin(.0085, '#8a78a8', [('#4a3a6a', 4, 0, .4, .7), ('#c8a8c8', 6, .1, .5, .5), ('#5a2a4a', 8, .2, .5, .6)], .14, n=.006, nf=10, tris=7500); e = V3(0, 1.60, .185); g = x.eye(e, .108, 'body', '#e0d8cc', '#3a1a5a'); tint(g, near(g, e+[0, 0, .108], .040, .030), '#050308', .05); tint(g, sstep(.1, .3, fbm(g.v, 28, 4, 3))*sstep(.05, .10, np.hypot(g.v[:, 0], g.v[:, 1]-e[1]))*.7, '#7a1c2c')
    for a in np.linspace(0, 6.28, 21)[:-1]: d = V3(np.sin(a), np.cos(a), 0); x.horn([e+d*.108+[0, 0, .02], e+d*.140+[0, 0, .075], e+d*.115+[0, 0, .125]], [.008, .005, .001], 'body', '#3a2a4a', seg=5, sub=0, rough=.2) # lashes that close
    x.horn([(0, 1.44, .05), (0, 1.32, .10), (0, 1.22, .20)], [.035, .018, .001], 'body', '#2a1420', rough=.15); arms = [n for n in x.names if n.startswith('arm')]
    x.set(1.2, 4.2, 1.4, .8, fly=.10, lunge=.5, crouch=.1, die='drop'); u_ = lambda c, k, sp=1: [c.add(n, k*(1+.35*int(n[-1]))*s2(c.u, sp, .16*int(n[-1])+.17*int(n[3])), 0, k*s2(c.u, sp, .3+.16*int(n[-1])+.23*int(n[3]))) for n in arms]; [u_(x.C[k], a, b_) for k, a, b_ in (('idle', 7, 2), ('move', 12, 1), ('hunt', 20, 1), ('stunned', 18, 2))]
    a = x.C['attack']; [a.key(n, [(0, (0, 0, 0)), (.25, (0, 0, 0)), (.42, (-38 if int(n[-1]) == 0 else 26, 0, 0)), (.7, (-20, 0, 0)), (1, (0, 0, 0))]) for n in arms]; x.done(height=1.9, focus=[0, 1.6, .15], span=1.9, centre=[0, 1.1, 0], eyes=[[0, 1.6, .29]], eyeJoint='body', flies=True)
def hush():
    x = Crit('hush', (0, .55, 0), 1.3); rs = np.random.RandomState(6); [x.ball('body', V3(0, .55, 0)+rs.normal(0, 1, 3)*[.22, .15, .26], rs.uniform(.16, .30), .16) for _ in range(12)]
    for i in range(8): a = np.radians(22.5+45*i); d = V3(np.sin(a), 0, np.cos(a)); x.leg(d*.30+[0, .50, 0], d*.62+[0, .52+.12*(i % 2), 0], d*.95+[0, .10, 0], d*1.15+[0, .03, 0], (.20, .12, .075, .02), pole=d*.3+[0, 1, 0], knob=.95)
    for i in range(3): x.chain(f'plume{i}_', 'body', [(.18*(i-1), .85, -.05), (.24*(i-1), 1.25, .05), (.30*(i-1), 1.55, .22), (.26*(i-1), 1.72, .45)], [.17, .10, .055, .008], .08)
    h = x.skin(.0155, '#08090a', [('#14171a', 2, 0, .4, .7), ('#02070a', 4, .1, .5, .7)], .10, n=.05, nf=3.4, tris=8000) # where its ears are
    for i in range(16): a = rs.rand()*6.28; e = rs.uniform(-.1, 1.1); d = norm(V3(np.sin(a)*np.cos(e), np.sin(e), np.cos(a)*np.cos(e))); k = np.argmax((h.v-[0, .55, 0]) @ d-9*(np.linalg.norm(h.v-[0, .55, 0], axis=1) > .62)-3*np.linalg.norm(np.cross(h.v-[0, .55, 0], d), axis=1)); p = h.v[k]; r_ = rs.uniform(.035, .075); u_ = norm(np.cross(d, [0, 1, .1])); w = np.cross(d, u_); T = np.linspace(0, 6.284, 17); x.add(tube(p+d*.012+(np.cos(T)[:, None]*u_+np.sin(T)[:, None]*w*1.5)*r_, .016, 8), 'body', '#1c1e22', [('#4a3038', 9, .1, .5, .7)], rough=.12); tint(h, near(h, p, r_*1.4, r_*.7), '#000000', 1.)
    for i in range(20): a = rs.rand()*6.28; p = V3(np.sin(a)*.45, .32+.2*rs.rand(), np.cos(a)*.48); x.horn([p, p-[0, .14, 0], p-[0, .24+.05*rs.rand(), 0]], [.02, .011, .002], 'body', '#060708', rough=.05, seg=6, sub=0)
    x.low = .20; x.set(.9, 3.4, 1.8, 1.0, lift=.10, die='drop', duty=.7, nl=3, lunge=.6, crouch=.25); P = [n for n in x.names if n.startswith('plume')]; [[x.C[k].add(n, a*s2(x.C[k].u, 1, .2*int(n[-1])+.3*int(n[5])), 0, a*s2(x.C[k].u, 1, .4+.2*int(n[-1])+.3*int(n[5]))) for n in P] for k, a in (('idle', 9), ('move', 14), ('hunt', 20), ('stunned', 22))]; a = x.C['attack']; [a.key(n, [(0, (0, 0, 0)), (.25, (-16, 0, 0)), (.42, (42, 0, 0)), (.65, (24, 0, 0)), (1, (0, 0, 0))]) for n in P]; x.done(scans={0: dict(scan='leather_white', scale=2, detail=.3, bump=.002)}, height=1.5, focus=[0, .75, .1], span=2.4, centre=[0, .75, 0])
def eel(name, C, size, pts, rs, k=.05, sq=(1, 1, 1)):
    x = Crit(name, C, size); x.tail = x.chain('t', 'body', pts, rs, k, sq); return x
def collagen_leviathan():
    N = 11; x = eel('collagen_leviathan', (0, .95, 1.6), 1.8, [(0, .95+.10*np.sin(i*.9), 1.3-.62*i) for i in range(N)], list(np.linspace(.26, .05, N)), .08, (.8, 1.1, 1)); x.bone('neck', 'body', (0, .98, 1.8)).bone('head', 'neck', (0, 1.02, 2.2)).bone('jaw', 'head', (0, .88, 2.28)); x.cone('body', (0, .95, 1.3), (0, .98, 1.8), .26, .24, .08, (.8, 1.1, 1)).cone('neck', (0, .98, 1.8), (0, 1.03, 2.2), .24, .23, .08).cone('head', (0, 1.06, 2.25), (0, 1.02, 3.05), .215, .085, .07, (.85, .85, 1)).cone('jaw', (0, .80, 2.28), (0, .76, 3.0), .12, .06, .04, (1, .6, 1)); [x.dent((sx*.20, 1.13, 2.42), .085, .03) for sx in (1, -1)]
    h = x.skin(.022, '#b8a684', [('#6a4a34', 1.4, 0, .4, .7), ('#e0d4b4', 2.2, .1, .5, .5), ('#7a2f26', 2.8, .18, .45, .8), ('#3a2c22', 5, .2, .5, .6)], .25, n=.035, nf=4, tris=7500); open_ = sstep(.05, .25, fbm(h.v, 1.3, 4, 12)); h.disp(-.05*open_); tint(h, open_*.85, '#4a1c18', .15)
    B = '#d8ccaa'; BV = [('#6a5434', 5, 0, .4, .6)]
    for i in range(N-1):
        for q in (0, .5): z = 1.3-.62*(i+q); r = np.interp(i+q, [0, N-1], [.29, .06]); j = f't{min(i, N-2)}'; y = .95+.10*np.sin((i+q)*.9); [x.horn([(0, y+r*1.15, z), (sx*r*.95, y+r*.55, z-.02), (sx*r*1.10, y-r*.35, z+.02), (sx*r*.65, y-r*1.15, z+.08)], [.022, .026, .020, .006], j, B, BV, rough=.35, sub=1) for sx in (1, -1)]; x.horn([(0, y+r*1.0, z), (0, y+r*1.25+.16*np.sin(np.pi*(i+1)/N), z-.12)], [.035, .006], j, B, BV, squash=.4)
    x.teeth((0, .99, 2.75), (0, 0, 1), (0, -1, 0), .12, .33, 30, .15, .015, 'head', -2.3, 2.3, inward=.05, wild=.3); x.teeth((0, .84, 2.72), (0, 0, 1), (0, 1, 0), .11, .31, 26, .13, .014, 'jaw', -2.3, 2.3, inward=.05, wild=.3); rs = np.random.RandomState(3)
    for i in range(18): z = rs.uniform(-3.5, 2.2); a = rs.rand()*6.28; r = np.interp(z, [-4.5, 1.6], [.10, .26]); p = V3(np.sin(a)*r, .92+np.cos(a)*r, z); x.horn([p, p+[0, -.18, -.15], p+[rs.normal(0, .06), -.38-.2*rs.rand(), -.30]], [.022, .012, .002], None, '#c8b494', rough=.12, squash=.3) # gristle
    x.low = .16; x.set(1.6, 4.6, 1.8, .9, tailk=9, die='drop', jaw=26, lunge=.6, crouch=.1, fly=.04); x.done(res=1024, height=1.7, length=8, focus=[0, .98, 2.5], span=6.6, centre=[0, .9, -.6])
def the_long_one():
    N = 13; x = eel('the_long_one', (0, .70, 1.4), 1.5, [(0, .70, 1.0-.62*i) for i in range(N)], [.36]*(N-2)+[.30, .10], .05); x.bone('neck', 'body', (0, .72, 1.7)).bone('head', 'neck', (0, .78, 2.2)).bone('jaw', 'head', (0, .66, 2.35)).bone('lamp', 'head', (0, 1.02, 2.5)); x.cone('body', (0, .70, 1.0), (0, .72, 1.7), .36, .36, .05).cone('neck', (0, .72, 1.7), (0, .78, 2.2), .36, .345, .05).cone('head', (0, .80, 2.2), (0, .80, 2.75), .345, .27, .05); x.dent((0, .72, 3.05), .30, .02); x.dent((0, .72, 2.78), .22, .03)
    h = x.skin(.024, '#1c2422', [('#0a0e0e', 1.2, 0, .4, .7), ('#3a4844', 2, .15, .5, .4), ('#6a6a5c', 1.6, .3, .5, .5)], .07, n=.010, nf=3, tris=7500); rg = .5+.5*np.sin(h.v[:, 2]*21); h.disp(.010*rg); d = np.hypot(h.v[:, 0], h.v[:, 1]-.72); tint(h, sstep(2.55, 2.75, h.v[:, 2])*sstep(.27, .20, d), '#3a0c10', .08)
    for q in range(4): x.teeth((0, .72, 2.90-.075*q), (0, 1, 0), (0, 0, 1), .235-.022*q, .235-.022*q, 30-3*q, .11, .011, 'head', wild=.15, inward=1.2, seed=q+1)
    x.horn([(0, 1.10, 2.35), (0, 1.55, 2.55), (.02, 1.62, 2.95), (.03, 1.42, 3.22)], [.045, .026, .016, .012], 'lamp', '#26302e', rough=.1); x.add(ball(V3(.03, 1.38, 3.25), .062, 16, 10), 'lamp', '#f4f0d8', emi='#fff2c8'); x.horn([(.03, 1.40, 3.23), (.10, 1.33, 3.24), (.09, 1.24, 3.25), (.03, 1.21, 3.25), (-.03, 1.24, 3.25), (-.04, 1.33, 3.24)], [.02, .012, .012, .013, .012, .010], 'lamp', '#8a7464', rough=.4) # in what was a hand
    for i in range(9): [x.add(ball(V3(sx*.34, .72+.05*np.sin(i*2), 1.9-.7*i), .040, 12, 8), 'body' if i < 1 else f't{min(int((1.0-(1.9-.7*i))/.62), N-2)}', '#8a9a90', rough=.05) for sx in (1, -1)]
    x.low = .34; x.set(1.5, 4.8, 2.0, 1.0, tailk=7, die='drop', jaw=0, lunge=.7, crouch=.15, fly=.03); [x.C[k].add('lamp', a*s2(x.C[k].u, 1, .3), a*s2(x.C[k].u, 1), 0) for k, a in (('idle', 6), ('move', 9), ('hunt', 12))]; x.done(estrength=4., res=1024, height=1.7, length=10, focus=[0, .85, 2.7], span=7.4, centre=[0, .7, -.9], light=('lamp', V3(.03, 1.38, 3.3), '#fff0c8', .9, 6))
def biting_balloon():
    x = Crit('biting_balloon', (0, 1.05, 0), .7); x.ball('body', (0, 1.05, 0), .26, .05, (.62, 1.0, 1.15)); x.bone('jaw', 'body', (0, 1.0, .02)); x.tail = x.chain('t', 'body', [(0, 1.05, -.26), (0, 1.05, -.40), (0, 1.05, -.52)], [.07, .05, .06], .03, (.4, 1.5, 1)); [x.cone('t1', (0, 1.05, -.46), (0, 1.05+s_*.20, -.66), .05, .018, .03, (.35, 1, 1)) for s_ in (1, -1)]; x.cone('body', (0, 1.28, .02), (0, 1.42, -.16), .06, .02, .04, (.35, 1, 1))
    h = x.skin(.0068, '#b8242a', [('#5a0c12', 5, 0, .4, .5), ('#e05a50', 7, .1, .5, .4)], .10, n=.004, nf=9); h.disp(.005*np.abs(np.sin(np.arctan2(h.v[:, 1]-1.05, h.v[:, 2])*17))*sstep(.03, .0, np.abs(h.v[:, 0]))); st = np.sin(h.v[:, 2]*34+np.cos(h.v[:, 1]*20)*1.2) > .55; tint(h, st*(h.v[:, 2] < .08)*.9, '#d8a83a', .12)
    m = V3(0, 1.0, .235); e = ball([0, 0, 0], 1., 26, 14); e.v = e.v*[.115, .125, .10]; x.add(e.xf(np.eye(3), m), 'body', '#1a0306', rough=.1); x.teeth(m+[0, 0, .05], (0, 1, 0), (0, 0, 1), .100, .110, 24, .070, .0085, 'body', col='#e0d8c0', wild=.25); x.teeth(m+[0, 0, .02], (0, 1, 0), (0, 0, 1), .072, .080, 18, .055, .007, 'body', col='#c8b890', wild=.25, seed=9); T = np.linspace(0, 6.284, 25); x.add(tube(m+np.stack([np.sin(T)*.120, np.cos(T)*.130, .055+0*T], 1), .018, 9), 'body', '#7a1418', rough=.12)
    for sx in (1, -1): x.add(ball(V3(sx*.128, 1.18, .115), .056, 18, 12).xf(np.eye(3), (0, 0, 0)), 'body', '#f0ece0', rough=.08); x.eye((sx*.158, 1.185, .145), .028, 'body', '#0a0606', look=(sx, 0, .6)); x.horn([(sx*.15, 1.0, -.02), (sx*.26, .96, -.10), (sx*.30, .92, -.22)], [.055, .045, .012], 'body', '#d8a83a', squash=.2, rough=.1)
    x.horn([(0, .80, .0), (.02, .55, .02), (-.03, .32, -.02), (.02, .12, .03)], .0045, 'body', '#d8d0c0', seg=5, sub=0); x.horn([(.02, .13, .03), (.03, .07, .05), (.0, .035, .04)], [.012, .02, .012], 'body', '#7a5a4a', rough=.5); x.set(.8, 3.6, 1.0, .5, fly=.08, tailk=20, die='drop', lunge=.6, crouch=.1); x.low = .28; x.done(scans={0: dict(scan='leather_white', scale=2, detail=.1, bump=.0004)}, height=1.45, focus=[0, 1.05, .15], span=1.1, centre=[0, 1.0, -.1], eyes=[[.15, 1.18, .16], [-.15, 1.18, .16]], eyeJoint='body', flies=True)
def flyer(x, y, root, span, chord, sweep, tear, n=9, m=6, z0=0., droop=.05, k=1, nm='w', seed=1):
    """wing pair k: rows from the shoulder outwards"""
    rs = np.random.RandomState(seed); G = []
    for sx, sd in ((1, 'l'), (-1, 'r')):
        x.bone(f'{nm}{k}_{sd}', 'body', (sx*root, y, z0)); P = []
        for i in range(n):
            t = i/(n-1); c = chord*(np.sin(np.pi*min(t*.86+.12, 1))**.6); le = z0+chord*.45+sweep*t*span; P.append([(sx*(root+span*t), y+span*(.06*np.sin(t*3)-droop*t*t), le-c*q/(m-1)-tear*(q == m-1)*((i*7) % 5)/4*c) for q in range(m)])
        G.append((f'{nm}{k}_{sd}', P if sx > 0 else [r[::-1] for r in P]))
    return G
def kitchen_moth():
    x = Crit('kitchen_moth', (0, 2.6, 0), 4.); x.cone('body', (0, 2.62, .70), (0, 2.6, .0), .42, .46, .2).cone('body', (0, 2.6, -.1), (0, 2.45, -1.9), .44, .13, .2); x.bone('neck', 'body', (0, 2.62, 1.0)).bone('head', 'neck', (0, 2.60, 1.2)); x.ball('head', (0, 2.62, 1.32), .33, .1)
    x.tail = [];
    for i, z in enumerate((.6, .15, -.3)):
        for sx in (1, -1): a = f'k{i}{"l" if sx > 0 else "r"}'; x.chain(a+'_', 'body', [(sx*.28, 2.3, z), (sx*.75, 2.0, z+.15), (sx*.85, 1.45, z-.1), (sx*.80, 1.0, z+.05)], [.08, .06, .045, .015], .05)
    x.skin(.05, '#8a7458', [('#4a3a28', .8, 0, .4, .7), ('#c8b490', 1.2, .1, .5, .5)], .85, n=.06, nf=6, tris=6000); W = [*flyer(x, 2.85, .25, 3.9, 2.3, .06, .10, k=0, z0=.55, seed=2), *flyer(x, 2.72, .25, 2.7, 1.9, -.22, .22, k=1, z0=-.45, seed=3)]; x.wings = [('w0_l', 'w0_r', 1.), ('w1_l', 'w1_r', .85)]; x.sk = Skel(x.names, x.par, x.pos); x.segs and None
    for q in x.parts: q[0].a['w'] = np.pad(q[0].a['w'], ((0, 0), (0, len(x.names)-q[0].a['w'].shape[1])))
    for n, P in W:
        h = x.wing(n, 'body', None, P, '#a8906a', [('#5a4630', .7, 0, .4, .7), ('#d8c8a0', 1.1, .1, .5, .5), ('#3a2c20', 2.2, .2, .5, .6)], thick=.03, n_=.02, rough=.9); s_ = 1 if n.endswith('l') else -1
        if n.startswith('w0'): c = V3(s_*2.3, 0, .55); d = np.hypot(h.v[:, 0]-c[0], h.v[:, 2]-c[2]); tint(h, sstep(.62, .54, d), '#1a120c'); tint(h, sstep(.46, .40, d), '#c89a3a'); tint(h, sstep(.24, .19, d), '#050404'); tint(h, sstep(.60, .56, np.abs(d-.78)+.50)*.6, '#e0d4b8') # it watches with these
        else: tint(h, sstep(.2, .5, np.abs(np.sin(h.v[:, 0]*3+h.v[:, 2]*4)))*.35, '#2c2018')
    for sx in (1, -1): x.eye((sx*.24, 2.68, 1.48), .19, 'head', '#1a0a08', '#8a3a20', look=(sx*.6, .1, .7)); x.horn([(sx*.12, 2.90, 1.42), (sx*.55, 3.35, 1.95), (sx*1.05, 3.40, 2.55)], [.04, .03, .008], 'head', '#6a563c', rough=.8); [x.horn([V3(sx*(.12+.93*t), 2.9+.5*np.sin(t*1.9), 1.42+1.13*t), V3(sx*(.12+.93*t)+sx*.16, 2.9+.5*np.sin(t*1.9)-.16, 1.42+1.13*t+.10)], [.012, .003], 'head', '#6a563c', seg=4, sub=0) for t in np.linspace(.15, .95, 11)]
    x.teeth((0, 2.44, 1.52), (0, 1, 0), (0, -.35, 1), .13, .10, 16, .16, .018, 'head', wild=.4); x.horn([(0, 2.42, 1.55), (0, 2.05, 1.95), (0, 1.75, 1.75), (0, 1.92, 1.55)], [.045, .035, .025, .008], 'head', '#3a2418', rough=.2)
    x.mane(lambda m: (m.v[:, 2] > -.6)*(np.abs(m.v[:, 0]) < .6)*(m.v[:, 1] > 2.2)*1., 420, .60, .16, lambda p, n: V3(0, -.2, -.7), '#a8946c', lift=.9); x.low = .16; x.set(1.6, 4., .9, .6, fly=.20, flap=30, beats=2, dihedral=10, die='drop', lunge=.3, crouch=.05); x.done(res=1024, height=3.2, focus=[0, 2.6, 1.4], span=7.6, centre=[0, 2.4, 0], eyes=[[.24, 2.68, 1.6], [-.24, 2.68, 1.6]], eyeJoint='head', flies=True)
def curabitur_bird():
    x = Crit('curabitur_bird', (0, 1.45, 0), .6); x.cone('body', (0, 1.47, .10), (0, 1.42, -.20), .085, .035, .04); x.bone('neck', 'body', (0, 1.52, .15)).bone('head', 'neck', (0, 1.60, .22)); x.cone('neck', (0, 1.50, .13), (0, 1.60, .22), .045, .030).ball('head', (0, 1.625, .245), .050, .02, (.9, .9, 1.2)); [x.chain(f'k{q}_', 'body', [(sx*.035, 1.39, -.02), (sx*.05, 1.28, .03), (sx*.05, 1.18, -.02)], [.014, .010, .006], .01) for q, sx in ((0, 1), (1, -1))]
    x.skin(.0045, '#8a6a34', [('#4a3414', 9, 0, .4, .6), ('#d8b468', 14, .1, .5, .5)], .7, n=.004, nf=14, tris=4000); W = [*flyer(x, 1.51, .04, .46, .24, -.15, .30, k=0, z0=.02, seed=4), *flyer(x, 1.48, .04, .34, .22, -.5, .40, k=1, z0=-.10, seed=5)]; x.wings = [('w0_l', 'w0_r', 1.), ('w1_l', 'w1_r', .8)]; x.sk = Skel(x.names, x.par, x.pos)
    for q in x.parts: q[0].a['w'] = np.pad(q[0].a['w'], ((0, 0), (0, len(x.names)-q[0].a['w'].shape[1])))
    for n, P in W: h = x.wing(n, 'body', None, P, '#e0a838', [('#7a4a10', 7, 0, .4, .7), ('#ffe8a0', 10, .1, .5, .6)], thick=.004, n_=.003, emi='#ffb838'); v = np.abs(np.sin(h.v[:, 0]*70+h.v[:, 2]*22)); h.a['Emi'] = h.a['Emi']*(.10+.5*sstep(.75, .98, v))[:, None]; tint(h, sstep(.9, .99, v)*.6, '#4a2a08')
    b = V3(0, 1.605, .30) # no eyes: a beak in four parts
    for i in range(4): a = i*np.pi/2+.785; d = V3(np.sin(a), np.cos(a), 0); x.horn([b+d*.022, b+d*.050+[0, 0, .055], b+d*.012+[0, 0, .125]], [.018, .013, .001], 'head', '#2a1a0c', squash=.55, rough=.15)
    x.add(ball(b+[0, 0, .015], .024, 12, 8), 'head', '#ffcc60', emi='#ffb030'); x.eye; x.mane(lambda m: (m.v[:, 1] > 1.42)*1., 160, .09, .022, lambda p, n: V3(0, -.2, -1), '#a8843c', lift=.7, seg=2); x.low = .10; x.set(1.2, 3.2, .5, .34, fly=.05, flap=38, beats=2, dihedral=12, die='drop', lunge=.4, crouch=.05); x.done(estrength=1.6, res=512, height=1.7, focus=[0, 1.58, .2], span=1.15, centre=[0, 1.42, 0], flies=True, light=('body', V3(0, 1.45, .1), '#ffc050', .5, 4))
def pruina():
    x = Crit('pruina', (0, 2.2, 0), 3.); x.cone('body', (0, 2.45, .30), (0, 2.1, -.2), .34, .28, .15, (1, 1.05, .9)).cone('body', (0, 2.1, -.2), (0, 1.25, -.85), .25, .07, .12); x.bone('neck', 'body', (0, 2.70, .42)).bone('head', 'neck', (0, 3.0, .62)).bone('jaw', 'head', (0, 2.93, .72)); x.cone('neck', (0, 2.62, .36), (0, 3.0, .62), .17, .13, .08).cone('head', (0, 3.04, .66), (0, 2.96, 1.18), .16, .05, .06, (1, .9, 1)).cone('jaw', (0, 2.90, .72), (0, 2.82, 1.08), .06, .03, .03)
    for q, sx in ((0, 1), (1, -1)): # drills
        x.chain(f'arm{q}_', 'body', [(sx*.32, 2.55, .32), (sx*.75, 2.30, .60), (sx*.70, 1.75, 1.05), (sx*.55, 1.35, 1.25)], [.13, .09, .075, .06], .06); x.chain(f'k{q}_', 'body', [(sx*.16, 1.95, -.2), (sx*.32, 1.35, .05), (sx*.28, .70, -.20), (sx*.30, .10, .05)], [.15, .09, .06, .045], .06)
    h = x.skin(.036, '#7a94a4', [('#2c3c4a', 1, 0, .4, .7), ('#c8dce4', 1.8, .05, .45, .7), ('#4a3a4a', 2.4, .2, .5, .6)], .3, n=.05, nf=6, tris=7500); W = [*flyer(x, 2.72, .25, 2.7, 1.5, -.10, .30, k=0, z0=.0, seed=6, droop=.10), *flyer(x, 2.5, .22, 2.0, 1.3, -.40, .40, k=1, z0=-.35, seed=7, droop=.12)]; x.wings = [('w0_l', 'w0_r', 1.), ('w1_l', 'w1_r', .85)]; x.sk = Skel(x.names, x.par, x.pos)
    for q in x.parts: q[0].a['w'] = np.pad(q[0].a['w'], ((0, 0), (0, len(x.names)-q[0].a['w'].shape[1])))
    for n, P in W: h2 = x.wing(n, 'body', None, P, '#8aa4b4', [('#3a4c5c', .9, 0, .4, .7), ('#e0ecf0', 1.6, .1, .5, .6)], thick=.018, n_=.02, rough=.2); v = np.abs(np.sin(h2.v[:, 0]*7+h2.v[:, 2]*5)); tint(h2, sstep(.9, .985, v)*.8, '#1c2830')
    for q, sx in ((0, 1), (1, -1)):
        p = V3(sx*.55, 1.35, 1.25); T = np.linspace(0, 1, 34); ax = norm(V3(-sx*.10, -.8, .55)); u_ = norm(np.cross(ax, [0, 0, 1])); w = np.cross(ax, u_); x.horn([p+ax*t*.75 for t in (0, .5, 1)], [.075, .05, .004], f'arm{q}_2', '#c8d4d8', rough=.12, mat=2, metal=.2); x.horn([p+ax*t*.72+(u_*np.cos(t*26)+w*np.sin(t*26))*(.10*(1-t)+.012) for t in T], [.022*(1-.7*t) for t in T], f'arm{q}_2', '#e0eaec', rough=.1, seg=6, step=.03, mat=2, metal=.2); [x.horn([(sx*.30+(k-1)*.07, .10, .05), (sx*.30+(k-1)*.12, .07, .25), (sx*.30+(k-1)*.12, .0, .36)], [.035, .024, .003], f'k{q}_2', '#c8d4d8', rough=.15) for k in range(3)]
    for sx in (1, -1): x.eye((sx*.125, 3.10, .84), .085, 'head', '#e8f4ff', '#0a1820', emi='#5a98b8', look=(sx*.7, .2, .7)); [x.horn([(sx*(.05+.04*q), 3.16, .60-.05*q), (sx*(.16+.12*q), 3.50+.05*q, .45-.1*q), (sx*(.20+.18*q), 3.78-.08*q, .20-.2*q)], [.035, .022, .003], 'head', '#d8e4e8', rough=.12) for q in range(3)]
    x.teeth((0, 2.955, .98), (0, 0, 1), (0, -1, 0), .065, .20, 20, .10, .010, 'head', -2.2, 2.2, inward=.05, col='#e0e8e8'); x.teeth((0, 2.90, .95), (0, 0, 1), (0, 1, 0), .05, .17, 16, .08, .009, 'jaw', -2.2, 2.2, inward=.05, col='#e0e8e8'); rs = np.random.RandomState(2)
    for i in range(24): a = rs.normal(0, .8); t = rs.rand(); p = V3(np.sin(a)*.26, 2.62-.5*t, .20-.55*t)*[1, 1, 1]+[0, 0, -.12*np.cos(a)]; x.horn([p, p+[np.sin(a)*.10, .06, -.25], p+[np.sin(a)*.13, -.02, -.48]], [.035, .02, .002], None, '#d8e8ee', rough=.08, seg=5, sub=0)
    x.mane(lambda m: sstep(2.3, 2.6, m.v[:, 1])*(m.v[:, 1] < 2.95)*1., 260, .42, .10, lambda p, n: V3(0, -.7, -.3), '#c8d8de', lift=.7); x.low = .10; x.set(1.8, 5.2, 1.2, .7, fly=.14, flap=30, beats=2, dihedral=12, die='drop', lunge=.35, crouch=.08, jaw=26); A = [n for n in x.names if n.startswith('arm')]; a = x.C['attack']; [a.key(n, [(0, (0, 0, 0)), (.25, (-46, 0, 0)), (.42, (30, 0, 0)), (.65, (14, 0, 0)), (1, (0, 0, 0))]) for n in A if n.endswith('_0')]; x.done(res=1024, height=3.6, focus=[0, 3.0, .8], span=5.6, centre=[0, 2.0, 0], eyes=[[.125, 3.1, .92], [-.125, 3.1, .92]], eyeJoint='head', flies=True, light=('head', V3(0, 3.1, 1.1), '#9ad0e8', .5, 4))
if __name__ == '__main__':
    import time, traceback
    for n in sys.argv[1:]:
        t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True) if 'reset' not in globals() else reset()
        try: globals()[n](); print('== ok', n, f'{time.time()-t:.0f}s', flush=True)
        except Exception: traceback.print_exc(); print('== FAILED', n, flush=True)
