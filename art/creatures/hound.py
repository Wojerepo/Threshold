"""Hound: a person on four limbs that were lengthened to suit, running on open hands, a mat of long hair over the shoulders and face."""
from lib.common import *
b = Body(macro('male', 'old', 'averagemuscle', 'minweight', k=.75, extra=[('universal-male-young-maxmuscle-minweight', .3)]), 1.78)
# --- bind pose on all fours
def handup(s): j = lambda n: b.j[b.ix(f'{n}_{s}')]; f = j('fingers1')-j('hand'); t = j('thumb1')-j('hand'); return norm(np.cross(f, t))*(1 if s == 'l' else -1)
hu = {s: handup(s) for s in 'lr'}; G = {'hips': rot(80), 'spine': rot(72), 'chest': rot(88), 'neck': rot(58), 'head': rot(22), 'jaw': rot(34)}
for s, g in (('l', 1), ('r', -1)):
    G[f'shoulder_{s}'] = rot(80, 0, g*-22); G[f'upperarm_{s}'] = aim(b, f'upperarm_{s}', f'forearm_{s}', (g*.16, -.88, -.42), (0, 0, 1), (0, 0, 1)); G[f'forearm_{s}'] = aim(b, f'forearm_{s}', f'hand_{s}', (g*-.04, -1, .22), (0, 0, 1), (0, 0, 1)); G[f'hand_{s}'] = aim(b, f'hand_{s}', f'fingers1_{s}', (g*.12, -.42, 1), (0, 1, .4), hu[s])
    for f in ('fingers', 'index', 'thumb'): G[f'{f}1_{s}'] = rot(-14, g*{'fingers': 4, 'index': -10, 'thumb': -24}[f], 0) @ G[f'hand_{s}']; G[f'{f}2_{s}'] = rot(22, 0, 0) @ G[f'{f}1_{s}']
    G[f'thigh_{s}'] = rot(-52, 0, g*7); G[f'shin_{s}'] = rot(44, 0, 0); G[f'foot_{s}'] = rot(26, 0, 0); G[f'toe_{s}'] = rot(-4, 0, 0)
ln = {'neck': 1.35, 'spine': 1.12, 'chest': 1.1}; th = {'neck': .95, 'head': .96}
for s in 'lr': ln.update({f'upperarm_{s}': 1.3, f'forearm_{s}': 1.5, f'hand_{s}': 1.12, f'fingers1_{s}': 1.35, f'fingers2_{s}': 1.4, f'index1_{s}': 1.3, f'index2_{s}': 1.4, f'thigh_{s}': 1.02, f'shin_{s}': 1.12, f'foot_{s}': 1.75}); th.update({f'hand_{s}': 1.15, f'thigh_{s}': .85, f'shin_{s}': .88, f'foot_{s}': .85, f'upperarm_{s}': 1.12, f'forearm_{s}': 1.08})
b.repose(length=ln, thick=th, glob=G).ground()
# hands and feet should share the floor: drop the limb ends by a small whole-body pitch
J = lambda n: b.j[b.ix(n)]
def low(n): w = b.w[:13380, b.ix(n)] > .5; return b.m.v[:13380][w][:, 1].min()
print('hand', low('fingers2_l'), 'foot', low('toe_l'), 'shoulder', J('upperarm_l'), 'head', J('head'))
# --- stretch the face into a muzzle that still reads as a man's jaw
X = b.R['head']; o = J('head'); q = (b.m.v-o) @ X; hw = b.w[:, b.ix('head')]+b.w[:, b.ix('jaw')]; low_ = 1-sstep(.045, .085, q[:, 1]); fr = sstep(.02, .11, q[:, 2])*hw*low_; b.m.v += (fr*.062)[:, None]*X[:, 2]; b.m.v -= ((q[:, 0]*.24)*fr)[:, None]*X[:, 0]
jw = b.j[b.ix('jaw')]
sk = sk_of(b); body = b.part(); hi = subdiv(body, 2); anatomy(hi, b, 1.35)
q = (hi.v-o) @ X; hw = hi.a['w'][:, b.ix('head')]+hi.a['w'][:, b.ix('jaw')]
for sx in (-1, 1): # sunken temples and cheeks, sockets, drawn lip folds
    hi.disp(-.012*near(hi, o+X @ np.array([sx*.062, .045, .095]), .045)); hi.disp(-.010*near(hi, o+X @ np.array([sx*.034, .072, .125]), .026)); hi.stroke([o+X @ np.array([sx*.02, .10, .14]), o+X @ np.array([sx*.055, .092, .115])], .014, .006)
    for k in range(3): hi.stroke([o+X @ np.array([sx*(.022+.009*k), .045-.012*k, .185-.012*k]), o+X @ np.array([sx*(.044+.004*k), .02-.02*k, .150-.014*k])], .006, -.004, taper=.2)
