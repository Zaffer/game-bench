# Re-encodes the heaviest pictures to the same visual quality for less. Usage: python tools/slim.py
import glob,io,os
from PIL import Image
for f in glob.glob('assets/**/wick_*.webp',recursive=True):
    n=os.path.getsize(f)
    if n<90000: continue
    im=Image.open(f); print(f,im.size,im.mode,n,end=' -> ')
    b=io.BytesIO(); im.save(b,'WEBP',quality=78,method=6,alpha_quality=80); open(f,'wb').write(b.getvalue()); print(len(b.getvalue()))
for f in ['public/icon-512.png','public/icon-192.png']:
    im=Image.open(f); n=os.path.getsize(f)
    if im.mode=='P': continue
    q=(im.convert('RGBA') if im.mode=='RGBA' else im.convert('RGB')).quantize(256,method=Image.Quantize.FASTOCTREE if im.mode=='RGBA' else Image.Quantize.MEDIANCUT,dither=Image.Dither.FLOYDSTEINBERG); q.save(f,optimize=True); print(f,n,os.path.getsize(f))
