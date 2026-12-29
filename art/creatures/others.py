"""The ones that are not people: clump (made of them), neighborhood_watch, troglosidae, deathmoths, the thing on level 7."""
import sys
from lib.common import *
s2 = lambda u, k=1, p=0: np.sin(2*np.pi*(k*u+p))
def E1(c, k): return ease(c.sec, k)[:, 0]
def legs_ik(c, L, targets, ends=None, pole=None):
    """L: [(a,b,c joint names)], targets {i:(T,3)}, ends {i:(T,3,3) global rotation}"""
    for i, t in targets.items():
        a, b, e = L[i]; ik2(c, a, b, e, np.broadcast_to(t, (c.T, 3)), pole[i])
        if ends is not None and i in ends: c.setg(e, np.broadcast_to(ends[i], (c.T, 3, 3)))
    return c
def gait(c, home, duty, sec, speed, phase, lift, i):
    L = speed*duty*sec; z, y, st = swing(c.u-phase[i], duty, L, lift); return home[i]+np.stack([0*z, y, z], 1)

def clump():
    rs = np.random.RandomState(11); vb = [Body(macro(*a, k=1.0, race=r), 1.75) for a, r in ((('male', 'young', 'averagemuscle', 'minweight'), 'caucasian'), (('female', 'young', 'minmuscle', 'averageweight'), 'african'), (('male', 'old', 'minmuscle', 'averageweight'), 'asian'), (('female', 'old', 'minmuscle', 'minweight'), 'caucasian'))]
    def limb(b, kind, ln=1.0, mir=False):
        """canonical: root at the origin, pointing +Z, bend towards +Y; returns low mesh and joint z positions"""
        ch = ('upperarm_l', 'forearm_l', 'hand_l', 'fingers1_l') if kind == 'arm' else ('thigh_l', 'shin_l', 'foot_l', 'toe_l'); j = lambda n: b.j[b.ix(n)]
        c = Body.__new__(Body); c.__dict__ = {**b.__dict__}; c.m = b.m.copy(); c.j = b.j.copy(); c.R = dict(b.R)
        if kind == 'arm': f = j(ch[3])-j(ch[2]); nh = norm(np.cross(f, j('thumb1_l')-j(ch[2]))); G = {ch[0]: aim(b, ch[0], ch[1], (0, 0, 1), (0, 1, 0), (0, 0, -1)), ch[1]: aim(b, ch[1], ch[2], (0, 0, 1), (0, 1, 0), (0, 0, -1)), ch[2]: aim(b, ch[2], ch[3], (0, 0, 1), (0, 1, 0), nh)}; keys = [n for n in HUMAN if n.endswith('_l') and n.split('_')[0] in ('upperarm', 'forearm', 'hand', 'thumb1', 'thumb2', 'index1', 'index2', 'fingers1', 'fingers2')]
        else: G = {ch[0]: aim(b, ch[0], ch[1], (0, 0, 1), (0, 1, 0), (0, 0, 1)), ch[1]: aim(b, ch[1], ch[2], (0, 0, 1), (0, 1, 0), (0, 0, 1)), ch[2]: aim(b, ch[2], ch[3], (0, -.0, 1), (0, 1, 0), (0, 1, 0))}; keys = [n for n in HUMAN if n.endswith('_l') and n.split('_')[0] in ('thigh', 'shin', 'foot', 'toe')]
        if kind == 'arm':
            for k in ('fingers', 'index', 'thumb'): G[f'{k}1_l'] = rot(16+rs.uniform(-8, 22), {'thumb': 25}.get(k, 0), 0) @ G[ch[2]]; G[f'{k}2_l'] = rot(22+rs.uniform(-8, 20)) @ G[f'{k}1_l']
        c.repose(length={ch[0]: ln, ch[1]: ln, **({f'{k}{q}_l': 1+(ln-1)*.5 for k in ('fingers', 'index') for q in '12'} if ln > 1 else {})}, thick={ch[0]: 1/ln**.35, ch[1]: 1/ln**.35}, glob=G); m = c.part(); w = m.a['w'][:, [c.ix(n) for n in keys]].sum(1); m = m.keepv(w > .52); r0 = c.j[c.ix(ch[0])]; m.v -= r0; J = [c.j[c.ix(n)]-r0 for n in ch[:3]]; W = np.stack([m.a['w'][:, c.ix(ch[0])], m.a['w'][:, c.ix(ch[1])], m.a['w'][:, [c.ix(n) for n in keys if n not in ch[:2]]].sum(1)], 1); m.a = {'w3': W/np.maximum(W.sum(1, keepdims=True), 1e-6)}
        if mir: m.xf(sc=np.array([-1, 1, 1])); J = [q*[-1, 1, 1] for q in J]
        return m, J
    C0 = np.array([0, .44, -.02]); D = [('arm', (-.75, -.1, .55)), ('leg', (.8, .05, .5)), ('arm', (.55, -.2, .8)), ('leg', (-.85, .25, -.35)), ('arm', (.75, .1, -.65)), ('leg', (.1, .1, -1)), ('arm', (-.25, .75, .55)), ('arm', (.45, .85, .1)), ('leg', (-.45, .8, -.2)), ('arm', (.05, .35, .95))]; N_ = len(D); LONG = N_-1
    names, par, pos = ['root', 'core'], [-1, 0], [np.zeros(3), C0]; S = SDF().ball(C0, .21, .08, (1.0, .85, .95)); limbs = []
    for i, (k, d) in enumerate(D):
        d = norm(np.array(d, float)); m, J = limb(vb[i % 4], k, {'leg': .78}.get(k, .92) if i != LONG else 2.05, i % 2 == 1); F = frame(d, np.array([0, 1, 0.01])); base = C0+d*np.array([.13, .10, .12]); m.xf(F, base); J = [F @ q+base for q in J]; S.cone(C0+d*.06, C0+d*np.array([.235, .19, .22]), .11, .066 if k == 'arm' else .100, .05)
        for q, n in zip(J, 'abc'): names.append(f'l{i}{n}'); par.append(1 if n == 'a' else len(names)-2); pos.append(q)
        limbs.append((m, J, k, d))
    for i in range(9): a = rs.normal(size=3); a = norm(a); S.ball(C0+a*[.2, .17, .19], rs.uniform(.05, .085), .05)
    sk = Skel(names, par, pos); L = [(f'l{i}a', f'l{i}b', f'l{i}c') for i in range(N_)]; core = S.mesh(.011); core.disp(.022*fbm(core.v, 8, 5, 3, True, stretch=(1, 1.8, 1))); W = np.zeros((len(core.v), sk.n)); W[:, 1] = 1
    for i, (m, J, k, d) in enumerate(limbs): x = sstep(.10, .22, (core.v-C0) @ d)*near(core, J[0], .15, .05)*.75; W[:, sk.ix(f'l{i}a')] = x; 
    W[:, 1] = np.maximum(1-W[:, 2:].sum(1), .0); W /= W.sum(1, keepdims=True); core.a['w'] = W; hs, ls = [], []; tone = ['#9a7360', '#5d4236', '#a88a72', '#8d7168', '#7a5a4a']
    h = subdiv(core, 1); rests(h); paint(h, '#86665a', [('#4a2b26', 5, 0, .4, .7), ('#a78a78', 7, .1, .4, .5), ('#5d4d55', 9, .2, .45, .5)], .45, .1, 3); hs.append(h); ls.append(decimate(core, 1700))
    for i, (m, J, k, d) in enumerate(limbs):
        W = np.zeros((len(m.v), sk.n)); W[:, [sk.ix(n) for n in L[i]]] = m.a.pop('w3'); r = near(m, J[0], .12, .02); W[:, 1] += r*.5; W /= W.sum(1, keepdims=True); m.a['w'] = W; h = subdiv(m, 2); h.disp(.0022*fbm(h.v, 26, 4, i, True)); rests(h); paint(h, tone[i % 5], [('#4a2f2a', 6, .05, .4, .6), ('#6a5560', 10, .15, .45, .5), ('#b59a86', 5, .2, .5, .4)], .5, .08, i); tint(h, np.maximum(near(h, J[0], .22, .02)*.7, near(h, J[2], .22, .05)*.55), '#3a211c', .5); hs.append(h); ls.append(follow(h, decimate(m, 900 if i != LONG else 1300)))
    for m in hs: m.a.pop('w', None)
    # poses: some limbs stand on the floor, the rest hold the knot together
    floor = {0: (-.44, .07, .34), 2: (.40, .07, .42), 4: (.50, .07, -.32), 1: (.52, .09, .10), 3: (-.52, .09, -.24), 5: (.05, .09, -.56)}; hold = {6: (.20, .66, .10), 7: (-.20, .62, -.06), 8: (.24, .55, -.22)}; floor = {k: np.array(v) for k, v in floor.items()}; hold = {k: np.array(v) for k, v in hold.items()}
    pole = {i: norm(limbs[i][3]*[1, 0, 1]*.6+[0, 1.2, 0]) for i in range(N_)}; pole[LONG] = np.array([-.35, 1, .1])
    rel = {i: limbs[i][3] for i in range(N_)}; B = {i: frame(rel[i], np.array([0, 1, 0.01])) for i in rel}
    def ends(i, tgt, down): d = norm((tgt-C0)*[1, 0, 1]) if down else norm(C0-tgt+[.0, -.05, .15]); up = np.array([0, 1, .01]) if down else norm(tgt-C0); return frame(d+([0, -.12, 0] if down else [0, 0, 0]), up) @ B[i].T
    def pose(n, loop=True, move=None, long_=None, squirm=1., body_=None, grab=0.):
        c = Clip(sk, n, loop); u = c.u; c.t['core'] = np.stack([.012*s2(u, 1), .012*s2(u, 2, .2), .01*s2(u, 1, .3)], 1)*squirm; c.add('core', 3*s2(u, 1, .1)*squirm, 2*s2(u, 1, .4)*squirm, 3*s2(u, 2, .2)*squirm)
        if body_: body_(c, u)
        tg, en = {}, {}
        for i, h in floor.items(): tg[i] = move(c, i, h) if move else np.broadcast_to(h, (n, 3)).copy(); en[i] = ends(i, h, True)
        for i, h in hold.items(): tg[i] = h+c.t['core']+np.stack([.02*s2(u, 1, i*.3), .015*s2(u, 2, i*.17), .02*s2(u, 1, i*.4)], 1)*squirm; en[i] = ends(i, h, False)
        rest = np.array([.10, .10, .52]); tg[LONG] = np.broadcast_to(rest, (n, 3))+np.stack([.05*s2(u), .015*(1+s2(u, 2)), .04*s2(u, 1, .3)], 1)*squirm if long_ is None else long_(c, u); d = norm(tg[LONG]-[0, .3, 0]); d[:, 1] = -.15; en[LONG] = np.stack([frame(x, np.array([0, 1, .01])) @ B[LONG].T for x in d]); legs_ik(c, L, tg, en, pole); return c
    idle = pose(132); ph = {0: 0, 4: .12, 3: .35, 2: .5, 1: .65, 5: .82}
    mv = pose(42, move=lambda c, i, h: gait(c, floor, .66, 1.4, .8, ph, .10, i), squirm=1.6); mv.speed = .8
    hn = pose(18, move=lambda c, i, h: gait(c, floor, .42, .6, 2.2, ph, .16, i), squirm=2, body_=lambda c, u: c.add('core', 8*s2(u), 0, 7*s2(u, 1, .3)), long_=lambda c, u: np.stack([.1*s2(u), .22+.12*s2(u, 1, .2), .95+.25*s2(u, 1, .4)], 1)); hn.speed = 2.2
    rest = (.10, .10, .52)
    reach = pose(66, False, squirm=.5, long_=lambda c, u: ease(c.sec, [(0, rest), (.35, (.05, .55, .35)), (.75, (0, .75, 1.35)), (1.0, (-.18, .55, 1.75)), (1.3, (.22, .12, 1.8)), (1.55, (-.12, .06, 1.62)), (1.75, (0, .10, 1.1)), (2.2, rest)])); reach.meta['hit'] = .9
    att = pose(33, False, squirm=.6, long_=lambda c, u: ease(c.sec, [(0, rest), (.26, (.15, .85, -.05)), (.42, (0, .85, 1.75)), (.55, (0, .7, 1.78)), (.85, (0, .22, .6)), (1.07, rest)]), body_=lambda c, u: c.add('core', E1(c, [(0, 0), (.26, -14), (.42, 18), (.85, -6), (1.07, 0)]))); att.meta['hit'] = .42
    st = pose(45, squirm=3, body_=lambda c, u: (c.t['core'].__iadd__(np.array([0, -.06, 0])), c.tremor('core', 7, 9))); d = pose(48, False, squirm=0); t0 = E1(d, [(0, 0), (.25, -.15), (.8, 1), (1.6, 1)])
    dd = pose(48, False, squirm=0, body_=lambda c, u: c.t.__setitem__('core', np.stack([0*u, -.20*E1(c, [(0, 0), (.25, -.3), (.75, 1.05), (.9, .96), (1.6, 1)]), 0*u], 1)), move=lambda c, i, h: h+np.outer(E1(c, [(0, 0), (.3, 0), (.9+.05*i, 1), (1.6, 1)]), h*[.55, -.4, .55]), long_=lambda c, u: ease(c.sec, [(0, rest), (.3, (.3, .7, .6)), (1.0, (.45, .07, 1.1)), (1.6, (.48, .06, 1.12))]))
    for i in hold: dd.key(L[i][0], [(0, (0, 0, 0)), (.4, (0, 0, 0)), (1.2, (18, 8*(-1)**i, -14*(-1)**i)), (1.6, (18, 8*(-1)**i, -14*(-1)**i))])
    finish('clump', join(ls), join(hs), [surface('skin', 'leather_white', 3, .6, .0025, spots=.3, hue=.1, micro=.0002)], sk, dict(idle=idle, move=mv, hunt=hn, attack=att, stunned=st, die=dd, reach=reach), {'entity.clump': {}}, height=.9, reach=1.8, focus=[0, .45, .2])

