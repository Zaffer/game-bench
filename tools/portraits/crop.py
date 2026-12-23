import sys
from PIL import Image
out,*fs=sys.argv[1:]; im=Image.new('RGB',(len(fs)*640,720),(24,27,36))
for i,f in enumerate(fs):
    n,x,y,w=f.split(':'); x,y,w=int(x),int(y),int(w); a=Image.open(f'assets/portraits/{n}.webp').convert('RGBA'); b=Image.new('RGBA',a.size,(24,27,36,255)); b.alpha_composite(a); im.paste(b.convert('RGB').crop((x,y,x+w,y+int(w*720/640))).resize((640,720),Image.LANCZOS),(i*640,0))
im.save(out)