hi.disp(.0035*fbm(hi.v, 22, 4, 3, True)); hi.a['rest'] = hi.v.copy()
paint(hi, '#6b5a50', [('#3a2c28', 4, 0, .35, .8), ('#7d5a50', 11, .1, .4, .55), ('#8b8172', 6, .15, .45, .5), ('#241c1a', 18, .2, .45, .7)], .52, .1, 5)
W = hi.a['w']; ends = sum(W[:, b.ix(f'{n}_{s}')] for n in ('hand', 'fingers1', 'fingers2', 'index1', 'index2', 'thumb1', 'thumb2', 'foot', 'toe') for s in 'lr'); tint(hi, ends*.72*(.7+.5*fbm(hi.v, 20, 3)), '#1d1714', .7); tint(hi, near(hi, o+X @ np.array([0, 0, .19]), .07)*.8, '#2c1512', .28)
for sx in (-1, 1): tint(hi, near(hi, o+X @ np.array([sx*.036, .07, .13]), .034)*.85, '#1a100e', .3)
lo = decimate(body, 8600)
bvl = cKDTree(hi.v); _, i = bvl.query(lo.v); # follow the sculpted form
from lib.mesh import transfer as tf
sm = hi.copy(); sm.smooth(2); lo.v = sm.v[i]*.6+lo.v*.4
# --- teeth: too long, crowded, a man's shape. eyes: wet and small
parts_h, parts_l = [hi], [lo]; rs = np.random.RandomState(3)
for grp, jn, n, sg in (('helper-upper-teeth', 'head', 17, 1), ('helper-lower-teeth', 'jaw', 15, -1)):
    P, O, U = arch(b, grp, n, .001)
    for k in range(n):
        c = abs(k-(n-1)/2)/((n-1)/2); L = (.023 if .25 < c < .55 else .015)*rs.uniform(.8, 1.25); t = place(tooth(.0047, L, .35 if .2 < c < .6 else .6, 7), P[k]+U*sg*.008, -U*sg+O[k]*.25+rs.normal(0, .1, 3), O[k]); one(t, sk.names, jn); t.a['rest'] = t.v.copy(); paint(t, '#9a875c', [('#4a3520', 60, 0, .4, .7)], .3, .05, k); parts_h.append(t); parts_l.append(t.copy())
for sx in (-1, 1):
    e = ball(o+X @ np.array([sx*.0325, .070, .108]), .0135, 14, 9); one(e, sk.names, 'head'); e.a['rest'] = e.v.copy(); paint(e, '#0b0908', rough=.08, rvar=0); tint(e, near(e, o+X @ np.array([sx*.0325, .070, .121]), .007), '#b7a88a', .06); parts_h.append(e); parts_l.append(e.copy())
