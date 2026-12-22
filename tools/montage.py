import sys
from PIL import Image
out, c, *f = sys.argv[1:]; c = int(c); im = [Image.open(x).convert("RGB") for x in f]; w, h = im[0].size; k = min(1, 1900 / c / w); W, H = int(w * k), int(h * k); r = -(-len(im) // c)
o = Image.new("RGB", (W * c, H * r)); [o.paste(i.resize((W, H), Image.LANCZOS), ((n % c) * W, (n // c) * H)) for n, i in enumerate(im)]; o.save(out)
