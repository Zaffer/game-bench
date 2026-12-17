"""Finish gameplay frames in 1080p, mix and encode an H.264 master."""
import math,sys,subprocess
from functools import lru_cache
from pathlib import Path
from multiprocessing import get_context
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageChops,ImageEnhance
import numpy as np
here=Path(__file__).resolve().parent
art=here.parent/'dist'
work=Path('/tmp/wake')
W,H=1920,1080
size=W,H
film=[('lost',4),('edda',4),('road',2),('fox',2),('bell',2),('chime',2),('cup',2),('fishing',2),('duel',2),('ray',4),('forge',2),('abbey',2),('boss',2),('chain',3),('lights',3),('title',6)]
def clamp(x):return max(0,min(x,1))
def smooth(x):
 x=clamp(x)
 return x*x*(3-2*x)
def sprite(w,h):return Image.new('RGBA',(w,h))
def typeface(font,n):return ImageFont.truetype(art/(font+'.ttf'),n)
def words(txt,sz,spacing=0,font='Cinzel',color=None):
 fn=typeface(font,sz)
 a=sprite(int(fn.getlength(txt)+abs(spacing)*len(txt)+sz*2),sz*2)
 g=ImageDraw.Draw(a)
 x=sz
 for c in txt:
  g.text((round(x),sz),c,font=fn,fill='white',anchor='ls')
  x+=fn.getlength(c)+spacing
 a=a.crop(a.getbbox())
 m=a.getchannel('A')
 if color:a=Image.new('RGB',a.size,color)
 else:
  gradient=np.array([[np.interp(j,[0,.38,.71,1],row) for row in [(255,255,250,205),(252,244,222,151),(223,209,168,73)]] for j in np.linspace(0,1,a.height)],np.uint8)
  a=Image.fromarray(gradient[:,None,:]).resize(a.size)
 a.putalpha(m)
 return a
def place(im,a,x,y,opacity=1):
 if opacity<=0:return
 if opacity<1:
  a=a.copy();a.putalpha(a.getchannel('A').point(lambda i:i*opacity))
 im.paste(a,(round(x-a.width/2),round(y-a.height/2)),a)
def relief(a,depth=3):
 w,h=a.size
 im=sprite(w+112,h+112)
 mask=Image.new('L',im.size)
 mask.paste(a.getchannel('A'),(56,56))
 shade=Image.new('RGBA',im.size,'#02081a')
 shade.putalpha(mask.filter(ImageFilter.GaussianBlur(10)).point(lambda x:min(240,4*x)))
 im.alpha_composite(shade,(0,5))
 edge=Image.new('RGBA',a.size,'#783f21')
 edge.putalpha(a.getchannel('A'))
 im.alpha_composite(edge,(56,56+depth))
 im.alpha_composite(a,(56,56))
 return im