def leg_chain(S, a, b, r0, r1, knob, k=.02): S.cone(a, b, r0, r1, k); S.ball(a, knob, k*1.5); S.ball(b, knob*.85, k*1.5)
def neighborhood_watch():
    C0 = np.array([0, 2.75, 0]); RE = .74; rs = np.random.RandomState(5); names, par, pos = ['root', 'body', 'eye', 'lid_u', 'lid_l'], [-1, 0, 1, 1, 1], [np.zeros(3), C0, C0, C0, C0]; FT, L, pole = {}, [], {}; S = SDF(); segs = []
    for i, (a, kh, kr, fr) in enumerate(((60, 4.05, 1.4, 1.55), (-66, 3.75, 1.5, 1.5), (146, 4.2, 1.25, 1.35), (-138, 3.9, 1.4, 1.6))):
        t = np.radians(a); d = np.array([np.sin(t), 0, np.cos(t)]); A = C0+d*.80+[0, -.22 if i < 2 else .05, 0]; B = d*kr+[0, kh, 0]; E = d*fr*1.0+[0, .62, 0]; F = d*(fr+.10); n0 = len(names); names += [f'l{i}a', f'l{i}b', f'l{i}c']; par += [1, n0, n0+1]; pos += [A, B, E]; L.append((f'l{i}a', f'l{i}b', f'l{i}c')); FT[i] = E; pole[i] = norm(d*.5+[0, 1, 0]); sd = np.cross(d, [0, 1, 0]); segs += [(f'l{i}a', A, B), (f'l{i}b', B, E), (f'l{i}c', E, F)]
        leg_chain(S, A, B, .052, .040, .105, .05); leg_chain(S, B, E, .044, .026, .092, .05); S.cone(E, F+[0, .05, 0], .040, .022, .03)
        for q in range(4): g = d*np.cos((q-1.5)*.62)+sd*np.sin((q-1.5)*.62); S.chain([E*.4+F*.6+[0, .08, 0], F+g*.12+[0, .075, 0], F+g*.27+[0, .012, 0]], [.022, .020, .009], .015)
        for sg, r in ((1, .017), (-1, .014)): # tendons stand clear of the bone
            S.chain([A+sd*sg*.05-d*.03, A*.5+B*.5+sd*sg*.095-[0, .055, 0], B+sd*sg*.05-d*.08], [r*1.8, r, r*1.7], .012); S.chain([B+sd*sg*.05-d*.06, B*.5+E*.5+sd*sg*.05-d*.085, E+sd*sg*.02-d*.03], [r*1.8, r*.9, r*1.6], .012)
        S.cone(A, C0+d*.5, .16, .26, .12); S.chain([A+[0, .05, 0], C0+d*.62+[0, .42, 0], C0+[0, .70, -.25]], [.07, .06, .10], .08); S.chain([A-[0, .05, 0], C0+d*.62-[0, .42, 0], C0-[0, .70, .25]], [.07, .06, .10], .08)
    S.ball(C0+[0, 0, -.13], RE+.045, .10); S.ball(C0, -0.0, .001); S.p.append((C0+[0, 0, .03], C0+[0, 0, .03], RE-.004, RE-.004, -.02, (1, 1, 1))); S.p.append((C0+[0, 0, .55], C0+[0, 0, 1.4], .66, .9, -.06, (1, 1, 1))); sk = Skel(names, par, pos); m = biggest(S.mesh(.021)); m.smooth(2); segs.append(('body', C0, C0+[0, 0, -.3])); segw(m, sk, segs, .06); far = np.linalg.norm(m.v-C0, axis=1); k = (1-sstep(.86, 1.05, far))[:, None]; W = m.a['w']*(1-k); W[:, 1] += k[:, 0]; m.a['w'] = W
    hi = fine(m, 1); hi.disp(.016*fbm(hi.v, 3.2, 5, 2, True, stretch=(1, .6, 1))+.006*fbm(hi.v, 14, 4, 3)); rests(hi); paint(hi, '#4d443c', [('#1d1916', 1.6, 0, .4, .75), ('#8a7c66', 2.6, .1, .4, .6), ('#4a2a26', 3.6, .15, .45, .5)], .5, .12, 4); rim = near(hi, C0+[0, 0, .55], .95, .6)*(far.max()*0+1); tint(hi, (np.abs(np.linalg.norm(hi.v-C0, axis=1)-RE) < .10)*sstep(.1, .5, hi.v[:, 2])*.6, '#5d2b26', .22); lo = follow(hi, decimate(m, 7000), 1); parts = [(lo, hi, 0)]
    eye = ball(C0, RE, 40, 28); eye.v = (eye.v-C0) @ rot(90).T+C0; r = np.hypot(*(eye.v-C0)[:, :2].T); fz = eye.v[:, 2] > C0[2]; cor = sstep(.40, .30, r)*fz; eye.v[:, 2] += .035*cor; one(eye, names, 'eye'); eh = subdiv(eye, 2); rests(eh); q = (eh.v-C0); r = np.hypot(q[:, 0]*1.0, q[:, 1]); f = q[:, 2] > 0; an = np.arctan2(q[:, 1], q[:, 0]); paint(eh, '#b9ad93', [('#9a7a5a', 1.5, 0, .45, .5), ('#8a5a48', 3, .1, .45, .35)], .10, .03, 5, .08); vv = fbm(eh.v, 5.5, 5, 9, True); tint(eh, sstep(.40, .60, vv)*sstep(.36, .6, r+.3*(~f))*.8, '#6d1d16'); fib = fbm(np.stack([np.cos(an)*14, np.sin(an)*14, r*3], 1), 1, 4, 3); ir = sstep(.36, .33, r+.012*fib)*f; tint(eh, ir, '#3d3526'); tint(eh, ir*sstep(-.1, .3, fib)*sstep(.34, .2, r), '#8a7440'); tint(eh, ir*sstep(.29, .35, r)*.9, '#0f0d0a'); tint(eh, sstep(.165, .150, r+.02*np.abs(np.sin(an))**6)*f, '#020202', .05); parts.append((eye, eh, 1))
    for nm, s in (('lid_u', 1), ('lid_l', -1)):
        n1, n2 = 26, 9; V = []; 
        for ring, rr in ((0, RE+.012), (1, RE+.055)):
            for j in range(n2):
                e = np.radians((24 if s > 0 else 30)+(125 if s > 0 else 80)*j/(n2-1))*s
                for i_ in range(n1): a = np.radians(-88+176*i_/(n1-1)); w_ = np.array([np.sin(a), np.cos(a)*np.sin(e), np.cos(a)*np.cos(e)]); V.append(C0+w_*(rr-(.02 if ring and j == 0 else 0)))
        V = np.array(V); o1 = n1*n2; F = []
        for j in range(n2-1):
            for i_ in range(n1-1): a, b_, c_, d_ = j*n1+i_, j*n1+i_+1, (j+1)*n1+i_+1, (j+1)*n1+i_; F += [[o1+a, o1+b_, o1+c_, o1+d_][::s], [a, d_, c_, b_][::s]]
        for i_ in range(n1-1): F.append([i_, i_+1, o1+i_+1, o1+i_][::s])
        lid = M(V, F); one(lid, names, nm); lh = subdiv(lid, 2); lh.disp(.010*fbm(lh.v, 5, 4, 4, True, stretch=(.6, 3, 1))); rests(lh); paint(lh, '#5b4a40', [('#2a1d1a', 3, 0, .4, .7), ('#8d7a68', 5, .1, .4, .5)], .4, .1, 7); parts.append((lid, lh, 0))
    B = {i: np.eye(3) for i in range(4)}
    def P_(n, loop=True, move=None, dy=None, eye_=None, lids=None, tilt=None):
        c = Clip(sk, n, loop); u = c.u; dy = np.zeros(n) if dy is None else dy(c, u); c.t['body'] = np.stack([.05*s2(u, 1, .1), .04*s2(u, 2, .1)+dy, 0*u], 1)
        if tilt: c.add('body', *tilt(c, u))
        if eye_: c.add('eye', *eye_(c, u))
        b = lids(c, u) if lids else np.zeros(n); c.add('lid_u', 52*b, 0, 0); c.add('lid_l', -22*b, 0, 0); legs_ik(c, L, {i: move(c, i) if move else FT[i] for i in FT}, B, pole); return c
    blink = lambda at: (lambda c, u: E1(c, [(0, 0)]+[k for a in at for k in ((a, 0), (a+.13, 1), (a+.2, 1), (a+.45, 0))]+[(99, 0)])); ph = {0: 0, 2: .28, 1: .5, 3: .77}
    look = lambda c, u: ease(c.sec, [(0, (0, 0, 0)), (.9, (0, 0, 0)), (1.0, (8, 26, 0)), (2.1, (8, 26, 0)), (2.18, (12, -8, 0)), (2.9, (12, -8, 0)), (3.0, (4, -34, 0)), (4.3, (4, -34, 0)), (4.4, (0, 0, 0)), (5, (0, 0, 0))]).T
    idle = P_(150, eye_=look, lids=blink((2.0, 4.2)), tilt=lambda c, u: (2*s2(u), 0, 2*s2(u, 1, .3))); mv = P_(72, move=lambda c, i: gait(c, FT, .68, 2.4, 1.4, ph, .55, i), eye_=lambda c, u: (10+5*s2(u, 2), 14*s2(u, 1, .1), 0), tilt=lambda c, u: (3*s2(u, 2), 0, 4*s2(u, 1, .2))); mv.speed = 1.4
    hn = P_(27, move=lambda c, i: gait(c, FT, .42, .9, 4.6, ph, .7, i), dy=lambda c, u: 0*u-.35, eye_=lambda c, u: (12, 3*s2(u, 2), 0), lids=lambda c, u: 0*u-.25, tilt=lambda c, u: (9+4*s2(u, 2), 0, 5*s2(u))); hn.speed = 4.6
    st0 = lambda c, i: FT[i]+(ease(c.sec, [(0, (0, 0, 0)), (.45, (0, 1.9, .2)), (.62, (-.75, -.15, 1.55)), (.95, (-.75, -.15, 1.55)), (1.5, (0, 0, 0))]) if i == 0 else 0)
    at = P_(48, False, move=st0, dy=lambda c, u: E1(c, [(0, 0), (.45, .25), (.62, -.75), (.95, -.7), (1.6, 0)]), tilt=lambda c, u: (E1(c, [(0, 0), (.45, -14), (.62, 26), (.95, 22), (1.6, 0)]), 0*u, 0*u), lids=lambda c, u: 0*u-.2); at.meta['hit'] = .62
    lk = P_(90, dy=lambda c, u: 0*u-1.05, tilt=lambda c, u: (20+2*s2(u), 0*u, 8*s2(u, 1, .2)), eye_=lambda c, u: (6+3*s2(u, 3), 10*s2(u, 1, .4), 0), lids=blink((1.4,)))
    sn = P_(48, dy=lambda c, u: 0*u-.3, tilt=lambda c, u: (8*s2(u), 0*u, 9*s2(u, 1, .25)), eye_=lambda c, u: (18*s2(u, 2), 24*s2(u, 2, .25), 0), lids=lambda c, u: .75+.25*s2(u, 4)); die = P_(75, False, dy=lambda c, u: E1(c, [(0, 0), (.4, .15), (1.5, -1.98), (1.65, -1.9), (1.8, -1.95), (2.5, -1.95)]), tilt=lambda c, u: (E1(c, [(0, 0), (1.5, 16), (2.5, 16)]), 0*u, E1(c, [(0, 0), (1.5, 22), (2.5, 22)])), lids=lambda c, u: E1(c, [(0, 0), (.3, -.2), (1.9, .85), (2.5, .85)]))
    go2('neighborhood_watch', parts, [surface('sinew', 'bark_willow', .9, .75, .012, hue=.1, ao_dist=.5, cav_dist=.08), surface('eye', 'leather_white', 1, .08, .0004, cavity=.3, rough_var=.1, ao_dist=.25)], sk, dict(idle=idle, move=mv, hunt=hn, attack=at, stunned=sn, die=die, look=lk), {'entity.neighborhood_watch': {}}, height=4.2, cage=.05, ray=.12, eyes=[rnd(C0+[0, 0, RE])], eyeJoint='eye', focus=rnd(C0), light=dict(joint='eye', at=rnd(C0+[0, 0, RE+.1]), color='#cfd6c4', intensity=.4, range=6))
