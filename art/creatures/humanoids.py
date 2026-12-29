"""Everything built on a human base. python3 humanoids.py <name> ..."""
import sys
from lib.common import *
SK = lambda **k: surface('skin', k.pop('scan', 'leather_white'), k.pop('scale', 3.2), k.pop('detail', .6), k.pop('bump', .0022), **{**dict(spots=.2, micro=.0002, hue=.1), **k})
def wt(b, m, *ns): return sum(m.a['w'][:, b.ix(n)] for n in ns)
def lr(*ns): return [f'{n}_{s}' for n in ns for s in 'lr']
HEADW = ('head', 'jaw'); HAND = lr('hand', 'thumb1', 'thumb2', 'index1', 'index2', 'fingers1', 'fingers2'); FOOT = lr('foot', 'toe')
def hd(b): o = b.j[b.ix('head')]; X = b.R['head']; return o, X, (lambda x, y, z: o+X @ np.array([x, y, z])), (lambda v: (v-o) @ X)
def faceless(b, body, r=.098, keep=0.0):
    o, X, P, Q = hd(b); q = Q(body.v); k = b.j[b.ix('head')]; sc = (b.m.v[:13380][:, 1].max()-o[1])/.15; mask = (wt(b, body, *HEADW) > .3) & (np.linalg.norm((q-np.array([0, .045, .085])*sc)/[.9, 1.12, 1.15], axis=1) < r*sc); old = body.v.copy(); body.membrane(mask); body.v = body.v*(1-keep)+old*keep; return mask
def follow(hi, lo, it=2): s = hi.copy().smooth(it); _, i = cKDTree(hi.v).query(lo.v); lo.v = s.v[i]*.6+lo.v*.4; return lo
def wear(b, region, off=.012, sim=30, cut=None, pin=None, stiff=8, bend=.3, src='helper-tights', inflate_=None, levels=2, coll=None, **kw):
    """garment from the base mesh's clothing helper: offset, let it settle on the body, thicken by subdividing. region: weight predicate"""
    t = b.part(src); t = t.keepv(region(t)); t.disp(np.full(len(t.v), off) if inflate_ is None else inflate_(t)); t = subdiv(t, 1)
    if sim: a = t.a; t = drape(t, coll or b.part(), sim, pin=None if pin is None else pin(t), stiff=stiff, bend=bend, **kw); t.a = a
    h = subdiv(t, 1); h.a['rest'] = h.v.copy(); return t, h
def rests(*ms):
    for m in ms: m.a['rest'] = m.v.copy()
def solid(parts, sk, names=None): return parts
def teeth_row(b, sk, col='#8d7a55', n=(16, 14), L=.014, seed=1, wob=.1, lift=.004):
    out = []; rs = np.random.RandomState(seed)
    for grp, jn, k_, sg in (('helper-upper-teeth', 'head', n[0], 1), ('helper-lower-teeth', 'jaw', n[1], -1)):
        P, O, U = arch(b, grp, k_, .001)
        for k in range(k_): t = place(tooth(.0043, L*rs.uniform(.7, 1.2), .6, 7), P[k]+U*sg*lift, -U*sg+rs.normal(0, wob, 3), O[k]); one(t, sk.names, jn); rests(t); paint(t, col, [('#4a3520', 60, 0, .4, .6)], .35, .05, k); out.append(t)
    return out
def eyes(b, sk, col='#0b0908', r=.0125, glint=None, rough=.1, dz=0): 
    o, X, P, Q = hd(b); out = []
    for sx, g in ((-1, 'helper-l-eye'), (1, 'helper-r-eye')): c = b.part(g).v.mean(0); e = ball(c+X[:, 2]*dz, r, 12, 8); one(e, sk.names, 'head'); rests(e); paint(e, col, rough=rough, rvar=0); out.append(e); (glint and tint(e, near(e, c+X[:, 2]*(dz+r), r*.6), glint, rough))
    return out
def go(name, parts, mats, b, sk, clips, ents, cut=None, **k):
    """parts: [(low, high, material index)]"""
    for l, h, i in parts: h.mat[:] = i; l.mat[:] = 0; l.a.setdefault('rest', l.v.copy()); [l.a.pop(x, None) for x in ('Col', 'Rgh', 'Emi', 'Mtl', 'M2')]
    H = join([p[1] for p in parts]); L = join([p[0] for p in parts]); o, X, P, Q = hd(b); return finish(name, L, H, mats, sk, clips, ents, eyes=[rnd(b.part(g).v.mean(0)) for g in ('helper-l-eye', 'helper-r-eye')], eyeJoint='head', focus=rnd(o+[0, -.05, 0]), height=round(float(b.m.v[:13380][:, 1].max()), 2), **k)