def rule(w,gap=0):
 item=sprite(w,40);g=ImageDraw.Draw(item)
 for side in (-1,1):
  for i in range(w//2-gap):
   x=w//2+side*(i+gap)
   g.line((x,19,x,20),fill=(255,195,103,int(240*(1-i/(w//2-gap))**1.5)))
  x=w//2+side*(gap+4)
  g.polygon([(x,13),(x+7,20),(x,27),(x-7,20)],fill='#ffda94')
 return item
@lru_cache(None)
def caption(text):
 a=words(text,68 if len(text)<27 else 62,1)
 b=sprite(a.width+140,a.height+162)
 b.alpha_composite(relief(a),(14,0))
 b.alpha_composite(rule(558,28),(b.width//2-279,b.height-69))
 g=ImageDraw.Draw(b);x=b.width//2;y=b.height-49
 g.polygon([(x-12,y),(x,y-12),(x+12,y),(x,y+12)],outline='#ffd289',width=2)
 g.polygon([(x-6,y),(x,y-6),(x+6,y),(x,y+6)],fill='#ffd289')
 return b
@lru_cache(None)
def matte(kind):
 y,x=np.ogrid[-1:1:1080j,-1:1:1920j]
 if kind=='vignette':a=(x*x+y*y)**1.7*.155
 if kind=='footer':a=.98*np.clip((y-.19)*1.48,0,1)**1.58
 if kind=='logo':a=.76*np.clip((.32-x)*1.63,0,1)*np.exp(-1.51*y*y)
 if kind=='fog':a=np.clip(.46*(1-y*y),0,1)
 return Image.fromarray(np.clip(a*255,0,255).astype(np.uint8)).resize(size)
def darken(im,mask,alpha=1):
 if alpha<=0:return
 m=matte(mask)
 if alpha<1:m=m.point(lambda x:x*alpha)
 im.paste((1,7,21),(0,0,W,H),m)
@lru_cache(None)
def fog():
 rng=np.random.default_rng(96)
 a=Image.new('L',(3400,1080))
 for w,h,v in [(11,8,.56),(31,27,.24),(69,79,.13),(151,134,.07)]:
  b=Image.fromarray(rng.integers(0,256,(h,w),dtype=np.uint8)).resize(a.size,Image.Resampling.BICUBIC)
  a=ImageChops.add(a,b.point(lambda i:int(i*v)))
 return a
@lru_cache(None)
def assets():
 return (Image.open(art/'coast.png').convert('RGB'),
 Image.open(work/'crest.png').resize((601,132),Image.Resampling.LANCZOS),
 relief(words('BRINEWAKE',144,-4),6),
 words('THE LAST CROSSING',34,9,'Barlow','#ffdb96'),
 words('PLAY THE DEMO',45,4,'Barlow','#fff3d7'),
 words('1–4 PLAYERS    /    COUCH & ONLINE CO-OP',33,2,'Barlow','#9fede1'),
 rule(805,242))
def title(im,t):
 _,crest,name,sub,cta,mode,lines=assets()
 darken(im,'logo')
 x=528
 a=smooth(t/.57)
 b=smooth((t-.42)/.54)
 y=445+19*(1-a)
 place(im,crest,x,y-171,a)
 place(im,name,x,y,a)
 place(im,lines,x,y+109,b)
 place(im,sub,x,y+110,b)
 c=smooth((t-1.15)/.52)
 place(im,cta,x,724+14*(1-c),c)
 place(im,mode,x,793+14*(1-c),c)
 # The crest catches the sweep of the lighthouse.
 halo(im,x,274,138,.26*math.exp(-((t-1.17)*3)**2))
 halo(im,1630,127,317,.12+.08*math.sin(t*2))
def halo(im,x,y,r,k):
 if k<.006:return
 glow=Image.radial_gradient('L').point(lambda p:255*k*max(0,1-1.4*p/255)**2)
 im.paste('#ffc55f',(int(x-r),int(y-r),int(x+r),int(y+r)),glow.resize((2*r,2*r)))
def motes(im,t,k):
 g=ImageDraw.Draw(im,'RGBA')
 for j in range(95):
  x=(j*113-17*t+18*math.sin(t*.97+j))%W
  y=(123*j-t*(j%17+27))%H
  alpha=int(199*(.5+.5*math.sin(t*1.9+j*15))**3*k)
  n=2+j%4
  g.rectangle((x,y,x+n,y+n),fill=(255,215,133,alpha))
def moving(im,z,fx=.5,fy=.5,title=False):
 # Keep pixel outlines crisp, with a subpixel filter for camera travel.
 w,h=im.size
 aspect=W/H
 a=min(w,aspect*h)/z;b=a/aspect
 x=max(0,min(w-a,w*fx-a/2));y=max(0,min(h-b,h*fy-b/2))
 if title:return im.resize(size,Image.Resampling.BICUBIC,box=(x,y,x+a,y+b))
 im=im.resize((w*4,h*4),Image.Resampling.NEAREST)
 return im.resize(size,Image.Resampling.BILINEAR,box=(4*x,4*y,4*(x+a),4*(y+b)))
def render(frame):
 t=frame/60
 start=0
 for name,d in film:
  if t<start+d:break
  start+=d
 local=t-start;u=local/d
 if name=='title':
  im=moving(assets()[0],1.068-.059*smooth(u),.5,.5,True)
 else:
  im=Image.open(work/f'{name}{frame-60*start:03}.png').convert('RGB')
  z,x,y=1,.5,.5
  if name=='lost':z=1.03+.12*u
  if name=='edda':
   if local<2:z=1.02+.08*u
   else:z=1.67+.16*(u-.5);x=.47;y=.29
  if name=='road':z=1.1-.1*u
  if name=='fox':z=1+.115*u
  if name=='duel':z=1.1+.25*smooth(u*1.7);y=.45
  if name=='forge':z=1.02+.09*u
  if name=='ray' and local>=2:
   z=1.25+.07*smooth(2*u-1);x=.59;y=.48
  if name=='boss':z=1.18-.18*u
  if name=='chain' and local>1.68:
   z=1+.28*smooth((local-1.68)/.33)*(1-smooth((local-2.06)/.94));x=.44
  if name=='lights':z=1.175-.15*u
  im=moving(im,z,x,y)
  im=ImageEnhance.Contrast(im).enhance(1.085)
  im=ImageEnhance.Color(im).enhance(1.14)
 darken(im,'vignette',.83)
 if t<4.47:
  q=int(810-147*t)
  haze=fog().crop((q,0,q+W,H))
  haze=ImageChops.multiply(haze,matte('fog')).point(lambda x:x*(.47+smooth((t-3.41)*2)*1.2)*(1-smooth((t-4)/.45)))
  im.paste('#9fd2e3',(0,0,W,H),haze)
 if name=='title':title(im,local)
 if name in ('lights','title'):motes(im,t,.93)
 for a,b,line in [
   (.32,3.89,'Two whistles. My sister is lost.'),
   (4,6,'Edda answered.'),
   (6,8,'She drowned years ago.'),
   (12,15.88,'Ring the drowned bells'),
   (26,29.94,'Fight side by side'),
   (35,37.99,'Bring her home.')]:
  if a<=t<b:
   p=smooth((t-a)/.29);k=p*smooth((b-t)/.22)
   darken(im,'footer',.88*k)
   place(im,caption(line),W/2,905+17*(1-p),k)
 for t0,amount in [(8,.34),(16,.29),(22,.42),(26,.32),(30,.23),(34,.22),(35,.61),(38,.59)]:
  q=(t-t0)*3.4
  if 0<=q<=1:im=Image.blend(im,Image.new('RGB',size,'#fff1bf' if t0!=22 else '#b5eaff'),amount*(1-q)**3)
 opacity=smooth(t/.33)*smooth((44-t)/.7)
 if opacity<1:im=Image.blend(Image.new('RGB',size,'#010516'),im,opacity)
 return im
def batch(indices):
 for f in indices:
  im=render(f)
  im.save(work/f'final{f:04}.bmp')
 return indices
if __name__=='__main__':
 if 'preview' in sys.argv:
  board=Image.new('RGB',(3*640,6*360))
  for i,t in enumerate([1.4,5,6.5,9.67,11.5,13,15,16.96,19.27,21.05,25.1,27.2,29.25,30.53,34,36.5,38.76,41.5]):
   shot=render(round(t*60))
   board.paste(shot.resize((640,360)),(i%3*640,i//3*360))
  board.save(work/'cut.jpg',quality=92)
 else:
  movie=here/'Brinewake-Trailer.mp4'
  with get_context('fork').Pool(10) as pool:
   p=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-framerate','60','-f','image2pipe','-c:v','bmp','-i','pipe:0','-i',str(work/'two-calls.wav'),'-c:v','libx264','-threads','15','-preset','medium','-crf','16','-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-g','120','-c:a','aac','-b:a','256k','-af','volume=-2dB','-movflags','+faststart','-metadata','title=Brinewake — The Last Crossing | Gameplay Trailer',str(movie)],stdin=subprocess.PIPE)
   for j in range(0,2640,120):
    for group in pool.imap(batch,[range(i,i+4) for i in range(j,j+120,4)]):
     for f in group:
      path=work/f'final{f:04}.bmp'
      p.stdin.write(path.read_bytes())
      path.unlink()
    print(j+120,flush=True)
   p.stdin.close()
   assert p.wait()==0
