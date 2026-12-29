"""Where things live. ART_CACHE holds downloads and intermediates and is never committed."""
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
CACHE = os.environ['ART_CACHE']
SCANS = f'{CACHE}/scans'
MH = f'{CACHE}/mh/makehuman/data'
MOCAP = f'{CACHE}/mocap'
WORK = f'{CACHE}/cre'
OUT = f'{ROOT}/packages/client/public/art/creatures'
NODE = f'{CACHE}/node'
for d in (WORK, f'{WORK}/tmp', f'{WORK}/out', f'{WORK}/prev', OUT): os.makedirs(d, exist_ok=True)
