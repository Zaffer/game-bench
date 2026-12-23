"""python tools/parts/sheet.py : pack .cache/parts/png into assets/parts.webp + src/ui/atlas.json (cells in units), plus hull pictures"""
import json, os, sys
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = R + '/.cache/parts/png/'; size = json.load(open(R + '/.cache/parts/size.json')); C = 128; COL = 8
occ = set(); at = {}; rows = 0
for k, (w, h) in sorted(size.items(), key=lambda q: -q[1][0] * q[1][1] * 10 - q[1][1]):
    y = 0
    while k not in at:
        for x in range(COL - w + 1):
            c = [(x + i, y + j) for i in range(w) for j in range(h)]
            if not any(q in occ for q in c): occ.update(c); at[k] = [x, y, w, h]; rows = max(rows, y + h); break
        y += 1
im = Image.new('RGBA', (COL * C, rows * C))
for k, (x, y, w, h) in at.items(): im.paste(Image.open(D + k + '.png').convert('RGBA').resize((w * C, h * C), Image.LANCZOS), (x * C, y * C))
os.makedirs(R + '/assets/pics', exist_ok=True); im.save(R + '/assets/pics/parts.webp', quality=80, method=6, alpha_quality=80)
json.dump(dict(cols=COL, rows=rows, at=at), open(R + '/src/ui/atlas.json', 'w'), separators=(',', ':'))
for i in range(5): h = Image.open(D + f'hull{i}.png').convert('RGBA'); h.resize((360, round(360 * h.height / h.width)), Image.LANCZOS).save(R + f'/assets/pics/hull{i}.webp', quality=80, method=6, alpha_quality=80)
bg = Image.new('RGBA', im.size, (34, 24, 22, 255)); bg.alpha_composite(im); bg.convert('RGB').save(R + '/.cache/parts/preview.png')
print(im.size, {f: os.path.getsize(R + '/assets/pics/' + f) for f in sorted(os.listdir(R + '/assets/pics'))})
