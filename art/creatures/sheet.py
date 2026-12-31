"""python3 sheet.py out.jpg name... : three looks at each"""
import sys, json; from preview.shot import sheet; from lib.paths import *
D = {x['file'][:-4]: x for x in json.load(open(f'{OUT}/creatures.json')).values()}; from PIL import Image
def v(n):
    e = D[n]; S = e.get('span', e.get('height', 1.8))*1.25; at = e.get('centre', [0, S*.42, 0]); f = e.get('focus', at); return [dict(yaw=24, size=S, clip='idle', at=at), dict(yaw=10, size=S*.30, clip='idle', dark='flash', at=f), dict(yaw=70, size=S, clip='hunt', t=.35, at=at), dict(yaw=205, size=S, clip='move', t=.3, at=at)]
ns = [n for n in sys.argv[2:] if n in D and os.path.exists(f'{OUT}/{n}.glb')]; ps = [f'{WORK}/prev/s_{n}.jpg' for n in ns]; sheet([(f'{OUT}/{n}.glb', p, v(n)) for n, p in zip(ns, ps)], human=None, w=int(os.environ.get('TW', 300)), h=int(os.environ.get('TH', 320)), cols=4)
I = [Image.open(p) for p in ps]; C = int(os.environ.get('COLS', 2)); W, H = I[0].size; o = Image.new('RGB', (W*C, H*((len(I)+1)//C)))
for i, x in enumerate(I): o.paste(x, (W*(i % C), H*(i//C)))
o.save(sys.argv[1]); print(ns)