def go2(name, parts, mats, sk, clips, ents, **k):
    for l, h, i in parts: h.mat[:] = i; l.mat[:] = 0; l.a.setdefault('rest', l.v.copy()); [l.a.pop(x, None) for x in ('Col', 'Rgh', 'Emi', 'Mtl', 'M2')]; h.a.pop('w', None)
    return finish(name, join([p[0] for p in parts]), join([p[1] for p in parts]), mats, sk, clips, ents, **k)

def troglosidae():
    H0 = .50; names, par, pos = ['root', 'body', 'abdomen', 'fang_l', 'fang_r', 'palp_l', 'palp_r'], [-1, 0, 1, 1, 1, 1, 1], [np.zeros(3), (0, H0, .05), (0, H0+.03, -.16), (.055, H0-.03, .33), (-.055, H0-.03, .33), (.10, H0-.02, .27), (-.10, H0-.02, .27)]; S = SDF(); segs = [('body', (0, H0, -.08), (0, H0, .28)), ('abdomen', (0, H0+.06, -.30), (0, H0+.08, -.62))]
    S.ball((0, H0, .06), .17, .05, (1, .62, 1.25)).ball((0, H0+.045, .22), .10, .05, (1.05, .8, 1)).ball((0, H0+.02, -.15), .045, .03); S.ball((0, H0+.07, -.42), .20, .06, (.95, .92, 1.45)).ball((0, H0+.13, -.55), .15, .08, (1, .9, 1.2)); 
    for sx in (-1, 1): S.cone((sx*.05, H0, .27), (sx*.057, H0-.05, .37), .05, .045, .02); S.chain([(sx*.057, H0-.06, .39), (sx*.055, H0-.14, .41), (sx*.035, H0-.20, .36)], [.026, .018, .005], .008); S.chain([(sx*.10, H0-.02, .25), (sx*.17, H0+.06, .38), (sx*.15, H0-.05, .50), (sx*.13, H0-.17, .53)], [.028, .024, .022, .026], .012); S.cone((sx*.03, H0+.02, -.74), (sx*.04, H0+.0, -.83), .022, .010, .02); n = 'l' if sx > 0 else 'r'; segs += [(f'fang_{n}', (sx*.057, H0-.05, .38), (sx*.035, H0-.20, .36)), (f'palp_{n}', (sx*.12, H0, .30), (sx*.13, H0-.17, .53))]
    FT, L, pole, FB = {}, [], {}, {}
    for i, (sx, a, r) in enumerate([(s, a, r) for s in (1, -1) for a, r in ((32, 1.02), (68, .86), (108, .86), (150, 1.08))]):
        t = np.radians(a); d = np.array([sx*np.sin(t), 0, np.cos(t)]); A = np.array([sx*.13*np.sin(t)**.5, H0-.02, .07+.17*np.cos(t)]); B = A+d*r*.36+[0, .42+.10*(a in (32, 150)), 0]; E = A+d*r*.72+[0, -.14, 0]; F = A+d*r; F[1] = .008; n0 = len(names); names += [f'l{i}a', f'l{i}b', f'l{i}c']; par += [1, n0, n0+1]; pos += [A, B, E]; L.append(tuple(names[-3:])); FT[i] = E; FB[i] = F; pole[i] = norm(d*.35+[0, 1, 0]); segs += [(f'l{i}a', A, B), (f'l{i}b', B, E), (f'l{i}c', E, F)]
        S.cone(A-d*.03, A+d*.06, .045, .038, .025); S.chain([A+d*.05, A*.55+B*.45+[0, .035, 0], B], [.033, .037, .022], .01); S.ball(B, .029, .012); S.chain([B, B*.55+E*.45+d*.025, E], [.024, .025, .014], .01); S.ball(E, .018, .01); S.chain([E, E*.5+F*.5+d*.012, F], [.014, .011, .005], .006)
    sk = Skel(names, par, pos); m = biggest(S.mesh(.0085)); segw(m, sk, segs, .012); hi = fine(m, 1); q = hi.v-[0, H0+.09, -.5]; ab = hi.a['w'][:, 2]; hi.disp(ab*(.007*np.abs(np.sin(q[:, 2]*26))+.008*fbm(hi.v, 13, 4, 2, True))+.002*fbm(hi.v, 40, 3, 5)); hi.stroke([(0, H0+.13, -.12), (0, H0+.13, .02), (0, H0+.14, .12)], .012, -.007); [hi.stroke([(0, H0+.13, 0), (sx*.07, H0+.11, .02+dz), (sx*.13, H0+.06, .04+dz*2)], .009, -.005, taper=.1) for sx in (-1, 1) for dz in (-.05, 0, .06)]; rests(hi)
    paint(hi, '#a99c86', [('#6b5a48', 4, 0, .4, .6), ('#c9bfa8', 7, .1, .4, .6), ('#7a4f44', 9, .2, .45, .45)], .38, .1, 4); W = hi.a['w']; tip = sum(W[:, sk.ix(f'l{i}c')] for i in range(8)); tint(hi, tip*.75, '#4a3a2c', .4); tint(hi, ab*sstep(.0, .35, fbm(hi.v, 10, 5, 8, True))*.55, '#5d3a40'); tint(hi, (W[:, 3]+W[:, 4]), '#1f1310', .18)
    for i in range(8): tint(hi, near(hi, sk.pos[sk.ix(f'l{i}b')], .06, .02)*.7, '#5d4433'); tint(hi, near(hi, sk.pos[sk.ix(f'l{i}c')], .045, .01)*.7, '#4d3828')
    lo = follow(hi, decimate(m, 10500), 1); parts = [(lo, hi, 0)]
    for sx, x, y, z, r in [(s, *e) for s in (-1, 1) for e in ((.022, .125, .275, .010), (.050, .115, .262, .007), (.030, .098, .312, .006), (.066, .092, .250, .005))]: e = ball((sx*x, H0+y-.012, z), r, 8, 6); one(e, names, 'body'); eh = e.copy(); rests(eh); paint(eh, '#b9b4a4', rough=.08); parts.append((e, eh, 0))
    P, N = scatter(lo, lo.a['w'][:, 2]+lo.a['w'][:, 1]*.4+sum(lo.a['w'][:, sk.ix(f'l{i}{k}')] for i in range(8) for k in 'ab')*.5, 300, 3); hair = cards(P, N, np.tile([0, .1, -.5], (len(P), 1))+N*.8, .045, .009, 1, None, .6, .2, .5); hair.a['w'] = np.repeat(transfer(lo.v, lo.a['w'], P, 3), 4, 0); hair.a['nrm'] = np.repeat(N, 4, 0)
    def P_(n, loop=True, move=None, body_=None, dy=0.):
        c = Clip(sk, n, loop); u = c.u; c.t['body'] = np.stack([0*u, .008*s2(u, 2)+dy, 0*u], 1)
        if body_: body_(c, u)
        FT2 = {i: (move(c, i) if move else np.broadcast_to(FT[i], (n, 3))) for i in FT}; legs_ik(c, L, FT2, {i: np.eye(3) for i in FT}, pole); return c
    ph = {i: ((i % 2)*.5+(0 if i < 4 else .5)+(i % 4)*.06) % 1 for i in range(8)}
    def fid(c, u): c.add('abdomen', 3*s2(u, 2, .2)); [c.add(f'palp_{s}', 12*s2(u, 5, k), 0, 0) for s, k in (('l', 0), ('r', .4))]; [c.add(f'fang_{s}', -8+8*s2(u, 2, k), 0, 0) for s, k in (('l', 0), ('r', .1))]
    def feel(c, i): return FT[i]+(ease(c.sec, [(0, (0, 0, 0)), (1.2, (0, 0, 0)), (1.4, (0, .16, .06)), (1.6, (0, .02, .12)), (1.75, (0, .13, .10)), (1.95, (0, .0, .05)), (2.3, (0, 0, 0)), (9, (0, 0, 0))]) if i == 0 else 0)
    idle = P_(120, move=feel, body_=fid, dy=-.08); mv = P_(36, move=lambda c, i: gait(c, FT, .66, 1.2, .9, ph, .13, i), body_=fid); mv.speed = .9; hn = P_(12, move=lambda c, i: gait(c, FT, .45, .4, 3.9, ph, .15, i), body_=lambda c, u: (c.add('abdomen', 7*s2(u, 2), 5*s2(u)), c.add('body', 3*s2(u, 2), 3*s2(u)), c.add('fang_l', -40), c.add('fang_r', -40)), dy=-.06); hn.speed = 3.9
    def ab_(c, u): c.add('body', E1(c, [(0, 0), (.3, -36), (.45, 14), (.6, 12), (1, 0)])); c.t['body'][:, 1] += E1(c, [(0, 0), (.3, .12), (.45, -.06), (1, 0)]); c.t['body'][:, 2] += E1(c, [(0, 0), (.3, -.18), (.45, .45), (.6, .42), (1, 0)]); [c.add(f'fang_{s}', E1(c, [(0, 0), (.3, -70), (.44, -70), (.52, 25), (1, 0)])) for s in 'lr']
    def am(c, i): return FT[i]+(ease(c.sec, [(0, (0, 0, 0)), (.3, (0, .75, .1)), (.45, (-(1 if i < 4 else -1)*.25, .05, .62)), (.65, (-(1 if i < 4 else -1)*.25, .0, .5)), (1, (0, 0, 0))]) if i % 4 == 0 else 0)
    at = P_(31, False, move=am, body_=ab_); at.meta['hit'] = .47; sn = P_(42, body_=lambda c, u: (fid(c, u), c.add('body', 6*s2(u), 0, 9*s2(u, 1, .25)), c.tremor('body', 3, 10)), dy=-.24)
    def dc(c, u): c.add('body', 0, 0, E1(c, [(0, 0), (.2, -14), (.75, 176), (1.6, 180)])); c.t['body'][:, 1] += E1(c, [(0, 0), (.3, .30), (.6, .12), (.85, -.24), (.95, -.20), (1.6, -.24)])
    die = Clip(sk, 50, False); u = die.u; die.t['body'] = np.zeros((50, 3)); dc(die, u); cu = E1(die, [(0, 0), (.2, -.1), (.75, .85), (1.3, 1), (1.6, 1)])
    for i in range(8): d = norm((FT[i]-[0, FT[i][1], .05])); ax = np.cross(d, [0, 1, 0]); ax = norm(ax); rv = lambda deg: Ro.from_rotvec(np.outer(np.radians(deg)*cu, ax)).as_matrix(); [die.l.__setitem__((slice(None), sk.ix(L[i][k])), rv((-88, -30, -25)[k]+5*(i % 3))) for k in range(3)]
    go2('troglosidae', parts, [surface('chitin', 'leather_white', 3, .65, .002, spots=.4, hue=.15, micro=.0004)], sk, dict(idle=idle, move=mv, hunt=hn, attack=at, stunned=sn, die=die), {'entity.troglosidae': {}}, hair=hair, hair_tex=strands(128, 3, '#86745c'), height=1.1, focus=[0, .5, .15], eyes=[[.022, H0+.11, .28], [-.022, H0+.11, .28]], eyeJoint='body')

