import sys,os,time; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import importlib,lib
a=sys.argv[sys.argv.index('--')+1:]; opt=dict(x.split('=') for x in a if '=' in x); jobs=[x for x in a if '=' not in x]
CH={}
for m in('humans','humans2','others'):
    try: CH.update(importlib.import_module(m).CH)
    except ModuleNotFoundError as e: print(e)
for j in jobs:
    i,m=j.split('_'); t=time.time(); lib.reset()
    try:
        ex=CH[i](m); t1=time.time(); lib.render(f'{lib.CACHE}/raw/{j}.png',float(opt.get('scale',2)),int(opt.get('spp',96)),exposure=ex or 0); print('DONE',j,'build %.1f render %.1f'%(t1-t,time.time()-t1))
    except Exception: import traceback; traceback.print_exc(); print('FAIL',j)
