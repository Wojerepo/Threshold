"""python3 sheet.py name size [name size ...]  -> WORK/prev/<name>.jpg ; the standard contact sheet"""
import sys, json; from preview.shot import sheet; from lib.paths import OUT, WORK
def views(n, S):
    C = json.load(open(f'{OUT}/creatures.json')); e = next(v for v in C.values() if v['file'] == n+'.glb'); hx = S*.42; at = [0, S*.38, 0]; o = [dict(yaw=25, size=S, clip='idle', human=hx, at=[S*.18, S*.4, 0]), dict(yaw=90, size=S, clip='idle'), dict(yaw=200, size=S, clip='idle'), dict(yaw=20, size=S, clip='idle', dark=1), dict(yaw=10, size=S*.62, clip='idle', dark='flash', at=e.get('focus', [0, S*.62, 0])), dict(yaw=60, size=S, clip='hunt', t=.3, dark=1)]
    for c, ts in (('move', (0, .25, .5, .75)), ('hunt', (.1, .55)), ('attack', (.3, .48)), ('stunned', (.4,)), ('die', (.35, .6, 1))):
        o += [dict(yaw=65, size=S*.95, clip=c, t=t) for t in ts]
    for c in e['clips']:
        if c not in ('idle', 'move', 'hunt', 'attack', 'stunned', 'die'): o += [dict(yaw=55, size=S*.95, clip=c, t=t) for t in (.35, .7)]
    
    for x in o: x.setdefault('at', e.get('centre', [0, S*.4, 0]))
    return o
if __name__ == '__main__':
    a = sys.argv[1:]; sheet([(f'{OUT}/{n}.glb', f'{WORK}/prev/{n}.jpg', views(n, float(s))) for n, s in zip(a[::2], a[1::2])], w=300, h=300)