H, L_ = join(parts_h), join(parts_l)
# --- hair
hw = lo.a['w']; N = lo.n(); cx = np.array([hw[:, b.ix(n)] for n in ('chest', 'spine', 'hips', 'neck', 'head')]); up = sstep(.1, .7, N[:, 1]); ql = (lo.v-o) @ X
dens = (cx[0]+cx[3]*1.6+cx[1]*.75+cx[2]*.3)*up+hw[:, b.ix('head')]*(sstep(.08, .13, ql[:, 1])*1.5+sstep(.02, -.03, ql[:, 2])*.8)*2.2
for s in 'lr': dens += hw[:, b.ix(f'shoulder_{s}')]*up*.8+hw[:, b.ix(f'upperarm_{s}')]*.35
P, Nn = scatter(lo, dens, 400, 2); back = np.array([0, -.35, -.8]); fl = np.tile(back, (len(P), 1)); fl[:, 0] += np.sign(P[:, 0])*np.minimum(np.abs(P[:, 0])*7, .9); qh = (P-o) @ X; f = (qh[:, 1] > .06) & (qh[:, 2] > .0) & (qh[:, 1] < .3); fl[f] = X @ np.array([0, -.6, .55])+np.c_[np.sign(qh[f, 0])*.5, 0*qh[f, 0], 0*qh[f, 0]]
ln_ = np.where(f, .24, np.where(P[:, 1] > .8, .30, .22)); ln_[P[:, 1] < .62] = .10; hair = cards(P, Nn, fl, ln_, np.where(P[:, 1] < .62, .03, .055), 3, np.random.RandomState(5), .35, .75, .2); bindw(hair, lo, 3)
r0 = np.repeat(transfer(lo.v, lo.a['w'], P, 3), 8, 0); hair.a['w'] = r0; hair.a['nrm'] = norm(np.repeat(Nn, 8, 0)+[0, .5, 0])
# --- motion
FEET = {s: J(f'foot_{s}') for s in 'lr'}; HANDS = {s: J(f'hand_{s}') for s in 'lr'}
drop_ = low('fingers2_l')-.004
for s in 'lr': HANDS[s] = HANDS[s]-[0, drop_, 0]
base0 = dict(h=FEET['l'][1], f=HANDS['l'][1]); tipz = dict(h=J('toe_l')[2]-FEET['l'][2]+.05, f=J('fingers1_l')[2]-J('hand_l')[2]+.03)
def quad(sec, L, duty, ph, lift, body_, sag=0., spine=None, loop=True, headf=None):
    n = int(round(sec*30)); c = Clip(sk, n, loop); u = c.u; body_(c, u); G0 = np.tile(np.eye(3), (n, 1, 1))
    for nm, base, chain in [('hl', FEET['l'], ('thigh_l', 'shin_l', 'foot_l')), ('hr', FEET['r'], ('thigh_r', 'shin_r', 'foot_r')), ('fl', HANDS['l'], ('upperarm_l', 'forearm_l', 'hand_l')), ('fr', HANDS['r'], ('upperarm_r', 'forearm_r', 'hand_r'))]:
        p = u-ph[nm]; z, y, st = swing(p, duty, L[nm[0]], lift[nm[0]]); T = base+np.stack([0*z, y, z], 1); hind = nm[0] == 'h'; w = np.clip((p % 1-duty)/(1-duty), 0, 1); w[p % 1 < duty] = 0; roll = np.clip((p % 1)/duty, 0, 1)**3*(p % 1 < duty)*28+np.sin(np.pi*w)*(52 if not hind else 40); pts = np.array([[0, -base0[nm[0]], 0], [0, -base0[nm[0]], tipz[nm[0]]]]); RR = Rs(roll, 0*roll, 0*roll); T[:, 1] += np.maximum(0, -(np.einsum('tab,kb->tka', RR, pts)[..., 1].min(1)+base0[nm[0]]))
        ik2(c, *chain, T, np.array([0, 0, 1.]) if hind else np.array([0, .1, -1.])); c.setg(chain[2], Rs(roll, 0*roll, 0*roll))
        for f_ in (('fingers1', 'index1') if not hind else ('toe',)): c.add(f'{f_}_{nm[1]}', np.where(p % 1 < duty, -np.clip((p % 1)/duty, 0, 1)**3*26, 18*np.sin(np.pi*w)))
    c.speed = L['h']/(duty*sec) if L['h'] else 0; return c
