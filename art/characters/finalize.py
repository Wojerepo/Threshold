"""characters.json: bodies, regions, clips, skeleton notes, portrait hints. Wear entries are written by each builder; missing files are dropped."""
import json, os
import numpy as np
import mh
from rig import EYE
p = mh.OUT + '/characters.json'; d = json.load(open(p)); d['wear'] = {k: v for k, v in sorted(d['wear'].items()) if os.path.exists(f'{mh.OUT}/{k}.glb')}
UNDER = ('beanie', 'headlamp', 'trapper_hat')
for k in UNDER:
    if k in d['wear']: d['wear'][k]['under_hood'] = True
d['bodies'] = {'a': 'characters/human_a.glb', 'b': 'characters/human_b.glb'}; d['anims'] = 'characters/anims.glb'
d['regions'] = ['head', 'hair', 'neck', 'torso', 'upperarms', 'forearms', 'hands', 'hips', 'thighs', 'shins', 'feet']
d['clips'] = json.load(open(mh.WORK + '/clips.json')); d['height'] = 1.78; d['eye'] = [round(float(x), 4) for x in EYE]; d['joints'] = mh.JN
d['morphs'] = {'b': "wear geometry is fitted to body a; morph target 0 ('b') refits it to body b"}
d['portrait'] = {'pose': 'idle', 'yaw': 0.42, 'fov': 24, 'target': [0, 0.93, 0], 'distance': 4.6, 'head': {'target': [0, 1.66, 0.06], 'distance': 1.35, 'yaw': 0.5}, 'torso': {'target': [0, 1.28, 0], 'distance': 2.3}, 'feet': {'target': [0, 0.18, 0.05], 'distance': 1.7},
                 'key': {'from': [-1.8, 2.9, 2.4], 'color': '#ffe6c4', 'intensity': 1.0}, 'rim': {'from': [1.4, 2.6, -2.4], 'color': '#c4d8e8', 'intensity': 0.7}, 'fill': {'from': [2.6, 1.6, 1.4], 'color': '#a8b4c0', 'intensity': 0.2}}
open(p + '.tmp', 'w').write(json.dumps(d, indent=1)); os.replace(p + '.tmp', p); print(len(d['wear']), 'wear', len(d['clips']), 'clips', round(sum(os.path.getsize(f'{mh.OUT}/{f}') for f in os.listdir(mh.OUT)) / 1e6, 1), 'MB')
