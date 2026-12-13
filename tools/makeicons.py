# Generates the pixel-art lantern app icons.
from PIL import Image
import os
P = {'.': None, 'k': (20,12,28), 'd': (42,32,53), 'm': (74,58,90), 'g': (200,160,64), 'G': (255,211,107), 'y': (255,240,160), 'o': (255,138,58), 'r': (200,64,42), 'w': (255,255,255), 'b': (13,10,20)}
ART = [
"................................",
"...............kk...............",
"..............kggk..............",
".............kg..gk.............",
".............kg..gk.............",
"..........kkkkggggkkkk..........",
".........kmmmmmmmmmmmmk.........",
"..........kkkkkkkkkkkk..........",
"..........kg.kyyyyk.gk..........",
"..........kg.kyyyyk.gk..........",
"..........kgkGyyyyGkgk..........",
".........kgkGGywwyGGkgk.........",
".........kgkGoywwyoGkgk.........",
".........kgkGoyyyyoGkgk.........",
".........kgkGooyyooGkgk.........",
".........kgkGooooooGkgk.........",
".........kgkrGooooGrkgk.........",
".........kgkrrGooGrrkgk.........",
"..........kgkrrrrrrkgk..........",
"..........kgkkkkkkkkgk..........",
"..........kkkkkkkkkkkk..........",
".........kmmmmmmmmmmmmk.........",
"..........kkkkkkkkkkkk..........",
"................................",
]
def make(size, out, pad_bg=True):
    s = size // 32
    img = Image.new('RGBA', (size, size), P['b'] + (255,))
    # warm glow
    from math import hypot
    px = img.load()
    for y in range(size):
        for x in range(size):
            d = hypot(x - size/2, y - size*0.42) / (size*0.45)
            if d < 1:
                t = (1-d)**2
                q = round(t*5)/5
                c = P['b']
                px[x,y] = (int(c[0]+(90-c[0])*q*0.6), int(c[1]+(50-c[1])*q*0.6), int(c[2]+(20-c[2])*q*0.6), 255)
    oy = (32 - len(ART)) // 2 + 2
    for j, row in enumerate(ART):
        for i, ch in enumerate(row):
            c = P[ch]
            if not c: continue
            for yy in range(s):
                for xx in range(s):
                    img.putpixel((i*s+xx + (size-32*s)//2, (j+oy)*s+yy + (size-32*s)//2), c + (255,))
    img.save(out)
os.makedirs('assets', exist_ok=True)
make(192, 'assets/icon-192.png')
make(512, 'assets/icon-512.png')
print('icons ok')