s2 = lambda u, k=1, p=0: np.sin(2*np.pi*(k*u+p))
def hangs(c, d, r=0, y=0): c.p[:, 1] += d; c.add('hips', r, y, 0)
def bw(c, u): hangs(c, -.035+.014*s2(u, 2, .1)); c.p[:, 0] += .018*s2(u, 1, .1); c.add('hips', 0, 3*s2(u), 4*s2(u, 1, .2)); c.add('chest', 0, -5*s2(u), -5*s2(u, 1, .15)); c.add('neck', 7+4*s2(u, 2, .3), 0, 0); c.add('head', -4+3*s2(u, 2, .45), 4*s2(u, 1, .3), 5*s2(u, 1, .55)); c.tremor('jaw', 2.5, 6)
walk = quad(.96, dict(h=.92*.62*1.45, f=.92*.62*1.45), .62, dict(hl=0, fl=.22, hr=.5, fr=.74), dict(h=.10, f=.12), bw); walk.speed = .92*1.45*.62/(.62*.96)
def bg(c, u):
    c.p[:, 1] += -.06+.05*s2(u, 1, .30); c.p[:, 2] += .03*s2(u, 1, .1); f = s2(u, 1, .02); c.add('hips', -11*f, 0, 3); c.add('spine', 15*f, 0, 0); c.add('chest', 9*s2(u, 1, .95), 0, -4); c.add('neck', -6-9*s2(u, 1, .1), 0, 0); c.add('head', -2+7*s2(u, 1, .18), 0, 6); c.add('jaw', 9+5*s2(u, 1, .4), 0, 0)
run = quad(.46, dict(h=.74, f=.74), .30, dict(hl=.0, hr=.13, fr=.46, fl=.62), dict(h=.20, f=.22), bg); run.speed = .74/(.30*.46)
def still(L=0): return dict(h=0, f=0)
Z = dict(hl=0, fl=0, hr=0, fr=0); lf = dict(h=0, f=0)
def bi(c, u): hangs(c, -.03+.006*s2(u, 3)); c.p[:, 0] += .02*s2(u, 1); c.add('chest', 1.6*s2(u, 3, .1), 0, 2*s2(u, 1, .1)); c.add('neck', 16+6*s2(u, 1, .2), 10*s2(u, 1, .4), 0); h = ease(c.sec, [(0, (0, 0, 0)), (1.1, (0, 0, 0)), (1.25, (-16, 24, 22)), (2.5, (-16, 24, 22)), (2.62, (-10, -20, -9)), (3.7, (-10, -20, -9)), (3.95, (0, 0, 0)), (4.2, (0, 0, 0))]); c.add('head', *h.T); c.add('jaw', 3+3*s2(u, 3, .2))
idle = quad(4.2, still(), .999, Z, lf, bi)
def bs(c, u): hangs(c, -.13+.004*s2(u, 4)); c.p[:, 2] -= .05; c.add('hips', -4); c.add('neck', 12); c.add('head', -4, 0, 7+1.5*s2(u, 1)); c.add('jaw', 9+3*s2(u, 4, .1)); c.tremor('chest', .8, 11); c.tremor('head', .7, 12, 3)
stare = quad(3.2, still(), .999, Z, lf, bs)
def ba(c, u):
    t = c.sec; e = lambda k: ease(t, k)[:, 0]; c.p[:, 1] += e([(0, -.03), (.25, -.16), (.42, .16), (.62, -.05), (.95, -.03)]); c.p[:, 2] += e([(0, 0), (.25, -.18), (.46, .42), (.68, .36), (.95, 0)]); c.add('hips', e([(0, 0), (.25, 7), (.42, -30), (.65, 4), (.95, 0)])); c.add('neck', e([(0, 0), (.25, 16), (.44, -22), (.95, 0)])); c.add('head', e([(0, 0), (.25, -10), (.44, 4), (.95, 0)]), 0, e([(0, 0), (.44, 0), (.52, 26), (.6, -24), (.68, 14), (.95, 0)])); c.add('jaw', e([(0, 3), (.34, 34), (.45, 36), (.52, -8), (.75, -8), (.95, 3)]))