def arms_down(b, a=22, fwd=0, elbow=12, len_=None, thick=None, extra=None):
    """rest the arms near the sides in the bind pose"""
    r = {}
    for s, g in (('l', 1), ('r', -1)): r[f'upperarm_{s}'] = rot(-fwd, 0, -g*a); r[f'forearm_{s}'] = rot(-elbow, 0, 0)
    r.update(extra or {}); return b.repose(r, len_, thick).ground()

def faceling(hostile=False):
    b = Body(macro('male', 'old' if hostile else 'young', 'averagemuscle', 'averageweight'), 1.78); arms_down(b, 14, elbow=6); sk = sk_of(b); body = b.part(); faceless(b, body, .1, 0.0); hi = subdiv(body, 2); o, X, P, Q = hd(b); S = lambda pts, r, h, **k: hi.stroke([P(*p) for p in pts], r, h, **k)
    for sx in (-1, 1): hi.disp(-.0075*near(hi, P(sx*.033, .066, .115), .032)); S([(sx*.012, .092, .125), (sx*.05, .086, .105)], .013, .004); S([(sx*.018, .064, .12), (sx*.047, .062, .108)], .005, .0022, taper=.3)
    S([(0, .085, .125), (0, .055, .133), (0, .034, .138)], [.010, .014, .017], [.003, .008, .012]); S([(-.026, .004, .115), (0, .001, .128), (.026, .004, .115)], .009, -.0035, taper=.3)
    if hostile: # something behind the skin is trying to open
        for k in range(5): S([(-.03+.015*k, .016+.004*(k % 2), .12), (-.032+.016*k, -.016, .115)], .004, .0025, taper=.3)
    lo = follow(hi, decimate(body, 6200)); rests(hi); paint(hi, '#a98672' if not hostile else '#8d7468', [('#7d4f42', 7, .05, .4, .45), ('#c2a48e', 5, .1, .4, .4), ('#6b5a5c', 13, .2, .45, .35)], .5, .06, 2); q = Q(hi.v)
    for p, r, c, k in (((0, .034, .14), .03, '#96594b', .5), ((.05, .02, .09), .045, '#a3604f', .35), ((-.05, .02, .09), .045, '#a3604f', .35), ((.033, .066, .115), .03, '#6d4a44', .55), ((-.033, .066, .115), .03, '#6d4a44', .55), ((0, .002, .122), .026, '#7a4540', .5)): tint(hi, near(hi, P(*p), r)*k, c)
    scalp = wt(b, hi, 'head')*np.clip(sstep(.095, .125, q[:, 1])+sstep(.02, -.01, q[:, 2])*sstep(-.02, .02, q[:, 1]), 0, 1); tint(hi, scalp*.75, '#2b211a', .8)
    hands = wt(b, hi, *HAND)
    if hostile: tint(hi, hands*sstep(-.25, .15, fbm(hi.v, 16, 4, 9))*.9, '#3a0f0b', .32); tint(hi, near(hi, P(0, -.02, .1), .09)*sstep(0, .3, fbm(hi.v, 24, 4, 4))*.7, '#3f1410', .35)
    sh = lambda t: (wt(b, t, 'chest', 'spine', 'neck', *lr('shoulder', 'upperarm', 'forearm'))+wt(b, t, 'hips')*(t.v[:, 1] > b.j[b.ix('hips')][1]-.05) > .5) & (t.v[:, 1] < b.j[b.ix('neck')][1]+.035) & (wt(b, t, *lr('hand')) < .45)
    top = wear(b, sh, .017, 26, pin=lambda t: sstep(b.j[b.ix('neck')][1]-.03, b.j[b.ix('neck')][1]+.02, t.v[:, 1])); hp = b.j[b.ix('hips')][1]
    tr = wear(b, lambda t: (wt(b, t, 'hips', 'spine', *lr('thigh', 'shin'))+wt(b, t, *lr('foot'))*(t.v[:, 1] > .075) > .5) & (t.v[:, 1] < hp+.08) & (t.v[:, 1] > .055), .016, 26, pin=lambda t: sstep(hp, hp+.06, t.v[:, 1]))
    t = b.part('helper-tights'); shoe = t.keepv((wt(b, t, *FOOT) > .5) & (t.v[:, 1] < .1)); shoe.smooth(3).disp(np.full(len(shoe.v), .008)); shoe.v[:, 1] = np.maximum(shoe.v[:, 1], .0); shh = subdiv(shoe, 2)
    for m in (shh,): paint(m, '#2a1d15', [('#0f0b09', 9, 0, .4, .6)], .38, .1, 6); rests(m); tint(m, (m.v[:, 1] < .016)*1., '#120e0c', .8)
    w = top[1]; paint(w, '#5b4a33' if not hostile else '#4a443c', [('#3b3020', 5, .05, .45, .5)], .92, .04, 7); front = sstep(.012, .006, np.abs(w.v[:, 0]))*(w.n()[:, 2] > .3); w.disp(.0035*sstep(.022, .015, np.abs(w.v[:, 0]))*(w.n()[:, 2] > .3)); tint(w, front*.6, '#2b2217'); hem = b.j[b.ix('hips')][1]-.05
    vy = (b.j[b.ix('neck')][1]-w.v[:, 1]); vee = (w.v[:, 2] > 0)*sstep(.0, .012, .105-np.abs(w.v[:, 0])*1.7-vy); tint(w, vee, '#b7ad98', .8); w.disp(-.004*vee)
    for k in range(5): c = w.v[(np.abs(w.v[:, 0]) < .01) & (w.v[:, 2] > 0) & (np.abs(w.v[:, 1]-(b.j[b.ix('neck')][1]-.17-k*.085)) < .01)]; len(c) and tint(w, near(w, c.mean(0), .009, .006), '#1d150f', .3)
    w.a['M2'] = vee; tw = tr[1]; paint(tw, '#33323a' if not hostile else '#2b2a2c', [('#22211f', 4, .05, .45, .5)], .88, .04, 8)
    for m in (w, tw): d = sstep(.35, .0, m.v[:, 1]); tint(m, d*.5*sstep(-.2, .3, fbm(m.v, 8, 4, 2)), '#4d4335')
    if hostile:
        for m, c, k in ((w, (0, 1.2, .15), .42), (w, (.25, .95, .1), .3), (tw, (.12, .75, .1), .25)): tint(m, near(m, c, k)*sstep(-.02, .18, fbm(m.v, 7, 5, 12)), '#2e0d0a', .45)
    # drop skin that is covered
    vis = (wt(b, lo, *HEADW, *HAND) > .3) | (lo.v[:, 1] > b.j[b.ix('neck')][1]-.09) | (wt(b, lo, *lr('forearm')) > .6)*(wt(b, lo, *HAND) > .02); lo = lo.keepv(vis); lt = [decimate(x, n) for x, n in ((top[0], 2600), (tr[0], 2000), (shoe, 700))]
    lt = [follow(h, l, 1) for l, h in zip(lt, (w, tw, shh))]; P_, N_ = scatter(hi, scalp, 150, 3); qq = Q(P_); part = .02; fl = np.stack([np.where(qq[:, 0] > part, 1., -1.)*.9, 0*qq[:, 0]-.15, np.where(qq[:, 2] > .03, .25, -.75)], 1); hair = cards(P_, N_, fl, .085 if not hostile else .12, .036, 3, None, .12 if not hostile else .4, .8, .12 if not hostile else .45); hair.a['w'] = np.zeros((len(hair.v), sk.n)); hair.a['w'][:, sk.ix('head')] = 1; hair.a['nrm'] = norm(np.repeat(N_, 8, 0))
    parts = [(lo, hi, 0), (lt[0], w, 1), (lt[1], tw, 2), (lt[2], shh, 3)]; mats = [SK(), surface('knit', 'knitted_fleece', 4, .8, .003, scan2='stretch_poplin', scale2=4, mask2='M2', bump2=.0008), surface('wool', 'terlenka', 4, .7, .001), surface('shoe', 'brown_leather', 4, .5, .001)]
    if not hostile: clips = biped(sk, ('77_02', 0, 8), ('91_10',), ('77_10',), pose=dict(head=(6, 0, 4)), attack='grab', holds=[(.45, .12)]); ent = {'entity.faceling': {}}
    else:
        clips = biped(sk, ('77_02', 0, 8), ('91_24',), ('09_01',), pose=dict(chest=(10, 0, 0), neck=(10, 0, 0), head=(-8, 0, 15), upperarm_r=(-10, 0, -6), forearm_r=(-28, 0, 0)), holds=[(.3, .1)]); clips['idle'].tremor('hand_r', 7, 9); ent = {'entity.faceling_hostile': dict(attach=dict(knife='hand_r'))}
    go('faceling_hostile' if hostile else 'faceling', parts, mats, b, sk, clips, ent, hair=hair, hair_tex=strands(256, 7, '#33251b' if not hostile else '#4a4038'), hair_rough=.65)

