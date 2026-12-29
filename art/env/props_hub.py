"""Hub hero fixtures. python3 props_hub.py [names]"""
import sys; from lib_model import *
W = {}
def prop(fn): W[fn.__name__] = fn; return fn
def frame(w, d, h, m, t=.035, z0=0., x=0., y=0.):
    for a in (-1, 1):
        for b in (-1, 1): box((t, t, h), (x + a * (w - t) / 2, y + b * (d - t) / 2, z0), m)
    for z in (z0 + .08, z0 + h - t):
        for b in (-1, 1): box((w - 2 * t, t * .9, t * .9), (x, y + b * (d - t) / 2, z), m); box((t * .9, d - 2 * t, t * .9), (x + b * (w - t) / 2, y, z), m)
def screen(name, w, h, loc, lines, tilt=0, col=(120, 255, 150)):
    x, y, z = loc
    def d(g, W, H):
        for i, l in enumerate(lines): g.text((W * .06, H * (.08 + i * .86 / len(lines))), l, font=fit(g, l, W * .9, H, int(H * .72 / len(lines))), fill=col)
        for q in range(0, H, 6): g.line([(0, q), (W, q)], fill=(4, 12, 7), width=2)
    p = label(name, 160, 120, d, '#06140b'); quad(w, h, (x, y, z), plain('glow_' + name, '#ffffff', 1.1, p, rough=.2), (90 - tilt, 0, 0))
def crt(name, w, h, dep, loc, lines, c='#9b9482', col=(120, 255, 150)):
    x, y, z = loc; m = plastic(c, .55); b = .035; yf = y - dep / 2
    box((w, dep * .55, h), (x, yf + dep * .275, z), m, b=.012, seg=2); box((w * .8, dep * .5, h * .78), (x, yf + dep * .75, z + h * .08), m, b=.03, seg=2)
    for a in (-1, 1): box((b, .02, h - .02), (x + a * (w - b) / 2, yf - .008, z + .01), m, b=.006); 
    box((w - .02, .02, b * 1.7), (x, yf - .008, z + .01), m, b=.006); box((w - .02, .02, b), (x, yf - .008, z + h - b - .01), m, b=.006)
    screen(name, w - 2 * b, h - b * 2.8, (x, yf - .003, z + b * 1.7 + (h - b * 2.8) / 2 + .008), lines, col=col)
    for i in range(3): knob((x + w * .3 - i * .035, yf - .018, z + .035), .009, plastic('#1f1e1c'))
    for i in range(6): box((w * .5, .004, .004), (x, yf + dep * .3 + i * .016, z + h - .001), plastic('#1a1917'), b=0)
def legs(w, d, h, m, t=.045):
    for a in (-1, 1):
        for b in (-1, 1): box((t, t, h), (a * (w / 2 - t * .8), b * (d / 2 - t * .8), 0), m); cyl(t * .75, .015, (a * (w / 2 - t * .8), b * (d / 2 - t * .8), .008), rubber(), seg=12)
