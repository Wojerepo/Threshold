import json,sys,os,subprocess
S=sys.argv[1]
names="brown_leather fabric_leather_01 leather_white bark_willow bark_brown_02 sakura_bark brown_mud_02 coral_mud_01 knitted_fleece cotton_jersey rough_linen poly_wool_herringbone caban hessian_230 wool_boucle velour_velvet rock_pitted_mossy crepe_georgette stretch_poplin terlenka jersey_melange eucalyptus_bark palm_bark mud_cracked_dry_03 lichen_rock wood_table_worn curly_teddy_natural concrete_floor_02 scuba_suede floral_jacquard".split()
def get(u,o=None):
    c=['curl','-sS','-m','90','--retry','2','-A','generic-client',u]
    if o: c+=['-o',o]
    return subprocess.run(c,capture_output=True).stdout
for n in names:
    try: d=json.loads(get(f'https://api.polyhaven.com/files/{n}'))
    except Exception as e: print('x',n,e); continue
    for k,s in (('Diffuse','col'),('diff_png','col'),('Displacement','disp'),('Rough','rough')):
        if k not in d: continue
        o=f'{S}/{n}_{s}.jpg'
        if os.path.exists(o): continue
        get(d[k]['1k']['jpg']['url'],o)
    print(n,[s for s in ('col','disp','rough') if os.path.exists(f'{S}/{n}_{s}.jpg')])