def smiler():
    b = Body(macro('male', 'young', 'minmuscle', 'minweight'), 1.92); ln = {}; th = {}
    for s in 'lr': ln.update({f'forearm_{s}': 1.22, f'upperarm_{s}': 1.1, f'fingers1_{s}': 1.5, f'fingers2_{s}': 1.7, f'index1_{s}': 1.5, f'index2_{s}': 1.7, f'thumb2_{s}': 1.4}); th.update({f'thigh_{s}': .72, f'shin_{s}': .7, f'forearm_{s}': .8})
    arms_down(b, 18, elbow=10, len_=ln, thick={**th, 'head': 1.1}); sk = sk_of(b); body = b.part(); faceless(b, body, .108); hi = subdiv(body, 2); anatomy(hi, b, 1.2); o, X, P, Q = hd(b); T = cKDTree(hi.v[wt(b, hi, *HEADW) > .5]); hv = hi.v[wt(b, hi, *HEADW) > .5]
    A = np.radians(np.linspace(-74, 74, 27)); base = lambda a, y: hv[T.query(P(np.sin(a)*.16, y, .02+np.cos(a)*.16))[1]]
    yc = lambda a: .012+.040*(np.abs(a)/1.3)**2.2+.006*np.sin(a*2.3); mid = [base(a, yc(a)) for a in np.linspace(-1.36, 1.36, 13)]; rid = np.zeros(len(hi.v)); hi.stroke(mid, .021, -.013, collect=rid); hi.stroke([p+[0, .021, 0] for p in mid], .009, .004, taper=.15); hi.stroke([p-[0, .021, 0] for p in mid], .009, .004, taper=.15)
    rests(hi); paint(hi, '#0d0d0f', [('#050506', 5, 0, .4, .9), ('#17171a', 9, .2, .45, .5)], .97, .03, 1); hi.a['Emi'] = np.zeros((len(hi.v), 3)); lo = follow(hi, decimate(body, 6500)); parts = [(lo, hi, 0)]; rs = np.random.RandomState(8)
    for up in (1, -1):
        for k, a in enumerate(A if up > 0 else np.radians(np.linspace(-70, 70, 24))):
            p = base(a, yc(a)); out = X @ np.array([np.sin(a), 0, np.cos(a)]); r = rs.uniform(.0036, .0062); t = place(tooth(r, rs.uniform(.017, .024), rs.uniform(.6, .9), 6), p+X[:, 1]*up*.017-out*.007, -X[:, 1]*up+rs.normal(0, .07, 3), out); one(t, sk.names, 'head' if up > 0 else 'jaw'); rests(t); paint(t, '#b8b19a', rough=.25); g = np.clip(rs.uniform(.35, 1)*(1.05-abs(a)*.35), .15, 1); t.a['Emi'] = np.outer(sstep(-.1, .8, t.a['t'])*g*.8+.1*g, lin('#f2efdf')); parts.append((t, t.copy(), 0))
    for sx, y, r in ((-1, .078, .0125), (1, .084, .0155)):
        p = base(sx*.30, y); hi.stroke([p], r*1.7, -.006); e = ball(p-X[:, 2]*.002, r, 12, 8); one(e, sk.names, 'head'); rests(e); paint(e, '#d8d4c4', rough=.1); f = near(e, p+X[:, 2]*r, r*1.3, r*.2); e.a['Emi'] = np.outer(f, lin('#ffffff')); tint(e, near(e, p+X[:, 2]*r, r*.32, r*.2), '#050505'); e.a['Emi'] *= (1-near(e, p+X[:, 2]*r, r*.34, r*.2))[:, None]; parts.append((e, e.copy(), 0))
    clips = biped(sk, ('77_02', 0, 8), ('77_14',), ('77_10',), pose=dict(spine=(12, 0, 0), chest=(14, 0, 0), neck=(-4, 0, 0), head=(-20, 0, 9), upperarm_l=(-14, 0, 4), upperarm_r=(-14, 0, -4), forearm_l=(-34, 0, 0), forearm_r=(-26, 0, 0)), holds=[(.2, .14), (.65, .1)], attack='grab'); i = clips['idle']; h = ease(i.sec, [(0, (0,)), (1.4, (0,)), (1.52, (1,)), (2.8, (1,)), (2.95, (0,)), (9, (0,))])[:, 0]; i.add('head', 0, 10*h, 22*h)
    lp = P(0, .02, .19); go('smiler', parts, [SK(emit=True, scan='bark_willow', detail=.5, bump=.004, spots=0)], b, sk, clips, {'entity.smiler': {}}, emit=True, estrength=2.4, light=dict(joint='head', at=rnd(lp), color='#e9ecdf', intensity=.5, range=2.2))