def wing_tex(res, seed, base, dark, pale, hind):
    """dusty wing drawn in uv space: u along span, v chord (leading edge at v=1). returns linear rgba"""
    y, x = np.mgrid[0:res, 0:res]/res; p = np.stack([x.ravel(), y.ravel(), 0*x.ravel()], 1); f = lambda fr, o=5, s=0, **k: fbm(p, fr, o, seed+s, **k).reshape(res, res)
    if hind: lead = .88-.25*x**2; trail = .5-.46*np.sin(np.pi*np.clip(x*1.02, 0, 1)**.75)
    else: lead = .86+.10*np.sin(np.pi*x**1.4)-.30*np.clip(x-.8, 0, 1)*2.2; trail = .62-.40*np.sin(np.pi*np.clip(x, 0, 1)**1.5*.72)
    n = f(9, 5, 1); a = (y < lead+.012*f(20, 3, 7)) & (y > trail+.05*n+.03*np.abs(np.sin(x*21))) & (x < .985-.05*np.abs(f(7, 3, 2))); holes = (f(6, 4, 9) > .40) & (x > .45); a &= ~holes
    t = np.clip((lead-y)/(lead-trail+1e-3), 0, 1); vein = np.zeros((res, res))
    for k in range(9): c = (k+.5)/9; path = c*np.clip(x*1.6, 0, 1)**.6+.35*(1-np.clip(x*1.6, 0, 1)**.6); vein = np.maximum(vein, np.exp(-((t-path)/.010)**2))
    c = np.tile(lin(base), (res, res, 1))*(1+.9*f(14, 5, 3)[..., None]+.5*f(90, 2, 4)[..., None]); mix = lambda c, w, h: c*(1-np.clip(w, 0, 1)[..., None])+lin(h)*np.clip(w, 0, 1)[..., None]
    band = lambda c0, w, s: np.exp(-((x-c0-.06*np.sin(t*7+s)-.03*f(12, 3, s))/w)**2); c = mix(c, band(.34, .035, 1)*.8, dark); c = mix(c, band(.70, .05, 5)*.75, dark); c = mix(c, band(.76, .018, 5)*.8, pale); c = mix(c, sstep(.86, .97, x+.05*n)*.7, dark); c = mix(c, vein*.55, dark)
    ex, ey = (.52, .44) if hind else (.54, .62); r = np.hypot((x-ex)*1.5, (y-ey))*(1+.10*n); c = mix(c, sstep(.115, .10, r), dark); c = mix(c, sstep(.085, .075, r)*.85, pale); c = mix(c, sstep(.055, .045, r), '#0c0908'); c = mix(c, sstep(.2, 0, x)*.6, dark); return np.concatenate([np.clip(c, 0, 1), a[..., None].astype(float)], -1)