att = quad(.96, still(), .999, Z, lf, ba, loop=False); t = att.sec; r_ = ease(t, [(0, (0,)), (.28, (0,)), (.44, (1,)), (.62, (.25,)), (.95, (0,))])[:, 0]
for s, g in (('l', 1), ('r', -1)): ik2(att, f'upperarm_{s}', f'forearm_{s}', f'hand_{s}', HANDS[s]+np.stack([g*-.05*r_, .52*r_, .52*r_], 1), np.array([0, .1, -1.])); att.setg(f'hand_{s}', Rs(-30*r_, 0*r_, 0*r_)); ik2(att, f'thigh_{s}', f'shin_{s}', f'foot_{s}', FEET[s]+np.zeros((att.T, 3)), np.array([0, 0, 1.])); att.setg(f'foot_{s}', Rs(22*r_, 0*r_, 0*r_))
att.meta['hit'] = .46
def bt(c, u): hangs(c, -.15+.01*s2(u, 2)); c.p[:, 0] += .05*s2(u); c.add('hips', 0, 0, 5*s2(u)); c.add('chest', 5, 6*s2(u, 1, .2), 5*s2(u, 1, .3)); c.add('neck', 24, 16*s2(u, 1, .3), 0); c.add('head', 8, 14*s2(u, 2), 24*s2(u, 1, .1)); c.add('jaw', 14); c.tremor('head', 5, 8)
stun = quad(1.6, still(), .999, Z, lf, bt)
die = Clip(sk, 46, False); t = die.sec; e = lambda k: ease(t, k)[:, 0]; hy = J('hips')[1]; die.p[:, 1] += e([(0, -.03), (.3, .02), (.8, -hy+.20), (.9, -hy+.23), (1.0, -hy+.20), (1.5, -hy+.20)]); die.p[:, 0] += e([(0, 0), (.8, .3), (1.5, .32)]); die.add('hips', 0, 0, -e([(0, 0), (.3, -6), (.8, 82), (1.5, 80)]))
for s, g in (('l', 1), ('r', -1)): die.key(f'thigh_{s}', [(0, (0, 0, 0)), (.9, (24-g*14, 0, -12 if s == 'l' else 4)), (1.5, (20-g*14, 0, -12 if s == 'l' else 4))]); die.key(f'shin_{s}', [(0, (0, 0, 0)), (.9, (14, 0, 0)), (1.5, (20, 0, 0))]); die.key(f'upperarm_{s}', [(0, (0, 0, 0)), (.4, (-30, 0, 0)), (1, (-34-g*16, 0, -10 if s == 'l' else 6)), (1.5, (-28-g*16, 0, -10 if s == 'l' else 6))]); die.key(f'forearm_{s}', [(0, (0, 0, 0)), (1, (-26, 0, 0)), (1.5, (-32, 0, 0))])
die.key('neck', [(0, (0, 0, 0)), (.3, (-26, 0, 0)), (.86, (10, 0, -20)), (1, (14, 0, -8)), (1.5, (16, 0, -12))]); die.key('jaw', [(0, (0, 0, 0)), (.3, (26, 0, 0)), (1.5, (14, 0, 0))])
clips = dict(idle=idle, move=walk, hunt=run, attack=att, stunned=stun, die=die, stare=stare)
fin = finish('hound', L_, H, [surface('s', 'brown_leather', 2.2, .75, .0035, spots=.35, micro=.0003, hue=.1)], sk, clips, {'entity.hound': {}}, hair=hair, hair_tex=strands(512, 4, '#33271e'), hair_rough=.9, height=1.0, eyes=[rnd(o+X @ np.array([x*.0325, .07, .121])) for x in (-1, 1)], eyeJoint='head', states=dict(watched='stare'))
