"""python3 look.py name '<views json>' [w h cols] -> WORK/prev/a.jpg"""
import sys, json; from preview.shot import sheet; from lib.paths import *
a = sys.argv; w, h, c = map(int, a[3:6]) if len(a) > 3 else (380, 380, 4)
sheet([(f'{OUT}/{a[1]}.glb', f'{WORK}/prev/a.jpg', json.loads(a[2]))], w=w, h=h, cols=c)