def moth(fem):
    K = 1.0 if fem else .52; H0 = 1.35; rs = np.random.RandomState(3+fem); c3 = lambda x, y, z: np.array([x*K, H0+y*K, z*K]); names, par, pos = ['root', 'body', 'abd1', 'abd2', 'head'], [-1, 0, 1, 2, 1], [np.zeros(3), c3(0, 0, 0), c3(0, -.01, -.14), c3(0, -.05, -.42), c3(0, .02, .17)]; S = SDF(); fat = 1.15 if fem else .85
    S.ball(c3(0, .01, .03), .135*K, .05*K, (1, 1, 1.2)); S.chain([c3(0, -.01, -.12), c3(0, -.025, -.30), c3(0, -.07, -.52), c3(0, -.12, -.72)], [.10*K*fat, .118*K*fat, .085*K*fat, .02*K], .04*K); S.ball(c3(0, .02, .22), .072*K, .03*K, (1.1, .95, 1)); segs = [('body', c3(0, 0, -.06), c3(0, 0, .10)), ('abd1', c3(0, -.015, -.18), c3(0, -.04, -.36)), ('abd2', c3(0, -.06, -.46), c3(0, -.12, -.72)), ('head', c3(0, .02, .21), c3(0, .02, .27))]; L = []
    for i, (sx, z, fz) in enumerate([(s, z, f) for s in (1, -1) for z, f in ((.10, .30), (.02, .05), (-.06, -.24))]):
        A, B, E, F = c3(sx*.06, -.10, z), c3(sx*.24, -.16, z+fz*.45), c3(sx*.27, -.38, z+fz*.8), c3(sx*.31, -.50, z+fz*1.05); n0 = len(names); names += [f'l{i}a', f'l{i}b']; par += [1, n0]; pos += [A, B]; segs += [(f'l{i}a', A, B), (f'l{i}b', B, F)]; S.chain([A, B], [.022*K, .013*K], .01*K, step=.05*K); S.chain([B, E, F], [.013*K, .009*K, .004*K], .005*K, step=.05*K)
    S.chain([c3(0, -.03, .27), c3(0, -.09, .30), c3(0, -.12, .26), c3(0, -.09, .235)], [.011*K, .009*K, .007*K, .004*K], .005*K); wj = {}
    for sx, s in ((1, 'l'), (-1, 'r')):
        for w, z, sp in (('f', .07, 1.02), ('h', -.05, .72)): n0 = len(names); names += [f'w{w}1_{s}', f'w{w}2_{s}']; par += [1, n0]; pos += [c3(sx*.07, .07, z), c3(sx*(.07+sp*.5), .07, z-.05)]; wj[w+s] = (n0, sp, z)
    sk = Skel(names, par, pos); m = biggest(S.mesh(.0075*K)); segw(m, sk, segs, .02*K); hi = fine(m, 1); ab = hi.a['w'][:, 2]+hi.a['w'][:, 3]; hi.disp(K*ab*.011*np.sin((hi.v[:, 2]/K-hi.v[:, 1]/K*.2+H0/K*.2)*62)+.003*K*fbm(hi.v, 60/K, 3)); rests(hi); base, dk, pl = ('#4a3527', '#1c130f', '#8d7656') if fem else ('#9a8361', '#4d3c2a', '#c9b48a'); paint(hi, base, [(dk, 5/K, 0, .4, .6), (pl, 9/K, .1, .4, .5)], .85, .06, 4); tint(hi, ab*sstep(.2, .8, np.sin((hi.v[:, 2]/K-hi.v[:, 1]/K*.2+H0/K*.2)*62-1.4))*.7, dk); tint(hi, sum(hi.a['w'][:, sk.ix(f'l{i}b')] for i in range(6))*.8, dk, .5); lo = follow(hi, decimate(m, 4600 if fem else 3600), 1); parts = [(lo, hi, 0)]
    for sx in (-1, 1): e = ball(c3(sx*.058, .03, .245), np.array([.034, .044, .040])*K, 14, 10); one(e, names, 'head'); eh = subdiv(e, 2); hx = cells(eh.v, 190/K, 3); eh.disp(-.0012*K*sstep(.0, .5, hx[:, 0])); rests(eh); paint(eh, '#1a0f0c', rough=.16); tint(eh, sstep(.5, 0, hx[:, 0])*.35, '#6b3a20'); parts.append((e, eh, 0))
    # wings: curved sheets on their own drawn texture
    W_, tx = [], []; nx, ny = 11, 6
    for (k, (n0, sp, z)) in wj.items():
        w, s = k[0], k[1]; sx = 1 if s == 'l' else -1; ch = .62 if w == 'f' else .60; hy = .92 if w == 'f' else .86; V, F, U, W0 = [], [], [], []
        for i in range(nx+1):
            for j in range(ny+1): u, v = i/nx, j/ny; V.append(c3(sx*(.05+u*sp*1.05), .07+.05*np.sin(np.pi*u)*(.4+v)-.05*(1-v)*u-(.012 if w == 'h' else 0), z+(v-hy)*ch+u*(.16 if w == 'f' else -.12))); b2 = float(sstep(.35, .65, u)); r = np.zeros(sk.n); r[n0], r[n0+1] = 1-b2, b2; W0.append(r)
        for i in range(nx):
            for j in range(ny): q = [i*(ny+1)+j, (i+1)*(ny+1)+j, (i+1)*(ny+1)+j+1, i*(ny+1)+j+1]; uvq = [[(a//(ny+1))/nx*.5+(.5 if w == 'h' else 0), (a % (ny+1))/ny] for a in q]; F.append(q if sx < 0 else q[::-1]); U.append(uvq if sx < 0 else uvq[::-1])
        g = M(V, F, U); g.a['w'] = np.array(W0); W_.append(g)
    wings = join(W_); R_ = 512 if not fem else 768; tex = np.concatenate([wing_tex(R_, 5+fem, base, dk, pl, False), wing_tex(R_, 9+fem, base, dk, pl, True)], 1); from scipy.ndimage import zoom; tex = tex[:, ::1]
    P, N = scatter(lo, lo.a['w'][:, 1]*(np.abs(lo.v[:, 2]) < .14*K)*1.+lo.a['w'][:, 4]*.5+lo.a['w'][:, 2]*.35, 300 if fem else 230, 4); hair = cards(P, N, np.tile([0, -.1, -.7], (len(P), 1))+N*.5, .10*K, .04*K, 2, None, .5, .35, .3); hair.a['w'] = np.repeat(transfer(lo.v, lo.a['w'], P, 3), 6, 0); hair.a['nrm'] = np.repeat(N, 6, 0)
    ant = [] # feathered antennae
    for sx in (-1, 1):
        A_ = curve([c3(sx*.03, .08, .26), c3(sx*.12, .20, .38), c3(sx*.27, .27, .42)], n=7); wd = (.055 if fem else .13)*K
        V, F, U = [], [], []
        for i, p in enumerate(A_): t = i/6; ww = wd*np.sin(np.pi*min(t*.85+.12, 1)); sd = np.array([-sx*.45, .75, .5]); V += [p-norm(sd)*ww, p, p+norm(sd)*ww]
        for i in range(6):
            for q in (0, 1): F.append([3*i+q, 3*i+q+1, 3*i+q+4, 3*i+q+3]); v0, v1 = ((.35, 1), (1, .35))[q]; ua, ub = .76+.23*i/6, .76+.23*(i+1)/6; U.append([[ua, v0], [ua, v1], [ub, v1], [ub, v0]])
        a = M(V, F, U); one(a, names, 'head'); a.a['nrm'] = a.n(); ant.append(a)
        st = tube(A_, [.007*K, .003*K], 5, .04*K, n=6); one(st, names, 'head'); sh = st.copy(); rests(sh); paint(sh, dk); parts.append((st, sh, 0))
    hair = join([hair]+ant)
    def fly(sec, beats, amp, pitch, bob, loop=True, mid=8, legs=35):
        n = int(round(sec*30)); c = Clip(sk, n, loop); u = c.u; ph = u*beats; f = s2(ph); g = s2(ph, 1, -.16); c.p[:, 1] = -bob*K*s2(ph, 1, .2)+.05*K*s2(u, 1); c.p[:, 0] = .05*K*s2(u, 1, .3); c.add('body', pitch+2.5*s2(ph, 1, .3), 0, 3*s2(u, 1, .1))
        for sx, s in ((1, 'l'), (-1, 'r')): c.add(f'wf1_{s}', 9*s2(ph, 1, .25), 0, sx*(mid+amp*f)); c.add(f'wf2_{s}', 0, 0, sx*(amp*.42*g)); c.add(f'wh1_{s}', 6*s2(ph, 1, .2), 0, sx*(mid*.6+amp*.85*s2(ph, 1, -.07))); c.add(f'wh2_{s}', 0, 0, sx*(amp*.36*s2(ph, 1, -.24)))
        for i in range(6): c.add(f'l{i}a', legs*.4, 0, (1 if i < 3 else -1)*(-18+4*s2(ph, 1, i*.1))); c.add(f'l{i}b', legs*.6+5*s2(ph, 1, i*.13), 0, (1 if i < 3 else -1)*-22)
        c.add('abd1', 6+4*s2(ph, 1, -.1)); c.add('abd2', 6+5*s2(ph, 1, -.2)); return c
    b = 1 if fem else 1.35; idle = fly(2.4, round(12*b), 46, -14, .05, legs=30); mv = fly(1.2, round(7*b), 50, 4, .06); hn = fly(.6, round(5*b), 56, 14, .05, mid=2, legs=-25); hv = fly(1.6, round(9*b), 44, -32, .06, legs=-10)
    n = 60; land = Clip(sk, 120, True); u = land.u  # settled, belly to the surface behind it: wings roofed back, slow pump
    for sx, s in ((1, 'l'), (-1, 'r')): pu = 5*s2(u, 2)+4*np.maximum(0, s2(u, 5))**6; land.add(f'wf1_{s}', 0, sx*34, sx*(-10+pu)); land.add(f'wh1_{s}', 0, sx*14, sx*(-13+pu*.7))
    land.add('abd1', 2*s2(u, 4)); land.add('head', 0, 5*s2(u, 1), 0); land.p[:, 1] = -H0+.50*K
    at = fly(.9, 7, 50, 0, .04, False); t = at.sec; at.add('body', E1(at, [(0, 0), (.25, -34), (.42, -58), (.6, -40), (.9, 0)])); at.p[:, 2] += K*E1(at, [(0, 0), (.25, -.35), (.42, .75), (.6, .7), (.9, 0)]); at.p[:, 1] += K*E1(at, [(0, 0), (.25, .30), (.42, -.10), (.9, 0)]); at.meta['hit'] = .42
    for i in range(6): at.add(f'l{i}a', -40*E1(at, [(0, 0), (.3, 1), (.42, 1.6), (.55, -.4), (.9, 0)]), 0, 0)
    sn = fly(1.2, 13, 24, -5, .02); sn.add('body', 14*s2(sn.u), 0, 26*s2(sn.u, 1, .25)); sn.p[:, 1] -= .45*K+.12*K*s2(sn.u, 2); die = fly(1.7, 9, 40, 0, .02, False); e = E1(die, [(0, 1), (.7, .5), (.95, 0), (1.7, 0)]); fold = 1-e
    for j in range(1, sk.n): die.l[:, j] = mixr(np.tile(np.eye(3), (die.T, 1, 1)), die.l[:, j], np.clip(e+.12, 0, 1))
    die.add('body', 20*fold, 40*fold, E1(die, [(0, 0), (.5, -40), (.95, 164), (1.7, 168)])); die.p[:, 1] = E1(die, [(0, 0), (.2, .08), (.95, -H0+.15*K), (1.05, -H0+.19*K), (1.2, -H0+.15*K), (1.7, -H0+.15*K)])
    for s in 'lr': die.add(f'wf1_{s}', 0, 0, (12 if s == 'l' else -12)*fold)
    nm = 'deathmoth_female' if fem else 'deathmoth_male'; W2 = dict(hoverHeight=H0, flies=True, hingeJoint='body')
    def ex(g, T): g.g['materials']; mw = g.material('wing', tex, rough=.92, metal=0., cutoff=.5, double=True); g.mesh('wings', wings, wings.a['w'], mw)
    go2(nm, parts, [surface('fur', 'curly_teddy_natural', 5/K**.5, .6, .003*K, hue=0)], sk, dict(idle=idle, move=mv, hunt=hn, attack=at, stunned=sn, die=die, hover=hv, land=land), {f'entity.{nm}': W2}, hair=hair, hair_tex=strands(256, 6, '#5b4531' if fem else '#ab9470'), extra=ex, height=1.4 if fem else .8, cage=.01*K, ray=.03*K, res=1024 if fem else 512, focus=[0, H0, .1], centre=[0, H0*.9, 0], eyes=[rnd(c3(sx*.058, .03, .27)) for sx in (1, -1)], eyeJoint='head')
    if not fem: small_moth(tex, wings, lo)
def small_moth(tex, wings, lo):
    """one 14 cm insect for the swarm: 3 joints, about 150 triangles, meant to be instanced"""
    sk = Skel(['body', 'wing_l', 'wing_r'], [-1, 0, 0], [(0, 0, 0), (.006, .004, 0), (-.006, .004, 0)]); b = tube([(0, .002, .03), (0, .003, .012), (0, 0, -.012), (0, -.006, -.045)], [.006, .010, .008, .002], 6, n=6); b.uv[:] = b.uv*.02+[.03, .55]; one(b, sk.names, 'body'); P = [b]
    for sx, s in ((1, 'l'), (-1, 'r')):
        for u0, z0, sp, ch in ((0, .012, .075, .05), (.5, -.008, .055, .048)):
            V, F, U = [], [], []
            for i in range(4):
                for j in range(3): V.append((sx*(.004+i/3*sp), .004+.006*np.sin(i/3*np.pi), z0+(j/2-.75)*ch+(i/3)*(.012 if not u0 else -.008)))
            for i in range(3):
                for j in range(2): q = [i*3+j, i*3+3+j, i*3+4+j, i*3+1+j]; uq = [[(a//3)/3*.5+u0, (a % 3)/2] for a in q]; F.append(q if sx < 0 else q[::-1]); U.append(uq if sx < 0 else uq[::-1])
            w = M(V, F, U); one(w, sk.names, f'wing_{s}'); P.append(w)
    m = join(P); fl = Clip(sk, 6, True); fl.p[:, 1] = -.006*s2(fl.u, 1, .2); [fl.add(f'wing_{s}', 0, 0, sx*(10+58*s2(fl.u))) for sx, s in ((1, 'l'), (-1, 'r'))]; g = GLB('mortis_moth'); import cv2; t = cv2.resize(tex.astype(np.float32), (512, 256), interpolation=cv2.INTER_AREA); t[..., :3] *= .45; mt = g.material('moth', t, rough=.9, metal=0., cutoff=.45, double=True); g.skeleton(sk, {'fly': fl}); g.mesh('moth', m, m.a['w'], mt); g.save()
    manifest('entity.mortisdoptera', file='mortis_moth.glb', forward='+z', clips={'fly': dict(loop=True, sec=.2)}, height=1.8, swarm=dict(count=110, scale=[.7, 1.5], radius=.85, centre=[0, 1.1, 0], heightRange=[.15, 1.95], speed=[1.2, 3.0], hunt=dict(radius=.55, speed=[3, 5.5]), wing=dict(joints=['wing_l', 'wing_r'], hinge=[.006, .004, 0], axis='z', degrees=58, hz=[9, 15]), stunned='scatter to radius 1.6 and sink', die='fall to y 0 with wings still'))

def the_thing():
    Y = 1.7; S = SDF(); prof = [(3.6, 1.0, .15), (2.6, 1.42, .12), (1.2, 1.62, .05), (-.8, 1.45, .0), (-3.2, 1.05, .05), (-5.8, .66, .1), (-8.2, .34, .15), (-10.2, .13, .2)]; names, par, pos = ['root', 'head', 'jaw'], [-1, 0, 1], [np.zeros(3), (0, Y, 1.0), (0, Y-.35, 1.6)]
    for (z, r, dy), (z2, r2, dy2) in zip(prof, prof[1:]): S.cone((0, Y+dy, z), (0, Y+dy2, z2), r, r2, .35, (.80, 1, 1))
    S.ball((0, Y+.55, 2.7), 1.15, .5, (1, .62, 1.2)); S.cone((0, Y-.72, 1.6), (0, Y-.62, 4.05), .85, .58, .25, (1.1, .5, 1.05))        # jaw longer than the skull
    S.p.append((np.array([0, Y+.02, 2.0]), np.array([0, Y-.02, 5.2]), .62, .92, -.22, (1.35, .46, 1)))    # gape
    for sx in (-1, 1): S.ball((sx*.66, Y+.80, 2.95), .30, .25); S.p.append((np.array([sx*.80, Y+.84, 3.12]),)*2+(.15, .15, -.06, (1, 1, 1)))
    for sx in (-1, 1):
        for k in range(5): z = .9-.32*k; S.p.append((np.array([sx*1.42, Y+.6, z]), np.array([sx*1.32, Y-.8, z+.25]), .05, .06, -.09, (1, 1, 1)))
    seg = [(-0.8), (-2.8), (-4.8), (-6.8), (-8.6)]
    for i, z in enumerate(seg): names.append(f's{i}'); par.append(0 if i == 0 else len(names)-2); pos.append((0, Y+.05, z))
    lp = [(0, Y+1.42, 1.9), (0, Y+2.35, 2.6), (.05, Y+2.55, 3.9), (.10, Y+1.75, 4.95)]
    for i in range(3): names.append(f'lure{i}'); par.append(1 if i == 0 else len(names)-2); pos.append(lp[i])
    for sx, s in ((1, 'l'), (-1, 'r')): names.append(f'fin_{s}'); par.append(3); pos.append((sx*1.1, Y-.45, -.6))
    sk = Skel(names, par, pos); m = biggest(S.mesh(.065)); m.smooth(3); L_ = [('head', (0, Y+.3, .6), (0, Y+.6, 3.6))]+[(f's{i}', (0, Y, seg[i]), (0, Y, seg[i+1] if i < 4 else -10.3)) for i in range(5)]; segw(m, sk, L_, .45); jw = sstep(Y-.12, Y-.28, m.v[:, 1]+.12*(m.v[:, 2]-3))*sstep(1.3, 2.1, m.v[:, 2]); m.a['w'] *= (1-jw)[:, None]; m.a['w'][:, 2] += jw
    hi = fine(m, 2); inside = sstep(1.45, 1.0, np.hypot((hi.v[:, 0])/1.0, (hi.v[:, 1]-Y)/.5))*sstep(1.9, 2.5, hi.v[:, 2])*sstep(4.6, 4.0, hi.v[:, 2]); hi.disp(.05*fbm(hi.v, 1.1, 5, 2, True, stretch=(1, 1, .45))+.018*fbm(hi.v, 5, 4, 3)); lat = hi.v[:, 1]-(Y+.25); hi.disp(-.05*np.exp(-(lat/.07)**2)*(hi.v[:, 2] < .4)); rests(hi)
    paint(hi, '#2c3a3c', [('#101a1d', .5, -.1, .35, .8), ('#5d6a62', .9, .1, .4, .55), ('#7a7a68', 2.2, .22, .45, .5), ('#3a2f2c', 1.5, .15, .45, .4)], .34, .12, 4); tint(hi, sstep(Y+.1, Y-1.2, hi.v[:, 1])*.45, '#7d8478'); tint(hi, inside*.85, '#2a1213', .2); pores = cells(hi.v, 2.6, 7); tint(hi, (pores[:, 0] < .13)*.8, '#9aa79a', .2); lo = follow(hi, decimate(m, 7200), 1); parts = [(lo, hi, 0)]
    # teeth: glassy, uneven, some folded inward; snapped to the lips
    rs = np.random.RandomState(6); jv = m.a['w'][:, 2] > .5
    for up in (1, -1):
        ring = m.v[(~jv if up > 0 else jv) & (m.v[:, 2] > 1.8)]; T = cKDTree(ring)
        for k, a in enumerate(np.linspace(-1.30, 1.30, 17 if up > 0 else 15)):
            z0, rx, rz = 2.3, 1.02, 1.62 if up > 0 else 1.78; q = np.array([np.sin(a)*rx, Y+(.38 if up > 0 else -.42), z0+np.cos(a)*rz]); p = ring[T.query(q)[1]]; Lh = rs.uniform(.30, .85)*(1.15-.35*abs(a)); o = np.array([np.sin(a), 0, np.cos(a)]); p = p-o*.05+[0, .06*up, 0]; c1 = p-[0, up*Lh*.5, 0]+o*.07; tp = p-[0, up*Lh, 0]-o*.10; t = tube([p, c1, tp], [.060, .042, .006], 6, .1, n=5); one(t, names, 'head' if up > 0 else 'jaw'); th = subdiv(t, 1); rests(th); paint(th, '#a9a585', [('#5b4c34', 5, 0, .4, .6)], .16); tint(th, near(th, p, .16, .02)*.8, '#3a1f1c'); parts.append((t, th, 0))
    for sx in (-1, 1): e = ball((sx*.80, Y+.84, 3.08), .15, 14, 10); one(e, names, 'head'); eh = subdiv(e, 1); rests(eh); paint(eh, '#8a9a92', rough=.06); tint(eh, near(eh, (sx*.86, Y+.86, 3.22), .10, .07), '#11181a'); parts.append((e, eh, 0))
    st = tube(lp, [.11, .06, .045, .05], 8, .3, n=16); segw(st, sk, [(f'lure{i}', lp[i], lp[i+1]) for i in range(3)], .12); sh = subdiv(st, 1); rests(sh); paint(sh, '#26322f'); parts.append((st, sh, 0)); bp = np.array(lp[3])-[0, .10, -.02]; bl = ball(bp, (.17, .21, .17), 14, 10); one(bl, names, 'lure2'); bh = subdiv(bl, 1); bh.disp(.02*fbm(bh.v, 7, 3)); rests(bh); paint(bh, '#7d9a86', rough=.2); bh.a['Emi'] = np.outer(sstep(-.5, .3, fbm(bh.v, 6, 4, 2))*.9+.1, lin('#a8d8b4')); parts.append((bl, bh, 0))
    for k in range(5): a = k*1.26; tt = tube([bp-[0, .14, 0], bp+[.10*np.cos(a), -.38, .10*np.sin(a)], bp+[.16*np.cos(a+.6), -.72-.1*(k % 2), .16*np.sin(a+.6)]], [.022, .012, .004], 5, .2, n=6); one(tt, names, 'lure2'); th = tt.copy(); rests(th); paint(th, '#3d5247'); th.a['Emi'] = np.outer(np.exp(-((th.a['t']-1)/.12)**2), lin('#a8d8b4')); parts.append((tt, th, 0))
    def fin(rows, joints, thick=.03): # rows: list of (root point, tip point)
        nr = len(rows); V, F = [], []
        for sd in (0, 1):
            for a, b_ in rows:
                a, b_ = np.array(a, float), np.array(b_, float)
                for t in np.linspace(0, 1, 5): V.append(a*(1-t)+b_*t)
        V = np.array(V); F = [[i*5+j, i*5+5+j, i*5+6+j, i*5+1+j] for i in range(nr-1) for j in range(4)]; f = M(V[:nr*5], F); n_ = f.n(); g = M(np.r_[f.v+n_*thick, f.v-n_*thick], F+[[q+nr*5 for q in x[::-1]] for x in F]); segw(g, sk, joints, .4); g2 = subdiv(g, 3); r = np.r_[np.repeat(np.arange(nr), 5)]*1.0; g2.disp(.02*np.sin(g2.v @ np.array([9, 0, 23.]))); rests(g2); paint(g2, '#22302f', [('#0f1718', 1, 0, .4, .7), ('#5a5a4c', 2, .15, .45, .5)], .4); parts.append((g, g2, 0))
    ds = [(z, .55+.25*np.sin(z*2.1)) for z in np.linspace(-1.2, -9.4, 13)]; pr = lambda z: np.interp(-z, [-p[0] for p in prof], [p[1] for p in prof]); fin([((0, Y+pr(z)*.95, z), (.06*np.sin(z*3), Y+pr(z)+h, z-.55)) for z, h in ds], L_[1:]); fin([((0, Y+.15+a*.12, -9.9), (0, Y+.2+a*1.5, -11.3-.5*abs(a))) for a in np.linspace(-1, 1, 7)], [('s4', (0, Y, -9), (0, Y, -11))])
    for sx, s in ((1, 'l'), (-1, 'r')): fin([((sx*1.12, Y-.45-.1*k, -.25-.17*k), (sx*(2.35-.12*k), Y-1.0-.12*k, -.9-.42*k)) for k in range(6)], [(f'fin_{s}', (sx*1.1, Y-.5, -.6), (sx*2.2, Y-1, -1.6))])
    def swim(sec, k, amp, loop=True, jaw=0, y=.0):
        n = int(round(sec*30)); c = Clip(sk, n, loop); u = c.u; c.add('root', 1.5*s2(u, k), 0, 3*s2(u, k, .2)); c.p[:, 1] = y+.10*s2(u, k, .1); c.add('head', 1.5*s2(u, k, .1), -amp*.35*s2(u, k), 0); [c.add(f's{i}', 0, amp*(.45+.22*i)*s2(u, k, -.13*i-.1), 0) for i in range(5)]; [c.add(f'lure{i}', 5*s2(u, k, -.1*i), 6*s2(u, k, -.12*i-.2), 0) for i in range(3)]; [c.add(f'fin_{s}', 10*s2(u, k, .1), 0, sx*(14*s2(u, k, .3))) for sx, s in ((1, 'l'), (-1, 'r'))]; c.add('jaw', jaw+1.5*s2(u, k, .3)); return c
    idle = swim(6, 1, 5); mv = swim(3.4, 1, 10); hn = swim(2.0, 1, 14, jaw=6); hn.add('head', -5); mv.speed, hn.speed = 2.4, 3.6
    at = swim(1.8, 1, 8, False); at.p[:, 2] += E1(at, [(0, 0), (.6, -1.0), (.95, 2.6), (1.3, 2.4), (1.8, 0)]); at.p[:, 1] += E1(at, [(0, 0), (.6, -.5), (.95, .55), (1.8, 0)]); at.add('head', E1(at, [(0, 0), (.6, 6), (.88, -24), (1.05, 6), (1.8, 0)])); at.add('jaw', E1(at, [(0, 0), (.55, 4), (.88, 40), (1.02, -10), (1.3, -8), (1.8, 0)])); [at.add(f'lure{i}', E1(at, [(0, 0), (.6, 0), (.9, -34), (1.8, 0)])) for i in range(3)]; at.meta['hit'] = 1.0
    sn = swim(1.6, 1, 6); sn.tremor('head', 5, 5); sn.add('jaw', 12); die = swim(4, 1, 5, False); die.add('root', 0, 0, E1(die, [(0, 0), (1, -12), (3.2, 150), (4, 158)])); die.p[:, 1] += E1(die, [(0, 0), (1, .3), (3.4, .9), (4, .8)]); die.p[:, 0] += E1(die, [(0, 0), (3.4, 1.3), (4, 1.4)]); die.add('jaw', E1(die, [(0, 0), (2.5, 22), (4, 24)])); lure = swim(5, 1, 2.5, y=-1.15); lure.add('jaw', 3); [lure.add(f'lure{i}', 10*s2(lure.u, 2, -.12*i), 9*s2(lure.u, 1, .1*i), 0) for i in range(3)]
    go2('the_thing_on_level_7', parts, [surface('hide', 'coral_mud_01', .45, .65, .03, scan2=None, hue=.1, ao_dist=.8, cav_dist=.2, emit=True)], sk, dict(idle=idle, move=mv, hunt=hn, attack=at, stunned=sn, die=die, lure=lure), {'entity.the_thing_on_level_7': {}}, emit=True, estrength=2.0, height=4.0, length=15.5, cage=.12, ray=.35, light=dict(joint='lure2', at=rnd(bp), color='#a8d8b4', intensity=1.6, range=9), focus=[0, 1.8, 3.2], centre=[0, 1.8, -2], eyes=[[sx*.86, Y+.86, 3.2] for sx in (1, -1)], eyeJoint='head', q=(84, 84, 78))
ALL = dict(clump=clump, neighborhood_watch=neighborhood_watch, troglosidae=troglosidae, deathmoth_male=lambda: moth(False), deathmoth_female=lambda: moth(True), the_thing_on_level_7=the_thing)
if __name__ == '__main__':
    for n in sys.argv[1:]: ALL[n]()
