"""python3 quick.py <name> <size>: 12 tiles, enough to accept or reject a creature. -> WORK/prev/<name>.jpg"""
import sys, json; from preview.shot import sheet; from lib.paths import *
def v(n, S):
    e = next(x for x in json.load(open(f'{OUT}/creatures.json')).values() if x['file'] == n+'.glb'); at = e.get('centre', [0, S*.42, 0]); f = e.get('focus', at); sp = [c for c in e['clips'] if c not in ('idle', 'move', 'hunt', 'attack', 'stunned', 'die')]
    o = [dict(yaw=25, size=S, clip='idle', human=S*.42, at=[S*.15, at[1], at[2]]), dict(yaw=200, size=S, clip='idle', at=at), dict(yaw=12, size=S*.34, clip='idle', dark='flash', at=f), dict(yaw=25, size=S, clip='idle', dark=1, at=at), dict(yaw=80, size=S, clip='move', t=0, at=at), dict(yaw=80, size=S, clip='move', t=.4, at=at), dict(yaw=80, size=S, clip='hunt', t=.1, at=at), dict(yaw=80, size=S, clip='hunt', t=.6, at=at), dict(yaw=60, size=S, clip='attack', t=e['clips']['attack'].get('hit', .45)/e['clips']['attack']['sec'], at=at), dict(yaw=40, size=S, clip='stunned', t=.4, at=at), dict(yaw=60, size=S, clip='die', t=.45, at=at), dict(yaw=60, size=S, clip='die', t=1, at=[at[0], S*.2, at[2]])]
    return o+[dict(yaw=50, size=S, clip=c, t=.5, at=at) for c in sp]
if __name__ == '__main__': a = sys.argv[1:]; sheet([(f'{OUT}/{n}.glb', f'{WORK}/prev/{n}.jpg', v(n, float(s))) for n, s in zip(a[::2], a[1::2])], w=330, h=330, cols=4)