def sheet_(w, h, n=(40, 40), c=(0, 0, 0), tilt=0, curvey=0):
    x, y = np.meshgrid(np.linspace(-.5, .5, n[0]), np.linspace(-.5, .5, n[1])); v = np.stack([x*w, 0*x+.02*np.sin(x*9)*np.cos(y*7), y*h], -1).reshape(-1, 3) @ rot(tilt).T+np.asarray(c); i = np.arange(n[0]*n[1]).reshape(n[1], n[0]); f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); m = M(v, f); m.a['sx'] = x.ravel(); m.a['sy'] = y.ravel(); return m
def drop_on(b, m, frames, **k): a = m.a; r = drape(m, k.pop('coll', None) or b.part(), frames, **k); r.a = a; h = subdiv(r, 2); rests(h); bindw(r, b.part(), 6); return r, h
def duller():
    b = Body(macro('male', 'old', 'minmuscle', 'minweight'), 2.0); ln = {}; th = {}
    for s in 'lr': ln.update({f'forearm_{s}': 1.15, f'fingers1_{s}': 1.3, f'fingers2_{s}': 1.3, f'index2_{s}': 1.3}); th.update({f'forearm_{s}': .85, f'shin_{s}': .8, f'thigh_{s}': .85})
    arms_down(b, 24, elbow=8, len_=ln, thick=th, extra=dict(neck=rot(14), head=rot(8))); sk = sk_of(b); body = b.part(); faceless(b, body, .102, .10); hi = subdiv(body, 2); anatomy(hi, b, 1.3); o, X, P, Q = hd(b)
    for sx in (-1, 1): hi.disp(-.012*near(hi, P(sx*.034, .07, .115), .036)); hi.disp(-.008*near(hi, P(sx*.055, .015, .09), .04))
    hi.stroke([P(-.02, -.004, .12), P(0, -.012, .125), P(.02, -.004, .12)], .016, -.009, taper=.2); rests(hi); paint(hi, '#5a5c5e', [('#3c3e41', 4, 0, .4, .6), ('#77797a', 8, .15, .45, .5)], .95, .03, 4); lo = follow(hi, decimate(body, 4200))
    for sx in (-1, 1): tint(hi, near(hi, P(sx*.034, .07, .115), .034)*.8, '#1f2022')
    hp = b.j[b.ix('hips')][1]; nk = b.j[b.ix('neck')][1]
    gown = b.part('helper-skirt'); y0, y1 = gown.v[:, 1].min(), gown.v[:, 1].max(); k = np.clip((y1-gown.v[:, 1])/(y1-y0), 0, 1); gown.v[:, 1] = y1-k*(y1-.03); c = gown.v[:, [0, 2]].mean(0); gown.v[:, [0, 2]] = c+(gown.v[:, [0, 2]]-c)*(1.0+.12*k)[:, None]; tors = b.part('helper-tights'); tors = tors.keepv((wt(b, tors, 'chest', 'spine', *lr('shoulder', 'upperarm')) > .5) & (tors.v[:, 1] < nk+.02) & (tors.v[:, 1] > hp+.02)); tors.disp(np.full(len(tors.v), .014))
    res = []
    g2 = subdiv(gown, 1); a = g2.a; g2 = drape(g2, b.part(), 32, pin=sstep(y1-.07, y1-.02, g2.v[:, 1]), stiff=4, bend=.1); g2.a = a; hg = subdiv(g2, 1); rests(hg); res.append((g2, hg)); t2 = subdiv(tors, 1); a = t2.a; t2 = drape(t2, b.part(), 22, pin=sstep(nk-.03, nk, t2.v[:, 1]), stiff=6, bend=.2); t2.a = a; ht = subdiv(t2, 1); rests(ht); res.append((t2, ht))
    top_ = b.m.v[:13380][:, 1].max(); cowl = sheet_(1.25, 1.35, (44, 46), (0, top_+.03, -.14), 0); res.append(drop_on(b, cowl, 42, stiff=3, bend=.08, mass=.35)); parts = [(lo, hi, 0)]
    for (l, h), n in zip(res, (2200, 1000, 2600)): paint(h, '#4d4f51', [('#35373a', 3, 0, .4, .7), ('#696b6b', 6, .15, .45, .5)], .97, .02, 6); tint(h, sstep(.5, 0, h.v[:, 1])*.7, '#2b2b2b'); parts.append((follow(h, decimate(l, n), 1), h, 1))
    def alpha(low, res, T): # moth-eaten hems
        a = np.ones((res, res)); from scipy.ndimage import zoom; m_ = np.zeros((res, res)); import cv2; hem = np.zeros(len(low.v)); hem = np.maximum(sstep(.34, .02, low.v[:, 1])*(low.a['cl'] > .5), sstep(.36, .5, np.maximum(np.abs(low.a.get('sx', hem)), np.abs(low.a.get('sy', hem))))*(low.a['cl'] > .5)); f = np.concatenate([low.f[:, :3], low.f[low.f[:, 3] >= 0][:, [0, 2, 3]]]); u = np.concatenate([low.uv[:, :3], low.uv[low.f[:, 3] >= 0][:, [0, 2, 3]]])
        for t, q in zip(f, u): cv2.fillConvexPoly(m_, np.round((q*res-.5)*16).astype(np.int32), float(hem[t].mean()), shift=4)
        yy, xx = np.mgrid[0:res, 0:res]; nz = fbm(np.stack([xx.ravel()/res, yy.ravel()/res, 0*xx.ravel()], 1), 26, 5, 3).reshape(res, res); return np.where(cv2.GaussianBlur(m_, (0, 0), 3)*.75 > nz+.42, 0, 1).astype(float)
    for i, p in enumerate(parts): p[0].a['cl'] = np.full(len(p[0].v), float(i > 0))
    clips = biped(sk, ('77_02', 0, 8), ('91_14',), ('91_10',), pose=dict(chest=(9, 0, 0), neck=(12, 0, 0), head=(4, 0, -9), upperarm_l=(-6, 0, 2), upperarm_r=(-6, 0, -2)), holds=[(.1, .2), (.6, .2)], attack='grab')
    go('duller', parts, [SK(scan='leather_white', bump=.003), surface('shroud', 'crepe_georgette', 3, .7, .002, hue=0)], b, sk, clips, {'entity.duller': {}}, alpha=alpha, double=True)