@prop
def fix_selector():
    g = paint('#56685c'); s = steel(); dk = dark(); legs(1.36, .64, .7, dk); box((1.4, .68, .05), (0, 0, .68), dk); box((1.3, .58, .3), (0, .02, .38), g)
    for i in range(3): x = -.43 + i * .43; box((.4, .012, .25), (x, -.275, .405), g, b=.005); box((.1, .02, .015), (x, -.285, .58), s)
    # sloped desk panel and upright back with the map lamp field
    box((1.36, .36, .06), (0, -.13, .78), g, (18, 0, 0)); box((1.36, .2, .6), (0, .22, .73), g, b=.01)
    def m(q, W, H):
        r = np.random.default_rng(4); P = [(r.uniform(.06, .94) * W, r.uniform(.12, .88) * H) for _ in range(12)]
        for i in range(0, W, W // 16): q.line([(i, 0), (i, H)], fill=(58, 66, 58), width=2)
        for i in range(0, H, H // 7): q.line([(0, i), (W, i)], fill=(58, 66, 58), width=2)
        for a, b in zip(P, P[1:]): q.line([a, (b[0], a[1]), b], fill=(176, 160, 110), width=5)
        for i, (x, y) in enumerate(P): q.rectangle([x - 30, y - 18, x + 30, y + 18], fill=(24, 28, 25), outline=(200, 184, 130), width=4); q.text((x, y), '%02d' % (i * 3 % 38), font=fnt(28), fill=(214, 198, 146), anchor='mm')
    quad(.84, .4, (-.2, .1165, 1.09), lab(label('selmap', 420, 200, m, '#2b332c'))); [box((.86 if i < 2 else .012, .014, .012 if i < 2 else .42), p, s, b=.002) for i, p in enumerate(((-.2, .114, 1.29), (-.2, .114, .88), (-.625, .114, .88), (.225, .114, .88)))]
    for i, c in enumerate(('#ffb347', '#ffb347', '#6fe08a', '#ff5a3c', '#ffb347', '#6fe08a')): cyl(.011, .02, (-.55 + i * .135, .108, .99 + (i * 5 % 3) * .09), glow(c, 1.4), 'y', 10); 
    gauge((.36, .12, 1.2), .065, 'a'); gauge((.55, .12, 1.2), .065, 'bb'); gauge((.36, .12, 1.02), .05, 'cde'); text('selv', 'KV   HUM   LOAD', 160, 24, (.46, .1165, 1.105), .3, .03)
    cyl(.05, .04, (.55, .1, 1.02), rubber(), 'y', 16)
    # rotary selector, throw switches, breaker lever on the slope
    R = Matrix.Rotation(math.radians(18), 4, 'X')
    for k in range(10): x = -.58 + k * .075; box((.05, .1, .012), (x, -.2, .825), plastic(['#d0c6a5', '#8d3328', '#c99a3a'][k % 7 % 3]), (18, 0, 0)); cyl(.006, .05, (x, -.09, .885), s, seg=8, rot=(18 + (12 if k % 3 else -30), 0, 0))
    cyl(.085, .02, (.3, -.14, .862), s, seg=28, rot=(18, 0, 0)); cyl(.055, .045, (.3, -.15, .888), plastic('#1d1c1a'), seg=20, r2=.045, rot=(18, 0, 0)); box((.02, .13, .018), (.3, -.155, .905), plastic('#c8bfa2'), (18, 0, 35))
    box((.1, .16, .03), (.55, -.13, .84), dk, (18, 0, 0)); tube([(.52, -.09, .87), (.52, -.16, 1.0)], .008, s); tube([(.58, -.09, .87), (.58, -.16, 1.0)], .008, s); cyl(.016, .1, (.55, -.162, 1.0), plastic('#9a2f22'), 'x', 12)
    text('selt', 'THRESHOLD ROUTING  /  DO NOT FORCE', 320, 26, (-.2, .1165, 1.317), .7, .026, '#56685c', (214, 202, 168)); [tube([(-.5 + i * .09, .32, 1.1), (-.5 + i * .09, .345, .8), (-.45 + i * .07, .33, .3), (-.2, .3, .06), (.1 * i, .28, .012)], .01, rubber(['#222221', '#5b2119', '#222221'][i % 3])) for i in range(4)]
    bolts([(x, .115, z) for x in (-.66, .66) for z in (.8, 1.3)], s); box((1.4, .26, .03), (0, .21, 1.33), g); frame(.16, .16, .05, s, .02, 1.36, -.55, .22); cyl(.05, .02, (.5, .2, 1.37), rubber())
@prop
def fix_terminal():
    c = plastic('#a39a83', .6); g = paint('#4f5a63'); dk = dark(); s = steel(); box((1.06, .62, .03), (0, .03, .72), wood('#6d5138')); [box((.04, .6, .72), (a * .5, .03, 0), g) for a in (-1, 1)]; box((1., .03, .35), (0, .3, .35), g); box((.36, .55, .6), (.3, .03, .1), g, b=.008)
    for i in range(3): box((.33, .012, .17), (.3, -.25, .125 + i * .19), g); box((.12, .018, .02), (.3, -.262, .22 + i * .19), s)
    crt('term', .46, .4, .42, (-.2, .06, .78), ('REQUISITIONS OFFICE', 'STOCK  .......  LOW', 'CREDIT ....  ACCEPTED', '', '> LIST_'), col=(255, 186, 90)); box((.4, .3, .04), (-.2, .06, .745), c)
    box((.5, .2, .025), (-.2, -.2, .75), c, (5, 0, 0), b=.008); [box((.026, .026, .012), (-.41 + i * .032 + j * .008, -.262 + j * .036, .772 + j * .003), plastic('#d6cdb2' if (i + j) % 9 else '#a04a34', .6), (5, 0, 0), b=.003) for i in range(13) for j in range(4)]
    box((.36, .4, .3), (.33, .1, .75), c, b=.012, seg=2); box((.28, .014, .05), (.33, -.105, .95), dk); quad(.24, .16, (.33, -.13, .905), lab(label('slip', 90, 60, lambda q, W, H: [q.line([(20, 24 + i * 26), (W - 30 - (i * 47 % 90), 24 + i * 26)], fill=(50, 48, 44), width=6) for i in range(8)], '#d9d0b4')), (50, 0, 0)); [knob((.22 + i * .05, -.103, .8), .012, plastic('#1d1c1a')) for i in range(4)]
    box((1.02, .3, .03), (0, .18, 1.25), wood('#6d5138')); [box((.03, .28, .5), (a * .47, .18, .75), g) for a in (-1, 1)]; [box((.2, .22, .06 + .02 * i), (-.36 + i * .235, .19, 1.28), cloth(['#6b5b3a', '#47513f', '#6a3529', '#444a55'][i], 'cardboard'), b=.004) for i in range(4)]; box((.24, .24, .2), (.3, .18, 1.38), cloth('#8a6b45', 'cardboard')); lathe([(.001, 0), (.05, 0), (.055, .09), (.05, .09), (.045, .01), (.001, .01)], (-.38, -.14, .75), paint('#c9c2ae'))
    text('termt', 'TRADE & REQUISITION', 220, 24, (0, .028, 1.265), .5, .026, '#3c464e', (210, 200, 170)); [tube([(-.2 + i * .1, .26, 1.0), (-.1 + i * .1, .34, .7), (.0, .33, .2), (.2 * i, .32, .012)], .009, rubber()) for i in range(3)]
    tube([(-.46, .3, 1.28), (-.46, .26, 1.5), (-.4, .1, 1.58), (-.33, .0, 1.53)], .009, dk); lathe([(.02, .05), (.07, 0), (.066, 0), (.018, .045)], (-.33, -.01, 1.47), paint('#4c5d4f')); ball(.022, (-.33, -.01, 1.485), glow('#ffd9a0', 2))
@prop
def fix_stash():
    g = paint('#5d6350', .7); s = steel(); d = dark(); box((1.56, .64, .1), (0, 0, 0), timber(), b=.008); box((1.6, .66, .72), (0, 0, .1), g, b=.014, seg=2); box((1.6, .68, .2), (0, 0, .83), g, b=.02, seg=2); box((1.6, .672, .02), (0, 0, .815), d)
    for x in (-.55, 0, .55): box((.05, .672, .7), (x, 0, .11), g, b=.004); box((.05, .7, .2), (x, 0, .84), g, b=.006)
    for x in (-.38, .38): box((.09, .03, .13), (x, -.34, .76), s, b=.004); cyl(.012, .1, (x, -.36, .84), s, 'x', 12); box((.05, .035, .05), (x, -.355, .72), brass(), b=.008); tube([(x - .016, -.36, .76), (x - .016, -.36, .795), (x + .016, -.36, .795), (x + .016, -.36, .76)], .004, s)
    for a in (-1, 1): box((.02, .22, .06), (a * .806, 0, .5), d); tube([(a * .81, -.09, .53), (a * .86, -.08, .5), (a * .86, .08, .5), (a * .81, .09, .53)], .01, s)
    text('stt', 'COMMON STORES', 200, 34, (0, -.3365, .52), .62, .1, '#5d6350', (205, 192, 150)); text('stn', '4', 40, 40, (.68, -.332, .28), .14, .14, '#5d6350', (205, 192, 150)); box((.5, .4, .06), (-.42, .02, 1.03), cloth('#5a5a43')); sheet(lambda u, v: (-.05 + u * .5, -.22 + v * .42, 1.036 + .02 * math.sin(u * 9 + v * 4) * math.sin(v * 7) + .012), 12, 10, cloth('#6b6350', 'tarp_green')); bolts([(x, -.335, z) for x in (-.76, .76, -.3, .3) for z in (.16, .7)], s, .009)
@prop
def fix_archive():
    w = wood('#5b4430'); b = brass(); box((1.3, .58, .05), (0, 0, 0), w); box((1.26, .54, .7), (0, .015, .05), w, b=.006); box((1.3, .6, .035), (0, 0, .75), w, b=.008, seg=2)
    for i in range(5):
        for j in range(4): x = -.5 + i * .25; z = .075 + j * .168; box((.235, .014, .155), (x, -.262, z), w, b=.004); box((.09, .008, .04), (x, -.272, z + .085), b, b=.002); quad(.078, .028, (x, -.2765, z + .105), lab(label(f'ar{(i * 4 + j) % 6}', 60, 22, lambda q, W, H, k=i * 4 + j: q.text((W / 2, H / 2), ('LV-%02d', 'ENT-%02d', 'PHN %02d')[k % 3] % (k % 6 * 7), font=fnt(44), fill=(60, 44, 30), anchor='mm'), '#d9cfae'))); tube([(x - .025, -.27, z + .05), (x - .02, -.295, z + .04), (x + .02, -.295, z + .04), (x + .025, -.27, z + .05)], .004, b, 6, 2)
    crt('arch', .34, .3, .3, (-.4, .08, .785), ('FIELD ARCHIVE', 'REEL 04 / 37', 'FRAME HELD'), '#4a4c46'); box((.34, .3, .1), (.0, .08, .785), paint('#6b6f66')); [(cyl(.075, .012, (x, .08, .9), dark(), seg=24), cyl(.018, .02, (x, .08, .905), s_ := steel(), seg=12)) for x in (-.085, .085)]; [knob((-.12 + i * .06, -.07, .835), .012, plastic('#1d1c1a')) for i in range(5)]
    for i in range(7): box((.026 + .006 * (i % 3), .2, .22 + .02 * (i % 2)), (.27 + i * .04, .12, .785), cloth(['#5d2a22', '#47513f', '#6b5b3a', '#3d4553'][i % 4], 'cardboard'), (0, 0 if i < 6 else -8, 0)); 
    tube([(.55, -.12, .79), (.55, -.1, 1.02), (.5, -.14, 1.07), (.42, -.16, 1.04)], .008, b); lathe([(.015, .05), (.06, 0), (.055, 0), (.012, .045)], (.42, -.165, .99), paint('#3f5a48')); ball(.018, (.42, -.165, 1.0), glow('#ffd9a0', 2)); cyl(.055, .015, (.55, -.12, .79), b); quad(.2, .27, (.22, -.14, .788), lab(label('pg', 80, 110, lambda q, W, H: [q.line([(24, 30 + i * 24), (W - 24 - (i * 53 % 110), 30 + i * 24)], fill=(70, 62, 52), width=5) for i in range(16)], '#d9cfae')), (0, 0, 12))
@prop
def battery_bank():
    d = paint('#4a4d47'); s = steel(); frame(1., .43, 1.08, d, .04)
    for z in (.1, .42, .74): box((.94, .4, .02), (0, 0, z - .02), ply('#7d6a4c'))
    for j, z in enumerate((.1, .42)):
        for i in range(4):
            x = -.345 + i * .23; c = plastic(['#1f1f1e', '#232a33', '#2d2a26', '#1f1f1e'][(i + j) % 4], .5); box((.2, .3, .17), (x, -.02, z), c, b=.008); box((.205, .305, .03), (x, -.02, z + .165), plastic('#34322e'), b=.006); [box((.2, .006, .008), (x, -.172, z + .04 + k * .035), c, b=0) for k in range(3)]
            for k in (-1, 1): cyl(.011, .03, (x + k * .065, -.1, z + .205), steel('#8d8a84'), seg=10); cyl(.017, .012, (x + k * .065, -.1, z + .205), plastic('#8f2d20' if k > 0 else '#1c1c1b'), seg=10)
            if i < 3: tube([(x + .065, -.1, z + .215), (x + .09, -.1, z + .245), (x + .14, -.1, z + .245), (x + .165, -.1, z + .215)], .007, rubber('#6b2219' if (i + j) % 2 else '#232322'))
            text(f'bt{(i + j) % 3}', ['12V 90AH', 'DEEP CYCLE', 'KEEP UPRIGHT'][(i + j) % 3], 90, 36, (x, -.1735, z + .1), .14, .05, ['#b49a48', '#b9b09a', '#8a3a2c'][(i + j) % 3])
    box((.62, .3, .26), (-.12, 0, .74), d, b=.008); gauge((-.32, -.152, .9), .055, 'volt'); gauge((-.17, -.152, .9), .055, 'amps'); text('bbk', 'RESERVE BANK A', 150, 24, (-.13, -.1515, .785), .34, .035, '#2e312c', (205, 192, 150)); [cyl(.009, .015, (.0 + i * .05, -.155, .93), glow(c, 1.6), 'y', 10) for i, c in enumerate(('#6fe08a', '#6fe08a', '#ffb347'))]; [box((.03, .02, .05), (.0 + i * .05, -.158, .84), plastic('#1c1b1a')) for i in range(3)]
    box((.2, .26, .2), (.36, 0, .74), paint('#7a3a26')); [box((.16, .004, .008), (.36, -.131, .78 + i * .022), dark(), b=0) for i in range(6)]; tube([(.36, -.1, .94), (.3, -.12, 1.02), (.1, -.1, 1.03), (.02, -.05, 1.)], .012, rubber()); [tube([(-.41 + i * .012, -.1, .31), (-.45, -.18, .45 + i * .03), (-.46, -.17, .7), (-.38 + i * .05, -.12, .76)], .009, rubber('#6b2219' if i else '#232322')) for i in range(2)]; box((.94, .4, .02), (0, 0, 1.0), ply('#7d6a4c'))
if __name__ == '__main__':
    for k in sys.argv[1:] or W:
        reset(); W[k](); lo, hi = bounds(); print(k, (hi - lo).round(2), end=' '); build(f'{ART}/props/{k}.glb', 1024)
