"""blender -b --python pack.py : gather .cache/ships/parts/*.npz -> assets/models/ships.{bin,json} (atomic)"""
import sys, os, json, ast, importlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
ROOT = os.path.dirname(os.path.dirname(HERE)); PARTS = os.path.join(ROOT, '.cache/ships/parts'); DST = os.path.join(ROOT, 'assets/models'); os.makedirs(DST, exist_ok=True)
import numpy as np
from reg import MESHES
for f in sorted(os.listdir(HERE)):
    if f.startswith('m_') and f.endswith('.py'): importlib.import_module(f[:-3])
out, blob, miss, tris = {}, bytearray(), [], 0
for n in MESHES:
    p = os.path.join(PARTS, n + '.npz')
    if not os.path.exists(p): miss.append(n); continue
    z = np.load(p); meta = ast.literal_eval(str(z['meta'])); rec, F = z['rec'], z['F']
    while len(blob) % 4: blob.append(0)
    out[n] = dict(v=meta['v'], i=meta['i'], off=len(blob), center=meta['center'], half=meta['half'], radius=meta['radius'], anchors=meta['anchors'])
    for k in 'pnab': blob += rec[k].tobytes()
    blob += F.astype('<u4').tobytes(); tris += len(F)
for fn, data in (('ships.bin', bytes(blob)), ('ships.json', json.dumps({'meshes': out}, separators=(',', ':')).encode())):
    t = os.path.join(DST, '.' + fn + '.tmp'); open(t, 'wb').write(data); os.replace(t, os.path.join(DST, fn))
print(f'PACK {len(out)} meshes, {tris} tris, {len(blob) / 1e6:.3f} MB', 'MISSING ' + ' '.join(miss) if miss else '')