def skin_stealer():
    b = Body(macro('male', 'young', 'maxmuscle', 'minweight', k=.8, extra=[('universal-male-old-minmuscle-minweight', .3)]), 2.12); ln, th = {}, {}
    for s in 'lr': ln.update({f'forearm_{s}': 1.2, f'upperarm_{s}': 1.08, f'fingers1_{s}': 1.3, f'fingers2_{s}': 1.6, f'index1_{s}': 1.3, f'index2_{s}': 1.6}); th.update({f'forearm_{s}': .88, f'shin_{s}': .85, f'thigh_{s}': .85})
    arms_down(b, 20, elbow=12, len_=ln, thick={**th, 'head': .95}, extra=dict(jaw=rot(9))); sk = sk_of(b); body = b.part(); o, X, P, Q = hd(b); hi = subdiv(body, 2); anatomy(hi, b, 1.5)
    for sx in (-1, 1): hi.disp(-.010*near(hi, P(sx*.05, .015, .09), .04)); hi.disp(-.006*near(hi, P(sx*.034, .07, .12), .028))
    # bundles of fibre following the limbs
    G = hi.a['w'] @ np.arange(sk.n); hi.disp(.0022*fbm(hi.v, 1, 4, 5, True, stretch=(60, 7, 60))); rests(hi); paint(hi, '#4d211b', [('#2a100e', 5, 0, .4, .7), ('#7a4a3c', 9, .1, .4, .6), ('#8d7a68', 12, .25, .5, .55)], .42, .12, 3); tint(hi, wt(b, hi, *HAND, *FOOT)*.55, '#1d0f0c', .5)
    for sx in (-1, 1): tint(hi, near(hi, P(sx*.034, .07, .12), .03)*.85, '#140807')
    lo = follow(hi, decimate(body, 6400)); parts = [(lo, hi, 0)]+[(t, t.copy(), 0) for t in teeth_row(b, sk, '#a3946f', L=.017)+eyes(b, sk, '#0c0a08', glint='#c9b98f')]
    top_ = b.j[b.ix('neck')][1]; res = []
    a = sheet_(1.05, 1.15, (40, 44), (.10, top_+.17, -.24), 14); a = a.keepv(~((np.abs(a.v[:, 0]-.0) < .10) & (a.v[:, 2] > -.10) & (a.v[:, 2] < .12))); res.append(drop_on(b, a, 40, stiff=10, bend=1.2, mass=.5))   # shoulder skins, hole for the neck
    w = b.part('helper-skirt'); y1 = w.v[:, 1].max(); w = subdiv(w, 1); k_ = w.a; w = drape(w, b.part(), 30, pin=sstep(y1-.06, y1-.02, w.v[:, 1]), stiff=10, bend=1.0, mass=.5); w.a = k_; ang = np.arctan2(w.v[:, 0], w.v[:, 2]); w = w.keepv((w.v[:, 1] > y1-.42-.16*np.sin(ang*2.5+1)-.05*fbm(w.v, 9, 3))); hw_ = subdiv(w, 1); rests(hw_); res.append((w, hw_))
    for i, ((l, h), n) in enumerate(zip(res, (2600, 1800))):
        paint(h, ('#a98a76', '#8f7a68')[i], [('#6b4a3c', 4, 0, .4, .55), ('#c4aa94', 6, .15, .45, .5), ('#4b2f28', 15, .2, .5, .5)], .55, .08, 6+i); c = cells(h.a['rest'], 3.4, 4+i); pv = np.stack([lin(x) for x in ('#b0917c', '#8a6a58', '#94836f', '#6f5146')])[(c[:, 2]*3.99).astype(int)]; h.a['Col'] = h.a['Col']*.45+pv*.55*(h.a['Col'].mean(1)/h.a['Col'].mean())[:, None]; seam = 1-sstep(.02, .06, c[:, 1]-c[:, 0]); h.disp(-.004*seam); tint(h, seam*.8, '#3a1d17'); st_ = seam*(np.sin(h.v @ np.array([210, 250, 190.])) > .55); h.disp(.003*st_); tint(h, st_, '#171310', .6); parts.append((follow(h, decimate(l, n), 1), h, 1))
    clips = biped(sk, ('77_02', 0, 8), ('77_29',), ('09_01',), pose=dict(spine=(8, 0, 0), chest=(12, 0, 0), neck=(6, 0, 0), head=(-16, 0, -8), upperarm_l=(-8, 0, 6), upperarm_r=(-8, 0, -6), forearm_l=(-20, 0, 0), forearm_r=(-20, 0, 0)), holds=[(.35, .12)])
    go('skin_stealer', parts, [surface('raw', 'bark_willow', 3, .55, .002, hue=.0, micro=.0002), surface('hide', 'brown_leather', 2.4, .55, .002, hue=.1)], b, sk, clips, {'entity.skin_stealer': dict(revealed=True)}, double=True)

