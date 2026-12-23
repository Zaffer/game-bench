"""worker: blender -b --factory-startup --python build.py -- <lockdir> [name globs]   -> .cache/ships/parts/<name>.npz"""
import sys, os, time, fnmatch, traceback
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(HERE)); OUT = os.path.join(ROOT, '.cache/ships/parts'); os.makedirs(OUT, exist_ok=True)
import numpy as np
from reg import MESHES
import kit, importlib
for f in sorted(os.listdir(HERE)):
    if f.startswith('m_') and f.endswith('.py'): importlib.import_module(f[:-3])
args = sys.argv[sys.argv.index('--') + 1:]; lock, pats = args[0], args[1:] or ['*']
heavy = ['tender', 'b_', 'tug', 'e_', 'hulk', 'rock', 'wreck']
names = [n for n in MESHES if any(fnmatch.fnmatch(n, p) for p in pats)]
names.sort(key=lambda n: next((i for i, h in enumerate(heavy) if n.startswith(h)), 99))
for n in names:
    try: os.close(os.open(os.path.join(lock, n), os.O_CREAT | os.O_EXCL))
    except FileExistsError: continue
    t = time.time(); fn, opt = MESHES[n]
    try:
        m = kit.Mesh(n, **opt); fn(m); meta, rec, F = m.finish()
        tmp = os.path.join(OUT, '.' + n + '.npz'); np.savez(tmp, rec=rec, F=F, meta=repr(meta)); os.replace(tmp, os.path.join(OUT, n + '.npz'))
        print(f"BUILT {n:16s} v{meta['v']:6d} t{meta['i'] // 3:6d} {(meta['v'] * 20 + meta['i'] * 4) / 1024:7.1f}KB {time.time() - t:5.1f}s", flush=True)
    except Exception:
        print('FAILED', n, flush=True); traceback.print_exc()