def partygoer():
    b = Body(macro('male', 'young', 'minmuscle', 'averageweight'), 2.1); ln, th = {}, {}
    for s in 'lr': ln.update({f'forearm_{s}': 1.18, f'fingers1_{s}': 1.35, f'fingers2_{s}': 1.35, f'index1_{s}': 1.35, f'index2_{s}': 1.35}); th.update({f'hand_{s}': 1.2, f'shin_{s}': .85})
    arms_down(b, 20, elbow=10, len_=ln, thick={**th, 'head': 1.14}); sk = sk_of(b); body = b.part(); faceless(b, body, .118); body.smooth(14, 1-wt(b, body, *HAND, *HEADW), vol=False); hi = subdiv(body, 2); o, X, P, Q = hd(b); hd_ = hi.v[wt(b, hi, *HEADW) > .5]; T = cKDTree(hd_); on = lambda x, y: hd_[T.query(P(x, y, .22))[1]]
    hi.disp(.004*fbm(hi.v, 5, 3, 2)); 
    for n in ('elbow',):
        for s in 'lr':
            for jn in ('forearm', 'shin', 'hand', 'foot'): j = b.j[b.ix(f'{jn}_{s}')]; hi.disp(-.0035*near(hi, j, .10)*np.abs(np.sin((hi.v-j)[:, 1]*160)))
    rests(hi); paint(hi, '#c9a227', [('#8a6c1c', 3, 0, .4, .65), ('#5b4a22', 8, .12, .42, .6), ('#dcc06a', 6, .2, .5, .4)], .58, .08, 5); tint(hi, wt(b, hi, *HAND)*.75*sstep(-.3, .2, fbm(hi.v, 14, 4)), '#3a2c18'); tint(hi, wt(b, hi, *FOOT, *lr('shin'))*sstep(.5, 0, hi.v[:, 1])*.85, '#2f2616'); rs = np.random.RandomState(4)
    # the face has been drawn, wiped and drawn again
    def draw(pts, r, col, k): c = np.zeros(len(hi.v)); tmp = hi.v.copy(); C = [on(*p) for p in pts]; hi.stroke(C, r, 1e-9, collect=c); hi.v = tmp; tint(hi, sstep(.05, .35, c)*k*sstep(-.5, -.1, fbm(hi.v, 60, 3)), col, .3)
    def face(dx, dy, s, col, k, r):
        for sx in (-1, 1): draw([(dx+sx*.033*s, dy+.10), (dx+sx*(.033*s+rs.normal(0, .002)), dy+.07)], r, col, k)
        draw([(dx+x*s, dy+y) for x, y in ((-.062, .040), (-.05, .010), (-.022, -.012), (.012, -.014), (.044, .006), (.064, .044))], r, col, k)
    face(.012, .010, .95, '#6d5418', .7, .011); face(-.010, -.006, 1.08, '#5a4014', .6, .010); face(0, 0, 1.0, '#140d0b', .97, .0085); draw([(.05, .008), (.052, -.03), (.05, -.055)], .004, '#140d0b', .9)
    lo = follow(hi, decimate(body, 8000)); parts = [(lo, hi, 0)]
    # paper hat: torn cone, elastic under the chin
    a0 = P(.02, .195, -.005); n_, r_ = 28, 9; V, F = [], []; tilt = rot(-6, 0, -16); mis = {(i, j) for j in range(r_) for i in range(n_) if (j > 5 and (i % 28) > 17) or (j > 3 and 20 < i < 25) or (j == 0 and i in (3, 4, 11, 15))}
    for j in range(r_+1):
        for i in range(n_): a = 2*np.pi*i/n_; t = j/r_; r = .072*(1-t)+.002; w_ = 1+.10*np.sin(a*3+t*9)*t+.05*np.sin(a*7+j); V.append(a0+X @ tilt @ np.array([r*w_*np.sin(a), t*.19+.006*np.sin(a*5), r*w_*np.cos(a)]))
    for j in range(r_):
        for i in range(n_):
            if (i, j) not in mis: F.append([j*n_+i, j*n_+(i+1) % n_, (j+1)*n_+(i+1) % n_, (j+1)*n_+i])
    hat = M(V, F); hat = hat.keepv(np.isin(np.arange(len(V)), np.unique(F))); hh = subdiv(hat, 2, True); rests(hh); paint(hh, '#8d3b34', [('#b9a58a', 9, .05, .3, .6), ('#4a2a22', 5, .1, .4, .5)], .8, .05, 2); dt = cells(hh.v, 22, 5); tint(hh, (dt[:, 0] < .28)*.8, '#c9b98c')
    el = tube([a0+X @ np.array([-.075, 0, 0]), P(-.088, .06, .02), P(-.06, -.05, .05), P(0, -.082, .065), P(.06, -.05, .05), P(.088, .06, .02), a0+X @ np.array([.075, 0, 0])], .0016, 4, .02); elh = el.copy(); rests(elh); paint(elh, '#8d8678')
    for m in (hat, hh, el, elh): one(m, sk.names, 'head')
    parts += [(hat, hh, 1), (el, elh, 1)]
    clips = biped(sk, ('77_02', 0, 8), ('91_23',), ('09_05',), pose=dict(head=(-6, 0, 14), upperarm_l=(-20, 0, 14), upperarm_r=(-20, 0, -14), forearm_l=(-24, 0, 0), forearm_r=(-24, 0, 0)), attack='grab', gains=dict(chest=1.4, head=1.5)); i = clips['idle']; u = i.u*2*np.pi; i.add('chest', 0, 0, 7*np.sin(2*u)); i.add('head', 0, 0, 10*np.sin(2*u+.8))
    go('partygoer', parts, [SK(scan='leather_white', scale=2.5, bump=.0025, detail=.5, spots=.35), surface('paper', 'crepe_satin' if os.path.exists(f'{SCANS}/crepe_satin_col.jpg') else 'stretch_poplin', 3, .4, .001)], b, sk, clips, {'entity.partygoer': {}}, double=True)
ALL = dict(faceling=faceling, faceling_hostile=lambda: faceling(True), smiler=smiler, duller=duller, skin_stealer=skin_stealer, partygoer=partygoer)
if __name__ == '__main__':
    for n in sys.argv[1:]: ALL[n]()
